# Story 3, first half, H11 report: the night at home and the ending

Plan: `docs/story-3-half-1-plan.md`, section 6, "H11". Branch `claude/story-3-half-1-h11`. Package 11 of 14 of the chain.

## In short

- The first half can be played from its first to its last minute, alone and for two: with the Tor key found, the home is haunted from the next dusk on; a home lit well enough lets one sleep, midnight comes once,
  a log goes into the bowl, and the morning brings the ending. The bot plays all of it.
- **The first dusk was harsh, as the owner feared, and is gentle now:** caught behind the house, 65 of 100 players died; now nobody does (section "The first dusk").
- Try it: `?lab=story-3-night` (dusk, one torch of the ring is missing), `?lab=story-3-key` (the afternoon before), `?lab=story-3` for the whole way. No save format change.

## What was built

How it works: `docs/story-3-details.md`, "The night at home and the ending".

1. The haunted box at Lowfire, its notice, the newest words, chapter 7 with its task and the book's ending. 2. The real ground with the finished house as a second ground for `homeRun`, and a new readout of the
   first dusk (`duskRun`). 3. Midnight and home stage 3 there. 4. The test that a chapter 8 can be added. 5. The bot sleeps at home and plays the whole half. 6. Lab scenario, browser test, the German walk.

## Acceptance criteria

| AC     | Result | Where                                                                                                                                                                       |
| ------ | ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC11.1 | met    | `src/story/story3/night.test.ts`: the bowl alone, one torch beside it, four torches: refused; eight in a ring and one beside: allowed. It took a change of the ruin (below) |
| AC11.2 | met    | section "Midnight"; `src/story/lowfire.slow.test.ts` keeps it                                                                                                               |
| AC11.3 | met    | `night.test.ts`: found by day, at dusk, by night, at midnight; the notice once in two days                                                                                  |
| AC11.4 | met    | `night.test.ts`: saved, decoded, opened with a chapter 8: record, book, flags and blocks as before, the new chapter is open and its task can be done                        |
| AC11.5 | met    | `src/bot/firstHalf.slow.test.ts`: seeds 1 to 5 alone (seed 5 with midnight off), 2 and 3 for two; the tasks give 250, all together at least 295, level 5                    |
| AC11.6 | met    | `src/enemies/darkGrid.test.ts`: the test of H3 also at Lowfire: at most 8 000 cells a tick, whole within 15 ticks                                                           |
| AC11.7 | met    | `e2e/story3End.spec.ts`; `e2e/german.spec.ts` has a walk `story3`: every German text of the story fits by mouse and by touch                                                |

## The first dusk

The owner's point for this package. `npx vite-node scripts/duskRun.ts` (`src/testing/duskRun.ts`), real ground with the finished house, 28 health, 100 runs a row, seed 1346. The players: **lights** sets the ring once it
has read the notice; **looks** walks round its home without a light, as hint 1 says; **behind** stands behind the house and reads no notice; **comes** comes home over the land after dark and strikes back; **runs** does
the same without a blow. At the first bite they run to the bowl.

| Player | Before (6 awake, no notice): median lost, 9 in 10, deaths | 6 awake, notice 58 s before | Now (1 awake, notice 58 s before) |
| ------ | --------------------------------------------------------- | --------------------------- | --------------------------------- |
| lights | 3, 6, 0 %                                                 | 0, 0, 0 %                   | 0, 0, 0 %                         |
| looks  | 12, 28, 33 %                                              | 12, 28, 33 %                | 3, 3, 0 %                         |
| behind | 28, 28, 65 %                                              | 28, 28, 65 %                | 3, 3, 0 %                         |
| comes  | 24, 28, 1 %                                               | 24, 28, 1 %                 | 3, 3, 0 %                         |
| runs   | 24, 28, 4 % (50 runs)                                     | 24, 28, 4 % (50 runs)       | 12, 15, 0 %                       |

- **"Before"** is six from the first dusk on, as the plan has it, with the notice when they come, as `kit-home` does it. The plan's own notice, 58 s earlier, already saves who acts on it, but nobody else.
- **Two awake** was measured as well: nobody of the first four loses more than 9, but who runs home without a blow still loses 24 of 28 in the median and 4 % die (50 runs). Hence one (`HOME_FIRST_MURKLINGS`).
- It stays one until somebody has slept at home for the first time. From midnight on (or from the first morning, without a midnight) there are six, and midnight holds them to two until the bowl burns, as decided in H4.
- **Accepted over midnight's limit:** who runs home through 26 blocks of dark without a blow loses 12 in the median (15 over the first 30 runs), not at most 9. Nobody dies, a blow or a torch ends it, and with one awake there is
  no smaller number; the bite itself belongs to the Undercroft too and stays.
- **Later nights have six:** who goes behind the house without a light then is in the danger of the table's second column. By then the home is lit.

## Midnight

`npx vite-node scripts/homeRun.ts`, now on the real ground (`--kit`: the test story), 100 runs a row, grace 20 s, 2 awake.

| Home                       | Player     | Bitten | Lost: median, max | Deaths | To the next rest: median, max |
| -------------------------- | ---------- | -----: | ----------------- | -----: | ----------------------------- |
| ring of eight              | careful    |      0 | 0, 0              |    0 % | 5 s, 7 s                      |
|                            | unprepared |      0 | 0, 0              |    0 % | 19 s, 24 s                    |
|                            | slow       |      0 | 0, 0              |    0 % | 17 s, 17 s                    |
| closed wall                | careful    |      0 | 0, 0              |    0 % | 5 s, 7 s                      |
|                            | unprepared |      8 | 0, 6              |    0 % | 21 s, 36 s                    |
|                            | slow       |      0 | 0, 0              |    0 % | 17 s, 17 s                    |
| fewest torches (7)         | all three  |      0 | 0, 0              |    0 % | 5 s, 19 s, 17 s (medians)     |
| one of them gone (6 left)  | all three  |      0 | 0, 0              |    0 % | 9 s, 24 s, 21 s (medians)     |
| four torches in any square | –          |      – | nobody can sleep  |      – | –                             |

