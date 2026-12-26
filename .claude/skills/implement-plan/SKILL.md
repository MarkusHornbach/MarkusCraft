---
name: implement-plan
description: Implement one part of a committed MarkusCraft phase plan (docs/<name>-plan.md), or all its packages as a chain. For one part it always asks the owner interactively first, whether to hand this session's branch over to a new cloud session (default) or to implement in the current session on the current branch, and whether to use Sonnet (default) or Opus. The implementing session works and pushes on this branch (no new branch, no PR for the plan first), opens one PR from it into main when the part is done, watches CI and squash-merges the PR itself once CI result is green. Use when the owner asks to "implement the plan", "start the next part", "run part X of the plan", "in a new session" or "in this session", or similar. Also chain mode: "start the chain", "run all packages of the plan", "resume the chain": the owner starts once and every package of the plan gets its own new session, one after the other, until the plan is finished or a stop rule applies. Arguments (optional): the plan file, the part, or "chain" / "resume".
---

# Implement a plan part, or a chain of packages

**Two modes.** This file is the mode for **one part**, with two questions. **Chain mode** (all
packages of a plan, one question at the start, a session per package) is in
`.claude/skills/implement-plan/chain.md`, in a project in `project-chain.md` beside it (table below): if
the owner asks for the chain, or to resume it, read that file and follow it instead of the steps below. While a chain runs (the issue "Chain status",
label `chain`, says `running`), start no part of its plan here.

**Where am I?** Look at your tools (also the deferred ones) before you follow either mode:

| Tool there            | You are                                | Chain mode                                                                        |
| --------------------- | -------------------------------------- | --------------------------------------------------------------------------------- |
| `start_thread`        | the coordinator of a project           | `.claude/skills/implement-plan/project-chain.md`, section 2                       |
| `message_coordinator` | a thread of a project                  | the same file, section 3; you cannot start threads: the coordinator does          |
| neither               | a normal cloud session, or a local one | `.claude/skills/implement-plan/chain.md` alone, with `create_session` per package |

Inside a project `project-chain.md` is the normal way to run a chain (Setup 1, `docs/setup-1-report.md`);
`chain.md` alone is for sessions outside a project.

In a project (thread or coordinator) there is no `AskUserQuestion`: every question of this file is a decision card
(`request_decision`), one at a time. For **one part** in a project the answer "New session" means a new
thread: ask the coordinator to start it (`message_coordinator`) instead of step 4's `create_session`,
and name only the plan, the part, the branch, the expected commit and the model (a message holds 1 700
characters); the new thread takes step 4's template from this file as its instructions.

The owner plans a phase in an interactive session that commits the plan to that session's
branch without opening a PR. This skill has **one part** of the plan implemented on **that same
branch**, either by a new autonomous session that takes the branch over or by the current session;
the owner chooses each time (step 2). The implementing session opens the part's single PR from it
(`CLAUDE.md`, hard rule 5), watches CI and merges the PR itself (squash) once every check is green (owner, 2026-12-20). No second branch is created, so no branch is left open.

## 1. Work out what to start

Use what the owner said. Where something is missing, take the default below. If two readings
remain (for example two plans, or which part comes next), ask the owner with an interactive
question before you change or create anything.

- **Plan file:** the `docs/*-plan.md` written or named in this conversation; otherwise ask.
- **Part:** the part the plan says comes next. A part that starts "from `main` after <part> is
  merged" may only start once that PR is merged (check it with
  `gh api repos/{owner}/{repo}/pulls/<n>`).
- **Branch:** this session's own branch (`git branch --show-current`, the one its
  instructions name). Never `main`.

## 2. Ask the owner, every time

Ask both questions with `AskUserQuestion`, one after the other (the second only after the first is
answered), before you change or create anything. **Always ask**, also when the arguments, the plan or
an earlier part of the conversation seem to answer them already, and again for every further part. An
answer counts for this run only. The default is the first option, marked "(Recommended)".

1. **Where should part <part> be implemented?**
   - "New session (Recommended)": a new cloud session takes this branch over; this session stops pushing.
   - "This session": no new session; the current session implements the part on the current branch.
   - Only if the plan has a table "Packages" (`docs/packages.md`) with more than one package left:
     "Chain: all packages", its description naming the packages in order with their models and that
     the sessions merge by themselves, and (outside a project) a restart if there are more than eight. If chosen, do not ask question 2; go on with
     `.claude/skills/implement-plan/chain.md`, section 1. In a project a thread starts no chain: give the owner
     the start message of `project-chain.md`, section 4, to post in the project chat.
2. **Which model should implement it?**
   - "Sonnet (Recommended)"
   - "Opus"

   If the plan recommends a model for this part, say so in that option's description, with the plan's
   reason in a few words. The order and the default stay the same.

If a question is dismissed or gets no answer, start nothing.

The branch is prepared the same way for both (step 3). Then go on with step 4 (new session) or
step 5 (this session).

## 3. Prepare the branch

1. `git fetch origin main`, then `git fetch origin <branch>` (it fails if GitHub deleted the branch
   after a merge: then only the PR tells whether it was merged, and the push below creates it anew).
2. **Earlier part merged** (`git merge-base --is-ancestor origin/<branch> origin/main`, or its PR
   is merged): restart the branch from the latest `main` (`git checkout -B <branch> origin/main`),
   put back any of this session's commits that `main` does not have yet (cherry-pick in order),
   and push with `git push --force-with-lease origin <branch>`. A force push is fine only because
   the branch holds merged history (a deleted branch needs a plain push); if it is
   refused, stop and tell the owner.
