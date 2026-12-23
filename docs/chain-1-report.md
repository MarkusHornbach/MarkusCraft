# Chain 1 report: green tests, and sessions that hand over by themselves

Brief: the owner's starting prompt of 2026-12-23 (no plan file). Branch `claude/gifted-davinci-3nrhoi`, from
`claude/wonderful-babbage-kws5cx` at `7ea1d5e` (two commits ahead of `main` at `93cd413`).

## For the owner: how to use the chain

- **Start:** in a session that has the approved plan, say "start the chain" (or `/implement-plan chain`). You are asked once: the packages
  in order with their models. After "Start the chain" you need to do nothing.
- **Look:** the issue "Chain status" (label `chain`) shows the plan, every package with its pull request and session, what runs now, and work
  for the Pi.
- **After a stop:** the issue says `stopped`, with the reason and one question. Open a new session, say "resume the chain" and give the
  answer. It goes on with the same package; finished ones are not repeated.
- **Limit:** at most eight packages per start, because sessions that create each other may nest only 8 deep.

## Part 1: green tests

**One cause for most of it:** every page of a test draws its 3D picture in software all the time, also when no test looks at it. Measured in the
container (one host, three guests): the first page loads in 5 s, the fourth in 30 s, a join takes 33 s. `e2e/unseen.ts` (`skipDrawing`;
`unseen: true` for `openTestPlayer`) turns WebGL's draw commands off for such pages; simulation, network, meshing, frames, counted draw calls
and screens stay real. Then: 9 s for the fourth page, 9 to 11 s for a join, the whole sequence 83 s instead of 224 s.

| Test                             | Cause                                                                                                                                                                                              | Fix                                                                            |
| -------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| `helpLanguage` AC7.2, AC7.3      | "Settings" clicked before the list of worlds arrived                                                                                                                                               | was on the base branch (`chooseLanguage`); 10 of 10 in run 51376190426         |
| `helpLanguage` AC7.4 (menus)     | **Checked:** at the moment `paused` becomes true, "Playing together" exists but is empty; `Game.updateRoomPanel` fills it in the next frame. On a slow runner the English page was read in between | `walkMenus` waits for the section's button, as the Language 1d report proposed |
| `helpLanguage` AC7.4 (book, pad) | Found by the first × 10 run: a page did not load within 60 s; two tests with three drawing pages each                                                                                              | the walks read only texts and boxes: `skipDrawing`                             |
| `mpFigure` AC12.4, AC12.8        | Four drawing pages; only the host's picture is measured                                                                                                                                            | guests `unseen`; out of quarantine                                             |
| `mpHarden` AC14.3 (soak)         | Four drawing pages                                                                                                                                                                                 | guests `unseen`; out of quarantine                                             |
| `mpMenus` AC7.10                 | The nightly's "Too long" list: 249 of 300 s, the same cause with five pages                                                                                                                        | the four that only fill the room are `unseen`                                  |

**Nothing is tested less:** every assertion is unchanged. What is gone in the soak is the load of three guests drawing, which nothing asserted;
the host still draws, and its memory is what the test measures.

`repeat.yml` with one shard was red although every test passed: `download-artifact` unpacks a single match without its folder. Fixed in
`scripts/ci/repeatSummary.mjs`.

**10 of 10:** run 51382669869 on `6c9fbe1` (all of `helpLanguage`, and the three tests with four or five pages): 16 tests, 160 runs, no
failure. The run before it (51379237765, `6678760`) had 4 failures, all in the walks "book" and "pad"; the room tests were 10 of 10 there
already. On CI's runners the soak takes 47 to 57 s (120 s and more before), AC7.10 14 s. `german.spec.ts` × 2: green (51379242566).

## Part 2: the chain

### Does it work?

Yes. Tried before the rules were written, with sessions that only read:

- This session (depth 0) created a session, which created another one. No refusal, no approval prompt seen, both in permission mode `auto`; the
  second one had `create_session` too. So no fallback with one lead session was needed.
- **`get_session` shows a nesting limit:** `lineage` depth 0, 1, 2 of `limit` 8. A chain therefore holds at most eight packages per start.
- `effort` and `outcome_branch` are not inherited; the permission mode is.

### Rehearsal of the written rules

