# Camp 1a report: leaf decay and the campfire block

Plan: `docs/camp-1-plan.md`, section 4. Branch `claude/cool-noether-2cckd7`. No story content is
named here.

## What was built

- **Leaf decay** (`src/world/leafDecay.ts`, pure): `decayedLeaves` lists the generated leaves
  that lose their log when a log is broken, by the generator's own canopy box (no flood fill);
  `isEditedCell` tells placed cells (`World.edits`). `applyAction` appends the decayed cells to
  an accepted log `break` in both modes (`addDecay`), after the broken and carried cells. The
  sessions build `ActionContext.keepLeaf` (placed leaves, story placements; `LocalSession` and
  `HostSession`), `protectedAt` and a torch above a leaf keep their leaves as well. Decayed
  leaves drop nothing, count for nothing (`eventsOf` reads the broken block only) and are
  ordinary block changes (the water rule applies). In a room they ride in the break's one
  `blocks` message; `ClientSession` needed no change.
- **The campfire**: block 29, item 29, recipe 29 (3 logs + 3 stone + 1 coal, no station).
  Not solid, targetable, breakable (1.5 s by hand like planks, no tool class), `needsSupport`,
  opacity 0, light 13 (`CAMPFIRE_LIGHT`), aim box 14 × 8 × 14 sixteenths. New shape `campfire`
  (`SHAPE_CAMPFIRE`), drawn by `emitCampfire` (ring of four low stones, two logs, two crossed
  flame planes, each drawn from both sides). Tiles 33 `CAMPFIRE_STONE` and 34
  `CAMPFIRE_FLAME`, a painted item icon. Unlocks: task 11 in the adventure, level 3 in Story 2's
  table (one data row; the story's version and every checksum are unchanged).
- **Lab scenarios** `leaf-decay` and `campfire`; sites from `scripts/campSites.ts`.

## Acceptance criteria

| AC     | Result | Where                                                                                        |
| ------ | ------ | -------------------------------------------------------------------------------------------- |
| AC1.1  | met    | `leafDecay.slow.test.ts`: generators 2–4 × seeds 1, 1337, 4242 × 3 orders, 20 trees each     |
| AC1.2  | met    | `leafDecay.test.ts` (fixture pinned: 57 leaves go)                                           |
| AC1.3  | met    | `leafDecay.test.ts`, `protection.test.ts`, `storyRunner.test.ts`, `apply.test.ts` (session)  |
| AC1.4  | met    | `apply.test.ts`, `events.test.ts`                                                            |
| AC1.5  | met    | `leafDecayNet.test.ts`: one message per recipient, equal `worldHash`, 62 cells = 1 799 bytes |
| AC1.6  | met    | `leafDecay.perf.test.ts`: median 1.46 ms, limit `LEAF_DECAY_MS_LIMIT` 4.5 ms (3 ×)           |
| AC1.7  | met    | `blocks`, `items`, `recipes`, `raycast`, `campfire.test.ts`                                  |
| AC1.8  | met    | `torchLight.test.ts`: light 13, beside it 12, invariant 0; checksums unchanged               |
| AC1.9  | met    | `tables.test.ts`, `check.test.ts`, `story2.test.ts`                                          |
| AC1.10 | met    | `e2e/leafDecay.spec.ts` (`--repeat-each 3`)                                                  |
| AC1.11 | met    | `e2e/campfire.spec.ts` (`--repeat-each 3`), reference `campfire-night.png` (looked at)       |
| AC1.12 | met    | `lab.spec.ts` / `labOpen.spec.ts` (all four open tests), `registry.test.ts`                  |
| AC1.13 | met    | the slow pass of `npm run check`; the pacing check is in "Measured numbers"                  |

## Measured numbers

- **Decay cost:** the last log of a full canopy, rule plus `applyAction` plus `setBlock` with light
  for every cell: median 1.46 ms over 36 trees (seeds 1, 1337, 4242; the first sample of a run is
  cold and took 88 ms). The relight fallback of plan 4.2 was not needed.
- **Felled canopy message:** 62 cells, 1 799 bytes of JSON (limit 2 500; `MAX_MESSAGE_BYTES` is
  65 536).
- **Edits growth:** a felled tree writes about 60 more air edits into its chunk record.
- **Story bots:** every bot and story run passes unchanged. The pacing run of the second story
  (`npx vite-node scripts/storyPacing.ts story-2`) moved slightly: bot time 2 614 s (was 2 656 s,
  44.3 to 43.6 bot minutes), level-ups at 171, 454, 599, 740, 1 186 and 1 639 s (were 167, 406, 555,
  702, 1 146, 1 636), largest gap 255 s (was 257), tour 3 169 blocks (was 3 117). The criteria met
  and missed are the same as before (P1, P4, P8 were already open).
- **Textures:** tiles 0–32 and every older icon are byte-identical (their checksums still match);
  `TILES_CHECKSUM` and `ICONS_CHECKSUM` were re-pinned for the new tiles and icon.

## Decisions and deviations

- **Palette order:** the plan said the campfire joins the Creative palette "before the chest, the
  chest stays last". The palette is in id order and the chest is block 20, so the campfire
  (block 29) comes last, after Emberglass. Nothing else would have been consistent with
  `items.test.ts`.
- **`campfire` scenario time:** 0.7 instead of 0.55. At 0.55 the sky still outshines the fire;
  at 0.7 the picture shows the light. The spec also asserts block light 12 beside the fire.
- **`keepLeaf` is optional** on `ActionContext`, like `protectedAt`: only the sessions build it,
  a bare context keeps only protected cells and torch-carrying leaves.
- **Light source for the progress check:** the campfire emits light, so the check's light rule
  counts it as a light source. The tests that move the torch to a later task now move the
  campfire with it; a new test pins that the campfire alone on task 12 passes. The adventure's
  "Unlocked" notice on task 11 now reads "Torch, Campfire".
- **Held light:** by Polish 4a's rule the campfire item lights its holder at 11 (13 minus
  `HELD_LIGHT_DROP`), with no extra code.
- **Unit test split:** the property test of AC1.1 takes about 12 s, so it is
  `leafDecay.slow.test.ts`; helpers are in `src/testing/leafWorlds.ts`.
- **Spec shards:** the two new specs are in the second `e2e/shards.json` shard.
- **Feel values** (constants in `src/game/config.ts`): `CAMPFIRE_LIGHT` 13,
  `CAMPFIRE_AIM_WIDTH` 14/16, `CAMPFIRE_AIM_HEIGHT` 8/16. The campfire's break time is the planks'.
  No device test.

## Nightly state found at the start

Issue "Nightly status" (run 2026-12-20): the gate green (`main` #939), no failing tests, perf
green, flake hunt cancelled (no report). `radarPlaces` "Radar circle size", named in the plan as
a quarantine candidate, was already in quarantine (10 of 10 passes); nothing to do.

## Known issues

- Leaves a player breaks and places again count as placed and never decay: by the plan's rule
  (decision 2).
- A tree felled top-down leaves its canopy to the lower logs, which release it when they go; a
  player who breaks only the top log keeps the canopy until the lower logs are gone (the same
  box rule as the generator: nothing floats without a log in reach).
- The flame has no animation and the campfire no sound (out of scope).

## Suggestions for Camp 1b

- `keepLeaf` and the `ActionContext` are the place to hand `rest` its context; `rest` should
  follow the `read` action's routing in the place input.
- The campfire is a light source for `checkTables`; a `campfires: false` story needs recipe 29
  locked in its tables as well as the action refused.

## For the Pi side

Nothing: no protocol change, no save change, no build variable. Only the usual deploy.
