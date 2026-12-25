# Setup 1, package S1: rules and tool

Plan: `docs/setup-1-plan.md`, section 6. Branch `claude/project-thread-8xpy3b` (the plan's branch; its pull request brings the plan along).
Built 2026-12-25 in a project thread (opus), started by the coordinator with the owner's message.

## What was built

- `.claude/skills/implement-plan/project-chain.md`: the chain inside a Claude Code project. The eight cases in one table, the coordinator, the package
  thread, the prompts, a pattern for the owner's start message, and the text for the project instructions (at most 2 500 characters).
- `SKILL.md` tells by the tools which mode applies; `chain.md` has one added paragraph that points to the new file; `docs/packages.md`: the limit of eight
  holds outside a project only.
- `docs/architecture.md`, "Waiting for CI in a cloud session": the way for project threads. `CLAUDE.md`: pointers.
- `scripts/docsMoved.mjs` with `scripts/ci/docsMoved.test.ts`: lists every sentence, list item and table row of a file's old text that stands in no rule file any more.

## Tools of a project thread, tried

Completes the table of the plan's section 2. All times UTC, 2026-12-25.

| What                       | Call                                                                | Result                                                                                                                                                                                                |
| -------------------------- | ------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Push to another branch     | `git push -u origin claude/project-thread-8xpy3b`                   | works (18:43), although the environment assigned `claude/project-thread-75wa8u`; the owner had allowed it in the start message                                                                        |
| Dispatch a workflow        | `gh api -X POST …/workflows/ci.yml/dispatches` with `inputs[files]` | works, run 51831555063 (18:47, green 18:51)                                                                                                                                                           |
| Sub-agent                  | `Agent`, type `general-purpose`                                     | works: the review below, about three minutes. `SendMessage` is not there, so a second look needs a new reviewer                                                                                       |
| Scheduled task on itself   | `create_trigger`, `0 * * * *`                                       | created at 18:38; the server moved it to minute 38. Fired at 19:38:23, about an hour after its creation, while the thread was idle; it brought the thread back. Deleted after the merge (plan, AC1.4) |
| One-time wake-up           | `send_later`, 12 minutes                                            | accepted, set for 19:00. Fired at 19:00:29                                                                                                                                                            |
| Own model, state, usage    | `get_session` without an id                                         | works: `session_context.model`, `rate_limit_info` (`status`, `resetsAt`), `lineage` depth 1 of 8                                                                                                      |
| Threads of the project     | `list_threads`, `read_project_chat`                                 | work: state, last activity and session id per thread (as `cse_…`); the owner's messages can be read                                                                                                   |
| Message to the coordinator | `message_coordinator`                                               | works ("delivered", 18:53)                                                                                                                                                                            |
| Pull request, watching it  | `gh api …/pulls`, `subscribe_pr_activity`                           | works: #149; a review request to its own author is refused (422). The green result woke the thread at 19:04:04, ten seconds after `CI result`                                                         |
| Merge                      | `gh api -X PUT …/pulls/<n>/merge`                                   | after this report; the result is in the issue "Chain status" (row S1), and S2 enters it into the pilot's report                                                                                       |

## Review

By a sub-agent with fresh context (`chain.md`, section 5) on the diff of `7584ee7`. It walked through all eight cases (AC1.2). All fixes are in the commit after it.

| No  | Severity   | Finding                                                                                          | Settled                                                                                                                                                                      |
| --- | ---------- | ------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | blocker    | "Resume the chain" with a thread that has merged and only watches: the next package never starts | Fixed: 2.6 goes by the last report; "merged" starts the next package                                                                                                         |
| 2   | should fix | The owner's answer for another package's row had no rule at the coordinator                      | Fixed: 2.5, "Answer for <package>"                                                                                                                                           |
| 3   | should fix | A resuming thread must both end and claim if the row names a dead session                        | Fixed: 3.1, points 2 and 5                                                                                                                                                   |
| 4   | should fix | Finished threads fit "stopped"; a wrong replacement could clear the next row's claim             | Fixed: only the current (newest) thread is checked; the next row is touched only while it is `waiting`                                                                       |
| 5   | should fix | A nudged thread that works without answering would be archived                                   | Fixed: the coordinator looks again; the thread is told to answer first (3.3)                                                                                                 |
| 6   | should fix | A replacement after the merge had no hourly task                                                 | Fixed: 3.1, point 4 and 3.2                                                                                                                                                  |
| 7   | should fix | Fix and revert branches are no longer authorised                                                 | Fixed as far as a session can: without the owner's word such a case is a stop (3.3). The pattern of the start message has the sentence; the owner decides whether to send it |
| 8   | should fix | The start message was attached at a first start only                                             | Fixed: always (2.1)                                                                                                                                                          |
| 9   | should fix | `docsMoved.mjs` cut at ":" and missed swapped rules behind labels                                | Fixed, with a test                                                                                                                                                           |
| 10  | note       | The tool compares words, not places; old plans are searched                                      | Said in the tool's header; the plan's wording stays. D1 to D4: the reviewer's questions (AC8.3) cover the place                                                              |
| 11  | note       | A folder as argument gives a useless listing                                                     | Left: harmless and visible                                                                                                                                                   |
| 12  | note       | A forgetful coordinator cannot see a replacement; the answers to "stopped twice" had no rule     | Fixed: the title says "replacement"; 2.4 has both answers                                                                                                                    |
| 13  | note       | Smaller ambiguities                                                                              | Fixed: "one thread builds at a time", `not needed`, the decision card also for the coordinator                                                                               |
| 14  | note       | The Language 1 line in `CLAUDE.md`, "Open", was replaced                                         | Named below                                                                                                                                                                  |

**Second look** (blocker 1 was fixed, so a new reviewer read the whole new diff, `923ccf9`): no blocker; all eight cases and all four kinds of "resume" get through; no way
found for two threads to build one package.

| No      | Severity   | Finding                                                                                        | Settled                                                                                                 |
| ------- | ---------- | ---------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| 1, 2    | should fix | "Resume" could archive a thread that only waits, and never ended for one that stopped and died | Fixed: 2.6 and the short text: message first, archive only after 20 silent minutes without an exception |
| 3       | should fix | A thread that ends without a claim would count as the current one                              | Fixed: report "not claimed"                                                                             |
| 4       | should fix | A stop because fix branches are not allowed: no word on which row stops                        | Fixed: the rows stay, the question asks for that permission (3.3)                                       |
| 5       | should fix | A stop after a revert of the own package                                                       | Fixed: 3.7 points to `chain.md`, section 2                                                              |
| 6       | should fix | A plan that is not on `main`                                                                   | Fixed: the start message names the branch                                                               |
| 7       | should fix | The template for one part is longer than a message may be                                      | Fixed in `SKILL.md`                                                                                     |
| 8 to 10 | note       | Exceptions not looked at again; the checks after the second stop; a missed "merged"            | Fixed                                                                                                   |
| 11      | note       | A resumed thread may have the model of the package before                                      | Left: the plan wants the difference written down; hourly tasks of all archived threads are deleted now  |
| 12      | note       | The fallback without GitHub access was missing                                                 | Fixed                                                                                                   |
| 13, 14  | note       | Two deviations                                                                                 | Named below                                                                                             |

## Decisions and deviations

- **`docsMoved.mjs` does not search reports,** although a `CLAUDE.md` names some: a package's own report lists the missing sentences and would hide them.
- It compares **whole units**: a sentence that only gained words ("never" → "never on Fridays") is listed too. Stricter than the plan asks.
- The replacement of a thread that was lost after its merge builds nothing; the next package gets a fresh thread with its own model.
- After a stop the answer comes to the thread that stopped, and it goes on itself; a new thread is only needed if it is gone.
- `CLAUDE.md`, "Open": the line on Language 1 (built; its rows are in `docs/architecture.md`) made room for Setup 1. Already in the plan's commit.
- The coordinator said that the project's language to the owner is English now; the repository's rules are not touched by that.

## Nightly

At the start the issue "Nightly status" was green for `1fa5a6e`, `main`'s head: nothing to dispatch.

## Gate

Run 51832761646 on `361e05d`: green in about 7 minutes, nothing deferred. After it only this report changed.

## Known issues, and what comes next

- Not shown here: what the coordinator does. The pilot shows it.
- `rate_limit_info.status` was only seen as `allowed`; the value while a limit is in force is not known, so the rule describes it in words.
- Before the pilot: the owner's part, plan section 7.

No feel values, no game code. Nothing for the Pi side.
