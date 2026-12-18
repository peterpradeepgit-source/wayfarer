import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { db, exportCampaign, getCampaign, importCampaign, saveCampaign } from '../data/db';
import { CampaignSchema, type Character } from '../domain';
import { CampaignService } from './campaign-service';
import { TurnCoordinator } from './turn-coordinator';
import { narrateTurn } from '../engine/story';
import { startingInventory } from '../engine/character-creation';

let seq=0;
const nextId=()=>`lc-${++seq}`;
const nextTime=()=>new Date(Date.UTC(2026,0,1,0,0,seq)).toISOString();

describe('long-campaign continuity and persistence',()=>{
 beforeEach(async()=>{seq=0;await db.delete();await db.open();});
 afterAll(()=>db.close());

 it('maintains consistent character, abilities, combat, world, inventory, quests, and backup round-trip across 20+ actions',async()=>{
  const service=new CampaignService({
   providerConfig:()=>({endpoint:'',model:''}),
   generateOpening:async()=>{throw new Error('unused');},
   createId:nextId,
   now:nextTime,
   save:saveCampaign,
  });
  const coordinator=new TurnCoordinator({
   load:getCampaign,
   save:saveCampaign,
   offline:narrateTurn,
   providerConfig:()=>({endpoint:'',model:''}),
   generate:async()=>{throw new Error('unused');},
   createId:nextId,
   now:nextTime,
   randomInt:(_min,max)=>Math.min(max,15),
  });

  const setup=CampaignSchema.parse({id:'camp-long',name:'Chronicle of Ash',setting:'Ashfall',status:'setup',character:null,scene:'',turns:[],createdAt:nextTime(),updatedAt:nextTime()});
  const hero:Character={id:'hero-long',name:'Kael',concept:'An oath-bound warden tracking an ancient watchtower.',ancestry:'Human',className:'Ranger',background:'Soldier',level:1,attributes:{strength:14,dexterity:16,constitution:14,intelligence:12,wisdom:14,charisma:10},hp:12,maxHp:12,skillProficiencies:['survival','stealth','athletics'],savingThrowProficiencies:['strength','dexterity'],conditions:[],abilities:[],inventory:startingInventory('Ranger',nextId),createdAt:nextTime()};
  await service.beginStory(setup,hero);

  // 20 varied turns including checks, compound steps, and ability learning
  const actions=[
   'Look around',
   'Talk to the stranger',
   'I sneak past the patrol',
   'I cast spark bolt at the gate',
   'I cast spark bolt at the lock',
   'I sneak past the sentry and then inspect the rune',
   'Follow the uphill path',
   'Search the hidden chest',
   'Persuade the keeper to share the map',
   'I cast spark bolt at the lantern',
   'I cast spark bolt at the brazier',
   'Track the footprints uphill',
   'I cast spark bolt at the stone',
   'I cast spark bolt at the mirror',
   'Climb the outer wall',
   'I cast spark bolt at the bell',
   'I cast spark bolt at the shadow',
   'Inspect the bell scratches',
   'Ask the stranger about the seal',
   'Approach the watchtower',
  ];
  for(const action of actions)await coordinator.submit('camp-long',action);

  // Combat encounter victory + world rest + inventory/quest mutation
  await coordinator.beginEncounter('camp-long','Tower Gate Ambush',[{id:'e-gate',name:'Ash Raider',hp:5,ac:11,dexMod:0,attackBonus:2,damageDice:'1d6'}]);
  const postFight=await coordinator.combatAttack('camp-long','e-gate');
  expect(postFight.encounter?.status).toBe('victory');
  await coordinator.closeEncounter('camp-long');
  await coordinator.advanceTime('camp-long',4,true);
  await coordinator.addInventoryItem('camp-long','Brass Watchtower Key','misc');
  const questId=postFight.quests![0].id;
  await coordinator.setQuestStatus('camp-long',questId,'completed');

  const reloaded=await getCampaign('camp-long');
  expect(reloaded?.turns.length).toBeGreaterThanOrEqual(41); // 1 opening + 20*2
  expect(reloaded?.character?.abilities.some(a=>a.name==='Spark Bolt'&&a.status==='learned')).toBe(true);
  expect(reloaded?.character?.inventory?.some(i=>i.name==='Brass Watchtower Key')).toBe(true);
  expect(reloaded?.quests?.[0].status).toBe('completed');
  expect(reloaded?.worldEvents?.length).toBeGreaterThan(0);

  const copied=await importCampaign(exportCampaign(reloaded!),{asCopy:true});
  expect(copied.id).not.toBe('camp-long');
  expect(copied.turns).toHaveLength(reloaded!.turns.length);
  expect(copied.character?.abilities).toHaveLength(reloaded!.character!.abilities.length);
 });
});