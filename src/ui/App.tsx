import { useEffect, useRef, useState } from 'react';
import { BookOpen, ChevronDown, CircleHelp, Compass, Menu, MoreHorizontal, Plus, Settings2 } from 'lucide-react';
import { CampaignSchema, type AbilityStatus, type Campaign, type Character, type Quest } from '../domain';
import { loadProviderConfig, type ProviderConfig } from '../ai/provider';
import { createDefaultCampaignService, MAX_CAMPAIGN_BACKUP_BYTES } from '../application/campaign-service';
import { createDefaultTurnCoordinator } from '../application/turn-coordinator';
import type { CheckRequest } from '../engine/rules/srd52';
import { useCampaignStore } from '../state/store';
import { CharacterCreator } from './CharacterCreator';
import { Library } from './Library';
import { ProviderSettingsPage } from './ProviderSettingsPage';
import { Story } from './Story';

const uid=()=>crypto.randomUUID();
const now=()=>new Date().toISOString();
const turnCoordinator=createDefaultTurnCoordinator();
const campaignService=createDefaultCampaignService();

function freshCampaign(name:string,setting:string):Campaign {
 const time=now();
 return CampaignSchema.parse({id:uid(),name,setting,status:'setup',character:null,scene:'',turns:[],createdAt:time,updatedAt:time});
}

