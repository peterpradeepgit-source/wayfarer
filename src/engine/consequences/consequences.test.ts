import { describe, expect, it } from 'vitest';
import { evaluateConsequences } from './consequences';

const base={actionId:'act-1',currentHp:10,existingConditions:[],createdAt:'2026-12-18T00:00:00.000Z'};

describe('deterministic consequence engine',()=>{
 it('deals no damage on clean success or extraordinary success',()=>{
  expect(evaluateConsequences({...base,category:'combat',risk:'high',tier:'success'})).toEqual({hpDelta:0,summary:[]});
  expect(evaluateConsequences({...base,category:'magical',risk:'high',tier:'extraordinary_success'}).hpDelta).toBe(0);
 });
 it('applies strain condition and minor backlash on uncontrolled magical success',()=>{
  const result=evaluateConsequences({...base,category:'magical',risk:'high',tier:'uncontrolled_success'});
  expect(result.hpDelta).toBe(-1);
  expect(result.addedCondition?.id).toBe('arcane-strain');
  expect(result.summary).toContain('Condition gained: Arcane Strain');
 });
 it('avoids punishing social or stealth failures with HP damage',()=>{
  expect(evaluateConsequences({...base,category:'social',risk:'moderate',tier:'failure'}).hpDelta).toBe(0);
  expect(evaluateConsequences({...base,category:'stealth',risk:'moderate',tier:'failure'}).hpDelta).toBe(0);
 });
 it('scales combat failure backlash by risk',()=>{
  expect(evaluateConsequences({...base,category:'combat',risk:'high',tier:'failure'}).hpDelta).toBe(-2);
 });
});