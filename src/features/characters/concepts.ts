export const CHARACTER_CONCEPT_SUGGESTIONS=[
 'A quiet cartographer whose maps change when nobody is looking.',
 'A former town guard searching for the person who vanished on their watch.',
 'An apprentice herbalist who can hear the forest whisper warnings.',
 'A cheerful travelling cook looking for one ingredient from every kingdom.',
 'A stonemason who discovered a voice behind the walls of an abandoned keep.',
 'A careful scholar following a star that appears in a different place each night.',
 'A halfling courier carrying a letter addressed to someone who died years ago.',
 'A musician whose newest song makes strangers remember the same forgotten place.',
 'A sailor who survived a shipwreck and still hears a bell beneath the waves.',
 'A village healer who worries that their most successful remedy is magic.',
 'A ranger who lost their trail in the woods and came back with a second shadow.',
 'A craftsperson building a clockwork bird that keeps pointing toward the mountains.',
 'A retired pickpocket trying to find the family they left behind.',
 'A young priest who wants to learn whether a recent miracle was really divine.',
 'A runaway noble hiding their name while trying to repay an old kindness.',
 'A curious farmer who found a tiny dragon sleeping in the grain silo.',
 'A practical village messenger who has never travelled farther than the next valley.',
 'A nervous inventor whose newest device has started answering questions.',
] as const;

export function pickCharacterConceptSuggestion(random:()=>number=Math.random,previous?:string){
 const choices=previous?CHARACTER_CONCEPT_SUGGESTIONS.filter(suggestion=>suggestion!==previous):CHARACTER_CONCEPT_SUGGESTIONS;
 const sample=random();
 if(!Number.isFinite(sample)||sample<0||sample>=1)throw new RangeError('Random source must return a value from 0 up to 1.');
 return choices[Math.floor(sample*choices.length)];
}
