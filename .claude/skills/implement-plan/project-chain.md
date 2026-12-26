# Chain mode in a Claude Code project: a coordinator and package threads

**The normal way to run a chain in a project** (Setup 1, `docs/setup-1-report.md`): the same chain as
in `chain.md`, run by a project instead of by sessions that create each other. This file holds only
what differs. **Unchanged, and read there:** the steps before any work (`chain.md`,
section 3), building, testing and merging (section 4), the independent review (section 5), the issue
"Chain status" (section 7), the stop rules (section 8). Where the two disagree, this file wins inside
a project. It holds in a **project thread** (`message_coordinator` is there) and for the
**coordinator** (`start_thread` is there); everywhere else `chain.md` holds alone.

- **The coordinator** is the project's main conversation. It starts package threads, watches them,
  replaces a dead one and writes to the owner. It builds nothing and never edits the issue. It may
  have no GitHub access, and it forgets: its rules are in the project instructions (section 5).
- **A package thread** builds exactly one package, merges it, keeps the issue, and watches until the
  next package is claimed.
- **The state** is the issue "Chain status", written by package threads only. No limit of eight
  packages: every thread is a child of the coordinator. If no thread reaches GitHub, a normal cloud
  session reads the same issue and goes on by `chain.md` alone.

## 1. The eight cases, each in one place

| Case                                      | What happens                                                                                                                                                                                                                                                                 |
| ----------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Normal end**                            | The thread merges, writes the issue, reports "merged" and watches the hand-over (3.6). The coordinator starts the next thread; no package waits: it tells the owner that the chain is finished.                                                                              |
| **A thread stopped** (definition: 2.3)    | The coordinator sends it one message. No answer and still not working after 20 minutes: interrupt, archive, one new thread with the replacement prompt (2.4).                                                                                                                |
| **The same package stops again**          | The replacement gets one message too. No answer after 20 minutes: no third thread and no archiving; the coordinator asks the owner one question; what follows each answer is in 2.4.                                                                                         |
| **Usage limit**                           | Nobody is replaced while it is in force and for 30 minutes after its reset (2.3). The thread's hourly task brings it back (3.2); its reports wake a coordinator whose own timer was lost.                                                                                    |
| **Approval prompt**                       | A thread that waits for an approval or an answer is not stopped. The coordinator tells the owner once, with the thread's link, and does nothing else (2.3).                                                                                                                  |
| **The coordinator is lost**               | The running thread goes on by itself. After its merge nobody claims the next row: it messages the coordinator once more, then the owner (3.6). The owner writes "resume the chain", and the coordinator starts the next package (2.6).                                       |
| **A thread is lost after its merge**      | The coordinator finds it stopped and replaces it as above. The replacement builds nothing: it finishes the row, creates its own hourly task, reports "merged" and watches the hand-over (3.1, point 4). So the next package still gets a fresh thread with its own model.    |
| **A replaced thread left a pull request** | The replacement goes on with it: same branch, number into the row if it is missing, subscribe, settle what is open, merge. Never a second pull request (3.1, point 4). If it is merged already, this is the case above; closed without a merge by a person: a stop (rule 3). |

## 2. The coordinator

**The current thread** is the newest package thread of the chain (`list_threads`, `created_at`).
Every rule below is about this one only. An older one has been followed by another and is finished:
never write to it, archive it or replace it. A thread that reports "not claimed" (3.1) does not
count: the one before it is current again.

1. **Start of a package:** one `start_thread` with the title `<Plan> <package>` (a replacement:
   `<Plan> <package>, replacement`), the package's model and the prompt of section 4. **The owner's start
   message always goes along,** also with a replacement or a resume, as a message of theirs and not only
   in your words: it is what allows the thread to push and to merge. A message the
   owner wrote for this package goes along in the same way. **The model** comes from the first
   source that has it: the last report "claimed" or "merged" of a package thread; the owner's start
   message; else **opus**. Only one thread builds at a time: start the next one only after "merged".
2. **The timer:** after every start and every check set one `send_later` for 55 minutes. A thread's
   message wakes you anyway. Not 60: the prompt cache lasts one hour after the last request, and a
   60-minute timer finds it expired (owner, 2026-12-26; `docs/setup-1-report.md`).
