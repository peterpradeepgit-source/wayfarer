import { z } from 'zod';

export const DiceExpressionSchema=z.string().regex(/^\s*(\d*)d(4|6|8|10|12|20|100)\s*([+-]\s*\d+)?\s*$/i,'Use one dice term such as d20, 2d6+3, or d100-2.').refine(text=>{const match=/^\s*(\d*)d(4|6|8|10|12|20|100)\s*([+-]\s*\d+)?\s*$/i.exec(text);if(!match)return false;const count=match[1]?Number(match[1]):1;const modifier=match[3]?Number(match[3].replace(/\s/g,'')):0;return count>=1&&count<=100&&Math.abs(modifier)<=1000;},'Roll 1 to 100 dice with a modifier from -1000 to 1000.');
export type DiceResult={expression:string;diceResults:number[];modifier:number;total:number};
export type RandomInt=(min:number,max:number)=>number;

export const secureRandomInt:RandomInt=(min,max)=>{
 if(!Number.isSafeInteger(min)||!Number.isSafeInteger(max)||min>max)throw new RangeError('Random integer bounds must be ordered safe integers.');
 const span=max-min+1;if(span>0x100000000)throw new RangeError('Random integer range is too large.');
 if(globalThis.crypto?.getRandomValues){
  const ceiling=Math.floor(0x100000000/span)*span;const data=new Uint32Array(1);let value:number;
  do{globalThis.crypto.getRandomValues(data);value=data[0];}while(value>=ceiling);
  return min+(value%span);
 }
 return min+Math.floor(Math.random()*span);
};

export function rollDice(expression:string,randomInt:RandomInt=secureRandomInt):DiceResult {
 const valid=DiceExpressionSchema.parse(expression);const match=/^\s*(\d*)d(4|6|8|10|12|20|100)\s*([+-]\s*\d+)?\s*$/i.exec(valid)!;
 const count=match[1]?Number(match[1]):1;const sides=Number(match[2]);const modifier=match[3]?Number(match[3].replace(/\s/g,'')):0;
 if(count<1||count>100)throw new Error('Roll between 1 and 100 dice at a time.');
 if(Math.abs(modifier)>1000)throw new Error('Dice modifiers are limited to ±1000.');
 const diceResults=Array.from({length:count},()=>{const value=randomInt(1,sides);if(!Number.isInteger(value)||value<1||value>sides)throw new Error('Random source returned a value outside the die.');return value;});
 return {expression:valid.trim().replace(/\s+/g,''),diceResults,modifier,total:diceResults.reduce((sum,value)=>sum+value,modifier)};
}
