# World Simulation and Consequence System

## 1. Purpose

Maintain a persistent world that reacts to player actions and advances
at defined in-game time checkpoints. The world is not merely a backdrop
for generated scenes.

## 2. Hybrid progression model

### Player-triggered progression

Major player actions can immediately affect: - NPCs. - Factions. -
Settlements. - Political relationships. - Threats. - Magical or divine
attention. - Quests and regional conditions.

### Background progression

At configured in-game time checkpoints, simulate eligible world
agendas: - Faction plans. - Travel and migration. - Political changes. -
Villain objectives. - Regional conflicts. - NPC goals. - Environmental
or magical developments.

Do not advance the world based on real-world elapsed time while the
player is away. Advance according to in-game time and campaign events.

## 3. World entities

Support entity types such as: - NPC. - Faction. - Kingdom. -
Settlement. - Region. - Monster group. - Divine entity. - Ancient
being. - Organization. - Artifact or place of power.

Each entity should have identity, description, goals/motivations,
capabilities, status, relationships and relevant history.

## 4. Relationships and awareness

Track relationships separately from awareness.

Awareness answers: does this entity know about the character/event, and
how much? Disposition answers: how does the entity feel? Threat
assessment answers: how dangerous does the entity consider the
character? Influence answers: how much power does the entity have in the
relevant region?

Use bounded values and explicit meanings. Avoid treating one universal
"world level" as the only escalation variable.

## 5. Event causality

Every significant world event must have: - Event ID. - Triggering
event/action ID. - Cause. - Affected entities/locations. - Proposed and
validated effects. - In-game time. - Status. - Consequences. - Narrative
record.

An AI proposal without a causal link or valid world-state basis should
be rejected or sent for clarification.

## 6. Consequence tiers

Use tiers as descriptive severity guidance, not automatic encounter
scaling: 1. Personal: injury, exhaustion, resource loss. 2. Immediate:
enemy reaction, alert, local danger. 3. Regional: settlement or faction
response. 4. World: kingdoms, organizations or broad magical
consequences. 5. Cosmic: divine or ancient entities intervene.

The tier must be justified by the scale, visibility and established
metaphysics of the event.

## 7. Extraordinary power and control

For high-impact actions, evaluate separately: - Execution: did the
intended power manifest? - Control: could the character direct and limit
it? - Cost: what resources or sacrifices were consumed? - Exposure: who
detected it? - Collateral: what else was affected?

A successful high-power action can still cause uncontrolled collateral
effects. This should be established before the roll when the risk is
material.

## 8. Example: divine descent

A character unleashes a world-scale magical effect. The event may create
a detectable magical signature. If the campaign already establishes a
divine order capable of detecting such events, a divine entity may
investigate or intervene.

A god descending into a human vessel is a possible story arc, not an
automatic penalty. If the vessel's body cannot sustain the presence,
establish that limitation through prior lore or a discoverable clue. The
player should have meaningful choices, including investigating
separation, containment, negotiation or evacuation.

If the vessel is doomed regardless of combat outcome, foreshadow this
and make it a consistent world rule. Do not reveal an unavoidable death
only after the player wins.

## 9. Background simulation safeguards

-   Advance only at explicit in-game time checkpoints.
-   Simulate only entities with active agendas.
-   Use bounded steps and deterministic rules where possible.
-   Avoid generating unlimited unrelated events.
-   Store event causes and effects.
-   Allow the player to discover background developments through
    narrative.
-   Do not silently change character state.

## 10. AI responsibilities

AI may propose: - World reactions. - Faction plans. - NPC actions. -
Quest developments. - New discoveries. - Narrative explanations.

The simulation engine validates: - Whether the entity exists. - Whether
the entity can act. - Whether prerequisites are met. - Whether the event
is causally justified. - Whether effects are within defined limits. -
Whether the event conflicts with established facts.

## 11. World memory

Persist key facts, event history, faction agendas, relationships,
unresolved threats and locations. Summaries are retrieval aids, not
authoritative replacements for entity/event records.
