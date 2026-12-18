import type { AbilityName, ActionOutcome, Attributes, RollHistoryEntry, RollModifier, Skill } from '../../domain';
import { RollHistorySchema } from '../../domain';
import { rollDice, type RandomInt } from './dice';

export const SRD_52_SKILL_ABILITIES:Record<Skill,AbilityName>={acrobatics:'dexterity',animalHandling:'wisdom',arcana:'intelligence',athletics:'strength',deception:'charisma',history:'intelligence',insight:'wisdom',intimidation:'charisma',investigation:'intelligence',medicine:'wisdom',nature:'intelligence',perception:'wisdom',performance:'charisma',persuasion:'charisma',religion:'intelligence',sleightOfHand:'dexterity',stealth:'dexterity',survival:'wisdom'};

export function abilityModifier(score:number){if(!Number.isInteger(score)||score<1||score>30)throw new RangeError('Ability score must be an integer from 1 to 30.');return Math.floor((score-10)/2);}
export function proficiencyBonus(level:number){if(!Number.isInteger(level)||level<1||level>20)throw new RangeError('Character level must be from 1 to 20.');return Math.ceil(level/4)+1;}
export function resolveAdvantageState(hasAdvantage:boolean,hasDisadvantage:boolean):'normal'|'advantage'|'disadvantage'{return hasAdvantage===hasDisadvantage?'normal':hasAdvantage?'advantage':'disadvantage';}

/** Wayfarer homebrew outcome tiering layered over SRD 5.2.1 check totals without changing SRD pass/fail. */
export function classifyOutcomeTier(total:number,dc:number,options:{risk:'low'|'moderate'|'high';isMagical?:boolean}={risk:'moderate'}):ActionOutcome {
 if(total>=dc+5)return 'extraordinary_success';
 if(total>=dc)return options.isMagical&&options.risk==='high'&&total<=dc+1?'uncontrolled_success':'success';
 return total>=dc-2&&dc>=10?'partial_success':'failure';
}

export type CheckInput={id:string;campaignId:string;actionId:string;kind:'ability_check'|'skill_check'|'saving_throw';ability:AbilityName;skill?:Skill;attributes:Attributes;level:number;skillProficiencies:Skill[];savingThrowProficiencies:AbilityName[];conditions?:string[];dc:number;advantage?:'normal'|'advantage'|'disadvantage';hasAdvantage?:boolean;hasDisadvantage?:boolean;modifiers?:RollModifier[];tier?:ActionOutcome;createdAt:string};
export type CheckRequest=Pick<CheckInput,'kind'|'ability'|'dc'> & Partial<Pick<CheckInput,'skill'|'modifiers'|'advantage'|'hasAdvantage'|'hasDisadvantage'>>;

function applyStackRules(modifiers:RollModifier[]){
 for(const modifier of modifiers)if(!modifier.stackGroup&&modifier.stackRule!=='stack')throw new Error('A non-stacking modifier rule requires a stack group.');
 const applied=new Set<RollModifier>();const groups=new Map<string,RollModifier[]>();
 for(const modifier of modifiers){if(!modifier.stackGroup){applied.add(modifier);continue;}const group=groups.get(modifier.stackGroup)??[];group.push(modifier);groups.set(modifier.stackGroup,group);}
 for(const [group,items] of groups){const rule=items[0].stackRule;if(items.some(item=>item.stackRule!==rule))throw new Error(`Stacking rule mismatch for modifier group "${group}".`);if(rule==='stack')items.forEach(item=>applied.add(item));else{const winner=items.reduce((chosen,item)=>rule==='highest'?(item.value>chosen.value?item:chosen):(item.value<chosen.value?item:chosen));applied.add(winner);}}
 return modifiers.map(modifier=>({source:modifier.source,value:modifier.value,applied:applied.has(modifier)}));
}

export function resolveCheck(input:CheckInput,randomInt?:RandomInt):RollHistoryEntry {
 if(!Number.isInteger(input.dc)||input.dc<0||input.dc>100)throw new RangeError('DC must be an integer from 0 to 100.');
 if(input.kind==='skill_check'){if(!input.skill)throw new Error('A skill check requires a skill.');if(SRD_52_SKILL_ABILITIES[input.skill]!==input.ability)throw new Error('The selected ability does not govern this skill in SRD 5.2.1.');}else if(input.skill)throw new Error('A skill can only be supplied for a skill check.');
 const isProficient=input.kind==='skill_check'?input.skillProficiencies.includes(input.skill!):input.kind==='saving_throw'?input.savingThrowProficiencies.includes(input.ability):false;
 const automatic:RollModifier[]=[{source:`${input.ability} modifier`,value:abilityModifier(input.attributes[input.ability]),stackRule:'stack'},...(isProficient?[{source:'Proficiency bonus',value:proficiencyBonus(input.level),stackRule:'stack' as const}]:[])];
 const modifiers=applyStackRules([...automatic,...(input.modifiers??[])]);const bonus=modifiers.reduce((sum,modifier)=>sum+(modifier.applied?modifier.value:0),0);
 const conditionNames=new Set((input.conditions??[]).map(name=>name.trim().toLowerCase()));const poisoned=conditionNames.has('poisoned')&&(input.kind==='ability_check'||input.kind==='skill_check');const arcaneStrain=conditionNames.has('arcane strain')&&input.skill==='arcana';const restrainedDexSave=conditionNames.has('restrained')&&input.kind==='saving_throw'&&input.ability==='dexterity';
 const hasAdvantage=(input.hasAdvantage??input.advantage==='advantage');const hasDisadvantage=(input.hasDisadvantage??input.advantage==='disadvantage')||poisoned||arcaneStrain||restrainedDexSave;
 const advantage=resolveAdvantageState(hasAdvantage,hasDisadvantage);const diceResults=rollDice(advantage==='normal'?'d20':'2d20',randomInt).diceResults;
 const keptResult=advantage==='normal'?diceResults[0]:advantage==='advantage'?Math.max(...diceResults):Math.min(...diceResults);const total=keptResult+bonus;
 return RollHistorySchema.parse({...input,expression:advantage==='normal'?'d20':`2d20 ${advantage==='advantage'?'(keep higher)':'(keep lower)'}`,diceResults,...(advantage==='normal'?{}:{keptResult}),advantage,modifiers,total,outcome:total>=input.dc?'success':'failure'});
}

export function adjustHitPoints(current:number,maximum:number,delta:number){if(![current,maximum,delta].every(Number.isInteger)||maximum<1||current<0||current>maximum)throw new RangeError('Hit point values must be valid integers within the maximum.');return Math.max(0,Math.min(maximum,current+delta));}
export function addCondition<T extends {id:string}>(conditions:T[],condition:T){return conditions.some(existing=>existing.id===condition.id)?conditions:[...conditions,condition];}
export function removeCondition<T extends {id:string}>(conditions:T[],conditionId:string){return conditions.filter(condition=>condition.id!==conditionId);}
