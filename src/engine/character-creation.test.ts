import { describe, expect, it } from 'vitest';
import { applyBackgroundIncreases, CLASS_PROFILES, defaultAbilityIncreases, reassignStandardArray, startingAbilities } from './character-creation';

describe('character ability assignment',()=>{
 it('starts with class-specific standard-array suggestions',()=>{
  expect(CLASS_PROFILES.Ranger.scores).toEqual({strength:12,dexterity:15,constitution:13,intelligence:8,wisdom:14,charisma:10});
  expect(CLASS_PROFILES.Wizard.scores).toEqual({strength:8,dexterity:12,constitution:13,intelligence:15,wisdom:14,charisma:10});
  expect(CLASS_PROFILES.Ranger.scores).not.toEqual(CLASS_PROFILES.Wizard.scores);
 });
 it('lets players reassign an array value by swapping it with the current owner',()=>{
  expect(reassignStandardArray(CLASS_PROFILES.Ranger.scores,'strength',15)).toEqual({strength:15,dexterity:12,constitution:13,intelligence:8,wisdom:14,charisma:10});
 });
 it('chooses default background increases that favor the selected class',()=>expect(defaultAbilityIncreases('Ranger','Soldier')).toEqual({plusTwo:'dexterity',plusOne:'constitution'}));
 it('applies the background +2/+1 option only to its listed abilities',()=>{
  const result=applyBackgroundIncreases(CLASS_PROFILES.Ranger.scores,'Soldier','two_plus_one','dexterity','constitution');
  expect(result.dexterity).toBe(17);expect(result.constitution).toBe(14);expect(result.strength).toBe(12);
  expect(()=>applyBackgroundIncreases(CLASS_PROFILES.Ranger.scores,'Acolyte','two_plus_one','dexterity','wisdom')).toThrow('listed by this background');
 });
 it('supports +1 to each of the background abilities',()=>{
  expect(applyBackgroundIncreases(CLASS_PROFILES.Wizard.scores,'Acolyte','three_plus_one','intelligence','wisdom')).toMatchObject({intelligence:16,wisdom:15,charisma:11});
 });
 it('seeds official SRD 5.2.1 starting abilities per class with homebrew false',()=>{
  let id=0;const now='2026-12-18T00:00:00.000Z';
  const wizard=startingAbilities('Wizard',()=>`ab-${++id}`,now);
  expect(wizard.map(a=>a.name)).toContain('Light');
  expect(wizard.every(a=>a.source==='ruleset'&&a.homebrew===false&&a.status==='learned')).toBe(true);
  const rogue=startingAbilities('Rogue',()=>`ab-${++id}`,now);
  expect(rogue.map(a=>a.name)).toContain('Sneak Attack');
 });
});
