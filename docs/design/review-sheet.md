# Review sheet: how a storybook is reviewed

A storybook is reviewed **before** anything is built, by four roles. Each role is a separate reviewer with
a fresh start (an agent that has not written the storybook and has not seen the other findings).
Reviewers judge the storybook, not the author, and change nothing themselves.

## What a storybook must contain

Without these parts it goes back unread:

1. The tale in at most ten sentences, and why the player cares.
2. The map in words: each place with what it needs, rough distance and direction, what is seen from where.
3. Each section of play by the six steps of the loop (`docs/design/guide.md`).
4. Every text the player reads: signs, chapter texts, tasks, descriptions, hints, notices.
5. Every puzzle in two separate parts: **what the player sees** and **the solution**.
6. A table along the way: level, full health, weapon, food, expected fights with strength and number.
7. Chests and rewards with their use at that moment.
8. Every element that is not in the catalogue, with its reason.
9. For each co-op element its solo replacement; for each fact needed to survive, two sources, one of them no sign.
10. The trial section: 20 to 30 minutes, marked.

## Rules for every role

- Read only your allowed input. If you know more, say so; your findings then do not count.
- **Name the three weakest spots, even if you approve.** "Nothing found" is not a valid result.
- Every finding names the passage, says what happens to the player there, and gives a severity. A
  proposal for a better way is welcome, in one or two sentences.
- Judge what is written. If something is unclear, that is a finding, not a reason to guess kindly.
- The numeric pacing criteria are no argument for or against a section.
- Do not count the questions you answered with yes. One dead hour outweighs ten good details.
- **Judge what you observe.** Whatever your notes, tables or answers show that fits a severity below goes into the
  findings table with that severity. Look at the whole story too, not only at single passages.

| Severity | Meaning                                                                                                                                |
| -------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| Blocker  | The player stops, is stuck or is misled; the story needs something impossible or forbidden; a whole section has no desire or no effort |
| Major    | A section is weak: a goal without a "what for", a list of work, a fight that means nothing, a riddle whose text is the solution        |
| Minor    | A passage could be better; the section still works                                                                                     |

**Verdict of a role:** _approved_ (no blocker and no major) or _revise_ (at least one). There is nothing
in between.

## Role 1: the player

**Input:** `docs/design/guide.md` and the storybook without solutions, balance table and notes on building.
**Reads in order**, and writes down at every task and every new place before reading on:

1. What do I want right now? Is it mine, or only the book's?
2. Why? What do I expect to get?
3. What do I see, and what would I try first? Does the story allow for it?
4. Is this effort, or only work?
5. What would make me stop playing here?
6. What does this place or task ask of me that no earlier one asked?
   And: am I led here, or free? After a led part, how long until I may do what I like?

At the end:

7. A curve of the desire, 0 to 5, one value per section. Two sections in a row at 2 or lower are a blocker.
8. Which moment would I tell somebody about? None is a blocker.
9. Which passage could be cut without loss?
10. When did I feel stronger, and by what?

## Role 2: the puzzle solver

**Input:** for each puzzle only "what the player sees", the texts read before, the place in words, and
the catalogue. **Never the solution**, no list of flags and triggers, no author's notes. The one who starts
the review cuts these out beforehand; if a solution is in the input, stop and report it.

1. Solve it. Give the solution as exact actions, the clues it rests on and how they join, and the other solutions
   that a player could reasonably try first.
2. Which clue did you use, and where was it? Was one missing, or was one too many?
3. How sure were you before you tried? Was it a thought or a guess?
4. Can it be solved by trying all cases, by digging, by building or by accident?
5. What can go wrong for good (key lost, block placed wrongly, door shut behind)?
6. How long until a player is annoyed, and what helps them then?

**After** the answer the solution is opened by the one who runs the review: solved at once without a
thought = major ("no puzzle"); not solved = blocker if it is on the main way, major if it is optional; solved
by a way round = major if the reward or story breaks by it, else a good sign.

