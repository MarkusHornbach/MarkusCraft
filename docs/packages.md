# Packages: how a plan is cut, and what a chain needs from it

For planning sessions. A package is what one session builds and merges with one pull request (older
plans call it a part). How packages run one after the other without the owner:
normally in a Claude Code project, `.claude/skills/implement-plan/project-chain.md`; outside a project
`.claude/skills/implement-plan/chain.md`.

## Size

- **One coherent result** that tests or the bot can play through. "Half of the blocks" is no package;
  "the player can open the gate" is.
- **The upper limit is the session's context:** about five to eight steps, each of them committed.
  Fewer (three to five) for engine work on multiplayer and for work with many screenshots: both fill
  the context with logs and pictures.
- **The gate's capacity never decides the size.** What the gate defers runs once before the merge
  (`docs/test-tiers.md`, "The deferred rule").
- **Balance, and looking at pictures, are packages of their own,** done by sessions that built
  nothing of what they judge. They come after the packages they judge, may correct numbers and
  pictures, and add no content.
- **Order:** every package starts from `main` with all earlier ones merged, and leaves a game that
  works. What a later package needs is in an earlier one.

## What the plan contains

A section "Packages" with this table, in the order they run:

| No  | Package | Section            | Result                                            | Model  | Kind    |
| --- | ------- | ------------------ | ------------------------------------------------- | ------ | ------- |
| 1   | 1a      | "5. Package 1a: …" | the first chapter can be played by the bot        | opus   | build   |
| 2   | 1b      | "6. Package 1b: …" | the first chapter's fights are inside their bands | sonnet | balance |

- **Model:** `opus` or `sonnet`, with the reason in a few words below the table.
- **Kind:** `build`, `balance` or `pictures`.
- **A section per package** that can be read alone: the reviewer gets nothing else. Goal, steps,
  acceptance criteria with numbers, what is out of scope, the report's file name.
- **No open questions.** What only the owner can decide is decided in the plan: a package that needs
  a changed scope stops the chain.
- **A chain outside a project holds at most eight packages:** sessions that create each other are
  limited to a nesting depth of 8. More packages need one restart in between. In a project the
  coordinator starts every thread, and there is no such limit.
