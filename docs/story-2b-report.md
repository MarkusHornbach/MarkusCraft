# Story 2b report – the second story's site, templates and first three chapters

Plan: `docs/story-2-plan.md` (part Story 2b: AC2.1–AC2.6, steps 1–5); content:
`docs/story-2-content.md`. Branch `claude/serene-wright-1rx9pa` (the session's branch),
started from `main` after Story 2a. The part above the line "Spoilers below" says nothing
about the story's places, people or events.

## Nightly state found at the start

Issue "Nightly status" (#70): green, no failing test; the quarantine candidates all predate
#79 and none is new. Performance green (`gen.v5-vs-base` 0.274 ms, limit 0.314). Latest
`perf-run` issue: #37 (all green). Nothing to fix or quarantine before the task.

## What was built

- **Step 1:** `scripts/story2Site.ts`, the site search of the content file's section 3 (flat
  patches, cave-free footprints, hostile camps away from places with `CampPlanner`, a tier-1
  guard near the way to the last place, walk checks of the ways, the secrets). The seed is
  its first fit (spoiler section).
- **Step 2:** `src/story/story2/`: `sketch.ts` (a small writer of template layers),
  `templates.ts` (twelve templates), `story2.ts` (`STORY_2`, unlisted). Every placement
  round-trips and is light-correct (`storyGen.slow.test.ts`); `TERRAIN_CHECKSUMS_KIT` pins
  `story-2`; generator 5's cost over the story's chunks is measured
  (`storyGen.perf.test.ts`, `gen.v5-story2-vs-base`).
- **Step 3:** chapters 1000–1002 with areas, triggers, signs, every story chest (all nine
  secrets are placed and filled already), marks, the book and the story's own unlock table.
  `checkStory` has no error and no warning (`story2.test.ts`).
- **Step 4:** reachability and the bot (`src/bot/story2.slow.test.ts`). The story bot needed
  four solver extensions (plan section 13), all generic:
  - `FixedCells` (`src/bot/fixedCells.ts`, unit-tested): `goTo` keeps its straight way
    clear of unbreakable template cells (`avoidFixed`).
  - Far ways: `inArea` and `putBlock`/sign reads first walk with a larger search; a bot in a
    pit climbs out first (`climbOut`); a cell no walk reaches is approached along a walk
    found from the target back to the bot (`walkBack`), only then by digging straight.
  - Recipe locks are read from the story's own unlock table (`unlockTables`); before, the
    bot asked the adventure's table, which a story with `recipes: { unlocks }` contradicts.
  - The earlier stories and the adventure still complete (bot, botV3, botLoot, story,
    story1 slow tests).
- **Step 5:** lab scenarios `story2-a` … `story2-c` (book, inventory, flags of the point);
  docs (`src/story/CLAUDE.md`, `src/bot/CLAUDE.md`, `src/scenarios/CLAUDE.md`,
  `docs/story-internals.md`), the status row.

## Acceptance criteria

- **AC2.1** met: the site script and seed; every template placed and round-tripped; the
  checksum pinned; light 0 around every placement; generator 5 at 1.04 × the base over the
  story's chunks (limit 1.2).
- **AC2.2** met: chapters 1–3 from the content file; `checkStory` clean; text limits,
  English, the protected-names test.
- **AC2.3** met: every main-path place of chapters 1–3 and every secret is reachable on foot,
  or after the dig or build the content file names (walk checks in
  `story2.slow.test.ts`); no mark at a secret (`story2.test.ts`).
- **AC2.4** partly: the bot completes chapters 1–3 (no refusal, no death, lowest health 20,
  light 0) and P4–P6 hold on the prefix, **but its bot time is 702 s, below the interim
  range 1 400–2 300 s**. See "Decisions and deviations" and "Known issues".
- **AC2.5** met: the three scenarios open at their points (`e2e/lab.spec.ts`,
  `e2e/labOpen.spec.ts`); names and lines neutral.
- **AC2.6** met: `story-2` is unlisted; the public "Story" view still lists one card
  (`e2e/storyMenu.spec.ts`). The developer list "New story world" shows every story, so
  `e2e/story.spec.ts` expects one more line there.

## Decisions and deviations

- **Tour range:** the site script accepts straight-line tours of 3 300–4 200 blocks (the
  content file's planning range); criterion P8's 4 000 is the bot's tour, measured in 2c.
- **Slope:** "slope ≤ 1" read as neighbouring columns differing by at most 1 and the whole
  patch by at most 2.
- **Template sizes and placement:** some templates differ from the content file's
  description where its numbers do not fit together; each is listed in the spoiler section.
- **All nine secret chests** are placed and filled in 2b (the content splits them by
  chapter only by where they lie); 2c changes nothing there.
- **Chapter titles** at most 14 characters (the adventure's longest): one title lost its
  article; the content file says so.
- **XP:** two task values raised so that chapter 1002's first recipe level is guaranteed by
  the chapters before it (tasks plus the first crafts they require); `story2.test.ts`
  checks both level steps. Without it the bot reached the level only through a chance
  first-find bonus.
- **Tuning (content section 12):** step 2 (counts, each ≤ 1.5 × the adventure's: logs
  24 → 32, stone 32 → 48, coal 12 → 16, iron ore 16 → 20) and step 3 (a sixth task in
  chapter 1000, `Store 16 stone`, id 1035, after the stone task so the chest is unlocked)
  were applied: 614 s → 702 s. Step 1 (places at the far end of their ranges) was not:
  it would need a new site search and adds at most about 70 s; step 4 (a seventh chapter)
  lies outside chapters 1–3. The interim range cannot be reached with the tuning the plan
  allows; recorded, not forced (rule: never waiting, never a task that alone breaks P4).
- **Bot solver extensions** (above): the walk-first behaviour changes how the bot reaches far
  targets in every story; the earlier stories still complete within their bounds.
- **Lab points B and C** set the flags of the chapters before them; the world's blocks are
  those of a fresh story world (a stair or lit cup is not built there).

## Known issues

- **Pacing:** chapters 1–3 take 702 s of bot time (16–29 player minutes) against the
  content file's 1 400–2 300 s. The content's estimate of 55–70 bot minutes for the whole
  book looks about twice too high for this bot; 2c will meet P1 (≥ 64.3 bot minutes) only
  with the seventh chapter and more, or with a revised target. **The owner should decide
  this before 2c** (planning question, not an implementation one).
- `story-1`'s bot run now walks where it dug before; it still completes within 120–600 s.

## Measured numbers

- Generator 5 over the story's chunks: 1.346 ms vs base 1.297 ms (limit 1.562,
  `gen.v5-story2-vs-base`); `gen.v5-vs-base` 0.303 ms; `story.step` 0.0105 ms (limit 0.05).
- Bot: chapters 1–3 in 702 s; level-ups 2 at 167 s, 3 at 406 s, 4 at 641 s; largest success
  gap 104 s, median 4 s; ≥ 2 tasks open 90 % of the time, ≥ 3 open 79 %; 7 task kinds,
  at least 4 per chapter, no two of a kind in a row; lowest health 20; light errors 0.
- `src/bot/story2.slow.test.ts`: about 35 s.

## Feel values chosen as constants

None in `src/game/config.ts`. Bot constants: `APPROACH_NEAR` 12, `APPROACH_CELLS` 300 000
(`src/bot/story.ts`), `CLIMB_OUT_RADIUS` 4 (`src/bot/Bot.ts`).

## Browser specs run in this container

`e2e/lab.spec.ts`, `e2e/labOpen.spec.ts`, `e2e/storyMenu.spec.ts`, `e2e/story.spec.ts`
(the changed test also `--repeat-each 3`), `e2e/storyTools.spec.ts`: all pass with
`MC_CONTAINER_GPU_STALL=1`. The three points were looked at in screenshots (not committed;
references are 2c's, plan AC3.5).

## Hard rule 1

Every template is code (`Sketch` layers of existing blocks); no assets, names or textures
from another game. The protected-names test covers the story's texts.

## For the Pi side

Nothing.

## Suggestions for the next part

- Decide the pacing target first (Known issues).
- The site script's ranges for the remaining places stand; 2c's places are already placed.

---

Spoilers below

---

## The site

`npx vite-node scripts/story2Site.ts` (balanced, normal trees): first fit **seed 14**.
C `[2, 52, 2]` (feet 53). Meadow `[54, 53, -160]` (170 from C); adit `[72, 61, 170]` (182,
"north rise 11"); ridge `[-266, 71, 230]` (352, rise 19); cleft `[-252, 56, 182]` along x,
60 steps before the top; grove `[-318, 54, -248]` (406, 16 trunks); shore `[-313, 48,
-313]` (65 from the grove); far `[224, 77, -456]` (509, rise 25); guard `[-39, 57, -235]`,
140 off the way; tree `[40, 51, -146]`; cairn `[72, 74, 152]` (rise 22); lookout `[-235, 53,
192]`; ring `[86, 57, 184]`. Four quadrants, straight tour 3 418; ways 285 / 237 / 495 /
571 / 679 / 629 steps.

## Template and placement deviations

- The adit is placed at an absolute height with rotation 180 and no `clearAbove` (clearing
  above would cut the hill it lies in), not `onSurface`.
- The Meadow Light's tower is 6 high (not 5) so the six stair cells reach its top.
- The stone ring is 7 high (its cellar lies under the ground), without `clearAbove`.
- The skiff moved two blocks inland from the site point so its chest lies under sand, not
  water. The Far Light's foot marker lies on its apron (its camp is 2c's).
- Chapter 1001 is `Meadow Light` (was "The Meadow Light").

## Content changes

- XP: 1006 `Find the Meadow Light` 8 → 12, 1008 `Mend the Light's stair` 10 → 14.
- Counts: 1001 32 logs, 1004 48 stone, 1013 16 coal, 1016 20 iron ore; new task 1035
  `Store 16 stone` (chapter 1000, after 1004, 5 XP, kind store). The content file's book
  table shows the tuned values.
