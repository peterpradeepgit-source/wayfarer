import { describe, expect, it } from 'vitest';
import { applyAbilityOutcome, availableEvolutions, detectAbilityAttempt, evolveAbility, masteryModifier, stageForXp } from './abilities';

const now='2026-12-18T00:00:00.000Z';

describe('ability discovery, learning, and mastery',()=>{
 it('discovers an unlearned spell as experimental on success rather than immediately learned',()=>{
  const attempt=detectAbilityAttempt('I cast spark bolt at the lantern','magical',[],{ability:'intelligence',skill:'arcana'});
  expect(attempt.proposed?.name).toBe('Spark Bolt');
  expect(attempt.proposed?.homebrew).toBe(true);
  const res=applyAbilityOutcome({attempt,tier:'success',dc:15,contextKey:'magical:lantern:15',id:'ab-1',now});
  expect(res.ability?.status).toBe('experimental');
  expect(res.ability?.successfulUses).toBe(1);
 });

 it('does not grant an ability on failed unlearned attempt',()=>{
  const attempt=detectAbilityAttempt('I cast spark bolt at the lantern','magical',[]);
  const res=applyAbilityOutcome({attempt,tier:'failure',dc:15,contextKey:'magical:lantern:15',id:'ab-1',now});
  expect(res.ability).toBeUndefined();
 });

 it('promotes experimental ability to learned after two meaningful uses and resists farming',()=>{
  const first=applyAbilityOutcome({
   attempt:detectAbilityAttempt('I cast spark bolt at the lantern','magical',[]),
   tier:'success',dc:15,contextKey:'ctx-1',id:'ab-1',now,
  }).ability!;
  const learned=applyAbilityOutcome({
   attempt:detectAbilityAttempt('I cast spark bolt at the lock','magical',[first]),
   tier:'success',dc:15,contextKey:'ctx-2',id:'ab-2',now,
  }).ability!;
  expect(learned.status).toBe('learned');

  // Repeating identical unchanged context yields 0 XP
  const farmed=applyAbilityOutcome({
   attempt:detectAbilityAttempt('I cast spark bolt at the lock','magical',[learned]),
   tier:'success',dc:15,contextKey:'ctx-2',id:'ab-3',now,
  });
  expect(farmed.ability?.masteryXp).toBe(learned.masteryXp);
  expect(farmed.summary[0]).toContain('repeated unchanged context');

  // Novel meaningful use awards XP
  const progressed=applyAbilityOutcome({
   attempt:detectAbilityAttempt('I cast spark bolt at the gargoyle','magical',[learned]),
   tier:'extraordinary_success',dc:15,contextKey:'ctx-3',id:'ab-4',now,
  });
  expect(progressed.ability!.masteryXp).toBe(learned.masteryXp+25);
 });

 it('maps mastery XP stages and provides bounded mastery modifiers',()=>{
  expect(stageForXp(0)).toBe('novice');
  expect(stageForXp(70)).toBe('adept');
  expect(stageForXp(200)).toBe('master');
  const learned=applyAbilityOutcome({
   attempt:detectAbilityAttempt('I cast spark bolt','magical',[]),
   tier:'extraordinary_success',dc:15,contextKey:'ctx-1',id:'ab-1',now,
  }).ability!;
  expect(masteryModifier({...learned,stage:'adept'})?.value).toBe(1);
  expect(masteryModifier({...learned,stage:'master',status:'mastered'})?.value).toBe(2);
 });

 it('unlocks branching evolutions at adept stage and creates a learned evolved ability',()=>{
  const learned=applyAbilityOutcome({
   attempt:detectAbilityAttempt('I cast spark bolt','magical',[]),
   tier:'extraordinary_success',dc:15,contextKey:'ctx-1',id:'ab-1',now,
  }).ability!;
  expect(availableEvolutions(learned,[learned])).toEqual([]);
  const adept={...learned,stage:'adept' as const,masteryXp:70};
  const branches=availableEvolutions(adept,[adept]);
  expect(branches.map(b=>b.branchId)).toEqual(['precision','surge']);
  const {abilities,evolved}=evolveAbility([adept],adept.id,'precision','ab-2',now);
  expect(evolved).toMatchObject({name:'Focused Spark Bolt',status:'learned',evolvedFromId:'ab-1',evolutionBranch:'precision',homebrew:true});
  expect(availableEvolutions(abilities[0],abilities)).toEqual([]);
 });

 it('learns low-DC utility cantrips when practiced across varied contexts without farming repeats',()=>{
  const first=applyAbilityOutcome({
   attempt:detectAbilityAttempt('I cast minor light cantrip','magical',[]),
   tier:'success',dc:9,contextKey:'light:camp:9',id:'ab-l1',now,
  }).ability!;
  expect(first.status).toBe('experimental');
  const repeated=applyAbilityOutcome({
   attempt:detectAbilityAttempt('I cast minor light cantrip','magical',[first]),
   tier:'success',dc:9,contextKey:'light:camp:9',id:'ab-l2',now,
  }).ability!;
  expect(repeated.status).toBe('experimental');
  const learned=applyAbilityOutcome({
   attempt:detectAbilityAttempt('I cast minor light cantrip','magical',[repeated]),
   tier:'success',dc:9,contextKey:'light:road:9',id:'ab-l3',now,
  }).ability!;
  expect(learned.status).toBe('learned');
 });

 it('classifies known SRD 5.2.1 spells and class features as ruleset rather than homebrew',()=>{
  const srdAttempt=detectAbilityAttempt('I cast Minor Illusion near the gate','magical',[]);
  expect(srdAttempt.proposed).toMatchObject({name:'Minor Illusion',source:'ruleset',homebrew:false});
  const res=applyAbilityOutcome({attempt:srdAttempt,tier:'success',dc:12,contextKey:'illusion:gate:12',id:'ab-srd',now});
  expect(res.summary[0]).toContain('(SRD 5.2.1)');
  expect(masteryModifier({...res.ability!,status:'learned',stage:'adept'})?.source).toBe('Mastery (Minor Illusion)');
 });
});