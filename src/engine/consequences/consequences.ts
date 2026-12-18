import type { ActionOutcome, Condition } from '../../domain';
import type { ActionCategory } from '../actions/interpreter';

export type ConsequenceInput = {
 actionId:string;
 category:ActionCategory;
 risk:'low'|'moderate'|'high';
 tier:ActionOutcome;
 currentHp:number;
 existingConditions:Condition[];
 createdAt:string;
};

export type ConsequenceResult = {
 hpDelta:number;
 addedCondition?:Condition;
 summary:string[];
};

/**
 * Deterministic Wayfarer consequence calculator (homebrew layering over SRD 5.2.1 checks).
 * Severity scales with action category and pre-roll risk rather than punishing every failure with damage.
 */
export function evaluateConsequences(input:ConsequenceInput):ConsequenceResult {
 const hasStrain=input.existingConditions.some(condition=>condition.id==='arcane-strain');
 const makeStrain=():Condition=>({id:'arcane-strain',name:'Arcane Strain',description:'Uncontrolled magic frays focus (homebrew backlash).',source:'Backlash',createdAt:input.createdAt});

 if(input.tier==='extraordinary_success'){
  return {hpDelta:0,summary:['Extraordinary execution (beat DC by 5+)']};
 }
 if(input.tier==='success'){
  return {hpDelta:0,summary:[]};
 }
 if(input.tier==='uncontrolled_success'){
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
   ...(hasStrain?{}:{addedCondition:makeStrain()}),
   summary:[
    ...(hpDelta<0?['Magical backlash: -1 HP']:['Magical attempt fizzles unstably']),
    ...(hasStrain?[]:['Condition gained: Arcane Strain']),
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