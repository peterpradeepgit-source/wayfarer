import { describe, expect, it } from 'vitest';
import { adjustHitPoints, addCondition, abilityModifier, classifyOutcomeTier, proficiencyBonus, removeCondition, resolveAdvantageState, resolveCheck } from './srd52';
import type { AbilityName, Attributes, Skill } from '../../domain';

const attributes:Attributes={strength:10,dexterity:14,constitution:12,intelligence:10,wisdom:14,charisma:8};
const base={id:'roll-1',campaignId:'campaign-1',actionId:'action-1',kind:'skill_check' as const,ability:'wisdom' as const,skill:'survival' as Skill,attributes,level:1,skillProficiencies:['survival'] as Skill[],savingThrowProficiencies:['wisdom'] as AbilityName[],dc:16,createdAt:'2026-12-18T00:00:00.000Z'};
describe('SRD 5.2.1 check rules',()=>{
 it('calculates negative and positive ability modifiers',()=>{expect(abilityModifier(8)).toBe(-1);expect(abilityModifier(17)).toBe(3);});
 it('uses level-based proficiency breakpoints',()=>{expect([1,4,5,8,9,12,13,16,17,20].map(proficiencyBonus)).toEqual([2,2,3,3,4,4,5,5,6,6]);});
 it('uses skill proficiency, advantage and sourced modifiers in a check',()=>{
  const faces=[4,17];const result=resolveCheck({...base,advantage:'advantage',modifiers:[{source:'Stable footing',value:1,stackGroup:'footing',stackRule:'highest'},{source:'Best footing',value:2,stackGroup:'footing',stackRule:'highest'}]},()=>faces.shift()??1);
  expect(result).toMatchObject({diceResults:[4,17],keptResult:17,total:23,dc:16,outcome:'success',advantage:'advantage'});
  expect(result.modifiers).toEqual(expect.arrayContaining([{source:'Proficiency bonus',value:2,applied:true},{source:'Stable footing',value:1,applied:false},{source:'Best footing',value:2,applied:true}]));
 });
 it('adds a saving throw proficiency only when the character has it',()=>{
  const {skill:_skill,...check}=base;const result=resolveCheck({...check,kind:'saving_throw',dc:20,skillProficiencies:[]},()=>20);
  expect(result).toMatchObject({total:24,outcome:'success'});
  expect(result.modifiers).toContainEqual({source:'Proficiency bonus',value:2,applied:true});
 });
 it('rejects skills on checks that are not skill checks',()=>{const {skill,...check}=base;expect(()=>resolveCheck({...check,kind:'saving_throw'},()=>10)).not.toThrow();expect(()=>resolveCheck({...check,kind:'ability_check',skill:'survival'},()=>10)).toThrow('only be supplied');});
 it('requires a skill to use its governed ability',()=>expect(()=>resolveCheck({...base,ability:'intelligence'},()=>10)).toThrow('does not govern'));
 it('does not make natural 20 an automatic check success',()=>expect(resolveCheck({...base,dc:100,skillProficiencies:[],attributes:{...attributes,wisdom:10}},()=>20).outcome).toBe('failure'));
 it('cancels advantage and disadvantage when both apply',()=>{expect(resolveAdvantageState(true,true)).toBe('normal');expect(resolveAdvantageState(true,false)).toBe('advantage');expect(resolveAdvantageState(false,true)).toBe('disadvantage');});
 it('resolves simultaneously supplied advantage and disadvantage before rolling',()=>{const {skill:_skill,...check}=base;const result=resolveCheck({...check,kind:'ability_check',hasAdvantage:true,hasDisadvantage:true,skillProficiencies:[]},()=>12);expect(result.advantage).toBe('normal');expect(result.diceResults).toEqual([12]);});
});
describe('basic character state helpers',()=>{
 it('requires a stack group for grouped stacking rules',()=>expect(()=>resolveCheck({...base,modifiers:[{source:'Advantageous position',value:2,stackRule:'highest'}]},()=>10)).toThrow('requires a stack group'));
 it('keeps hit points within zero and maximum',()=>{expect(adjustHitPoints(4,10,-8)).toBe(0);expect(adjustHitPoints(8,10,5)).toBe(10);});
 it('adds a condition once and removes it by stable ID',()=>{const condition={id:'poisoned',name:'Poisoned'};const added=addCondition([condition],condition);expect(added).toHaveLength(1);expect(removeCondition(added,'poisoned')).toEqual([]);});
 it('applies Poisoned disadvantage on checks and scopes Arcane Strain disadvantage to Arcana',()=>{
  const faces=[18,4];
  const poisoned=resolveCheck({...base,conditions:['Poisoned']},()=>faces.shift()??1);
  expect(poisoned.advantage).toBe('disadvantage');expect(poisoned.keptResult).toBe(4);
  expect(resolveCheck({...base,conditions:['Arcane Strain']},()=>14).advantage).toBe('normal');
  const arcana=[18,4];
  const strained=resolveCheck({...base,ability:'intelligence',skill:'arcana',conditions:['Arcane Strain']},()=>arcana.shift()??1);
  expect(strained.advantage).toBe('disadvantage');expect(strained.keptResult).toBe(4);
 });
 it('classifies homebrew outcome tiers over SRD totals without altering pass/fail',()=>{
  expect(classifyOutcomeTier(20,15,{risk:'moderate'})).toBe('extraordinary_success');
  expect(classifyOutcomeTier(15,15,{risk:'high',isMagical:true})).toBe('uncontrolled_success');
  expect(classifyOutcomeTier(13,15,{risk:'moderate'})).toBe('partial_success');
  expect(classifyOutcomeTier(10,15,{risk:'moderate'})).toBe('failure');
 });
});
