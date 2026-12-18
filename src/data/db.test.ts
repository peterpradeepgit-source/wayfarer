import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import Dexie from 'dexie';
import { deleteCampaign, exportCampaign, importCampaign, previewCampaign, MAX_CAMPAIGN_BACKUP_BYTES, db, getCampaign, saveCampaign, setCampaignStatus } from './db';
import { CampaignSchema, type Campaign } from '../domain';
import { resolveCheck } from '../engine/rules/srd52';

function makeCampaign(id:string):Campaign{return CampaignSchema.parse({id,name:`Campaign ${id}`,setting:'Marches',status:'active',character:{id:`hero-${id}`,name:'Mira',concept:'A curious mapmaker',ancestry:'Elf',className:'Ranger',level:1,attributes:{strength:12,dexterity:15,constitution:13,intelligence:11,wisdom:14,charisma:10},hp:8,maxHp:10,skillProficiencies:['survival'],savingThrowProficiencies:['strength','dexterity'],conditions:[],createdAt:'2026-01-01T00:00:00.000Z'},scene:'A road in the rain.',turns:[],rollHistory:[],createdAt:'2026-01-01T00:00:00.000Z',updatedAt:'2026-01-01T00:00:00.000Z'});}

describe('campaign backup envelope',()=>{
 it('exports a versioned, validated campaign package',()=>{
  const campaign=CampaignSchema.parse({id:'campaign-one',name:'The Lantern',setting:'Marches',status:'setup',character:null,scene:'A road in the rain.',turns:[],createdAt:'2026-01-01T00:00:00.000Z',updatedAt:'2026-01-01T00:00:00.000Z'});
  expect(JSON.parse(exportCampaign(campaign))).toEqual({format:'wayfarer-campaign',version:1,campaign});
 });
});

