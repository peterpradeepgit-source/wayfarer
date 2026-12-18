import { z } from 'zod';
import { AbilityNameSchema, ActionCategorySchema, SkillSchema, type ActionCategory } from '../../domain';
import { SRD_52_SKILL_ABILITIES } from '../rules/srd52';

export { ActionCategorySchema, type ActionCategory };
export const ProposedCheckSchema=z.object({kind:z.enum(['ability_check','skill_check']),ability:AbilityNameSchema,skill:SkillSchema.optional(),dc:z.number().int().min(5).max(30),dcLabel:z.string().min(1).max(40)}).strict();
export const ActionStepSchema=z.object({text:z.string().min(1).max(400),category:ActionCategorySchema,proposedCheck:ProposedCheckSchema.optional(),requiresCheck:z.boolean(),risk:z.enum(['low','moderate','high'])}).strict();
export const ActionInterpretationSchema=z.object({category:ActionCategorySchema,intent:z.string().min(1).max(1000),approach:z.string().min(1).max(1000),target:z.string().max(200).optional(),steps:z.array(ActionStepSchema).max(3).optional(),checkLikely:z.boolean(),requiresCheck:z.boolean().optional(),proposedCheck:ProposedCheckSchema.optional(),potentialBacklash:z.string().max(200).optional(),risk:z.enum(['low','moderate','high'])}).strict();
export type ProposedCheck=z.infer<typeof ProposedCheckSchema>;
export type ActionStep=z.infer<typeof ActionStepSchema>;
export type ActionInterpretation=z.infer<typeof ActionInterpretationSchema>;

const categories:Array<[ActionCategory,RegExp]>=[
 ['combat',/\b(attack|strike|fight|shoot|stab|punch|defend|disarm|weapon|combat)\b/],
 ['magical',/\b(cast|spell|magic|arcane|enchant|curse|ritual|summon|channel)\b/],
 ['social',/\b(talk|ask|speak|greet|persuade|deceive|intimidate|convince|negotiate|tell|bluff|threaten|bribe)\b/],
 ['investigation',/\b(inspect|search|examine|investigate|study|look|listen|read|decode|cipher)\b/],
 ['stealth',/\b(sneak|hide|conceal|quietly|sneaking|pickpocket)\b/],
 ['survival',/\b(survive|forage|camp|hunt|navigate|track|weather|shelter)\b/],
 ['crafting',/\b(craft|repair|build|brew|forge|make|mix)\b/],
 ['exploration',/\b(approach|enter|leave|travel|cross|follow|explore|go|move|open)\b/],
 ['physical',/\b(push|pull|lift|break|jump|run|swim|carry|climb)\b/],
];

