# Story 3, first half, H3 report: home, sleep and the small ones outdoors

Plan: `docs/story-3-half-1-plan.md`, section 6, "H3". Branch `claude/story-3-half-1-h3`. Package 3 of 14 of the chain.

## In short

- A ruin becomes a home once a roof, a furnace and a chest are there. A night in a home fills health, a night by any other fire gives half of it.
- Murklings can live outdoors at night. Where one could stand within 12 steps of a fire nobody can sleep; light or a wall helps.
- A block set in a dark area no longer costs one long tick (14 to 60 ms before), but a few short ones (about 1.7 ms, at most 2.8 ms here).
- The trial has the half sleep now (version 9). No result of its five test players got worse.

## What was built

How it works: `docs/story-3-details.md`, "Home, sleep and the dark outdoors (H3)"; how to use it in a story: `docs/story-kit.md`.

1. `DarkGrid` by changed chunks and by a budget a tick.
2. `StoryDark.when`, `night`, `onFoot`.
3. The conditions `covered` and `blockIn` (`src/story/places.ts`).
4. `StoryRules.sleep`: half and full nights, `marks`, and the refusal `rest: 'dark'`; the words go through H1's `tell`.
5. All of it in rooms: each player by their own fire, everyone must rest.
6. Test story `kit-home`, lab scenarios `home-roof` and `home-night`, `e2e/home.spec.ts`.
7. The trial through `STORY3_RULES`.

## Acceptance criteria

| AC    | Result | Where                                                                                                                              |
| ----- | ------ | ---------------------------------------------------------------------------------------------------------------------------------- |
| AC3.1 | met    | `src/story/places.test.ts`                                                                                                         |
| AC3.2 | met    | the same file: 500 random edits against a list of what was placed                                                                  |
| AC3.3 | met    | `src/net/sleepNet.test.ts`: the whole table, alone, host and guest; also broken off and by day                                     |
| AC3.4 | met    | `src/story/homeNight.test.ts`, all five cases                                                                                      |
| AC3.5 | met    | `src/enemies/darkGrid.test.ts`, 300 edits in each of the two places                                                                |
| AC3.6 | met    | the same file (chunks read, budget, ticks) and `homeNight.test.ts` (by day nothing read, no rebuild); numbers below                |
| AC3.7 | met    | `homeNight.slow.test.ts`: ten whole nights, the player walking about, the ruin roofed and shut; two of them in `homeNight.test.ts` |
| AC3.8 | met    | `e2e/home.spec.ts`; picture `home-night.png`, looked at                                                                            |
| AC3.9 | met    | below                                                                                                                              |

**The stutter** (`kit-home`, box of 59 536 cells, this container):

|                        |                                                                   Before |                                          Now |
| ---------------------- | -----------------------------------------------------------------------: | -------------------------------------------: |
| one block set at night | whole grid in one tick, 14 to 28 ms (the plan's 35 to 60 on its machine) | 3 to 6 ticks of about 1.7 ms, at most 2.8 ms |
| most cells in one tick |                                                                      all |                                        8 000 |
| the first grid         |                                                                 one tick |                                     10 ticks |

**The dark and the trial.** `darkRun.ts --undercroft`: the output is the same as before the package, letter for letter: by day a median of 3 lost, at
most 3 on the normal way. `trialRun.ts`, 200 runs: the careful player loses 3 in every dark by day and never dies; the hasty one 3, at most 9; with the sword in
the yard 100 % won by everyone. One run of the night player (no. 19) does not finish; it stops at the same block on `main` (`8010e4d`).

## Decisions and deviations

- **AC3.6 is no `*.brake.test.ts`:** it counts cells and ticks, not time, so it runs in every ordinary pass (as AC2.4 in H2).
- **The first half sleep is explained once in a world.** Everyone who got half that first night reads it; later joiners do not. The flag is `sleep.part-said`.
  The full night says its line every time.
- **The refusal binds the fire** as `'danger'` does, and stands on the notice line, not where "You can't rest now" stands.
- **A rest that has begun is not checked again.** Whoever lies down in a safe place in a room and waits for the others sleeps, also if somebody then breaks a torch.
- **`'danger'` wins over `'dark'`** when both hold.
- **`when` of a dark area** may not read the time: nothing watches it between flag changes. `night` is there for that.
- **`kit-home` has seed 5:** the ground there is flat to one block. Its chest also holds a second chest for the home.
- **The trial's version is 9:** its rules changed. Pins in `works.test.ts` and `german.test.ts`. Adjusted for the new entries: `pipeline.test.ts` (one more place that
  heals, one scenario with set health), `story.test.ts`, `tellNet.test.ts`. The tests of Story 1, Story 2 and Adventure are untouched.
- **One commit of this branch was pushed with `npm run check` red** (the version pin in `story.test.ts`, after "story: the trial's half sleep"); the next one repaired it.
- **AC3.4 lies close:** in `kit-home` the ruin's own dark room is within 12 steps of the bowl; the torch north of the bowl lights it.

