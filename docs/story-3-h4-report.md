# Story 3, first half, H4 report: midnight, as a trial

Plan: `docs/story-3-half-1-plan.md`, section 6, "H4". Branch `claude/story-3-half-1-h4`. Package 4 of 14 of the chain.

## In short

- The first sleep at home ends at midnight with a cold bowl, once in a world. A log lights it again; so do a death and the morning.
- **Midnight stays on.** The planned values were too hard for whoever has no log. Fixed: **20 seconds** of peace (planned 10) and **2** Murklings awake (planned 3) until the bowl burns.
- Three fresh agents played it. Nobody called midnight unfair; all said "once is right". The second looked for the vanished bowl for six calls, so the notice now asks for a log and a
  prompt stands on the cold bowl. The third knew at once.

## What was built

How it works: `docs/story-3-details.md`, "Feeding a bowl, and midnight (H4)"; how to use it in a story: `docs/story-kit.md`.

1. `Story.feeds`: a cell that takes a log, uses it up and changes flags; also for a guest.
2. `StoryRules.sleep.midnight`, the refusal `rest: 'cold'`, the notices `says.midnight` and `says.cold`.
3. The same in rooms: all wake at the same time, any player's log counts.
4. The grace and the number awake (`CreatureSim.setMidnight`, `DarkPack.setHold`).
5. `scripts/homeRun.ts`: players who sleep, wake and bring a log.
6. Lab scenario `home-midnight`, the browser test, the bowl of `kit-home`, the story's task with its hints, the prompt "Put in a log".

## Acceptance criteria

| AC    | Result | Where                                                                                                       |
| ----- | ------ | ----------------------------------------------------------------------------------------------------------- |
| AC4.1 | met    | `src/actions/midnight.test.ts`                                                                              |
| AC4.2 | met    | the same file: death by a bite and by a fall, daybreak, the switch, rests begun at 0.55, 0.75, 0.8 and 0.95 |
| AC4.3 | met    | `src/net/midnightNet.test.ts`: host or guest at home, host's or guest's log; also a death of either         |
| AC4.4 | met    | the table below; `src/story/homeRun.slow.test.ts` keeps it. The row "four torches" cannot happen, see below |
| AC4.5 | met    | two steps were needed: grace 20 s, then two awake                                                           |
| AC4.6 | met    | after one mend and one new agent, see below                                                                 |
| AC4.7 | met    | `e2e/home.spec.ts`, from sleep to sleep with the mouse                                                      |

## The numbers

`npx vite-node scripts/homeRun.ts`, seed 1346, 100 runs a row, 28 health, the fixed values (grace 20 s, two awake). "Bitten": runs with a bite.

| Home                         | Player     | Bitten | Lost: median, max | Deaths | To the next rest: median, max |
| ---------------------------- | ---------- | -----: | ----------------: | -----: | ----------------------------: |
| ring of eight                | careful    |      0 |              0, 0 |    0 % |                      5 s, 7 s |
| ring of eight                | unprepared |     10 |             0, 15 |    0 % |                    22 s, 38 s |
| ring of eight                | slow       |      0 |              0, 0 |    0 % |                    17 s, 17 s |
| closed wall, dark middle     | careful    |      0 |              0, 0 |    0 % |                      5 s, 7 s |
| closed wall, dark middle     | unprepared |     60 |             3, 24 |    0 % |                    33 s, 41 s |
| closed wall, dark middle     | slow       |      0 |              0, 0 |    0 % |                    17 s, 17 s |
| the ring with one torch gone | careful    |      0 |              0, 0 |    0 % |                     9 s, 12 s |
| the ring with one torch gone | unprepared |     10 |             0, 15 |    0 % |                    26 s, 37 s |
| the ring with one torch gone | slow       |      0 |              0, 0 |    0 % |                    21 s, 22 s |
| four torches                 | –          |      – |                 – |      – |        nobody can sleep there |

The way there, only the player without a log (the others had no bite with any values):

| Values             | Ring: median lost, deaths | Wall: median lost, deaths | One torch gone: median lost, deaths |
| ------------------ | ------------------------: | ------------------------: | ----------------------------------: |
| 10 s, three (plan) |                   6, 12 % |              **27, 71 %** |                        **12, 16 %** |
| 20 s, three        |                    0, 0 % |                **6, 6 %** |                              0, 0 % |
| **20 s, two**      |                    0, 0 % |                    3, 0 % |                              0, 0 % |

- **Four torches never let anybody sleep** in `kit-home`: tried in every square round the bowl (each corner up to ten steps out on both axes, upright and turned). So no midnight can come there.
- **The least light is the ring itself:** none of its eight torches can be left out. "One torch gone" is the plan's last row: it goes out at midnight, and the player must set it again
  to sleep on.
- **Who the unprepared player is:** it thinks 4 to 12 s, runs to one of the three nearest trees outside the light, cuts a log by hand (2 s) and runs back; it strikes with a stone sword at what comes
  in reach. Behind a wall it takes two stones out and puts them back. A first version always took the nearest tree at once and was never bitten with 20 s: too kind, so it was made slower.
- **The limits of the model:** it knows where the trees are. Who gets lost in the dark loses more; then a death lights the bowl.

## The fresh agents

Each played `home-midnight` by pictures (`scripts/playerEyes.mjs`, 80 calls at most) with the task's text and hints only. The log is in the bag.

|                              | 1             | 2                                       | 3 (after the mend)         |
| ---------------------------- | ------------- | --------------------------------------- | -------------------------- |
| calls to the end             | 24            | 38                                      | 29                         |
| calls from waking to the log | 3             | **6**: thought the bowl had been stolen | 1                          |
| midnight unfair?             | no            | no                                      | no                         |
| again?                       | once is right | once is right                           | once is right              |
| before midnight              | two bites     | 2 of 20 health left behind the house    | died once behind the house |

