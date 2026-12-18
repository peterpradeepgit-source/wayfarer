import type { ActionCategory, ActionOutcome, ConsequenceTier, Encounter, WorldEntity, WorldEvent } from '../../domain';
import { WorldEntitySchema, WorldEventSchema } from '../../domain';

const clamp=(value:number,min:number,max:number)=>Math.max(min,Math.min(max,value));

export function seedWorldEntities(setting:string,createId:()=>string,now:string):WorldEntity[] {
 const place=setting.trim()||'the frontier';
 return [
  WorldEntitySchema.parse({
   id:createId(),
   name:`${place} Watch`,
   type:'faction',
   description:`Local patrol keeping order along the main roads of ${place}.`,
   agenda:'Patrol roads and investigate disturbances',
   activeAgenda:true,
   agendaProgress:25,
   awareness:10,
   disposition:0,
   threat:0,
   influence:55,
   status:'active',
   updatedAt:now,
  }),
  WorldEntitySchema.parse({
   id:createId(),
   name:'The Roadkeeper',
   type:'npc',
   description:`A cautious informant and waystation keeper in ${place}.`,
   agenda:'Safeguard travelers and trade quiet rumors',
   activeAgenda:false,
   agendaProgress:0,
   awareness:20,
   disposition:10,
   threat:0,
   influence:25,
   status:'active',
   updatedAt:now,
  }),
  WorldEntitySchema.parse({
   id:createId(),
   name:'The Veiled Conclave',
   type:'organization',
   description:`Arcane observers monitoring unsanctioned magical surges near ${place}.`,
   agenda:'Trace uncontained magical signatures',
   activeAgenda:true,
   agendaProgress:0,
   awareness:0,
   disposition:0,
   threat:0,
   influence:40,
   status:'active',
   updatedAt:now,
  }),
 ];
}

export function evaluateWorldReaction(input:{
 actionId:string;
 category:ActionCategory;
 risk:'low'|'moderate'|'high';
 tier:ActionOutcome;
 actionText:string;
 entities:WorldEntity[];
 inGameTime:number;
 createId:()=>string;
 now:string;
}):{entities:WorldEntity[];events:WorldEvent[];summary:string[]} {
 if(!input.entities.length)return {entities:input.entities,events:[],summary:[]};
 const lower=input.actionText.toLowerCase();
 const namedTarget=input.entities.find(entity=>lower.includes(entity.name.toLowerCase()));
 const watch=namedTarget??input.entities.find(entity=>entity.type==='faction');
 const npc=namedTarget??input.entities.find(entity=>entity.type==='npc');
 const conclave=namedTarget??input.entities.find(entity=>entity.type==='organization'||entity.type==='divine');

 const updates=new Map<string,WorldEntity>();
 const events:WorldEvent[]=[];
 const summary:string[]=[];

 const applyUpdate=(entity:WorldEntity,delta:{awareness?:number;disposition?:number;threat?:number;status?:WorldEntity['status']}|undefined)=>{
  if(!delta)return;
  const nextAwareness=clamp(entity.awareness+(delta.awareness??0),0,100);
  const nextDisposition=clamp(entity.disposition+(delta.disposition??0),-100,100);
  const nextThreat=clamp(entity.threat+(delta.threat??0),0,100);
  const nextStatus=delta.status??(nextDisposition<=-40||nextThreat>=50?'alert':nextDisposition>=40?'allied':entity.status);
  updates.set(entity.id,WorldEntitySchema.parse({...entity,awareness:nextAwareness,disposition:nextDisposition,threat:nextThreat,status:nextStatus,updatedAt:input.now}));
 };

 if(input.category==='magical'&&(input.risk==='high'||input.tier==='uncontrolled_success')&&conclave){
  const uncontrolled=input.tier==='uncontrolled_success'||input.tier==='failure';
  applyUpdate(conclave,{awareness:uncontrolled?25:15,threat:uncontrolled?20:10});
  const tier:ConsequenceTier=uncontrolled?'regional':'immediate';
  const cause=`Arcane signature from "${input.actionText.slice(0,80)}"`;
  const effects=[`${conclave.name}: awareness +${uncontrolled?25:15}, threat +${uncontrolled?20:10}`];
  events.push(WorldEventSchema.parse({id:input.createId(),triggeringActionId:input.actionId,cause,tier,affectedEntityIds:[conclave.id],effects,inGameTime:input.inGameTime,createdAt:input.now}));
  summary.push(...effects);
 }else if((input.category==='combat'||(input.category==='stealth'&&input.tier==='failure'))&&watch){
  const combat=input.category==='combat';
  applyUpdate(watch,{awareness:20,threat:combat?15:5,disposition:combat?-15:-5});
  const cause=combat?'Open combat drew local attention':'Failed stealth alerted nearby watch';
  const effects=[`${watch.name}: awareness +20${combat?', threat +15':''}`];
  events.push(WorldEventSchema.parse({id:input.createId(),triggeringActionId:input.actionId,cause,tier:'immediate',affectedEntityIds:[watch.id],effects,inGameTime:input.inGameTime,createdAt:input.now}));
  summary.push(...effects);
 }else if(input.category==='social'&&npc){
  const hostile=/\b(threaten|intimidate|deceive|bluff)\b/.test(lower);
  const succeeded=input.tier==='success'||input.tier==='extraordinary_success'||input.tier==='partial_success';
  const dispDelta=succeeded?(hostile?-5:10):-10;
  applyUpdate(npc,{awareness:10,disposition:dispDelta});
  const cause=succeeded?`Conversation shifted standing with ${npc.name}`:`Social misstep cooled standing with ${npc.name}`;
  const effects=[`${npc.name}: disposition ${dispDelta>=0?'+':''}${dispDelta}, awareness +10`];
  events.push(WorldEventSchema.parse({id:input.createId(),triggeringActionId:input.actionId,cause,tier:'personal',affectedEntityIds:[npc.id],effects,inGameTime:input.inGameTime,createdAt:input.now}));
  summary.push(...effects);
 }

 if(!events.length)return {entities:input.entities,events:[],summary:[]};
 return {
  entities:input.entities.map(entity=>updates.get(entity.id)??entity),
  events,
  summary,
 };
}

