# Ability Learning, Mastery and Evolution

## 1. Purpose

Allow characters to discover, learn and improve individual skills,
spells and special abilities through meaningful use, training, story
events and experimentation.

Mastery is separate from character level. A character can be highly
proficient in one ability while remaining inexperienced in another.

## 2. Ability lifecycle

An ability may move through: - proposed - experimental - learned -
mastered - dormant (optional) - rejected

Execution success and permanent learning are separate decisions.
Successfully performing an action once does not automatically mean the
character has learned a reusable ability.

## 3. Ability types

-   Skill: learned technique or proficiency.
-   Spell: defined magical effect with costs and limits.
-   Passive: persistent feature.
-   Trait: character quality or special property.
-   Special: homebrew ability that does not fit the other categories.

## 4. Ability definition

Every custom ability should contain: - Stable ID and campaign ID. -
Name, description and category. - Type and source. - Status. -
Mechanical effect. - Action economy/cost. - Range and targets. -
Duration. - Resource cost. - Check/save/attack details. - Limits and
failure modes. - Learning requirements. - Mastery progression. -
Evolution branches. - Version and audit history.

Mechanics must be bounded and validated. Avoid vague definitions such as
"unlimited control over fire."

## 5. Learning decisions

A successful attempt may produce: 1. A one-time action only. 2. A
temporary insight. 3. Discovery of a potential ability. 4. An
experimental ability that can be practiced. 5. A learned ability, if the
learning conditions are met.

Learning conditions may include repeated practice, a mentor, a suitable
resource, a story event, an innate capability or a specific discovery.
The rules engine applies the campaign's learning policy; AI only
proposes the discovery.

## 6. Mastery progression

Use five configurable stages: 1. Novice. 2. Apprentice. 3. Adept. 4.
Expert. 5. Master.

These are homebrew progression labels, not official D&D proficiency
ranks.

Mastery XP should be awarded for meaningful, relevant use. Factors may
include: - Difficulty. - Successful execution. - Novel application. -
High-stakes use. - Training or mentorship. - Overcoming a previous
limitation.

Failure can contribute to understanding or experimental knowledge, but
should not reward reckless repetition equally to successful meaningful
practice.

## 7. Anti-farming

Implement diminishing returns: - Repeating the same trivial action
provides little or no mastery XP. - Repeated use in an unchanged context
is discounted. - A use must meet minimum relevance/difficulty
criteria. - Training may have separate caps or resource costs. - The
progression engine records why XP was awarded.

Do not use arbitrary hidden penalties. Store progression decisions and
explanations.

## 8. Mastery benefits

Benefits can include: - Improved reliability on familiar tasks. - Access
to advanced applications. - Reduced resource cost where balanced. -
Additional range or duration. - New tactical options. - Reduced risk of
uncontrolled execution. - New evolution branches.

Do not simply add unlimited flat bonuses. Respect ruleset proficiency
and bounded homebrew design. Mastery may make routine actions automatic
when appropriate, while dangerous or novel situations still require
checks.

## 9. Evolution branches

Evolution is branching, not only linear. A player's usage style,
choices, training and story history can influence available branches.

Example:
`Spark Manipulation -> Flame Control -> Defensive Flame Barrier` or
`Spark Manipulation -> Flame Projection -> Inferno Wave`

A rare story-driven evolution such as Phoenix Awakening may require
extraordinary prerequisites and may carry major resource and world
consequences.

The AI proposes branches and flavour. The progression engine validates
prerequisites, balance, costs and eligibility.

## 10. Attempting unlearned abilities

Players may attempt plausible unlearned abilities. Evaluate: - Potential
and compatibility. - Knowledge and experience. - Available resources. -
Required control. - Scale of effect. - Environmental support. - Risk and
collateral damage.

The attempt may succeed, partially succeed, fail or succeed
uncontrollably. Do not guarantee the ability is learned after success.

## 11. Persistence and audit

Store: - Mastery XP and stage. - Successful/failed use counts. -
Meaningful-use records. - Training records. - Unlocked features. -
Evolution branches. - Discovery source. - Progression decision history.

All mastery updates must be deterministic application logic and
transactional with the associated event.
