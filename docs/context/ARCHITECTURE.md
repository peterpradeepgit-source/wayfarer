# Architecture --- Project Dungeon Master

**Status:** Baseline architecture\
**Architecture style:** Local-first modular monolith

## 1. Overview

The application runs in the browser as a React PWA. Deterministic game
logic, action orchestration and local persistence run on the client. AI
generation is an external service accessed through a provider adapter.

No application backend is required for the first release. Do not add one
unless a concrete requirement---such as secure shared credentials, cloud
sync, multiplayer or server-side provider access---justifies it.

## 2. High-level components

1.  Presentation: React routes and UI components.
2.  Application orchestration: coordinates user actions and domain
    services.
3.  AI integration: provider adapters, prompt templates, context builder
    and response validation.
4.  Action interpretation: converts natural language into structured
    proposals.
5.  Rules engine: dice, checks, combat, resources and ruleset-specific
    calculations.
6.  Progression engine: learning, mastery and ability evolution.
7.  Consequence engine: failure, costs, backlash and conditions.
8.  World simulation: factions, NPCs, background events and world
    reactions.
9.  Persistence: Dexie repositories, transactions, migrations, snapshots
    and export/import.

## 3. Dependency direction

Use a dependency direction that prevents domain logic from depending on
React or a specific AI vendor.

-   UI may call application services.
-   Application services may call domain engines and repositories.
-   Domain engines may depend on domain types and pure utilities.
-   AI adapters implement an application-defined interface.
-   Domain engines must not import provider SDKs, React, Zustand or
    Dexie.
-   Repositories implement persistence interfaces used by application
    services.
-   AI output is untrusted input and must be parsed/validated before
    domain use.

Prefer dependency injection at application composition boundaries rather
than global singletons scattered throughout the code.

## 4. Suggested source structure

``` text
src/
  app/
    router/
    providers/
    composition/
    store/
  components/
    common/
    story/
    dice/
    character/
    inventory/
    abilities/
    journal/
  features/
    campaigns/
    character-creation/
    gameplay/
    settings/
  application/
    services/
    use-cases/
    ports/
  domain/
    shared/
    campaign/
    character/
    action/
    rules/
    combat/
    ability/
    progression/
    consequence/
    world/
  infrastructure/
    database/
      dexie/
      repositories/
      migrations/
      export-import/
    ai/
      providers/
      prompts/
      schemas/
      context/
  tests/
```

Keep modules cohesive. Do not create empty directories for every future
feature if doing so adds no value; introduce modules as their first
implementation begins.

## 5. State management

Use Zustand only for transient UI/application state such as: - Active
route or selected panel. - Current input draft. - Loading state. -
Current unsaved interaction state. - Selected campaign ID. - Temporary
modal state.

Persisted campaign data belongs in IndexedDB, accessed through
repositories. Do not mirror the entire database into Zustand.

## 6. Persistence architecture

Use Dexie over IndexedDB.

Repository interfaces should hide Dexie details from application/domain
logic. Use transactions for related state changes. Add versioned
migrations. Campaign exports must include a schema version and validate
every imported record.

Use snapshots to accelerate recovery and retain an append-only
event/audit history for meaningful state changes. Do not rely on
replaying every UI message to reconstruct the entire campaign.

## 7. Turn orchestration

Implement a `TurnCoordinator` application service. A turn should be
represented by a unique action/turn ID and progress through explicit
states, for example:

`received -> interpreting -> awaiting_confirmation -> resolving -> narrating -> committing -> completed`

Error states should be explicit. A failed AI call must not partially
commit a turn. Retrying must not resolve the same action twice.

Recommended sequence: 1. Save the player's submitted action as pending.
2. Build a minimal, relevant context snapshot. 3. Request an action
interpretation. 4. Validate the interpretation. 5. Resolve ambiguities
or request confirmation for high-risk actions. 6. Run deterministic
rules and dice locally. 7. Generate validated consequence/world
proposals if required. 8. Apply approved state changes in a database
transaction. 9. Request narrative based on the committed outcome. 10.
Persist the narrative and mark the turn complete.

If narrative generation fails after mechanics are resolved, preserve the
resolved state and allow narration to be retried without rerolling.

## 8. AI provider architecture

Define a provider port independent of vendor SDKs. Each provider adapter
owns: - Authentication/configuration. - Request serialization. - Model
selection. - Structured output support. - Provider-specific error
mapping. - Usage metadata where available.

Do not assume consumer subscriptions grant general API access. Do not
collect provider passwords. Document that browser-based API keys can be
exposed to browser extensions, compromised devices or malicious scripts.
Keep secrets out of source control and logs.

## 9. PWA and offline behavior

The PWA should support: - Loading the application shell while offline
after installation. - Reading locally saved campaigns offline. - Editing
local notes or character information where supported. - Clear indication
that AI storytelling requires network/provider access.

Do not claim fully offline AI functionality unless a local model is
deliberately implemented later.

## 10. Security and trust boundaries

Treat all AI output, user text, imported files and campaign dialogue as
untrusted data.

-   Validate with Zod at boundaries.
-   Never execute AI-provided code.
-   Never treat NPC dialogue or campaign text as system instructions.
-   AI cannot directly write authoritative state.
-   Validate imported campaign ownership and references.
-   Enforce reasonable input and output size limits.
-   Avoid logging credentials or sensitive user content.
-   Use allowlisted mechanics and explicit schemas for custom abilities.

## 11. Error handling

Create typed application errors for: - Provider unavailable. -
Authentication failure. - Rate limit. - Invalid AI response. - Database
failure. - Invalid campaign import. - Invalid state transition. - Rules
validation failure.

Preserve pending user input on recoverable failures. Show actionable
error messages without exposing raw secrets or stack traces.

## 12. Architecture decisions

-   Modular monolith rather than microservices.
-   Local-first rather than mandatory account/backend.
-   IndexedDB rather than localStorage for structured campaign data.
-   Pure deterministic domain functions for rules.
-   AI adapter abstraction to avoid vendor lock-in.
-   Explicit event records and snapshots for audit/recovery.
-   No multiplayer or cloud sync in MVP.
