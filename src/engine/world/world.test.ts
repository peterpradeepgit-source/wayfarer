import { describe, expect, it } from 'vitest';
import { advanceWorldCheckpoints, evaluateWorldReaction, seedWorldEntities } from './world';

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
});