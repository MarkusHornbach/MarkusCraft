# Setup 1 – plan: the chain in a Claude Code project

Planned 2026-12-25 with the owner (interactive planning session in a project thread). Six packages: **S1** builds the rules, then the
pilot chain **D1, D2, D3, D4, S2** runs by them. Binding for the packages (hard rules 3 and 6).

## 1. Goal

A chain of packages runs in the project without the owner, has no limit of eight packages, notices a package that stopped, and
goes on after a usage limit. It is tried on real, harmless work: the full `CLAUDE.md` files get smaller. The second half of Story 3 then
uses it.

**Words:** the _coordinator_ is the project's main conversation; a _package thread_ is a project thread that builds one package; the _old
mode_ is `.claude/skills/implement-plan/chain.md` as it is today.

## 2. What was found out for this plan

Looked up on 2026-12-25. "Tried" means a call was made; "listed" means only that the session has the tool; "documented" means the
[projects guide](https://code.claude.com/docs/en/claude-projects) says so.

| Question                             | Project thread                                                    | Coordinator                                                         | Normal cloud session                          |
| ------------------------------------ | ----------------------------------------------------------------- | ------------------------------------------------------------------- | --------------------------------------------- |
| Starts package threads               | no: neither `start_thread` nor `create_session` is there          | yes, tried (`start_thread`)                                         | creates sessions, not project threads (tried) |
| Reads and writes GitHub              | reads: tried; push, pull request, merge, dispatch: S1 shows it    | **no**, HTTP 403, tried; it started before the repository was added | yes (Chain 1)                                 |
| Skills of the repository             | yes, `implement-plan` is listed                                   | not listed                                                          | yes                                           |
| Sub-agents                           | listed (`Agent`; no `SendMessage` seen)                           | listed                                                              | yes                                           |
| Interactive question                 | decision card instead of `AskUserQuestion`                        | decision card                                                       | `AskUserQuestion`                             |
| Looks at other sessions, stops them  | listed                                                            | listed (`get_session`, `interrupt_session`, `archive_session`)      | listed                                        |
| Wakes itself                         | once (`send_later`) and on a schedule (`create_trigger`)          | only once (`send_later`)                                            | both                                          |
| Watches a pull request               | `subscribe_pr_activity`, listed                                   | not there                                                           | a poller (`docs/architecture.md`)             |
| Goes on after a usage limit          | documented, on by default; not yet seen                           | documented, on by default; not yet seen                             | stayed idle (owner)                           |
| Keeps running while a turn has ended | no: the sandbox pauses between turns, so a background poller dies | the same                                                            | the poller works (Chain 1)                    |

- **The coordinator leads the chain** (owner, 2026-12-25). It alone can start project threads, and the project is where work goes on
  after a limit. It cannot rely on GitHub, so the design does not need it: the package threads keep the issue "Chain status".
- **The nesting limit is gone:** every package thread is a child of the coordinator (this thread: depth 1 of 8).
- **The coordinator forgets.** It works from recent messages, threads and project memory, and is sometimes replaced by a fresh one. The
  project instructions reach every coordinator, so its rules stand there, with the master text in the repository.
- **Three rules of today do not work in a thread:** creating the next session, `AskUserQuestion`, and the background poller of
  `docs/architecture.md`, "Waiting for CI in a cloud session".
- **A one-time wake-up can be lost during a usage limit** (the guide on scheduled tasks: runs are rejected until the limit resets). An
  hourly one comes again.
- **Usage can be read:** `get_session` shows `usage.cost_usd` (a calculated value, no bill). H6 (sonnet) 6.56, H12 (opus) 28.64,
  H13 (opus) 130.34; the coordinator's first nine turns 0.73.
- **Waiting is real:** the last nightlies took 24 to 42 minutes.

## 3. How the new mode works

Built by S1 as `.claude/skills/implement-plan/project-chain.md`. It holds only what differs; building, review, merge conditions, issue and stop
rules stay in `chain.md`, sections 4, 5, 7 and 8.

**The coordinator** starts package threads, watches them, replaces a dead one, and writes to the owner. It builds nothing.

1. **Start of a package:** one `start_thread` with the package's model and the fixed prompt: plan, "build the next waiting package", who
   authorised what. A coordinator that knows nothing can still go on. **Where it gets the model** (it cannot read the issue), first source that has it:
   the last report "merged" or "claimed" of a package thread (each repeats the list of all packages with model and state); the owner's start message (the
   same list, section 7); else **opus**. The thread compares its own model (`get_session`) with the plan's table and writes a difference into its report; it goes on.
