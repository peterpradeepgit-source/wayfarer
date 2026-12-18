import { describe, expect, it } from 'vitest';
import { advanceWorldCheckpoints, evaluateEncounterWorldImpact, evaluateWorldReaction, seedWorldEntities } from './world';

const now='2026-12-18T00:00:00.000Z';
let seq=0;
const nextId=()=>`w-${++seq}`;

describe('world simulation and causality',()=>{
 it('seeds setting-grounded entities with separate awareness, disposition, and threat',()=>{
  const entities=seedWorldEntities('Ashfall',nextId,now);
  expect(entities).toHaveLength(3);
  expect(entities[0].name).toBe('Ashfall Watch');
  expect(entities[2].awareness).toBe(0);
 });

 it('creates causal reactions for magic surges and stealth slips without arbitrary escalation',()=>{
  const entities=seedWorldEntities('Ashfall',nextId,now);
  const magic=evaluateWorldReaction({actionId:'a1',category:'magical',risk:'high',tier:'uncontrolled_success',actionText:'I cast spark bolt',entities,inGameTime:1,createId:nextId,now});
  expect(magic.events).toHaveLength(1);
  expect(magic.events[0].tier).toBe('regional');
  expect(magic.entities.find(e=>e.name==='The Veiled Conclave')?.awareness).toBe(25);

  const casual=evaluateWorldReaction({actionId:'a2',category:'exploration',risk:'low',tier:'success',actionText:'Open the door',entities,inGameTime:2,createId:nextId,now});
  expect(casual.events).toHaveLength(0);
 });

 it('advances only active agendas at 4-hour in-game checkpoints',()=>{
  const entities=seedWorldEntities('Ashfall',nextId,now);
  const beforeNoCheckpoint=advanceWorldCheckpoints({previousHours:1,nextHours:3,entities,createId:nextId,now});
  expect(beforeNoCheckpoint.events).toHaveLength(0);

  // Watch starts at 25% agendaProgress; +3 checkpoints (12 hours) reaches 100% and fires a causal event
  const progressed=advanceWorldCheckpoints({previousHours:0,nextHours:12,entities,createId:nextId,now});
  expect(progressed.events).toHaveLength(1);
  expect(progressed.events[0].cause).toContain('Ashfall Watch');
  expect(progressed.entities[1].agendaProgress).toBe(0); // Roadkeeper has activeAgenda: false
 });

 it('reduces faction threat and builds fame/trust toward allied status through repeated help and healing',()=>{
  let entities=seedWorldEntities('Ashfall',nextId,now).map(e=>e.name==='The Veiled Conclave'?{...e,awareness:50,threat:60,status:'alert' as const}:e);
  entities=evaluateWorldReaction({actionId:'h1',category:'social',risk:'low',tier:'success',actionText:'I offer to help the Conclave stabilize the breach',entities,inGameTime:1,createId:nextId,now}).entities;
  let conclave=entities.find(e=>e.name==='The Veiled Conclave')!;
  expect(conclave.threat).toBe(50);
  expect(conclave.disposition).toBe(10);

  entities=evaluateWorldReaction({actionId:'h2',category:'magical',risk:'moderate',tier:'success',actionText:'I heal the wounded Conclave mage',entities,inGameTime:2,createId:nextId,now}).entities;
  conclave=entities.find(e=>e.name==='The Veiled Conclave')!;
  expect(conclave.threat).toBe(35);
  expect(conclave.disposition).toBe(25);
  expect(conclave.status).toBe('active');

  entities=evaluateWorldReaction({actionId:'h3',category:'social',risk:'moderate',tier:'extraordinary_success',actionText:'I share my findings to aid the Conclave',entities,inGameTime:3,createId:nextId,now}).entities;
  conclave=entities.find(e=>e.name==='The Veiled Conclave')!;
  expect(conclave.disposition).toBe(40);
  expect(conclave.status).toBe('allied');

  const checkpoint=advanceWorldCheckpoints({previousHours:0,nextHours:16,entities,createId:nextId,now});
  expect(checkpoint.entities.find(e=>e.name==='The Veiled Conclave')?.status).toBe('allied');
 });

 it('awards fame/trust and reduces threat on encounter victories, extraordinary feats, and defensive combat',()=>{
  const entities=seedWorldEntities('Ashfall',nextId,now).map(e=>e.type==='faction'?{...e,threat:20}:e);
  const won=evaluateEncounterWorldImpact({title:'Roadside Skirmish',status:'victory',entities,inGameTime:4,createId:nextId,now});
  const watchAfterWin=won.entities.find(e=>e.type==='faction')!;
  expect(watchAfterWin.disposition).toBe(15);
  expect(watchAfterWin.threat).toBe(10);

  const defend=evaluateWorldReaction({actionId:'c1',category:'combat',risk:'high',tier:'success',actionText:'I defend the bridge from bandits',entities:won.entities,inGameTime:5,createId:nextId,now});
  expect(defend.entities.find(e=>e.type==='faction')?.disposition).toBe(25);
  expect(defend.entities.find(e=>e.type==='faction')?.threat).toBe(5);

  const feat=evaluateWorldReaction({actionId:'f1',category:'investigation',risk:'moderate',tier:'extraordinary_success',actionText:'I track the hidden smugglers',entities:defend.entities,inGameTime:6,createId:nextId,now});
  expect(feat.entities.find(e=>e.type==='faction')?.disposition).toBe(30);
 });
});