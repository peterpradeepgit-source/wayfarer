import { Fragment, useEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowLeft, ArrowUp, ChevronDown, Compass, Dices, Flame, MoreHorizontal, Shield, Sparkles, Swords } from 'lucide-react';
import type { AbilityStatus, Campaign, Quest, RollHistoryEntry } from '../domain';
import { PendingTurnError } from '../application/turn-coordinator';
import { availableEvolutions } from '../engine/abilities/abilities';
import { interpretAction, type ActionInterpretation } from '../engine/actions/interpreter';
import { characterArmorClass } from '../engine/combat/combat';
import type { CheckRequest } from '../engine/rules/srd52';
import { RulesRoller } from './RulesRoller';

type StoryProps={
 campaign:Campaign;
 onBack:()=>void;
 onTurn:(text:string)=>Promise<void>;
 onRetry:(turnId:string)=>Promise<void>;
 onRoll:(request:CheckRequest)=>Promise<RollHistoryEntry>;
 onAbilityStatus:(abilityId:string,status:AbilityStatus)=>Promise<void>;
 onEvolveAbility:(abilityId:string,branchId:string)=>Promise<void>;
 onStartEncounter:()=>Promise<void>;
 onAttack:(targetId:string)=>Promise<void>;
 onDefend:()=>Promise<void>;
 onFlee:()=>Promise<void>;
 onCloseEncounter:()=>Promise<void>;
 onAdvanceTime:(hours:number,rest:boolean)=>Promise<void>;
 onToggleItem:(itemId:string)=>Promise<void>;
 onUpdateQuest:(questId:string,status:Quest['status'])=>Promise<void>;
 onExport:(campaign:Campaign)=>void;
};

const formatLabel=(value:string)=>value.replace(/([A-Z])/g,' $1').replace(/^./,first=>first.toUpperCase());
const formatTier=(tier:string)=>tier.replace(/_/g,' ');
function storyAction(action:string){
 const clean=action.trim().replace(/[.!?]+$/,'');
 if(/^(i|we|you|my character)\b/i.test(clean))return clean;
 return `You ${clean.charAt(0).toLowerCase()}${clean.slice(1)}`;
}