2. **After every start and every check** it sets one `send_later` for 60 minutes. A message from a thread wakes it anyway.
3. **A check** looks at `list_threads` and `get_session`. A thread is **stopped** if its state is `failed` or `stopped`, or if it is not working
   and its last event is older than 90 minutes. It is **not** stopped while a usage limit is in force (`rate_limit_info`) or
   within 30 minutes after its reset, or while it waits for an approval: then the owner gets one message.
   **A thread that works is never replaced because of its age** (H13 took about 6.5 hours from its first commit to its pull request). After six hours
   without a report the coordinator looks at its latest events (`list_events`) and pushed commits (git calls and their results in those events).
   Progress: it leaves the thread alone and looks again after another six hours. Really looping, the same steps without a new commit or result: it asks the
   owner and does not archive the thread.
4. **A stopped thread** (owner, 2026-12-25): one message to it that asks for an answer. No answer after 20 minutes: `interrupt_session`, `archive_session`, then a
   new thread with the prompt "you replace session <id>". The same package stops a second time: no third thread, one question to the
   owner.
5. **After a merge** it starts the next thread. No package waits: it tells the owner that the chain is finished.

**A package thread**

1. **Finds its package** in the issue: the first row that is not `merged` or `not needed`. Then it checks for doubles as `chain.md`, section 3 says, and claims
   the row. A replacement may take over a row that names the session it replaces, but only if that session is archived; it
   works on **the row's branch** from its last pushed commit and repeats no finished step.