## The nightly at the start

`main` (`8010e4d`), run 51430455084, dispatched by this session: one red test, `e2e/progressTouch.spec.ts` AC5.5 (touch). Not of the chain: H2 changed no code of the screen but
constants. Cause: a race in the test. The notice moves to the lower edge with the next drawn frame after the inventory opens; the test measured it before that frame. It waits
for the notice's state (`over-inventory`) now and then measures the same as before. No quarantine.

## The tests of this session

`npm run affected`: 33 slow unit files, the solo file and 63 browser tests, green. It ran before the review's fixes; after them `npm run check`, the tests they
touch, `homeNight.slow.test.ts` and `e2e/home.spec.ts` ran again, and the gate runs the final state.

The nine slow unit files that `affected` leaves to the nightly (the bot's runs of Story 1, Story 2 and the trial among them) ran here after the review's fixes: 57 tests, green.
`CI result` was green in the first run (51440448473). The deferred tests (run 51442047041) found one failure: `e2e/story.spec.ts` lists the test stories by name and
missed `kit-home`. Fixed, one round.

## Feel values chosen as constants

All from the plan: `STORY3_SLEEP_PART` 0.5, `SLEEP_DARK_STEPS` 12, `DARK_GRID_BUDGET` 8 000. Mine: `STORY_ROOF_UP_MAX` 16 (a limit for story writers).
The notices: "Sleep gives half your health back." and "Small feet are too near. Light the dark corners, or build a wall."

## Known issues

- In the first ticks after a player comes near a dark area the refusal can be shown although the place is safe (the grid is not whole; at most 15 ticks).

## For the Pi side

Nothing to do. (`sync/status.md` was not read: that repository is not among this session's.)

## Handover

- **For H4:** `SleepRules` has no `midnight` yet. The place for it is `StoryRunner.sleep`: it runs before the clock moves and knows every sleeper, their fire and whether the home is full.
  `HostSession.restChanged` and `LocalSession`'s rest are its two callers.
- **For H7:** the home needs an area (25 × 25, 8 below to 24 above the bowl), a marker over the room's floor, and `full` = `covered` + two `blockIn`. A copy of `KIT_HOME`'s `HOME_DONE` does it. A
  ruin's own dark room counts against sleep until it is lit or shut.
- **`blockIn` sees only what differs from the template or the land.** A block a player takes away and puts back in its old place does not count.
- **Any new way to change blocks** must tell the story runner (`noteEdits`), as `setBlocks` and `broadcastBlocks` do, else `covered` keeps its old count.
- **Tests:** `homeSite()`, `homeMarker(name)`, `homeBlocks()`, `HOME_DARK` in `src/testing/homeSite.ts`.

## Review

One independent review of the whole diff before the pull request: no blocker, one "should fix", six notes. The fixes are in the commit "story: what the review of H3 found".

1. **Should fix: a fire one block outside the dark box was never refused,** though Murklings stood a step away. Fixed: the walk goes over the world's own blocks and asks the grid only for
   the places (`DarkPack.nearFire`); new test with a fire on the last column, one and six beyond, 13 beyond, and walled in.
2. **Note: the budget's test holds by construction, and sorting and copying are not counted.** Kept: what the test does prove is that a change is whole within 15 ticks at that budget and
   that only changed chunks are read. The time was measured instead: 1.7 ms a tick after a torch, 7.4 ms in the reviewer's worst tick (the very first grid).
3. **Note: while a grid was being made, a roof counted as dark ground for a few ticks.** Fixed; new test.
4. **Note: AC3.7 ran nights of one minute.** Fixed: whole nights (6 minutes), ten in the slow pass, two in the ordinary one.
5. **Note: AC3.5 compares at every tenth edit.** Kept: every comparison builds the grid whole; the criterion asks for the end.
6. **Note: a chest or furnace that the story lets appear would count for `blockIn`.** Fixed: cells of `appearing` do not count; new test.
7. **Note: a wrong sentence in `docs/story-3-details.md`** on a change during the work. Fixed.
8. **Scope: the wait in `e2e/progressTouch.spec.ts`** belongs to the red nightly (above).

Then one of the fixes (commit "story: what the review of H3 found") and of the changed spec: no blocker, one "should fix", one note.

9. **Should fix: with a render distance of 2 or 3 a fire at the edge of the area was refused for good,** as its far side is never loaded; neither light nor a wall helped. Fixed: then the
   light round the fire decides (any dark cell of the area within 12 steps refuses, a little stricter than with the whole grid); new test with fires at 18, 19 and 24, open and walled in.
10. **Note: a block just set under a player on dark ground is safe for about three ticks,** the price of fix 3. Kept, in the docs.

And one of that fix: nothing to fix, two notes. 11. A comment stood over the wrong field: moved. 12. At a small render distance a closed dark room is refused though the whole grid would allow it:
kept, it is stated in the docs and a light cures it.