3. **A check** looks at the current thread with `list_threads` and `get_session` (an id `cse_<x>` in
   the list is `session_<x>` there). Its last report was "merged": do 2.5 if that was not done yet.
   Otherwise **stopped** is a thread whose state is `failed` or `stopped`, or that is not working and
   whose last event (`last_activity_at`, `list_events`) is older than 90 minutes. It is **not** stopped
   - while a usage limit is in force or within 30 minutes after its reset
     (`external_metadata.rate_limit_info`: its `status` says that requests are refused, `resetsAt`
     is the time in Unix seconds; `allowed`, with or without a warning, is no limit);
   - while it waits for an approval or an answer (state `blocked`): tell the owner once;
   - when it reported "stopped" itself: then the chain waits for the owner.

   **A thread that works is never replaced because of its age.** After six hours without a report
   look at its latest events (`list_events`) and the commits it pushed (git calls and their results in
   those events). Progress: leave it alone and look again after another six hours. The same steps
   again and again without a new commit or result: ask the owner; do not archive it.

4. **A stopped thread:** send it one message that asks for an answer, and set a `send_later` for 20
   minutes. Then look again. It answered, it works, or one of the exceptions of 2.3 holds now: go on
   as before. None of these: `interrupt_session`, `archive_session`, look with `get_session` that it
   is archived, then start one thread with the prompt of section 4 and the replacement line. **One
   replacement per package** (its title shows that there was one). If the replacement stops, it gets
   one message too; if it neither answers nor works after 20 minutes: start nothing, archive
   nothing, ask the owner one question: "Package <x> stopped twice. Try a third time, or stop the
   chain?" A third time: archive the replacement and start one more thread in the same way. Stop the
   chain: start nothing; the issue keeps its state until a thread resumes the chain. After the
   question, and after "stop", there are no more checks until the owner writes.
5. **Reports.** "Claimed", "pull request open": nothing to do. "Merged": start the thread of the
   package it names as next; if it names none, tell the owner that the chain is finished. A report
   that arrives twice starts nothing twice: look first whether a newer package thread exists.
   "Stopped": start nothing; the thread has asked the owner (3.7). "Not claimed": start nothing, go
   on watching the thread before it; if there is none, tell the owner the reason. "Answer for
   <package>" (3.7): start that package's thread with the resume line and the answer.
6. **"Resume the chain"** (the owner, also to a coordinator that knows nothing): look at the current
   thread.
   - Its last report was "merged": the next package was never started. Start it (2.5).
   - Anything else: one message to it with the owner's words, also if it reported "stopped", works,
     or only waits (for CI, an approval, the end of a usage limit). Then as in 2.4: only if it
     neither answers nor works after 20 minutes, and no exception of 2.3 other than its report
     "stopped" holds, archive it and start one thread with the prompt of section 4 and the resume
     line.
   - There is none: start one with the resume line. The model as in 2.1.

## 3. A package thread

### 3.1 Find and claim the package

1. `git fetch origin`; read `CLAUDE.md`, `chain.md`, this file and the issue.
2. **Your package is the first row that is neither `merged` nor `not needed`.** Then `chain.md`, section
   3, with these differences. **Where it says "end",** report "not claimed" with the reason first.
   - **State `running`:** claim the row as described there. A row that names another session, or
     that is `stopped`: end, except for points 4 and 5. (`not needed` is a row state too: a package
     that turned out to have nothing to do.)
   - **The first package of a chain** finds `no chain` or `finished`. If the owner's start message
     names this plan: check `chain.md`, section 1, points 1 and 2 (a missing or unclear table is a
     stop, not a question) and point 5 (a plan that is not on `main`: the start message names its
     branch, and the first package takes it over), write the issue's table from the plan if it is
     not there, state `running`, then claim. Without such a message: end.
3. **Branch:** the one in the row; if it is empty, write `claude/<plan>-<package>` into it. Your
   environment may name another branch: the owner's start message allows the row's. A push there is
   refused: stop, no workaround. **Model:** compare yours (`get_session`, `session_context.model`)
   with the plan's table; a difference goes into the report, and you go on.