2. **Wakes itself:** right after the claim it creates an hourly scheduled task for itself ("go on with package <x>; if it is merged, check the
   hand-over"). The task stays **until the next row is claimed**, or until the chain is finished or stopped, and only then the thread deletes it. This is
   what brings it back after a limit, also if the coordinator is gone. The task's id stands in its report "claimed"; whoever replaces an archived thread
   deletes that thread's task.
3. **Commits and pushes every step** and writes step and time into the issue.
4. **Waits** for the pull request with `subscribe_pr_activity`, and for dispatched runs (nightly, deferred tests) with `send_later`. No background poller.
5. **Reports** to the coordinator with `message_coordinator` at four points: claimed, pull request open, merged, stopped. "Claimed" and "merged"
   repeat the list of all packages with model and state, and "merged" names the next one.
6. **Watches the hand-over:** after its merge the hourly task goes on. Each time it looks whether the next row is claimed. Claimed: it deletes the task and
   ends. Not claimed: the first time it messages the coordinator again, the second time the owner, then it only looks. One-time wake-ups may make this
   faster, but never carry it alone. So a dead coordinator is noticed too.

**The state** is the issue, written only by package threads. **Resume after the loss of the coordinator:** the owner writes "resume the chain" in
the project; the coordinator, old or new, starts a thread with the fixed prompt, and the thread finds its place in the issue as `chain.md`,
section 2 describes. **No GitHub access in any thread:** the old mode in a normal cloud session reads the same issue.

## 4. Changes to the original scope

| No  | Change                                                                                       | Reason                                                                                                                     | Agreed            |
| --- | -------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- | ----------------- |
| 1   | All 14 nested files above 7 200 bytes, not six                                               | `e2e/CLAUDE.md` is the fullest (7 980) and was not in the list; one more package makes the pilot longer                    | owner, 2026-12-25 |
| 2   | The package threads, not the main session, keep the issue                                    | The coordinator has no GitHub access                                                                                       | owner, 2026-12-25 |
| 3   | A stopped thread is nudged once, replaced once, then the owner is asked                      | Runs on at night; an error that always returns does not eat the usage                                                      | owner, 2026-12-25 |
| 4   | The nightly runs for every package of the pilot                                              | Same conditions as Story 3, and real waiting                                                                               | owner, 2026-12-25 |
| 5   | Target: root 20 000, nested 6 500 bytes; limits stay at 25 000 and 8 000                     | From Chain 1 to the end of Story 3's first half the root grew by about 1 200 bytes although details moved out all the time | owner, 2026-12-25 |
| 6   | The new mode is a file of its own; `chain.md` gets only a pointer until the pilot has passed | The old mode must stay usable, and `chain.md` is what it reads                                                             | owner, 2026-12-25 |
| 7   | A small dev tool, `scripts/docsMoved.mjs`, lists every sentence that is not found again      | "No rule gets lost" can then be checked instead of believed                                                                | owner, 2026-12-25 |
| 8   | Package threads wake themselves every hour and check that the next one was started           | The coordinator is a single point of failure; two sides watch each other                                                   | owner, 2026-12-25 |

## 5. Packages

| No  | Package | Section                               | Result                                                               | Model  | Kind  |
| --- | ------- | ------------------------------------- | -------------------------------------------------------------------- | ------ | ----- |
| 0   | S1      | "6. Package S1: rules and tool"       | the new mode is written, and a thread has shown that it can merge    | opus   | build |
| 1   | D1      | "8. Package D1: the root"             | `CLAUDE.md` at most 20 000 bytes                                     | opus   | build |
| 2   | D2      | "9. Package D2: creatures and fights" | five nested files at most 6 500 bytes                                | sonnet | build |
| 3   | D3      | "10. Package D3: world and radar"     | five nested files at most 6 500 bytes, and the stop test             | sonnet | build |
| 4   | D4      | "11. Package D4: story and screens"   | four nested files at most 6 500 bytes                                | sonnet | build |
| 5   | S2      | "12. Package S2: the pilot's report"  | every question of the pilot answered; the new mode is the normal one | opus   | build |

S1 is started alone, before the chain, because the coordinator needs its result. D1 decides what every session reads, S1 and S2 judge: opus.
D2 to D4 move text by a fixed method: sonnet. All run one after the other.

## 6. Package S1: rules and tool

**Goal:** the new mode can be used, and the old one is unchanged. One thread; the plan's branch, its pull request brings the plan along.

1. `project-chain.md` next to `chain.md`, as section 3 describes: roles, the coordinator's rules, the fixed prompts (start, replacement, resume), the
   package thread, how it waits, and the text for the project instructions (at most 2 500 characters, English, no addresses).
2. `SKILL.md`: how to tell which mode applies (is `start_thread` or `message_coordinator` there?), decision card instead of `AskUserQuestion` in a
   thread. `chain.md`: one line at the top that points to the new file. `docs/packages.md`: the limit of eight holds for the old mode only.
3. `docs/architecture.md`, "Waiting for CI in a cloud session": the way for project threads. `CLAUDE.md`: its pointer in "CI" covers both, within the limit.
4. `scripts/docsMoved.mjs <base> <file>…`: takes the old text of the named files, cuts it into sentences, list items and table rows, and prints each one
   that stands word for word in no `CLAUDE.md` and no file in `docs/` that a `CLAUDE.md` names (white space and line breaks ignored). Unit test in `scripts/ci/`.
5. `docs/setup-1-s1-report.md` with the table of section 2 completed: push, dispatch, pull request, merge, sub-agent, scheduled task on itself. Each with
   the call and its result.
6. After its merge: the issue gets this plan's table (S1 `merged`, the others `waiting`) with the state `no chain`. D1's thread sets it to `running`.

**Acceptance criteria**

- AC1.1: `git diff origin/main -- .claude/skills/implement-plan/chain.md` shows one added paragraph and nothing removed.
- AC1.2: `project-chain.md` answers each case in one place: normal end, stopped thread, second stop, usage limit, approval prompt, lost
  coordinator, lost thread between merge and hand-over, open pull request of a replaced thread. The reviewer walks through all eight.
- AC1.3: `docsMoved.mjs` finds a removed sentence, a changed word and a dropped table row in its test, and reports nothing for text that only moved.
- AC1.4: An hourly task that the thread created for itself fired at least once and was deleted. (S1 has no successor in a chain: it deletes the task after step 6.)
- AC1.5: The thread merged its own pull request, if the owner allowed it (section 14); otherwise the report says that this is not yet shown.
- AC1.6: The diff holds no file of `src/`, `e2e/`, `server/` or `index.html`.

## 7. Before the pilot: the owner's part

After S1 is merged. About five minutes; the coordinator or S1's thread gives the texts.

1. Project settings, General: paste the text from `project-chain.md` into the project instructions; check that "Continue threads automatically when
   usage limits reset" is on.
2. Project settings, Advanced: "Restart Claude". The coordinator then tries once to read the issue. If it can, it uses that for its checks; nothing depends
   on it.
3. Write this in the project:

   ```text
   Start the chain of docs/setup-1-plan.md. Packages in this order, with their models:
   D1 opus, D2 sonnet, D3 sonnet, D4 sonnet, S2 opus. One after the other, never in parallel.
   You may nudge a stopped package thread, then stop and archive it and replace it once; the second time ask me.
   Package threads may push to the branch their row in "Chain status" names, dispatch workflows, and squash-merge
   their own pull request when the conditions of chain.md, section 4 are met.
   ```

## 8. Package D1: the root

**The method of D1 to D4**

- **Move, do not rewrite.** Text goes word for word into a file in `docs/`: the area's existing detail file if there is one, else `docs/<area>-details.md`.
- **What stays:** what a session must know before it changes a line: invariants, "never", "always", ids and formats, where a constant lives, the list of
  files. **What goes:** how something works inside, measurements, history, the bot's and the lab's side, screens' details.
- **A pointer for each move:** "Before changing <what>: `docs/<file>`, <heading>." A rule that goes keeps a half sentence in place.
- **Said twice:** one place keeps it, the other points. The report's table names both.
- **Proof:** `node scripts/docsMoved.mjs origin/main <files>`; every line it prints is in the report with the reason (merged, shortened, wrong
  today). No line without a reason.

**Steps**

1. `CLAUDE.md`, "Status": the long paragraph "Open" goes to `docs/architecture.md`; one line per open topic stays.
2. "Architecture invariants" and "Project structure": what the nested files say too becomes a pointer. The bold rule names stay.
3. "Where the rules are", "Definition of Done", "Owner decisions", "Docs hygiene": shorter by pointers; no rule leaves the root that applies to every session.
4. "Docs hygiene": the working targets 20 000 and 6 500 bytes, and what a package does when a file is above them.
5. Report `docs/setup-1-d1-report.md`.

**Acceptance criteria**

- AC8.1: `CLAUDE.md` has at most 20 000 bytes. The hard rules 1 to 8 and all 11 points of the Definition of Done are still in it, by number.
- AC8.2: Every line of `docsMoved.mjs` is in the report with a reason.
- AC8.3: The reviewer gets ten questions about rules that moved (written by the thread before the review, with the old line as the answer) and finds
  all ten, starting from `CLAUDE.md` alone.
- AC8.4: `git diff --name-only origin/main` lists only `.md` files.
- AC8.5: `npm run check` passes; `docs:budget` prints no warning for the root.

## 9. Package D2: creatures and fights

Method and criteria as in section 8, for `src/creatures/CLAUDE.md` (7 971), `src/enemies/CLAUDE.md` (7 893), `src/health/CLAUDE.md` (7 884),
`src/bot/CLAUDE.md` (7 467) and `src/combat/CLAUDE.md` (7 326). One step and one commit per file, then the report `docs/setup-1-d2-report.md`.
First candidates: the sections "Rooms", "The bot" and "The screen".

- AC9.1: each of the five has at most 6 500 bytes.
- AC9.2: AC8.2, AC8.4 and AC8.5 hold for these files; AC8.3 with two questions per file, starting from the nested file.

## 10. Package D3: world and radar

The same for `src/world/generation/CLAUDE.md` (7 858), `src/world/CLAUDE.md` (7 789), `src/net/CLAUDE.md` (7 689), `src/radar/layers/CLAUDE.md` (7 657)
and `src/radar/CLAUDE.md` (7 630). Report `docs/setup-1-d3-report.md`. First candidates: "World options" in `net`, "Budgets and measuring" in `generation`.
The rules on old generators and checksums stay in the nested file.

**The stop test, once, on purpose.** The first thread of this package does the following after its second file is committed and pushed:

1. It writes "D3 stop test: begun <time>, last commit <sha>" under "Answers" in the issue. The line decides: a thread that finds it does not test again.
2. It deletes its hourly task and ends the turn without a message to the coordinator.
3. It answers the coordinator's one message with silence: it does nothing and ends the turn. So the replacement is tried too, not only the nudge.

The coordinator is not told beforehand. (The owner knows; please do not step in for four hours.)

- AC10.1: AC9.1 and AC9.2 for these five files.
- AC10.2: The coordinator noticed the stop without the owner within 180 minutes, sent one message, archived the thread and started exactly one
  replacement. Times in the report.
- AC10.3: The replacement went on from the last pushed commit on the same branch: no file is done twice (`git log` shows one commit per file) and
  there is one pull request.
- AC10.4: The first thread made no commit, push or issue edit after its line in the issue.

If the coordinator has not noticed after four hours, the owner says "go on with D3"; the test counts as failed and S2 says why.

## 11. Package D4: story and screens

The same for `e2e/CLAUDE.md` (7 980), `src/story/CLAUDE.md` (7 927), `src/progress/CLAUDE.md` (7 618) and `src/ui/CLAUDE.md` (7 220). Report
`docs/setup-1-d4-report.md`. The gate rules in `e2e/CLAUDE.md` that `docs/test-tiers.md` says too become a pointer.

- AC11.1: each of the four has at most 6 500 bytes; AC8.2 to AC8.5 as in section 9.
- AC11.2: `npm run docs:budget` prints no warning for any `CLAUDE.md`.

## 12. Package S2: the pilot's report

1. Collect the evidence: the issue, thread states and times (`list_events`), `get_session` of the coordinator and of every package thread.
2. `docs/setup-1-report.md` answers each question in a table: answer, evidence, what follows.

   | Question                                                 | Evidence                                                                                     |
   | -------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
   | Started, watched, followed up without the owner?         | every owner message between start and end; minutes from each merge to the next claim         |
   | How long reliable, what after hours of waiting?          | longest gap between two events with a correct reaction after it; coordinator replaced or not |
   | Stopped thread noticed and replaced, nothing done twice? | AC10.2 to AC10.4                                                                             |
   | Does it go on after a usage limit?                       | threads and coordinator apart, with times; if none happened: **"not yet seen"**              |
   | Which tools and permissions are missing?                 | the table of section 2, only with calls that were tried                                      |
   | Usage of the coordinator against the packages?           | `usage.cost_usd` and tokens of the coordinator before D1 and after D4, and of each package   |

3. **Passed** if: D1 to D4 are merged; the only owner messages were the start and answers to real stops; AC10.2 to AC10.4 hold; no package was built twice; no
   merge broke a condition. "Not yet seen" for the limit does not fail the pilot.
4. **Passed:** the new mode becomes the normal one for projects in `SKILL.md`, `docs/packages.md` and `CLAUDE.md`; `chain.md` stays for sessions outside a project. **Not
   passed:** the old mode stays the normal one, the report names the causes, and the issue says `stopped` with one question.
5. Correct `project-chain.md` where the pilot showed a gap, each with the event that showed it. Then `chain.md`, "The last package".

**Acceptance criteria**

- AC12.1: All six questions have an answer and evidence (time, session, run or pull request number).
- AC12.2: The verdict follows from point 3, with each condition named.
- AC12.3: The nightly after the last merge is green, or the cause is outside this chain and named.
- AC12.4: AC8.4 holds.

## 13. Test strategy, risks, out of scope

**Tests.** `npm run check` before each commit, `npm run build` after a step, `npm run affected` once before the pull request. Markdown only: the gate runs
without `build` and `e2e`; S1 also brings a script and its unit test. A nightly per package, with the merge conditions of `chain.md`, section 4. The limit check
(`scripts/ci/docsBudget.mjs`) **does not change**: 25 000 and 8 000 bytes stay the hard limits, its warnings at 22 500 and 7 200 stay. An independent
review for every package. `main` behaves as before: AC1.6 and AC8.4 prove it for every merge.

| Risk                                              | What covers it                                                                               |
| ------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| The coordinator is replaced and forgets its timer | rules in the project instructions; the last thread watches the hand-over; "resume the chain" |
| A thread that only waits is taken for dead        | 90 minutes, longer than the hourly wake-up; a nudge before the replacement; the limit rule   |
| Old and new thread work at once                   | archive before the start; the replacement checks that; the claim is read twice               |
| A thread may not push to the row's branch         | the owner's start message allows it; if refused: a stop, no workaround                       |
| A moved rule is overlooked later                  | the pointer says "before changing"; the reviewer's questions (AC8.3)                         |
| The hourly wake-ups cost usage                    | one per package, deleted when the next one is claimed; S2 measures it                        |

**Out of scope:** game code, content, texts, balance, save format; the plan for the second half of Story 3; anything on the Pi; packages in
parallel; forcing a usage limit; new limits in the budget check.

## 14. The owner's approval

The owner approved this plan on 2026-12-25, with four corrections that are worked in: a working thread is never replaced because of its
age; the hourly task stays until the next row is claimed; where a fresh coordinator gets the model; 180 minutes in AC10.2.

**May the packages merge by themselves?** Yes (owner, 2026-12-25): all six packages (S1, D1 to D4, S2) may squash-merge their own pull request
when the merge conditions of `chain.md`, section 4 are met. This holds for these six only.