/** Active campaign narrative view with sticky hero sheet, compact scroll header, combat, abilities, and world state. */
export function Story({
 campaign,
 onBack,
 onTurn,
 onRetry,
 onRoll,
 onAbilityStatus,
 onEvolveAbility,
 onStartEncounter,
 onAttack,
 onDefend,
 onFlee,
 onCloseEncounter,
 onAdvanceTime,
 onToggleItem,
 onUpdateQuest,
 onExport,
}:StoryProps){
 const [text,setText]=useState('');
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const [retryTurnId,setRetryTurnId]=useState<string|null>(null);
 const [confirmRisk,setConfirmRisk]=useState<{action:string;interpretation:ActionInterpretation}|null>(null);
 const [showRoller,setShowRoller]=useState(false);
 const [panel,setPanel]=useState<'action'|'abilities'|'world'|'inventory'|null>(null);
 const [scrolled,setScrolled]=useState(false);
 const bottomRef=useRef<HTMLDivElement|null>(null);

 const bottom=campaign.turns.length;
 const playerTurns=campaign.turns.filter(turn=>turn.role==='player').length;
 const chapter=Math.floor(playerTurns/20)+1;
 const hours=campaign.inGameHours??0;
 const day=Math.floor(hours/24)+1;
 const hourOfDay=hours%24;
 const worldEntities=campaign.worldEntities??[];
 const worldEvents=campaign.worldEvents??[];
 const reputation=worldEntities.length?Math.round(worldEntities.reduce((sum,entity)=>sum+entity.disposition,0)/worldEntities.length):0;
 const reputationLabel=reputation>=35?'Renowned':reputation>=15?'Trusted':reputation<=-25?'Feared':'Neutral';
 const inventory=campaign.character?.inventory??[];
 const quests=campaign.quests??[];
 const rollMap=new Map(campaign.rollHistory.map(roll=>[roll.id,roll]));
 const activeAbilities=(campaign.character?.abilities??[]).filter(ability=>ability.status!=='rejected');
 const suggestions=[...campaign.turns].reverse().find(turn=>turn.role==='dm')?.suggestions??['Look around','Talk to the stranger','Approach the inn'];

 useEffect(()=>{bottomRef.current?.scrollIntoView?.({behavior:'smooth',block:'end'});},[bottom]);
 useEffect(()=>{
  const onScroll=()=>setScrolled((window.scrollY??0)>95);
  onScroll();
  window.addEventListener('scroll',onScroll,{passive:true});
  return()=>window.removeEventListener('scroll',onScroll);
 },[]);
 useEffect(()=>{
  const pending=[...campaign.turns].reverse().find(turn=>turn.role==='player'&&turn.turnStatus==='pending');
  setRetryTurnId(pending?.id??null);
 },[campaign.id,campaign.turns]);

 const executeTurn=async(action:string)=>{
  setBusy(true);
  setText('');
  setError('');
  setConfirmRisk(null);
  try{
   await onTurn(action);
  }catch(err){
   if(err instanceof PendingTurnError)setRetryTurnId(err.turnId);
   else setText(action);
   setError(err instanceof Error?err.message:'The response could not be generated. Your action is still here to retry.');
  }finally{
   setBusy(false);
  }
 };

 const submit=async(e:FormEvent)=>{
  e.preventDefault();
  const trimmed=text.trim();
  if(!trimmed)return;
  const interpreted=interpretAction(trimmed);
  if(interpreted.risk==='high'&&confirmRisk?.action!==trimmed){
   setConfirmRisk({action:trimmed,interpretation:interpreted});
   return;
  }
  await executeTurn(text);
 };

 const retry=async(turnId:string)=>{
  setBusy(true);
  setError('');
  try{
   await onRetry(turnId);
   setRetryTurnId(null);
  }catch(reason){
   setRetryTurnId(turnId);
   setError(reason instanceof Error?reason.message:'The Dungeon Master response could not be retried.');
  }finally{
   setBusy(false);
  }
 };

 return (
  <div className="story-view">
   <div className={`story-top ${scrolled?'scrolled':''}`}>
    <button className="back-link" onClick={onBack}><ArrowLeft size={15}/> Campaigns</button>
    {scrolled?(
     <div className="story-top-compact">
      <strong>{campaign.name}</strong>
      <span>CH {chapter} · DAY {day} · {String(hourOfDay).padStart(2,'0')}:00</span>
     </div>
    ):(
     <span className="chapter-tag">CHAPTER {chapter} <i/> {campaign.setting.toUpperCase()}</span>
    )}
    <button className="icon-btn" aria-label="Export this campaign" title="Export this campaign" onClick={()=>onExport(campaign)}>
     <MoreHorizontal size={18}/>
    </button>
   </div>
   <div className="story-banner">
    <span className="banner-kicker">{campaign.setting.toUpperCase()} · DAY {day} · {String(hourOfDay).padStart(2,'0')}:00</span>
    <h1>{campaign.name}</h1>
    <div className="banner-line"/>
   </div>
   <div className="story-content">
    <aside className="character-panel">
     <div className="portrait">{campaign.character?.name.slice(0,1).toUpperCase()}<span/></div>
     <div className="character-name">{campaign.character?.name}</div>
     <div className="character-class">{campaign.character?.ancestry} {campaign.character?.className} <span>·</span> LVL {campaign.character?.level} {campaign.character?`· AC ${characterArmorClass(campaign.character)}`:''}</div>
     <div className="hp-row"><span className="heart-icon">♥</span> <span>HEALTH</span><b>{campaign.character?.hp}/{campaign.character?.maxHp} HP</b></div>
     <div className="hp-track"><i style={{width:`${Math.max(0,Math.min(100,((campaign.character?.hp??0)/(campaign.character?.maxHp??1))*100))}%`}}/></div>
     {campaign.character?.conditions.length?(
      <div className="condition-list">
       {campaign.character.conditions.map(condition=>(
        <span key={condition.id} title={`${condition.description}${condition.id==='arcane-strain'?' (Disadvantage on Arcana checks — recover by resting in World or taking a non-magical turn)':''}`}>
         {condition.name}
        </span>
       ))}
      </div>
     ):null}
     <div className="character-rule"/>
     <div className="mini-stats">
      {Object.entries(campaign.character?.attributes??{}).map(([ability,value])=>(
       <div key={ability}><small>{ability.slice(0,3).toUpperCase()}</small><b>{value}</b></div>
      ))}
     </div>
     <div className="character-rule"/>
     <button className="inventory" onClick={()=>setPanel(panel==='inventory'?null:'inventory')}>
      <span><Shield size={14}/> INVENTORY ({inventory.length})</span><ChevronDown size={14}/>
     </button>
     {panel==='inventory'&&(
      <div className="story-panel-note inventory-drawer">
       {inventory.length?(
        <ul className="inventory-list">
         {inventory.map(item=>(
          <li key={item.id}>
           <button type="button" onClick={()=>void onToggleItem(item.id)}>
            {item.name}{item.quantity>1?` ×${item.quantity}`:''} <em>{item.equipped?'Equipped':'Stowed'}</em>
           </button>
          </li>
         ))}
        </ul>
       ):<p>No items recorded yet.</p>}
       <small className="score-summary">Equip or stow carried gear. Earn new items through crafting, foraging, or combat.</small>
      </div>
     )}
    </aside>
    <section className="narrative">
     <div className="location">
      <span><Compass size={14}/> {campaign.setting.toUpperCase()} — CURRENT SCENE</span>
      <i>SCENE {String(chapter).padStart(2,'0')}</i>
     </div>
     {campaign.scene.trim()&&<p className="opening">{campaign.scene}</p>}
     {campaign.turns.map(turn=>{
      if(turn.role==='dm')return <p className="story-paragraph" key={turn.id}>{turn.text}</p>;
      const turnRolls=(turn.rollIds??[]).map(id=>rollMap.get(id)).filter((roll):roll is RollHistoryEntry=>Boolean(roll));
      return (
       <Fragment key={turn.id}>
        <p className="story-paragraph story-choice"><em>{storyAction(turn.text)}</em></p>
        {(turnRolls.length>0||(turn.consequences?.length??0)>0)&&(
         <div className="turn-mechanics">
          {turnRolls.map(roll=>{
           const die=roll.keptResult??roll.diceResults[0];
           const mod=roll.total-die;
           const modStr=mod===0?'':mod>0?`+${mod}`:`${mod}`;
           const diceNote=roll.diceResults.length>1?`${roll.diceResults.join(',')}→${die}`:`d20:${die}`;
           const advNote=roll.advantage!=='normal'?` ${roll.advantage}`:'';
           return (
            <span className={`turn-roll-pill ${roll.outcome}`} key={roll.id}>
             {roll.skill?formatLabel(roll.skill):formatLabel(roll.ability)} ({roll.ability.slice(0,3).toUpperCase()}) · {roll.total} vs DC {roll.dc} [{diceNote}{modStr}{advNote}] · {formatTier(roll.tier??roll.outcome)}
            </span>
           );
          })}
          {turn.consequences?.map((note,index)=><span className="turn-consequence-pill" key={`${turn.id}-c-${index}`}>{note}</span>)}
         </div>
        )}
        {turn.turnStatus==='pending'&&(
         <div className="pending-response">
          <span>{busy&&retryTurnId===turn.id?'The Dungeon Master is thinking…':'Response pending'}</span>
          {(!busy||retryTurnId!==turn.id)&&<button onClick={()=>void retry(turn.id)}>Retry response</button>}
         </div>
        )}
       </Fragment>
      );
     })}
     {busy&&<div className="thinking"><Sparkles size={14}/> The Dungeon Master is thinking…</div>}
     <div className="suggestions">
      <span>OR TRY</span>
      {suggestions.map(suggestion=><button key={suggestion} onClick={()=>setText(suggestion)}>{suggestion}<ArrowUp size={12}/></button>)}
     </div>
    </section>
   </div>
   {campaign.encounter&&(
    <section className="encounter-panel" aria-label="Structured combat encounter">
     <div className="roller-heading">
      <div><span className="eyebrow"><Swords size={13}/> STRUCTURED COMBAT · ROUND {campaign.encounter.round}</span><h3>{campaign.encounter.title}</h3></div>
      <span className={`ability-badge status-${campaign.encounter.status==='victory'?'learned':campaign.encounter.status==='active'?'experimental':'rejected'}`}>{campaign.encounter.status}</span>
     </div>
     <div className="combatants-grid">
      {campaign.encounter.combatants.map(combatant=>(
       <div className={`combatant-card ${combatant.kind} ${combatant.hp===0?'down':''}`} key={combatant.id}>
        <div><strong>{combatant.name}</strong><small>AC {combatant.ac} · Init {combatant.initiative}{combatant.defending?' · Defending':''}</small></div>
        <b>{combatant.hp}/{combatant.maxHp} HP</b>
       </div>
      ))}
     </div>
     {campaign.encounter.status==='active'?(
      <div className="panel-actions">
       {campaign.encounter.combatants.filter(c=>c.kind==='enemy'&&c.hp>0).map(enemy=><button type="button" key={enemy.id} onClick={()=>void onAttack(enemy.id)}>Attack {enemy.name}</button>)}
       <button type="button" onClick={()=>void onDefend()}>Defend (+2 AC)</button>
       <button type="button" onClick={()=>void onFlee()}>Flee (DC 12)</button>
      </div>
     ):(
      <div className="panel-actions"><button type="button" onClick={()=>void onCloseEncounter()}>Close encounter</button></div>
     )}
     {campaign.encounter.log.length>0&&<div className="encounter-log">{campaign.encounter.log.slice(-4).map((line,index)=><div key={index}>{line}</div>)}</div>}
    </section>
   )}
   {panel==='action'&&(
    <div className="story-panel-note action-note">
     <b>Describe single or sequential compound actions.</b> Separate steps with “then” (for example, sneaking first and inspecting next). Uncertain or risky steps automatically trigger deterministic checks.
     <div className="panel-actions">
      <button type="button" onClick={()=>{setText('I sneak past the keeper and then inspect the lock');setPanel(null);}}>Try compound action</button>
      <button type="button" onClick={()=>{void onStartEncounter();setPanel(null);}}>Start skirmish</button>
      <button type="button" onClick={()=>{setShowRoller(true);setPanel(null);}}>Open rules roller</button>
     </div>
    </div>
   )}
   {panel==='abilities'&&(
    <div className="story-panel-note action-note">
     <b>Abilities &amp; Mastery</b>
     {activeAbilities.length?(
      <div className="abilities-list">
       {activeAbilities.map(ability=>{
        const branches=availableEvolutions(ability,campaign.character?.abilities??[]);
        return (
         <div className="ability-card" key={ability.id}>
          <div className="ability-head">
           <strong>{ability.name}</strong>
           <span className={`ability-badge status-${ability.status}`}>{ability.status}</span>
           <span className="ability-badge">{formatLabel(ability.stage)} · {ability.masteryXp} XP</span>
           {ability.homebrew?<span className="ability-badge homebrew">HOMEBREW</span>:<span className="ability-badge">SRD 5.2.1</span>}
          </div>
          <p>{ability.description}</p>
          <small>Limits: {ability.limitations} · Cost: {ability.resourceCost}</small>
          <div className="panel-actions">
           <button type="button" onClick={()=>{setText(ability.type==='spell'?`Cast ${ability.name}`:`Use ${ability.name}`);setPanel(null);}}>Use in action</button>
           {ability.status==='proposed'&&(
            <>
             <button type="button" onClick={()=>void onAbilityStatus(ability.id,'experimental')}>Adopt experimental</button>
             <button type="button" onClick={()=>void onAbilityStatus(ability.id,'rejected')}>Dismiss</button>
            </>
           )}
           {branches.map(branch=>(
            <button type="button" key={branch.branchId} onClick={()=>void onEvolveAbility(ability.id,branch.branchId)}>
             Evolve: {branch.name} ({branch.focus})
            </button>
           ))}
          </div>
         </div>
        );
       })}
      </div>
     ):<p>No learned abilities yet. Attempting unlearned spells, techniques, or special actions can discover experimental abilities that improve through meaningful practice.</p>}
    </div>
   )}
   {panel==='world'&&(
    <div className="story-panel-note action-note">
     <div className="roller-heading">
      <b>World, Quests &amp; Journal · Hour {hours} · Reputation {reputation>=0?'+':''}{reputation} ({reputationLabel})</b>
      <div className="panel-actions">
       <button type="button" onClick={()=>void onAdvanceTime(4,false)}>Advance 4h</button>
       <button type="button" onClick={()=>void onAdvanceTime(4,true)}>Rest (+4h, +1 HP)</button>
      </div>
     </div>
     {quests.length>0&&(
      <div className="abilities-list">
       {quests.map(quest=>(
        <div className="ability-card" key={quest.id}>
         <div className="ability-head">
          <strong>{quest.title}</strong>
          <span className={`ability-badge status-${quest.status==='completed'?'learned':quest.status==='active'?'experimental':'rejected'}`}>{quest.status}</span>
         </div>
         <p>{quest.summary}</p>
         <div className="panel-actions">
          {quest.status==='active'?(
           <button type="button" onClick={()=>void onUpdateQuest(quest.id,'completed')}>Mark completed</button>
          ):(
           <button type="button" onClick={()=>void onUpdateQuest(quest.id,'active')}>Reopen</button>
          )}
         </div>
        </div>
       ))}
      </div>
     )}
     {worldEntities.length?(
      <div className="abilities-list">
       {worldEntities.map(entity=>(
        <div className="ability-card" key={entity.id}>
         <div className="ability-head">
          <strong>{entity.name}</strong>
          <span className="ability-badge">{entity.type}</span>
          <span className={`ability-badge status-${entity.status==='alert'?'rejected':entity.status==='allied'?'learned':'experimental'}`}>{entity.status}</span>
         </div>
         <p>{entity.description}</p>
         <small>Awareness {entity.awareness} · Fame/Trust {entity.disposition>=0?'+':''}{entity.disposition} · Threat {entity.threat} · Influence {entity.influence}{entity.activeAgenda?` · Agenda ${entity.agendaProgress}%`:''}</small>
        </div>
       ))}
      </div>
     ):<p>No world factions or NPCs tracked for this campaign yet.</p>}
     {worldEvents.length>0&&(
      <div className="encounter-log">
       <b>Causal Events</b>
       {worldEvents.slice(-5).reverse().map(event=><div key={event.id}>[{event.tier.toUpperCase()} · H{event.inGameTime}] {event.cause}{event.effects.length?` — ${event.effects.join('; ')}`:''}</div>)}
      </div>
     )}
    </div>
   )}
   {showRoller&&campaign.character&&<RulesRoller character={campaign.character} rolls={campaign.rollHistory} onRoll={onRoll}/>}
   <div className="composer-wrap">
    {error&&<div className="form-error provider-error" role="alert">{error}</div>}
    {confirmRisk&&(
     <div className="risk-confirm" role="alert">
      <div>
       <strong>High-risk {confirmRisk.interpretation.category} attempt</strong>
       <span>{confirmRisk.interpretation.potentialBacklash??'Failure may carry physical or magical backlash.'}{confirmRisk.interpretation.proposedCheck?` · ${confirmRisk.interpretation.proposedCheck.dcLabel}`:''}</span>
      </div>
      <div className="panel-actions">
       <button type="button" className="confirm-btn" disabled={busy} onClick={()=>void executeTurn(confirmRisk.action)}>Confirm &amp; attempt</button>
       <button type="button" onClick={()=>setConfirmRisk(null)}>Edit</button>
      </div>
     </div>
    )}
    <form className="composer" onSubmit={submit}>
     <textarea
      value={text}
      onChange={event=>{setText(event.target.value);setConfirmRisk(null);}}
      placeholder="What do you do? Describe any action…"
      rows={1}
      onKeyDown={event=>{if(event.key==='Enter'&&!event.shiftKey){event.preventDefault();event.currentTarget.form?.requestSubmit();}}}
     />
     <div className="composer-tools">
      <button type="button" className="tool-btn" onClick={()=>setShowRoller(value=>!value)}><Dices size={14}/> Roll</button>
      <button type="button" className="tool-btn" onClick={()=>setPanel(panel==='action'?null:'action')}><Swords size={14}/> Action</button>
      <button type="button" className="tool-btn" onClick={()=>setPanel(panel==='abilities'?null:'abilities')}><Flame size={14}/> Abilities{activeAbilities.length?` (${activeAbilities.length})`:''}</button>
      <button type="button" className="tool-btn" onClick={()=>setPanel(panel==='world'?null:'world')}><Compass size={14}/> World{worldEvents.length?` (${worldEvents.length})`:''}</button>
      <span className="composer-hint">ENTER TO SEND <i>·</i> SHIFT + ENTER FOR NEW LINE</span>
      <button className="send-btn" disabled={busy||!text.trim()} aria-label="Send action"><ArrowUp size={17}/></button>
     </div>
    </form>
    <div className="composer-note"><span/> DICE AND CAMPAIGN STATE STAY LOCAL <i>·</i> STORY SAVED ON THIS DEVICE</div>
   </div>
   <div ref={bottomRef} className="story-bottom-anchor" data-bottom={bottom}/>
  </div>
 );
}
