import { describe, expect, it, vi } from 'vitest';
import { CampaignSchema, type Campaign } from '../domain';
import { PendingTurnError, TurnCoordinator } from './turn-coordinator';
import { seedWorldEntities } from '../engine/world/world';
function campaign():Campaign{return CampaignSchema.parse({id:'c1',name:'The Lantern',setting:'The Marches',status:'active',character:{id:'h1',name:'Mira',concept:'A curious mapmaker',ancestry:'Elf',className:'Ranger',level:1,attributes:{strength:12,dexterity:15,constitution:13,intelligence:11,wisdom:14,charisma:10},hp:8,maxHp:10,createdAt:'2026-01-01T00:00:00.000Z'},scene:'A road in the rain.',turns:[],createdAt:'2026-01-01T00:00:00.000Z',updatedAt:'2026-01-01T00:00:00.000Z'});}
const offline=(_campaign:Campaign,action:string)=>({narrative:`Offline reply to ${action}.`,suggestions:['Look around']});

describe('TurnCoordinator',()=>{
 it('publishes and persists the pending action before generating narration',async()=>{let saved=campaign();const save=vi.fn(async(next:Campaign)=>{saved=next;});const listener=vi.fn();let id=0;const coordinator=new TurnCoordinator({load:async()=>saved,save,offline,providerConfig:()=>({endpoint:'http://local/v1',model:'model'}),generate:async(_config,context)=>{expect(saved.turns[saved.turns.length-1]?.turnStatus).toBe('pending');expect(context.character?.hp).toBe(8);expect(context.setting).toBe('The Marches');return {narrative:'The keeper answers.',suggestions:['Enter']}},createId:()=>`id-${++id}`,now:()=>`2026-01-01T00:00:0${id}.000Z`});coordinator.subscribe(listener);const result=await coordinator.submit('c1','Ask about the road');expect(result.turns.map(turn=>turn.role)).toEqual(['player','dm']);expect(result.turns[0].turnStatus).toBe('complete');expect(result.turns[1].text).toBe('The keeper answers.');expect(listener).toHaveBeenCalledTimes(2);expect(save).toHaveBeenCalledTimes(2);});
 it('keeps a failed provider turn pending and retries narration without duplicating the action',async()=>{let saved=campaign();let fail=true;const coordinator=new TurnCoordinator({load:async()=>saved,save:async(next:Campaign)=>{saved=next;},offline,providerConfig:()=>({endpoint:'http://local/v1',model:'model'}),generate:async()=>{if(fail)throw new Error('Provider timed out.');return {narrative:'The keeper finally answers.',suggestions:['Listen']};},createId:()=>crypto.randomUUID(),now:()=>new Date().toISOString()});let pendingError:PendingTurnError|undefined;try{await coordinator.submit('c1','Ask about the road');}catch(error){pendingError=error as PendingTurnError;}expect(pendingError).toBeInstanceOf(PendingTurnError);expect(saved.turns).toHaveLength(1);expect(saved.turns[0].turnStatus).toBe('pending');expect(saved.turns[0].text).toBe('Ask about the road');fail=false;const result=await coordinator.retryNarration('c1',pendingError!.turnId);expect(result.turns).toHaveLength(2);expect(result.turns[0].text).toBe('Ask about the road');expect(result.turns[0].turnStatus).toBe('complete');expect(result.turns[1].text).toBe('The keeper finally answers.');});
 it('rejects a half-configured provider and leaves its action retryable',async()=>{let saved=campaign();const coordinator=new TurnCoordinator({load:async()=>saved,save:async(next:Campaign)=>{saved=next;},offline,providerConfig:()=>({endpoint:'http://local/v1',model:'   '}),generate:vi.fn(),createId:()=>crypto.randomUUID(),now:()=>new Date().toISOString()});await expect(coordinator.submit('c1','Open the door')).rejects.toBeInstanceOf(PendingTurnError);expect(saved.turns[0].turnStatus).toBe('pending');});
 it('serializes mechanics updates through the service and permits zero HP',async()=>{let saved=campaign();const coordinator=new TurnCoordinator({load:async()=>saved,save:async(next)=>{saved=next;},offline,providerConfig:()=>({endpoint:'',model:''}),generate:async()=>({narrative:'unused',suggestions:[]}),createId:()=>crypto.randomUUID(),now:()=>new Date().toISOString()});for(let i=0;i<8;i++)await coordinator.changeHitPoints('c1',-1);expect(saved.character?.hp).toBe(0);const result=await coordinator.roll('c1',{kind:'ability_check',ability:'wisdom',dc:10});expect(result.campaign.rollHistory).toHaveLength(1);expect(saved.rollHistory[0].campaignId).toBe('c1');});
 it('rejects overlapping turns for one campaign',async()=>{let saved=campaign();let finish!:(value:{narrative:string;suggestions:string[]})=>void;const wait=new Promise<{narrative:string;suggestions:string[]}>(resolve=>finish=resolve);const coordinator=new TurnCoordinator({load:async()=>saved,save:async(next)=>{saved=next;},offline,providerConfig:()=>({endpoint:'http://local/v1',model:'model'}),generate:async()=>wait,createId:()=>crypto.randomUUID(),now:()=>new Date().toISOString()});const first=coordinator.submit('c1','Look around');await vi.waitFor(()=>expect(saved.turns).toHaveLength(1));await expect(coordinator.submit('c1','Open the door')).rejects.toThrow('already in progress');finish({narrative:'Done.',suggestions:[]});await first;});
 it('marks a superseded pending turn complete when a new action is submitted',async()=>{let saved=campaign();let fail=true;const coordinator=new TurnCoordinator({load:async()=>saved,save:async(next)=>{saved=next;},offline,providerConfig:()=>({endpoint:'http://local/v1',model:'model'}),generate:async()=>{if(fail)throw new Error('offline');return {narrative:'You move on.',suggestions:[]};},createId:()=>crypto.randomUUID(),now:()=>new Date().toISOString()});await expect(coordinator.submit('c1','First try')).rejects.toBeInstanceOf(PendingTurnError);fail=false;const next=await coordinator.submit('c1','Second try');expect(next.turns[0].turnStatus).toBe('complete');expect(next.turns.map(turn=>turn.role)).toEqual(['player','player','dm']);});
 it('resolves checks and backlash once before AI narration and does not reroll on retry',async()=>{
  let saved=campaign();let fail=true;const randomInt=vi.fn(()=>3);let seenDc=0;
  const coordinator=new TurnCoordinator({load:async()=>saved,save:async(next)=>{saved=next;},offline,providerConfig:()=>({endpoint:'http://local/v1',model:'model'}),generate:async(_cfg,context)=>{seenDc=context.resolvedCheck?.dc??0;if(fail)throw new Error('timeout');return {narrative:'The spell sputters.',suggestions:[]};},createId:()=>crypto.randomUUID(),now:()=>new Date().toISOString(),randomInt});
  let pendingError:PendingTurnError|undefined;
  try{await coordinator.submit('c1','I cast dark magic at the sealed mark');}catch(error){pendingError=error as PendingTurnError;}
  expect(pendingError).toBeInstanceOf(PendingTurnError);
  expect(saved.rollHistory).toHaveLength(1);
  expect(saved.character?.hp).toBe(7);
  expect(saved.character?.conditions.map(c=>c.id)).toContain('arcane-strain');
  expect(seenDc).toBe(15);
  fail=false;
  const retried=await coordinator.retryNarration('c1',pendingError!.turnId);
  expect(randomInt).toHaveBeenCalledTimes(1);
  expect(retried.rollHistory).toHaveLength(1);
  expect(retried.character?.hp).toBe(7);
  const cleared=await coordinator.dismissCondition('c1','arcane-strain');
  expect(cleared.character?.conditions).toEqual([]);
 });
 it('halts compound action sequence on failed first check and tracks ability learning',async()=>{
  let saved=campaign();
  const coordinator=new TurnCoordinator({load:async()=>saved,save:async(next)=>{saved=next;},offline,providerConfig:()=>({endpoint:'',model:''}),generate:async()=>({narrative:'unused',suggestions:[]}),createId:()=>crypto.randomUUID(),now:()=>new Date().toISOString(),randomInt:()=>2});
  const failed=await coordinator.submit('c1','I sneak past the keeper and then inspect the lock');
  expect(failed.rollHistory).toHaveLength(1);
  expect(failed.turns[0].consequences?.some(note=>note.includes('Compound sequence halted'))).toBe(true);

  const highRollCoordinator=new TurnCoordinator({load:async()=>saved,save:async(next)=>{saved=next;},offline,providerConfig:()=>({endpoint:'',model:''}),generate:async()=>({narrative:'unused',suggestions:[]}),createId:()=>crypto.randomUUID(),now:()=>new Date().toISOString(),randomInt:()=>16});
  const firstCast=await highRollCoordinator.submit('c1','I cast spark bolt at the lantern');
  expect(firstCast.character?.abilities[0]).toMatchObject({name:'Spark Bolt',status:'experimental'});
  const secondCast=await highRollCoordinator.submit('c1','I cast spark bolt at the lock');
  expect(secondCast.character?.abilities[0]).toMatchObject({name:'Spark Bolt',status:'learned'});
 });
 it('runs structured combat encounters and evolves abilities through the coordinator',async()=>{
  let saved=campaign();
  const coordinator=new TurnCoordinator({load:async()=>saved,save:async(next)=>{saved=next;},offline,providerConfig:()=>({endpoint:'',model:''}),generate:async()=>({narrative:'unused',suggestions:[]}),createId:()=>crypto.randomUUID(),now:()=>new Date().toISOString(),randomInt:(_min,max)=>Math.min(max,15)});
  const started=await coordinator.beginEncounter('c1','Road Skirmish',[{id:'e1',name:'Marauder',hp:5,ac:11,dexMod:0,attackBonus:2,damageDice:'1d6'}]);
  expect(started.encounter?.status).toBe('active');
  const won=await coordinator.combatAttack('c1','e1');
  expect(won.encounter?.status).toBe('victory');
  const closed=await coordinator.closeEncounter('c1');
  expect(closed.encounter).toBeNull();
  const baseAbility={id:'ab-1',name:'Spark Bolt',type:'spell' as const,category:'magical' as const,description:'Focused spark.',source:'discovery' as const,status:'learned' as const,homebrew:true,ability:'intelligence' as const,skill:'arcana' as const,resourceCost:'1 action',limitations:'Single target.',stage:'adept' as const,masteryXp:70,successfulUses:5,failedUses:0,createdAt:'2026-01-01T00:00:00.000Z',updatedAt:'2026-01-01T00:00:00.000Z'};
  saved={...closed,character:{...closed.character!,abilities:[baseAbility]}};
  const evolved=await coordinator.evolveCharacterAbility('c1','ab-1','precision');
  expect(evolved.character?.abilities).toHaveLength(2);
  expect(evolved.character?.abilities[1].name).toBe('Focused Spark Bolt');
 });
 it('updates persistent world state on major actions and supplies world context to later scenes',async()=>{
  const now='2026-01-01T00:00:00.000Z';
  let seq=0;
  let saved:Campaign={...campaign(),inGameHours:0,worldEntities:seedWorldEntities('The Marches',()=>`e-${++seq}`,now),worldEvents:[]};
  let seenAwareness=0;let seenEventCount=0;
  const coordinator=new TurnCoordinator({
   load:async()=>saved,
   save:async(next)=>{saved=next;},
   offline,
   providerConfig:()=>({endpoint:'http://local/v1',model:'model'}),
   generate:async(_cfg,context)=>{
    seenAwareness=context.world?.entities.find(e=>e.name==='The Veiled Conclave')?.awareness??0;
    seenEventCount=context.world?.recentEvents.length??0;
    return {narrative:'The conclave watches the glow.',suggestions:[]};
   },
   createId:()=>`id-${++seq}`,
   now:()=>now,
   randomInt:()=>3,
  });
  await coordinator.submit('c1','I cast spark bolt at the lantern');
  expect(saved.worldEvents?.length).toBeGreaterThan(0);
  await coordinator.submit('c1','Look around');
  expect(seenAwareness).toBeGreaterThan(0);
  expect(seenEventCount).toBeGreaterThan(0);
  const rested=await coordinator.advanceTime('c1',4,true);
  expect(rested.inGameHours).toBe(6);
 });
 it('restores HP deterministically when a healing spell check succeeds',async()=>{
  let saved=campaign();
  const coordinator=new TurnCoordinator({load:async()=>saved,save:async(next)=>{saved=next;},offline,providerConfig:()=>({endpoint:'',model:''}),generate:async()=>({narrative:'unused',suggestions:[]}),createId:()=>crypto.randomUUID(),now:()=>new Date().toISOString(),randomInt:()=>16});
  const after=await coordinator.submit('c1','I cast healing light');
  expect(after.character?.hp).toBe(10);
  expect(after.turns[0].consequences?.some(note=>note.includes('Restored +2 HP'))).toBe(true);
 });
 it('awards deterministic items on crafting success and combat victory',async()=>{
  let saved=campaign();
  const coordinator=new TurnCoordinator({load:async()=>saved,save:async(next)=>{saved=next;},offline,providerConfig:()=>({endpoint:'',model:''}),generate:async()=>({narrative:'unused',suggestions:[]}),createId:()=>crypto.randomUUID(),now:()=>new Date().toISOString(),randomInt:(_min,max)=>Math.min(max,15)});
  const crafted=await coordinator.submit('c1','I brew a healing salve');
  expect(crafted.character?.inventory?.some(i=>i.name==='Healing Salve'&&i.kind==='consumable')).toBe(true);
  await coordinator.beginEncounter('c1','Gate Ambush',[{id:'e1',name:'Raider',hp:5,ac:11,dexMod:0,attackBonus:2,damageDice:'1d6'}]);
  const won=await coordinator.combatAttack('c1','e1');
  expect(won.character?.inventory?.some(i=>i.name==='Healing Tonic'&&i.kind==='consumable')).toBe(true);
 });
 it('caps lastContextHash within 120 characters on long free-form ability actions',async()=>{
  let saved=campaign();
  const coordinator=new TurnCoordinator({load:async()=>saved,save:async(next)=>{saved=next;},offline,providerConfig:()=>({endpoint:'',model:''}),generate:async()=>({narrative:'unused',suggestions:[]}),createId:()=>crypto.randomUUID(),now:()=>new Date().toISOString(),randomInt:()=>16});
  const longAction=`I cast light spell on ${'the ancient shimmering lantern beside the mossy cobblestone bridge '.repeat(3)}`;
  const after=await coordinator.submit('c1',longAction);
  expect((after.character?.abilities[0]?.lastContextHash?.length??0)).toBeLessThanOrEqual(120);
 });
});
