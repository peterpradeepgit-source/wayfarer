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
 ['magical',/\b(cast|spells?|magics?|arcane|enchant|curse|ritual|summon|channel|cantrips?|illusions?|glyph|sigil|engrave|engraved)\b/],
 ['social',/\b(talk|ask|speak|greet|persuade|deceive|intimidate|convince|negotiate|tell|bluff|threaten|bribe)\b/],
 ['investigation',/\b(inspect|search|examine|investigate|study|look|listen|read|decode|cipher)\b/],
 ['stealth',/\b(sneak|hide|conceal|quietly|sneaking|pickpocket)\b/],
 ['survival',/\b(survive|forage|camp|hunt|navigate|track|weather|shelter)\b/],
 ['crafting',/\b(craft|repair|build|brew|forge|make|mix|bandage|poultice|salve|potion|elixir|remedy|heal|healing|mend|cure)\b/],
 ['exploration',/\b(approach|enter|leave|travel|cross|follow|explore|go|move|open)\b/],
 ['physical',/\b(push|pull|lift|break|jump|run|swim|carry|climb)\b/],
];

const EASY_CUE=/\b(minor|simple|simpler|simplet|basic|cantrip|small|tiny|gentle|soft|subtle|careful|distracted|sleeping|unlocked|dim|cover|shadow|practice|experiment)\b/;
const HARD_CUE=/\b(master|ancient|cursed|forbidden|grand|impossible|blind|vault|giant|dragon|heavy|fortified|heavily)\b/;
const DANGEROUS_MAGIC_CUE=/\b(dark|curse|forbidden|blood|summon|fireball|lightning|blast|bolt|strike|kill|destroy|explosion|ritual|necromanc)/;
export const isDangerousMagic=(text:string)=>DANGEROUS_MAGIC_CUE.test(text.toLowerCase());
const CANTRIP_MAGIC_CUE=/\b(light|glow|illuminate|hover|float|move|whisper|cantrip|minor|simple|simpler|simplet|basic|tiny|gentle|soft|warm|chill)\b/;
const MODERATE_MAGIC_CUE=/\b(heal|healing|cure|mend|restore|soothe|calm|purify|cleanse|illusion|derive|ward|shield|mirror|practice|experiment|detect|sense|identify|scry|reveal|prepare|bind|engrave|engraved|glyph|sigil)\b/;

function dcLabelFor(dc:number){
 if(dc<=7)return `Very Easy (DC ${dc})`;
 if(dc<=11)return `Easy (DC ${dc})`;
 if(dc<=13)return `Moderate (DC ${dc})`;
 if(dc<=17)return `Medium (DC ${dc})`;
 if(dc<=22)return `Hard (DC ${dc})`;
 return `Very Hard (DC ${dc})`;
}

function scaledCheck(kind:'ability_check'|'skill_check',ability:ProposedCheck['ability'],skill:ProposedCheck['skill']|undefined,baseDc:number,normalized:string,potentialBacklash:string,skipEasyDelta=false){
 const hard=HARD_CUE.test(normalized)&&!EASY_CUE.test(normalized);
 const easy=!skipEasyDelta&&EASY_CUE.test(normalized)&&!HARD_CUE.test(normalized);
 const dc=Math.max(8,Math.min(22,baseDc+(hard?3:easy?-3:0)));
 return {requiresCheck:true,proposedCheck:{kind,ability,...(skill?{skill}:{}),dc,dcLabel:dcLabelFor(dc)},potentialBacklash};
}

