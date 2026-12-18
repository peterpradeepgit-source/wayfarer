import { describe, expect, it } from 'vitest';
import { detectHealingTarget, evaluateConsequences } from './consequences';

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
 it('restores bounded HP on successful healing actions and clears Arcane Strain on cleansing actions',()=>{
  const healed=evaluateConsequences({...base,currentHp:3,maxHp:6,category:'magical',risk:'moderate',tier:'success',actionText:'I cast healing light'});
  expect(healed.hpDelta).toBe(2);
  expect(healed.summary).toContain('Restored +2 HP');

  const capped=evaluateConsequences({...base,currentHp:5,maxHp:6,category:'magical',risk:'moderate',tier:'extraordinary_success',actionText:'I cast healing light'});
  expect(capped.hpDelta).toBe(1);

  const cleansed=evaluateConsequences({...base,currentHp:6,maxHp:6,category:'magical',risk:'moderate',tier:'success',actionText:'I cast cleanse aura',existingConditions:[{id:'arcane-strain',name:'Arcane Strain',description:'Strain',source:'Backlash',createdAt:base.createdAt}]});
  expect(cleansed.clearedConditionId).toBe('arcane-strain');
  expect(cleansed.summary).toContain('Cleared condition: Arcane Strain');
 });
 it('does not heal player HP when casting a heal on another character',()=>{
  expect(detectHealingTarget('I cast healing light')).toBe('self');
  expect(detectHealingTarget('I heal myself')).toBe('self');
  expect(detectHealingTarget('I mend my wounds')).toBe('self');
  expect(detectHealingTarget('I cast healing spell on Elara')).toBe('other');
  expect(detectHealingTarget('I bandage the wounded guard')).toBe('other');

  const allyHeal=evaluateConsequences({...base,currentHp:3,maxHp:6,category:'magical',risk:'moderate',tier:'success',actionText:'I cast healing spell on Elara'});
  expect(allyHeal.hpDelta).toBe(0);
  expect(allyHeal.summary).toContain('Healed another character (no self HP change)');
 });
});