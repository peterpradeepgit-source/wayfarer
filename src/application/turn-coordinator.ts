import { ActionInputSchema, CampaignSchema, type AbilityStatus, type ActionOutcome, type Campaign, type Condition, type InventoryItem, type Quest, type RollHistoryEntry } from '../domain';
import { NARRATIVE_PROMPT_VERSION, ProviderError, type Narrative, type NarrativeContext, type ProviderConfig, type ResolvedCheckSummary } from '../ai/provider';
import type { OfflineResolution, OfflineTurn } from '../engine/story';
import { addCondition, adjustHitPoints, classifyOutcomeTier, removeCondition, resolveCheck, type CheckRequest } from '../engine/rules/srd52';
import type { RandomInt } from '../engine/rules/dice';
import { interpretAction } from '../engine/actions/interpreter';
import { evaluateConsequences } from '../engine/consequences/consequences';
import { applyAbilityOutcome, detectAbilityAttempt, evolveAbility, masteryModifier, setAbilityStatus, upsertAbility } from '../engine/abilities/abilities';
import { attemptFleeEncounter, performPlayerAttack, performPlayerDefend, startEncounter, type EnemyTemplate } from '../engine/combat/combat';
import { advanceWorldCheckpoints, evaluateEncounterWorldImpact, evaluateWorldReaction } from '../engine/world/world';

type TurnCoordinatorPorts={load:(campaignId:string)=>Promise<Campaign|undefined>;save:(campaign:Campaign)=>Promise<void>;offline:(campaign:Campaign,action:string,resolved?:OfflineResolution)=>OfflineTurn;providerConfig:()=>ProviderConfig;generate:(config:ProviderConfig,context:NarrativeContext)=>Promise<Narrative>;createId:()=>string;now:()=>string;randomInt?:RandomInt};
export class PendingTurnError extends Error{constructor(readonly turnId:string,cause:unknown){super(cause instanceof Error?cause.message:'The Dungeon Master could not answer. Retry the response.');this.name='PendingTurnError';}}
type TurnListener=(campaign:Campaign)=>void;

function grantInventoryItem(inventory:InventoryItem[],name:string,kind:InventoryItem['kind'],id:string):InventoryItem[]{
 const clean=name.trim().slice(0,80);
 if(!clean)return inventory;
 const idx=inventory.findIndex(item=>item.name.toLowerCase()===clean.toLowerCase());
 if(idx>=0)return inventory.map((item,i)=>i===idx?{...item,quantity:Math.min(999,item.quantity+1)}:item);
 return [...inventory,{id,name:clean,kind,quantity:1,equipped:false}];
}

function craftedItemFromStep(text:string):{name:string;kind:InventoryItem['kind']}|undefined{
 const match=/\b(?:craft|brew|forge|make|mix|forage|gather|scavenge)\s+(?:a|an|the|some)?\s*([a-z][a-z -]{2,32}?)(?=\s+(?:from|with|for|at|in|using|to)\b|[.!?,;]|$)/i.exec(text);
 if(!match)return undefined;
 const raw=match[1].trim().split(/\s+/).map(w=>w.charAt(0).toUpperCase()+w.slice(1).toLowerCase()).join(' ');
 if(!raw)return undefined;
 const kind:InventoryItem['kind']=/\b(salve|tonic|potion|elixir|herb|ration|poultice|remedy|bandage)\b/i.test(raw)?'consumable':/\b(rope|torch|kit|lockpick|compass|tool|lantern)\b/i.test(raw)?'tool':'misc';
 return {name:raw,kind};
}

