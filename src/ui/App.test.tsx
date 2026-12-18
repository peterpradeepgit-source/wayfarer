import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import App from './App';
import { db } from '../data/db';
afterEach(()=>{cleanup();vi.unstubAllGlobals();});
beforeEach(async()=>{const storage=()=>{const values=new Map<string,string>();return {getItem:(key:string)=>values.get(key)??null,setItem:(key:string,value:string)=>values.set(key,String(value)),removeItem:(key:string)=>values.delete(key),clear:()=>values.clear()};};vi.stubGlobal('localStorage',storage());vi.stubGlobal('sessionStorage',storage());await db.delete();await db.open();});

describe('campaign UI flow',()=>{
 it('creates a character and lets the saved story reach zero hit points',async()=>{
  let id=0;vi.stubGlobal('crypto',{randomUUID:()=>`test-${++id}`});render(<App/>);
  fireEvent.click(await screen.findByRole('button',{name:/begin a new story/i}));
  fireEvent.change(screen.getByPlaceholderText('What are you called?'),{target:{value:'Mira'}});
  fireEvent.change(screen.getByLabelText('Your character, in your words'),{target:{value:'A curious mapmaker seeking a lost road.'}});
  fireEvent.click(screen.getByRole('button',{name:/create character/i}));
  expect(await screen.findByText('Mira',{selector:'.character-name'})).toBeInTheDocument();
  expect(screen.queryByText('THE DUNGEON MASTER')).not.toBeInTheDocument();
  fireEvent.change(screen.getByPlaceholderText('What do you do? Describe any action…'),{target:{value:'Talk to the stranger'}});
  fireEvent.submit(screen.getByPlaceholderText('What do you do? Describe any action…').closest('form')!);
  await waitFor(()=>expect(document.querySelector('.story-choice')?.textContent).toBe('You talk to the stranger'));
  expect(screen.queryByText('MIRA',{selector:'.turn-label'})).not.toBeInTheDocument();
  expect(screen.queryByText('THE DUNGEON MASTER')).not.toBeInTheDocument();
  const health=screen.getByText(/\d+\/\d+ HP/);const max=Number(health.textContent?.split('/')[1].split(' ')[0]);
  for(let index=0;index<max;index++){fireEvent.click(screen.getByRole('button',{name:'Damage one hit point'}));await waitFor(()=>expect(screen.getByText(new RegExp(`^${max-index-1}\\/${max} HP$`))).toBeInTheDocument());}
  expect(screen.getByText(new RegExp(`^0\\/${max} HP$`))).toBeInTheDocument();
 });
 it('opens provider settings from the responsive sidebar control and updates topbar status on save',async()=>{
  render(<App/>);fireEvent.click(await screen.findByRole('button',{name:/begin a new story/i}));
  fireEvent.click(screen.getByRole('button',{name:/settings provider/i}));
  expect(screen.getByRole('heading',{name:/dungeon master provider/i})).toBeInTheDocument();
  fireEvent.change(screen.getByPlaceholderText('https://your-provider.example/v1'),{target:{value:'http://localhost:11434/v1'}});
  fireEvent.change(screen.getByPlaceholderText('model-name'),{target:{value:'llama3.2'}});
  fireEvent.click(screen.getByRole('button',{name:/save provider settings/i}));
  expect(screen.getByText('AI PROVIDER READY')).toBeInTheDocument();
 });
 it('validates blank campaign names before persisting a setup campaign',async()=>{
  render(<App/>);fireEvent.click(await screen.findByRole('button',{name:/begin a new story/i}));
  fireEvent.change(screen.getByLabelText('Campaign name'),{target:{value:'   '}});
  fireEvent.change(screen.getByPlaceholderText('What are you called?'),{target:{value:'Mira'}});
  fireEvent.change(screen.getByLabelText('Your character, in your words'),{target:{value:'A curious mapmaker seeking a lost road.'}});
  fireEvent.click(screen.getByRole('button',{name:/create character/i}));
  expect(await screen.findByText('Add a campaign name.')).toBeInTheDocument();
 });
 it('displays inline deterministic roll pills when an action requires a check',async()=>{
  render(<App/>);
  fireEvent.click(await screen.findByRole('button',{name:/begin a new story/i}));
  fireEvent.change(screen.getByPlaceholderText('What are you called?'),{target:{value:'Mira'}});
  fireEvent.change(screen.getByLabelText('Your character, in your words'),{target:{value:'A curious mapmaker seeking a lost road.'}});
  fireEvent.click(screen.getByRole('button',{name:/create character/i}));
  expect(await screen.findByText('Mira',{selector:'.character-name'})).toBeInTheDocument();
  fireEvent.change(screen.getByPlaceholderText('What do you do? Describe any action…'),{target:{value:'I sneak past the keeper'}});
  fireEvent.submit(screen.getByPlaceholderText('What do you do? Describe any action…').closest('form')!);
  await waitFor(()=>expect(document.querySelector('.turn-roll-pill')?.textContent).toMatch(/Stealth \(DEX\) · \d+ vs DC 13/));
 });
 it('prompts for pre-roll confirmation on high-risk actions before resolving',async()=>{
  render(<App/>);
  fireEvent.click(await screen.findByRole('button',{name:/begin a new story/i}));
  fireEvent.change(screen.getByPlaceholderText('What are you called?'),{target:{value:'Mira'}});
  fireEvent.change(screen.getByLabelText('Your character, in your words'),{target:{value:'A curious mapmaker seeking a lost road.'}});
  fireEvent.click(screen.getByRole('button',{name:/create character/i}));
  expect(await screen.findByText('Mira',{selector:'.character-name'})).toBeInTheDocument();
  fireEvent.change(screen.getByPlaceholderText('What do you do? Describe any action…'),{target:{value:'I cast spark bolt at the lantern'}});
  fireEvent.submit(screen.getByPlaceholderText('What do you do? Describe any action…').closest('form')!);
  expect(await screen.findByText(/High-risk magical attempt/i)).toBeInTheDocument();
  expect(document.querySelectorAll('.story-choice')).toHaveLength(0);
  fireEvent.click(screen.getByRole('button',{name:/confirm & attempt/i}));
  await waitFor(()=>expect(document.querySelector('.turn-roll-pill')?.textContent).toMatch(/Arcana \(INT\) · \d+ vs DC 15/));
  fireEvent.click(screen.getByRole('button',{name:/abilities/i}));
  expect(screen.getByText(/Abilities & Mastery/i)).toBeInTheDocument();
 });
 it('starts and resolves a structured skirmish from the action panel',async()=>{
  render(<App/>);
  fireEvent.click(await screen.findByRole('button',{name:/begin a new story/i}));
  fireEvent.change(screen.getByPlaceholderText('What are you called?'),{target:{value:'Mira'}});
  fireEvent.change(screen.getByLabelText('Your character, in your words'),{target:{value:'A curious mapmaker seeking a lost road.'}});
  fireEvent.click(screen.getByRole('button',{name:/create character/i}));
  expect(await screen.findByText('Mira',{selector:'.character-name'})).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button',{name:/^action$/i}));
  fireEvent.click(screen.getByRole('button',{name:/start skirmish/i}));
  expect(await screen.findByRole('region',{name:/structured combat encounter/i})).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button',{name:/defend \(\+2 ac\)/i}));
  await waitFor(()=>expect(screen.getByText(/STRUCTURED COMBAT · ROUND 2/i)).toBeInTheDocument());
 });
 it('displays seeded world entities and advances in-game time checkpoints',async()=>{
  render(<App/>);
  fireEvent.click(await screen.findByRole('button',{name:/begin a new story/i}));
  fireEvent.change(screen.getByPlaceholderText('What are you called?'),{target:{value:'Mira'}});
  fireEvent.change(screen.getByLabelText('Your character, in your words'),{target:{value:'A curious mapmaker seeking a lost road.'}});
  fireEvent.click(screen.getByRole('button',{name:/create character/i}));
  expect(await screen.findByText('Mira',{selector:'.character-name'})).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button',{name:/world/i}));
  expect(screen.getByText('The Shattered Marches Watch')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button',{name:/advance 4h/i}));
  await waitFor(()=>expect(screen.getByText(/Hour 4/i)).toBeInTheDocument());
 });
 it('manages character inventory items inside the story sidebar',async()=>{
  render(<App/>);
  fireEvent.click(await screen.findByRole('button',{name:/begin a new story/i}));
  fireEvent.change(screen.getByPlaceholderText('What are you called?'),{target:{value:'Mira'}});
  fireEvent.change(screen.getByLabelText('Your character, in your words'),{target:{value:'A curious mapmaker seeking a lost road.'}});
  fireEvent.click(screen.getByRole('button',{name:/create character/i}));
  expect(await screen.findByText('Mira',{selector:'.character-name'})).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button',{name:/inventory/i}));
  expect(screen.getByText('Longbow')).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Add inventory item'),{target:{value:'Silver Compass'}});
  fireEvent.click(screen.getByRole('button',{name:'Add'}));
  expect(await screen.findByText('Silver Compass')).toBeInTheDocument();
 });
 it('fills provider settings from quick presets via the topbar status shortcut',async()=>{
  render(<App/>);
  fireEvent.click(await screen.findByRole('button',{name:/local story mode/i}));
  expect(screen.getByRole('heading',{name:/dungeon master provider/i})).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button',{name:'Google Gemini'}));
  expect((screen.getByPlaceholderText('https://your-provider.example/v1') as HTMLInputElement).value).toBe('https://generativelanguage.googleapis.com/v1beta/openai');
  expect((screen.getByPlaceholderText('model-name') as HTMLInputElement).value).toBe('gemini-2.5-flash');
  fireEvent.click(screen.getByRole('button',{name:/save provider settings/i}));
  expect(screen.getByText('AI PROVIDER READY')).toBeInTheDocument();
 });
 it('switches the sticky story header to a simplified compact bar when scrolled down',async()=>{
  render(<App/>);
  fireEvent.click(await screen.findByRole('button',{name:/begin a new story/i}));
  fireEvent.change(screen.getByPlaceholderText('What are you called?'),{target:{value:'Mira'}});
  fireEvent.change(screen.getByLabelText('Your character, in your words'),{target:{value:'A curious mapmaker seeking a lost road.'}});
  fireEvent.click(screen.getByRole('button',{name:/create character/i}));
  expect(await screen.findByText('Mira',{selector:'.character-name'})).toBeInTheDocument();
  expect(document.querySelector('.story-top-compact')).not.toBeInTheDocument();
  Object.defineProperty(window,'scrollY',{value:220,writable:true,configurable:true});
  fireEvent.scroll(window);
  await waitFor(()=>expect(document.querySelector('.story-top.scrolled .story-top-compact')).toBeInTheDocument());
  expect(document.querySelector('.story-top-compact')?.textContent).toContain('The Lantern at Briar Glen');
 });
});
