# Story 1a report – story kit additions

Plan: `docs/story-1-plan.md` (part Story 1a: AC1.1–AC1.9, steps 1–8). Branch
`claude/blissful-wozniak-8160ph` (the session's branch), started from `main` after the
Story 1 plan (pull request #82). No story content was built: `docs/story-1-content.md` was
not read (it belongs to Story 1b).

## Nightly state found at the start

Issue "Nightly status" (#70): gate green, no failing test; the quarantine candidates are
the old ones the plan classified, nothing new. Latest `perf-run` issue: #37 (all green).

## What was built

- **Docs room (step 1):** "Story worlds" and "The bot" moved from `src/story/CLAUDE.md` to
  `docs/story-internals.md`; "Loot", "The radar" and "Dark breaks" from `src/bot/CLAUDE.md`
  to `docs/bot-details.md`; "Lab worlds (in the shell)" and "Dev tools (Lab 1b)" from
  `src/scenarios/CLAUDE.md` to `docs/lab-details.md`. Pure moves, a pointer left each.
- **Notices (`say`):** `Trigger.say?` (1–`STORY_SAY_MAX` 80 printable characters);
  `StoryStep.said` lists the texts of triggers that fired and changed a flag; the session's
  `onFlags(flags, changes, fired, said)`; `Game` shows the last on the notice line
  (`.pickup-notice`, `NOTICE_MS`). `checkStory` checks the text. `StoryBotRun.said`.
- **`blockAt`:** the leaf `{ blockAt: cell | marker, block }`; the optional
  `ConditionContext.blocks` reader (`src/story/blockLookup.ts`: null for an unloaded chunk
  or an unknown marker, which never holds); `refCell` in `layout.ts` (signs use it too).
  Refused in map rules (`checkLayers`), camps' `while`, marks' `reveal` and areas'
  `protect`; `checkStory` checks the marker and that the block is placeable. Bot skill
  `putBlock`.
- **Story chests:** `Story.chests?` (`src/story/chests.ts`: `StoryChestIndex`,
  `chestContents`; at most `STORY_CHESTS_MAX` 16). `TerrainV5.lootAt` answers a story
  chest's cell first, then the base's loot; the saved chest state takes over once changed.
  `checkStory`: count, ids, marker, a chest block after stamping, 1–27 stacks within stack
  sizes, item ids, one chest per cell. Bot: `takeFromChest` before `obtain`.
- **Story camps in the bot:** `Bot.syncStoryCamps` (start and every flag change, through
  `Session.conditionContext()` and `storyCampsHolding`); `hostileCampsNear` and the hunt's
  camp search list the sim's story camps. `checkStory` refuses a `hunt` task without a story
  camp of its species while `naturalCamps` is false.
- **Scenario flags:** `Scenario.flags?`, set through `labSetFlags` (`src/game/lab.ts`)
  after the camps; `scenarioFlagErrors` in the registry test.
- **Test story `kit-extras`** ("Test story: extras") with the template `TEST_SOCKET`; its
  terrain checksum 811171517 is pinned. Scenarios `socket`, `story-chest`, `story-fight`
  (18 scenarios now). `scripts/kitExtrasSite.ts` chose the camp's site.
- **Docs:** `docs/story-kit.md` sections per tool and the worked example `KIT_EXTRAS`;
  nested files and the status row.

## Acceptance criteria

- **AC1.1** Docs room first (step 1 commit); touched nested files at the end: story 6 811,
  templates 5 828, scenarios 4 393, bot 6 185 bytes (all ≤ 7 400); root 23 298 (≤ 24 000);
  `npm run docs:budget` passes.
- **AC1.2** `e2e/storyTools.spec.ts` (kit-extras with `save=1`: the notice shows when the
  socket is filled, not after the reload); `check.test.ts` refuses a long text.
- **AC1.3** `conditions.test.ts`, `catalogue.test.ts`, `check.test.ts`,
  `storySession.test.ts` (fires on place, not before); perf below.
- **AC1.4** `chests.test.ts` (slot order, a change is stored, refusals), `check.test.ts`;
  the spec takes the item, reloads and finds the chest changed.
- **AC1.5** `src/bot/story.test.ts`: the sim holds the camp while its `while` holds and not
  after; the hunt-without-camp refusal.
- **AC1.6** `registry.test.ts` refuses an unsettable flag; the spec opens `story-fight`
  with its flags and the camp.
- **AC1.7** `src/bot/story.slow.test.ts`: kit-extras completes (tasks 1000–1003, flags,
  `blockAt` 1, `chest` 2, both notices, light 0); every earlier story completes.
- **AC1.8** `e2e/lab.spec.ts` opens all 18 scenarios (below 20: no split);
  `storyTools`, `lab`, `devPanel`, `labTouch` passed `--repeat-each 3` (90 runs).
- **AC1.9** `docs/story-kit.md` documents the five tools; `checkStory` passes on every
  entry with no warning.

## Feel values chosen (constants in `src/game/config.ts`)

`STORY_SAY_MAX` 80 and `STORY_CHESTS_MAX` 16 (the plan's values). The notice shows for the
existing `NOTICE_MS`. No device test added.

## Decisions and deviations

- **Several notices in one step:** the last one wins on the single notice line (a queue
  would be new UI; the plan allowed the session's choice). `said` lists all of them.
- **`blockAt` refused in `protect` and marks too**, not only in camps: both are evaluated
  without a block reader in places (the map, protection checks on every edit); the rule
  "only triggers and signs" is simpler to state and check.
- **The map's chest places** (`hasChests`) now also need `hasPlaces`: a story world's
  story chests made `lootAt` defined for generator 5 and would otherwise have shown chest
  places of a world without loot sites.
- **`avoidHostile` is off in story worlds:** the adventure rule (keep away from hostile
  camps outside chapter 7) read the story task as unknown and refused the hunt; a story's
  camps are where the story wants the player.
- **`hostileCampsNear` lists natural hostile grid camps only with natural camps:** the bot
  walked to camps the world does not have when `naturalCamps` is false.
- **`holdWeapon` prefers a sword** (iron, stone, antler spear, then a tool): the bot fought
  bare-handed with the story chest's sword in the bar. The adventure bot slow tests
  (`bot`, `botV3`, `botLoot`) pass unchanged.
- **`play()` starts with `pass(0)`:** a trigger that holds at the start (kit-templates'
  `in-yard`) never fired before the first task, and `runStoryBot('kit-templates')` failed
  on `main` ("trigger in-yard held but in.yard is not set"); `main`'s slow test did not
  run that story. The new AC1.7 test runs every earlier story.
- **Bot numbers of the earlier test stories** (bot time, actions, solved) are unchanged
  against `main` (kit-flags 251.4 s, kit-zones 26.4 s, kit-signs 1.3 s, kit-all 12.2 s);
  kit-extras takes 26.9 s, 18 actions.
- **Steps 4, 5 and part of 7 in one commit:** the story chest, the bot's camps and the test
  story that proves them were only testable together.
- **`labSetFlags`** (plural) beside `labSetFlag`: one call for a scenario's list.
- **`story-chest` stands diagonally** before the chest: due north would look due south,
  yaw ±π, which the lab spec's yaw comparison cannot pin.

## Measured

`npm run test:perf -- src/story`: `story.step` 0.0102 ms (limit 0.05, with 16 `blockAt`
leaves); `gen.v5-vs-base` 0.308 ms (limit 0.345, 1.2 × the base).

## Browser specs run in this container

`storyTools`, `lab`, `devPanel`, `labTouch` (`--repeat-each 3`), `story`, `zones`,
`kitAll`, `storyMap`, `signs`, `radarPlaces`. The lab-screen references were regenerated
and looked at: unchanged (the new cards are further down the list).

## Known issues

None found.

## Hard rule 1

New names (`kit-extras`, "Test story: extras", the socket template, the notices) are
original and neutral; no asset was added.

## Suggestions for later parts

Story 1b can build on `kit-extras` for its chapter's socket, chest and fight; a notice
queue is worth a thought if a chapter fires two notices at once.

## For the Pi side

Nothing.