4. **You replace a session** (your prompt names it). `get_session` must show it archived; if not,
   end (report "not claimed"). Delete its hourly task (`list_triggers`: the one whose
   `persistent_session_id` is that session). Then find the row that names it:
   - **Not merged** (row and GitHub): write your id into the row, check out **the row's branch** and
     go on after its last pushed commit. Read `git log origin/main..` and the issue's "Now" first: a
     step that is committed is not repeated. An open pull request of that branch is yours now: write
     its number into the row if it is missing, subscribe to it, settle what is open and merge it.
     Never open a second one. A person closed it without a merge: stop (`chain.md`, section 8, rule
     3).
   - **Merged on GitHub:** build nothing. Create your hourly task (3.2), bring the row up to date as
     in 3.5, report "merged" with the next package, and watch the hand-over (3.6).
   - **No row names it** (it died before its claim): claim the first open row as in point 2.
5. **You resume the chain** (your prompt says so): do `chain.md`, section 2, points 1 to 4 yourself,
   but instead of creating a session claim the row, also one that names another session. That
   session must be archived: if it is not and works, end (report "not claimed"); if it does not
   work, archive it. Delete the hourly tasks of all archived sessions the issue names, as in point 4.

### 3.2 Wake yourself

Right after the claim (or after taking over a merged row, 3.1, point 4) create an hourly scheduled
task for yourself: `create_trigger` with `cron_expression` `0 * * * *`, `initiation` `own_followup`,
no `persistent_session_id`, and the prompt "Go on with package <x> of <plan>. If it is merged: check
the hand-over (project-chain.md, 3.6)." It brings you back after a usage limit or a lost wake-up,
also without a coordinator. It stays until the next row is claimed, or the chain is finished or
stopped; only then delete it (`delete_trigger`). A firing that finds you in the middle of something
changes nothing: go on.

### 3.3 Work

- **Commit and push every step,** then write step and time into the issue ("Now", "Last update"). What
  is not pushed is lost when the sandbox goes or you are replaced.
- **No question to the owner** while you build. A case that needs one is a stop (3.7). Only if nothing but
  the merge depends on the answer: post the card at once and go on; no answer when the rest is done: stop.
- **The coordinator asks whether you are there:** answer first, in one line (`message_coordinator`),
  then go on. Without an answer it replaces you.
- **A fix or revert pull request** (`chain.md`, sections 3, 6 and 8) needs a branch of its own. Only
  if the owner's start message allows it. Otherwise it is a stop with exactly this question ("May I
  push <branch> and merge its pull request?"): state `stopped`, **all rows stay as they are,** and
  with the owner's yes you make the fix or the revert first.
- **The review** (`chain.md`, section 5) works the same with `Agent`. If `SendMessage` is not there, a
  new reviewer gets the new diff.

### 3.4 Wait

**No background poller:** the sandbox pauses when a turn ends, and a poller dies with it.

- **The pull request:** `subscribe_pr_activity` right after it is opened, then end the turn. An event is
  no result: read the runs after it.
- **Dispatched runs** (nightly, deferred tests) send no event: `send_later` for the time they
  normally take (nightly: 25 minutes; `repeat.yml`: 20), then every 10 minutes until they are done.
- **Both can be lost;** the hourly task is the net below them. After every wake-up look at the state on
  GitHub, whatever woke you.
- After the merge: `unsubscribe_pr_activity`.

### 3.5 After the merge

Instead of `chain.md`, section 6, points 2 to 5: in one edit set your row to `merged` with the pull
request, the next row to `handed over` with the session cell "–" (only if it is still `waiting`),
"Now" to "package <y> is being handed over", and "Last update". Report "merged" (below). Create no
session. **The last package** does the paragraph "The last package" there: nightly, state
`finished`, then the report.

**Four reports** go to the coordinator (`message_coordinator`, at most 1 700 characters): claimed,
pull request open, merged, stopped (and "not claimed", 3.1). The first line says which. "Claimed"
and "merged" repeat **the list of all packages with model and state**, because the coordinator may
be new and cannot read the issue; "claimed" also names the id of the hourly task, "merged" the next
package or "none".

```text
MERGED: D1 of docs/setup-1-plan.md, pull request #<n>. Next: D2 (sonnet).
S1 opus merged, D1 opus merged, D2 sonnet waiting, D3 sonnet waiting, D4 sonnet waiting, S2 opus waiting.
```

### 3.6 Watch the hand-over

The hourly task goes on after the merge. Each time read the issue: does the next row name a session?

- **Yes:** delete the task, end. Nothing else is left for you.
- **No, the first time:** send the report "merged" once more.
- **No, the second time:** tell the owner in your thread: the next package was not started, and "resume
  the chain" in the project starts it.
