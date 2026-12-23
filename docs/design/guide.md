# Design guide for stories

Read this file completely before you write or review a storybook. It says **why** and **what
good looks like**; `docs/design/catalogue.md` says what exists. The owner's guidelines are
binding.

**The one question:** at every moment, does the player want something, know a way to try it, and
expect it to be worth the effort? If a passage fails this, no number saves it.

## Decisions (owner, 2026-12-22)

1. Story 3 is a new story. Story 2 stays as it is; single buildings of it may be reused.
2. A level-up gives **more health plus unlocks**. More damage comes only from better weapons.
3. **Survival means preparation.** Outside, health returns hardly or very slowly. Food is the supply for
   a trip, a campfire heals quickly. Darkness is dangerous in some places or for some enemies. No
   hunger bar.
4. Rules 2 and 3 are options of Story 3. The Adventure and Story 2 keep today's rules.
5. New mechanics allowed: the puzzle package (doors, keys, levers, pressure plates, light as a
   condition, blocks that appear on a condition) and **at most two more**, each justified by the story.
6. No fixed play time. Counts are never raised to gain length.
7. Playable alone and by two. Every co-op element has a solo replacement.
8. Agents plan and review. The owner plays a trial section of 20 to 30 minutes before the rest is built.
9. No spoiler rules for Story 3.

**After the trial** (owner, 2026-12-23):

10. **Rhythm:** after a guided part comes a longer open stretch of exploring, mining and building. The player always has a
    goal to work towards.
11. The home grows in stages through the whole story, as tasks. Every stage gives a real advantage; how it is built stays
    free: ask for a result, never for a blueprint.
12. The map shows only what fits the progress: ore when the player can use it. Guided places may narrow or open it.
13. What is needed to survive never stands on one sign alone: a notice, the book or the world says it too.
14. Sleeping through a night at a fire heals: half anywhere, fully in the finished home. By day only the fed fire heals.

**After review 3** (owner, 2026-12-23; `docs/story-3/review-3.md`):

15. Home is the old house at the shore and no other place. The player is told with the first chest.
16. A long open stretch holds one danger that nobody has to meet, so that sleep, food and heartwood have a use.
17. The first half of Story 3 is built for two players from the start.

A storybook is the complete written design of a story: tale, places, sections, every text, puzzles, fights and
rewards. What it must contain is listed in `docs/design/review-sheet.md`. A first estimate of its length is
part of it, as information only.

## The loop

Every section of play (10 to 20 minutes) runs through six steps. Write them down for each section.

1. **Desire.** The player sees or learns of something they want: a light on the far hill, a door
   with no handle, a chest behind glass. Before any task names it, if possible.
2. **Obstacle.** Why not now? An enemy, the dark, a gap, missing gear, a riddle. The player meets the
   obstacle first and the solution later.
3. **Preparation.** The player chooses what to bring: food, torches, a sword, blocks, a plan.
4. **Effort.** The trip, the fight, the riddle. It can fail, and failing teaches something.
5. **Reward.** What was wanted, visible in the world, and worth it to **this** player at **this** level.
6. **New possibility.** The reward opens something: a recipe, a way, a stronger body, a new clue. It
   is the next desire.

The loops overlap: while one runs, the next desire is already in sight. After a hard section comes a
calm one (building, wandering, a view), never three hard ones or three easy ones in a row. The same holds for guided and open
parts: name for each section which it is.

## The principles

Each has the meaning, a good (+) and a bad (−) example, and questions (?) that a reviewer answers
from the storybook alone, naming the passage.

### 1. Exploring an open, varied world

The player chooses where to go and finds things nobody told them about. Places differ in look, danger
and use.

- \+ From the first hill three odd things are visible (sight ends at about 100 blocks). Each can be reached at once; one is too hard now.
- − Story 2: every task gives direction, distance and a map flag. The player follows an arrow.
- ? What does the player find without being told? ? What can they see from each important place?

### 2. Goals: what, and what for

A goal has a reason inside the story and a use for the player. "What for" comes before "what".

- \+ The old bridge is there only while the lamp beside it burns. The player wants across, so they want the lamp.
- − Story 2: "Store 16 stone". Nothing needs the stored stone.
- ? For each task: what does the player get or can do afterwards that they wanted before?

### 3. Reaching places and chests, often after a fight

A place is a reward if it was seen before, hard to reach and holds something fitting.

- \+ A chest glints behind a tier 1 camp; it holds the ingots missing for the iron sword.
- − Story 2: chests hold torches, glass and food the player can make anyway.
- ? What is in each chest, and what does it change at that moment?

### 4. Winning fights