- **The mend:** the notice says "It is midnight, and the fire bowl is cold. It wants a log." (the storybook too), the cold bowl shows "Right click: Put in a log" whatever is in the hand, and
  the notice goes as soon as it burns.
- **What they disliked was the dusk, not midnight:** two called the first bites behind the house "somewhat" or "partly" unfair. Six Murklings are awake from dusk (H3's rule), the notice
  comes with the first bite, and hint 1 sends the player exactly there. Nothing was changed: it is not this package's. See "Handover".

## Decisions and deviations

- **The log goes in anywhere on the bowl,** not into one cell beside the fire. With one cell a log aimed at the rim landed beside the bowl as an ordinary block (the browser test found it). So the
  feed's marker also covers the fire's own cell, which is empty while it is cold.
- **The bowl is a protected area** of its own, else a block could be set on it. The notice "Protected area" stays silent on those cells: it would hide the one of midnight.
- **`'cold'` goes before `'danger'` and `'dark'`:** it is what has to be done first. The fire is bound all the same.
- **The fire's own cell is empty while cold,** so nobody can "use" the bowl then; `sleep.cold` is heard at any other campfire of the home.
- **At midnight only the midnight notice is said,** not also what the sleep gave; the explanation of the half night waits for the first whole one.
- **A rest begun after 0.9** heals and lasts till morning but gives no mark at all, also not the finished home's (`home.slept`): the plan says it does not count.
- **The scenario starts with the ring standing,** so that an agent's 80 calls go into midnight and not into eight torches.
- **`kit-home` is version 2:** the bowl is a square of stone now. Pins adjusted: its checksum, `story.test.ts`. `pipeline.test.ts` names `src/testing/homeRun.ts` and one more scenario with
  set health. The tests of Story 1, Story 2 and Adventure are untouched.
- **The prompt "Put in a log"** is more than a text; the plan allows to mend "the notice or hint", and H7's first act needs it too.
- **One commit was pushed with `npm run check` red** (four guards in `pipeline.test.ts` did not know the new tool); the next one repaired it.

## The nightly at the start

`main` (`9f65067`), run 51455642297, dispatched by this session: green. The red test of the night before (`e2e/progressTouch.spec.ts`) was mended by H3.

## The tests of this session

`npm run affected`: 33 slow unit files, the solo file and 76 browser tests, green. It ran before the review's fixes; after them `npm run check`, `npm run build`, `e2e/home.spec.ts` and the
browser tests of campfires and prompts ran again, and the gate runs the final state.

## Feel values chosen as constants

`MIDNIGHT_ON` true, `MIDNIGHT_TIME` 0.75, `MIDNIGHT_LAST` 0.9, `MIDNIGHT_GRACE_GAP` 12 (the plan's); `MIDNIGHT_GRACE_MS` 20 000 and `MIDNIGHT_AWAKE` 2 (measured here).

## Known issues

- The grace is not saved: who loads a world in the first 20 seconds after waking has none left (two awake still holds).

## For the Pi side

Nothing to do. (`sync/status.md` was not read: that repository is not among this session's.)

## Handover

- **For H7 (the shore):** the bowl needs a marker as large as itself, a protected area with the same cells, the fire as an appearing block, and a feed. The first act can use the same feed with
  its own `when`. "Put in a log" shows by itself while a feed takes `Block.LOG`.
- **A visible cold bowl:** all three agents read "cold" and saw bare ground. The shore's bowl should keep a rim that is seen without its fire.
- **Hint 3 says "one beside it":** on the bowl's own stones a torch is refused. Keep the protected cells to the bowl.
- **The dusk is harder than midnight:** six at once behind the house took 12 health in about a second of walking. Whoever builds the real home (H7 on) should look at the first dusk with
  `homeRun`'s means: fewer awake on the first evening, or the notice some seconds before they come.
- **Tests:** `buildHome(kind)`, `runHome`, `homeReadout` in `src/testing/homeRun.ts`; `SessionStory.midnight` takes other values.

## Review

One independent review of the whole diff before the pull request: no blocker, two "should fix", six notes. The fixes are in commit `557bd4a`.

1. **Should fix: one long press slept, fed the bowl and slept on:** midnight was over in half a second (the held place input repeats every 250 ms). Fixed: after a rest or a fed log
   the input does nothing until the next press; new browser test with a press of two seconds.
2. **Should fix: `checkStory` refused a bowl whose fire also waits for the story's first log,** as H7 needs it. Fixed: any condition is fine that puts the fire out whenever `midnight.cold`
   holds (`heldByCold`, `endedByCold`); new tests for both ways to write it, and for a fire that goes out only sometimes.
3. **Note: a rest begun after 0.9 still set `sleep.part-said`.** Fixed: no flag at all; the test compares all of them.
4. **Note: the rows "ring" and "least light" are the same home; the row with a torch gone printed eight.** Right: the ring is the least light here. The report shows it once; the tool prints seven now.
5. **Note: the slow test runs 15 or 40 runs a row, not 100.** Kept: runs are fixed by the seed, so these are the first of the script's 100; the table above is the evidence for AC4.4.
6. **Note: the fire is the template's own and air "appears" when it is cold,** not the other way round, and the log's cells are not an `open` cell but a protected one that the feed asks
   first. Kept, as a deviation: the bowl burns from the start in `kit-home`. `checkStory` takes both ways.
7. **Note: feeding used up the log in Creative too.** Fixed.
8. **Note: small additions** (the prompt, the silent "Protected area", the first dusk's notice, the words of the notice). Named above; they serve AC4.6 and the final texts.
