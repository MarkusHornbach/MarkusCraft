# Setup 1, package D2: creatures and fights

Plan: `docs/setup-1-plan.md`, section 9 (method: section 8). Branch `claude/setup-1-d2`. Built 2026-12-25 in a project thread (sonnet,
as in the plan's table), started by the coordinator with the owner's start message.

## What was built

Five nested files are at most 6 500 bytes. Text was moved word for word, with a pointer and a short rule in its place. Only Markdown
changed. One step and one commit per file.

| File                      | Before | After | What moved                                  | Where to                   |
| ------------------------- | ------ | ----- | ------------------------------------------- | -------------------------- |
| `src/creatures/CLAUDE.md` | 7 971  | 6 445 | the figure on screen; rooms                 | `docs/creature-details.md` |
| `src/enemies/CLAUDE.md`   | 7 893  | 6 085 | the screen; the bot; rooms                  | `docs/enemy-details.md`    |
| `src/health/CLAUDE.md`    | 7 884  | 5 892 | what is shown on screen; rooms              | `docs/health-details.md`   |
| `src/bot/CLAUDE.md`       | 7 467  | 6 069 | the walk check; health                      | `docs/bot-details.md`      |
| `src/combat/CLAUDE.md`    | 7 326  | 5 759 | the duel simulator and the bands; the arena | `docs/combat-details.md`   |

The headings stay in the nested files, so the references to "Rooms" and "Health" from other files still work.

## Every line of `docsMoved.mjs` (AC9.2)

`node scripts/docsMoved.mjs origin/main` on the five files: 55, 62, 69, 56 and 54 units, **0 not found**. There is no line to give a
reason for.

## Two questions per file (AC9.2)

Written before the review. The reviewer got the questions only, started from the nested file and answered before it opened the diff.

| File      | Question                                                         | Answer (the old line)                                             | Found |
| --------- | ---------------------------------------------------------------- | ----------------------------------------------------------------- | ----- |
| creatures | A host runs with `animals=off`: does a guest see creatures?      | no                                                                | yes   |
| creatures | How often per guest is the message `creatures` sent?             | `CREATURE_SEND_HZ` (5)                                            | yes   |
| enemies   | How long is a strike on a guest held, and when does it miss?     | `STRIKE_GRACE_MS` (150); a pose in the window out of reach        | yes   |
| enemies   | What does `poseOf` give, and how many draw calls for both tiers? | wind-up, slam, rest; one                                          | yes   |
| health    | How does the host limit a guest's fall value?                    | highest pose of `NET_FALL_WINDOW_MS` minus current, plus margin 2 | yes   |
| health    | At how many points do the hearts pulse?                          | 4 or less                                                         | yes   |
| bot       | What does the walk check never go through?                       | water, a solid block, a leaf                                      | yes   |
| bot       | How does the bot take fall damage, and what does a death do?     | `noteFall` submits `hurt fall`; a death fails the run             | yes   |
| combat    | What must hold for band row K1?                                  | the kiter is slower than the attentive B1 and never dies          | yes   |
| combat    | What happens to a band row that cannot hold?                     | listed in `KNOWN` with the report's reason                        | yes   |

## Review

By a sub-agent with fresh context (`chain.md`, section 5). No blocker. The fixes are in the commit that brings this report.

| No  | Severity   | Finding                                                            | Settled                                                                |
| --- | ---------- | ------------------------------------------------------------------ | ---------------------------------------------------------------------- |
| 1   | should fix | The `KNOWN` rule of the bands left the nested file without mention | Fixed: a half sentence in `src/combat/CLAUDE.md`                       |
| 2   | note       | "One draw call per species" left the creatures file                | Fixed: it is back in the stub                                          |
| 3   | note       | The moved enemies text points to "Rooms", which is one hop further | Kept: the text moved word for word, and the heading it names points on |
| 4   | note       | The `fightFailures` limit left the enemies file                    | Fixed: named in the stub                                               |
| 5   | note       | The report was not in the diff yet                                 | This file                                                              |

## Decisions and deviations

- **"Rooms" moved in creatures, enemies and health, not in combat:** combat was far enough below the target without it.
- New detail files per area where none existed; the bot's sections went into the existing `docs/bot-details.md`.

## Nightly

`main` stood at `a2a3477` and the issue "Nightly status" was at `eebd246`: dispatched at 20:22 UTC, run 51842942002. Its result is
read before the merge.

## Gate

Markdown only: the gate runs without `build` and `e2e`, and nothing is deferred. `npm run check` and `npm run build` passed after
each step.

No feel values, no game code. For the Pi side: nothing.
