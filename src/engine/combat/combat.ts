import type { Character, Combatant, Encounter } from '../../domain';
import { EncounterSchema } from '../../domain';
import { rollDice, type RandomInt } from '../rules/dice';
import { abilityModifier, adjustHitPoints, proficiencyBonus } from '../rules/srd52';

export type EnemyTemplate = {
 id:string;
 name:string;
 hp:number;
 ac:number;
 dexMod:number;
 attackBonus:number;
 damageDice:string;
};

export function characterArmorClass(character:Character):number {
 if(character.armorClass!==undefined)return character.armorClass;
 const dex=abilityModifier(character.attributes.dexterity);
 const armor=character.className==='Fighter'||character.className==='Cleric'?4:character.className==='Ranger'||character.className==='Rogue'||character.className==='Bard'?2:0;
 return Math.max(10,10+armor+dex);
}

export function characterAttackProfile(character:Character):{attackBonus:number;damageDice:string} {
 const strMod=abilityModifier(character.attributes.strength);
 const dexMod=abilityModifier(character.attributes.dexterity);
 const intMod=abilityModifier(character.attributes.intelligence);
 const wisMod=abilityModifier(character.attributes.wisdom);
 const chaMod=abilityModifier(character.attributes.charisma);
 const prof=proficiencyBonus(character.level);
 const bestMod=character.className==='Wizard'?intMod:character.className==='Cleric'?Math.max(strMod,wisMod):character.className==='Bard'?Math.max(dexMod,chaMod):character.className==='Rogue'||character.className==='Ranger'?Math.max(strMod,dexMod):strMod;
 const die=character.className==='Wizard'?'d6':character.className==='Rogue'||character.className==='Bard'?'d6':'d8';
 const sign=bestMod>=0?`+${bestMod}`:`${bestMod}`;
 return {attackBonus:bestMod+prof,damageDice:`1${die}${bestMod!==0?sign:''}`};
}

function doubleDamageDice(expression:string):string {
 const match=/^\s*(\d*)d(\d+)\s*([+-]\s*\d+)?\s*$/i.exec(expression);
 if(!match)return expression;
 const count=match[1]?Number(match[1]):1;
 return `${count*2}d${match[2]}${match[3]?match[3].replace(/\s/g,''):''}`;
}

export function resolveStrike(attacker:Combatant,target:Combatant,randomInt?:RandomInt){
 const d20=rollDice('d20',randomInt).diceResults[0];
 const critical=d20===20;
 const naturalOne=d20===1;
 const effectiveAc=target.ac+(target.defending?2:0);
 const totalAttack=d20+attacker.attackBonus;
 const hit=critical||(!naturalOne&&totalAttack>=effectiveAc);
 const damage=hit?Math.max(1,rollDice(critical?doubleDamageDice(attacker.damageDice):attacker.damageDice,randomInt).total):0;
 const summary=critical
  ?`${attacker.name} scores a critical hit on ${target.name} (nat 20) for ${damage} damage!`
  :hit
   ?`${attacker.name} hits ${target.name} (${totalAttack} vs AC ${effectiveAc}) for ${damage} damage.`
   :`${attacker.name} misses ${target.name} (${naturalOne?'nat 1':`${totalAttack} vs AC ${effectiveAc}`}).`;
 return {hit,critical,naturalOne,attackRoll:d20,totalAttack,targetAc:effectiveAc,damage,summary};
}

function runEnemyTurns(combatants:Combatant[],log:string[],now:string,encounter:Encounter,randomInt?:RandomInt):{encounter:Encounter;characterHp:number} {
 const updated=combatants.map(c=>({...c}));
 const playerIndex=updated.findIndex(c=>c.kind==='player');
 if(playerIndex<0)throw new Error('Encounter has no player combatant.');
 for(let i=0;i<updated.length;i++){
  const actor=updated[i];
  if(actor.kind!=='enemy'||actor.hp<=0)continue;
  actor.defending=false;
  const target=updated[playerIndex];
  if(target.hp<=0)break;
  const strike=resolveStrike(actor,target,randomInt);
  target.hp=adjustHitPoints(target.hp,target.maxHp,-strike.damage);
  log.push(strike.summary);
  if(target.hp===0){
   log.push(`${target.name} collapses!`);
   return {
    encounter:EncounterSchema.parse({...encounter,status:'defeated',combatants:updated,log:log.slice(-200),updatedAt:now}),
    characterHp:0,
   };
  }
 }
 return {
  encounter:EncounterSchema.parse({...encounter,status:'active',round:encounter.round+1,turnIndex:Math.max(0,playerIndex),combatants:updated,log:log.slice(-200),updatedAt:now}),
  characterHp:updated[playerIndex].hp,
 };
}

