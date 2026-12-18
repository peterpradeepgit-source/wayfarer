# Project Dungeon Master — Codex Context Pack

This folder contains the product specification, architecture, domain rules, system contracts, roadmap and next Codex implementation prompt.

## Files

1. PROJECT_SPEC.md — product scope and acceptance criteria.
2. ARCHITECTURE.md — module boundaries and application architecture.
3. GAME_RULES.md — rules engine and resolution principles.
4. ACTION_SYSTEM.md — natural-language action interpretation.
5. ABILITY_MASTERY.md — custom abilities, mastery and evolution.
6. WORLD_SIMULATION.md — hybrid world progression and consequences.
7. DATA_MODEL.md — database entities, persistence and migrations.
8. AI_PROMPTS.md — prompt contracts and validation.
9. DEVELOPMENT_ROADMAP.md — milestones, backlog and testing.
10. CODEX_NEXT_PROMPT.md — next prompt to give Codex.

## Recommended use

Place these files in the repository root (or put the specification files in `docs/` and adjust the Codex prompt's paths). Then give Codex the contents of `CODEX_NEXT_PROMPT.md`.

The prompt intentionally limits Codex to Sprint 1. Do not ask it to implement the entire game in one pass.
