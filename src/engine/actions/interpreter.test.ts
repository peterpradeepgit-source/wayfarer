import { describe, expect, it } from 'vitest';
import { interpretAction } from './interpreter';
describe('free-form action categorization',()=>{
 it('categorizes common player intent without resolving it',()=>{expect(interpretAction('I quietly sneak past the keeper')).toMatchObject({category:'stealth',checkLikely:true,risk:'moderate'});expect(interpretAction('I ask the stranger about the letter')).toMatchObject({category:'social',target:'the letter'});});
 it('allows custom actions without claiming success',()=>expect(interpretAction('I fold the map into a paper bird')).toMatchObject({category:'custom',intent:'I fold the map into a paper bird',risk:'low'}));
 it('marks improvised magic as risky',()=>expect(interpretAction('I cast dark magic at the sealed mark')).toMatchObject({category:'magical',target:'the sealed mark',risk:'high',checkLikely:true}));
 it('categorizes climbing as physical and tracking as survival',()=>{expect(interpretAction('I climb the wall')).toMatchObject({category:'physical'});expect(interpretAction('I track the footprints')).toMatchObject({category:'survival'});});
 it('proposes deterministic SRD checks for risky attempts while keeping casual actions check-free',()=>{
  expect(interpretAction('I sneak past the guards')).toMatchObject({requiresCheck:true,proposedCheck:{kind:'skill_check',skill:'stealth',ability:'dexterity',dc:13}});
  expect(interpretAction('Talk to the stranger')).toMatchObject({category:'social',requiresCheck:false});
  expect(interpretAction('Look around')).toMatchObject({category:'investigation',requiresCheck:false});
 });
 it('parses sequential compound actions into ordered steps',()=>{
  const parsed=interpretAction('I sneak past the keeper and then inspect the lock');
  expect(parsed.steps).toHaveLength(2);
  expect(parsed.steps?.[0]).toMatchObject({category:'stealth',requiresCheck:true});
  expect(parsed.steps?.[1]).toMatchObject({category:'investigation',requiresCheck:true});
 });
 it('scales DCs and magical risk across cantrips, practice, and lethal spells instead of hardcoding 15',()=>{
  expect(interpretAction('I cast minor light cantrip')).toMatchObject({category:'magical',risk:'low',proposedCheck:{dc:9}});
  expect(interpretAction('lets try something simplet like having the light spell move around on command')).toMatchObject({category:'magical',risk:'low',proposedCheck:{dc:9}});
  expect(interpretAction('I practice illusion magic using manipulation of light')).toMatchObject({category:'magical',risk:'moderate',proposedCheck:{dc:12}});
  expect(interpretAction('You prepare a spell to detect the entity')).toMatchObject({category:'magical',risk:'moderate',proposedCheck:{skill:'arcana',dc:12}});
  expect(interpretAction('I have a high affinity in fire spells lets try to have a fire bind engraved on the ground')).toMatchObject({category:'magical',risk:'moderate',proposedCheck:{skill:'arcana',dc:12}});
  expect(interpretAction('I cast healing spell')).toMatchObject({category:'magical',risk:'moderate',proposedCheck:{dc:12}});
  expect(interpretAction('I drink a healing potion')).toMatchObject({category:'crafting',proposedCheck:{skill:'medicine',dc:12}});
  expect(interpretAction('I quietly sneak through the dim shadow')).toMatchObject({category:'stealth',proposedCheck:{dc:10}});
  expect(interpretAction('I decode the ancient forbidden seal')).toMatchObject({category:'investigation',proposedCheck:{dc:15}});
 });
 it('rejects blank input',()=>expect(()=>interpretAction('   ')).toThrow());
});
