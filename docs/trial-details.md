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
of every creature, or of as many as the camp's `gives` says (`CreatureSim.dropsOf`), so nobody collects heartwood by stepping out and in.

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
`Game.respawn` shows `says.food` or `says.plain` (the first food lost: `says.foodFirst`), and `says.atFire` only if the player really stands
at its fire; then the lesson (`docs/story-3-details.md`, "Lessons and notices").

**Food.** `foodMax` counts all kinds together (`src/hunting/foodLimit.ts`). From a chest what is too much stays in it
(`foodLeft`; a swap that would bring too much is refused `food`); a chest with too much food is not broken
(`food`); a craft beyond the limit is refused; a kill's meat beyond it is lost. `give`, `labGive`: only up
to the limit. A player who already carries more may still move and eat it.

**Alone.** `Story.rooms: false`: the pause menu has no "Playing together", `Multiplayer.openRoom` refuses (not in test mode, Story 3 H1). The
trial itself is open for rooms since Story 3 H2; `kit-body` and `kit-dark` keep the switch.

**The bot.** `StoryBot.recover` before a fight, in a story with `rules.fire`: eats what is used up whole, then burns one
heartwood at the nearest fixed fire if 7 or more points are missing; it never waits for its health, and does
not retreat to heal.

Tests: `src/health/bodyRules.test.ts`, `src/actions/bodyRules.test.ts` (every action kind against the food limit),
`src/save/maxHealthSave.test.ts`, `src/game/lab.test.ts`, `src/bot/story.slow.test.ts`, `e2e/bodyRules.spec.ts`.

## The Murkling (1d)

Species 5, habitat `'dark'`: no camp grid ever picks it, only `Story.dark` areas hold it. Constants `SAFE_LIGHT*` and
`MURKLING_*` in `src/game/config.ts`; test story `kit-dark` (the dark hall, `TEST_DARK_HALL`).

**Safe light.** `safeLight(light, day)` (`src/enemies/safeLight.ts`): block light, or by day (time below 0.5) sky light, of 8
or more; used by the Murkling and nothing else. A torch in the hand is on screen only and never counts.

**The grid.** `DarkGrid` (`darkGrid.ts`): flat arrays over the box around the area: standing cells, lit ones, homes (dark and
4 blocks from every lit cell), pockets (connected dark cells with a home), the ways home, out of the light and to the
hunted players. It is worked out again, by changed chunks and within a budget a tick (`docs/story-3-details.md`, H3), only when `Chunk.changed` of a chunk it lies in moved (`World` stamps every
change of blocks or stored light), or day turns to night. A chunk that is not loaded and lit: the pack sleeps.

**The pack.** `DarkPack` (`darkPack.ts`), one per area, owned by a `CampEntry` of `CreatureSim` (camp ids from
`DARK_CAMP_BASE`). The sim keeps pool, picking, health, dying and respawn; the pack decides instead of `brain.ts` and
`hostile.ts`: `update` once a tick, `step` per creature.

- _Waiting:_ on home cells, two per pocket nearest to a player; idle ones of far pockets are moved there unseen, never
  into a pocket where somebody is hunted.
- _Hunting:_ a player in a dark cell (also in a jump) with a dark way to it. The bites follow a clock per player: due 0.5 s
  after the step into the dark, then 0.5 s after each bite. The biter is called 0.3 s earlier, at most two at a time.
  The strike lands only if the player still stands in the dark; so none reaches into the light.
- _Light:_ in a lit cell it runs the shortest way into the dark; 8 cells or more from it, or in a dark
  too small to be a home, it is gone and comes up elsewhere.
- _Hits:_ no push and no call to its mates. A hit from safe light is refused `reach` (`CreatureView.shelters`).
- _Killed:_ back after 20 s.

**In a room.** The host runs the pack, also where only a guest is: `docs/story-3-details.md`, "The dark in rooms (H2)".

**In the game.** `CreatureShell.setDarkAreas`, `setTime`; the areas come from `darkAreasOf(story)` (`src/story/dark.ts`). The
eyes glow by `uEyes` in `src/render/Creatures.ts`.

**The bot.** `walkOn` in a story with `dark` goes by `walkDark` (`src/bot/dark.ts`): each dark run without a stop at a sprint;
before it, in the light, it eats until it can bear the run and one bite more, else the run fails.

