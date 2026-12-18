import { useState, type FormEvent } from 'react';
import { ArrowLeft, Shield, Shuffle, Sparkles, WandSparkles } from 'lucide-react';
import { SkillSchema, type AbilityName, type BackgroundName, type Campaign, type Character, type ClassName, type Skill } from '../domain';
import { refineCharacterConcept, type ProviderConfig } from '../ai/provider';
import {
 applyBackgroundIncreases,
 BACKGROUND_RULES,
 CLASS_PROFILES,
 defaultAbilityIncreases,
 reassignStandardArray,
 startingAbilities,
 startingInventory,
 type AbilityIncreaseMode,
} from '../engine/character-creation';
import { abilityModifier } from '../engine/rules/srd52';
import { pickCharacterConceptSuggestion } from '../features/characters/concepts';

const ALL_SKILLS:Skill[]=SkillSchema.options;
const ABILITY_ORDER:AbilityName[]=['strength','dexterity','constitution','intelligence','wisdom','charisma'];
const ABILITY_LABELS:Record<AbilityName,string>={strength:'STR',dexterity:'DEX',constitution:'CON',intelligence:'INT',wisdom:'WIS',charisma:'CHA'};
const STANDARD_ARRAY=[15,14,13,12,10,8];
const ANCESTRIES=['Dragonborn','Dwarf','Elf','Gnome','Goliath','Halfling','Human','Orc','Tiefling'];

type CharacterCreatorProps={
 existing:boolean;
 providerConfig:ProviderConfig;
 onBack:()=>void;
 onCreate:(name:string,setting:string)=>Promise<Campaign>;
 onComplete:(character:Character,campaign?:Campaign|null)=>Promise<void>;
 onDelete:(id:string)=>Promise<void>;
};

function defaultOverlapChoices(nextClass:ClassName,nextBackground:BackgroundName){
 const count=CLASS_PROFILES[nextClass].skills.filter(skill=>BACKGROUND_RULES[nextBackground].skills.includes(skill)).length;
 const options=ALL_SKILLS.filter(skill=>!CLASS_PROFILES[nextClass].skills.includes(skill)&&!BACKGROUND_RULES[nextBackground].skills.includes(skill));
 return options.slice(0,count);
}