## Role 3: balance

**Input:** the guide, the catalogue, the complete storybook. May run `scripts/duelRun.ts`.

1. Walk the way with a book of accounts: health, food, torches, weapon, level, at each step. Do it three
   times: careful player, careless player, and one who skips everything optional.
2. Each fight: with this gear, is it lost, fair or easy? What does a defeat cost? Can the player tell before?
   What must the player decide, prepare or change to get past it, and what happens to one who changes nothing
   and tries again? Then all fights together: what do they do for the story's tension? Give that a severity.
3. Is food ever short? Is it ever too much? What if a player always sets a campfire? For each supply (health,
   food, fire, light): name the place where it forces a decision, or say that there is none, with a severity.
4. Collecting: how often is the same action repeated? Add the minutes of work. Where does it get dull?
5. Does each level-up come before the place that needs it? Where are 15 minutes without any growth?
6. Does each reward still matter when it is reached? What if places are visited in another order?
7. Can the player die repeatedly without a way to improve (frustration), or never be in danger (boredom)?
8. With two players: which part becomes trivial?

Numbers that rest on rules not yet built are marked "assumed".

## Role 4: feasibility

**Input:** the catalogue, `docs/design/gaps.md`, the complete storybook. May read the code and
`docs/story-kit.md`.

1. Go through every element: is it in the catalogue as it is used? If not: allowed by the decisions, or not?
2. List all new elements with a rough size. Are there more than two further mechanics? That is a blocker.
3. Limits: sizes, counts, text lengths, protected areas, camps underground, conditions a trigger cannot ask.
4. Order: what if the player comes early, from above, from below, or has the item already?
5. Can the player get stuck for good, also after saving and loading?
6. Rooms: two players, one leaves, one takes the chest. Does each co-op element have its solo replacement?
7. Can the world be found (the needs of each place), and can the story be tested automatically?
8. Does any text promise an effect the game does not have?
9. Hard rule 1 of `CLAUDE.md`: names, looks and texts are original.

## The course of a review

1. The author commits the storybook. The one who runs the review prepares the input of each role.
2. The four roles work independently and write their findings.
3. **Approved** only if all four approve. One _revise_ is enough for another round.
4. The author answers every blocker and major: changed (where), or rejected with a reason. Rejected findings
   go to the role that raised them; if they stay apart, both positions stand in the storybook's section "Open
   disputes", and the owner's trial section should contain that spot.
5. The next round is done by **new** reviewers for the player and the puzzle solver (they must not know the
   story), with the old findings hidden from them. Balance and feasibility may continue.
6. After three rounds without approval the concept is the problem: stop polishing and change the concept.

**Form of the result**, per role: verdict; the three weakest spots; findings as a table (number, severity,
passage, what happens to the player, proposal); the notes asked for by the role.

**Learned in review 3:** the balance role needs leave to run `npx vite-node`: try one run in its folder first, else it only reads. The
puzzle solver judges building tasks and nights by "is it clear what is wanted, and how do I know it is enough?", not by "was it a riddle?".

## Testing the reviewers first

Before the first storybook, the roles review Story 2 (`docs/story-2-content.md`, with the texts of
`src/story/story2/guide.ts`). The one who runs it:

- starts each reviewer as a **separate process that sees only a folder with its input** (for example
  `claude -p --setting-sources "" --tools Read` in that folder). An ordinary subagent gets the starting prompt
  of the session handed on, and with it the expected answers;
- gives each reviewer the rules and **its own role** from this file, not this section, and does not say
  that it is a test;
- gives a copy of the guide without the examples from Story 2, which give the answers away:
  `grep -v 'Story 2' docs/design/guide.md`;
- compares the findings with `docs/design/calibration-story-2.md`, which no reviewer has read before.

A role that approves Story 2, or that misses more than half of the listed items of its field, gets
sharper questions in this sheet before it is used.
