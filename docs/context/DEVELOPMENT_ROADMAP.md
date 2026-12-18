# Development Roadmap and Implementation Plan

## 1. Delivery strategy

Build a playable vertical slice first. Do not implement the full world
simulation before proving the character-to-action-to-narrative-to-save
loop.

Use short increments: 1. Define contracts. 2. Implement one module. 3.
Write tests. 4. Integrate. 5. Verify acceptance criteria. 6. Update
documentation.

## 2. Milestones

### M0 --- Foundation

-   Vite, React, TypeScript and strict compiler settings.
-   Tailwind.
-   Zustand.
-   Dexie and initial migration.
-   Zod.
-   Vitest and Playwright setup.
-   Routing and application shell.
-   PWA shell.
-   Static deployment.

Exit criteria: production build works, local database initializes, tests
run.

### M1 --- First playable story

-   Campaign library.
-   Campaign create/select.
-   Character creation wizard.
-   Character and backstory persistence.
-   AI provider interface.
-   One initial provider adapter.
-   Character refinement prompt.
-   Story screen.
-   Free-form action input.
-   Narrative generation.
-   Message persistence.
-   Resume after refresh.
-   Basic export/import.

Exit criteria: player can create a character, start a story, submit an
action and resume the campaign after refresh.

### M2 --- Deterministic rules foundation

-   Dice expression parser.
-   Random source abstraction.
-   Ability modifiers.
-   Skill proficiency.
-   Advantage/disadvantage.
-   DC resolution.
-   Roll history.
-   Character resources and HP.
-   Basic conditions.

Exit criteria: mechanics can be tested without an AI provider.

### M3 --- Action and custom ability system

-   Action interpreter.
-   Action schemas.
-   Compound action handling.
-   Feasibility validation.
-   Ability proposals.
-   Experimental ability attempts.
-   Learning decisions.
-   Backlash and partial outcomes.

Exit criteria: custom action is interpreted, validated, rolled and
resolved with auditable consequences.

### M4 --- Combat and progression

-   Structured encounter state.
-   Initiative and turn order.
-   Attacks, damage and conditions.
-   Narrative combat.
-   Ability mastery records.
-   Meaningful-use XP.
-   Diminishing returns.
-   Evolution branches.

Exit criteria: complete combat encounter and ability progression
scenarios pass.

### M5 --- World simulation

-   World entities.
-   Factions and agendas.
-   NPC relationships.
-   Awareness and disposition.
-   Player-triggered world events.
-   In-game-time background progression.
-   Consequence causality.
-   World memory and event history.

Exit criteria: a major player action changes persistent world state and
affects a later scene.

### M6 --- Release hardening

-   Campaign isolation tests.
-   Import/export migration tests.
-   Storage recovery.
-   Provider error handling.
-   AI scenario evaluation.
-   Accessibility and responsive UI.
-   Offline campaign reading.
-   Performance and token/context optimization.
-   Documentation and deployment.

Exit criteria: full sample campaign can be completed and resumed without
state corruption.

## 3. First sprint --- five working days

### Sprint objective

Create the foundation and first playable character/story workflow.

### Day 1: Foundation

-   Initialize project.
-   Configure TypeScript strict mode.
-   Configure Vite, Tailwind and routing.
-   Configure Zustand and Dexie.
-   Configure Zod and Vitest.
-   Add lint/format scripts.
-   Create app shell.

### Day 2: Persistence and campaigns

-   Create campaign schema and migration.
-   Implement campaign repository.
-   Implement campaign library.
-   Create and select campaigns.
-   Add persistence tests.

### Day 3: Character and AI

-   Create basic character schema.
-   Build character creation form.
-   Add backstory input.
-   Define AI provider interface.
-   Implement initial provider adapter.
-   Add character refinement prompt and response validation.

### Day 4: Story interface

-   Build narrative screen.
-   Add action input.
-   Implement campaign context builder.
-   Implement opening-story generation.
-   Implement action-to-narrative request.
-   Persist messages.

