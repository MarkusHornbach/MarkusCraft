# Setup 1: the pilot's report

Plan: `docs/setup-1-plan.md`, section 12 (package S2). Branch `claude/setup-1-s2`. Written 2026-12-26 in a project thread (opus, as in the
plan's table). The pilot is the chain D1, D2, D3, D4, from the owner's start message to the start of S2. All times UTC;
from 18:00 to 23:59 they are of 2026-12-25, from 00:00 on of 2026-12-26.

**Where the numbers come from:** the events and the record of each session (`list_events`, `get_session`), the thread list, the issue
"Chain status" and GitHub. The coordinator's messages, calls and results were read from the owner's first message (19:50) on. The package threads'
events were searched by a script for errors, refusals, merges and timers (missing: the first eight minutes of D1 and the first minute or two
of D2 and of D3's replacement); every message in their threads was read.

## The six questions (AC12.1)

| Question                                                 | Answer                                                                                                                                                                                                        | Evidence                                                                                                                                                                                                                                | What follows                                                                                                                                |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Started, watched, followed up without the owner?         | **Yes.** Four packages in 4 h 41 min. The next package had claimed its row 45 seconds to 2 min 10 s after each merge (table below)                                                                            | The owner wrote twice in the project after the start of the coordinator's work: the start message (19:51:52) and an order for S2 (00:01:28, during D4). In the package threads they wrote nothing                                       | The second message moved nothing in D1 to D4, but it is neither the start nor an answer to a stop: see "Verdict"                            |
| How long reliable, what after hours of waiting?          | **Reliable over the whole time; hours of silence were not seen.** The longest gaps between two events of the coordinator were 60 and 61 minutes, both ended by its own timer, both followed by the right step | 21:03:01 to 22:03:25: it saw D3 silent for 54 minutes, "not yet 90", set the next timer. 22:03:35 to 23:04:38: 115 minutes, one message. One coordinator session (`session_01VNRcw25kBgDVBVW6aCQDrH`) from 19:50 on, not replaced       | A coordinator that is lost or replaced in the middle of a chain is **not yet seen**. The rules for it stand (`project-chain.md`, 1 and 3.6) |
| Stopped thread noticed and replaced, nothing done twice? | **Yes,** AC10.2 to AC10.4 hold (checked again here, not only copied from D3's report)                                                                                                                         | The first D3 thread's last event 21:09:34; one message 23:04:42; `interrupt_session` 23:25:39, `archive_session` 23:25:41; one replacement 23:25:51. #152 has one commit per file, `3c0a0f7` (21:09:12) is the last of the first thread | It took 136 of the 180 minutes. The 90 minutes were over at 22:39; the next look came 25 minutes later                                      |
| Does it go on after a usage limit?                       | **Not yet seen,** neither for a thread nor for the coordinator                                                                                                                                                | `rate_limit_info.status` was `allowed` in every event read; the five-hour window was never used by more than 31 %                                                                                                                       | The rule stays as it is. The first limit in a real chain belongs in that chain's report                                                     |
| Which tools and permissions are missing?                 | In a thread: starting threads, `SendMessage` to a reviewer, a poller that outlives the turn. For the coordinator: GitHub. Nothing that a package needs was refused                                            | Section "Tools and permissions"                                                                                                                                                                                                         | Nothing to change: the design needs none of them                                                                                            |
| Usage of the coordinator against the packages?           | The coordinator 2.88, the packages 11.86: **about a fifth of the whole chain.** 1.10 of the 2.88 is the extra cost of two wake-ups with an expired cache                                                      | Section "Usage"                                                                                                                                                                                                                         | The timer goes from 60 to 55 minutes (owner, 00:01:28)                                                                                      |

**From merge to claim** ("claimed" is the time of the thread's report):

| Package | Thread started | Claimed  | Pull request  | Merged   | Until the next claim            |
| ------- | -------------- | -------- | ------------- | -------- | ------------------------------- |
| D1      | 19:51:58       | 19:53:12 | #150 20:10:20 | 20:21:25 | 2 min 10 s (D2)                 |
| D2      | 20:21:38       | 20:23:35 | #151 20:38:32 | 21:01:48 | 1 min 11 s (D3)                 |
| D3      | 21:02:01       | 21:02:59 | –             | –        | the stop test                   |
| D3 (2)  | 23:25:51       | 23:26:57 | #152 23:44:12 | 23:48:43 | 1 min 20 s (D4)                 |
| D4      | 23:49:02       | 23:50:03 | #153 23:56:39 | 00:32:50 | 45 s (S2, its row in the issue) |

## The coordinator's cache (the owner's question)

**Two of its 19 wake-ups found the cache expired,** and these are exactly the two that the 60-minute timer caused. Between the start
message and the start of S2 the coordinator worked 19 turns.

| Woken by                               | Turns | Gap to its last request | Cache                                                               |
| -------------------------------------- | ----- | ----------------------- | ------------------------------------------------------------------- |
| the 60-minute timer, 22:03:25          | 1     | 60.4 minutes            | **expired:** 42 921 tokens read, 62 237 written                     |
| the 60-minute timer, 23:04:38          | 1     | 61.0 minutes            | **expired:** 42 921 tokens read, 80 342 written                     |
| the 20-minute timer (second look)      | 1     | 20.9 minutes            | there                                                               |
| messages of threads, the owner's words | 16    | at most 31 minutes      | there: 660 to 1 660 tokens written by the first request of the turn |

- 42 921 tokens stayed readable both times: the common beginning of the prompt, not the conversation.
- **The cost:** about 61 600 and 79 100 tokens were written again that would otherwise have been read, about 0.48 and 0.62. (Calculated
  from the events: one million tokens written cost 8, read 0.20.)
- `send_later` rounds up to the next full minute and the turn began up to 38 seconds after it. A 55-minute timer therefore wakes the
  coordinator after about 56 minutes, inside the hour. The other 60-minute timers never fired: a merge came first.
- The hourly task of a package thread stays as it is (owner): a schedule cannot run more often.

## Usage

`usage.cost_usd` of `get_session`: calculated from list prices, no bill.

| Session                      | Model  | Cost      | Tokens read from the cache | Written to it | Output  |
| ---------------------------- | ------ | --------- | -------------------------- | ------------- | ------- |
| coordinator before the start | opus   | 0.39      | 204 093                    | 42 059        | 858     |
| coordinator after D4         | opus   | 3.28      | 4 633 814                  | 259 795       | 13 416  |
| **coordinator, the pilot**   | opus   | **2.88**  | 4 429 721                  | 217 736       | 12 558  |
| D1                           | opus   | 5.35      | 8 551 578                  | 381 083       | 49 347  |
| D2                           | sonnet | 1.84      | 6 590 628                  | 257 885       | 28 944  |
| D3, first thread             | sonnet | 1.07      | 1 323 308                  | 212 535       | 8 801   |
| D3, replacement              | sonnet | 2.08      | 7 586 448                  | 275 476       | 38 397  |
| D4                           | sonnet | 1.51      | 4 270 229                  | 238 402       | 27 137  |
| **the packages**             |        | **11.86** | 28 322 191                 | 1 365 381     | 152 626 |

- "After D4" includes the turn that started S2; D4's last look at the hand-over is missing.
- With a cache that was still there at those two wake-ups the coordinator would have cost about 1.78.
- **The hourly wake-ups of the package threads** (plan, section 13): none fired in D1 to D4, so they cost nothing here, and what one costs is not measured.
- S1 (opus, before the pilot): 5.98. For comparison, Story 3: H6 6.56, H12 28.64, H13 130.34 (plan, section 2). The coordinator's share
  should fall when packages are larger, because it does little per hour; that is an expectation, not measured. Its context grew from 80 000 to
  162 000 tokens in the pilot, and every turn reads it.

## Tools and permissions

The plan's section 2 again, only with calls that were tried. S1's report has the calls of a thread in detail.

| What                                | Package thread                                                                                                             | Coordinator                                                                                                     |
| ----------------------------------- | -------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| Starts package threads              | the tool is not there                                                                                                      | works: `start_thread`, six times, also with the model and the owner's messages                                  |
| Reads and writes GitHub             | works: push to the row's branch, issue, pull request, dispatch, merge (#149 to #153, each merged by its own thread)        | **refused,** HTTP 403 (19:50:34), also after "Restart Claude"; the answer names `add_repo`, which was not tried |
| Asks for a review by the own author | refused, HTTP 422; harmless                                                                                                | –                                                                                                               |
| Sub-agent                           | works (`Agent`), in every package; no `SendMessage`                                                                        | not tried                                                                                                       |
| Looks at sessions, stops them       | works: `get_session`, `list_events`, `list_threads`                                                                        | works: these, `interrupt_session`, `archive_session`                                                            |
| Skills of the repository            | `implement-plan` is listed (S2); its files were read directly                                                              | not tried                                                                                                       |
| Wakes itself                        | works: `send_later`; the hourly task was created by every thread, but no package ran long enough for it to fire (S1's did) | works: `send_later`, and `delete_trigger` for a timer that is no longer needed                                  |
| Watches a pull request              | works: `subscribe_pr_activity`                                                                                             | not tried                                                                                                       |
| Messages                            | works: `message_coordinator`, `request_decision` (S2)                                                                      | works: `message_thread`, with the owner's message attached                                                      |
| Goes on after a usage limit         | not yet seen                                                                                                               | not yet seen                                                                                                    |

No call that a package needed was stopped by a permission prompt in the events read.

## Verdict (AC12.2)

**Passed.** Four of the plan's five conditions hold. The fifth, on the owner's messages, does not hold to the letter; the owner decided on 2026-12-26 (07:53) that the message of
00:01:28 does not count against the pilot. So the changes under "Normal mode" below are merged (plan, section 12, point 4).

| Condition (plan, section 12, point 3)                    | Holds?                | Evidence                                                                                                                                                                                |
| -------------------------------------------------------- | --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D1 to D4 are merged                                      | yes                   | #150, #151, #152, #153                                                                                                                                                                  |
| The only owner messages: the start, and answers to stops | **not to the letter** | There was no real stop, so only the start was allowed. The message of 00:01:28 is an order for S2 (timer, cache count). It asked nothing of the running chain, and D4 went on untouched |
| AC10.2 to AC10.4 hold                                    | yes                   | the third question above                                                                                                                                                                |
| No package was built twice                               | yes                   | one branch and one pull request per package; D3's replacement repeated no file                                                                                                          |
| No merge broke a condition                               | yes                   | Table below                                                                                                                                                                             |
| The usage limit                                          | not yet seen          | does not fail the pilot (plan)                                                                                                                                                          |

**The merges.** For each: `CI result` green on the head commit, no review thread, no comment, only Markdown changed (nothing deferred), every
finding of the review settled in the package's report, and a green nightly of the `main` it started from.

| Pull request | Gate run    | Green    | Nightly (on)            | Green    | Merged   |
| ------------ | ----------- | -------- | ----------------------- | -------- | -------- |
| #150 (D1)    | 51842251276 | 20:21:03 | 51839343322 (`eebd246`) | 20:15:12 | 20:21:25 |
| #151 (D2)    | 51844786165 | 20:43:07 | 51842942002 (`a2a3477`) | 20:46:01 | 21:01:48 |
| #152 (D3)    | 51866048978 | 23:48:18 | 51847617732 (`a063851`) | 21:27:24 | 23:48:43 |
| #153 (D4)    | 51867545154 | 00:03:30 | 51866668675 (`aac6c95`) | 00:16:10 | 00:32:50 |

S1 merged its own pull request too (#149, 19:47:14; gate run 51837926664), which its report could not show yet.

## What changed in `project-chain.md`

| Change                                                                                               | The event that showed it                                                                                                                                                                             |
| ---------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2.2 and section 5: the coordinator's timer is 55 minutes, not 60                                     | the wake-ups at 22:03:25 and 23:04:38 with an expired cache; ordered by the owner at 00:01:28                                                                                                        |
| 2.1 and section 5: a message the owner wrote for a later package goes along when that package starts | the owner's message at 00:01:28. No rule said what to do with it; the coordinator wrote a note for itself and attached the message at 00:33:02                                                       |
| 3.3: a question on which only the merge depends is asked at once, and the work goes on               | this package: the question on the verdict (00:36) was there before the report was written; a stop would have left the rest undone                                                                    |
| `SKILL.md`: two places still sent a project to `chain.md`                                            | the review of this package (finding 2)                                                                                                                                                               |
| 3.4: the first look at a dispatched nightly after 25 minutes, then every 10                          | the four nightlies of the chain took 23 to 26 minutes. D4's was green at 00:16:10, its timer (35 minutes) fired at 00:32:32; D2's was green at 20:46:01, merged 21:01:48. About 16 minutes idle each |

**Normal mode** (plan, section 12, point 4). `SKILL.md`, `docs/packages.md`, `CLAUDE.md` and `project-chain.md` say that inside a project the chain runs by
`project-chain.md`. `chain.md` is unchanged: it stays the way outside a project, and it holds what both have in common.

The owner pasted the new section 5 of `project-chain.md` into the project instructions on 2026-12-26.

## Review

By a sub-agent with fresh context (`chain.md`, section 5) on the diff of `0f5f62a`, with an extract of the raw events to check the numbers. No blocker; every
number the extract covers was right. The fixes are in the commit after it.

| No  | Severity   | Finding                                                                                                    | Settled                                                                              |
| --- | ---------- | ---------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| 1   | should fix | The verdict is open while the diff already holds the changes for "passed"; what a "yes" means was not said | Both outcomes were said, and nothing was merged before the owner's answer ("passed") |
| 2   | should fix | `SKILL.md` still sent a project to `chain.md` in two places                                                | Fixed                                                                                |
| 3   | should fix | The dates of the times before 21:00 were not said                                                          | Fixed                                                                                |
| 4   | should fix | The cost of the hourly wake-ups was not reported                                                           | Fixed: none fired, so not measured                                                   |
| 5   | note       | 1.10 is the extra cost of the expired cache, not of the wake-ups                                           | Fixed                                                                                |
| 6   | note       | "One to two minutes" did not match the table                                                               | Fixed                                                                                |
| 7   | note       | The row on skills was missing                                                                              | Fixed                                                                                |
| 8   | note       | 2.1 and section 5 differed on the owner's extra messages                                                   | Fixed: the wider wording                                                             |
| 9   | note       | The rule on questions was departed from and left as it was                                                 | Fixed: 3.3                                                                           |
| 10  | note       | The falling share of the coordinator is an expectation                                                     | Marked as one                                                                        |
| 11  | note       | What is still open left the lists                                                                          | Fixed: "Open topics"                                                                 |

## Decisions and deviations

- **A question while building:** `project-chain.md`, 3.3, wanted a stop for it. The card was posted at once and the work went on, because
  only the merge depends on the answer; 3.3 says so now.
- **Setup 1 left the list "Open"** in `CLAUDE.md` and "Open topics" in `docs/architecture.md`: all six packages are built.
- **The stop is noticed late by design:** 90 minutes of silence are looked at only once per timer. With 55 minutes the worst case is about
  147 minutes to the message and 168 to the replacement, still below 180. A timer set for the moment when the 90 minutes are
  over would be faster; not built, because nothing failed.
- The nightly's time in 3.4 is for a dispatched run in this chain; a scheduled one took 42 minutes on 2026-12-25.

## Nightly (AC12.3)

At the start the issue "Nightly status" was green for `aac6c95`, and `main` stood at `ade9439`: dispatched at 00:33 UTC, run 51871490951.
Green at 00:56 (23 minutes): the whole browser suite, coverage, brakes and perf.
This is the nightly after D4, the last merge of the pilot.
**After this package's own merge** (`27ef798`, run 51919688362): one browser test failed, `e2e/helpLanguage.spec.ts` "AC7.4: English with German help, mouse
960 × 540 (world)"; everything else was green. The cause is outside this chain, which changed no game code and no browser test: the test is unstable (1 of 20 failed in
repeat run 51922536487 on `main`). It is quarantined with its cause in `tests/quarantine.json` (owner, 2026-12-26).

## Gate

Markdown only (AC12.4): the gate runs without `build` and `e2e`, and nothing is deferred. Pull request #154: `CI result` green on `b5db8eb`
(run 51873219758); after it only this report changed.

## Known issues, and what comes next

- **Not yet seen,** and to be written down when it happens in a real chain: a usage limit, a lost coordinator, an approval prompt, a second stop of the same
  package, an hourly task that brings a thread back during a package.
- The pilot's packages were small (7 to 24 minutes from the claim to the pull request, without the pause of the stop test) and changed only Markdown. The second half of Story 3 will have packages of hours, with
  deferred tests and real fix rounds.

No feel values, no game code. For the Pi side: nothing.
