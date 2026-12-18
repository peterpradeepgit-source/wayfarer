import Dexie, { type Table } from 'dexie';
import type { AbilityRecord, Campaign, CampaignRecord, CharacterRecord, EncounterRecord, MessageRecord, RollHistoryEntry, StoryEventRecord, WorldEntityRecord } from '../domain';
import { CampaignSchema } from '../domain';
import { z } from 'zod';

class WayfarerDB extends Dexie {
  campaigns!: Table<CampaignRecord,string>;
  characters!: Table<CharacterRecord,string>;
  messages!: Table<MessageRecord,string>;
  rollHistory!: Table<RollHistoryEntry,string>;
  abilities!: Table<AbilityRecord,string>;
  encounters!: Table<EncounterRecord,string>;
  worldEntities!: Table<WorldEntityRecord,string>;
  storyEvents!: Table<StoryEventRecord,string>;
  constructor(){
   super('wayfarer');
   this.version(1).stores({campaigns:'id, updatedAt, status',characters:'id, campaignId',messages:'id, campaignId, createdAt'});
   this.version(2).stores({campaigns:'id, updatedAt, status',characters:'id, campaignId',messages:'id, campaignId, createdAt',rollHistory:'id, campaignId, actionId, createdAt'}).upgrade(async tx=>{const toIso=(value:unknown)=>typeof value==='number'?new Date(value).toISOString():value;await tx.table('campaigns').toCollection().modify((row:Record<string,unknown>)=>{row.createdAt=toIso(row.createdAt);row.updatedAt=toIso(row.updatedAt);});await tx.table('characters').toCollection().modify((row:Record<string,unknown>)=>{row.createdAt=toIso(row.createdAt);row.maxHp??=row.hp;row.skillProficiencies??=[];row.savingThrowProficiencies??=[];row.conditions??=[];});await tx.table('messages').toCollection().modify((row:Record<string,unknown>)=>{row.createdAt=toIso(row.createdAt);});});
   this.version(3).stores({campaigns:'id, updatedAt, status',characters:'id, campaignId',messages:'id, campaignId, createdAt',rollHistory:'id, campaignId, actionId, createdAt',abilities:'id, campaignId, characterId, status'});
   this.version(4).stores({campaigns:'id, updatedAt, status',characters:'id, campaignId',messages:'id, campaignId, createdAt',rollHistory:'id, campaignId, actionId, createdAt',abilities:'id, campaignId, characterId, status',encounters:'id, campaignId, status'});
   this.version(5).stores({campaigns:'id, updatedAt, status',characters:'id, campaignId',messages:'id, campaignId, createdAt',rollHistory:'id, campaignId, actionId, createdAt',abilities:'id, campaignId, characterId, status',encounters:'id, campaignId, status',worldEntities:'id, campaignId, type, status',storyEvents:'id, campaignId, createdAt, tier'});
  }
}
export const db = new WayfarerDB();
export async function saveCampaign(campaign:Campaign){
 const valid=CampaignSchema.parse(campaign);const {character,turns,rollHistory,encounter,worldEntities,worldEvents,...record}=valid;
 if(rollHistory.some(roll=>roll.campaignId!==record.id))throw new Error('A roll belongs to a different campaign.');
 const unique=(ids:string[],kind:string)=>{if(new Set(ids).size!==ids.length)throw new Error(`Duplicate ${kind} ID in campaign.`);};
 unique(turns.map(turn=>turn.id),'message');unique(rollHistory.map(roll=>roll.id),'roll');
 const abilities=character?.abilities??[];unique(abilities.map(ability=>ability.id),'ability');
 const entities=worldEntities??[];const events=worldEvents??[];
 unique(entities.map(item=>item.id),'world entity');unique(events.map(item=>item.id),'story event');
 await db.transaction('rw',[db.campaigns,db.characters,db.messages,db.rollHistory,db.abilities,db.encounters,db.worldEntities,db.storyEvents],async()=>{
  const assertOwned=async(table:Table<{id:string;campaignId:string},string>,ids:string[],kind:string)=>{for(const id of ids){const found=await table.get(id);if(found&&found.campaignId!==record.id)throw new Error(`Cannot overwrite ${kind} owned by another campaign.`);}};
  if(character){const found=await db.characters.get(character.id);if(found&&found.campaignId!==record.id)throw new Error('Cannot overwrite a character owned by another campaign.');}
  if(encounter){const found=await db.encounters.get(encounter.id);if(found&&found.campaignId!==record.id)throw new Error('Cannot overwrite an encounter owned by another campaign.');}
  await assertOwned(db.messages,turns.map(turn=>turn.id),'message');await assertOwned(db.rollHistory,rollHistory.map(roll=>roll.id),'roll');await assertOwned(db.abilities,abilities.map(ability=>ability.id),'ability');
  await assertOwned(db.worldEntities,entities.map(item=>item.id),'world entity');await assertOwned(db.storyEvents,events.map(item=>item.id),'story event');
  await db.campaigns.put(record);
  if(character){
   const {abilities:_abilities,...characterRecord}=character;
   await db.characters.where('campaignId').equals(record.id).and(item=>item.id!==character.id).delete();
   await db.characters.put({...characterRecord,campaignId:record.id});
   const existingAbilities=await db.abilities.where('campaignId').equals(record.id).toArray();const existingAbilityMap=new Map(existingAbilities.map(item=>[item.id,item]));const abilityIds=new Set(abilities.map(item=>item.id));
   await db.abilities.where('campaignId').equals(record.id).and(item=>!abilityIds.has(item.id)).delete();
   const changedAbilities=abilities.map(item=>({...item,campaignId:record.id,characterId:character.id})).filter(item=>JSON.stringify(existingAbilityMap.get(item.id))!==JSON.stringify(item));
   if(changedAbilities.length)await db.abilities.bulkPut(changedAbilities);
  }else{
   await db.characters.where('campaignId').equals(record.id).delete();
   await db.abilities.where('campaignId').equals(record.id).delete();
  }
  if(encounter){
   await db.encounters.where('campaignId').equals(record.id).and(item=>item.id!==encounter.id).delete();
   await db.encounters.put({...encounter,campaignId:record.id});
  }else{
   await db.encounters.where('campaignId').equals(record.id).delete();
  }
  const syncCampaignRows=async<T extends {id:string}>(table:Table<T & {campaignId:string},string>,rows:T[])=>{
   const existing=await table.where('campaignId').equals(record.id).toArray();
   const existingMap=new Map(existing.map(item=>[item.id,item]));
   const ids=new Set(rows.map(item=>item.id));
   await table.where('campaignId').equals(record.id).and(item=>!ids.has(item.id)).delete();
   const changed=rows.map(item=>({...item,campaignId:record.id})).filter(item=>JSON.stringify(existingMap.get(item.id))!==JSON.stringify(item));
   if(changed.length)await table.bulkPut(changed);
  };
  await syncCampaignRows(db.messages,turns);
  await syncCampaignRows(db.worldEntities,entities);
  await syncCampaignRows(db.storyEvents,events);
  const existingRolls=await db.rollHistory.where('campaignId').equals(record.id).toArray();const existingRollMap=new Map(existingRolls.map(roll=>[roll.id,roll]));const rollIds=new Set(rollHistory.map(roll=>roll.id));await db.rollHistory.where('campaignId').equals(record.id).and(item=>!rollIds.has(item.id)).delete();const changedRolls=rollHistory.filter(roll=>JSON.stringify(existingRollMap.get(roll.id))!==JSON.stringify(roll));if(changedRolls.length)await db.rollHistory.bulkPut(changedRolls);
 });
}
async function hydrate(record:CampaignRecord|undefined):Promise<Campaign|undefined>{if(!record)return undefined;const [character,messages,rollHistory,abilities,encounterRow,worldEntities,storyEvents]=await Promise.all([db.characters.where('campaignId').equals(record.id).first(),db.messages.where('campaignId').equals(record.id).sortBy('createdAt'),db.rollHistory.where('campaignId').equals(record.id).sortBy('createdAt'),db.abilities.where('campaignId').equals(record.id).sortBy('createdAt'),db.encounters.where('campaignId').equals(record.id).first(),db.worldEntities.where('campaignId').equals(record.id).sortBy('name'),db.storyEvents.where('campaignId').equals(record.id).sortBy('createdAt')]);const byOrder=(a:{createdAt:string;id:string},b:{createdAt:string;id:string})=>a.createdAt.localeCompare(b.createdAt)||a.id.localeCompare(b.id);const encounter=encounterRow?(()=>{const {campaignId:_,...rest}=encounterRow;return rest;})():undefined;return CampaignSchema.parse({...record,character:character?{...character,abilities:abilities.sort(byOrder).map(({campaignId:_,characterId:__,...ability})=>ability)}:null,...(encounter?{encounter}:{}),...(worldEntities.length?{worldEntities:worldEntities.map(({campaignId:_,...entity})=>entity)}:{}),...(storyEvents.length?{worldEvents:storyEvents.sort(byOrder).map(({campaignId:_,...event})=>event)}:{}),turns:messages.sort(byOrder).map(({campaignId:_,...message})=>message),rollHistory:rollHistory.sort(byOrder)});}
let campaignLoadWarning='';export function getCampaignLoadWarning(){return campaignLoadWarning;}
export async function getCampaigns(){const records=await db.campaigns.orderBy('updatedAt').reverse().toArray();const results=await Promise.allSettled(records.map(record=>hydrate(record)));const valid:Campaign[]=[];const errors:string[]=[];results.forEach((result,index)=>{if(result.status==='fulfilled'&&result.value)valid.push(result.value);else errors.push(records[index].id);});campaignLoadWarning=errors.length?`Skipped ${errors.length} unreadable campaign record${errors.length===1?'':'s'} (${errors.join(', ')}); other campaigns are available.`:'';return valid;}
export async function getCampaign(id:string){return hydrate(await db.campaigns.get(id));}
const ExportSchema=z.object({format:z.literal('wayfarer-campaign'),version:z.literal(1),campaign:CampaignSchema}).strict();
export function exportCampaign(campaign:Campaign){return JSON.stringify(ExportSchema.parse({format:'wayfarer-campaign',version:1,campaign}),null,2);}
export const MAX_CAMPAIGN_BACKUP_BYTES=10*1024*1024;
export function previewCampaign(serialized:string){if(new TextEncoder().encode(serialized).byteLength>MAX_CAMPAIGN_BACKUP_BYTES)throw new Error('Campaign backups must be 10 MB or smaller.');const envelope=ExportSchema.parse(JSON.parse(serialized));return envelope.campaign;}
export async function importCampaign(serialized:string,options:{asCopy?:boolean}={}){
 const source=previewCampaign(serialized);const duplicate=Boolean(await db.campaigns.get(source.id));
 if(duplicate&&!options.asCopy)throw new Error('A campaign with this ID already exists. Choose “Import as copy” to create a separate campaign.');
 const campaignId=options.asCopy?crypto.randomUUID():source.id;
 const entityIdMap=new Map<string,string>();
 const remappedEntities=(source.worldEntities??[]).map(entity=>{const nextId=crypto.randomUUID();entityIdMap.set(entity.id,nextId);return {...entity,id:nextId};});
 const remappedEvents=(source.worldEvents??[]).map(event=>({...event,id:crypto.randomUUID(),affectedEntityIds:event.affectedEntityIds.map(id=>entityIdMap.get(id)??id)}));
 const campaign=CampaignSchema.parse({...source,id:campaignId,character:source.character?{...source.character,id:crypto.randomUUID(),conditions:source.character.conditions.map(condition=>({...condition,id:crypto.randomUUID()})),abilities:(source.character.abilities??[]).map(ability=>({...ability,id:crypto.randomUUID()}))}:null,...(source.encounter?{encounter:{...source.encounter,id:crypto.randomUUID()}}:{}),...(remappedEntities.length?{worldEntities:remappedEntities}:{}),...(remappedEvents.length?{worldEvents:remappedEvents}:{}),turns:source.turns.map(turn=>({...turn,id:crypto.randomUUID()})),rollHistory:source.rollHistory.map(roll=>({...roll,id:crypto.randomUUID(),campaignId}))});
 await saveCampaign(campaign);return campaign;
}

export async function deleteCampaign(id:string){await db.transaction('rw',[db.campaigns,db.characters,db.messages,db.rollHistory,db.abilities,db.encounters,db.worldEntities,db.storyEvents],async()=>{await Promise.all([db.campaigns.delete(id),db.characters.where('campaignId').equals(id).delete(),db.messages.where('campaignId').equals(id).delete(),db.rollHistory.where('campaignId').equals(id).delete(),db.abilities.where('campaignId').equals(id).delete(),db.encounters.where('campaignId').equals(id).delete(),db.worldEntities.where('campaignId').equals(id).delete(),db.storyEvents.where('campaignId').equals(id).delete()]);});}

export async function setCampaignStatus(id:string,status:Campaign['status']){const updatedAt=new Date().toISOString();const updated=await db.campaigns.update(id,{status,updatedAt});if(!updated)throw new Error('Campaign could not be found.');return updatedAt;}