A fight is a decision: now, later, or around it. The player can tell how strong the enemy is, prepare,
lose, and come back better.

- \+ The camp by the ford is too strong with a tool, fair with a sword, easy with a sword and food.
- − Story 2: the test player never fell below 18 of 20 health. The fights stop nobody.
- ? With which gear is each fight lost, fair, easy? ? What does the player do after a defeat?

### 5. Mining and building freely

Materials are wanted for a plan. What to build and how is the player's choice as often as possible.

- \+ "No corner of the old hall may stay dark": which lights, where, how to get up there is open.
- − Story 2: "Place 7 planks in a row", ghost blocks show each cell. That is filling in a form.
- ? Where does the player decide what to build? ? Does the building do something in the world?

### 6. Effort without tedium

Success must be earned, by thinking, daring, preparing or travelling, not by repeating. More of the same
is not more effort.

- \+ Ten iron ore in a dark ravine, with food for one trip.
- − Story 2: 32 logs, 48 stone, 24 torches; counts were raised to make the story longer.
- ? Which part takes effort of head or courage? ? Is anything repeated more than the fun lasts?

### 7. Crafting to gain an advantage

Each crafted thing solves a problem the player already has.

- \+ The first sword wins the fight the player just lost with a pickaxe in hand.
- − Story 2: "Make 8 emberglass" because the next task asks for emberglass.
- ? For each new recipe: which felt problem does it solve?

### 8. Levelling up

A level is felt at once: more hearts, a new recipe that is needed now. Levels come from doing the things
in this list and are spread to the end.

- \+ Level 4: two more points of health, and glass opens just when the lamp house needs it.
- − Story 2: the top level comes after 63 % of the time; the last third has no growth.
- ? What can the player do after each level-up that they could not before?

### 9. Surviving: food, health, darkness

A trip needs a plan. The player thinks "is it enough?", turns back sometimes, and is glad to see a fire.

- \+ Two fights and a dark tunnel before the next safe fire. Three pieces of meat may be enough.
- − Story 2: health returns while waiting; cooked meat is needed only for a storing task.
- ? What does the player pack before each trip, and what if they pack nothing?

### 10. Puzzles

Every clue is in the game, but not on the table. The player combines two things they know. No outside
knowledge, no trying all cases, no blocked story: the clues can be read again.

- \+ Four coloured blocks in a hall floor show the order of four levers in another room.
- − Story 2: "Place a log in the cup on top of the tower." The text is the solution.
- ? Which clues exist, where, and which thought joins them? ? What does a stuck player do next?

### 11. A small frame story

The player lives through a tale: a beginning, a change, an end. What they do changes the world, and
places tell what happened. Few words.

- \+ Each lit lamp brings back one part of the road, and at the end someone has clearly walked it.
- − Story 2: three lights, three times the same pattern; only a lamp on a tower changes.
- ? Can the tale be told in five sentences? ? Which moment will the player tell a friend about?

### 12. The map as an aid that grows

The map helps against being lost, not against searching. Its help is earned: by level, task or clue. Today
story marks can appear one by one; the radar comes as a whole.

- \+ An old sketch on a wall puts one mark on the map.
- − Story 2: the whole radar from level 1, a flag for every place.
- ? What does the map show at each point, and why has the player earned it?

### 13. Everything together

Tasks depend on several of these. The best sections use four or more at once.

- \+ The mine's mouth is guarded and its inside is dark: the player needs a sword, food and torches; behind it lies the iron.
- − A chapter as a list: mine, craft, craft, store.
- ? Which principles does each section use? ? Which principle is missing in the whole story?

## Rules for the storybook

- **Any order, any way.** The player digs, builds and climbs. Write what happens if they come early,
  from behind, or have the item already. Close a place only where a puzzle needs it.
- **Never stuck.** No lost key, used-up material or shut door may end the story.
- **Alone and by two.** Name the solo replacement beside each co-op element.
- **Show, then test, then twist.** A new mechanic appears first where it is safe, then as an obstacle,
  then in a new combination.
- **Help in steps.** The place gives the first hint, a sign the second, the quest book's hints the last.
- **Only real promises.** A text never names an effect the game does not have.
- **Use nothing outside the catalogue** without listing it as a new need, within decision 5.

## Numbers are a safety net

`npx vite-node scripts/storyPacing.ts <story>` measures length, level times, task kinds, hubs, building
and fights.
Story 2 passed the checks for variety, hubs, building and combat and is still a weak story.
The criteria find accidents: a gap without any event, a level that comes too early. They are **never the design goal**: no element is added,
moved or counted up to satisfy one. If a number fails and the section is good, say why and keep it.
