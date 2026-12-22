# Trial 1 details (rules of Story 3 that do not fit `src/story/story3/CLAUDE.md`)

## The closed ground (1b)

**Data.** `StoryCamp.ground` names an area; `storyCampsHolding` passes its cell boxes on as
`Camp.ground` (`CreatureGround`, `src/creatures/ground.ts`). `StoryCamp.height: 'marker'` becomes
`Camp.floorY`: the search for standing cells starts there and takes the nearest height (`standingNear`),
never the land's surface.

**The creatures** (`Creature.ground`). Every step goes through `canEnterGround`, every place (wander,
spawn, snap out of a block or water) through `standingInGround`. A player outside is never noticed; a target that steps
out ends the fight in the same tick (`giveUp`). A calm stump within `GROUND_BACK_OFF` (5) of a player
outside walks back to its camp, so none waits at the gate.

**Inside** means: a player who is a target (Adventure, health shown, alive) with the feet in the ground.
It is asked of the whole list of players. With `health=off` or in Creative nobody is ever inside, and the camp can
not be beaten; specs that fight there open with `animals=on&health=on` (`e2e/yard.ts`).

**Healing and return** (`CreatureSim.resetGrounds`, each tick). Nobody inside: the living are whole, the
dead lose their waiting time and stand again at the next refill (at most 250 ms after they fell over). While
someone is inside a dead one never returns (`due` is infinite).

**Beaten.** After a kill the session asks `CreatureSim.campDown(id)`; if every creature of the camp is dead
`StoryRunner.beatCamp` sets `camp.<id>.beaten`, the only writer of that flag. The camp then stops holding
(`storyCampsHolding` leaves it out); the sim keeps it as `leaving` until the last one has fallen over.
**Drops** come once: a kill gives nothing until the one that beats the camp, which gives the drops
of every creature (`CreatureSim.dropsOf`), so nobody collects heartwood by stepping out and in.

**Hits.** `applyHit` refuses a hit from feet outside the target's ground with `reach`.

Tests: `src/creatures/ground.test.ts`, `src/actions/closedGround.test.ts`, `src/net/storyNet.test.ts`,
`e2e/closedGround.spec.ts`.

## The fight rules (1b)

`Story.rules.toolDamage` (Story 3: 1): what a tool does to a hostile creature (`hitDamageOf`,
`src/hunting/attack.ts`); animals, swords, spear and the bare hand are unchanged. `stuckMs` (4000): `hostileRulesOf(rules)`
gives the sim `HostileRules`; with them a target out of the slam's height counts as not reached and a
hit does not restart the clock, so a player on a pillar is left after 4 s. Without rules (null) the brain
is exactly the adventure's. Set by `Game`, `HostSession` and the bot when the story's camps are synced.

## The yard duels (1b)

`DuelSpec.site: 'yard'` (with `health`, `rules`) plays on the generated Count Yard (`src/combat/yardWorld.ts`), one shared
world, a fresh sim per duel, no triggers. The player starts in the gateway and stays inside the ground; at a wall a
dodge goes along it (`wayInside`). Rows and bands: `src/combat/yardRows.ts`, checked by `yard.slow.test.ts`,
printed by `npx vite-node scripts/duelRun.ts --yard`.

## The bot (1b)

A `campBeaten` goal (`src/bot/story.ts`): it makes a stone sword if it has no weapon, walks into the
ground and fights with the common policy, never stepping out (`beatCamp` in `src/bot/fight.ts`).

## The body rules (1c)

Fields of `StoryRules` (`src/story/rules.ts`), each absent in the adventure, which then runs its old code path.
They hold in Adventure mode only. The test story is `kit-body` (a protected hearth, a food and a fuel chest).

**Full health.** `maxHealthOf(record, rules)` (`src/health/maxHealth.ts`) = 20 + `healthPerLevel` × (level − 1), at
most `HEALTH_CAP` (32, the save's limit). It replaces `HEALTH_MAX` wherever "full" is meant: eating,
regeneration, death, hearts, F3, the test tools, scenarios, the duels' styles and the bot. Levels are always the
adventure's. `filledAtLevelUp` fills a record whose level rose (sessions, after every progress step). `HealthBar`
draws a heart per four points; with more than five the class `wide` moves the row above the bar below 900 px width.

**The fed fire.** `rest` with `fire.fuel` in the hand goes to `feed` (`src/actions/apply.ts`): one piece is taken and
`Vitals.fed` starts; `regenerate` then hands out the missing points evenly over `healMs`, wherever the player
goes. Any damage ends it. Nothing is taken at full health (`fire: 'full'`), while one burns (`'burning'`) or while a
hostile targets the player (`'danger'`, the same test as a rest). Every use binds the waking place. Anything else in
the hand: a rest as before. The hint is said once per world, at the first use with fuel carried or just
burned (`StoryRunner.fireHint`, flag `fire.hint-said`).

**Death.** `applyDamage` with `rules.death`: all food goes (`foodLost`), and the player wakes with
`wakingHealth` = the lower of half of full (rounded down) and its health `historyMs` earlier, at least
`minHealth`. The history (`Vitals.past`, `src/health/deathCost.ts`) is a list of changes, never saved; after a load or a
death it starts anew and answers with its first mark until it is old enough, so dying twice never heals.
`Game.respawn` shows `says.food` or `says.plain`, and `says.atFire` only if the player really stands at its fire.

**Food.** `foodMax` counts all kinds together (`src/hunting/foodLimit.ts`). From a chest what is too much stays in it
(`foodLeft`; a swap that would bring too much is refused `food`); a chest with too much food is not broken
(`food`); a craft beyond the limit is refused; a kill's meat beyond it is lost. `give`, `labGive`: only up
to the limit. A player who already carries more may still move and eat it.

**Alone.** `Story.rooms: false`: the pause menu has no "Playing together", `Multiplayer.openRoom` refuses.

**The bot.** `StoryBot.recover` before a fight, in a story with `rules.fire`: eats what is used up whole, then burns one
heartwood at the nearest fixed fire if 7 or more points are missing; it never waits for its health, and does
not retreat to heal.

Tests: `src/health/bodyRules.test.ts`, `src/actions/bodyRules.test.ts` (every action kind against the food limit),
`src/save/maxHealthSave.test.ts`, `src/game/lab.test.ts`, `src/bot/story.slow.test.ts`, `e2e/bodyRules.spec.ts`.
