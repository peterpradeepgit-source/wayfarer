import type { ActionCategory, ActionOutcome, ConsequenceTier, Encounter, WorldEntity, WorldEvent } from '../../domain';
import { WorldEntitySchema, WorldEventSchema } from '../../domain';
import { isDangerousMagic } from '../actions/interpreter';
import { detectHealingTarget } from '../consequences/consequences';

const clamp=(value:number,min:number,max:number)=>Math.max(min,Math.min(max,value));
const HOSTILE_CUE=/\b(threaten|intimidate|deceive|bluff|attack|strike|stab|shoot|kill|rob|steal|betray|burn|ambush)\b/i;
const INNOCENT_TARGET_CUE=/\b(watch|guard|patrol|villager|keeper|roadkeeper|innkeeper|merchant|traveler|stranger|civilian|citizen|elder)\b/i;
const COOPERATIVE_CUE=/\b(help|assist|aid|ally|cooperate|peace|trust|protect|defend|share|warn|save|explain|parley|offer|support|side|calm|reassure|assure|prove|rescue)\b/i;
const ASK_HELP_CUE=/\bask\b.*\b(help|aid|advice|guidance|support|join)\b/i;

function computeEntityStatus(nextDisposition:number,nextThreat:number,currentStatus:WorldEntity['status']):WorldEntity['status']{
 if(nextDisposition<=-40||nextThreat>=50)return 'alert';
 if(nextDisposition>=40)return 'allied';
 return currentStatus==='alert'?'active':currentStatus;
}

