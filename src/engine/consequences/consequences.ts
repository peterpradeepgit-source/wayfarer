import type { ActionOutcome, Condition } from '../../domain';
import type { ActionCategory } from '../actions/interpreter';

export type ConsequenceInput = {
 actionId:string;
 category:ActionCategory;
 risk:'low'|'moderate'|'high';
 tier:ActionOutcome;
 currentHp:number;
 maxHp?:number;
 actionText?:string;
 existingConditions:Condition[];
 createdAt:string;
};

export type ConsequenceResult = {
 hpDelta:number;
 addedCondition?:Condition;
 clearedConditionId?:string;
 summary:string[];
};

const HEAL_CUE=/\b(heal|healing|cure|mend|restore|regenerate|rejuvenate|bandage|poultice|salve|potion|elixir|remedy|vitality)\b/i;
const CLEANSE_CUE=/\b(cleanse|purify|dispel|cure|soothe|calm|remedy|clarify|restore)\b/i;

/**
 * Deterministic Wayfarer consequence calculator (homebrew layering over SRD 5.2.1 checks).
 * Scales damage backlash on failures and restores bounded HP/conditions on successful healing or cleansing checks.
 */
export function evaluateConsequences(input:ConsequenceInput):ConsequenceResult {
 const hasStrain=input.existingConditions.some(condition=>condition.id==='arcane-strain');
 const makeStrain=():Condition=>({id:'arcane-strain',name:'Arcane Strain',description:'Uncontrolled magic frays focus (homebrew backlash).',source:'Backlash',createdAt:input.createdAt});
 const action=input.actionText??'';
 const isRestorative=(input.category==='magical'||input.category==='crafting'||input.category==='survival')&&HEAL_CUE.test(action);
 const isCleansing=(input.category==='magical'||input.category==='crafting')&&CLEANSE_CUE.test(action);
 const missingHp=input.maxHp!==undefined?Math.max(0,input.maxHp-input.currentHp):undefined;
 const clampHeal=(raw:number)=>missingHp===undefined?raw:Math.min(raw,missingHp);

 if(input.tier==='extraordinary_success'||input.tier==='success'){
  const baseHeal=isRestorative?(input.tier==='extraordinary_success'?3:input.category==='magical'?2:1):0;
  const healed=clampHeal(baseHeal);
  const canClear=isCleansing&&hasStrain;
  const summary:string[]=[];
  if(input.tier==='extraordinary_success')summary.push('Extraordinary execution (beat DC by 5+)');
  if(baseHeal>0)summary.push(healed>0?`Restored +${healed} HP`:'Already at full HP');
  if(canClear)summary.push('Cleared condition: Arcane Strain');
  return {hpDelta:healed,...(canClear?{clearedConditionId:'arcane-strain'}:{}),summary};
 }
 if(input.tier==='uncontrolled_success'){
  if(isRestorative){
   const healed=clampHeal(1);
   return {
    hpDelta:healed,
    ...(hasStrain?{}:{addedCondition:makeStrain()}),
    summary:[
     healed>0?`Wild healing surge: restored +${healed} HP, control slipped`:'Wild healing surge: control slipped',
     ...(hasStrain?[]:['Condition gained: Arcane Strain']),
    ],
   };
  }
  const hpDelta=input.currentHp>2?-1:0;
  return {
   hpDelta,
   ...(hasStrain?{}:{addedCondition:makeStrain()}),
   summary:[
    'Uncontrolled success: effect manifested, control slipped',
    ...(hpDelta<0?['Backlash: -1 HP']:[]),
    ...(hasStrain?[]:['Condition gained: Arcane Strain']),
   ],
  };
 }
 if(input.tier==='partial_success'){
  if(isRestorative){
   const healed=clampHeal(1);
   return {
    hpDelta:healed,
    summary:[healed>0?`Partial recovery: restored +${healed} HP`:'Partial success: minor relief (already full HP)'],
   };
  }
  const physicalCost=(input.category==='combat'||input.category==='physical')&&input.risk==='high'&&input.currentHp>1;
  return {
   hpDelta:physicalCost?-1:0,
   summary:[
    physicalCost?'Partial success: strained effort (-1 HP)':'Partial success: headway made with a complication',
   ],
  };
 }

 // failure
 if(input.category==='combat'||(input.category==='physical'&&input.risk==='high')){
  const hpDelta=input.risk==='high'?-2:-1;
  return {hpDelta,summary:[`Backlash: ${hpDelta} HP from failed attempt`]};
 }
 if(input.category==='magical'){
  const hpDelta=input.risk==='high'&&input.currentHp>1?-1:0;
  return {
   hpDelta,
   ...(hasStrain||input.risk!=='high'?{}:{addedCondition:makeStrain()}),
   summary:[
    ...(hpDelta<0?['Magical backlash: -1 HP']:['Magical attempt fizzles without lasting harm']),
    ...(hasStrain||input.risk!=='high'?[]:['Condition gained: Arcane Strain']),
   ],
  };
 }
 if(input.category==='social'){
  return {hpDelta:0,summary:['Social setback: wariness or friction increased']};
 }
 if(input.category==='stealth'){
  return {hpDelta:0,summary:['Stealth slipped: attention drawn']};
 }
 return {hpDelta:0,summary:['Attempt fell short (no injury)']};
}