/** SRD 5.2.1 character creator with standard-array swapping, background bonuses, and optional AI concept refinement. */
export function CharacterCreator({existing,providerConfig,onBack,onCreate,onComplete,onDelete}:CharacterCreatorProps){
 const [campaignName,setCampaignName]=useState('The Lantern at Briar Glen');
 const [setting,setSetting]=useState('The Shattered Marches');
 const [name,setName]=useState('');
 const [concept,setConcept]=useState('');
 const [refining,setRefining]=useState(false);
 const [conceptSuggestion,setConceptSuggestion]=useState(()=>pickCharacterConceptSuggestion());
 const [ancestry,setAncestry]=useState('Human');
 const [className,setClassName]=useState<ClassName>('Ranger');
 const [background,setBackground]=useState<BackgroundName>('Soldier');
 const [baseAttributes,setBaseAttributes]=useState(CLASS_PROFILES.Ranger.scores);
 const [increaseMode,setIncreaseMode]=useState<AbilityIncreaseMode>('two_plus_one');
 const [increases,setIncreases]=useState(()=>defaultAbilityIncreases('Ranger','Soldier'));
 const [overlapChoices,setOverlapChoices]=useState<Skill[]>(()=>defaultOverlapChoices('Ranger','Soldier'));
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');

 const overlappingSkills=CLASS_PROFILES[className].skills.filter(skill=>BACKGROUND_RULES[background].skills.includes(skill));
 const replacementSkills=ALL_SKILLS.filter(skill=>!CLASS_PROFILES[className].skills.includes(skill)&&!BACKGROUND_RULES[background].skills.includes(skill));
 const attributes=applyBackgroundIncreases(baseAttributes,background,increaseMode,increases.plusTwo,increases.plusOne);

 const updateClass=(value:ClassName)=>{
  setClassName(value);
  setBaseAttributes(CLASS_PROFILES[value].scores);
  setIncreases(defaultAbilityIncreases(value,background));
  setOverlapChoices(defaultOverlapChoices(value,background));
 };
 const updateBackground=(value:BackgroundName)=>{
  setBackground(value);
  setIncreases(defaultAbilityIncreases(className,value));
  setOverlapChoices(defaultOverlapChoices(className,value));
 };

 const submit=async(e:FormEvent)=>{
  e.preventDefault();
  if(!existing&&!campaignName.trim()){setError('Add a campaign name.');return;}
  if(!name.trim()||concept.trim().length<8){setError('Add a name and a character description of at least 8 characters.');return;}
  if(overlapChoices.length!==overlappingSkills.length||new Set(overlapChoices).size!==overlapChoices.length){
   setError('Choose a different replacement proficiency for each class and background overlap.');
   return;
  }
  setBusy(true);
  setError('');
  let selected:Campaign|null=null;
  try{
   selected=existing?null:await onCreate(campaignName,setting);
   const profile=CLASS_PROFILES[className];
   const skillProficiencies=[...new Set([...profile.skills,...BACKGROUND_RULES[background].skills,...overlapChoices])];
   const maxHp=Math.max(1,profile.hitDie+abilityModifier(attributes.constitution));
   const timestamp=new Date().toISOString();
   const uid=()=>crypto.randomUUID();
   const character:Character={
    id:uid(),
    name:name.trim(),
    concept:concept.trim(),
    ancestry,
    className,
    background,
    level:1,
    attributes,
    hp:maxHp,
    maxHp,
    skillProficiencies,
    savingThrowProficiencies:profile.saves,
    conditions:[],
    abilities:startingAbilities(className,uid,timestamp),
    inventory:startingInventory(className,uid),
    createdAt:timestamp,
   };
   await onComplete(character,selected);
  }catch{
   if(selected&&!existing){try{await onDelete(selected.id);}catch{}}
   setError('Could not save this character. Please try again.');
  }finally{
   setBusy(false);
  }
 };

 return (
  <div className="creator-wrap">
   <button className="back-link" onClick={onBack}><ArrowLeft size={15}/> Back to campaigns</button>
   <div className="creator-layout">
    <section className="creator-intro">
     <div className="eyebrow"><WandSparkles size={14}/> THE FIRST PAGE</div>
     <h1>Who will you<br/><em>become?</em></h1>
     <p>Give your hero a name, a past, and a reason to step into the unknown. The rest of the story will find you.</p>
     <div className="character-art">
      <div className="art-ring"/><div className="figure">♙</div><div className="art-moon"/>
      <span className="art-label">A HERO, UNWRITTEN</span>
     </div>
    </section>
    <form className="character-form" onSubmit={submit}>
     <div className="form-heading"><span>01 — YOUR HERO</span><span className="required">* REQUIRED</span></div>
     {!existing&&(
      <>
       <label>Campaign name<input value={campaignName} onChange={e=>setCampaignName(e.target.value)} required/></label>
       <label>World / setting<input value={setting} onChange={e=>setSetting(e.target.value)}/></label>
      </>
     )}
     <label>Character name<input autoFocus placeholder="What are you called?" value={name} onChange={e=>setName(e.target.value)} required/></label>
     <div className="concept-field">
      <div className="concept-head">
       <span>Your character, in your words</span>
       <div className="concept-tools">
        {providerConfig.endpoint.trim()&&providerConfig.model.trim()&&(
         <button
          type="button"
          className="concept-shuffle"
          disabled={refining||concept.trim().length<8}
          onClick={async()=>{
           setRefining(true);
           setError('');
           try{
            setConcept(await refineCharacterConcept(providerConfig,{name:name.trim()||'Unnamed Hero',ancestry,className,background,setting,concept:concept.trim()}));
           }catch(err){
            setError(err instanceof Error?err.message:'Concept could not be refined.');
           }finally{
            setRefining(false);
           }
          }}
         >
          <Sparkles size={12}/> {refining?'Refining…':'Refine with AI'}
         </button>
        )}
        <button type="button" className="concept-shuffle" onClick={()=>setConceptSuggestion(current=>pickCharacterConceptSuggestion(Math.random,current))}>
         <Shuffle size={12}/> Another idea
        </button>
       </div>
      </div>
      <textarea aria-label="Your character, in your words" rows={3} placeholder={conceptSuggestion} value={concept} onChange={e=>setConcept(e.target.value)} required minLength={8}/>
      <small>Write a sentence or two. Your DM will use this to shape your story.</small>
     </div>
     <div className="form-row">
      <label>
       Ancestry / species
       <select value={ancestry} onChange={e=>setAncestry(e.target.value)}>{ANCESTRIES.map(value=><option key={value}>{value}</option>)}</select>
      </label>
      <label>
       Calling / class
       <select value={className} onChange={e=>updateClass(e.target.value as ClassName)}>{Object.keys(CLASS_PROFILES).map(value=><option key={value}>{value}</option>)}</select>
      </label>
     </div>
     <div className="form-row origin-row">
      <label>
       Background
       <select value={background} onChange={e=>updateBackground(e.target.value as BackgroundName)}>{Object.keys(BACKGROUND_RULES).map(value=><option key={value}>{value}</option>)}</select>
      </label>
      <label>
       Background score increases
       <select value={increaseMode} onChange={e=>setIncreaseMode(e.target.value as AbilityIncreaseMode)}>
        <option value="two_plus_one">+2 to one, +1 to another</option>
        <option value="three_plus_one">+1 to all three</option>
       </select>
      </label>
     </div>
     {increaseMode==='two_plus_one'&&(
      <div className="form-row bonus-row">
       <label>
        Increase by +2
        <select value={increases.plusTwo} onChange={e=>setIncreases(current=>({...current,plusTwo:e.target.value as AbilityName}))}>
         {BACKGROUND_RULES[background].abilities.map(ability=><option key={ability} value={ability} disabled={ability===increases.plusOne}>{ABILITY_LABELS[ability]}</option>)}
        </select>
       </label>
       <label>
        Increase by +1
        <select value={increases.plusOne} onChange={e=>setIncreases(current=>({...current,plusOne:e.target.value as AbilityName}))}>
         {BACKGROUND_RULES[background].abilities.map(ability=><option key={ability} value={ability} disabled={ability===increases.plusTwo}>{ABILITY_LABELS[ability]}</option>)}
        </select>
       </label>
      </div>
     )}
     <div className="origin-note">Class changes the recommended score layout and proficiencies. Under SRD 5.2.1, species do not add ability-score bonuses; your background provides the +3 score increases.</div>
     {overlappingSkills.length>0&&(
      <div className="proficiency-replacements">
       <div className="stats-label">PROFICIENCY OVERLAP <span>CHOOSE REPLACEMENTS</span></div>
       <p>Your class and background share a skill. Choose a different skill for each overlap so you keep the full set.</p>
       {overlappingSkills.map((skill,index)=>(
        <label key={`${skill}-${index}`}>
         Replace duplicate {skill.replace(/([A-Z])/g,' $1')}
         <select value={overlapChoices[index]??''} onChange={event=>setOverlapChoices(current=>{const next=[...current];next[index]=event.target.value as Skill;return next;})}>
          {replacementSkills.map(choice=><option key={choice} value={choice} disabled={overlapChoices.some((selectedChoice,i)=>i!==index&&selectedChoice===choice)}>{choice.replace(/([A-Z])/g,' $1')}</option>)}
         </select>
        </label>
       ))}
      </div>
     )}
     <div className="stats-label">STARTING ATTRIBUTES <span>CLASS ARRAY · {className.toUpperCase()}</span></div>
     <div className="stats-grid">
      {ABILITY_ORDER.map(ability=>(
       <label className="stat" key={ability}>
        <small>{ABILITY_LABELS[ability]}</small>
        <select aria-label={`${ABILITY_LABELS[ability]} base score`} value={baseAttributes[ability]} onChange={e=>setBaseAttributes(current=>reassignStandardArray(current,ability,Number(e.target.value)))}>
         {STANDARD_ARRAY.map(score=><option key={score} value={score}>{score}</option>)}
        </select>
        <b>{attributes[ability]}</b>
        <span>{abilityModifier(attributes[ability])>=0?'+':''}{abilityModifier(attributes[ability])}</span>
       </label>
      ))}
     </div>
     <div className="score-summary">Base scores use each standard-array value once. The bold score includes your background increase.</div>
     <div className="derived-summary">Class saves: {CLASS_PROFILES[className].saves.map(value=>ABILITY_LABELS[value]).join(' / ')} · Level 1 HP: {Math.max(1,CLASS_PROFILES[className].hitDie+abilityModifier(attributes.constitution))}</div>
     {error&&<div className="form-error">{error}</div>}
     <button className="primary-btn form-submit" disabled={busy}>{busy?'Preparing your story…':<>Create character <span>→</span></>}</button>
     <div className="form-foot"><Shield size={13}/> Your character is saved privately on this device.</div>
    </form>
   </div>
  </div>
 );
}