Nothing had to be softened: grace, number and switch are as H4 left them.

## Found on the way

- **The hint's ring did not let one sleep.** With the finished house the Murklings walked onto its roof, up the broken front corner like a stair and from the slope behind, and stood within twelve steps of the bowl. The
  storybook says "never on a roof". The ruin now has one more stone less at the broken corner and a strip of ground cut level behind and beside it (`shore.ts`; the terrain checksum of `story-3` changed, no other).
- **Which rings do:** a circle of eight at eight steps, also with the ninth left out, or without the torch at the back. A diamond (`±4, ±4` in the corners) does not: twelve steps instead of thirteen. If every torch
  stands one block off, 38 of 60 rings do; one more torch cures nearly all others. For H12's players to judge.
- **Four German notices were cut on a phone:** the keepers' lamp (H9), the first night's sleep (H4), and two the trial has too, the first heartwood and the lesson about tools. The wider check found them; they are shorter now. The
  trial's rules and its English are unchanged.
- **The key can be found at dusk, 230 blocks from home** (the bot's seed 5): the notice comes there, and the way home is in the dark. One Murkling follows then, not two.

## Decisions and deviations

- **The key at dusk itself:** the home is haunted at once, if any of the time from 0.46 to 0.5 is left.
- **Two dark areas over the same ground** (`HOME_DARK` in `night.ts`): `home-first` until the first sleep, `home-night` after it; their conditions never hold together. No engine change.
- **The ruin at Lowfire was changed** (`shore.ts`, "Found on the way"), and with it the pinned checksum of `story-3`. `STORY_3.version` stays 1: the story is not in the menu yet.
- **In the pairs** the bot plays and the guest stands by and sleeps, as in H7 to H10: the guest has the 250 points of the tasks, not the 45 of crafting. Two who act are H12's test players.
- **`lowfire.slow.test.ts` runs 15 to 40 runs a row** of ring, wall and gap, to stay short; the 100 runs a row are the script's.
- **Hint 3 is two sentences** ("Set eight torches in a ring, eight steps from the fire bowl. Set one more beside the bowl, then use it."): it was too long for the writing rule. The storybook is corrected.
- **After midnight one has to look at the bowl's floor or rim** to put the log in: the fire that stood there is gone. The notice and the hint line say what to do.
- **The bot** (`sleepAtHome`) carries torches and a log home, sets the ring, asks for a rest and sets more where the fire says it is dark. Home by night it waits for the day first. A bot alone knows sleeps now, its clock
  follows them, and in a room it reads the room's clock.
- **`homeRun` was split** into the ground (`homeGround.ts`), the stage (`homeStage.ts`) and the players; at `kit-home` it gives the same numbers as before.

**Feel values (constants in `src/game/config.ts`):** `HOME_FIRST_MURKLINGS` 1 (new). Unchanged: `HOME_MURKLINGS` 6, `MIDNIGHT_GRACE_MS` 20 000, `MIDNIGHT_AWAKE` 2, `STORY3_DUSK` 0.46.

## The nightly at the start

`c55a03f`, the night before: green. Dispatched on `main` at 40c0716 (H10): green.

## Tests

`npm run check`, `npm run build` and the touched browser specs green after each step. New: `night.test.ts` (ordinary), `lowfire.slow.test.ts`, `firstHalf.slow.test.ts` (slow), `story3End.spec.ts`. No reference picture
changed. The trial's bot, `kit-home`'s midnight and the bots of the earlier packages pass as before.

## Known issues

- The lab builds only near the start, so `story-3-night` begins with two notices of doors that open far away.
- The walk from the ring to the shore takes over a minute; nobody has measured yet how a first-time player spends the evening. That is H12's work.

## For the Pi side

Nothing.

## Handover

- **Names:** `home.haunted`, `home.slept` (home stage 3, the first half is done), chapter 1007, task 1701 (10 points); chapter 8 will be 1008. `docs/story-3-details.md`, "The night at home and the ending".
- **H12:** `Keeper.playToDoor`, `playToKey`, `playToMorning` and `checkEnd` are the whole half in one bot. `homeStage` gives a player with real physics, session and creatures at Lowfire; `duskRun` shows how to write another kind
  of player. The rough rings above are worth a test player who counts its steps badly.
- **Second half:** a new chapter opens in a finished world by itself (AC11.4); the ending belongs to the first half's book and has to be replaced.

## Review

One independent review of the whole diff before the pull request: no blocker, two "should fix", four notes.

1. **Should fix: the German walk did not look at the notices of the sleep** (nor at three of the fire's and the lessons after a death). Fixed: `piecesOf` in `e2e/german.ts` takes them all, for every story. It was more than a gap in the test: three
   notices were cut at 640 × 360 and are shorter now ("Found on the way").
2. **Should fix or settle: who runs home without a blow loses more than 9.** Settled: named as an accepted exception in "The first dusk", with its reason, and the test of it stands alone under a name that says so.
3. **Note: the guest of a pair has 250 points, not 295.** Kept, and said under "Decisions and deviations".
4. **Note: the slow test is smaller than the 100 runs.** Kept, and said there.
5. **Note: "58 s before" is too absolute for a key found at dusk.** The sentences are corrected.
6. **Note: three changes outside the plan's list.** The ruin is named under the decisions now; the lamp's notice and hint 3 were recorded already.

The reviewer read the fixes too: all six settled, no new bug. Of its remark the shorter heartwood notice says again that one piece is enough.
