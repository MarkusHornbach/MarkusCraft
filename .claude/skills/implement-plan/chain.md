# Chain mode: a plan's packages one after the other, without the owner

**Inside a Claude Code project** (the tool `start_thread` or `message_coordinator` is there) read
`.claude/skills/implement-plan/project-chain.md` too: what it says goes before this file.

The owner starts once. Every package is built by **a new cloud session of its own**, which builds
exactly that package, merges it, creates the session for the next one and ends, also when it has
context left (owner, 2026-12-23). It works because a session created this way can create the next
one (tried, `docs/chain-1-report.md`). Everything a session needs is in the repository (plan,
reports, `CLAUDE.md`, this file) and in the issue "Chain status". Never pass knowledge in the
prompt alone.

Three roles: **the starter** (the owner's session: sections 1 and 2, builds nothing), **a package
session** (section 3 on), **the reviewer** (a sub-agent of the package session, section 5).

## 1. Start (the owner's session)

1. **The plan** has a table "Packages" as `docs/packages.md` asks: order, section, model for each.
   Missing or unclear: ask the owner now, before the start; afterwards nobody asks.
2. **No other chain runs:** the issue's state is not `running`, and no open pull request belongs to
   a package of this plan.
3. **Ask once** (`AskUserQuestion`): the packages in order with their models, and that the sessions
   merge by themselves. Options: "Start the chain" and "Not now". This is the only question of the
   whole chain. If the owner answered it as the third option of the skill's step 2, do not repeat it.
4. **Nesting limit.** `get_session` without an id shows `lineage` (`depth`, `limit`; seen: 0 and 8).
   Every hand-over adds one. If the packages left are more than `limit - depth`, say in the same
   question after which package a restart will be needed (if the question was already answered in
   the skill's step 2, in the message that confirms the start).
5. **The plan's branch.** If the plan is not on `main` yet, the first package takes over this
   session's branch, prepared as in the skill's step 3, and its pull request brings the plan along.
   Otherwise the first package starts from `main` like every other.
6. Write the issue (section 7), state `running`, first package `handed over`. Create its session
   (section 6). Tell the owner: the link to the issue, the first session, and that they need to do
   nothing until it says `stopped` or `finished`.

## 2. Resume after a stop (the owner's session)

The owner says "resume the chain", with the answer to the issue's question.

1. Read the issue: the stopped package, its branch, its pull request, the question. Ask only if the
   answer is missing. Then compare the issue with GitHub and correct the row first:
   - its pull request is **merged and not reverted** (a session died between merge and hand-over):
     the row becomes `merged`, and "the package" below is the next one that waits. None waits: do the
     paragraph "The last package" of section 6 yourself, and you are done;
   - its branch has an **open pull request the issue does not name**: enter the number;
   - its pull request was **reverted**: keep "#<n> (reverted by #<m>)" in the cell and give the row a
     new branch name, `claude/<plan>-<package>-2`. Its session first reverts the revert on that branch,
     then repairs the package. (Check every `merged` row for a revert, not only the stopped one.)
2. **State `running`, but nothing moves** (a session died): look at the package's session with
   `get_session`. Still working: tell the owner, start nothing. Otherwise archive it
   (`archive_session`), so that it cannot wake up, and go on as after a stop. A row that is `handed
over` without an id: look with `list_sessions` for a session with the package's title first.
3. If the answer changes the plan's scope, it belongs in the plan: commit it to the package's branch
   (section "Changes to the original scope").
4. Write the question and the answer into the issue ("Answers"), state `running`, the package
   `handed over`, its session cell "–", "Stopped" back to "–". Create its session with the call and
   the prompt of section 6, step 2, and stay until it has claimed its row (step 3 there). It
   continues on the row's branch if that is on the remote, else on a new one (section 6's name).
   Merged packages are never repeated.

The question of section 1 is not asked again. A new starter session also resets the nesting depth.

## 3. A package session: before any work

1. `git fetch origin`; read `CLAUDE.md`, this file, the plan's section for the package (on the
   package's branch if it exists: an answer of the owner may have changed it), and the reports of the
   packages before it. Your package is the one the prompt names; build no other.
2. **No doubles.** End at once, changing nothing, if one of these holds:
   - the issue's state is not `running`, or the row of your package is `merged` or `stopped`;
   - the row names another session's id;
   - a merged pull request for the package exists that the row does not call reverted, or an open one
     that the issue does not name.
     In the last case nobody else would notice: if the row is still `handed over` and names no session,
     set the state to `stopped` with that reason (section 8) before you end.
3. **Claim it:** write your session id (`get_session`) and the branch into the row, set it to `running`,
   and bring "Now" and "Last update" up to date (as with every edit). Read the issue again at once and after half a minute: if another id stands there,
   that session has it; end.
4. **Branch:** the one the prompt names. New: `git checkout -B <branch> origin/main`. Existing on the
   remote (the plan's branch, a resumed package): check it out and merge `origin/main` into it.
5. **The nightly** (`docs/test-tiers.md`, "Session rule"): every merge moves `main`, so you normally
   dispatch it, and go on. Its result must be there before your own merge. Red because of an
   earlier package of this chain: one small fix pull request from its own branch, merged under the
   conditions of section 4, then a new nightly. Still red for that reason: stop.

## 4. Build, test, merge

1. Build the package step by step; commit and push each step. **Per step only the affected tests**:
   `npm run check`, `npm run build` and the specs of what the step touched, not the whole selection.
   Set the issue's "Last update" after each step.
2. Write the report (`docs/<…>-report.md`), run `npm run affected` once.
3. **The review** (section 5), before the pull request opens.
4. Write "opening" into the row's pull request cell, open the one pull request, replace the word with
   the number (a note "reverted by" in the cell stays), and wait with a live poller (`docs/architecture.md`, "Waiting for CI in
   a cloud session").
5. `CI result` green: **the deferred rule** (`docs/test-tiers.md`): what the gate deferred runs once.
6. **Two rounds.** A round is one push of fixes after a finished red run, of the gate or of the
   deferred tests. Red after the second round: stop. Bringing `main` in, or a quarantine entry with
   evidence that the test is unrelated, is no round.
7. **Merge** (squash; the call is in the skill's template) when all of these hold: `CI result` is
   green on the head commit and nothing is pending or failed; the pull request is mergeable, with no
   requested changes and no unresolved thread; the deferred tests are green; every acceptance
   criterion is met; every finding of the review is settled in the report; the nightly at your start
   is not red because of the chain.

The owner authorised these merges (hard rule 5). Without that authorisation in your prompt, stop.

## 5. The independent review

Start one sub-agent (`Agent`, type `general-purpose`, never `fork`: it would know your reasons). Write
two files into the scratchpad: the plan's section for the package, word for word, and
`git diff origin/main...HEAD` (without reference pictures and generated files). Its prompt:

```text
You review a change that you did not write. You get two files: <plan section> and <diff>. Read both
completely. You may open the repository's source files around a changed place; do not read the
package's report, commit messages, pull requests or issues, and change nothing: no edits, no
commits, no GitHub calls. Look for: (1) acceptance criteria that are missed or only seem to be
tested; (2) bugs, with the input or state that triggers them; (3) scope drift: things built that the
plan does not ask for, and things the plan asks for that are missing. Report each finding with a
number, a severity (blocker, should fix, note), file and line, and what goes wrong. Report only what
you can show. If you find nothing, say what you checked.
```

- **Every finding is fixed or answered** in the report's section "Review": number, finding, fix with
  the commit, or the reason why not. A blocker is only answered away with proof (a test, a line of
  the plan).
- **The reviewer sees the later fixes too:** send it the new diff (`SendMessage`; a new reviewer if it
  is gone) after fixes for a blocker, and before the merge if a round of section 4 changed `src/` or
  what a test asserts. If it holds a blocker that you cannot disprove: stop.

## 6. Hand over, or finish

After the merge:

1. Issue: your row `merged` with the pull request, "For the Pi side" (section 7), "Last update".
2. **Another package waits:** set its row to `handed over` and its session cell to "–", then call
   `mcp__claude-code-remote__create_session` with `source_url`, `source_revision` `main` (or the
   branch that already exists), `outcome_branch` `claude/<plan>-<package>` (the first package and a
   resumed one: their branch), `model` from the plan's table, `title` `<Plan> <package>
(chain <k> of <n>)` and the prompt below. No `effort`, no `permission_mode`.
3. **Did it start?** (Only after a hand-over.) Wait about five minutes (a background timer) until its row names its id. No id:
   look with `list_sessions` (`children: true`) before anything else. It runs: wait once more. It
   does not exist: create it once more. Never create a second one while the first exists. Still no
   id after that, or the session ended without claiming: stop (section 8, rule 5).
4. A missing tool, a refusal or the nesting limit: do not work around it. Stop (section 8); the
   question is "Please resume the chain in a new session".
5. Then end. Do not watch the next session, push nothing more. The issue is the only
   channel: a message to the session that created you is not needed (one line, if your environment
   asks for it), and a session that such a message wakes does nothing.

```text
You are a package session of a chain: plan `<plan file>`, package <package>, number <k> of <n>.
Branch: `<branch>`. Read `.claude/skills/implement-plan/chain.md` on the latest `main` (on your
branch, if this is the chain's first package) and follow it from section 3 on. Build this one
package only, hand over as section 6 says, and end. Never ask the owner a question: a case that
needs one is a stop (section 8). The owner has authorised you to squash-merge this package's pull
request, to create the session for the next package, and, where sections 3, 6 or 8 ask for it, to push
a fix or revert branch `claude/<plan>-fix-<topic>` and squash-merge its pull request (`CLAUDE.md`,
hard rule 5; owner, 2026-12-23). Status: the issue "Chain status" (label `chain`).
```

For a package that touches Story 1 or 2 add the skill's spoiler rule.

**The last package:** dispatch the nightly on `main` after the merge and wait for it. Red because of
the chain: one fix pull request, as in section 3. Green: state `finished`.

## 7. The issue "Chain status"

Label `chain`, one issue for all chains, never closed. Find it with
`gh api 'repos/{owner}/{repo}/issues?labels=chain&state=all'`; if it is missing, create it. Edit the
body, never comment. **Read it fresh before every edit** and change only your own cells:

```bash
gh api -X PATCH repos/{owner}/{repo}/issues/<n> -F body=@<file>
```

```markdown
**State:** running | stopped | finished | no chain
**Plan:** `docs/<name>-plan.md`, started <UTC time>
**Now:** package <x>, session <id>, step <s> of <t>
**Last update:** <UTC time>

|  No | Package | Model | State | Pull request | Session | Branch |
| --: | ------- | ----- | ----- | ------------ | ------- | ------ |

### Stopped

Reason: <what happened, in two sentences>
Question: <the one question the owner has to answer, with the options>

### For the Pi side

- <package>: <what has to be done there; the report's section>

### Answers

- <date>, <package>: <question> → <answer>
```

- **"Now"** in the other cases: "package <x> is being handed over", "stopped at package <x>",
  "– (all packages are merged)".
- **Row states:** `waiting`, `handed over`, `running`, `merged`, `stopped`. "Stopped" is "–" while
  nothing is stopped.
- **The Pi side:** only real work from a report's section of that name; never a host name, domain,
  address or secret. The repository is public: no story spoilers of Story 1 and 2 either.

## 8. Stop rules

Stop, and never start the next package, when:

1. two rounds of fixes did not make the pull request green (gate or deferred tests);
2. the nightly is red because of the chain's own change and one fix pull request did not solve it;
3. the package cannot be done without changing the agreed scope;
4. the review holds a blocker that cannot be settled;
5. the next session cannot be created, or does not claim its row.

**Which row is stopped:** the package that has to be built when the owner answers. For rules 1, 3 and
4 that is your own; for rule 5 the **next** one (your own is `merged` and stays so); for rule 2 see
below.

How: commit and push everything to the package's branch; leave an unmerged pull request open,
so `main` stays at the last finished package; write what is known into the report; set the row and
the state to `stopped`, with the reason and **one** question that can be answered in a sentence;
notify the owner with `PushNotification` if the tool is there; end. Do not start a smaller or
different package instead.

**Rule 2: a merged package broke `main`.** First bring `main` back: one pull request that reverts
that package's code and tests but keeps `docs/` (the plan and the report are still needed), merged
when `CI result` is green. Write the row before that merge. Its row becomes `stopped`, with "#<n> (reverted by #<m>)" in the pull request cell; that is the one the owner resumes. If you are a later package, your
own row goes back to `waiting`, its session cell to "–"; branch and pull request stay. Packages merged in between stay
if the gate is green without the reverted one; otherwise revert them too, newest first, and set
their rows to `waiting` in the same way.
