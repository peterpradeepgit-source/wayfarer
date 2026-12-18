# Wayfarer — AI Dungeon Master

Local-first, text-based fantasy RPG foundation. The campaign library, character setup, story screen, and campaign records live in the browser. The built-in story mode works offline; a configurable OpenAI-compatible chat-completions endpoint can optionally provide narrative. A small service worker and web manifest provide installability and app-shell caching.

The story screen includes deterministic dice, ability/skill checks, saving throws, advantage handling, roll history, check-gated compound actions, custom ability discovery/learning/mastery/evolution, structured combat encounters, inventory/quests, and causal world simulation with in-game time checkpoints. New campaigns use the `dnd-srd-5.2.1` ruleset identifier. See [`NOTICE.md`](NOTICE.md) for SRD attribution and license details.

Character creation assigns the standard array using class recommendations, lets you swap every score, and applies the selected background’s ability increases. Species has no ability-score modifier in this ruleset.

## Run locally

```sh
npm install
npm run dev
```

Use `npm test` for Vitest and `npm run build` for the strict TypeScript production build.

## AI provider setup

Open **Settings** and enter an OpenAI-compatible base endpoint and model. API keys are optional for local endpoints. The key is kept in browser session storage; it is exposed to the browser and sent directly to the configured provider. Provider responses are parsed against a strict narrative schema. They cannot update game state. Leave the endpoint empty to use the state-free local story fallback. Browser access also depends on the provider's CORS policy.

## Project context

The supplied product and engineering specifications are preserved under [`docs/context/`](docs/context/README.md). [ARCHITECTURE.md](ARCHITECTURE.md) summarizes the module boundaries and milestone status, and [docs/ai-map.json](docs/ai-map.json) provides a compact codebase index.
