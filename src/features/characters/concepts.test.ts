import { describe, expect, it } from 'vitest';
import { CHARACTER_CONCEPT_SUGGESTIONS, pickCharacterConceptSuggestion } from './concepts';

describe('character concept prompts',()=>{
 it('offers eighteen distinct fantasy character examples',()=>{
  expect(CHARACTER_CONCEPT_SUGGESTIONS).toHaveLength(18);
  expect(new Set(CHARACTER_CONCEPT_SUGGESTIONS).size).toBe(18);
 });
 it('selects a prompt randomly and avoids repeating the current example',()=>{
  const first=pickCharacterConceptSuggestion(()=>0);
  expect(first).toBe(CHARACTER_CONCEPT_SUGGESTIONS[0]);
  expect(pickCharacterConceptSuggestion(()=>0,first)).toBe(CHARACTER_CONCEPT_SUGGESTIONS[1]);
  expect(pickCharacterConceptSuggestion(()=>0.999)).toBe(CHARACTER_CONCEPT_SUGGESTIONS[17]);
 });
 it('rejects random sources outside the expected interval',()=>expect(()=>pickCharacterConceptSuggestion(()=>1)).toThrow(RangeError));
});
