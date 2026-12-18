# AI Dungeon Master — Architecture

## Scope and trust boundary

This is a local-first, single-player PWA for one human-controlled hero. It follows the supplied baseline specs in `docs/context/`: solo play, multiple campaigns, hybrid structured/narrative rules, an event-driven world, D&D-inspired mechanics with clearly marked homebrew, and no initial backend. The current playable slice is intentionally smaller: campaign creation, a natural-language character concept, and a local story loop. The browser database stores structured records; Zustand holds only a small campaign-list UI cache. AI calls are optional and configured through a provider boundary. Prompts and responses are untrusted; the model cannot write game state.

```text
React UI → application use cases → action interpreter → rules / progression / consequences
                                                   ↘ provider port → DM narrative
validated result → Dexie repositories → IndexedDB
UI selection/drafts → Zustand
world tick ← committed campaign event
```

## Database schema (Dexie)

| Table | Primary key | Indexes | Purpose |
|---|---|---|---|
| campaigns | id | updatedAt, status | Campaign metadata, ruleset, current location and in-game clock |
| characters | id | campaignId | Hero identity, structured attributes, backstory and resources |
| messages | id | campaignId, createdAt | Persisted story and player action messages |
| rollHistory | id | campaignId, actionId, createdAt | Dice expression, die faces, applied modifiers, DC, total and outcome |
| storyEvents | id | campaignId, createdAt, type | Append-only record of meaningful state changes |
| worldEntities | id | campaignId, type | NPCs, factions, places and divine entities |
| providerSettings | id | — | Non-secret provider/model preferences; credentials are session-only |

The implementation persists campaigns, characters, messages and roll history in separate campaign-scoped tables and hydrates a view aggregate for the UI. Dexie version 2 adds roll history and migrates M1 numeric timestamps and character resource defaults. Expand with the `docs/context/DATA_MODEL.md` entities as their engines arrive. Imports must be versioned and schema-validated before a transaction; IndexedDB remains authoritative. Export is a portable versioned JSON envelope.

## Core type definitions

- `Campaign`: id, name, setting, status, ruleset ID/version (`dnd-srd-5.2.1` for new campaigns), characterId, currentScene, worldState, timestamps.
- `Character`: id, campaignId, name, concept/backstory, ancestry, class, background, level, attributes, skills, abilities, HP and inventory.
- `ConversationMessage`: id, campaignId, role, text, createdAt.
- `ProviderSettings`: provider kind, endpoint, model and non-secret preferences. Keep browser credentials session-only and warn that browser-held keys are exposed to the browser environment.
- `Ability`: id, name, kind, description, learned, mastery, progress, risk, tags.
- `PlayerAction`: rawText, category, intent, target, risk; interpretation is advisory until accepted by command validation.
- `GameEvent`: discriminated event union for scene, check, damage, ability, consequence and world changes.
- `RulesResult`: deterministic roll/check result, individual d20 faces, selected face, sourced modifiers, DC and success/failure. Natural 1/20 do not override an ability-check or saving-throw total.
- `NarrativeTurn`: scene prose, NPC dialogue and suggested actions; never contains an authoritative state patch.

Zod schemas define persisted/imported payloads and command inputs. TypeScript types are inferred from those schemas to keep runtime and compile-time contracts aligned.

## Module responsibilities

| Module | Responsibility |
|---|---|
| `src/ui` | Routes, shell, composition and UI presentation |
| `src/application` | `CampaignService`, `TurnCoordinator` turn lifecycle and orchestration |
| `src/features/characters` | Character creation concept prompts |
| `src/ai` | Provider interface, settings, OpenAI-compatible adapter, concept refinement, timeouts and response parsing |
| `src/engine/actions` | Categorize custom text into sequential steps and candidate checks; never mutates state |
| `src/engine/rules` | Cryptographic dice with injected test source, ability modifiers, skill/save proficiency, advantage cancellation, DC checks, sourced modifier stacking, outcome tiers, hit-point bounds and condition disadvantage |
| `src/engine/abilities` | Discovery, bounded homebrew proposals, learning, 5-stage mastery, anti-farming and branching evolution |
| `src/engine/combat` | Structured encounter state, initiative, crits/fumbles, defend, flee and enemy turns |
| `src/engine/consequences` | Proportionate backlash and condition consequences |
| `src/engine/world` | Setting seeding, causal faction/NPC/organization reactions and 4-hour in-game checkpoints |
| `src/data` | Dexie v5 database, campaign-isolated persistence, import/export and migrations |
| `src/state` | Zustand client cache and transient UI state |

## Routing plan

- `/` — campaign library and create/resume entry point.
- `/campaign/:campaignId/character` — character creation for a new campaign.
- `/campaign/:campaignId/play` — active story, action composer and campaign log.
- `/settings` — provider configuration and data controls.

Use small client-side route state for this slice; add React Router only when deep links or route guards become useful. Primary screens follow the provided product spec: campaign library, character creation, story, and settings. Character sheet, journal, quests and dice-focused presentation follow in later milestones.

## Development milestones

1. **M0 Foundation:** app shell, schemas, Dexie, Zustand, tests, PWA and campaign list (complete).
2. **M1 First playable story:** campaign library, character wizard/backstory, compatible provider interface with local fallback, opening/action narrative, persisted messages, resume, and versioned export/import (complete).
3. **M2 Rules core:** deterministic dice, modifiers, checks/saves, roll history, character HP and condition mechanics (complete).
4. **M3 Actions/abilities:** categories, compound action steps, pre-roll risk confirmation, bounded custom ability proposals, unlearned attempts, learning and backlash (complete).
5. **M4 Combat/progression:** structured encounters, mastery XP, anti-farming and branching evolution (complete).
6. **M5 World:** factions, NPC agendas, separate awareness/disposition/threat, causal events and 4-hour in-game checkpoints (complete).
7. **M6 Release hardening:** provider connection test, concept refinement, inventory/quests, migration and long-campaign verification, offline PWA cache (complete).

## Testing strategy

- Vitest unit tests for Zod contracts, action categorization, deterministic rules, progression and consequence calculations.
- Repository tests against fake IndexedDB for CRUD, transactions, import rejection and migrations.
- Use-case tests proving AI output cannot change authoritative state without a validated command.
- React Testing Library tests for character creation and the first story turn, including offline fallback.
- Browser provider errors and invalid narrative output tests; confirm player input remains available for retry.
- E2E smoke flows for create → play → reload → export/import once the workflow stabilizes.
- Keep rules deterministic by injecting a random source. Test invariants and boundaries, not generated narrative wording.

## State mutation policy

An application command validates input, interprets intent, resolves rules, computes consequences, appends events and commits a snapshot transactionally. AI output is displayed as narrative and candidate options only. Any future structured action proposal must pass the same schemas and rule engine as a player-entered action.