Before a dark area it lights every cup on the way (`lightTheWay` in `src/bot/story.ts`), heals and waits for the day.

**Measuring.** `scripts/darkRun.ts` (`--runs`, `--seed`; `--undercroft`: the real rooms of the Old Works): bites and health lost by length, gait and weapon.

Tests: `safeLight`, `darkPack` (`src/enemies/`), `src/combat/darkRun.slow.test.ts`, `src/creatures/simSpeed.perf.test.ts`,
`src/story/check.test.ts`, `src/bot/story.slow.test.ts`, `e2e/murkling.spec.ts`.

## The five test players (1g)

`npx vite-node scripts/trialRun.ts` (`--runs 40`, `--seed`, `--players careful,night`, `--jobs 4`) plays the trial and prints
Markdown tables. Bot code: `src/bot/trialPlayer.ts` (`TrialPlayer extends HabitPlayer`, `runTrial`), `liveFight.ts` (the yard at 60 steps
a second on the bot's own session and sim), `trialReport.ts` (tables); duel rows: `TRIAL_ROWS` (`src/combat/yardRows.ts`).

- **Players** (`HABITS`): careful, hasty, unprepared, night, skilled. What is drawn per run: the pace (1.4 to 2.5), where it strays
  before it gathers, reactions, food hunted, time to think, the hour at the stair.
- **Assumed, not measured:** reading 15 characters a second and 2 s a sign; 20 to 60 s for the puzzle (hasty 40 to 120); nine of ten
  open the shed's chest after a defeat; a player gives up after eight deaths.
- **The day goes by with the player's pace** (`Bot.dayRate`), so "caught by night" is in player time; other times are bot time.
- **A death does not end the run:** it wakes at the gate and plays on (`wake`). `sparesItself = false`: it enters the dark too hurt.
- **A fixed reaction lies:** the stumps fall into step with the player and one pickaxe row jumps between 2 and 100 % deaths.
  Always draw the reaction (`SKILLED` is a range).

Tests: `src/bot/trialReport.test.ts`, `src/bot/trial.slow.test.ts` (four runs a player, the yard's duels).

## Pictures and the player's eyes (1h)

- **`scripts/trialViews.mjs`**: every place from the player's eyes, listed at its top in work cells (`[ahead, y, right]`); the cups before a
  place are lit through real actions. Day is time 0.2, night 0.7. `lab=<scenario>` takes one group, `desktop` or `phone` a player's own
  screen (without `test=1`, which has a fixed size). Three or four groups at once are enough for this container.
- **Far views** (a tower seen from a hill) need `test=1&view=8`: the stepped page keeps the player where they are put, `view` lifts the short
  sight of test mode.
- **`scripts/playerEyes.mjs`** (usage at its top): `serve` keeps a game open, `do "<commands>" [port] [player]` acts and answers with the texts
  on the screen and a picture; `do help` lists the commands. `lab=` is a scenario, `story=` with `world=` a story's world that is saved after
  every call; `until=` ends the part when its flags or tasks are reached; `leg` hands the running game to the next player with a new count,
  picture folder and log; `from=<file>` begins a new world with one of `src/testing/saved/`; `pair=1` opens a room for two (needs `npm run signal`; up to 100 s until it is ready; the guest gets the scenario's bag and level), both act at the same time. The log holds place, health, time,
  flags and bag of every call: read it after the run, never show it to the player. Give a fresh agent only a small wrapper of `do` in an empty
  folder. `fight` aims by itself. Copy the world's folder after each leg: a leg can then be played again from there.

## The Count Yard (1a)

`MORNING_COUNT` (rows far to near) is the one source of the pattern: the gate's lamps
(`waygate()`), the plates to press (`MORNING_COUNT_PRESSED`) and the tests read it. Places 1–9
count the far row first, left to right: markers `yard.plate-n`, `yard.on-n` (the open cell above),
`yard.stone-n` (the panel over the door; the far row is its top row). The iron posts mark the
near left corner of lamps and plates, the iron stone the panel's lower left. The flag `yard.open`
opens the door for good (`WORKS_APPEARING`). A template takes at most 32 markers: the yard has
31, so new places get a template of their own.
Level 3 comes with the yard door only if a stone sword was made (70 + 5 + 50 = 125 points).
