# Story 2c report – chapters 4–6 of the second story, and its measured length

Plan: `docs/story-2-plan.md` (part Story 2c); content: `docs/story-2-content.md`. Branch
`claude/wonderful-heisenberg-ncv2u2` (the session's branch), from `main` after Story 2b. The
part above the line "Spoilers below" says nothing about the story's places, people or events.

**Scope of this session (the owner's brief):** build chapters 4–6 as the content file says;
**measure P1 and report it, but do not tune for length.** The length target is decided after
2c. So this part builds and proves the whole book, and does **not** do the plan's tuning
(step 3), the listing and menu (step 4), the playthrough and room specs, or the references
(AC3.2 asserted, AC3.4–AC3.7, AC3.9). They are listed as "not done" below.

## Nightly state found at the start

Not read in this session (the container has no GitHub issue access beyond the session's
tools); nothing was quarantined and no fix PR was made.

## What was built

- **Chapters 1003–1005** of `story-2` (`src/story/story2/story2.ts`): their 18 tasks, areas
  with `protect`, 10 triggers, 3 camps, the remaining signs and the ledger's variants, five
  map marks (every main-path place has one while its task is open), `story2-d` … `story2-f`
  lab scenarios. The book now has 6 chapters and 36 tasks; `checkStory` has no warning.
- **Bot changes** (generic, needed to finish the book): the guard fight tries wider land
  ways to the shaft and climbs out of a pit first; the long way home no longer stops after
  a short search; `walkBack` and that way keep out of natural hostile camps' zones.
- **Tests:** `story2.test.ts` (six chapters, 4–6 tasks each, level 5 guaranteed before
  chapter 1003), `story2.slow.test.ts` (later places reachable; the whole book played by the
  bot, zone visits 0).

## Acceptance criteria

- **AC3.1** met: the whole book, `checkStory` clean, texts within limits and original.
- **AC3.2** **measured, not met** (by design of this session): see "Measured pacing".
- **AC3.3** met for the later places and secrets (walk checks; the Cleft is no wall).
- **AC3.4–AC3.7, AC3.9** not done: the listing waits for the length decision; the
  playthrough, room spec and references come after it.
- **AC3.8** held in this part of the report, the commits and the pull request.

## Measured pacing (`npx vite-node scripts/storyPacing.ts story-2`)

- **Bot time 2 656 s (44.3 bot minutes)**: 62.0 player minutes at the factor 1.4, 110.7 at 2.5.
  **P1 asks 3 860–4 560 s: the book is about 1 200 s (a third) too short.** The 2b report's
  forecast that the content file's 55–70 bot minutes is about twice too high holds: the
  whole book is 44 minutes.
- Level-ups 2 at 167 s, 3 at 406, 4 at 555, 5 at 702, 6 at 1 146, 7 at 1 636 s (P2: top
  level at 62 % of B, below the 70 % the criterion wants; first at 6 %, largest gap 18 %).
- P3 met. **P4 not met:** largest gap 257 s (limit 240), median 24 s. P5 met (≥ 2 open
  82 %, ≥ 3 open 72 %). P6 met (7 kinds, ≥ 3 per chapter, longest run 2). P7 met (10
  tasks, 41 cells, 6 chapters). **P8 not met:** tour 3 117 blocks (4 000), farthest 512,
  3 directions. P10 met (4 fight tasks, lowest health 18). P12 met (completes, light 0).
- Not computed here: P9, P11 (the secrets and marks are checked in `story2.test.ts`).
- `src/bot/story2.slow.test.ts` takes about 150 s here (the run itself about 60 s). The plan
  wanted a run under 60 s: borderline; sharing one run is the fallback.

## Decisions and deviations

- **XP:** iron ingots open at level 5, and chapters 1000–1002 left the bot just short of it,
  so the run stopped at the first task of chapter 1003 ("recipe is locked", P3). The tasks
  1011–1016 got 5 XP more (1016: 17 with the first iron find). This is not length tuning
  (4 + 3 × 5 XP); the unit test pins the guarantee. The content file's table shows the values.
- **Notice order:** `far-clear` comes after `crown` in a run (the crown task precedes the
  road task in the book), so the slow test compares the notices sorted.
- **Bot:** see above; the adventure and the earlier stories are unchanged in behaviour
  (the wider guard search only runs after the first, unchanged one fails).
- **Not tuned:** no distances, counts or tasks were changed to move P1, P2, P4 or P8. The
  options the content file's order offers when it is decided: places outward (P8 and
  length), counts up to 1.5 ×, a seventh chapter (section 12).
- **Feel values:** none in `src/game/config.ts`.

## Known issues

- P1, P2 (top level too early), P4 and P8 fail on the measured run; they wait for the
  owner's length decision.
- `story-2` stays unlisted; `listed` and the blurb ("about two hours") stay as they are.

## Hard rule 1

All new content is data of this repo's own; the protected-names test covers the new texts.

## For the Pi side

Nothing.

## Suggestions for the next part

- Decide the length target; then tune in the content file's order and assert P1–P12 in
  `src/story/story2/pacing.slow.test.ts` (not yet written), list the story, add the
  playthrough and room specs and the references.

---

Spoilers below

---

## Content notes

- Ledger variants, signs, notices, camps and areas follow the content file; one deviation:
  the camps' tiers 1, 2, 2 as listed.
- The Cleft can be crossed without the bridge (a survivable fall and its stair); the book
  still asks for the bridge (a flag task), and the Ridge Light's way is the bridge.
- The natural hostile camp at (−224, 153) lies beside the way from the hold to the Cleft; the
  bot's detour round its zone costs time; a player meets it too.
- Chapter 1005's order in a run: the crown (1031) before the road's pack (1032).
