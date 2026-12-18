# Codex Prompt --- Architecture Documentation and Sprint 1 Implementation

You are working in the repository for Project Dungeon Master, a
local-first, text-based AI Dungeon Master PWA.

## Read first

Before making changes, read all of these files:

-   `PROJECT_SPEC.md`
-   `ARCHITECTURE.md`
-   `GAME_RULES.md`
-   `ACTION_SYSTEM.md`
-   `ABILITY_MASTERY.md`
-   `WORLD_SIMULATION.md`
-   `DATA_MODEL.md`
-   `AI_PROMPTS.md`
-   `DEVELOPMENT_ROADMAP.md`

Treat these documents as the product baseline. If the repository
contains conflicting existing decisions, report the conflict before
changing architecture.

## Confirmed decisions

-   Solo player with one human-controlled main character.
-   Multiple independent campaigns.
-   Hybrid world progression: player-triggered and in-game-time
    background events.
-   Hybrid combat: structured encounters and narrative resolution.
-   Hybrid rules: selected D&D rules reference plus explicitly labelled
    homebrew mechanics.
-   Text-first interface; animated dice are the primary gameplay visual.
-   Local-first PWA using IndexedDB/Dexie.
-   AI provider abstraction.
-   No backend in the initial release.

## Current task: Sprint 1 only

Do not implement the entire game. Implement the foundation and first
playable character-creation/storytelling workflow described in
`DEVELOPMENT_ROADMAP.md`.

### Step 1 --- Inspect repository

1.  Inspect existing files and package configuration.
2.  Identify what already exists.
3.  Do not overwrite working code without a reason.
4.  Report the proposed implementation sequence and any conflicts.
5.  Then proceed with the implementation.

### Step 2 --- Establish project foundation

Configure: - React - TypeScript strict mode - Vite - Tailwind CSS using
the version-compatible setup - Zustand - Dexie - Zod - Vitest - React
Router or an equally simple routing approach - PWA support when the
basic application is stable

Avoid unnecessary libraries.

### Step 3 --- Implement initial domain contracts

Implement typed models and runtime schemas for: - Campaign - Character -
CharacterStats - ConversationMessage - ProviderSettings (without
hard-coded secrets)

Use stable ID generation and ISO timestamps. Keep UI-specific state
separate from persisted domain state.

### Step 4 --- Implement persistence

Create: - Dexie database. - Initial schema version. - Campaign
repository. - Character repository. - Message repository. - Basic
migrations. - Campaign-scoped queries.

Test campaign isolation and refresh persistence.

### Step 5 --- Implement campaign and character screens

Build: - Campaign library. - Create campaign flow. - Character creation
wizard. - Character name, ancestry/species, class, background, ability
scores and backstory. - Character review and confirmation. - Campaign
story entry.

Do not implement every advanced D&D character option yet. Use a small,
clearly labelled initial rules subset.

### Step 6 --- Implement AI provider boundary

Create an application-owned provider interface and one initial provider
adapter.

Requirements: - Provider configuration must be user-supplied. - Never
hard-code API keys. - Never commit credentials. - Do not request
provider passwords. - Clearly warn that browser-held API keys are
exposed to the browser environment. - Handle authentication, CORS,
rate-limit, network and invalid-response errors. - Keep
provider-specific SDK/request details outside domain logic. - Validate
structured responses with Zod.

Before choosing a provider SDK or model, verify current official
provider documentation and compatibility. Do not assume consumer
subscriptions provide general API access.

### Step 7 --- Implement initial AI workflows

Implement separate prompt templates and schemas for: 1. Character
backstory refinement. 2. Campaign opening narrative. 3. Player action
interpretation or basic contextual narrative.

For this sprint, keep action interpretation intentionally limited. It
must not resolve dice, award abilities, change HP or mutate game state.

The AI should return narrative and suggested actions. Validate the
response before display.

### Step 8 --- Implement story interface

Build: - Narrative history. - Player action input. - Suggested action
chips/buttons. - Loading state. - Provider error state. -
Campaign/character status. - Persisted message history.

Allow the player to submit unrestricted text. Preserve the input if an
AI request fails.

### Step 9 --- Export/import baseline

Implement a versioned JSON campaign export/import for the current MVP
entities. Validate the package and references before importing. Never
silently overwrite an existing campaign.

### Step 10 --- Tests

Add tests for: - Database initialization. - Campaign create/list/load. -
Character persistence. - Campaign isolation. - Message persistence. - AI
response schema validation. - Provider error handling. -
Export/import. - Refresh/resume workflow where practical.

### Step 11 --- Verify

Run: - TypeScript type checking. - Linting if configured. -
Unit/integration tests. - Production build.

Fix failures caused by this implementation. Do not hide errors by
weakening TypeScript or deleting tests.

## Strict architectural rules

1.  AI must never directly mutate authoritative game state.
2.  No dice results are generated by AI.
3.  Do not implement combat, mastery, evolution or world simulation in
    Sprint 1.
4.  Do not introduce a backend.
5.  Do not store the entire persisted campaign database in Zustand.
6.  Do not put provider calls inside React components.
7.  Do not put database queries directly inside presentation components.
8.  Do not use `any` unless there is a documented, narrowly scoped
    reason.
9.  Do not create large speculative abstractions.
10. Keep changes focused and modular.

## Expected output

At completion, provide: 1. Summary of implemented features. 2. Final
project structure. 3. Database schema and migration details. 4. AI
provider configuration instructions. 5. Commands to install, run, test
and build. 6. Test results. 7. Known limitations. 8. Recommended next
sprint backlog.

If a requirement cannot be implemented reliably without a missing
decision or provider capability, explain the blocker rather than
fabricating a solution.
