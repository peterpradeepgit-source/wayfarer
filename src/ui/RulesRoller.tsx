import { useState, type FormEvent } from 'react';
import { Dices } from 'lucide-react';
import type { AbilityName, Character, RollHistoryEntry, Skill } from '../domain';
import { SRD_52_SKILL_ABILITIES, type CheckRequest } from '../engine/rules/srd52';

const ABILITIES:AbilityName[]=['strength','dexterity','constitution','intelligence','wisdom','charisma'];
const label=(value:string)=>value.replace(/([A-Z])/g,' $1').replace(/^./,first=>first.toUpperCase());

type RulesRollerProps={
 character:Character;
 rolls:RollHistoryEntry[];
 onRoll:(request:CheckRequest)=>Promise<RollHistoryEntry>;
};

/** Interactive SRD 5.2.1 check/save dice roller panel with roll history. */
export function RulesRoller({character,rolls,onRoll}:RulesRollerProps){
 const [kind,setKind]=useState<'ability_check'|'saving_throw'>('ability_check');
 const [ability,setAbility]=useState<AbilityName>('wisdom');
 const [skill,setSkill]=useState<Skill|''>('');
 const [dc,setDc]=useState(12);
 const [advantage,setAdvantage]=useState<'normal'|'advantage'|'disadvantage'>('normal');
 const [latest,setLatest]=useState<RollHistoryEntry|null>(null);
 const [error,setError]=useState('');
 const [busy,setBusy]=useState(false);

 const submit=async(e:FormEvent)=>{
  e.preventDefault();
  setBusy(true);
  setError('');
  try{
   const selectedSkill=kind==='ability_check'&&skill?skill:undefined;
   const request:CheckRequest={
    kind:selectedSkill?'skill_check':kind,
    ability:selectedSkill?SRD_52_SKILL_ABILITIES[selectedSkill]:ability,
    ...(selectedSkill?{skill:selectedSkill}:{}),
    dc,
    advantage,
   };
   setLatest(await onRoll(request));
  }catch(reason){
   setError(reason instanceof Error?reason.message:'Unable to resolve this check.');
  }finally{
   setBusy(false);
  }
 };

 return (
  <section className="rules-roller">
   <div className="roller-heading">
    <div><span className="eyebrow"><Dices size={13}/> DETERMINISTIC RULES · SRD 5.2.1</span><h3>Resolve a check</h3></div>
    <span className="ruleset-badge">RULES ENGINE</span>
   </div>
   <form className="roller-form" onSubmit={submit}>
    <label>
     Check type
     <select value={kind} onChange={e=>{setKind(e.target.value as typeof kind);setSkill('');}}>
      <option value="ability_check">Ability check</option>
      <option value="saving_throw">Saving throw</option>
     </select>
    </label>
    <label>
     {kind==='saving_throw'?'Saving ability':'Ability'}
     <select value={ability} onChange={e=>setAbility(e.target.value as AbilityName)}>
      {ABILITIES.map(value=><option value={value} key={value}>{label(value)} ({character.attributes[value]>=10?'+':''}{Math.floor((character.attributes[value]-10)/2)})</option>)}
     </select>
    </label>
    {kind==='ability_check'&&(
     <label>
      Skill (optional)
      <select value={skill} onChange={e=>setSkill(e.target.value as Skill|'')}>
       <option value="">No skill</option>
       {Object.keys(SRD_52_SKILL_ABILITIES).map(value=><option value={value} key={value}>{label(value)}{character.skillProficiencies.includes(value as Skill)?' · proficient':''}</option>)}
      </select>
     </label>
    )}
    <label>Difficulty class<input type="number" min="0" max="100" value={dc} onChange={e=>setDc(Number(e.target.value))} required/></label>
    <label>
     Roll state
     <select value={advantage} onChange={e=>setAdvantage(e.target.value as typeof advantage)}>
      <option value="normal">Normal</option>
      <option value="advantage">Advantage</option>
      <option value="disadvantage">Disadvantage</option>
     </select>
    </label>
    <button className="primary-btn" disabled={busy}>{busy?'Rolling…':'Roll d20'} <span>→</span></button>
   </form>
   <div className="dc-guidance">Typical SRD DCs: 5 very easy · 10 easy · 15 medium · 20 hard · 25 very hard · 30 nearly impossible</div>
   {error&&<div className="form-error">{error}</div>}
   {latest&&(
    <div className={`roll-result ${latest.outcome}`}>
     <div className="roll-die">{latest.keptResult??latest.diceResults[0]}</div>
     <div>
      <strong>{latest.outcome==='success'?'Success':'Failure'} · {latest.total} vs DC {latest.dc}</strong>
      <small>{latest.expression}: {latest.diceResults.join(', ')}{latest.keptResult?` · kept ${latest.keptResult}`:''} · {latest.modifiers.filter(m=>m.applied).map(m=>`${m.source} ${m.value>=0?'+':''}${m.value}`).join(' · ')||'no modifiers'}</small>
     </div>
    </div>
   )}
   {rolls.length>0&&(
    <div className="roll-history">
     <div className="stats-label">ROLL HISTORY <span>{rolls.length} ROLLS</span></div>
     {rolls.slice(-5).reverse().map(roll=>(
      <div className="roll-history-row" key={roll.id}>
       <span>{roll.kind==='saving_throw'?'SAVE':roll.kind==='skill_check'?label(roll.skill??'skill').toUpperCase():'CHECK'} · {label(roll.ability)}</span>
       <b>{roll.total} <i>vs {roll.dc}</i></b>
       <em className={roll.outcome}>{roll.outcome==='success'?'Success':'Failure'}</em>
      </div>
     ))}
    </div>
   )}
  </section>
 );
}