function findNamedEntity(entities:WorldEntity[],lower:string):WorldEntity|undefined{
 return entities.find(entity=>{
  const full=entity.name.toLowerCase();
  if(lower.includes(full))return true;
  return full.split(/\s+/).some(part=>part.length>=5&&!['watch','local'].includes(part)&&lower.includes(part));
 })??entities.find(entity=>/\b(watch|guard|patrol)\b/.test(lower)&&entity.type==='faction');
}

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
 const namedTarget=findNamedEntity(input.entities,lower);
 const watch=input.entities.find(entity=>entity.type==='faction');
 const npc=input.entities.find(entity=>entity.type==='npc');
 const conclave=input.entities.find(entity=>entity.type==='organization'||entity.type==='divine');

 const updates=new Map<string,WorldEntity>();
 const events:WorldEvent[]=[];
 const summary:string[]=[];

 const applyUpdate=(entity:WorldEntity,delta:{awareness?:number;disposition?:number;threat?:number;status?:WorldEntity['status']}|undefined)=>{
  if(!delta)return;
  const current=updates.get(entity.id)??entity;
  const nextAwareness=clamp(current.awareness+(delta.awareness??0),0,100);
  const nextDisposition=clamp(current.disposition+(delta.disposition??0),-100,100);
  const nextThreat=clamp(current.threat+(delta.threat??0),0,100);
  const nextStatus=delta.status??computeEntityStatus(nextDisposition,nextThreat,current.status);
  updates.set(entity.id,WorldEntitySchema.parse({...current,awareness:nextAwareness,disposition:nextDisposition,threat:nextThreat,status:nextStatus,updatedAt:input.now}));
 };

 const recordEvent=(cause:string,tier:ConsequenceTier,affectedEntityIds:string[],effects:string[])=>{
  events.push(WorldEventSchema.parse({id:input.createId(),triggeringActionId:input.actionId,cause,tier,affectedEntityIds,effects,inGameTime:input.inGameTime,createdAt:input.now}));
  summary.push(...effects);
 };

 const healOther=detectHealingTarget(input.actionText)==='other';
 const hostile=HOSTILE_CUE.test(lower);
 const attacksInnocents=INNOCENT_TARGET_CUE.test(lower)&&hostile;
 const cooperative=(COOPERATIVE_CUE.test(lower)||ASK_HELP_CUE.test(lower))&&!hostile;
 const succeeded=input.tier==='success'||input.tier==='extraordinary_success'||input.tier==='partial_success';
 const cleanSuccess=input.tier==='success'||input.tier==='extraordinary_success';

 if(input.category==='magical'&&(input.risk==='high'||input.tier==='uncontrolled_success')&&conclave&&!healOther){
  const uncontrolled=input.tier==='uncontrolled_success'||input.tier==='failure';
  if(!uncontrolled&&cleanSuccess&&!isDangerousMagic(lower)){
   const threatDrop=conclave.threat>0&&input.tier==='extraordinary_success'?-5:0;
   const dispGain=input.tier==='extraordinary_success'?10:5;
   applyUpdate(conclave,{awareness:10,disposition:dispGain,threat:threatDrop});
   recordEvent(`Controlled arcana noted by ${conclave.name}`,'personal',[conclave.id],[`${conclave.name}: trust/fame +${dispGain}, awareness +10${threatDrop<0?`, threat ${threatDrop}`:''}`]);
  }else{
   applyUpdate(conclave,{awareness:uncontrolled?25:15,threat:uncontrolled?20:10});
   recordEvent(`Arcane signature from "${input.actionText.slice(0,80)}"`,uncontrolled?'regional':'immediate',[conclave.id],[`${conclave.name}: awareness +${uncontrolled?25:15}, threat +${uncontrolled?20:10}`]);
  }
 }else if((input.category==='combat'||(input.category==='stealth'&&input.tier==='failure'))&&watch){
  const combat=input.category==='combat';
  if(combat&&cleanSuccess&&!attacksInnocents){
   const threatDrop=watch.threat>0?-5:0;
   applyUpdate(watch,{awareness:10,disposition:10,threat:threatDrop});
   recordEvent('Protected the area in battle','immediate',[watch.id],[`${watch.name}: trust/fame +10, awareness +10${threatDrop<0?`, threat ${threatDrop}`:''}`]);
  }else{
   applyUpdate(watch,{awareness:20,threat:combat?15:5,disposition:combat?-15:-5});
   recordEvent(combat?'Open combat drew local attention':'Failed stealth alerted nearby watch','immediate',[watch.id],[`${watch.name}: awareness +20${combat?', threat +15':''}`]);
  }
 }else if((healOther||cooperative)&&succeeded){
  const alertedFaction=[watch,conclave,npc].find(e=>e&&e.threat>0);
  const target=namedTarget??(alertedFaction??(input.category==='social'?(npc??watch??conclave):(watch??conclave??npc)));
  if(target){
   const dispGain=healOther||input.tier==='extraordinary_success'?15:10;
   const threatDrop=target.threat>0?(healOther||input.tier==='extraordinary_success'?-15:-10):0;
   applyUpdate(target,{awareness:10,disposition:dispGain,threat:threatDrop});
   const effects=[`${target.name}: trust/fame +${dispGain}${threatDrop<0?`, threat ${threatDrop}`:''}, awareness +10`];
   const affected=[target.id];
   for(const org of [watch,conclave,npc]){
    if(org&&org.id!==target.id&&(healOther||org.threat>0)){
     const orgDrop=org.threat>0?-5:0;
     applyUpdate(org,{disposition:5,threat:orgDrop});
     effects.push(`${org.name}: trust +5${orgDrop<0?`, threat ${orgDrop}`:''}`);
     affected.push(org.id);
    }
   }
   recordEvent(healOther?`Healed and aided allies (${target.name})`:`Cooperative aid proved goodwill with ${target.name}`,'personal',affected,effects);
  }
 }else if(input.category==='social'){
  const target=namedTarget??npc;
  if(target){
   const socialHostile=/\b(threaten|intimidate|deceive|bluff)\b/.test(lower);
   const dispDelta=succeeded?(socialHostile?-5:10):-10;
   const threatDelta=succeeded&&!socialHostile&&target.threat>0?-5:socialHostile&&!succeeded?10:0;
   applyUpdate(target,{awareness:10,disposition:dispDelta,threat:threatDelta});
   recordEvent(succeeded?`Conversation shifted standing with ${target.name}`:`Social misstep cooled standing with ${target.name}`,'personal',[target.id],[`${target.name}: fame/trust ${dispDelta>=0?'+':''}${dispDelta}${threatDelta!==0?`, threat ${threatDelta>=0?'+':''}${threatDelta}`:''}, awareness +10`]);
  }
 }else if(input.tier==='extraordinary_success'&&!hostile){
  const target=namedTarget??watch??npc;
  if(target){
   const threatDrop=target.threat>0?-5:0;
   applyUpdate(target,{disposition:5,threat:threatDrop});
   recordEvent('Remarkable competence earned local renown','personal',[target.id],[`${target.name}: fame/trust +5${threatDrop<0?`, threat ${threatDrop}`:''}`]);
  }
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
 const nextDisposition=clamp(watch.disposition+(victory?15:0),-100,100);
 const nextThreat=clamp(watch.threat+(victory?-10:5),0,100);
 const nextWatch=WorldEntitySchema.parse({
  ...watch,
  awareness:clamp(watch.awareness+(victory?10:15),0,100),
  disposition:nextDisposition,
  threat:nextThreat,
  status:computeEntityStatus(nextDisposition,nextThreat,watch.status),
  updatedAt:input.now,
 });
 const event=WorldEventSchema.parse({
  id:input.createId(),
  cause:victory?`Cleared threat in encounter: ${input.title}`:`Retreated from encounter: ${input.title}`,
  tier:victory?'regional':'immediate',
  affectedEntityIds:[watch.id],
  effects:[victory?`${watch.name}: fame/trust +15, awareness +10${watch.threat>0?', threat -10':''}`:`${watch.name}: awareness +15, threat +5`],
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
    const nextStatus:WorldEntity['status']=entity.status==='allied'?entity.status:entity.threat>=40||(entity.awareness>=40&&entity.disposition<20)?'alert':entity.status;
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
