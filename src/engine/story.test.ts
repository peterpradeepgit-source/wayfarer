import { describe, expect, it } from 'vitest';
import { narrate, narrateTurn } from './story';
import { CampaignSchema } from '../domain';

const campaign=CampaignSchema.parse({id:'c1',name:'Briar Glen',setting:'Marches',status:'active',character:{id:'p1',name:'Mira',concept:'A curious mapmaker',ancestry:'Elf',className:'Ranger',level:1,attributes:{strength:12,dexterity:15,constitution:13,intelligence:11,wisdom:14,charisma:10},hp:10,createdAt:'2026-01-01T00:00:00.000Z'},scene:'Rain falls on an old road.',turns:[],createdAt:'2026-01-01T00:00:00.000Z',updatedAt:'2026-01-01T00:00:00.000Z'});
const after=(action:string)=>CampaignSchema.parse({...campaign,turns:[{id:'p0',role:'player',text:action,createdAt:'2026-01-01T00:01:00.000Z'}]});

describe('offline narrative adapter',()=>{
 it('responds to first and repeated dialogue with different story information',()=>{
  const first=narrate(campaign,'talk to the stranger');
  const next=narrate(after('talk to the stranger'),'talk to the stranger');
  expect(first).toContain('black-wax mark');
  expect(next).toContain('I’m Elian');
  expect(next).not.toBe(first);
 });
 it('moves the scene forward when the player enters the inn',()=>{
  const result=narrateTurn(campaign,'approach the inn');
  expect(result.narrative).toContain('push into the inn');
  expect(result.suggestions).toContain('Study the wet map');
 });
 it('offers a risky magical action without claiming the intended outcome succeeded',()=>{
  const result=narrateTurn(campaign,'I cast dark magic');
  expect(result.narrative).toContain('strains against your control');
  expect(result.suggestions).toContain('Try to steady the magic');
 });
 it('reacts to observations and changes the clue after prior investigation',()=>{
  expect(narrate(campaign,'look around')).toContain('Fresh mud scuffs');
  expect(narrate(after('look around'),'look around')).toContain('bell-shaped scratches');
 });
 it('does not mutate campaign state while narrating',()=>{
  const before=JSON.stringify(campaign);narrateTurn(campaign,'open the door');expect(JSON.stringify(campaign)).toBe(before);
 });
});
