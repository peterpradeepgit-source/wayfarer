# Game Rules and Resolution Specification

## 1. Rules philosophy

Use a defined D&D rules reference as the baseline and add clearly
labelled homebrew mechanics for unrestricted actions, custom abilities,
mastery and world simulation.

Do not attempt to reproduce every rule in the first release. Implement a
narrow, internally consistent rules subset, then expand it through
tested modules.

Before detailed implementation, select the target rules reference and
verify its current official SRD and license. Store the ruleset
identifier/version on each campaign.

## 2. Ruleset adapter

Define a ruleset interface so that calculations are not hard-coded
throughout UI components.

A ruleset adapter should expose: - Ability modifier calculation. -
Proficiency bonus calculation. - Skill/ability check rules. - Saving
throw rules. - Advantage/disadvantage behavior. - Attack resolution. -
Damage and critical rules. - Resource/action economy. - Level
progression where implemented. - Conditions and duration rules.

Homebrew mechanics should extend or wrap the selected ruleset
explicitly, not silently alter official mechanics.

## 3. Core attributes

Support the six conventional ability scores: - Strength - Dexterity -
Constitution - Intelligence - Wisdom - Charisma

Store ability scores as integers and calculate modifiers through the
ruleset adapter. Do not duplicate derived modifiers as independently
editable authoritative values unless a specific ruleset requires a
stored override.

## 4. Checks

A check proposal contains: - Check type. - Governing ability. - Optional
skill/tool proficiency. - Target DC or a request for the rules engine to
determine it. - Advantage/disadvantage state. - Situational modifier
proposals with sources. - Stakes and possible failure outcomes.

The AI may identify a likely check, but the rules engine validates the
skill, proficiency, stacking and final calculation.

## 5. Difficulty classes

Use ruleset-defined DC guidance. For homebrew situations, define a
documented difficulty scale and ensure DCs are not chosen arbitrarily by
the AI.

The DC should reflect task difficulty and circumstances, not the
character's current power alone. Do not automatically inflate every
challenge as the character levels.

## 6. Dice engine

The dice engine must: - Parse supported dice expressions safely. - Use
browser cryptographic randomness where available
(`crypto.getRandomValues`) for rolls. - Keep animation separate from the
generated result. - Support d4, d6, d8, d10, d12, d20 and d100 as
needed. - Support multiple dice and modifiers. - Support
advantage/disadvantage through ruleset logic. - Record individual die
results, expression, modifiers, total, DC and outcome. - Be testable
with an injected deterministic random source.

Never ask an AI model to generate a dice result.

## 7. Modifier model

Modifiers must record: - Source. - Target statistic/check. - Numeric or
categorical effect. - Duration. - Stacking group/rule. - Explanation. -
Origin (ruleset, item, condition, environment, homebrew or mastery).

Do not stack effects that the ruleset says do not stack. Situational
bonuses and penalties must have a reason visible in roll history.

## 8. Action feasibility

Do not block an action only because a corresponding ability is not
learned.

Evaluate: 1. Is the action physically/magically possible in this
campaign? 2. Does the character have relevant attributes or potential?
3. Are required materials/resources available? 4. Is there a plausible
method? 5. Can the action be attempted but not controlled? 6. Does it
require one or more checks? 7. Is clarification needed?

Actions that contradict established world facts may be rejected with an
explanation and alternatives. A player can still attempt high-risk
actions when plausible.

## 9. Outcome model

Use explicit outcomes: - `success` - `partial_success` - `failure` -
`critical_failure` (only where ruleset applies) -
`uncontrolled_success` - `extraordinary_success`

Do not treat natural 1 or natural 20 as universal automatic
failure/success for every check. Follow the selected ruleset.

Execution, control and consequences are separate dimensions. A character
can produce an effect but fail to control its size, target or collateral
impact.

## 10. Resources and state

Track at minimum: - Current/max HP. - Temporary HP if supported. - Hit
dice/resources where supported. - Spell slots or custom magical
resources. - Conditions. - Inventory/equipment. - Experience and
level. - In-game time.

Every state change must be calculated in domain logic and committed
transactionally.

## 11. Combat

Support two modes:

### Structured combat

Use initiative, turn order, actions, movement where relevant, attacks,
saving throws, damage, conditions and encounter completion.

### Narrative combat

Use a small number of meaningful checks for low-complexity or cinematic
encounters. Do not use narrative mode to bypass significant tactical
stakes without an explicit resolution model.

Mode selection should be based on encounter complexity and stakes. AI
may recommend a mode but the application validates the choice.

## 12. Custom abilities and homebrew

A custom ability definition must specify: - Name and description. -
Ability type. - Action category. - Activation/action cost. -
Range/targets. - Duration. - Resource cost. - Required check/save/attack
where applicable. - Effect. - Limits and failure modes. - Prerequisites
or discovery conditions. - Source and homebrew status.

The ability must not grant undefined unlimited effects. If the player
describes an effect that is too broad, the system should ask for
clarification or propose bounded versions.

## 13. Failure and backlash

Backlash should be proportionate to established risk and stakes.
Potential types include: - HP damage. - Resource loss. - Condition or
exhaustion. - Lost opportunity. - Enemy awareness. - Social or faction
consequence. - Environmental damage. - Magical instability. - Long-term
world attention.

The consequence engine calculates mechanical costs. AI narrates them.
Not every failure should cause damage, and not every extraordinary
success should summon a cosmic enemy.

## 14. Transparency

Show: - Action/check type. - Dice expression and individual results. -
Modifiers and sources. - DC where applicable. - Total. - Outcome. -
Mechanical consequences. - Any homebrew rule used.

Maintain a ruleset version and identify homebrew content in the
character sheet and event history.
