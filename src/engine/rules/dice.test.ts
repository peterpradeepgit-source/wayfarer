import { describe, expect, it } from 'vitest';
import { DiceExpressionSchema, rollDice, secureRandomInt } from './dice';

describe('safe dice expression roller',()=>{
 it('uses an injected random source for repeatable dice and modifiers',()=>{
  const values=[1,6];const result=rollDice('2d6 + 3',()=>values.shift()??1);
  expect(result).toEqual({expression:'2d6+3',diceResults:[1,6],modifier:3,total:10});
 });
 it('supports the single-die shorthand and negative modifiers',()=>expect(rollDice('d100-2',()=>50)).toMatchObject({diceResults:[50],modifier:-2,total:48}));
 it('rejects unsupported or executable-looking input',()=>{
  for(const text of ['2d3','1d20; alert(1)','1d20+2d6'])expect(DiceExpressionSchema.safeParse(text).success).toBe(false);
  for(const text of ['0d20','101d6','d20+1001']){expect(DiceExpressionSchema.safeParse(text).success).toBe(false);expect(()=>rollDice(text,()=>1)).toThrow();}
 });
 it('validates the secure random integer bounds',()=>{expect(()=>secureRandomInt(3,2)).toThrow();expect(()=>secureRandomInt(1,Number.MAX_SAFE_INTEGER)).toThrow();});
 it('rejects a random source that returns an invalid face',()=>expect(()=>rollDice('d6',()=>0)).toThrow('outside the die'));
 it('produces a uniform d20 distribution without skewing toward 1',()=>{
  const counts=new Array<number>(20).fill(0);
  const samples=2000;
  let sum=0;
  for(let i=0;i<samples;i++){
   const value=secureRandomInt(1,20);
   expect(value).toBeGreaterThanOrEqual(1);
   expect(value).toBeLessThanOrEqual(20);
   counts[value-1]++;
   sum+=value;
  }
  const mean=sum/samples;
  expect(mean).toBeGreaterThan(9.5);
  expect(mean).toBeLessThan(11.5);
  for(const count of counts)expect(count).toBeGreaterThan(50);
 });
});
