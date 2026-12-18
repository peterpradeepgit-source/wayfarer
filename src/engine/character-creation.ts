import type { Ability, AbilityName, Attributes, BackgroundName, ClassName, InventoryItem, Skill } from '../domain';
import { AbilitySchema } from '../domain';
import { findSrdAbilityTemplate } from './abilities/abilities';

export type ClassProfile={scores:Attributes;skills:Skill[];saves:AbilityName[];hitDie:6|8|10};
const scores=(strength:number,dexterity:number,constitution:number,intelligence:number,wisdom:number,charisma:number):Attributes=>({strength,dexterity,constitution,intelligence,wisdom,charisma});

// SRD 5.2.1 standard-array suggestions. Players can reassign every score.
export const CLASS_PROFILES:Record<ClassName,ClassProfile>={
 Ranger:{scores:scores(12,15,13,8,14,10),skills:['survival','perception','stealth'],saves:['strength','dexterity'],hitDie:10},
 Fighter:{scores:scores(15,14,13,8,10,12),skills:['athletics','intimidation'],saves:['strength','constitution'],hitDie:10},
 Wizard:{scores:scores(8,12,13,15,14,10),skills:['arcana','investigation'],saves:['intelligence','wisdom'],hitDie:6},
 Rogue:{scores:scores(12,15,13,14,10,8),skills:['stealth','sleightOfHand','investigation'],saves:['dexterity','intelligence'],hitDie:8},
 Cleric:{scores:scores(14,8,13,10,15,12),skills:['insight','religion'],saves:['wisdom','charisma'],hitDie:8},
 Bard:{scores:scores(8,14,12,13,10,15),skills:['performance','persuasion'],saves:['dexterity','charisma'],hitDie:8},
};

export const BACKGROUND_RULES:Record<BackgroundName,{abilities:AbilityName[];skills:Skill[]}>= {
 Acolyte:{abilities:['intelligence','wisdom','charisma'],skills:['insight','religion']},
 Criminal:{abilities:['dexterity','constitution','intelligence'],skills:['sleightOfHand','stealth']},
 Sage:{abilities:['constitution','intelligence','wisdom'],skills:['arcana','history']},
 Soldier:{abilities:['strength','dexterity','constitution'],skills:['athletics','intimidation']},
};

export type AbilityIncreaseMode='two_plus_one'|'three_plus_one';
export function defaultAbilityIncreases(className:ClassName,background:BackgroundName){
 const allowed=BACKGROUND_RULES[background].abilities;
 const ranked=[...allowed].sort((a,b)=>CLASS_PROFILES[className].scores[b]-CLASS_PROFILES[className].scores[a]);
 return {plusTwo:ranked[0],plusOne:ranked[1]};
}

export function applyBackgroundIncreases(base:Attributes,background:BackgroundName,mode:AbilityIncreaseMode,plusTwo:AbilityName,plusOne:AbilityName):Attributes{
 const allowed=BACKGROUND_RULES[background].abilities;
 if(mode==='two_plus_one'){
  if(!allowed.includes(plusTwo)||!allowed.includes(plusOne)||plusTwo===plusOne)throw new Error('Choose two different abilities listed by this background.');
  if(base[plusTwo]+2>20||base[plusOne]+1>20)throw new Error('Background increases cannot raise an ability score above 20.');
  return {...base,[plusTwo]:base[plusTwo]+2,[plusOne]:base[plusOne]+1};
 }
 if(allowed.some(ability=>base[ability]+1>20))throw new Error('Background increases cannot raise an ability score above 20.');
 return {...base,[allowed[0]]:base[allowed[0]]+1,[allowed[1]]:base[allowed[1]]+1,[allowed[2]]:base[allowed[2]]+1};
}

export function reassignStandardArray(scores:Attributes,ability:AbilityName,newScore:number):Attributes{
 const standardArray=[15,14,13,12,10,8];if(!standardArray.includes(newScore))throw new Error('Choose a score from the standard array.');
 const previous=scores[ability];if(previous===newScore)return scores;
 const other=(Object.keys(scores) as AbilityName[]).find(key=>key!==ability&&scores[key]===newScore);
 if(!other)throw new Error('The current scores must use each standard-array value exactly once.');
 return {...scores,[ability]:newScore,[other]:previous};
}

export function startingInventory(className:ClassName,createId:()=>string):InventoryItem[] {
 const presets:Record<ClassName,Array<Omit<InventoryItem,'id'>>>={
  Ranger:[{name:'Longbow',kind:'weapon',quantity:1,equipped:true},{name:'Leather Armor',kind:'armor',quantity:1,equipped:true},{name:'Traveler’s Pack',kind:'misc',quantity:1,equipped:false}],
  Fighter:[{name:'Longsword',kind:'weapon',quantity:1,equipped:true},{name:'Chain Shirt',kind:'armor',quantity:1,equipped:true},{name:'Rations (3 days)',kind:'consumable',quantity:3,equipped:false}],
  Wizard:[{name:'Quarterstaff',kind:'weapon',quantity:1,equipped:true},{name:'Spellbook',kind:'tool',quantity:1,equipped:true},{name:'Arcane Focus',kind:'tool',quantity:1,equipped:true}],
  Rogue:[{name:'Twin Daggers',kind:'weapon',quantity:2,equipped:true},{name:'Leather Armor',kind:'armor',quantity:1,equipped:true},{name:'Thieves’ Tools',kind:'tool',quantity:1,equipped:false}],
  Cleric:[{name:'Mace',kind:'weapon',quantity:1,equipped:true},{name:'Scale Mail',kind:'armor',quantity:1,equipped:true},{name:'Healer’s Kit',kind:'consumable',quantity:1,equipped:false}],
  Bard:[{name:'Rapier',kind:'weapon',quantity:1,equipped:true},{name:'Lute',kind:'tool',quantity:1,equipped:true},{name:'Traveler’s Pack',kind:'misc',quantity:1,equipped:false}],
 };
 return presets[className].map(item=>({...item,id:createId()}));
}

export function startingAbilities(className:ClassName,createId:()=>string,now:string):Ability[] {
 const presets:Record<ClassName,string[]>={
  Ranger:['favored enemy',"hunter's mark",'goodberry'],
  Fighter:['second wind','action surge'],
  Wizard:['light','mage hand','magic missile','arcane recovery'],
  Rogue:['sneak attack','cunning action'],
  Cleric:['light','cure wounds','sacred flame'],
  Bard:['bardic inspiration','vicious mockery','healing word'],
 };
 return presets[className]
  .map(key=>findSrdAbilityTemplate(key))
  .filter((tpl):tpl is NonNullable<typeof tpl>=>Boolean(tpl))
  .map(tpl=>AbilitySchema.parse({...tpl,id:createId(),source:'ruleset',status:'learned',homebrew:false,stage:'novice',masteryXp:0,successfulUses:0,failedUses:0,createdAt:now,updatedAt:now}));
}