describe('campaign-scoped IndexedDB records',()=>{
 beforeEach(async()=>{await db.delete();await db.open();});
 afterAll(()=>db.close());
 it('previews backup data without persisting it and supports archive/restore/delete',async()=>{const backup=makeCampaign('preview');expect(previewCampaign(exportCampaign(backup)).name).toBe(backup.name);expect(()=>previewCampaign('x'.repeat(MAX_CAMPAIGN_BACKUP_BYTES+1))).toThrow('10 MB or smaller');expect(await getCampaign('preview')).toBeUndefined();await saveCampaign(backup);await setCampaignStatus('preview','archived');expect((await getCampaign('preview'))?.status).toBe('archived');await setCampaignStatus('preview','active');expect((await getCampaign('preview'))?.status).toBe('active');await deleteCampaign('preview');expect(await getCampaign('preview')).toBeUndefined();});
 it('persists and reloads character state and rule results by campaign',async()=>{
  const first=makeCampaign('one');const second=makeCampaign('two');
  const roll=resolveCheck({id:'roll-one',campaignId:first.id,actionId:'action-one',kind:'skill_check',skill:'survival',ability:'wisdom',attributes:first.character!.attributes,level:1,skillProficiencies:first.character!.skillProficiencies,savingThrowProficiencies:first.character!.savingThrowProficiencies,dc:12,createdAt:'2026-01-01T00:00:00.000Z'},()=>15);
  await saveCampaign({...first,rollHistory:[roll]});await saveCampaign(second);
  const loaded=await getCampaign(first.id);const other=await getCampaign(second.id);
  expect(loaded?.character?.hp).toBe(8);expect(loaded?.rollHistory).toHaveLength(1);expect(loaded?.rollHistory[0].campaignId).toBe(first.id);expect(other?.rollHistory).toEqual([]);
 });

 it('refuses cross-campaign child ID overwrites and normalizes imported child ownership',async()=>{
  const first=makeCampaign('one');const turn={id:'shared-message',role:'dm' as const,text:'The first chronicle.',createdAt:'2026-01-01T00:01:00.000Z'};
  const withTurn={...first,character:{...first.character!,id:'shared-hero'},turns:[turn]};
  const roll=resolveCheck({id:'shared-roll',campaignId:'one',actionId:'shared-action',kind:'skill_check',skill:'survival',ability:'wisdom',attributes:first.character!.attributes,level:1,skillProficiencies:first.character!.skillProficiencies,savingThrowProficiencies:first.character!.savingThrowProficiencies,dc:12,createdAt:'2026-01-01T00:02:00.000Z'},()=>15);
  await saveCampaign({...withTurn,rollHistory:[roll]});
  const other={...makeCampaign('two'),character:{...first.character!,id:'shared-hero'},turns:[{...turn,text:'Imported chronicle.'}],rollHistory:[{...roll,campaignId:'two'}]};
  const imported=await importCampaign(exportCampaign(other));
  expect(imported.id).toBe('two');expect(imported.character?.id).not.toBe('shared-hero');expect(imported.turns[0].id).not.toBe('shared-message');expect(imported.rollHistory[0].id).not.toBe('shared-roll');expect(imported.rollHistory[0].campaignId).toBe(imported.id);expect(imported.rollHistory[0].actionId).toBe('shared-action');const copy=await importCampaign(exportCampaign(other),{asCopy:true});expect(copy.id).not.toBe('two');expect(copy.rollHistory[0].actionId).toBe('shared-action');expect(copy.rollHistory[0].campaignId).toBe(copy.id);await expect(importCampaign(exportCampaign(other))).rejects.toThrow('Import as copy');
  await expect(saveCampaign({...makeCampaign('three'),turns:[turn]})).rejects.toThrow('owned by another campaign');
  expect((await getCampaign('one'))?.turns[0].text).toBe('The first chronicle.');
 });
 it('migrates the previous browser schema and its numeric timestamps',async()=>{
  await db.delete();
  const legacy=new Dexie('wayfarer');legacy.version(1).stores({campaigns:'id, updatedAt, status',characters:'id, campaignId',messages:'id, campaignId, createdAt'});await legacy.open();
  await legacy.table('campaigns').put({id:'legacy',name:'Legacy',setting:'Marches',status:'active',scene:'Old road',createdAt:1000,updatedAt:2000});
  await legacy.table('characters').put({id:'hero-legacy',campaignId:'legacy',name:'Mira',concept:'An old archivist',ancestry:'Human',className:'Ranger',level:1,attributes:{strength:10,dexterity:10,constitution:10,intelligence:10,wisdom:10,charisma:10},hp:7,createdAt:1000});
  await legacy.table('messages').put({id:'message-legacy',campaignId:'legacy',role:'dm',text:'You arrive.',createdAt:1500});await legacy.close();
  await db.open();const migrated=await getCampaign('legacy');
  expect(migrated?.rulesetId).toBe('dnd-srd-5.2.1');expect(migrated?.character?.maxHp).toBe(7);expect(migrated?.character?.createdAt).toBe('1970-01-01T00:00:01.000Z');expect(migrated?.turns[0].createdAt).toBe('1970-01-01T00:00:01.500Z');
 });
 it('persists character abilities in their own campaign-isolated table',async()=>{
  const base=makeCampaign('ab');
  const ability={id:'ab-shared',name:'Spark Bolt',type:'spell' as const,category:'magical' as const,description:'Focused spark.',source:'discovery' as const,status:'experimental' as const,homebrew:true,ability:'intelligence' as const,skill:'arcana' as const,resourceCost:'1 action',limitations:'Single target.',stage:'novice' as const,masteryXp:5,successfulUses:1,failedUses:0,createdAt:'2026-01-01T00:00:00.000Z',updatedAt:'2026-01-01T00:00:00.000Z'};
  await saveCampaign({...base,character:{...base.character!,abilities:[ability]}});
  const loaded=await getCampaign('ab');
  expect(loaded?.character?.abilities).toHaveLength(1);
  expect(loaded?.character?.abilities[0].name).toBe('Spark Bolt');
  await expect(saveCampaign({...makeCampaign('other'),character:{...makeCampaign('other').character!,abilities:[ability]}})).rejects.toThrow('owned by another campaign');
 });
 it('persists and reloads structured combat encounters by campaign',async()=>{
  const base=makeCampaign('enc');
  const encounter={id:'enc-1',title:'Bridge Fight',mode:'structured' as const,status:'active' as const,round:1,turnIndex:0,combatants:[{id:'h1',name:'Mira',kind:'player' as const,hp:8,maxHp:10,ac:14,initiative:15,attackBonus:4,damageDice:'1d8+2',defending:false},{id:'e1',name:'Scout',kind:'enemy' as const,hp:9,maxHp:9,ac:12,initiative:11,attackBonus:3,damageDice:'1d6+1',defending:false}],log:['Encounter started.'],createdAt:'2026-01-01T00:00:00.000Z',updatedAt:'2026-01-01T00:00:00.000Z'};
  await saveCampaign({...base,encounter});
  const loaded=await getCampaign('enc');
  expect(loaded?.encounter?.title).toBe('Bridge Fight');
  expect(loaded?.encounter?.combatants).toHaveLength(2);
 });
 it('persists world entities/events and remaps entity references on copy import',async()=>{
  const base=makeCampaign('world');
  const entity={id:'ent-1',name:'Marches Watch',type:'faction' as const,description:'Patrol.',agenda:'Patrol',activeAgenda:true,agendaProgress:25,awareness:20,disposition:0,threat:10,influence:50,status:'active' as const,updatedAt:'2026-01-01T00:00:00.000Z'};
  const event={id:'ev-1',cause:'Skirmish alerted patrol',tier:'immediate' as const,affectedEntityIds:['ent-1'],effects:['Awareness +20'],inGameTime:2,createdAt:'2026-01-01T00:00:00.000Z'};
  await saveCampaign({...base,inGameHours:2,worldEntities:[entity],worldEvents:[event]});
  const loaded=await getCampaign('world');
  expect(loaded?.inGameHours).toBe(2);
  expect(loaded?.worldEntities?.[0].awareness).toBe(20);
  expect(loaded?.worldEvents?.[0].affectedEntityIds).toEqual(['ent-1']);
  const copy=await importCampaign(exportCampaign(loaded!),{asCopy:true});
  expect(copy.worldEntities?.[0].id).not.toBe('ent-1');
  expect(copy.worldEvents?.[0].affectedEntityIds[0]).toBe(copy.worldEntities?.[0].id);
 });
});
