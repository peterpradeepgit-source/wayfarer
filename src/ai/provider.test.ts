import { afterEach, describe, expect, it, vi } from 'vitest';
import { createCompatibleProvider, NarrativeSchema, PROVIDER_PRESETS, ProviderError, refineCharacterConcept, serializeNarrativeContext, testProviderConnection, type NarrativeContext } from './provider';

const context:NarrativeContext={campaignName:'The Lantern',setting:'The Marches',scene:'An inn in the rain.',characterName:'Mira',characterConcept:'A curious mapmaker',character:{ancestry:'Elf',className:'Ranger',level:1,hp:10,maxHp:10,attributes:{wisdom:14},skillProficiencies:['survival'],conditions:[]},history:[],rollHistory:[],interpretation:{category:'investigation',intent:'Look around',approach:'Look around',checkLikely:false,risk:'moderate'},action:'Look around'};
const reply=(content:string,status=200)=>({ok:status>=200&&status<300,status,json:async()=>({choices:[{message:{content}}]})});
afterEach(()=>vi.unstubAllGlobals());

describe('AI narrative boundary',()=>{
 it('accepts bounded narrative and contextual options',()=>expect(NarrativeSchema.safeParse({narrative:'A bell rings in the fog.',suggestions:['Listen','Enter the inn']}).success).toBe(true));
 it('rejects authoritative state fields returned by a provider',()=>expect(NarrativeSchema.safeParse({narrative:'You succeed.',suggestions:[],hp:999,inventory:['crown']}).success).toBe(false));
 it('rejects excessive suggested actions',()=>expect(NarrativeSchema.safeParse({narrative:'The rain falls.',suggestions:['1','2','3','4','5']}).success).toBe(false));
 it('normalizes a full chat-completions URL and parses a fenced JSON response',async()=>{
  const fetch=vi.fn().mockResolvedValue(reply('```json\n{"narrative":"A bell rings.","suggestions":["Listen"]}\n```'));vi.stubGlobal('fetch',fetch);
  const result=await createCompatibleProvider({endpoint:'http://localhost:11434/v1/chat/completions',model:'llama3.2'}).generate(context);
  expect(fetch.mock.calls[0][0]).toBe('http://localhost:11434/v1/chat/completions');expect(result.narrative).toBe('A bell rings.');
 });
 it('retries once when the provider response is invalid JSON',async()=>{
  const fetch=vi.fn().mockResolvedValueOnce(reply('not json')).mockResolvedValueOnce(reply('{"narrative":"The keeper answers.","suggestions":[]}'));vi.stubGlobal('fetch',fetch);
  expect((await createCompatibleProvider({endpoint:'http://localhost:11434/v1',model:'llama3.2'}).generate(context)).narrative).toBe('The keeper answers.');expect(fetch).toHaveBeenCalledTimes(2);
 });
 it('maps authentication and network failures to typed actionable errors',async()=>{
  vi.stubGlobal('fetch',vi.fn().mockResolvedValue(reply('',401)));await expect(createCompatibleProvider({endpoint:'https://example.test/v1',model:'x'}).generate(context)).rejects.toMatchObject({code:'authentication'});
  vi.stubGlobal('fetch',vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));await expect(createCompatibleProvider({endpoint:'https://example.test/v1',model:'x'}).generate(context)).rejects.toBeInstanceOf(ProviderError);
 });
 it('rejects malformed or unsupported endpoint URLs before fetching',async()=>{
  await expect(createCompatibleProvider({endpoint:'file:///tmp/provider',model:'x'}).generate(context)).rejects.toMatchObject({code:'configuration'});
 });
 it('uses the opening system prompt when promptMode is opening',async()=>{
  const fetch=vi.fn().mockResolvedValue(reply('{"narrative":"Wind sweeps the ash dunes.","suggestions":["Check the horizon"]}'));vi.stubGlobal('fetch',fetch);
  await createCompatibleProvider({endpoint:'https://example.test/v1',model:'x'}).generate({...context,promptMode:'opening'});
  const body=JSON.parse(fetch.mock.calls[0][1].body as string);
  expect(body.messages[0].content).toContain('opening-scene writer');
 });
 it('refines character concepts cleanly and reports connection test status',async()=>{
  vi.stubGlobal('fetch',vi.fn().mockResolvedValue(reply('{"refinedConcept":"Mira charts forgotten roads across the rain-swept Marches."}')));
  const refined=await refineCharacterConcept({endpoint:'https://example.test/v1',model:'x'},{name:'Mira',ancestry:'Elf',className:'Ranger',background:'Sage',setting:'The Marches',concept:'A quiet mapmaker'});
  expect(refined).toContain('Mira charts forgotten roads');

  vi.stubGlobal('fetch',vi.fn().mockResolvedValue(reply('{"ok":true}')));
  expect(await testProviderConnection({endpoint:'https://example.test/v1',model:'x'})).toMatchObject({ok:true});
  vi.stubGlobal('fetch',vi.fn().mockResolvedValue(reply('',401)));
  expect(await testProviderConnection({endpoint:'https://example.test/v1',model:'x'})).toMatchObject({ok:false});
 });
 it('serializes bounded context without duplicating the active action and sets max_tokens',async()=>{
  const longHistory=Array.from({length:10},(_,i)=>({role:(i%2===0?'player':'dm') as 'player'|'dm',text:`Turn ${i} `.repeat(45)}));
  const richContext:NarrativeContext={...context,history:[...longHistory,{role:'player',text:'Look around'}]};
  const brief=serializeNarrativeContext(richContext);
  expect(brief.length).toBeLessThan(JSON.stringify(richContext).length*0.55);
  expect(brief.match(/Look around/g)?.length).toBe(1);
  const longDmEnd='FINAL_DIALOGUE_HOOK';
  const tailBrief=serializeNarrativeContext({...context,history:[{role:'dm',text:`${'Repeated intro sentence. '.repeat(25)}${longDmEnd}`}]});
  expect(tailBrief).toContain(longDmEnd);
  expect(tailBrief).toContain('do NOT repeat');
  const fetch=vi.fn().mockResolvedValue(reply('{"narrative":"Rain patters on slate.","suggestions":[]}'));vi.stubGlobal('fetch',fetch);
  await createCompatibleProvider({endpoint:'https://example.test/v1',model:'gpt-4o-mini'}).generate(richContext);
  const body=JSON.parse(fetch.mock.calls[0][1].body as string);
  expect(body.max_tokens).toBe(650);
  expect(body.response_format.type).toBe('json_schema');
  expect(PROVIDER_PRESETS.some(p=>p.id==='gemini'&&p.model==='gemini-2.5-flash')).toBe(true);
 });
 it('sets Gemini reasoning_effort (none for 2.5, minimal for 3.5) and reports finish_reason length clearly',async()=>{
  const fetch25=vi.fn().mockResolvedValue(reply('{"refinedConcept":"Mira tracks lost stars across the borderlands."}'));
  vi.stubGlobal('fetch',fetch25);
  await refineCharacterConcept({endpoint:'https://generativelanguage.googleapis.com/v1beta/openai',model:'gemini-2.5-flash'},{name:'Mira',ancestry:'Elf',className:'Ranger',background:'Guide',setting:'Marches',concept:'Star tracker'});
  expect(JSON.parse(fetch25.mock.calls[0][1].body as string).reasoning_effort).toBe('none');

  const fetch35=vi.fn().mockResolvedValue({ok:true,status:200,json:async()=>({choices:[{finish_reason:'length',message:{content:'*Sentence 1'}}]})});
  vi.stubGlobal('fetch',fetch35);
  await expect(refineCharacterConcept({endpoint:'https://generativelanguage.googleapis.com/v1beta/openai',model:'gemini-3.5-flash'},{name:'Mira',ancestry:'Elf',className:'Ranger',background:'Guide',setting:'Marches',concept:'Another concept'})).rejects.toThrow(/thinking tokens/i);
  expect(JSON.parse(fetch35.mock.calls[0][1].body as string).reasoning_effort).toBe('minimal');
 });
 it('extracts JSON wrapped in conversational prose without retrying and falls back cleanly if response_format triggers HTTP 400',async()=>{
  const proseFetch=vi.fn().mockResolvedValue(reply('Sure, here is the response:\n{"narrative":"A lantern flickers.","suggestions":["Inspect"]}\nHope that helps!'));
  vi.stubGlobal('fetch',proseFetch);
  const parsed=await createCompatibleProvider({endpoint:'http://localhost:11434/v1',model:'llama3.2'}).generate(context);
  expect(parsed.narrative).toBe('A lantern flickers.');
  expect(proseFetch).toHaveBeenCalledTimes(1);

  const fallbackFetch=vi.fn()
   .mockResolvedValueOnce({ok:false,status:400,text:async()=>'{"error":{"message":"response_format unsupported"}}'})
   .mockResolvedValueOnce(reply('{"narrative":"The door creaks open.","suggestions":[]}'));
  vi.stubGlobal('fetch',fallbackFetch);
  const res=await createCompatibleProvider({endpoint:'http://localhost:1234/v1',model:'local-model'}).generate(context);
  expect(res.narrative).toBe('The door creaks open.');
  expect(JSON.parse(fallbackFetch.mock.calls[1][1].body as string).response_format).toBeUndefined();
 });
 it('deduplicates identical concept refinement requests in memory',async()=>{
  const fetch=vi.fn().mockResolvedValue(reply('{"refinedConcept":"Dorian traces fallen stars across ash-choked borderlands."}'));
  vi.stubGlobal('fetch',fetch);
  const input={name:'Dorian',ancestry:'Human',className:'Wizard',background:'Sage',setting:'Ashfall',concept:'A wandering stargazer'};
  const first=await refineCharacterConcept({endpoint:'https://example.test/v1',model:'gemini-2.5-flash'},input);
  const second=await refineCharacterConcept({endpoint:'https://example.test/v1',model:'gemini-2.5-flash'},input);
  expect(first).toBe(second);
  expect(fetch).toHaveBeenCalledTimes(1);
 });
});