- **No, later:** only look.

An additional `send_later` of ten minutes after the merge may make this faster; it never replaces the
hourly task.

### 3.7 Stop

By the rules of `chain.md`, section 8: push, write the report, row and state `stopped` with the
reason and one question. Then delete the hourly task, report "stopped", and put the question to the
owner as a decision card (`request_decision`; for an open question a message). **The answer comes to
you:** if the stopped row is your own, write question and answer into the issue (your package was
reverted: first `chain.md`, section 2, point 1, for the new branch), set state and row back to
`running`, create the hourly task again, report "claimed", and go on. If it is another package's row
(rule 2), send it to the coordinator with the owner's message attached; the first line is "Answer
for <package>:". It starts that package's thread.

## 4. The prompts

**The owner's start message** names the plan, the packages with their models, and what is allowed. A
plan gives its own text; this is the pattern:

```text
Start the chain of <plan file> (on branch <branch>, if it is not on main yet). Packages in this order, with their models: <package> <model>, …
One after the other, never in parallel. You may nudge a stopped package thread, then stop and archive it
and replace it once; the second time ask me. Package threads may push to the branch their row in "Chain
status" names, dispatch workflows, and squash-merge their own pull request when the conditions of
chain.md, section 4 are met. For a fix or a revert that chain.md asks for, they may also push a branch
claude/<plan>-fix-<topic> and squash-merge its pull request under the same conditions.
```

**The prompt of a package thread,** one text for every package; the thread finds the rest in the issue:

```text
You are a package thread of the chain of <plan file>. Read .claude/skills/implement-plan/project-chain.md on the latest main and follow its section 3. Build the next waiting package of the issue "Chain status" (label chain), that one only. The owner's start message (project chat) says what you may do. What it does not allow, do not do.
```

- **Replacement**, one more line: `You replace session <id>, which is archived.`
- **Resume**, one more line: `Resume the chain. The owner's answer: <the answer, or "none">.`

## 5. The text for the project instructions

The owner pastes it below the existing instructions (Project settings, General). It is section 2 in
short, for a coordinator that remembers nothing; at most 2 500 characters. Changing a rule of section 2
means changing it here, and asking the owner to paste it again.

```text
CHAIN OF PACKAGES (master: .claude/skills/implement-plan/project-chain.md)
The coordinator (main conversation) only starts, watches and replaces package threads and writes to the owner. It builds nothing; the threads keep the issue "Chain status". Begin only after the owner's "Start the chain of <plan>" or "resume the chain". CURRENT = the newest package thread; never touch older ones.
1. Start: one start_thread, title "<plan> <package>", the package's model, PROMPT, always with the owner's start message and any of theirs for that package attached. Model: last report "claimed"/"merged", else the start message, else opus.
2. After every start and check: one send_later, 55 minutes.
3. Check CURRENT (list_threads, get_session). STOPPED = state failed/stopped, or not working and last event older than 90 minutes. Not stopped: usage limit in force or reset under 30 minutes ago (rate_limit_info); waiting for approval or answer (tell the owner once); reported "stopped"; reported "merged" (then do 5). Never replace a working thread for its age: after 6 hours without a report read list_events; progress: wait 6 more; a loop: ask the owner.
4. STOPPED: one message asking for an answer; look again after 20 minutes (send_later). Neither answer nor work, and no exception of 3 holds: interrupt_session, archive_session, check it is archived, start one thread titled "<plan> <package>, replacement" with PROMPT + "You replace session <id>, which is archived." If a replacement stops too (same message, same 20 minutes): start and archive nothing, ask the owner once, check no more.
5. Report "merged": start the next package unless a newer thread exists; none left: tell the owner. "Stopped": wait, the thread asks the owner. "Answer for <package>": start it as in 6. "Not claimed": the thread before it is CURRENT again.
6. "resume the chain": CURRENT reported "merged": start the next package. Else pass the answer on; only if it neither answers nor works after 20 minutes and no exception but "stopped" holds: archive it. Then, or if there is none: start one with PROMPT + "Resume the chain. The owner's answer: <answer>."
PROMPT: You are a package thread of the chain of <plan file>. Read .claude/skills/implement-plan/project-chain.md on the latest main and follow its section 3. Build the next waiting package of the issue "Chain status" (label chain), that one only. The owner's start message (project chat) says what you may do. What it does not allow, do not do.
```
