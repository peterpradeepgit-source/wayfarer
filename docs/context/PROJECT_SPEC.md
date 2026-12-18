# Project Dungeon Master --- Product Specification

**Status:** Baseline product specification\
**Version:** 1.0\
**Product type:** Local-first, single-player, text-based AI Dungeon
Master\
**Target:** Installable web application (PWA)

## 1. Product vision

Build a persistent, text-first fantasy RPG in which one human player
controls one primary character and an AI Dungeon Master narrates an
evolving campaign. The player can choose suggested actions or describe
arbitrary actions in natural language. The application interprets those
actions, validates them against the selected ruleset and campaign state,
resolves mechanics deterministically, and asks the AI to narrate the
resulting outcome.

The product is not a general-purpose chatbot with a fantasy prompt. It
is a game application with an authoritative rules engine, progression
system, consequence system, world simulation and persistent campaign
state.

## 2. Confirmed product decisions

  -----------------------------------------------------------------------
  Area                                Decision
  ----------------------------------- -----------------------------------
  Player model                        One human-controlled main character

  Party                               Solo initially; companions may be
                                      introduced later as NPCs

  World progression                   Hybrid: player-triggered events and
                                      in-game-time background simulation

  Combat                              Hybrid: structured turn-based
                                      encounters and concise narrative
                                      resolution

  Rules                               D&D-inspired foundation with
                                      explicitly identified homebrew
                                      extensions

  Interface                           Text-first; animated dice are the
                                      primary gameplay visual

  Application                         React + TypeScript + Vite PWA

  Persistence                         Local-first IndexedDB using Dexie

  State                               Zustand for transient
                                      UI/application state; database is
                                      authoritative for persisted
                                      campaign state

  AI                                  Provider-independent adapter
                                      architecture

  Backend                             None required for initial release

  Hosting                             Static hosting, subject to provider
                                      CORS/authentication requirements
  -----------------------------------------------------------------------

## 3. Product goals

1.  Let a player create a character using structured fields and
    natural-language descriptions.
2.  Support multiple independent campaigns without state leakage.
3.  Let the player attempt plausible actions beyond currently learned
    abilities.
4.  Convert free-form actions into validated, structured action
    proposals.
5.  Resolve dice, modifiers, combat, resources and state changes in
    application code.
6.  Support custom skills, spells, traits and other homebrew abilities.
7.  Track ability-specific mastery and unlock branching evolutions.
8.  Make failure meaningful through mechanical and narrative
    consequences.
9.  Simulate factions, NPC motivations, world events and escalating
    attention.
10. Preserve campaign continuity across sessions.
11. Allow campaign export/import and recovery.
12. Work as a locally installed PWA, with AI requiring an internet
    connection.

## 4. Non-goals for the first release

-   Multiplayer.
-   A 3D world or tactical map.
-   Voice input/output.
-   Real-time simulation while the user is away.
-   Cloud account synchronization.
-   A server-hosted user database.
-   Full coverage of every D&D edition, sourcebook or published setting.
-   Autonomous AI modification of character or world state.
-   Unreviewed generation of unlimited powerful abilities.

## 5. Core gameplay loop

1.  Player submits a suggested or free-form action.
2.  Action interpreter proposes intent, category, target, approach and
    possible checks.
3.  Application validates the proposal against campaign state and rules.
4.  Rules engine determines whether the action is automatic, requires a
    check, requires multiple checks, is impossible under established
    facts, or needs clarification.
5.  The application presents material risks before
    irreversible/high-stakes actions where appropriate.
6.  Dice engine generates the roll locally.
7.  Resolution engine calculates outcome and resource/state changes.
8.  Progression engine evaluates learning and mastery.
9.  Consequence engine evaluates failure, partial success and
    uncontrolled success.
10. World simulation evaluates eligible world effects.
11. AI narrates the already-resolved outcome.
12. Application validates and commits state changes in a transaction.
13. Campaign memory is updated when a meaningful event occurs.

## 6. Design principles

### 6.1 Player agency

