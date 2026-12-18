import { useState } from 'react';
import { Compass, Feather, Plus, Sparkles } from 'lucide-react';
import type { Campaign } from '../domain';

type LibraryProps={
 campaigns:Campaign[];
 loading:boolean;
 error:string;
 onNew:()=>void;
 onStart:(campaign:Campaign)=>void;
 onImport:(file:File)=>void;
 onExport:(campaign:Campaign)=>void;
 onArchive:(campaign:Campaign)=>void;
 onDelete:(campaign:Campaign)=>void;
};

/** Campaign library screen with hero launch, backup import/export, and archive toggle. */
export function Library({campaigns,loading,error,onNew,onStart,onImport,onExport,onArchive,onDelete}:LibraryProps){
 const [showArchived,setShowArchived]=useState(false);
 const visibleCampaigns=campaigns.filter(campaign=>(campaign.status==='archived')===showArchived);

 return (
  <div className="library-view">
   {error&&<div className="form-error" role="alert">{error}</div>}
   <div className="hero">
    <div className="eyebrow"><Sparkles size={13}/> YOUR NEXT ADVENTURE AWAITS</div>
    <h1>Every legend<br/>starts <em>somewhere.</em></h1>
    <p>Step into a world shaped by your choices.<br/>Your story is yours alone.</p>
    <button className="primary-btn" onClick={onNew}><Plus size={17}/> Begin a new story <span>→</span></button>
    <div className="hero-orb">
     <div className="orb-core"><Compass size={62} strokeWidth={.8}/></div>
     <span className="orbit orbit-one"/><span className="orbit orbit-two"/>
     <span className="orb-star star-one">✦</span><span className="orb-star star-two">✧</span>
    </div>
    <div className="hero-fade"/>
   </div>
   <div className="section-heading">
    <div><span className="eyebrow">THE CHRONICLES</span><h2>Your campaigns <span>{campaigns.length.toString().padStart(2,'0')}</span></h2></div>
    <div className="library-actions">
     <label className="text-link import-link">
      Import backup
      <input type="file" accept=".json,application/json" onChange={event=>{const file=event.target.files?.[0];if(file)onImport(file);event.currentTarget.value='';}}/>
     </label>
     <button className="text-link" onClick={()=>setShowArchived(value=>!value)}>{showArchived?'Show active':'Show archived'}</button>
     <button className="text-link" onClick={onNew}>New <span>→</span></button>
    </div>
   </div>
   {visibleCampaigns.length?(
    <div className="campaign-grid">
     {visibleCampaigns.map((campaign,index)=>(
      <article className="campaign-card" key={campaign.id}>
       <button className="campaign-open" onClick={()=>onStart(campaign)}>
        <div className={`card-art art-${index%3}`}>
         <span className="art-sigil">{index===0?'✧':index===1?'◈':'⌘'}</span>
         <span className="art-caption">{campaign.setting||'UNTITLED WORLD'}</span>
        </div>
        <div className="card-info">
         <div>
          <strong>{campaign.name}</strong>
          <small>{campaign.character?`${campaign.character.name} · Level ${campaign.character.level}`:campaign.status==='archived'?'Archived campaign':'Awaiting a hero'}</small>
         </div>
         <span className="card-arrow">↗</span>
        </div>
       </button>
       <div className="campaign-card-actions">
        <button onClick={()=>onExport(campaign)}>Export</button>
        <button onClick={()=>onArchive(campaign)}>{campaign.status==='archived'?'Restore':'Archive'}</button>
        <button onClick={()=>onDelete(campaign)}>Delete</button>
       </div>
      </article>
     ))}
    </div>
   ):(
    <button className="empty-card" onClick={onNew}>
     {loading?<span>Loading saved campaigns…</span>:(
      <>
       <span className="empty-icon"><Feather size={20}/></span>
       <span>
        <b>{showArchived?'No archived campaigns.':'Your chronicle is unwritten.'}</b>
        <small>{showArchived?'Archive a campaign to keep it out of the active library.':'Begin a story and make this world yours.'}</small>
       </span>
       <span className="empty-plus"><Plus size={18}/></span>
      </>
     )}
    </button>
   )}
   <div className="quote"><span>✦</span><i>“The world is wider than the maps we draw.”</i><small>— AN OLD TRAVELER</small></div>
  </div>
 );
}
