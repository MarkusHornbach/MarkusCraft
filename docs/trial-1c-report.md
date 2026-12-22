# Trial 1c report: the body rules

Plan: `docs/trial-1-plan.md`, part 1c. Branch `claude/sleepy-pasteur-c43tiu`.

## What was built

- **Full health by level:** 20 + 2 a level (24 at level 3, 32 at level 7), filled at a level-up; up to eight hearts.
- **Save format 10:** health up to 32; formats 1 to 9 load and are written back as 10.
- **The fed fire:** heartwood in the hand used on a campfire is spent and heals to full in 15 s; a hit ends it.
- **Death costs:** the food, and half of full health or that of 60 s before, the lower, at least 6; three notices.
- **Six pieces of food** over every way in, with a notice.
- **Alone only:** `Story.rooms: false`: no "Playing together" in the pause menu, and no room can be opened.
- **The bot** eats, feeds a fire and no longer waits for its health in such a story.
- **Lab:** `fed-fire`, `story-death`, `food-limit`, in the neutral test story `kit-body`.
- **`mpMenus` AC7.14** is out of quarantine (below).
- How it works: `docs/trial-details.md`, "The body rules"; how to write it: `docs/story-kit.md`.

## Acceptance criteria

| AC    | Result | Where                                                                                                       |
| ----- | ------ | ----------------------------------------------------------------------------------------------------------- |
| AC3.1 | met    | `src/health/bodyRules.test.ts` (every health 60 s before at levels 1 to 7, and 11 whole deaths)             |
| AC3.2 | met    | `src/actions/bodyRules.test.ts` (every action kind from every mix of 0 to 6 pieces), `src/game/lab.test.ts` |
| AC3.3 | met    | the two `bodyRules.test.ts` and `e2e/bodyRules.spec.ts`                                                     |
| AC3.4 | met    | `src/save/maxHealthSave.test.ts` and the older save tests                                                   |
| AC3.5 | met    | `src/health`, `e2e/health.spec.ts`, `e2e/healthHud.spec.ts` and their references are unchanged              |
| AC3.6 | met    | `e2e/bodyRules.spec.ts`, reference `hearts-level-3.png` (looked at)                                         |

**The yard again** (`scripts/duelRun.ts --yard`, asked for by 1b): unchanged and inside its bands. Its rows already
fight with 22 health, now the real full health of level 2.

## `mpMenus` AC7.14: the cause

- **The reference was out of date.** `room-panel.png` still showed the font from before Test 2b gave every page the test
  font. Measured here: a clean run differed by 3 432 pixels (0.072) against the limit of 0.08, so anything small on
  top turned it red. With the old picture the limit could not tell a right panel from one without the guest's
  row (3 983 pixels). Both references were made again and looked at.
- **The guest loaded its world after the room was open,** which `e2e/CLAUDE.md` warns of: a slow load starves the
  heartbeat. This fits the 120 s wait that ran out in one nightly, but is not proven for it. The guest now loads first,
  and the third page is closed.
- 10 of 10 here after the change (30 to 33 s each); 10 of 10 in the nightly before it.

## Decisions and deviations

- **Levels are the adventure's table** in every story.
- **The history of health starts anew at a death,** with the waking health. Else a second death within a minute could
  heal. After a load it starts with the loaded health, since it is not saved: reloading before a death can only
  replace "60 s before" by the health at the load.
- **"An enemy near" means that a hostile creature targets the player,** as for a rest.
- **The healing goes on when the player walks away from the fire.** Only a hit ends it. A second piece is refused while
  one still heals.
- **At full health with heartwood in the hand nothing happens** but the binding of the waking place: no rest either.
- **"You wake at your fire." is added only if the player really wakes there,** not at the story's start.
- **Food that is too much:** from a chest the rest stays (plan). A swap that would bring too much, a craft and the breaking of a
  chest with too much food are refused; meat of a kill is lost, as the plan says for the seventh piece.
- **The notice texts for the limit and the fire** ("You can carry only 6 pieces of food", "The fire heals you", "The fire
  already heals you", "Not with an enemy near") are new: the storybook has none. The hint at the crosshair
  says "Feed the fire".
- **The fire's hint is a flag of the world** (`fire.hint-said`), so it is said once, over reloads too.
- **The trial's version is 3:** a world begun with 1b opens with the usual "updated" notice.
- **`kit-body`** is a new neutral test story, so tests and lab need no content of Story 3.

## Changed expectations of existing tests

- **The format number:** 9 → 10 (and 10 → 11 for "newer") in the save tests, `e2e/light.spec.ts`, `e2e/save.spec.ts`.
- **The range that comes with it:** the smallest refused health is 33 instead of 21 (`healthSave.test.ts`, `protocol.test.ts`).
- **Lists:** `story.test.ts`, `e2e/story.spec.ts` (one story more, the trial's version), `works.test.ts` (the trial's rules),
  `pipeline.test.ts` (counts per file), `registry.test.ts` (one more scenario that binds a fire).
- **References:** `room-panel.png`, `join-section.png` (above). Nothing of the Adventure, Story 1 or Story 2.

## The nightly at the start

The issue was for an older commit, so `nightly.yml` was dispatched on `main` (`8b99301`, run 51073286913): coverage,
brakes, perf and both quarantined tests (10 of 10) green, the suite with one red test. `mpHarden` AC14.3 (the
four-player soak) timed out at 246 s of its 240 s with no assertion failed; it took 213 s the night before and was
already listed as too long. It is unrelated to this part and is in quarantine with that cause.

## The first CI run

One red test, `combatReadout` AC3.3 (`readout-fight`): the hearts said "11 / 20" instead of "10 / 20". The cause is in the
test and older than this part: health comes back every 2 s of simulation time from whenever the page loaded, and
about one start in ten put a point between the loss and the picture. Shifting the start by 48 steps gave exactly CI's
result. The test now starts right after a point (both references unchanged, 20 of 20).

## Feel values chosen as constants

All from the plan: `STORY3_HEALTH_PER_LEVEL` 2, `STORY3_FIRE_HEAL_MS` 15 000, `STORY3_DEATH_HISTORY_MS` 60 000,
`STORY3_DEATH_MIN_HEALTH` 6, `STORY3_FOOD_MAX` 6. The bot's own: it feeds a fire from 7 missing points on.

## What a room will need

- The host already runs these rules for every member (health by level, death, fire, limit). No test covers that yet.
- A guest's screen is not told that a death took its food, that food stayed behind, what a fire did, or the
  hint: the messages carry none of it. `HealthBar` on a guest needs the story's rules, which it has.
- Who may feed a fire that heals another player is open.

## Known issues

- No performance numbers: the part adds one comparison per simulation step and no drawing beyond three more hearts.
- The bot has fed a fire only in `kit-body`; the trial has no fire yet.

## Suggestions for 1d

- Put a fixed fire near the yard: without one the trial's players have only the food they bring.
- `mpHarden` AC14.3 needs a split or fewer actions; more time alone would hide its growth.

## For the Pi side

Save format 10: the Pi's builds and its storage server need nothing changed, but worlds saved by this build cannot be
opened by an older one (they show as "Saved by a newer version"). The storage protocol and the build variables are unchanged.
