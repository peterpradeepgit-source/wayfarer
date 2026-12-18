import type { Campaign, Character } from '../domain';
import { CampaignSchema } from '../domain';
import type { Narrative, NarrativeContext, ProviderConfig } from '../ai/provider';
import { OPENING_PROMPT_VERSION } from '../ai/provider';
import { interpretAction } from '../engine/actions/interpreter';
import { seedWorldEntities } from '../engine/world/world';
import { createCompatibleProvider, loadProviderConfig } from '../ai/provider';
import { deleteCampaign, exportCampaign, getCampaign, getCampaignLoadWarning, getCampaigns, importCampaign, MAX_CAMPAIGN_BACKUP_BYTES, previewCampaign, saveCampaign, setCampaignStatus } from '../data/db';

type Ports={providerConfig:()=>ProviderConfig;generateOpening:(config:ProviderConfig,context:NarrativeContext)=>Promise<Narrative>;createId:()=>string;now:()=>string;save:(campaign:Campaign)=>Promise<void>;list?:()=>Promise<Campaign[]>;getLoadWarning?:()=>string;get?:(id:string)=>Promise<Campaign|undefined>;remove?:(id:string)=>Promise<void>;setStatus?:(id:string,status:Campaign['status'])=>Promise<string>;export?:(campaign:Campaign)=>string;preview?:(serialized:string)=>Campaign;import?:(serialized:string,options?:{asCopy?:boolean})=>Promise<Campaign>};
export class CampaignService {
 constructor(private readonly ports:Ports){}
 list(){return (this.ports.list??getCampaigns)();}
 getLoadWarning(){return (this.ports.getLoadWarning??getCampaignLoadWarning)();}
 get(id:string){return (this.ports.get??getCampaign)(id);}
 save(campaign:Campaign){return this.ports.save(campaign);}
 remove(id:string){return (this.ports.remove??deleteCampaign)(id);}
 setStatus(id:string,status:Campaign['status']){return (this.ports.setStatus??setCampaignStatus)(id,status);}
 export(campaign:Campaign){return (this.ports.export??exportCampaign)(campaign);}
 preview(serialized:string){return (this.ports.preview??previewCampaign)(serialized);}
 import(serialized:string,asCopy=false){return (this.ports.import??importCampaign)(serialized,{asCopy});}
 async beginStory(campaign:Campaign,character:Character){
  const config=this.ports.providerConfig();const context:NarrativeContext={campaignName:campaign.name,setting:campaign.setting,scene:campaign.scene||(campaign.setting?`Setting: ${campaign.setting}`:''),characterName:character.name,characterConcept:character.concept,character:{ancestry:character.ancestry,className:character.className,level:character.level,hp:character.hp,maxHp:character.maxHp,attributes:character.attributes,skillProficiencies:character.skillProficiencies,conditions:character.conditions.map(condition=>condition.name)},history:[],rollHistory:[],interpretation:interpretAction(`Begin a story in ${campaign.setting}`),action:`Write the opening scene for ${character.name}, using this character concept as inspiration: ${character.concept}`,promptMode:'opening'};
  let narrative=`Dusk settles over ${campaign.setting||'a distant land'} as ${character.name} begins a journey shaped by a past of their own making. The road ahead offers more than one way forward. What draws your character onward?`;let suggestions=['Look around','Choose a direction','Describe what draws you onward'];let aiPromptVersion:string|undefined;
  if(config.endpoint.trim()&&config.model.trim()){try{const result=await this.ports.generateOpening({...config,endpoint:config.endpoint.trim(),model:config.model.trim()},context);narrative=result.narrative;suggestions=result.suggestions;aiPromptVersion=OPENING_PROMPT_VERSION;}catch{/* A local opening keeps character creation available if the provider is temporarily unavailable. */}}
  const createdAt=this.ports.now();const worldEntities=campaign.worldEntities?.length?campaign.worldEntities:seedWorldEntities(campaign.setting,this.ports.createId,createdAt);const quests=campaign.quests?.length?campaign.quests:[{id:this.ports.createId(),title:`Journey through ${campaign.setting||'the Frontier'}`,summary:`Follow the opening thread shaped by ${character.name}’s past.`,status:'active' as const,updatedAt:createdAt}];const opening={id:this.ports.createId(),role:'dm' as const,text:narrative,suggestions,turnStatus:'complete' as const,...(aiPromptVersion?{aiPromptVersion}:{}),createdAt};const active=CampaignSchema.parse({...campaign,character,status:'active',inGameHours:campaign.inGameHours??0,worldEntities,worldEvents:campaign.worldEvents??[],quests,turns:[...campaign.turns,opening],updatedAt:createdAt});await this.ports.save(active);return active;
 }
}
export function createDefaultCampaignService(){return new CampaignService({providerConfig:loadProviderConfig,generateOpening:(config,context)=>createCompatibleProvider(config).generate(context),createId:()=>crypto.randomUUID(),now:()=>new Date().toISOString(),save:saveCampaign,list:getCampaigns,getLoadWarning:getCampaignLoadWarning,get:getCampaign,remove:deleteCampaign,setStatus:setCampaignStatus,export:exportCampaign,preview:previewCampaign,import:importCampaign});}
export { MAX_CAMPAIGN_BACKUP_BYTES };