Do not reject an action solely because an ability is absent from the
character sheet. Evaluate plausibility, capability, resources, control
and risk. Some actions may be impossible due to established facts, but
the system should explain why and offer alternatives.

### 6.2 Separate execution, control and consequence

An extraordinary attempt may succeed in producing an effect while the
character fails to control its scope. These are distinct resolution
dimensions.

### 6.3 AI is not authoritative

AI may interpret, suggest and narrate. It must not decide actual dice
results, directly change HP, award currency, edit inventory, grant
levels or commit world-state changes.

### 6.4 Causal worldbuilding

Major world reactions require a causal link to a player action,
background event or established world motivation. Escalation must not be
a random punishment for success.

### 6.5 Rules transparency

Show important roll components: die result, modifiers, DC, outcome and
consequences. Identify official-rules mechanics versus homebrew
mechanics in data and UI.

### 6.6 Persistent continuity

Character state, campaign facts and world state are structured data.
Narrative summaries supplement, but never replace, authoritative
records.

## 7. Primary screens

1.  Campaign library: create, resume, archive, export and import
    campaigns.
2.  Character creation: identity, ancestry/species, class, background,
    attributes, skills, equipment, backstory and review.
3.  Story screen: narrative, dialogue, suggested actions, free-text
    input, roll presentation and compact character status.
4.  Character sheet: overview, skills, abilities, spellbook, mastery,
    inventory and history.
5.  Journal: events, clues, discoveries and campaign memories.
6.  Quests: active, completed and failed objectives.
7.  Settings: AI provider, ruleset, difficulty preferences, data export
    and privacy information.

## 8. MVP scope

The first playable release must support:

-   Create, select and persist a campaign.
-   Create one character with basic structured attributes and a
    natural-language backstory.
-   Configure one AI provider through a documented adapter.
-   Generate a campaign opening.
-   Submit free-form actions and receive contextual narration.
-   Persist messages and campaign metadata.
-   Resume after refresh.
-   Export and import a campaign backup.
-   Handle AI errors without losing existing local data.

The MVP does not need full combat, mastery evolution or world
simulation. Interfaces and data contracts should anticipate these later
modules without implementing speculative complexity prematurely.

## 9. Functional acceptance criteria

-   Campaign A and Campaign B remain isolated.
-   A page refresh does not erase saved campaigns.
-   A player can create a character and start a story.
-   An AI response is validated before being displayed as structured
    application data.
-   An invalid AI response cannot mutate campaign state.
-   Provider failure preserves the player's submitted action and
    existing campaign.
-   Campaign export can be imported into a fresh application instance.
-   No API secret is hard-coded in the repository or production bundle.

## 10. Product risks

  -----------------------------------------------------------------------
  Risk                                Mitigation
  ----------------------------------- -----------------------------------
  Narrative contradictions            Structured campaign facts, event
                                      history and relevant context
                                      retrieval

  Overpowered custom abilities        Explicit mechanics, resource costs,
                                      risk and approval/validation

  Arbitrary world escalation          Causal event proposals and
                                      simulation validation

  Token cost/context overflow         Context builder, summaries and
                                      selective retrieval

  Browser data loss                   Export/import, snapshots and
                                      recovery

  API key exposure                    Clear BYOK warning;
                                      provider-specific secure auth where
                                      supported

  Rules ambiguity                     Ruleset adapter and explicit
                                      homebrew tagging

  AI response drift                   Strict schemas, prompt versions and
                                      scenario tests
  -----------------------------------------------------------------------

## 11. Licensing and content policy

Choose and document a specific rules reference before implementing
detailed mechanics. If using D&D SRD material, verify the current SRD
version, license terms and attribution requirements from official
sources. Do not assume that all D&D settings, artwork, names,
characters, monsters or sourcebook content is freely reusable. Keep
original homebrew content distinct from SRD-derived content.

## 12. Definition of done

A feature is complete only when: - Its module responsibility is clear. -
Types and runtime validation are defined where data crosses trust
boundaries. - Unit/integration tests cover expected and failure cases. -
State changes are validated and persisted safely. - UI loading, empty
and error states are handled. - Documentation is updated. - No unrelated
modules are coupled unnecessarily.