export function evaluateEncounterWorldImpact(input:{
 title:string;
 status:Encounter['status'];
 entities:WorldEntity[];
 inGameTime:number;
 createId:()=>string;
 now:string;
}):{entities:WorldEntity[];events:WorldEvent[]} {
 const watch=input.entities.find(entity=>entity.type==='faction');
 if(!watch||(input.status!=='victory'&&input.status!=='retreated'))return {entities:input.entities,events:[]};
 const victory=input.status==='victory';
 const nextWatch=WorldEntitySchema.parse({
  ...watch,
  awareness:clamp(watch.awareness+(victory?20:15),0,100),
  threat:clamp(watch.threat+(victory?20:5),0,100),
  status:'alert',
  updatedAt:input.now,
 });
 const event=WorldEventSchema.parse({
  id:input.createId(),
  cause:victory?`Cleared encounter: ${input.title}`:`Retreated from encounter: ${input.title}`,
  tier:victory?'regional':'immediate',
  affectedEntityIds:[watch.id],
  effects:[`${watch.name}: awareness +${victory?20:15}, status alert`],
  inGameTime:input.inGameTime,
  createdAt:input.now,
 });
 return {
  entities:input.entities.map(entity=>entity.id===watch.id?nextWatch:entity),
  events:[event],
 };
}

/** Advances world agendas only at explicit 4-hour in-game checkpoints without silently altering character state. */
export function advanceWorldCheckpoints(input:{
 previousHours:number;
 nextHours:number;
 entities:WorldEntity[];
 createId:()=>string;
 now:string;
}):{entities:WorldEntity[];events:WorldEvent[];summary:string[]} {
 const checkpoints=Math.floor(input.nextHours/4)-Math.floor(input.previousHours/4);
 if(checkpoints<=0||!input.entities.length)return {entities:input.entities,events:[],summary:[]};

 let entities=input.entities.map(entity=>({...entity}));
 const events:WorldEvent[]=[];
 const summary:string[]=[];

 for(let step=1;step<=checkpoints;step++){
  const checkpointTime=(Math.floor(input.previousHours/4)+step)*4;
  entities=entities.map(entity=>{
   if(!entity.activeAgenda||entity.status==='defeated'||entity.status==='dormant')return entity;
   const progressed=entity.agendaProgress+25;
   if(progressed>=100){
    const nextStatus:WorldEntity['status']=entity.awareness>=40?'alert':entity.status;
    const event=WorldEventSchema.parse({
     id:input.createId(),
     cause:`${entity.name} completed an agenda cycle: ${entity.agenda}`,
     tier:entity.influence>=50?'regional':'immediate',
     affectedEntityIds:[entity.id],
     effects:[`${entity.name} agenda milestone reached (${nextStatus})`],
     inGameTime:checkpointTime,
     createdAt:input.now,
    });
    events.push(event);
    summary.push(`${entity.name}: ${entity.agenda}`);
    return WorldEntitySchema.parse({...entity,agendaProgress:0,status:nextStatus,updatedAt:input.now});
   }
   return WorldEntitySchema.parse({...entity,agendaProgress:progressed,updatedAt:input.now});
  });
 }

 return {entities,events,summary};
}