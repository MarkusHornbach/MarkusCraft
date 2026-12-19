---
name: implement-plan
description: Start a new cloud session that implements one part of a committed MarkusCraft phase plan (docs/<name>-plan.md) straight from the plan's branch, without a PR for the plan first, and opens one PR into main when the part is done. Use when the owner asks to "implement the plan", "start the next part", "run part X of the plan in a new session", or similar. Arguments (optional): the plan file, the part, the base branch, the model (default sonnet).
---

# Implement a plan part in a new session

The owner plans a phase in an interactive session that commits the plan to its own branch
without opening a PR. This skill starts the autonomous implementation session for **one
part** of that plan. That session's single PR carries the plan and the code (`CLAUDE.md`,
hard rule 5).

## 1. Work out what to start

Use what the owner said. Where something is missing, take the default below. If two
readings remain (for example two plans, or which part comes next), ask the owner with an
interactive question before you create anything.

- **Plan file:** the `docs/*-plan.md` written or named in this conversation; otherwise ask.
- **Part:** the part the plan says comes next. A part that starts "from `main` after <part> is
  merged" may only start once that PR is merged (check it with `gh api
repos/{owner}/{repo}/pulls/<n>`). The first part starts from the plan branch.
- **Base branch:** for the first part, the branch the plan was committed to (this session's
  branch if the plan was made here); for later parts, `main`.
- **Model:** `sonnet` unless the owner names another.

## 2. Check the base before you start

1. `git fetch origin <base>` and `git rev-parse FETCH_HEAD`: this is the **expected commit**.
2. The plan file exists in that commit (`git cat-file -e FETCH_HEAD:<plan file>`), and nothing in
   the working tree that belongs to the plan is uncommitted or unpushed (`git status --short`,
   `git log origin/<base>..HEAD`). If something is, commit and push it first (with the owner's
   consent if they have not asked for it yet).
3. Read the plan's section on execution prompts, if it has one, and use its wording for the
   part.

## 3. Create the session

Call `mcp__claude-code-remote__create_session` with:

- `source_url`: `https://github.com/<owner>/<repo>` (from `git remote get-url origin`)
- `source_revision`: the base branch name (it is pushed; never a short SHA)
- `model`: the model of step 1
- `title`: `<Plan name> <part>: implementation` (spoiler-free)
- `prompt`: the template below, filled in. Leave `outcome_branch`, `permission_mode` and
  `effort` out unless the owner asked for them.

```text
Base branch for this session: `<base>`. Run `git fetch origin`, check out `<base>`, pull it,
and report the branch and commit before you read anything. The latest commit must be
`<expected commit>`; if the branch is missing or its latest commit differs, stop and say so.
Create your own working branch from it (the branch assigned to this session if there is one)
and never commit to `<base>`.

Execute `<plan file>`, part <part> only. Follow `CLAUDE.md` (hard rules, the local rule,
the Definition of Done, the session-start nightly rule). This is an implementation
session: never ask the owner a question; record open details in the part's report under
"Decisions and deviations".

When every acceptance criterion of the part passes, open exactly one pull request into
`main`. It carries the plan and the code; there was no earlier PR for the plan. Keep the PR
text, commit messages, test names and the report free of story spoilers, and end the report
with the section "For the Pi side". Then watch the PR (CI results and review comments) until
it is merged or closed, as the owner decided.
```

## 4. Tell the owner

Report, in plain words: the session's title and id (from the result), the model, the base
branch and expected commit, the part it implements, and that the session will open the PR
itself and watch it. Do not poll the new session. If the owner asks how it is going, look
once with `mcp__claude-code-remote__get_session` (its `status_bucket`) or `list_events` with
`kinds: ["result"]`.

## Notes

- One part per session. The next part is started with this skill again once the earlier PR is
  merged, from `main`.
- Never put the owner's addresses, home domain or secrets into the prompt (owner decisions in
  `CLAUDE.md`).