With the real issue (#130), two packages that build nothing and a second session for the first package:

- R1 claimed its row within 15 s, handed over to R2 after a wait, and ended; R2 claimed, finished, and set the chain to `finished`, in under a minute.
- The second session for R1 found R1's id in the row and ended without a change.
- They named four unclear places in `chain.md` (time of the claim, "Now" outside a package, the start check of the last package, messages to
  the creator); all are fixed.
- **Stop and resume:** the issue was set to `stopped` with a question; a session in the owner's role got "Resume the chain. The answer is: blue."
  It wrote the answer into the issue and created R3, which found the answer there, claimed its row and finished. Its remarks on section 2
  are worked in.

**Not tried**, because it needs a real package or the owner: the one question at the start, a real merge inside a chain, and the stop rules after
red runs. The parts themselves (merging by the session, waiting for CI, the deferred tests) are in use since Trial 1 and Language 1.

### What was built

- `.claude/skills/implement-plan/chain.md`: start, resume, package session, review, hand-over, issue, stop rules. `SKILL.md` keeps the mode for one part
  and offers the chain as a third answer if the plan has a "Packages" table.
- `docs/packages.md`: how a plan is cut and what a chain needs from it. `CLAUDE.md`, hard rule 8, points there.
- **The deferred rule** is general now (`docs/test-tiers.md`). `scripts/ci/deferred.mjs` turns the gate's plan into the dispatch: the job summary names
  only counts per file, so the list had to be put together by hand before.
- Changed rules: hard rule 5, the nightly's session rule, the Definition of Done (3 and 10).
- The issue "Chain status" with the label `chain`.

## Review

By a sub-agent with fresh context that got the brief and the diff, with the prompt of `chain.md`, section 5.

| No  | Severity   | Finding                                                                                                               | Answer                                                                                            |
| --- | ---------- | --------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| 1   | blocker    | A reverted package could never be resumed: its pull request counts as merged                                          | Fixed: the row says "reverted by", the check leaves such a pull request out, a new branch name    |
| 2   | should fix | A session that dies between merge and hand-over, or stops because the next one cannot start, resumed a merged package | Fixed: the resume compares the issue with GitHub first; section 8 says which row is stopped       |
| 3   | should fix | An open pull request the issue does not name halted the chain silently                                                | Fixed: "opening" is written before, the resume enters the number, a second failed start is a stop |
| 4   | should fix | `docs/language-1d-report.md` still called these tests open                                                            | Fixed                                                                                             |
| 5   | note       | `mpMenus` AC7.10 was not in the brief                                                                                 | Kept: the nightly rule asks for it ("Too long"), same cause, two words; its comment is corrected  |
| 6   | note       | The soak loses the guests' drawing load                                                                               | Named above                                                                                       |
| 7   | note       | Two claims within seconds could both pass                                                                             | Fixed: a second look after half a minute                                                          |
| 8   | note       | Fixes made after the review were not reviewed                                                                         | Fixed: the reviewer sees rounds that change `src/` or an assertion                                |
| 9   | note       | The nesting warning could be skipped                                                                                  | Fixed                                                                                             |

**Second look** at the fixes: no blocker left; three gaps and two notes in rare cases, all fixed: old session ids and "reverted" notes in a row (A), a
revert that would have removed the plan (B), a last package that dies after its merge (C), a plan changed by an answer but read from `main` (D), a
session that dies during a revert (E). No assertion is lost by `skipDrawing`; pictures the walk saves in a local run show a blank world.

## Decisions and deviations

- **The rules of the chain are a file of their own,** which every session reads from `main`. The prompt a session gets is nine lines, so nothing is
  passed on only in a prompt.
- **The first package takes over the plan's branch,** if the plan is not on `main` yet; every other one starts from `main` on a branch of its own.
- **The reviewer may open source files** around a changed place. With the diff alone it could not show most bugs. It must not read the report or commit
  messages, so it does not learn the builder's reasons.
- **The nesting limit** is a fifth stop rule: a restart by the owner, not a workaround.
- **A package that broke `main` is reverted** before the chain stops: otherwise `main` would not keep working.
- `CLAUDE.md`: the four rows of Language 1 moved to `docs/architecture.md`.

## The nightly at the start

The issue was for `0be3ac6` (green), one commit behind `main`. Run 51376184529 was dispatched for `93cd413`: green in every tier (778 tests), both quarantined tests 10 of 10 on that night's runners.

## Known issues

None open. The nightly after the merge (run 51391929130) had one red test, `helpLanguage` AC7.4
"world": the split page showed "Needs a pickaxe", the German page did not. As the pointer is locked
the browser may send one mouse move, which turns the view from the chest to the stone floor, on each
page by chance (seen on 2 of 6 local rounds). The notice is now in the test's list of texts that come
and go, next to the crosshair's hint. With the views forced apart the test failed 6 of 6 times before
and passed 6 of 6 after.

## Feel values, performance

None chosen; no code of the game changed.

## For the Pi side

Nothing.