function proposeCheck(category:ActionCategory,normalized:string,risk:'low'|'moderate'|'high'):{requiresCheck:boolean;proposedCheck?:ProposedCheck;potentialBacklash?:string}{
 if(category==='combat'){
  const agile=/\b(shoot|bow|arrow|dodge|dagger|finesse|parry)\b/.test(normalized);
  const skill=agile?'acrobatics':'athletics';
  return {requiresCheck:true,proposedCheck:{kind:'skill_check',skill,ability:SRD_52_SKILL_ABILITIES[skill],dc:14,dcLabel:'Medium (DC 14)'},potentialBacklash:'Counterstrike or physical injury on failure'};
 }
 if(category==='magical'){
  return {requiresCheck:true,proposedCheck:{kind:'skill_check',skill:'arcana',ability:SRD_52_SKILL_ABILITIES.arcana,dc:15,dcLabel:'Medium (DC 15)'},potentialBacklash:'Arcane backlash or loss of control on failure'};
 }
 if(category==='stealth'){
  return {requiresCheck:true,proposedCheck:{kind:'skill_check',skill:'stealth',ability:SRD_52_SKILL_ABILITIES.stealth,dc:13,dcLabel:'Moderate (DC 13)'},potentialBacklash:'Exposure or heightened alert on failure'};
 }
 if(category==='physical'){
  const agile=/\b(balance|acrobat|flip|tumble|dodge|leap|jump)\b/.test(normalized);
  const skill=agile?'acrobatics':'athletics';
  const dc=risk==='high'?15:13;
  return {requiresCheck:true,proposedCheck:{kind:'skill_check',skill,ability:SRD_52_SKILL_ABILITIES[skill],dc,dcLabel:risk==='high'?'Medium (DC 15)':'Moderate (DC 13)'},potentialBacklash:risk==='high'?'Hard impact or physical strain on failure':'Lost footing on failure'};
 }
 if(category==='survival'){
  return {requiresCheck:true,proposedCheck:{kind:'skill_check',skill:'survival',ability:SRD_52_SKILL_ABILITIES.survival,dc:13,dcLabel:'Moderate (DC 13)'},potentialBacklash:'Lost time or rougher terrain on failure'};
 }
 if(category==='social'){
  const stakes=/\b(persuade|convince|deceive|bluff|intimidate|threaten|bribe|negotiate)\b/.test(normalized)||risk==='high';
  if(!stakes)return {requiresCheck:false};
  const skill=/\b(deceive|bluff|lie)\b/.test(normalized)?'deception':/\b(intimidate|threaten)\b/.test(normalized)?'intimidation':'persuasion';
  return {requiresCheck:true,proposedCheck:{kind:'skill_check',skill,ability:SRD_52_SKILL_ABILITIES[skill],dc:13,dcLabel:'Moderate (DC 13)'},potentialBacklash:'Suspicion or cooled disposition on failure'};
 }
 if(category==='investigation'){
  const activeSearch=/\b(search|investigate|decode|cipher|trap|lock|hidden|secret|wax|seal|rune)\b/.test(normalized)||risk==='high';
  if(!activeSearch)return {requiresCheck:false};
  const skill=/\b(listen|spot|watch)\b/.test(normalized)?'perception':'investigation';
  return {requiresCheck:true,proposedCheck:{kind:'skill_check',skill,ability:SRD_52_SKILL_ABILITIES[skill],dc:12,dcLabel:'Easy-Medium (DC 12)'},potentialBacklash:'Missed clue or wasted time on failure'};
 }
 if(category==='crafting'){
  return {requiresCheck:true,proposedCheck:{kind:'skill_check',skill:'sleightOfHand',ability:SRD_52_SKILL_ABILITIES.sleightOfHand,dc:13,dcLabel:'Moderate (DC 13)'},potentialBacklash:'Botched materials or minor mishap on failure'};
 }
 if(risk==='high'){
  return {requiresCheck:true,proposedCheck:{kind:'ability_check',ability:'wisdom',dc:14,dcLabel:'Medium (DC 14)'},potentialBacklash:'Unexpected hazard on failure'};
 }
 return {requiresCheck:false};
}

function classifySegment(segment:string){
 const normalized=segment.toLowerCase();
 const category=categories.find(([,pattern])=>pattern.test(normalized))?.[0]??'custom';
 const risk:'low'|'moderate'|'high'=category==='combat'||category==='magical'||/\b(risk|danger|edge|unstable|force|leap|fall|fire)\b/.test(normalized)?'high':category==='social'||category==='stealth'||category==='investigation'?'moderate':'low';
 const check=proposeCheck(category,normalized,risk);
 return {category,risk,check};
}

/** Classifies player intent (including sequential compound steps) as a proposal only; never resolves success or changes state. */
export function interpretAction(rawAction:string):ActionInterpretation{
 const parsed=rawAction.trim().replace(/\s+/g,' ');if(!parsed)throw new Error('Describe an action before submitting it.');
 const rawSteps=parsed.split(/\s*(?:;\s*|\b(?:and\s+then|then)\b)\s*/i).map(step=>step.trim()).filter(Boolean).slice(0,3);
 const parsedSteps:ActionStep[]=rawSteps.length>1?rawSteps.map(text=>{
  const {category,risk,check}=classifySegment(text);
  return {text:text.slice(0,400),category,risk,requiresCheck:check.requiresCheck,...(check.proposedCheck?{proposedCheck:check.proposedCheck}:{})};
 }):[];
 const primary=parsedSteps.find(step=>step.requiresCheck)??parsedSteps[0];
 const top=primary?{category:primary.category,risk:primary.risk,check:{requiresCheck:primary.requiresCheck,proposedCheck:primary.proposedCheck,potentialBacklash:classifySegment(primary.text).check.potentialBacklash}}:classifySegment(parsed);
 const match=/\b(?:at|to|with|against|inside|into|from|on|about)\s+(.{1,200})$/i.exec(parsed);
 return ActionInterpretationSchema.parse({category:top.category,intent:parsed,approach:parsed,...(match?{target:match[1].replace(/[.!?]+$/,'')}:{}),...(parsedSteps.length>1?{steps:parsedSteps}:{}),checkLikely:top.check.requiresCheck||top.risk==='high',requiresCheck:top.check.requiresCheck,...(top.check.proposedCheck?{proposedCheck:top.check.proposedCheck}:{}),...(top.check.potentialBacklash?{potentialBacklash:top.check.potentialBacklash}:{}),risk:top.risk});
}