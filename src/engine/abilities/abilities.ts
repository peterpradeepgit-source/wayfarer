import type { Ability, AbilityMasteryStage, AbilityName, AbilityStatus, ActionCategory, ActionOutcome, RollModifier, Skill } from '../../domain';
import { AbilitySchema } from '../../domain';

const STAGE_THRESHOLDS:Array<[AbilityMasteryStage,number]>=[
 ['master',200],
 ['expert',130],
 ['adept',70],
 ['apprentice',30],
 ['novice',0],
];

export function stageForXp(xp:number):AbilityMasteryStage {
 return STAGE_THRESHOLDS.find(([,threshold])=>xp>=threshold)?.[0]??'novice';
}

/** Bounded homebrew mastery modifier for learned/mastered abilities; never grants unlimited bonuses. */
export function masteryModifier(ability:Ability):RollModifier|undefined {
 if(ability.status!=='learned'&&ability.status!=='mastered')return undefined;
 const value=ability.stage==='master'?2:ability.stage==='adept'||ability.stage==='expert'?1:0;
 if(!value)return undefined;
 return {source:`Homebrew mastery (${ability.name})`,value,stackGroup:'ability-mastery',stackRule:'highest'};
}

function titleCase(text:string){
 return text.trim().split(/\s+/).map(word=>word.charAt(0).toUpperCase()+word.slice(1).toLowerCase()).join(' ');
}

export type AbilityAttempt = {
 matched?:Ability;
 proposed?:Omit<Ability,'id'|'createdAt'|'updatedAt'>;
};

