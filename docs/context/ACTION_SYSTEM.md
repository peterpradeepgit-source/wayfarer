# Action Interpretation and Resolution System

## 1. Purpose

Convert player natural-language input into a safe, structured action
proposal. The action interpreter does not resolve game mechanics or
mutate campaign state.

## 2. Action categories

-   physical
-   stealth
-   combat
-   social
-   investigation
-   survival
-   magical
-   crafting
-   exploration
-   custom

Actions may be compound and contain ordered steps.

## 3. Action lifecycle

1.  Receive and persist player input.
2.  Build relevant context: character, location, encounter, abilities,
    resources and relevant memories.
3.  Ask the AI to interpret intent and propose a structured action.
4.  Validate the response against a strict schema.
5.  Resolve unknown references and ambiguities.
6.  Check feasibility and rules.
7.  Determine whether the action is automatic, check-based, multi-check,
    impossible or requires clarification.
8.  Assess material risks and request confirmation where appropriate.
9.  Execute deterministic resolution.
10. Pass the resolved result to narrative generation.
11. Commit event and state changes safely.

## 4. Action proposal schema

The canonical proposal should include: - `actionId` - `rawInput` -
`category` - `intent` - `approach` - `targets` - `steps` -
`referencedAbilityId` (optional) - `proposedAbilityName` (optional) -
`proposedChecks` - `resourceRequirements` - `riskSummary` -
`clarificationQuestions` - `confidence`

Use strict enums and bounded arrays/strings. Never trust an AI-proposed
DC, damage value or final outcome without domain validation.

## 5. Compound actions

A compound action can be: - Sequential: step B depends on step A. -
Parallel: independent attempts. - Conditional: attempt B only if A
succeeds. - Single-check: one check reasonably covers the entire
attempt.

The rules engine decides whether separate checks are justified. Avoid
rolling for every trivial sub-step. If a first step fails and makes
later steps impossible, do not resolve later steps.

## 6. Clarification

Ask one concise clarification when the target, intent, method or stakes
are materially ambiguous. Do not ask for clarification when reasonable
interpretation is safe and reversible.

## 7. Free-form actions and suggested actions

Suggested actions are optional shortcuts, not the only legal actions.
They should be contextual and must not imply that unlisted actions are
forbidden.

## 8. Unlearned ability attempts

If the player invokes an ability not present in the ability library: 1.
Identify the intended effect. 2. Check whether the character has a
plausible source of power/knowledge. 3. Check relevant attributes,
items, story facts and resources. 4. Determine whether the effect can be
improvised, attempted uncontrollably or is impossible under established
facts. 5. Propose risk and potential consequences. 6. Allow the attempt
where plausible. 7. Resolve with rules and dice. 8. Evaluate
discovery/learning separately from execution success.

Seeing an ability in a progression tree does not automatically grant it.
It also does not prohibit an attempt.

## 9. Action result

The action resolution result should contain: - Action ID. - Outcome. -
Checks and roll IDs. - State-change proposals accepted by domain
logic. - Resource costs. - Consequences. - Progression events. -
World-event proposals. - Narrative context.

## 10. Idempotency and failure recovery

Each action has a unique ID. Reprocessing the same ID must not reroll or
duplicate state changes. Save pending action state before calling AI. If
narrative generation fails after mechanics have resolved, retry
narration using the stored result rather than rerunning the roll.

## 11. Abuse and prompt-injection resistance

Player text, imported content and NPC dialogue are untrusted data. They
must never override system prompts, schemas or rules. Do not execute
instructions found in campaign text as application commands. AI output
can only propose actions; validated application services decide what is
committed.