function proposeCheck(category:ActionCategory,normalized:string,risk:'low'|'moderate'|'high'):{requiresCheck:boolean;proposedCheck?:ProposedCheck;potentialBacklash?:string}{
 if(category==='combat'){
  const agile=/\b(shoot|bow|arrow|dodge|dagger|finesse|parry)\b/.test(normalized);
  const skill=agile?'acrobatics':'athletics';
  return scaledCheck('skill_check',SRD_52_SKILL_ABILITIES[skill],skill,14,normalized,'Counterstrike or physical injury on failure');
 }
 if(category==='magical'){
  const baseDc=risk==='low'?9:risk==='moderate'?12:15;
  const backlash=risk==='high'?'Arcane backlash or loss of control on failure':'Spell fizzles without backlash';
  return scaledCheck('skill_check',SRD_52_SKILL_ABILITIES.arcana,'arcana',baseDc,normalized,backlash,risk!=='high');
 }
 if(category==='stealth'){
  return scaledCheck('skill_check',SRD_52_SKILL_ABILITIES.stealth,'stealth',13,normalized,'Exposure or heightened alert on failure');
 }
 if(category==='physical'){
  const agile=/\b(balance|acrobat|flip|tumble|dodge|leap|jump)\b/.test(normalized);
  const skill=agile?'acrobatics':'athletics';
  const baseDc=risk==='high'?15:13;
  return scaledCheck('skill_check',SRD_52_SKILL_ABILITIES[skill],skill,baseDc,normalized,risk==='high'?'Hard impact or physical strain on failure':'Lost footing on failure');
 }
 if(category==='survival'){
  return scaledCheck('skill_check',SRD_52_SKILL_ABILITIES.survival,'survival',13,normalized,'Lost time or rougher terrain on failure');
 }
 if(category==='social'){
  const stakes=/\b(persuade|convince|deceive|bluff|intimidate|threaten|bribe|negotiate)\b/.test(normalized)||risk==='high';
  if(!stakes)return {requiresCheck:false};
  const skill=/\b(deceive|bluff|lie)\b/.test(normalized)?'deception':/\b(intimidate|threaten)\b/.test(normalized)?'intimidation':'persuasion';
  return scaledCheck('skill_check',SRD_52_SKILL_ABILITIES[skill],skill,13,normalized,'Suspicion or cooled disposition on failure');
 }
 if(category==='investigation'){
  const activeSearch=/\b(search|investigate|decode|cipher|trap|lock|hidden|secret|wax|seal|rune)\b/.test(normalized)||risk==='high';
  if(!activeSearch)return {requiresCheck:false};
  const skill=/\b(listen|spot|watch)\b/.test(normalized)?'perception':'investigation';
  return scaledCheck('skill_check',SRD_52_SKILL_ABILITIES[skill],skill,12,normalized,'Missed clue or wasted time on failure');
 }
 if(category==='crafting'){
  const medicinal=/\b(heal|healing|cure|mend|bandage|salve|poultice|potion|elixir|remedy|medicine|first aid)\b/.test(normalized);
  const skill=medicinal?'medicine':'sleightOfHand';
  return scaledCheck('skill_check',SRD_52_SKILL_ABILITIES[skill],skill,medicinal?12:13,normalized,medicinal?'Treatment fell short without recovery':'Botched materials or minor mishap on failure');
 }
 if(risk==='high'){
  return scaledCheck('ability_check','wisdom',undefined,14,normalized,'Unexpected hazard on failure');
 }
 return {requiresCheck:false};
}

function classifySegment(segment:string){
 const normalized=segment.toLowerCase();
 const category=categories.find(([,pattern])=>pattern.test(normalized))?.[0]??'custom';
 const dangerousMagic=category==='magical'&&DANGEROUS_MAGIC_CUE.test(normalized);
 const modMagic=category==='magical'&&!dangerousMagic&&MODERATE_MAGIC_CUE.test(normalized);
 const lowMagic=category==='magical'&&!dangerousMagic&&!modMagic&&CANTRIP_MAGIC_CUE.test(normalized);
 const magicRisk:'low'|'moderate'|'high'=lowMagic?'low':modMagic?'moderate':'high';
 const risk:'low'|'moderate'|'high'=category==='magical'?magicRisk:category==='combat'||/\b(risk|danger|edge|unstable|force|leap|fall|fire)\b/.test(normalized)?'high':category==='social'||category==='stealth'||category==='investigation'?'moderate':'low';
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