/** Root application shell owning screen routing, sidebar navigation, coordinator bindings, and shared dialogs. */
export default function App(){
 const [route,setRoute]=useState<'library'|'create'|'play'|'settings'>('library');
 const [sidebarCollapsed,setSidebarCollapsed]=useState(false);
 const [showHelp,setShowHelp]=useState(false);
 const [importPreview,setImportPreview]=useState<{campaign:Campaign;serialized:string}|null>(null);
 const [campaignActionError,setCampaignActionError]=useState('');
 const [active,setActive]=useState<Campaign|null>(null);
 const activeRef=useRef<Campaign|null>(null);
 activeRef.current=active;
 const [loading,setLoading]=useState(true);
 const [libraryError,setLibraryError]=useState('');
 const [providerConfig,setProviderConfig]=useState<ProviderConfig>(()=>loadProviderConfig());
 const providerConfigured=Boolean(providerConfig.endpoint.trim()&&providerConfig.model.trim());
 const providerIncomplete=Boolean(providerConfig.endpoint.trim())!==Boolean(providerConfig.model.trim());

 const campaigns=useCampaignStore(s=>s.campaigns);
 const setCampaigns=useCampaignStore(s=>s.setCampaigns);
 const upsert=useCampaignStore(s=>s.upsert);
 const removeCampaignFromStore=useCampaignStore(s=>s.remove);

 const syncCampaign=(campaign:Campaign)=>{
  upsert(campaign);
  if(activeRef.current?.id===campaign.id){
   activeRef.current=campaign;
   setActive(campaign);
  }
 };

 useEffect(()=>{
  const handler=(event:KeyboardEvent)=>{
   if((event.metaKey||event.ctrlKey)&&event.key.toLowerCase()==='k'){
    event.preventDefault();
    beginNew();
   }
  };
  window.addEventListener('keydown',handler);
  return()=>window.removeEventListener('keydown',handler);
 },[]);

 useEffect(()=>turnCoordinator.subscribe(syncCampaign),[upsert]);

 useEffect(()=>{
  campaignService.list()
   .then(loaded=>{setCampaigns(loaded);setLibraryError(campaignService.getLoadWarning());})
   .catch(error=>setLibraryError(error instanceof Error?error.message:'Saved campaigns could not be loaded.'))
   .finally(()=>setLoading(false));
 },[setCampaigns]);

 const persist=async(c:Campaign)=>{await campaignService.save(c);upsert(c);};
 const discardSetupCampaign=async(id:string)=>{
  await campaignService.remove(id);
  removeCampaignFromStore(id);
  if(activeRef.current?.id===id){activeRef.current=null;setActive(null);setRoute('library');}
 };
 const beginNew=()=>{activeRef.current=null;setActive(null);setRoute('create');};
 const start=async(c:Campaign)=>{
  const latest=await campaignService.get(c.id)??c;
  activeRef.current=latest;
  setActive(latest);
  setRoute(latest.character?'play':'create');
 };
 const newCampaign=async(name:string,setting:string)=>{
  const c=freshCampaign(name,setting);
  await persist(c);
  activeRef.current=c;
  setActive(c);
  return c;
 };
 const importBackup=async(file:File)=>{
  setCampaignActionError('');
  try{
   if(file.size>MAX_CAMPAIGN_BACKUP_BYTES)throw new Error('Campaign backups must be 10 MB or smaller.');
   const serialized=await file.text();
   setImportPreview({campaign:campaignService.preview(serialized),serialized});
  }catch(error){
   setCampaignActionError(error instanceof Error?error.message:'This campaign backup could not be read.');
  }
 };
 const commitImport=async(asCopy=false)=>{
  if(!importPreview)return;
  setCampaignActionError('');
  try{
   const campaign=await campaignService.import(importPreview.serialized,asCopy);
   upsert(campaign);
   activeRef.current=campaign;
   setActive(campaign);
   setRoute(campaign.character?'play':'create');
   setImportPreview(null);
  }catch(error){
   setCampaignActionError(error instanceof Error?error.message:'Campaign import failed.');
  }
 };
 const archiveCampaign=async(campaign:Campaign)=>{
  try{
   const status:Campaign['status']=campaign.status==='archived'?'active':'archived';
   const updatedAt=await campaignService.setStatus(campaign.id,status);
   syncCampaign({...campaign,status,updatedAt});
  }catch(error){
   setCampaignActionError(error instanceof Error?error.message:'Campaign status could not be changed.');
  }
 };
 const removeCampaign=async(campaign:Campaign)=>{
  if(!window.confirm(`Permanently delete “${campaign.name}” and its saved story?`))return;
  try{
   await campaignService.remove(campaign.id);
   removeCampaignFromStore(campaign.id);
   if(activeRef.current?.id===campaign.id){activeRef.current=null;setActive(null);setRoute('library');}
  }catch(error){
   setCampaignActionError(error instanceof Error?error.message:'Campaign could not be deleted.');
  }
 };
 const downloadBackup=(campaign:Campaign)=>{
  const url=URL.createObjectURL(new Blob([campaignService.export(campaign)],{type:'application/json'}));
  const link=document.createElement('a');
  link.href=url;
  link.download=`${campaign.name.toLowerCase().replace(/[^a-z0-9]+/g,'-')}.wayfarer.json`;
  link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
 };
 const completeCharacter=async(character:Character,chosen:Campaign|null=active)=>{
  if(!chosen)return;
  const c=await campaignService.beginStory(chosen,character);
  upsert(c);
  activeRef.current=c;
  setActive(c);
  setRoute('play');
 };
 const withActive=async(fn:(id:string)=>Promise<unknown>)=>{
  const selected=activeRef.current;
  if(!selected)return;
  await fn(selected.id);
 };
 const withActiveCharacter=async(fn:(id:string)=>Promise<Campaign>)=>{
  const selected=activeRef.current;
  if(!selected?.character)return;
  syncCampaign(await fn(selected.id));
 };

 const rollCheck=async(request:CheckRequest)=>{
  const selected=activeRef.current;
  if(!selected?.character)throw new Error('Create a character before rolling.');
  const {campaign,record}=await turnCoordinator.roll(selected.id,request);
  syncCampaign(campaign);
  return record;
 };

 return (
  <div className={`app-shell ${sidebarCollapsed?'sidebar-collapsed':''}`}>
   <aside className="sidebar">
    <div className="brand">
     <span className="brand-mark"><Compass size={19}/></span>
     <span>WAYFARER<small>AI DUNGEON MASTER</small></span>
     <button className="icon-btn sidebar-toggle" aria-label="Toggle sidebar" onClick={()=>setSidebarCollapsed(value=>!value)}><Menu size={17}/></button>
    </div>
    <button className="new-campaign" onClick={beginNew}><Plus size={16}/> New campaign <span>⌘ K</span></button>
    <div className="side-label">YOUR WORLDS <MoreHorizontal size={16}/></div>
    <div className="campaign-list">
     {campaigns.map(c=>(
      <button className={`campaign-item ${active?.id===c.id?'selected':''}`} key={c.id} onClick={()=>start(c)}>
       <span className="campaign-glyph"><BookOpen size={15}/></span>
       <span className="campaign-text">{c.name}<small>{c.character?`${c.character.name} · Level ${c.character.level}`:'Character setup'}</small></span>
       <span className="dot"/>
      </button>
     ))}
     {!campaigns.length&&!loading&&<div className="empty-side">Your stories will appear here.</div>}
    </div>
    <div className="sidebar-bottom">
     <div className="offline"><span/> LOCAL SAVE ACTIVE</div>
     <button className="settings" onClick={()=>setRoute('settings')}><Settings2 size={16}/> Settings <span>Provider</span></button>
     <div className="profile">
      <div className="avatar">W</div>
      <div>Wayfarer<small>Adventurer account</small></div>
      <ChevronDown size={15}/>
     </div>
    </div>
   </aside>
   <main className="main-area">
    <header className="topbar">
     <div className="breadcrumbs">
      <span>CAMPAIGNS</span><span className="slash">/</span>
      <strong>{route==='library'?'LIBRARY':route==='create'?'CHARACTER':active?.name.toUpperCase()??'STORY'}</strong>
     </div>
     <div className="top-actions">
      {sidebarCollapsed&&<button className="sidebar-reopen" aria-label="Reopen sidebar" onClick={()=>setSidebarCollapsed(false)}><Menu size={16}/></button>}
      <button className="help" onClick={()=>setShowHelp(true)}><CircleHelp size={16}/> Help</button>
      <span className="top-divider"/>
      <button type="button" className="model-status" onClick={()=>setRoute('settings')}>
       <span className="status-dot"/> {providerIncomplete?'PROVIDER SETUP INCOMPLETE':providerConfigured?'AI PROVIDER READY':'LOCAL STORY MODE'}
      </button>
     </div>
    </header>
    {route==='library'&&<Library campaigns={campaigns} loading={loading} error={libraryError} onNew={beginNew} onStart={start} onImport={importBackup} onExport={downloadBackup} onArchive={archiveCampaign} onDelete={removeCampaign}/>}
    {route==='create'&&<CharacterCreator existing={!!active} providerConfig={providerConfig} onBack={()=>setRoute('library')} onCreate={newCampaign} onComplete={completeCharacter} onDelete={discardSetupCampaign}/>}
    {route==='play'&&active?.character&&(
     <Story
      campaign={active}
      onBack={()=>setRoute('library')}
      onTurn={text=>withActive(id=>turnCoordinator.submit(id,text))}
      onRetry={turnId=>withActive(id=>turnCoordinator.retryNarration(id,turnId))}
      onRoll={rollCheck}
      onAbilityStatus={(abilityId:string,status:AbilityStatus)=>withActiveCharacter(id=>turnCoordinator.updateAbilityStatus(id,abilityId,status))}
      onEvolveAbility={(abilityId:string,branchId:string)=>withActiveCharacter(id=>turnCoordinator.evolveCharacterAbility(id,abilityId,branchId))}
      onStartEncounter={()=>withActive(id=>turnCoordinator.beginEncounter(id,'Roadside Skirmish',[{id:uid(),name:'Briar Marauder',hp:11,ac:12,dexMod:1,attackBonus:3,damageDice:'1d6+1'}]))}
      onAttack={targetId=>withActive(id=>turnCoordinator.combatAttack(id,targetId))}
      onDefend={()=>withActive(id=>turnCoordinator.combatDefend(id))}
      onFlee={()=>withActive(id=>turnCoordinator.combatFlee(id))}
      onCloseEncounter={()=>withActive(id=>turnCoordinator.closeEncounter(id))}
      onAdvanceTime={(hours,rest)=>withActive(id=>turnCoordinator.advanceTime(id,hours,rest))}
      onToggleItem={itemId=>withActive(id=>turnCoordinator.toggleInventoryItem(id,itemId))}
      onUpdateQuest={(questId:string,status:Quest['status'])=>withActive(id=>turnCoordinator.setQuestStatus(id,questId,status))}
      onExport={downloadBackup}
     />
    )}
    {route==='settings'&&<ProviderSettingsPage initialConfig={providerConfig} onSave={setProviderConfig} onBack={()=>setRoute(active?.character?'play':'library')}/>}
    {campaignActionError&&!importPreview&&(
     <div className="modal-backdrop" role="presentation" onClick={()=>setCampaignActionError('')}>
      <section className="help-dialog" role="alertdialog" aria-modal="true">
       <button className="help-close" onClick={()=>setCampaignActionError('')} aria-label="Close">×</button>
       <div className="eyebrow">CAMPAIGN ACTION</div>
       <p>{campaignActionError}</p>
       <button className="primary-btn" onClick={()=>setCampaignActionError('')}>Close</button>
      </section>
     </div>
    )}
    {importPreview&&(
     <div className="modal-backdrop" role="presentation" onClick={()=>{setImportPreview(null);setCampaignActionError('');}}>
      <section className="help-dialog" role="dialog" aria-modal="true" aria-labelledby="import-title" onClick={event=>event.stopPropagation()}>
       <button className="help-close" onClick={()=>{setImportPreview(null);setCampaignActionError('');}} aria-label="Cancel import">×</button>
       <div className="eyebrow">BACKUP PREVIEW</div>
       <h2 id="import-title">{importPreview.campaign.name}</h2>
       <p>{importPreview.campaign.setting||'World setting not specified'} · {importPreview.campaign.turns.length} story messages · {importPreview.campaign.character?`Hero: ${importPreview.campaign.character.name}`:'No character yet'}</p>
       <p>Importing preserves this campaign ID. Choose Import as copy to create another campaign with a new ID while keeping its roll-to-action links.</p>
       {campaignActionError&&<p className="form-error" role="alert">{campaignActionError}</p>}
       <div className="import-actions">
        <button className="primary-btn" onClick={()=>void commitImport(false)}>Import campaign <span>→</span></button>
        <button className="secondary-btn" onClick={()=>void commitImport(true)}>Import as copy</button>
       </div>
      </section>
     </div>
    )}
    {showHelp&&(
     <div className="modal-backdrop" role="presentation" onClick={()=>setShowHelp(false)}>
      <section className="help-dialog" role="dialog" aria-modal="true" aria-labelledby="help-title" onClick={event=>event.stopPropagation()}>
       <button className="help-close" onClick={()=>setShowHelp(false)} aria-label="Close help">×</button>
       <div className="eyebrow">WAYFARER GUIDE</div>
       <h2 id="help-title">How to play</h2>
       <p>Describe what your character tries in the story box. You can write freely or choose one of the suggested actions.</p>
       <p>Use <b>Roll</b> to resolve a check with the deterministic rules engine. Your campaign saves on this device. Configure an AI provider in Settings for generated narration, or continue in local story mode.</p>
       <button className="primary-btn" onClick={()=>setShowHelp(false)}>Understood</button>
      </section>
     </div>
    )}
   </main>
  </div>
 );
}
