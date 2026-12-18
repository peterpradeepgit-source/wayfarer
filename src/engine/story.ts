import type { ActionOutcome, Campaign, RollHistoryEntry } from '../domain';

export type OfflineTurn = { narrative:string; suggestions:string[] };
export type OfflineResolution = { roll:RollHistoryEntry; tier:ActionOutcome; consequences:string[] };

const countActions=(campaign:Campaign,pattern:RegExp)=>campaign.turns.filter(turn=>turn.role==='player'&&pattern.test(turn.text.toLowerCase())).length;

/** Local storyteller: uses the campaign transcript and any resolved rule check to make the scene respond and advance. */
export function narrateTurn(campaign:Campaign,action:string,resolved?:OfflineResolution):OfflineTurn {
  const name=campaign.character?.name ?? 'Adventurer';
  const place=campaign.setting.trim()||'the frontier';
  const lower=action.toLowerCase();
  const hadTalk=countActions(campaign,/talk|ask|speak|greet|tell/)>0;
  const hadApproach=countActions(campaign,/approach|enter|go inside|step inside|open the door/)>0;
  const hadMagic=countActions(campaign,/magic|spell|cast|arcane|shadow|dark|mystic/)>0;
  const hadLook=countActions(campaign,/look|inspect|listen|search|examine/)>0;
  const wrap=(turn:OfflineTurn):OfflineTurn=>{
    if(!resolved)return turn;
    const outcomeNote=resolved.tier==='extraordinary_success'
      ?`Your check (${resolved.roll.total} vs DC ${resolved.roll.dc}) succeeds decisively.`
      :resolved.tier==='uncontrolled_success'
      ?`Your check (${resolved.roll.total} vs DC ${resolved.roll.dc}) succeeds, though the effort slips beyond your control.`
      :resolved.tier==='partial_success'
      ?`Your check (${resolved.roll.total} vs DC ${resolved.roll.dc}) makes partial headway at a cost.`
      :resolved.tier==='success'
      ?`Your check (${resolved.roll.total} vs DC ${resolved.roll.dc}) succeeds.`
      :`Your check (${resolved.roll.total} vs DC ${resolved.roll.dc}) falls short.`;
    const costNote=resolved.consequences.length?` (${resolved.consequences.join('; ')}.)`:'';
    return {narrative:`${outcomeNote}${costNote} ${turn.narrative}`,suggestions:turn.suggestions};
  };

  if(/talk|ask|speak|greet|tell/.test(lower)) {
    if(!hadTalk) return {narrative:`The stranger studies ${name}, then turns the sealed letter so its black-wax mark catches the lantern light. “A safer road is not always a kinder one,” they say. “That mark came from the old watchtower. If you mean to go there, ask the keeper what rang the bell.”`,suggestions:['Ask about the sealed letter','Enter the inn and find the keeper','Inspect the black-wax mark']};
    if(/letter|mark|seal/.test(lower)) return {narrative:`At your question, the stranger loosens their grip on the letter. The seal bears a split sun—the same symbol carved above the archway. “Someone inside is expecting this,” they admit, “but I was told not to deliver it until the bell rang.”`,suggestions:['Ask who sent the letter','Show the mark to the keeper','Ask why the bell matters']};
    return {narrative:`The stranger finally gives a name: “I’m Elian. I was watching the road because the bell rang before you arrived.” Their gaze shifts to the inn door. “The keeper will know more, if you can earn their trust.”`,suggestions:['Ask what Elian saw','Go inside and speak to the keeper','Ask about the old watchtower']};
  }

  if(/approach|enter|go inside|step inside|open the door/.test(lower)) {
    if(!hadApproach) return {narrative:`You cross the muddy lane and push into the inn. Warmth and the smell of cedar meet you. The keeper sets down a polishing cloth; behind them, a map is pinned open at the old watchtower, its ink still wet. “You heard the bell too,” they say.`,suggestions:['Ask the keeper about the bell','Study the wet map','Look for the stranger']};
    return {narrative:`You return to the inn and find the keeper waiting beside the open map. A new line has appeared in wet ink, tracing a path through ${place} toward the watchtower. The keeper slides a brass key across the counter. “If you go, take this. The lower door sticks.”`,suggestions:['Take the key and ask about danger','Follow the map to the watchtower','Ask who made the map']};
  }

  if(/magic|spell|cast|arcane|shadow|dark|mystic/.test(lower)) {
    if(resolved?.tier==='failure') return wrap({narrative:`You reach for the magic you described, but the pattern unravels before it can settle. Sparks scatter across the stones, leaving your focus frayed.`,suggestions:['Catch your breath and steady yourself','Inspect what interrupted the casting','Try a simpler approach']});
    if(!hadMagic) return wrap({narrative:`You reach for the dark magic you described. Violet sparks gather around your fingers, then pull sharply toward the split-sun mark. The surge is real, but it strains against your control; the lantern glass ticks and a faint chime answers from beneath the floor. What do you do with the unstable energy?`,suggestions:['Try to steady the magic','Let the energy fade safely','Ask the keeper what answered']});
    return wrap({narrative:`The magic answers again, stronger this time. The mark glows and the lantern gutters; a hairline crack runs through its glass. You can feel the power gathering, but forcing it further could draw attention or hurt someone nearby.`,suggestions:['Release the energy carefully','Focus it on the split-sun mark','Ask for help controlling it']});
  }

  if(/look|inspect|listen|search|examine/.test(lower)) {
    if(!hadLook) return wrap({narrative:`You take a careful moment to study the scene. ${campaign.scene?`${campaign.scene} `:''}Fresh mud scuffs lead from the inn's side door to the old archway, and a strip of black wax is caught on the iron latch.`,suggestions:['Inspect the black wax','Follow the muddy tracks','Ask the stranger about the side door']});
    return wrap({narrative:`Looking closer, you spot what the rain nearly hid: tiny bell-shaped scratches around the archway stones. They are newest near the path leading uphill, toward the abandoned watchtower.`,suggestions:['Follow the uphill tracks','Ask about the watchtower','Return to the inn']});
  }

  if(/attack|strike|fight|shoot|stab/.test(lower)) return wrap({narrative:`Your sudden move draws an immediate reaction. The stranger twists out of reach and puts the sealed letter behind the inn's iron latch. The keeper calls for you to lower your weapon, and the stranger watches your next move carefully.`,suggestions:['Lower your weapon and explain','Ask why they hid the letter','Step back and observe']});

  if(/bell|watchtower|tower/.test(lower)) return wrap({narrative:`At the mention of the watchtower, the keeper's expression tightens. They point to the hill beyond the archway. “The bell has been silent for twenty years. If it rang tonight, something up there wants to be found.”`,suggestions:['Ask the keeper what happened there','Follow the uphill path','Ask the stranger to come along']});

  return wrap({narrative:`You try to ${action.trim().replace(/[.!?]+$/,'')}. The air shifts across ${place} as distant signals flicker along the horizon. Nearby travelers watch to see what you commit to next.`,suggestions:['Look around carefully','Speak with someone nearby','Move toward the landmark']});
}

/** Backwards-compatible prose helper for callers that only need the narrative. */
export function narrate(campaign:Campaign,action:string):string { return narrateTurn(campaign,action).narrative; }