### Day 5: Integration

-   Test campaign isolation.
-   Test refresh/resume.
-   Test provider errors.
-   Add export/import baseline.
-   Add PWA shell.
-   Run production build and tests.
-   Deploy prototype.

## 4. Sprint 1 acceptance criteria

-   User can create two campaigns.
-   Each campaign has an independent character.
-   Character and backstory persist.
-   AI provider can be configured.
-   A campaign opening can be generated.
-   Player can submit a custom action.
-   AI returns a validated narrative response.
-   Messages persist.
-   Refresh restores the correct campaign.
-   Provider failure does not erase pending input or existing data.
-   Production build succeeds.

## 5. Backlog priorities

### P0 --- MVP

-   Application foundation.
-   Campaign and character persistence.
-   AI provider adapter.
-   Character creation.
-   Story interface.
-   Action input.
-   Structured AI responses.
-   Export/import.
-   Error handling.

### P1 --- Functional RPG

-   Dice engine.
-   Checks and modifiers.
-   HP/resources.
-   Custom actions.
-   Custom ability proposals.
-   Ability learning.
-   Backlash.
-   Combat.
-   Journal and quests.

### P2 --- Differentiating systems

-   Individual ability mastery.
-   Branching evolution.
-   Unlearned ability attempts.
-   Discovery events.
-   Factions and NPC agendas.
-   Hybrid world simulation.
-   Divine/cosmic consequences.

### P3 --- Future expansion

-   Additional providers and supported auth routes.
-   AI companions.
-   More ruleset adapters.
-   Advanced campaign tools.
-   Optional sync/backend.
-   Multiplayer research.
-   Optional local model support.

## 6. Testing strategy

### Unit tests

-   Dice parser and random source.
-   Modifiers and checks.
-   Ruleset calculations.
-   Damage and resources.
-   Action validation.
-   Ability learning.
-   Mastery XP and anti-farming.
-   Evolution prerequisites.
-   Consequence calculations.
-   World-event validation.

### Integration tests

-   Campaign create/load/switch.
-   Character creation and persistence.
-   AI response validation.
-   Action resolution.
-   Transaction rollback.
-   Export/import.
-   Background simulation checkpoint.
-   Retry/idempotency behavior.

### End-to-end tests

-   Create campaign and character.
-   Start story.
-   Submit action.
-   Receive narrative.
-   Refresh and resume.
-   Create another campaign and verify isolation.
-   Simulate provider failure and recover.

### AI scenario tests

Use fixed input/context fixtures and validate structured output and
consistency. Do not rely on exact prose matching. Test schema validity,
action interpretation, established-fact consistency, injection
resistance and consequence causality.

### Long-campaign tests

Run scripted campaigns with many events. Verify that completed quests,
dead NPCs, learned abilities, inventory, relationships and world events
remain consistent after memory summarization and reload.

## 7. Definition of done for every backlog item

-   Typed implementation.
-   Runtime validation at external boundaries.
-   Unit or integration tests.
-   Error and loading states where relevant.
-   No unauthorized state mutation.
-   Documentation updated.
-   Acceptance criteria demonstrated.
-   No unrelated scope added.

## 8. Delivery estimate

A rough solo-developer estimate for a usable, tested application is
8--13 full-time working weeks, with substantial uncertainty around AI
quality, rules coverage and world simulation. The first playable slice
should arrive much earlier. Treat estimates as planning ranges, not
commitments.

## 9. Recommended development discipline

-   Keep the main branch buildable.
-   Implement one vertical slice at a time.
-   Do not create speculative abstractions without a real use.
-   Do not let Codex rewrite unrelated modules.
-   Require tests before expanding game mechanics.
-   Keep prompts, schemas and ruleset versions documented.
-   Review every database migration.
-   Verify AI-generated code and dependency changes.
-   Keep the MVP scope narrow.