export function startEncounter(input:{id:string;title:string;character:Character;enemies:EnemyTemplate[];mode?:'structured'|'narrative';now:string},randomInt?:RandomInt):Encounter {
 const {attackBonus,damageDice}=characterAttackProfile(input.character);
 const playerCombatant:Combatant={
  id:input.character.id,
  name:input.character.name,
  kind:'player',
  hp:input.character.hp,
  maxHp:input.character.maxHp,
  ac:characterArmorClass(input.character),
  initiative:rollDice('d20',randomInt).diceResults[0]+abilityModifier(input.character.attributes.dexterity),
  attackBonus,
  damageDice,
  defending:false,
 };
 const enemyCombatants:Combatant[]=input.enemies.map(enemy=>({
  id:enemy.id,
  name:enemy.name,
  kind:'enemy',
  hp:enemy.hp,
  maxHp:enemy.hp,
  ac:enemy.ac,
  initiative:rollDice('d20',randomInt).diceResults[0]+enemy.dexMod,
  attackBonus:enemy.attackBonus,
  damageDice:enemy.damageDice,
  defending:false,
 }));
 const combatants=[playerCombatant,...enemyCombatants].sort((a,b)=>b.initiative-a.initiative||(a.kind==='player'?-1:1));
 const playerIndex=combatants.findIndex(c=>c.kind==='player');
 const log=[`Encounter started: ${input.title}. Initiative: ${combatants.map(c=>`${c.name} (${c.initiative})`).join(', ')}.`];
 // If enemies acted before player on round 1, resolve those opening enemy strikes immediately.
 const updated=combatants.map(c=>({...c}));
 for(let i=0;i<playerIndex;i++){
  const actor=updated[i];
  const strike=resolveStrike(actor,updated[playerIndex],randomInt);
  updated[playerIndex].hp=adjustHitPoints(updated[playerIndex].hp,updated[playerIndex].maxHp,-strike.damage);
  log.push(strike.summary);
  if(updated[playerIndex].hp===0){
   return EncounterSchema.parse({id:input.id,title:input.title,mode:input.mode??'structured',status:'defeated',round:1,turnIndex:playerIndex,combatants:updated,log,createdAt:input.now,updatedAt:input.now});
  }
 }
 return EncounterSchema.parse({id:input.id,title:input.title,mode:input.mode??'structured',status:'active',round:1,turnIndex:playerIndex,combatants:updated,log,createdAt:input.now,updatedAt:input.now});
}

export function performPlayerAttack(encounter:Encounter,character:Character,targetId:string,now:string,randomInt?:RandomInt):{encounter:Encounter;characterHp:number} {
 if(encounter.status!=='active')throw new Error('This encounter is already over.');
 const combatants=encounter.combatants.map(c=>c.kind==='player'?{...c,hp:character.hp,defending:false}:{...c});
 const player=combatants.find(c=>c.kind==='player')!;
 const target=combatants.find(c=>c.id===targetId&&c.kind==='enemy'&&c.hp>0)??combatants.find(c=>c.kind==='enemy'&&c.hp>0);
 if(!target)throw new Error('No active enemy remains.');
 const log=[...encounter.log];
 const strike=resolveStrike(player,target,randomInt);
 target.hp=adjustHitPoints(target.hp,target.maxHp,-strike.damage);
 log.push(strike.summary);
 if(target.hp===0)log.push(`${target.name} is defeated!`);
 const anyEnemyLeft=combatants.some(c=>c.kind==='enemy'&&c.hp>0);
 if(!anyEnemyLeft){
  log.push(`Victory: ${encounter.title} cleared.`);
  return {
   encounter:EncounterSchema.parse({...encounter,status:'victory',combatants,log:log.slice(-200),updatedAt:now}),
   characterHp:player.hp,
  };
 }
 return runEnemyTurns(combatants,log,now,encounter,randomInt);
}

export function performPlayerDefend(encounter:Encounter,character:Character,now:string,randomInt?:RandomInt):{encounter:Encounter;characterHp:number} {
 if(encounter.status!=='active')throw new Error('This encounter is already over.');
 const combatants=encounter.combatants.map(c=>c.kind==='player'?{...c,hp:character.hp,defending:true}:{...c});
 const log=[...encounter.log,`${character.name} takes a defensive stance (+2 AC until next turn).`];
 return runEnemyTurns(combatants,log,now,encounter,randomInt);
}

export function attemptFleeEncounter(encounter:Encounter,character:Character,now:string,randomInt?:RandomInt):{encounter:Encounter;characterHp:number;escaped:boolean} {
 if(encounter.status!=='active')throw new Error('This encounter is already over.');
 const combatants=encounter.combatants.map(c=>c.kind==='player'?{...c,hp:character.hp,defending:false}:{...c});
 const dex=abilityModifier(character.attributes.dexterity);
 const prof=character.skillProficiencies.includes('acrobatics')||character.skillProficiencies.includes('stealth')?proficiencyBonus(character.level):0;
 const d20=rollDice('d20',randomInt).diceResults[0];
 const total=d20+dex+prof;
 if(total>=12){
  const log=[...encounter.log,`${character.name} disengages and escapes (${total} vs DC 12).`];
  return {
   encounter:EncounterSchema.parse({...encounter,status:'retreated',combatants,log:log.slice(-200),updatedAt:now}),
   characterHp:character.hp,
   escaped:true,
  };
 }
 const log=[...encounter.log,`${character.name} fails to break away (${total} vs DC 12).`];
 const next=runEnemyTurns(combatants,log,now,encounter,randomInt);
 return {...next,escaped:false};
}