/** Owns validation, deterministic check/ability/consequence resolution, pending-action persistence, provider retries, and commits. */
export class TurnCoordinator {
 private readonly activeCampaigns=new Set<string>();private readonly writeTails=new Map<string,Promise<void>>();private readonly listeners=new Set<TurnListener>();
 constructor(private readonly ports:TurnCoordinatorPorts){}
 subscribe(listener:TurnListener){this.listeners.add(listener);return()=>{this.listeners.delete(listener);};}
 private publish(campaign:Campaign){for(const listener of this.listeners)listener(campaign);}
 private async exclusive<T>(campaignId:string,work:()=>Promise<T>):Promise<T>{const previous=this.writeTails.get(campaignId)??Promise.resolve();let release!:()=>void;const gate=new Promise<void>(resolve=>release=resolve);const tail=previous.then(()=>gate);this.writeTails.set(campaignId,tail);await previous;try{return await work();}finally{release();if(this.writeTails.get(campaignId)===tail)this.writeTails.delete(campaignId);}}
 private resolvedForTurn(campaign:Campaign,playerTurnId:string):OfflineResolution|undefined{
  const player=campaign.turns.find(turn=>turn.id===playerTurnId);
  const rollIds=player?.rollIds??[];
  const roll=rollIds.length?campaign.rollHistory.find(entry=>entry.id===rollIds[rollIds.length-1]):undefined;
  if(!roll)return undefined;
  return {roll,tier:roll.tier??(roll.outcome==='success'?'success':'failure'),consequences:player?.consequences??[]};
 }
 private async narrative(campaign:Campaign,action:string,playerTurnId:string){
  const resolved=this.resolvedForTurn(campaign,playerTurnId);
  const config=this.ports.providerConfig();const endpoint=config.endpoint.trim(),model=config.model.trim();
  if(Boolean(endpoint)!==Boolean(model))throw new ProviderError('Set both the provider endpoint and model in Settings, or clear both to use local story mode.','configuration');
  if(!endpoint)return {...this.ports.offline(campaign,action,resolved),promptVersion:undefined as string|undefined};
  const player=campaign.turns.find(turn=>turn.id===playerTurnId);if(!player)throw new Error('The saved player action could not be found.');const character=campaign.character;
  const resolvedCheck:ResolvedCheckSummary|undefined=resolved?{kind:resolved.roll.kind,ability:resolved.roll.ability,...(resolved.roll.skill?{skill:resolved.roll.skill}:{}),diceResults:resolved.roll.diceResults,total:resolved.roll.total,dc:resolved.roll.dc,outcome:resolved.roll.outcome,tier:resolved.tier,consequences:resolved.consequences}:undefined;
  const context:NarrativeContext={campaignName:campaign.name,setting:campaign.setting,scene:campaign.scene,characterName:character?.name??'Adventurer',characterConcept:character?.concept??'',...(character?{character:{ancestry:character.ancestry,className:character.className,level:character.level,hp:character.hp,maxHp:character.maxHp,attributes:character.attributes,skillProficiencies:character.skillProficiencies,conditions:character.conditions.map(condition=>condition.name),abilities:character.abilities.filter(item=>item.status!=='rejected').map(({name,type,status,stage})=>({name,type,status,stage}))}}:{}),...(campaign.encounter?{encounter:{title:campaign.encounter.title,status:campaign.encounter.status,round:campaign.encounter.round,combatants:campaign.encounter.combatants.map(({name,kind,hp,maxHp,ac})=>({name,kind,hp,maxHp,ac}))}}:{}),...(campaign.worldEntities?.length||campaign.worldEvents?.length?{world:{inGameHours:campaign.inGameHours??0,entities:(campaign.worldEntities??[]).slice(0,6).map(({name,type,awareness,disposition,threat,status})=>({name,type,awareness,disposition,threat,status})),recentEvents:(campaign.worldEvents??[]).slice(-4).map(({cause,tier,inGameTime})=>({cause,tier,inGameTime}))}}:{}),history:campaign.turns.filter(turn=>turn.id!==playerTurnId).slice(-6).map(turn=>({role:turn.role,text:turn.text})),rollHistory:campaign.rollHistory.filter(entry=>entry.id!==resolved?.roll.id).slice(-4).map(({kind,total,dc,outcome})=>({kind,total,dc,outcome})),interpretation:interpretAction(action),...(resolvedCheck?{resolvedCheck}:{}),action};
  const result=await this.ports.generate({...config,endpoint,model},context);return {...result,promptVersion:NARRATIVE_PROMPT_VERSION};
 }
 private async complete(campaignId:string,turnId:string,result:{narrative:string;suggestions:string[];promptVersion?:string}){return this.exclusive(campaignId,async()=>{const latest=await this.ports.load(campaignId);if(!latest)throw new Error('This campaign could not be found.');const pending=latest.turns.find(turn=>turn.id===turnId&&turn.role==='player');if(!pending)throw new Error('The saved player action could not be found.');if(pending.turnStatus==='complete')return latest;const completedAt=this.ports.now();const turns=latest.turns.map(turn=>turn.id===turnId?{...turn,turnStatus:'complete' as const}:turn);const dm={id:this.ports.createId(),role:'dm' as const,text:result.narrative,suggestions:result.suggestions,...(pending.actionId?{actionId:pending.actionId}:{}),...(result.promptVersion?{aiPromptVersion:result.promptVersion}:{}),createdAt:completedAt};const updated=CampaignSchema.parse({...latest,turns:[...turns,dm],updatedAt:completedAt});await this.ports.save(updated);this.publish(updated);return updated;});}
 async submit(campaignId:string,rawAction:string):Promise<Campaign>{
  if(this.activeCampaigns.has(campaignId))throw new Error('A story turn is already in progress for this campaign.');
  this.activeCampaigns.add(campaignId);let turnId='';
  try{
   const action=ActionInputSchema.parse({text:rawAction}).text;const interpretation=interpretAction(action);
   const prepared=await this.exclusive(campaignId,async()=>{
    const initial=await this.ports.load(campaignId);if(!initial)throw new Error('This campaign could not be found.');
    const createdAt=this.ports.now();const playerId=this.ports.createId();turnId=playerId;
    const priorTurns=initial.turns.map(turn=>turn.role==='player'&&turn.turnStatus==='pending'?{...turn,turnStatus:'complete' as const}:turn);
    let nextCharacter=initial.character;let nextRolls=initial.rollHistory;const rollIds:string[]=[];const consequenceNotes:string[]=[];
    let finalTier:ActionOutcome='success';
    if(nextCharacter){
     const steps=interpretation.steps?.length
      ?interpretation.steps.filter(step=>step.requiresCheck&&step.proposedCheck).map(step=>({text:step.text,category:step.category,risk:step.risk,check:step.proposedCheck!}))
      :interpretation.requiresCheck&&interpretation.proposedCheck
       ?[{text:action,category:interpretation.category,risk:interpretation.risk,check:interpretation.proposedCheck}]
       :[];
     const attempt=detectAbilityAttempt(action,interpretation.category,nextCharacter.abilities,interpretation.proposedCheck);
     const bonusMod=attempt.matched?masteryModifier(attempt.matched):undefined;
     let finalDc=12;let abilityResolved=false;
     for(let index=0;index<steps.length;index++){
      const step=steps[index];
      const rawRoll=resolveCheck({id:this.ports.createId(),campaignId,actionId:playerId,...step.check,attributes:nextCharacter.attributes,level:nextCharacter.level,skillProficiencies:nextCharacter.skillProficiencies,savingThrowProficiencies:nextCharacter.savingThrowProficiencies,conditions:nextCharacter.conditions.map(condition=>condition.name),...(bonusMod?{modifiers:[bonusMod]}:{}),createdAt},this.ports.randomInt);
      const tier:ActionOutcome=classifyOutcomeTier(rawRoll.total,rawRoll.dc,{risk:step.risk,isMagical:step.category==='magical'});
      const roll:RollHistoryEntry={...rawRoll,tier};
      nextRolls=[...nextRolls,roll];rollIds.push(roll.id);
      finalTier=tier;finalDc=rawRoll.dc;
      const consequence=evaluateConsequences({actionId:playerId,category:step.category,risk:step.risk,tier,currentHp:nextCharacter.hp,maxHp:nextCharacter.maxHp,actionText:step.text,existingConditions:nextCharacter.conditions,createdAt});
      const withAdded:Condition[]=consequence.addedCondition?addCondition(nextCharacter.conditions,consequence.addedCondition):nextCharacter.conditions;
      const nextConditions:Condition[]=consequence.clearedConditionId?removeCondition(withAdded,consequence.clearedConditionId):withAdded;
      const earned=(tier==='success'||tier==='extraordinary_success')&&(step.category==='crafting'||step.category==='survival')?craftedItemFromStep(step.text):undefined;
      const baseInventory:InventoryItem[]=nextCharacter.inventory??[];
      const nextInventory:InventoryItem[]=earned?grantInventoryItem(baseInventory,earned.name,earned.kind,this.ports.createId()):baseInventory;
      if(earned)consequenceNotes.push(`Item gained: ${earned.name}`);
      nextCharacter={...nextCharacter,hp:adjustHitPoints(nextCharacter.hp,nextCharacter.maxHp,consequence.hpDelta),conditions:nextConditions,inventory:nextInventory};
      consequenceNotes.push(...consequence.summary);
      if(!abilityResolved&&(attempt.matched||attempt.proposed)&&(step.category===interpretation.category||index===steps.length-1)){
       const contextKey=`${step.category}:${(interpretation.target??step.text).toLowerCase().slice(0,60)}:${rawRoll.dc}`.slice(0,120);
       const progression=applyAbilityOutcome({attempt,tier,dc:rawRoll.dc,contextKey,id:this.ports.createId(),now:createdAt});
       if(progression.ability)nextCharacter={...nextCharacter,abilities:upsertAbility(nextCharacter.abilities,progression.ability)};
       consequenceNotes.push(...progression.summary);
       abilityResolved=true;
      }
      if(tier==='failure'&&index<steps.length-1){
       consequenceNotes.push(`Compound sequence halted after "${step.text.slice(0,40)}"`);
       break;
      }
     }
     if(steps.length===0&&(attempt.matched||attempt.proposed)){
      const contextKey=`${interpretation.category}:${(interpretation.target??action).toLowerCase().slice(0,60)}:10`.slice(0,120);
      const progression=applyAbilityOutcome({attempt,tier:finalTier,dc:finalDc,contextKey,id:this.ports.createId(),now:createdAt});
      if(progression.ability)nextCharacter={...nextCharacter,abilities:upsertAbility(nextCharacter.abilities,progression.ability)};
      consequenceNotes.push(...progression.summary);
     }
    }
    const previousHours=initial.inGameHours??0;const nextHours=previousHours+1;
    const reaction=evaluateWorldReaction({actionId:playerId,category:interpretation.category,risk:interpretation.risk,tier:finalTier,actionText:action,entities:initial.worldEntities??[],inGameTime:nextHours,createId:this.ports.createId,now:createdAt});
    const checkpoint=advanceWorldCheckpoints({previousHours,nextHours,entities:reaction.entities,createId:this.ports.createId,now:createdAt});
    const nextEntities=checkpoint.entities;
    const nextEvents=[...(initial.worldEvents??[]),...reaction.events,...checkpoint.events].slice(-2000);
    consequenceNotes.push(...reaction.summary);
    const uniqueNotes=[...new Set(consequenceNotes)].slice(0,6);
    const player={id:playerId,role:'player' as const,text:action,actionId:playerId,...(rollIds.length?{rollIds}:{}),...(uniqueNotes.length?{consequences:uniqueNotes}:{}),turnStatus:'pending' as const,createdAt};
    const pending=CampaignSchema.parse({...initial,character:nextCharacter,rollHistory:nextRolls,inGameHours:nextHours,...(nextEntities.length?{worldEntities:nextEntities}:{}),...(nextEvents.length?{worldEvents:nextEvents}:{}),turns:[...priorTurns,player],updatedAt:createdAt});
    await this.ports.save(pending);this.publish(pending);return pending;
   });
   try{return await this.complete(campaignId,turnId,await this.narrative(prepared,action,turnId));}catch(error){throw new PendingTurnError(turnId,error);}
  }finally{this.activeCampaigns.delete(campaignId);}
 }
 async retryNarration(campaignId:string,turnId:string):Promise<Campaign>{if(this.activeCampaigns.has(campaignId))throw new Error('A story turn is already in progress for this campaign.');this.activeCampaigns.add(campaignId);try{const campaign=await this.ports.load(campaignId);if(!campaign)throw new Error('This campaign could not be found.');const player=campaign.turns.find(turn=>turn.id===turnId&&turn.role==='player'&&turn.turnStatus==='pending');if(!player)throw new Error('This action no longer needs a response.');const result=await this.narrative(campaign,player.text,turnId);return this.complete(campaignId,turnId,result);}finally{this.activeCampaigns.delete(campaignId);}}
 async changeHitPoints(campaignId:string,delta:number):Promise<Campaign>{return this.exclusive(campaignId,async()=>{const current=await this.ports.load(campaignId);if(!current?.character)throw new Error('Create a character before changing hit points.');const updated=CampaignSchema.parse({...current,character:{...current.character,hp:adjustHitPoints(current.character.hp,current.character.maxHp,delta)},updatedAt:this.ports.now()});await this.ports.save(updated);this.publish(updated);return updated;});}
 async dismissCondition(campaignId:string,conditionId:string):Promise<Campaign>{return this.exclusive(campaignId,async()=>{const current=await this.ports.load(campaignId);if(!current?.character)throw new Error('Create a character before updating conditions.');const updated=CampaignSchema.parse({...current,character:{...current.character,conditions:removeCondition(current.character.conditions,conditionId)},updatedAt:this.ports.now()});await this.ports.save(updated);this.publish(updated);return updated;});}
 async updateAbilityStatus(campaignId:string,abilityId:string,status:AbilityStatus):Promise<Campaign>{return this.exclusive(campaignId,async()=>{const current=await this.ports.load(campaignId);if(!current?.character)throw new Error('Create a character before updating abilities.');const now=this.ports.now();const updated=CampaignSchema.parse({...current,character:{...current.character,abilities:setAbilityStatus(current.character.abilities,abilityId,status,now)},updatedAt:now});await this.ports.save(updated);this.publish(updated);return updated;});}
 async evolveCharacterAbility(campaignId:string,abilityId:string,branchId:string):Promise<Campaign>{return this.exclusive(campaignId,async()=>{const current=await this.ports.load(campaignId);if(!current?.character)throw new Error('Create a character before evolving abilities.');const now=this.ports.now();const {abilities}=evolveAbility(current.character.abilities,abilityId,branchId,this.ports.createId(),now);const updated=CampaignSchema.parse({...current,character:{...current.character,abilities},updatedAt:now});await this.ports.save(updated);this.publish(updated);return updated;});}
 async beginEncounter(campaignId:string,title:string,enemies:EnemyTemplate[]):Promise<Campaign>{return this.exclusive(campaignId,async()=>{const current=await this.ports.load(campaignId);if(!current?.character)throw new Error('Create a character before starting combat.');const now=this.ports.now();const encounter=startEncounter({id:this.ports.createId(),title,character:current.character,enemies,now},this.ports.randomInt);const playerHp=encounter.combatants.find(c=>c.kind==='player')?.hp??current.character.hp;const updated=CampaignSchema.parse({...current,character:{...current.character,hp:playerHp},encounter,updatedAt:now});await this.ports.save(updated);this.publish(updated);return updated;});}
 async combatAttack(campaignId:string,targetId:string):Promise<Campaign>{return this.exclusive(campaignId,async()=>{const current=await this.ports.load(campaignId);if(!current?.character||!current.encounter)throw new Error('No active encounter.');const now=this.ports.now();const {encounter,characterHp}=performPlayerAttack(current.encounter,current.character,targetId,now,this.ports.randomInt);const wonNow=current.encounter.status==='active'&&encounter.status==='victory';const inventory=wonNow?grantInventoryItem(current.character.inventory??[],'Healing Tonic','consumable',this.ports.createId()):(current.character.inventory??[]);const nextEncounter=wonNow?{...encounter,log:[...encounter.log,'Loot claimed: Healing Tonic'].slice(-200)}:encounter;const impact=evaluateEncounterWorldImpact({title:nextEncounter.title,status:nextEncounter.status,entities:current.worldEntities??[],inGameTime:current.inGameHours??0,createId:this.ports.createId,now});const nextEvents=[...(current.worldEvents??[]),...impact.events].slice(-2000);const updated=CampaignSchema.parse({...current,character:{...current.character,hp:characterHp,inventory},encounter:nextEncounter,...(impact.entities.length?{worldEntities:impact.entities}:{}),...(nextEvents.length?{worldEvents:nextEvents}:{}),updatedAt:now});await this.ports.save(updated);this.publish(updated);return updated;});}
 async combatDefend(campaignId:string):Promise<Campaign>{return this.exclusive(campaignId,async()=>{const current=await this.ports.load(campaignId);if(!current?.character||!current.encounter)throw new Error('No active encounter.');const now=this.ports.now();const {encounter,characterHp}=performPlayerDefend(current.encounter,current.character,now,this.ports.randomInt);const updated=CampaignSchema.parse({...current,character:{...current.character,hp:characterHp},encounter,updatedAt:now});await this.ports.save(updated);this.publish(updated);return updated;});}
 async combatFlee(campaignId:string):Promise<Campaign>{return this.exclusive(campaignId,async()=>{const current=await this.ports.load(campaignId);if(!current?.character||!current.encounter)throw new Error('No active encounter.');const now=this.ports.now();const {encounter,characterHp}=attemptFleeEncounter(current.encounter,current.character,now,this.ports.randomInt);const impact=evaluateEncounterWorldImpact({title:encounter.title,status:encounter.status,entities:current.worldEntities??[],inGameTime:current.inGameHours??0,createId:this.ports.createId,now});const nextEvents=[...(current.worldEvents??[]),...impact.events].slice(-2000);const updated=CampaignSchema.parse({...current,character:{...current.character,hp:characterHp},encounter,...(impact.entities.length?{worldEntities:impact.entities}:{}),...(nextEvents.length?{worldEvents:nextEvents}:{}),updatedAt:now});await this.ports.save(updated);this.publish(updated);return updated;});}
 async advanceTime(campaignId:string,hours=4,rest=false):Promise<Campaign>{return this.exclusive(campaignId,async()=>{const current=await this.ports.load(campaignId);if(!current)throw new Error('This campaign could not be found.');const now=this.ports.now();const previousHours=current.inGameHours??0;const nextHours=previousHours+Math.max(1,Math.min(24,Math.floor(hours)));const checkpoint=advanceWorldCheckpoints({previousHours,nextHours,entities:current.worldEntities??[],createId:this.ports.createId,now});let character=current.character;const events=[...checkpoint.events];if(rest&&character){const healedHp=adjustHitPoints(character.hp,character.maxHp,1);const cleared=removeCondition(character.conditions,'arcane-strain');character={...character,hp:healedHp,conditions:cleared};events.push({id:this.ports.createId(),cause:`Rested for ${nextHours-previousHours} hours`,tier:'personal',affectedEntityIds:[],effects:['Recovered 1 HP and eased Arcane Strain'],inGameTime:nextHours,createdAt:now});}const nextEvents=[...(current.worldEvents??[]),...events].slice(-2000);const updated=CampaignSchema.parse({...current,character,inGameHours:nextHours,...(checkpoint.entities.length?{worldEntities:checkpoint.entities}:{}),...(nextEvents.length?{worldEvents:nextEvents}:{}),updatedAt:now});await this.ports.save(updated);this.publish(updated);return updated;});}
 async toggleInventoryItem(campaignId:string,itemId:string):Promise<Campaign>{return this.exclusive(campaignId,async()=>{const current=await this.ports.load(campaignId);if(!current?.character)throw new Error('Create a character before updating inventory.');const inventory=(current.character.inventory??[]).map(item=>item.id===itemId?{...item,equipped:!item.equipped}:item);const updated=CampaignSchema.parse({...current,character:{...current.character,inventory},updatedAt:this.ports.now()});await this.ports.save(updated);this.publish(updated);return updated;});}
 async addInventoryItem(campaignId:string,name:string,kind:InventoryItem['kind']='misc'):Promise<Campaign>{return this.exclusive(campaignId,async()=>{const current=await this.ports.load(campaignId);if(!current?.character)throw new Error('Create a character before adding inventory.');const clean=name.trim();if(!clean)throw new Error('Enter an item name.');const item:InventoryItem={id:this.ports.createId(),name:clean.slice(0,80),kind,quantity:1,equipped:false};const updated=CampaignSchema.parse({...current,character:{...current.character,inventory:[...(current.character.inventory??[]),item]},updatedAt:this.ports.now()});await this.ports.save(updated);this.publish(updated);return updated;});}
 async setQuestStatus(campaignId:string,questId:string,status:Quest['status']):Promise<Campaign>{return this.exclusive(campaignId,async()=>{const current=await this.ports.load(campaignId);if(!current)throw new Error('This campaign could not be found.');const now=this.ports.now();const quests=(current.quests??[]).map(quest=>quest.id===questId?{...quest,status,updatedAt:now}:quest);const updated=CampaignSchema.parse({...current,quests,updatedAt:now});await this.ports.save(updated);this.publish(updated);return updated;});}
 async closeEncounter(campaignId:string):Promise<Campaign>{return this.exclusive(campaignId,async()=>{const current=await this.ports.load(campaignId);if(!current)throw new Error('This campaign could not be found.');const updated=CampaignSchema.parse({...current,encounter:null,updatedAt:this.ports.now()});await this.ports.save(updated);this.publish(updated);return updated;});}
 async roll(campaignId:string,request:CheckRequest):Promise<{campaign:Campaign;record:RollHistoryEntry}>{return this.exclusive(campaignId,async()=>{const current=await this.ports.load(campaignId);if(!current?.character)throw new Error('Create a character before rolling.');const character=current.character;const record=resolveCheck({id:this.ports.createId(),campaignId,actionId:this.ports.createId(),...request,attributes:character.attributes,level:character.level,skillProficiencies:character.skillProficiencies,savingThrowProficiencies:character.savingThrowProficiencies,conditions:character.conditions.map(condition=>condition.name),createdAt:this.ports.now()},this.ports.randomInt);const campaign=CampaignSchema.parse({...current,rollHistory:[...current.rollHistory,record],updatedAt:record.createdAt});await this.ports.save(campaign);this.publish(campaign);return {campaign,record};});}
}

import { getCampaign, saveCampaign } from '../data/db';
import { createCompatibleProvider, loadProviderConfig } from '../ai/provider';
import { narrateTurn } from '../engine/story';
export function createDefaultTurnCoordinator(){return new TurnCoordinator({load:getCampaign,save:saveCampaign,offline:narrateTurn,providerConfig:loadProviderConfig,generate:(config,context)=>createCompatibleProvider(config).generate(context),createId:()=>crypto.randomUUID(),now:()=>new Date().toISOString()});}