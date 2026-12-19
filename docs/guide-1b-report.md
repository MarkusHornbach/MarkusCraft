# Guide 1b – report (map and building sites)

Plan: `docs/guide-1-plan.md`, part Guide 1b. Branch `claude/eloquent-heisenberg-1vfa9a`, one pull request into
`main`. This report is spoiler-free.

## What was built

- **Sites (step 1).** `src/story/buildSites.ts`: `buildSitesOf(story)` (cached; the `blockAt` leaves
  of the triggers that set a flag task's flag, under `all`s), `siteOf`, `siteCount` (null while a
  chunk is not loaded), `emptySockets`. The tracker, the quest line and the quest book's detail title
  show "· Planks 3 / 6" (`src/progress/guideMap.ts`).
- **Ghost blocks (step 2).** `src/render/GhostBlocks.ts` (one textured, see-through draw call and one
  outline call, unlit, no depth write), chosen by `src/story/ghosts.ts` every `GUIDE_LINE_STEPS` (10).
  Never a world block. `getState().progress.ghosts` lists them.
- **Marks bound to tasks (step 3).** `StoryMark.tasks`, `show` (`'tracked'` default, `'open'`),
  `reveal` optional; `markShown`, `taskMarkCell`; `checkStory` refusals.
- **Targets (step 4).** `MapTargetKind` `huntCamp` and `buildSite`; `taskTarget` with `TargetExtras`
  (story camps that hold, empty sockets); `implicitTarget` for generator 5; `checkStory` refuses
  `buildSite` on a task without a site. The Adventure is unchanged.
- **Direction (step 5).** `directionText`: " · NE 240" after the tracker's count (the count part is never
  cut, so the direction stays visible).
- **Socket check (step 6).** `src/story/sockets.ts` (`checkSockets`), `sockets.test.ts` (hand-made
  walled-in and leaf-covered sockets, a bridge start), `sockets.slow.test.ts` (every story).
- **Lab and docs (step 7).** Scenario `guide-sites` on the new test story `kit-sites`;
  `docs/story-kit.md` "Guiding the map and the sites", nested files, status row.

## Decisions and deviations

1. **New test story `kit-sites`.** The plan's lab point needs a build task and a hunt open together;
   in `kit-guide` they are in different chapters, and moving the hunt would break Guide 1a's specs and
   `guide-quest`. `kit-sites` is `kit-guide` with the hunt in chapter one (same base, pad and texts;
   terrain checksum pinned equal). `kit-guide`'s mark is now bound to its meadow task.
2. **Socket check judges each cell as the last one filled** (the other cells of the story hold their
   wanted block): a bridge or a crown rests on itself, so "nothing to place against" would be false
   alarm. A player may hang 0.3 blocks past an edge (the physics' half width), which is how a bridge
   starts. Aim points are the middle of the neighbour's face.
3. **Known problem left for Guide 1c.** The check finds exactly one problem in the shipped stories:
   `story-2` window cell `hold.win-1` (inner wall on one side, leaves of a base-terrain tree on the
   other; the blocking cells are named in the message). `sockets.slow.test.ts` lists it in `KNOWN`
   and fails when it disappears, so Guide 1c empties the list. All other stories pass.
4. **Count text.** "· Planks 3 / 6" uses the commonest block of the site. The quest book's rows keep "–";
   the detail title carries the count. `e2e/questBook.spec.ts` and `e2e/story.spec.ts` got one new
   expectation each (the count; the story list).
5. **Adventure/Story 1 changes named (plan 2):** the tracker's direction also applies in the Adventure
   (its two target tasks, 27 and 30); Story 1 gets a hunt target for its hunt task.
6. **Ghost list is not a rule input:** it is chosen from loaded chunks only; in a room each screen
   draws its own.

## Feel values (constants in `src/game/config.ts`)

`GHOST_RANGE` 32, `GHOST_ALPHA` 0.35, `GHOST_MAX` 64, `GUIDE_NEAR` 6, `GUIDE_LINE_STEPS` 10 (the tracker's
count and direction are refreshed 6 times a second). No device test.

## Measured: distance to the hunts' camps

From each story's start to the nearest camp of the hunted species (natural or story), in blocks:
`kit-guide`/`kit-sites` 12; `kit-extras` 34; `kit-progress` 257; `story-1` 69; Story 2's hunts 12, 176,
69, 176, 202, 176. All lie within `MAP_TARGET_RADIUS` (512), so every hunt gets a target. The lab point
`guide-sites` has its camp at 12 blocks, inside the zoom; the rim arrow beyond the zoom is covered by
`targets.test.ts` and the existing target specs. (Measured from the start; a player's feet move.)

## Known issues

- Ghost cubes are unlit; overlapping water and glass sort by draw
  order only (accepted, plan 11). Both references were looked at: all faces and outlines show by day
  and night.
- The tracker line is two spans in the corner; a long label is cut by the HUD column's width, the
  count and direction stay.

## Performance

Ghosts: one mesh and one line call, at most 64 cubes, rebuilt only when the list changes (compared as a
string every 10 steps). The site count reads at most a few dozen cells per refresh. The socket check
runs in the slow pass in well under a second per story. Nothing was benchmarked (software WebGL numbers
are no evidence); `npm run test:perf` was not run for this part.

## Suggestions

- Guide 1c: bind every Story 2 mark to its task, fix `hold.win-1`, and empty `KNOWN`.

## Tests run

`npm run check`, `npm run build`; browser: `guideSites` (new), `taskTracker`, `storyMap`, `mapLayers`,
`mapLayers1b`, `radarMap`, `labOpen`, `guidePanel`, `questBook`, `story`, `storyProgress`, `progress`,
`notices`, `inventoryScreen`; new and changed specs with `--repeat-each 3`.

## For the Pi side

No protocol change, no build variable, no save format change (`SAVE_FORMAT_VERSION` stays 8). Ghosts,
counts and directions are computed on each screen. Only the usual deploy.
