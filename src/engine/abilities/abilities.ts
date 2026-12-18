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

/** Bounded mastery modifier for learned/mastered abilities; never grants unlimited bonuses. */
export function masteryModifier(ability:Ability):RollModifier|undefined {
 if(ability.status!=='learned'&&ability.status!=='mastered')return undefined;
 const value=ability.stage==='master'?2:ability.stage==='adept'||ability.stage==='expert'?1:0;
 if(!value)return undefined;
 return {source:`${ability.homebrew?'Homebrew mastery':'Mastery'} (${ability.name})`,value,stackGroup:'ability-mastery',stackRule:'highest'};
}

type RulesetAbilityTemplate=Omit<Ability,'id'|'status'|'source'|'homebrew'|'stage'|'masteryXp'|'successfulUses'|'failedUses'|'lastContextHash'|'evolvedFromId'|'evolutionBranch'|'createdAt'|'updatedAt'>;

export const SRD_RULESET_ABILITIES:Record<string,RulesetAbilityTemplate>={
 'light':{name:'Light',type:'spell',category:'magical',description:'SRD 5.2.1 evocation cantrip creating bright illumination (20 ft) and dim light (20 ft).',ability:'intelligence',skill:'arcana',resourceCost:'1 action · Cantrip',limitations:'Single object at touch range; lasts 1 hour.'},
 'mage hand':{name:'Mage Hand',type:'spell',category:'magical',description:'SRD 5.2.1 conjuration cantrip summoning a spectral floating hand for light manipulation.',ability:'intelligence',skill:'arcana',resourceCost:'1 action · Cantrip',limitations:'30 ft range; lifts up to 10 lb and cannot attack.'},
 'minor illusion':{name:'Minor Illusion',type:'spell',category:'magical',description:'SRD 5.2.1 illusion cantrip producing a simple sound or stationary image.',ability:'intelligence',skill:'arcana',resourceCost:'1 action · Cantrip',limitations:'30 ft range; fits within a 5-foot cube for 1 minute.'},
 'fire bolt':{name:'Fire Bolt',type:'spell',category:'combat',description:'SRD 5.2.1 evocation cantrip hurling a mote of fire at one target.',ability:'intelligence',skill:'arcana',resourceCost:'1 action · Cantrip',limitations:'120 ft range; requires a ranged spell attack roll.'},
 'magic missile':{name:'Magic Missile',type:'spell',category:'combat',description:'SRD 5.2.1 1st-level evocation spell firing glowing darts of force.',ability:'intelligence',skill:'arcana',resourceCost:'1 action · 1st-level slot',limitations:'120 ft range; consumes a 1st-level spell slot.'},
 'shield':{name:'Shield',type:'spell',category:'magical',description:'SRD 5.2.1 1st-level abjuration spell raising an invisible barrier of force.',ability:'intelligence',skill:'arcana',resourceCost:'1 reaction · 1st-level slot',limitations:'Personal barrier lasting until the start of your next turn.'},
 'detect magic':{name:'Detect Magic',type:'spell',category:'investigation',description:'SRD 5.2.1 1st-level divination spell revealing magical auras within 30 feet.',ability:'intelligence',skill:'arcana',resourceCost:'1 action · 1st-level / Ritual',limitations:'Requires concentration up to 10 minutes; blocked by thick stone or lead.'},
 'cure wounds':{name:'Cure Wounds',type:'spell',category:'magical',description:'SRD 5.2.1 1st-level evocation spell mending wounds through touch.',ability:'wisdom',skill:'medicine',resourceCost:'1 action · 1st-level slot',limitations:'Touch range; consumes a 1st-level spell slot.'},
 'healing word':{name:'Healing Word',type:'spell',category:'magical',description:'SRD 5.2.1 1st-level evocation spell speaking a brief restorative word at range.',ability:'wisdom',skill:'medicine',resourceCost:'1 bonus action · 1st-level slot',limitations:'60 ft range; consumes a 1st-level spell slot.'},
 'sacred flame':{name:'Sacred Flame',type:'spell',category:'combat',description:'SRD 5.2.1 evocation cantrip calling flame-like radiance down onto one creature.',ability:'wisdom',skill:'religion',resourceCost:'1 action · Cantrip',limitations:'60 ft range; target avoids on a successful Dexterity save.'},
 'vicious mockery':{name:'Vicious Mockery',type:'spell',category:'social',description:'SRD 5.2.1 enchantment cantrip weaving psychic barbs into sharp insults.',ability:'charisma',skill:'performance',resourceCost:'1 action · Cantrip',limitations:'60 ft range; target must hear and make a Wisdom save.'},
 'thunderwave':{name:'Thunderwave',type:'spell',category:'combat',description:'SRD 5.2.1 1st-level evocation spell unleashing a wave of thunderous force.',ability:'charisma',skill:'arcana',resourceCost:'1 action · 1st-level slot',limitations:'15-foot cube; audible up to 300 feet away.'},
 'goodberry':{name:'Goodberry',type:'spell',category:'survival',description:'SRD 5.2.1 transmutation spell infusing up to ten berries with restorative nourishment.',ability:'wisdom',skill:'survival',resourceCost:'1 action · 1st-level slot',limitations:'Berries lose potency after 24 hours.'},
 "hunter's mark":{name:"Hunter's Mark",type:'spell',category:'survival',description:'SRD 5.2.1 1st-level divination spell mystically marking a quarry for tracking.',ability:'wisdom',skill:'survival',resourceCost:'1 bonus action · 1st-level slot',limitations:'90 ft range; requires concentration.'},
 'second wind':{name:'Second Wind',type:'special',category:'survival',description:'SRD 5.2.1 Fighter feature drawing on stamina reserves to recover mid-fight.',ability:'constitution',skill:'athletics',resourceCost:'1 bonus action · 1/short rest',limitations:'Personal recovery; recharges on a short or long rest.'},
 'action surge':{name:'Action Surge',type:'special',category:'combat',description:'SRD 5.2.1 Fighter feature pushing past normal limits for an extra burst of effort.',ability:'strength',skill:'athletics',resourceCost:'Free · 1/short rest',limitations:'Once per turn; recharges on a short or long rest.'},
 'sneak attack':{name:'Sneak Attack',type:'special',category:'combat',description:'SRD 5.2.1 Rogue feature exploiting a distraction to strike a target cleanly.',ability:'dexterity',skill:'stealth',resourceCost:'1/turn · Finesse/Ranged',limitations:'Requires advantage or an engaged ally within 5 feet.'},
 'cunning action':{name:'Cunning Action',type:'skill',category:'stealth',description:'SRD 5.2.1 Rogue feature using quick reflexes to Dash, Disengage, or Hide.',ability:'dexterity',skill:'stealth',resourceCost:'1 bonus action',limitations:'Covers Dash, Disengage, or Hide only.'},
 'favored enemy':{name:'Favored Enemy',type:'trait',category:'survival',description:'SRD 5.2.1 Ranger feature sharpening recall and tracking against practiced quarries.',ability:'wisdom',skill:'survival',resourceCost:'Passive',limitations:'Applies to tracking and lore about studied foes.'},
 'bardic inspiration':{name:'Bardic Inspiration',type:'special',category:'social',description:'SRD 5.2.1 Bard feature stirring allies through music or words.',ability:'charisma',skill:'performance',resourceCost:'1 bonus action · Long rest',limitations:'Grants one inspiration die within 60 feet.'},
 'arcane recovery':{name:'Arcane Recovery',type:'special',category:'magical',description:'SRD 5.2.1 Wizard feature studying a spellbook during rest to regain magical focus.',ability:'intelligence',skill:'arcana',resourceCost:'Short rest · 1/day',limitations:'Usable once per day during a short rest.'},
};

export function findSrdAbilityTemplate(phrase:string):RulesetAbilityTemplate|undefined {
 const key=phrase.trim().toLowerCase().replace(/’/g,"'");
 return SRD_RULESET_ABILITIES[key];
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
 const srdMatch=findSrdAbilityTemplate(rawPhrase);
 if(srdMatch){
  return {
   proposed:{
    ...srdMatch,
    source:'ruleset',
    status:'proposed',
    homebrew:false,
    stage:'novice',
    masteryXp:0,
    successfulUses:0,
    failedUses:0,
   },
  };
 }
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
  return {ability:created,summary:[`Ability learned: ${created.name}${created.homebrew?' (Homebrew)':' (SRD 5.2.1)'}`]};
 }
 if(succeeded){
  const created=AbilitySchema.parse({...base,id:input.id,status:'experimental',masteryXp:5,successfulUses:1,lastContextHash:contextHash,createdAt:input.now,updatedAt:input.now});
  return {ability:created,summary:[`Discovered experimental ability: ${created.name}${created.homebrew?' (Homebrew)':' (SRD 5.2.1)'}`]};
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