export function detectAbilityAttempt(
 rawAction:string,
 category:ActionCategory,
 existing:Ability[],
 check?:{ability:AbilityName;skill?:Skill},
):AbilityAttempt {
 const normalized=rawAction.toLowerCase();
 const matched=existing.find(ability=>ability.status!=='rejected'&&ability.status!=='dormant'&&normalized.includes(ability.name.toLowerCase()));
 if(matched)return {matched};

 const spellMatch=/\b(?:cast|channel|conjure|invoke|summon|unleash|weave)\s+([a-z][a-z' -]{2,40}?)(?=\s+(?:at|on|to|toward|against|with|into|from|near|around|to)\b|[.!?,;]|$)/i.exec(rawAction);
 const techMatch=/\b(?:use|perform|execute|practice|brew)\s+(?:my\s+|a\s+|an\s+|the\s+)?([a-z][a-z' -]{2,40}?\b(?:stance|strike|step|bolt|ward|shield|salve|flare|spark|pulse|veil|grasp|surge|whisper))\b/i.exec(rawAction);
 const rawPhrase=(spellMatch?.[1]??techMatch?.[1]??'').replace(/^(?:a|an|the|my|some|dark|wild)\s+/i,'').trim();
 if(!rawPhrase){
  if(category!=='magical')return {};
  return {
   proposed:{
    name:'Improvised Arcana',
    type:'spell',
    category:'magical',
    description:'An unrefined magical surge shaped from immediate intent.',
    source:'discovery',
    status:'proposed',
    homebrew:true,
    ability:check?.ability??'intelligence',
    ...(check?.skill?{skill:check.skill}:{}),
    resourceCost:'1 action · Focus',
    limitations:'Single immediate effect; high risk of Arcane Strain on failure or tight margins.',
    stage:'novice',
    masteryXp:0,
    successfulUses:0,
    failedUses:0,
   },
  };
 }

 const name=titleCase(rawPhrase).slice(0,60);
 const type:Ability['type']=category==='magical'||Boolean(spellMatch)?'spell':category==='crafting'?'skill':'special';
 return {
  proposed:{
   name,
   type,
   category,
   description:`Bounded homebrew ${type} discovered while attempting "${rawAction.trim().slice(0,120)}".`,
   source:'discovery',
   status:'proposed',
   homebrew:true,
   ability:check?.ability??(type==='spell'?'intelligence':'dexterity'),
   ...(check?.skill?{skill:check.skill}:{}),
   resourceCost:'1 action · Focus/Stamina',
   limitations:'Single target or close reach; requires a rule check under pressure and cannot bypass hard world limits.',
   stage:'novice',
   masteryXp:0,
   successfulUses:0,
   failedUses:0,
  },
 };
}

export function applyAbilityOutcome(input:{
 attempt:AbilityAttempt;
 tier:ActionOutcome;
 dc:number;
 contextKey:string;
 id:string;
 now:string;
}):{ability?:Ability;summary:string[]} {
 const succeeded=input.tier==='extraordinary_success'||input.tier==='success'||input.tier==='uncontrolled_success';
 const contextHash=input.contextKey.slice(0,120);

 if(input.attempt.matched){
  const current=input.attempt.matched;
  if(current.status==='proposed'){
   if(succeeded){
    const next=AbilitySchema.parse({...current,status:'experimental',successfulUses:current.successfulUses+1,masteryXp:current.masteryXp+5,lastContextHash:contextHash,updatedAt:input.now});
    return {ability:next,summary:[`Ability discovered: ${next.name} (Experimental)`]};
   }
   const next=AbilitySchema.parse({...current,failedUses:current.failedUses+1,updatedAt:input.now});
   return {ability:next,summary:[]};
  }
  if(current.status==='experimental'){
   if(succeeded&&input.dc>=8&&current.lastContextHash!==contextHash){
    const uses=current.successfulUses+1;
    const learned=uses>=2||input.tier==='extraordinary_success';
    const xpGain=input.dc>=12?(learned?15:10):5;
    const masteryXp=current.masteryXp+xpGain;
    const stage=stageForXp(masteryXp);
    const next=AbilitySchema.parse({...current,status:learned?'learned':'experimental',successfulUses:uses,masteryXp,stage,lastContextHash:contextHash,updatedAt:input.now});
    return {ability:next,summary:[learned?`Ability learned: ${next.name} (+${xpGain} mastery XP)`:`Practiced ${next.name} (${uses}/2 meaningful uses to learn)`]};
   }
   if(input.tier==='partial_success'){
    const masteryXp=current.masteryXp+5;
    const next=AbilitySchema.parse({...current,masteryXp,stage:stageForXp(masteryXp),lastContextHash:contextHash,updatedAt:input.now});
    return {ability:next,summary:[`Experimental insight: ${next.name} (+5 mastery XP)`]};
   }
   const next=AbilitySchema.parse({...current,failedUses:current.failedUses+1,updatedAt:input.now});
   return {ability:next,summary:[]};
  }

  // learned or mastered
  if(input.tier==='failure'){
   const next=AbilitySchema.parse({...current,failedUses:current.failedUses+1,updatedAt:input.now});
   return {ability:next,summary:[]};
  }
  const repeated=current.lastContextHash===contextHash;
  if(repeated||input.dc<12){
   const next=AbilitySchema.parse({...current,successfulUses:current.successfulUses+1,updatedAt:input.now});
   return {ability:next,summary:[repeated?`No mastery XP for ${next.name}: repeated unchanged context`:`No mastery XP for ${next.name}: trivial task (DC < 12)`]};
  }
  const xpGain=input.tier==='extraordinary_success'?25:input.tier==='partial_success'?5:15;
  const masteryXp=current.masteryXp+xpGain;
  const stage=stageForXp(masteryXp);
  const status:AbilityStatus=stage==='master'?'mastered':current.status;
  const next=AbilitySchema.parse({...current,status,stage,masteryXp,successfulUses:current.successfulUses+1,lastContextHash:contextHash,updatedAt:input.now});
  const stageNote=stage!==current.stage?` → ${titleCase(stage)}`:'';
  return {ability:next,summary:[`Mastery: ${next.name} +${xpGain} XP${stageNote}`]};
 }

 if(!input.attempt.proposed)return {summary:[]};
 const base=input.attempt.proposed;
 if(input.tier==='extraordinary_success'){
  const created=AbilitySchema.parse({...base,id:input.id,status:'learned',masteryXp:15,successfulUses:1,lastContextHash:contextHash,createdAt:input.now,updatedAt:input.now});
  return {ability:created,summary:[`Ability learned: ${created.name} (Homebrew)`]};
 }
 if(succeeded){
  const created=AbilitySchema.parse({...base,id:input.id,status:'experimental',masteryXp:5,successfulUses:1,lastContextHash:contextHash,createdAt:input.now,updatedAt:input.now});
  return {ability:created,summary:[`Discovered experimental ability: ${created.name} (Homebrew)`]};
 }
 if(input.tier==='partial_success'){
  const created=AbilitySchema.parse({...base,id:input.id,status:'proposed',masteryXp:0,successfulUses:0,lastContextHash:contextHash,createdAt:input.now,updatedAt:input.now});
  return {ability:created,summary:[`Potential ability glimpsed: ${created.name} (Proposed)`]};
 }
 return {summary:[]};
}

export function upsertAbility(abilities:Ability[],next:Ability):Ability[] {
 const exists=abilities.some(item=>item.id===next.id);
 return exists?abilities.map(item=>item.id===next.id?next:item):[...abilities,next];
}

export function setAbilityStatus(abilities:Ability[],abilityId:string,status:AbilityStatus,now:string):Ability[] {
 return abilities.map(item=>item.id===abilityId?AbilitySchema.parse({...item,status,updatedAt:now}):item);
}

export type EvolutionBranch = {
 branchId:string;
 name:string;
 focus:string;
 type:Ability['type'];
 description:string;
 limitations:string;
 resourceCost:string;
 minStage:AbilityMasteryStage;
 minXp:number;
};

export function availableEvolutions(ability:Ability,allAbilities:Ability[]):EvolutionBranch[] {
 if(ability.status==='proposed'||ability.status==='rejected'||ability.status==='dormant')return [];
 if(ability.evolutionBranch||allAbilities.some(item=>item.evolvedFromId===ability.id))return [];
 if(ability.masteryXp<70)return [];
 if(ability.category==='magical'||ability.type==='spell'){
  return [
   {
    branchId:'precision',
    name:`Focused ${ability.name}`,
    focus:'Control & Precision',
    type:'spell',
    description:`Refines ${ability.name} into a disciplined single-target invocation with steadier control.`,
    limitations:'Single target only; cannot affect areas or bypass magic immunity.',
    resourceCost:'1 action · Focus',
    minStage:'adept',
    minXp:70,
   },
   {
    branchId:'surge',
    name:`Cascading ${ability.name}`,
    focus:'Area & Intensity',
    type:'spell',
    description:`Amplifies ${ability.name} across nearby targets at heightened risk of strain.`,
    limitations:'Hits up to two close targets; imposes higher risk of Arcane Strain on tight margins.',
    resourceCost:'1 action · Heavy Focus',
    minStage:'adept',
    minXp:70,
   },
  ];
 }
 if(ability.category==='combat'||ability.category==='physical'){
  return [
   {
    branchId:'guard',
    name:`${ability.name} Guard`,
    focus:'Defense & Counter',
    type:'special',
    description:`Adapts ${ability.name} to turn enemy momentum into defensive positioning.`,
    limitations:'Requires melee reach and a free stance transition.',
    resourceCost:'1 action · Stamina',
    minStage:'adept',
    minXp:70,
   },
   {
    branchId:'cleave',
    name:`${ability.name} Cleave`,
    focus:'Force & Momentum',
    type:'special',
    description:`Drives ${ability.name} through defenses with overwhelming follow-through.`,
    limitations:'Leaves an opening if the strike misses completely.',
    resourceCost:'1 action · Heavy Stamina',
    minStage:'adept',
    minXp:70,
   },
  ];
 }
 return [
  {
   branchId:'swift',
   name:`Swift ${ability.name}`,
   focus:'Speed & Subtlety',
   type:ability.type,
   description:`Streamlines ${ability.name} for discreet execution under pressure.`,
   limitations:'Subtle effect only; reduced scale compared to full preparation.',
   resourceCost:'1 quick action',
   minStage:'adept',
   minXp:70,
  },
  {
   branchId:'measured',
   name:`Measured ${ability.name}`,
   focus:'Reliability & Depth',
   type:ability.type,
   description:`Deepens ${ability.name} with methodical precision for difficult challenges.`,
   limitations:'Requires deliberate focus; ineffective if rushed.',
   resourceCost:'1 action · Concentration',
   minStage:'adept',
   minXp:70,
  },
 ];
}

export function evolveAbility(abilities:Ability[],abilityId:string,branchId:string,newId:string,now:string):{abilities:Ability[];evolved:Ability} {
 const base=abilities.find(item=>item.id===abilityId);
 if(!base)throw new Error('Base ability could not be found.');
 const branches=availableEvolutions(base,abilities);
 const branch=branches.find(item=>item.branchId===branchId);
 if(!branch)throw new Error('This evolution branch is not unlocked yet.');
 const evolved=AbilitySchema.parse({
  id:newId,
  name:branch.name,
  type:branch.type,
  category:base.category,
  description:branch.description,
  source:'discovery',
  status:'learned',
  homebrew:true,
  ability:base.ability,
  ...(base.skill?{skill:base.skill}:{}),
  resourceCost:branch.resourceCost,
  limitations:branch.limitations,
  stage:'novice',
  masteryXp:0,
  successfulUses:0,
  failedUses:0,
  evolvedFromId:base.id,
  evolutionBranch:branch.branchId,
  createdAt:now,
  updatedAt:now,
 });
 const updatedAbilities=abilities.map(item=>item.id===base.id?AbilitySchema.parse({...item,evolutionBranch:branch.branchId,updatedAt:now}):item);
 return {abilities:[...updatedAbilities,evolved],evolved};
}