3. Otherwise (the first part: the plan is not on `main` yet) keep the branch as it is.
4. The plan file is on the branch (`git cat-file -e origin/<branch>:<plan file>`), nothing that
   belongs to the hand-over is uncommitted or unpushed (`git status --short`,
   `git log origin/<branch>..HEAD`), and `npm run check` passed for the last commit. Commit and
   push what is missing first (with the owner's consent if they have not asked for it yet).
5. `git rev-parse origin/<branch>`: this is the **expected commit**.
6. Read the plan's section on execution prompts, if it has one, and use its wording for the part.

## 4. New session: create it

**Spoilers.** Replace `<spoiler rule>` in the template: for a part that touches Story 1 or Story 2
with "Keep the PR text, commit messages, test names and the report free of story spoilers. ";
**for Story 3 with nothing**: no spoiler rule applies to it, reports, PRs and commits may speak
openly about its content (owner, 2026-12-22). For a part without story content: nothing.

Call `mcp__claude-code-remote__create_session` with:

- `source_url`: `https://github.com/<owner>/<repo>` (from `git remote get-url origin`)
- `source_revision`: the handover branch's name (pushed; never a short SHA)
- `outcome_branch`: the handover branch's name, so the new session pushes to it
- `model`: `sonnet` or `opus`, as answered in step 2
- `title`: `<Plan name> <part>: implementation` (spoiler-free for Story 1 and 2: "Spoilers" above)
- `prompt`: the template below, filled in. Leave `permission_mode` and `effort` out unless the
  owner asked for them.

```text
Your branch for this session is `<branch>`, handed over from the planning session. Run
`git fetch origin`, check out `<branch>`, pull it, and report the branch and commit before you
read anything. The latest commit must be `<expected commit>`; if the branch is missing or its
latest commit differs, stop and say so. Work, commit and push on `<branch>` itself: do not
create another branch, never push to `main`.

Execute `<plan file>`, part <part> only. Follow `CLAUDE.md` (hard rules, the local rule, the
Definition of Done, the session-start nightly rule: if the nightly issue's SHA is not `main`'s
head, dispatch `nightly.yml` on `main` at the start and read the result when it arrives). This is an implementation session: never
ask the owner a question; record open details in the part's report under "Decisions and
deviations".

When every acceptance criterion of the part passes, open exactly one pull request from
`<branch>` into `main`. It carries everything on the branch that `main` does not have yet (for
the first part also the plan; there was no earlier PR for it). <spoiler rule>End the report with
the section "For the Pi side". Then watch the PR (CI results and review comments) until it is merged,
following `docs/architecture.md`, "Waiting for CI in a cloud session".

The owner has authorised you to merge this PR yourself (owner, 2026-12-20; `CLAUDE.md`, hard
rule 5). Merge it as soon as all of the following hold, without asking:
- `CI result` is green on the PR's current head commit, and no check run of that commit is
  pending or failed;
- the PR is mergeable (`mergeable: true`, no conflicts) and has no review that requests changes
  and no unresolved review thread;
- every acceptance criterion of the part is met and the report is committed;
- the tests the gate deferred ran once and are green (`docs/test-tiers.md`, "The deferred rule").
Merge with `gh api -X PUT repos/<owner>/<repo>/pulls/<n>/merge -f merge_method=squash -f
sha=<head commit>` (the PR title as the commit title, its number appended). If CI is red, wait
for the whole run, collect every failing test (the `report` job's summary, the deferred list of
`select`), fix them all on `<branch>`, check the fix with `npm run affected` and push once. Never
re-run failed jobs (the one exception: an infrastructure failure before any test ran, re-run once
and say so in the report) and never add a retry. A red test unrelated to your change goes to
quarantine with a named cause (`docs/test-tiers.md`); never skip, disable or weaken a test to get
green. If the PR cannot be made green, or a review asks for something you cannot settle, leave it
open and say why in your final message. After the merge, report the merge commit and stop pushing
to `<branch>`.
```

### After the handover

- **This session no longer pushes to the branch** while the new session works on it. Further
  edits wait until its PR is merged; then step 3 restarts the branch for the next part.
- Report, in plain words: the session's title and id (from the result), the model, the branch and
  expected commit, the part it implements, and that the session pushes to the same branch, opens
  the PR itself, watches CI and squash-merges it once everything is green. Do not poll the new session. If the owner asks how it is going,
  look once with `mcp__claude-code-remote__get_session` (its `status_bucket`) or `list_events`
  with `kinds: ["result"]`.

## 5. This session: implement the part here

Create no session and no other branch.

1. **Model.** A session cannot change its own model. Look up the current one with
   `mcp__claude-code-remote__get_session` (no `session_id`; `session_context.model`). If it is not the
   answered model, ask the owner to switch it (`/model sonnet` or `/model opus`), end the turn, and check
   again when they answer. Do not start on the wrong model unless the owner then says so.
2. **Take the template of step 4 as your own instructions**, filled in the same way (spoiler rule
   included), from "Execute `<plan file>`" to its end: this part only, no questions to the owner
   from here on, open details into the report, one PR, watch CI, the same conditions for merging it
   yourself (the owner's authorisation holds for this mode too, owner, 2026-12-22). Its first
   paragraph falls away: step 3 of this skill has already prepared the branch.
3. Tell the owner in one or two sentences that you start: the part, the branch, the commit, the model.
4. After the merge, report the merge commit. The next part starts with this skill again.

## Notes

- One part per run. The next part is started with this skill again once the earlier PR is
  merged (the implementing session merges it itself when CI is green); the same
  branch is restarted from `main`, and both questions of step 2 are asked again.
- Never put the owner's addresses, home domain or secrets into the prompt (owner decisions in
  `CLAUDE.md`).
