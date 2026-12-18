import { describe, expect, it } from 'vitest';
import { attemptFleeEncounter, characterArmorClass, performPlayerAttack, performPlayerDefend, resolveStrike, startEncounter } from './combat';
import type { Character } from '../../domain';

const hero:Character={id:'h1',name:'Mira',concept:'A sharp-eyed ranger.',ancestry:'Elf',className:'Ranger',background:'Soldier',level:1,attributes:{strength:12,dexterity:16,constitution:14,intelligence:10,wisdom:14,charisma:8},hp:12,maxHp:12,skillProficiencies:['stealth','survival'],savingThrowProficiencies:['strength','dexterity'],conditions:[],abilities:[],createdAt:'2026-12-18T00:00:00.000Z'};
const now='2026-12-18T00:00:00.000Z';

describe('structured combat engine',()=>{
 it('computes SRD-inspired baseline armor class and initiative order',()=>{
  expect(characterArmorClass(hero)).toBe(15);
  const faces=[15,5];
  const encounter=startEncounter({id:'enc-1',title:'Road Ambush',character:hero,enemies:[{id:'e1',name:'Bandit',hp:9,ac:12,dexMod:1,attackBonus:3,damageDice:'1d6+1'}],now},()=>faces.shift()??10);
  expect(encounter.status).toBe('active');
  expect(encounter.combatants[0].name).toBe('Mira');
 });

 it('handles natural 20 critical hits and natural 1 misses deterministically',()=>{
  const encounter=startEncounter({id:'enc-1',title:'Road Ambush',character:hero,enemies:[{id:'e1',name:'Bandit',hp:20,ac:18,dexMod:0,attackBonus:3,damageDice:'1d6'}],now},()=>15);
  const [player,enemy]=encounter.combatants;
  const critFaces=[20,4,5];
  const crit=resolveStrike(player,enemy,()=>critFaces.shift()??1);
  expect(crit.critical).toBe(true);expect(crit.hit).toBe(true);expect(crit.damage).toBe(12);
  const fumble=resolveStrike(player,enemy,()=>1);
  expect(fumble.naturalOne).toBe(true);expect(fumble.hit).toBe(false);expect(fumble.damage).toBe(0);
 });

 it('resolves player attacks, enemy counter-turns, defend AC bonus, victory, and flee',()=>{
  const encounter=startEncounter({id:'enc-1',title:'Skirmish',character:hero,enemies:[{id:'e1',name:'Bandit',hp:5,ac:11,dexMod:0,attackBonus:3,damageDice:'1d6'}],now},()=>15);
  const defendFaces=[13,1]; // Bandit rolls 13+3=16 vs Mira AC 15+2=17 -> miss!
  const defended=performPlayerDefend(encounter,hero,now,()=>defendFaces.shift()??1);
  expect(defended.characterHp).toBe(12);
  expect(defended.encounter.round).toBe(2);

  const winFaces=[15,6]; // Mira hits AC 11 and deals 6+3=9 -> Bandit at 0 HP
  const won=performPlayerAttack(defended.encounter,hero,'e1',now,()=>winFaces.shift()??1);
  expect(won.encounter.status).toBe('victory');

  const fled=attemptFleeEncounter(encounter,hero,now,()=>12);
  expect(fled.escaped).toBe(true);expect(fled.encounter.status).toBe('retreated');
 });
});