# The story kit: how to write a story (Kit 1)

The tools of `src/story/` (rules: `src/story/CLAUDE.md`; plan: `docs/kit-1-plan.md`).
Kit 1a gives conditions, flags, areas, triggers, a story's own book and story worlds; Kit
1b templates, protected areas, story camps and map marks; Kit 1c signs. Kit 1 holds no
story content: the stories in `src/story/testStories.ts` are neutral test data. **The
worked example is `KIT_ALL`** there (scenario `kit-all`): every tool in one story whose
book the bot finishes.

## A story in one entry

A story is one plain object in `STORIES` (`src/story/story.ts`). Start from
`KIT_FLAGS` in `src/story/testStories.ts`:

- **Identity:** `id` (kebab-case, at most 24, never reused: saves name it), `name` (at most
  24, the story world's name, shown in the world list as "Story · <name>"), `version` (an integer, raised with every
  change players should see).
- **The world:** `seed`, `base` (the frozen generator under the story, 2–4 with its
  options), `naturalCamps` (false keeps the generator's camps away), `time` (the start time
  of day: 0 sunrise, 0.25 noon, 0.5 sunset), `start` (`{ at: [x, y, z], yaw }`: the feet cell
  where a new world starts and where the player respawns; choose it with a `vite-node`
  script on `ScenarioBlocks`, never by hand).
- **Areas:** `{ id, boxes: [{ from, to }] }`, inclusive cell boxes; a box reaching from the
  ground well into the air catches a player who jumps. Kit 1b: a box may name a template
  marker (`{ marker: 'yard.inner' }`, below), and `protect: <condition>` protects the area
  while the condition holds.
- **Kit 1b:** `placements` (templates laid over the base), `camps`, `marks`; **Kit 1c:**
  `signs` (all below); `start.at`
  may be a marker's name (`'hill.inner'`: its lowest cell is the feet cell).
- **Triggers:** `{ id, when, set?, clear?, once?, say? }` (below).
- **The book:** `{ chapters, tasks }` with ids from 1000, in the shape of
  `src/progress/tables.ts`. Ids are append-only within a story (saves record them). Any task
  type works; the story's own is `{ type: 'flag', flag: 'a.entered', count: 1 }`.
- **Recipes:** `'all'` (everything open from the start), `'adventureLevels'` (what the
  adventure unlocks by a task opens at the level its book guarantees after that chapter),
  or (Story 2a) the story's own table `{ unlocks, features? }` in the shapes of
  `src/progress/tables.ts`: `{ recipe, unlock }` with `unlock` `{ level }` or
  `{ task: id ≥ 1000 }` of the story's book. A recipe the table does not name opens only at the top level (7), so a new
  recipe never opens in an old story by accident; a feature not named opens at level 1.
  `storyTables` builds the tables; the book still passes `checkTables`. Example:
  `KIT_PROGRESS` in `src/story/testStories.ts`.

## Texts in two languages (Language 1c)

Every text a player reads is `{ en: '…', de: '…' }`, both written together; a sign's lines are `HelpLines`,
`{ en: ['…'], de: ['…'] }`. That covers name, blurb, sign titles and lines, `newest`, `say`, the rules' `hint` and `says`, chapter titles and
intros, task labels, `about`, hints and the ending. `storyTexts(story)` (`src/story/texts.ts`) lists them all.

- **Its group is given by the field** (Language 1d): a player may read signs and help in one language and the interface in the other. All
  texts of a story are signs and help (`HelpText`), except `name` and `blurb`, which stand on the start screen (`UiText`). The
  type checker refuses the wrong one, so an author writes `{ en, de }` into the field; a text kept in a constant says
  `const X: HelpText = …`. So never name a button or tab by its word in a story's text ("press Split"): it may be in the other
  language. Item names are safe: they follow signs and help everywhere.
- **A listed story needs its German.** The type checker refuses a missing side, `checkStory` a blank or too long one or `enOnlyText`.
  Test stories and Story 1 say `enOnlyText('…')`, `enOnlyLines(['…'])`: English on a German page too.
- **How it sounds, the voices, the names:** `docs/german-style.md`. The German is written new, not translated line by line.
- **Limits:** German may be a fifth longer (`germanMax`): a sign's text 336, `about` and hints 240, intro and ending 480, `say`
  and blurb 96. The same for both: a sign's title 32, 8 lines of 48 characters, the story's name 24. A chapter title or task label has at most 32
  in German. Break German lines with `linesOf('…')`, never by hand.
- **The English writing rule** (`plainTextIssues(text)`): sentences of at most 15 words, lower-case words of at most 12 letters.
- **The German one** (`plainTextIssues(text, 'de')`) is looser (German 1); its numbers: `docs/german-style.md`, "The one rule".
  Rewrite a word over the limit, never list it.
- **Numbers and directions** must be the same in both; `src/story/german.test.ts` compares Story 2's.
- **Clues.** Where a player must find something out from a text, write a clue table into the part's report: English, German, the clue,
  the German words that carry it. Then let a fresh reader, who gets only the German texts and the questions, find each answer, and
  rewrite what they guess or miss. "One word, two gates" is what goes wrong (`docs/language-1c-report.md`).
- **On screen:** the stops of `e2e/germanWalk.ts` and `expectStoryFits` (`e2e/german.ts`) put every German text into its panel; a new listed
  story gets a walk there.
- **A translation is no new version:** `version` stays.

## Conditions

One language for triggers and map rules. The leaves:

| Leaf                                                                                        | Holds when                                                                                               |
| ------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `{ flag: 'a.entered' }`                                                                     | the flag is set in this world                                                                            |
| `{ inArea: 'area-a' }`                                                                      | the player's feet cell lies in one of the area's boxes                                                   |
| `{ time: [0.45, 0.6] }`                                                                     | the time of day is in `[from, to)`; `[0.9, 0.1]` wraps past midnight                                     |
| `{ hasItem: 6 }`                                                                            | an item with this id is in the bar or the inventory                                                      |
| `{ taskDone: 1002 }`                                                                        | the book has this task done                                                                              |
| `{ blockAt: 'altar.socket', block: 25 }`                                                    | the block in that cell (a marker's lowest cell) has this id                                              |
| `{ covered: 'hut.floor', atLeast: 27, up: 8 }`                                              | so many of the marker's cells have a solid block among the `up` cells above                              |
| `{ blockIn: 'home', block: 9 }`                                                             | a player placed such a block in the area and it still stands (templates' blocks never count)             |
| `{ pulled: 'vault.asking' }`                                                                | a lever that springs back was pulled just now (triggers only)                                            |
| `{ lightAt: 'hall.sill', atMost: 0 }`, `{ lightAt: 'hall.sill', atLeast: 1 }`               | the brightest of the marker's cells (16 at most) has so little, or so much light; unknown light: neither |
| `{ anyIn: 'stretch' }`                                                                      | a living player of the world is in the area; allowed under `not`, unlike `inArea` in a room              |
| `{ huntReached: 2 }`                                                                        | the book has a hunt task of this species whose chapter is reached                                        |
| `{ chapterReached: 1001 }`, `{ level: 3 }`, `{ mode: 'gathering' }`, `{ storyWorld: true }` | as named                                                                                                 |

Combine with `{ all: [...] }`, `{ any: [...] }` and `{ not: ... }`. The map's leaves
(`feature`, `tracked`, `playerRing`, `generator`, `inRoom`, `hasTarget`, `always`) exist
too; `checkStory` refuses those a trigger cannot use. `pressed` (Trial 1a), `covered` and `blockIn` (Story 3 H3) only in triggers, signs and
appearing blocks; `lightAt` (Story 3 A2) only in triggers, signs and a lock's answers, `anyIn` in appearing blocks too; `blockAt` (Story 1a) only in triggers
and signs: never in a camp's `while`, a mark's `reveal`, an area's `protect` or a map rule;
a chunk that is not loaded never holds it.

## Triggers fire on an edge

A trigger fires when its condition **turns** true, not while it stays true: standing in an
area sets its flag once; leaving and coming back fires again (setting a set flag changes
nothing). Within one step the triggers run in table order, and a later one sees what an
earlier one set; a step re-runs them while flags change, at most 8 passes.

**After a load** every trigger counts as false: a condition that holds when the world
opens fires once. Give a trigger whose effect must happen only once in a world
`once: true`: its implicit flag `once.<id>` remembers it across saves.

Order matters only inside one step: put the trigger that sets a flag before the one that
reads it if both may change in the same step (otherwise the second fires one pass later,
which is the same step anyway).

## What `checkStory` refuses

Run `npx vitest run src/story/check.test.ts` after every change. It refuses: an unknown
flag read ("never set"), a flag task whose flag no trigger sets, an unknown area, task,
chapter or item, a trigger that changes nothing or sets and clears the same flag, a set and
clear cycle between triggers, a book that fails the progress check (prefixed "book:"), a
task id below 1000, boxes outside the world; Kit 1b: a bad template or placement,
overlapping placements, an unknown marker, a closed marker without the margin, a bad camp
or mark; Kit 1c: a sign without a sign block in its cell after stamping, two signs in one
cell, a title, line or text over its limit, a bad flag name in `sets`; Story 1a: a `say` that is blank, has control characters or is
over `STORY_SAY_MAX` (80), a `blockAt` with an unknown marker or a block that is not
placeable, a bad story chest (below), a `hunt` task without a story camp of its species
while `naturalCamps` is false; Story 2a: in an own unlock table an unknown recipe or
feature, one named twice, a level outside 1–7, a task unlock naming no task of the book; a
story camp of species 4 (it has no chamber), a `hunt` of species 4 or a `mapTarget`
`guardCamp` in a story without guard camps. A flag set but never
read is a warning, and so is a sign whose last text has a condition (it may show nothing); the
test pins the warnings of every entry as empty.

## Versions

Raise `version` with every change. A world saved with an older version opens with the
notice "This story was updated" and carries on. Set `resetBelow: n` when worlds older than
version `n` cannot carry on (a moved area, a removed flag): their line in the world list
says "Story updated – restart needed", and "Restart" replaces the world by a fresh one of
the same story and name.

**More chapters for a story people have finished** (Story 3 A5; how it works:
`docs/story-3-details.md`, "A finished world goes on (A5)"). Append the chapters and tasks, never
renumber; the world keeps its tasks, points, bag, chests and blocks, and the book opens the first
new chapter. Three things are yours:

- `news: [{ version: 2, chapters: [1008], layers: ['iron'] }]`: for each version, the chapters whose
  introduction an old world has not seen (it opens at the first step after the load), and the map
  layers that may show at once because their condition holds already (one line names them all).
- `resettle: [{ area: 'mouth', below: 2, to: 'delve.path' }]` wherever a version takes ground away: a
  player, or a guest who is not there, who was saved in the area by a version below `below` stands
  at `to`, a cell or marker with firm ground, best inside a protected area. Let the area reach as high as a player could have
  built. A waking place in it is given up: that player wakes at the story's start.
- What was `later` (a recipe, a layer) may name a task or flag of an old chapter: it is open at once.

Two notices are the limit after a load ("This story was updated" and the map line), so a
trigger whose condition holds already in an old world has no `say`.

`checkStory` refuses an unknown area, a `below` or `version` that is not above 1 or above the
story's own, a `to` in a block, in water, over nothing or on the ground that is gone, a chapter
without an introduction, and a layer the story's `mapLayers` does not name.

**Test it with old worlds:** `src/testing/saved/` holds fourteen of Story 3's first half, saved by the
build of version 1 and never made anew (`src/testing/savedWorlds.ts`); `openOld` (`src/testing/openOld.ts`) opens one as the game does,
`tableOf` is what must be the same before and after. **Save them before you raise the version:** later no build can. The way back
(the older build opens what the new one saved) is `src/story/goesOnBack.test.ts`.

## Templates and placements (Kit 1b)

A template (`src/story/templates/`, rules: `src/story/templates/CLAUDE.md`) is text layers,
bottom first, rows north to south, one character per cell: `palette` maps a character to a
block id, `'air'` or `'keep'` (the generated block stays). `foundation` fills under the
lowest layer down to the ground (through air, water and leaves); `clearAbove` empties the
columns above it. `markers` name cells (`gate: { at: [4, 1, 0] }`) or boxes
(`walls: { from, to, closed: true }`). Start from `TEST_YARD` in `testTemplates.ts`.

A story places it: `placements: [{ id: 'yard', template, at, rotation, mirror?, onSurface? }]`
(rotation 0, 90, 180 or 270, clockwise seen from above, after the mirror; with `onSurface`
the y of `at` is added to the base terrain's height at the footprint's centre). Markers are
then `'<placement>.<marker>'` in world cells. Generator 5 stamps it; nothing else changes
the base. To build one by hand, capture a box of a world with `capture` and check it with
`compare`.

## Protected areas and the margin rule (Kit 1b)

`protect` on an area makes its cells refuse `break`, `startBreak` and `place` ("This place
is protected"; "Protected area" once per entry) while the condition holds, for example
`{ not: { flag: 'gate.open' } }`. Chests inside still open. **The margin rule:** a marker
with `closed: true` (a walled yard) must lie inside protected boxes grown by
`STORY_MARGIN` (5) cells on every side and up to the world top (`{ marker: 'yard.walls',
margin: 5, top: true }`), or a player could build over the wall; `checkStory` refuses it.
Leave a gate the player can walk through: the story bot enters areas on foot first.

**Leaf decay (Camp 1a):** breaking a log removes the generated leaves that no other log holds
(`src/world/CLAUDE.md`). It never touches a placed leaf, a protected cell or a cell inside a
template placement, so the hedges (`L: Block.LEAVES`) of a template stay, even beside a felled
tree. Do not rely on leaves of natural trees staying where a story's text points.

## Story camps and map marks (Kit 1b)

`camps: [{ id, species, count, at, tier?, while? }]`: a creature camp at a cell or marker
that exists while `while` holds (looked at on load and when flags change, so no `time` or
`inArea` there); it leaves with its creatures when the condition stops. `naturalCamps:
false` leaves only these. `marks: [{ id, at, symbol: 'flag', reveal }]`: a symbol (`flag`, Story 3 H5 also `house`, `riddle`, `mine`) on the map
and the circle while `reveal` holds. The map's "Protected areas" layer outlines the boxes
protected now.

## Signs (Kit 1c)

Blocks 26 Inscribed stone and 27 Sign board are the signs: unbreakable, so put them into
a template (`palette: { A: Block.INSCRIBED_STONE }`) and name the cell with a marker. A
story then gives the text:

```ts
signs: [
  {
    id: 'old-sign',
    at: 'post.a',
    title: { en: 'The old sign', de: 'Das alte Schild' },
    texts: [
      {
        if: { flag: 'meadow.entered' },
        lines: { en: ['The gate will open now.'], de: ['Das Tor geht jetzt auf.'] },
      },
      // The fallback: no condition.
      { lines: { en: ['Visit the meadow first.'], de: ['Geh zuerst zur Wiese.'] } },
    ],
    sets: ['sign.read'],
  },
];
```

`at` is a cell or a marker (its lowest cell). The first text whose `if` holds is shown;
without one that holds the panel says "Nothing is written here." (end with a text without
condition). At most 8 lines of 48 characters and 280 characters a text; a title of at most
32 (without one the panel shows the block's name); 64 signs a story. The text is chosen
with the flags **before** the reading, then `sets` are set like a trigger's (they count as
settable for `checkStory` and the book). The player reads with the place input (right
click, "Place", LT) from within reach; the panel closes with Esc, E, B, "Close" or a click
beside it. Start from `KIT_SIGNS` (scenario `signs`).

**Slates and the second page (Trial 1f).** Block 31 Slate is a sign too: dark, with pale writing. If the
story has `newest: [{ if?, lines }]`, **every** slate has a second page, "The newest word", with the first
variant that holds. It is one list for the whole story, so what the voice last had to say is read at
the nearest slate. A new variant belongs above the older ones, and the last one has no condition. The panel
shows a button "Turn the page"; using the same slate again within `SLATE_TURN_MS` of closing it opens its other
page. Stones and boards never have one. Same limits as a sign's text; `checkStory` refuses a last one with a condition. Example: `TRIAL_NEWEST` (scenario `slate-pages`).
A slate that shall show the newest word as its own text takes the same `lines` object: then it has one page (Story 3 B6a). A slate that comes later stands in the template and is hidden by an appearing `Block.AIR` until then.

## A start further on (Trial 1f)

A story may begin in the middle: `start` also takes `xp`, `items` (`[{ item, count }]`, into the bar first)
and `crafted` (recipe ids whose first-craft points are already in `xp`, so they are not given twice). The
player starts with the full health of that level. The menu, `?story=`, the bot and a scenario with
`asNew: true` all use the same record (`src/actions/storyStart.ts`).

## Notices: `say` (Story 1a)

A trigger's `say: { en: 'The socket hums.', de: 'Die Fassung summt.' }` (1–80 printable characters, German 96) is shown on the notice
line (where "Protected area" appears) when the trigger fires **and** changes a flag. A
trigger that fires on a set flag shows nothing, so with `once` or a fresh flag the text
appears once per world, never again after a reload. Several in one step: the last wins.

## Block checks: `blockAt` (Story 1a)

`{ blockAt: 'altar.socket', block: Block.GLOWING_WARDSTONE }` holds while that cell holds
that block: put a stone into a socket, break a seal. The cell is a `[x, y, z]` or a marker
(its lowest cell). Use it in triggers (`when`) and sign texts (`if`). The bot fills it: it
takes the block from a story chest or makes it, walks within reach, breaks what is in the
cell and places the block against a solid neighbour (a protected cell or one without a
solid face beside it fails the run).

## Plates, open cells and appearing blocks (Trial 1a)

- **Plate:** put `Block.PLATE` into a template's floor with a marker on it. `{ pressed: 'yard.a' }` holds
  while a solid block stands in the cell above or any player stands on it. `not` is allowed.
- **Open cells:** `open: [{ at: 'yard.on-a', blocks: 'any' }]` on a protected area lets those blocks be
  placed in that cell and taken again; `blocks` may be a list of ids. Everything else stays protected.
- **Appearing blocks:** `appearing: [{ id, at, block, when }]` on the story: while `when` holds the cells
  (a cell, a box or a marker) hold `block`, else what the template has there. `Block.AIR` opens a door.
  Read a flag that stays for anything that must not shut again. World leaves only, and only cells that a
  template writes inside a protected area; a solid block waits while a player stands there.
- **Story rules:** `rules: { regenIntervalMs, toolDamage, stuckMs }` changes the body's and the fights'
  numbers for that story alone (`src/story/rules.ts`); an absent field is the adventure's value.
- **Body rules (Trial 1c):** `healthPerLevel` (points more per level, full health at most 32), `fire: { fuel,
healMs, hint }` (the item that feeds a campfire, the time to full, the one-time hint), `death: { historyMs,
minHealth, says: { food, plain, atFire } }` (what a death costs and says), `foodMax` (pieces of food carried).
  Texts are at most 80 characters. A fixed fire is a campfire block in a template inside a protected area.
- **Sleep (Story 3 H3):** `sleep: { part, home, full, marks, says: { part, full, dark } }`: a night by a fire gives `part` of full health
  (0.5 = half); at a fire in the area `home` while `full` holds it fills. `marks: [{ when, sets }]` set flags after a night at home. Where a
  Murkling could stand within 12 steps of the fire nobody sleeps (`says.dark`). `KIT_HOME` (`kit-home`) shows it.
- **Feeding a bowl (Story 3 H4):** `feeds: [{ at, block, when, sets, clears }]` on the story: a block put into the marker's cells while `when` holds is used
  up and changes flags; the fire is an appearing block. The marker covers the whole bowl and lies in a protected area.
- **Midnight (Story 3 H4):** `sleep.midnight: { when }` with `says.midnight` and `says.cold`: the first sleep at home ends at midnight with a cold bowl, once in
  a world. It needs a feed that clears `midnight.cold` and a fire that goes out with it (`KIT_HOME`; `docs/story-3-details.md`, H4).
- **Alone only:** `rooms: false` on the story: no room can be opened. `KIT_BODY` (`kit-body`) shows both.

`KIT_PLATES` (lab scenario `plates`) shows all of it. In a room: "Stories in rooms".

## Levers, the key, lamps by hand and the story's map (Story 3 H5)

All of it is in `KIT_TOOLS` (`kit-tools`, scenario `story-tools`); how it works: `docs/story-3-details.md`, "Tools 1".

- **Levers:** put `Block.LEVER_DOWN` into a template, a marker on it, and an entry into `levers: [{ at: 'vault.a' }, { at: 'vault.asking', springs: true }]`. Read one that stays with
  `{ blockAt: 'vault.a', block: Block.LEVER_UP }`, the asking one with `{ pulled: 'vault.asking' }`. A right answer sets a flag (`once`); a wrong one is a trigger with only a `say`, heard at every pull.
  In place of a lever that stays a solid block may appear (Story 3 B6a): then it can be pulled no more. While the entry is off the lever stays as the players left it.
- **Keepsakes** cannot be thrown away. The Tor key is `Item.TOR_KEY`.
- **Lamps:** `handLamps: true`, and `open: [{ at, blocks: [Block.KEEPERS_LAMP_LIT] }]` where a lamp of the template may be taken.
- **Map:** `mapLayers: { iron: { flag: 'key.found' } }` for when a layer appears; `outlinesSeen: true` for outlines only of what somebody came near; `secret: true` on an area that shall never show;
  `mapNarrow: ['gallery']` for a map that shows the place alone; mark symbols `flag`, `house`, `riddle`, `mine`.
- **Ground kept for later:** `filled: ['kept-hall']` (areas) fills caves in their boxes with stone and drops natural chests and
  places there; protect the same areas, `secret: true` (`src/story/story3/reserved.ts`, H7).
- **Enemies:** `enemiesKeepOut: ['land']` as `campsKeepOut` for animals. **Recipes:** `unlock: { later: true }` says "Later in the story".

## Locks and doors that answer (Story 3 A1)

`KIT_LOCK` (`kit-lock`, scenario `story-lock`) shows all of it; how it works: `docs/story-3-details.md`, "Locks".

1. Put `Block.KEYHOLE` into the template beside the door, a marker on it (`yard.lock`), a marker on the door (`yard.door`), both in a protected area.
2. The key is a keepsake in a story chest: `keepsakes: [{ item: Item.TOR_KEY, chest: 'store' }]`.
3. The lock: `locks: [{ id: 'door', at: 'yard.lock', item: Item.TOR_KEY, sets: ['door.open'], when?, answers: [{ if?, say }] }]`. `sets` are flags that nothing else sets or clears.
4. The door: `appearing: [{ id: 'door', at: 'yard.door', block: Block.AIR, when: { flag: 'door.open' } }]`. The keyhole's own cell belongs to no door: a cell can have only one appearing entry.
5. A grille until a camp is beaten: `{ id: 'grille', at: 'yard.lock', block: …, when: { not: { campBeaten: 'warden' } } }`, in the keyhole's own cell. While it stands the lock can not be used at all.

**A door without a key** is a lock without `item`: any block of the template (the door itself, all its cells), only `answers`. The first one whose `if` holds is said; the last has no `if`. Say what is
missing in the world, not that a key is needed in general. Texts are English and German like a trigger's `say` (`STORY_SAY_MAX`).

## Light, one flame and a door that opens in the dark (Story 3 A2)

`KIT_DUSK` (`kit-dusk`, scenarios `story-dusk`, `story-flame`) shows all of it; how it works: `docs/story-3-details.md`, "Light, somebody, one flame".

**One flame:** `oneFlame: [{ cups: ['hall.cup-1', 'hall.cup-2'], block: Block.TORCH }]`: a torch set in one cup puts the others out and uses them up. Each cup is a marker of one cell that is an `open` cell
for the block; name them in the order of the way (the bot lights them so). A torch lights 13 steps, so the next cup is at most that far.

**The door**, in this order:

1. Markers: the door, `light` (the free cells right before it), a `stretch` (the last steps **and the doorway**) and what lies `behind` it, right after the doorway. Areas for the last two.
2. The door is an appearing block: `{ id: 'door', at: 'hall.door', block: Block.AIR, when: { any: [{ flag: 'door.open' }, { flag: 'door.passed' }] } }`.
3. Four triggers, each but the first with `{ not: { flag: 'door.passed' } }` in its `all`:
   - `passed`: `{ inArea: 'behind' }` sets `door.passed`, `once`;
   - `opens`: `{ lightAt: 'hall.light', atMost: 0 }` and `{ anyIn: 'stretch' }` set `door.open`, with a `say`;
   - `shuts`: `{ lightAt: 'hall.light', atLeast: 1 }` clears `door.open`, with a `say`;
   - `left`: `{ not: { anyIn: 'stretch' } }` clears `door.open`, without words (nobody is there).
     Never ask for `door.open` in the last two: a trigger may not cancel its own condition.
4. A lock without `item` on the door says why it is shut: first answer `if: { lightAt: 'hall.light', atLeast: 1 }`, the last one without a claim about light.
5. **The light behind the door ends before it:** 14 steps of way or more from any lamp or torch there to `light`, round a bend if need be. Nearer, the open door lights itself and flickers.
6. In a story with rooms `light` lies in a dark area (`dark`) without `when`.

**Day through a pane:** a shaft over `light` with `Block.GLASS` on top and an appearing block under it as a slide, moved by a lever that stays. By night an open slide lets no light in.

## Food in a chest and bowls that lead to each other (Story 3 A3)

`KIT_ROAD` (`kit-road`, scenario `story-road`) shows all of it; how it works: `docs/story-3-details.md`, "Food in one chest and the fire road".

1. **A larder:** a trigger with `when: { foodIn: 'larder', atLeast: 6 }`, `once`. The area is the room; any chest in it will do, one the players set down too. Say in the task that it is **one** chest.
2. **The bowls:** a `Block.CAMPFIRE` in the template with a marker on it, in a protected area with the block under it. Beside it a free cell with floor, and not only a corner behind two walls.
3. **The road:** `fireRoad: { when: { flag: 'larder.full' }, stops: [{ id: 'yard', at: 'yard.fire', name: { en, de } }] }`. Names at most `STORY_STOP_NAME_MAX` characters. The order is the list's.
4. **Older worlds:** `known: { flag: … }` on a stop whose bowl players must have used before the road was built. Never on a bowl behind a door that may still be shut: whoever is there could not get out.
5. **An end:** `ended: { when, say }`. The bowls stay fires where one rests and wakes.
6. **On the screen** (A4, scenario `story-travel`) the use of a bowl opens the list by itself. On a phone five bowls show without scrolling; more scroll in the list.

A stop's use sets `road.<id>`; triggers and tasks may read it, nothing else may set it.

## Dark areas (Trial 1d)

`dark: [{ id, area, count }]` on the story puts Murklings (species 5, one to six awake) into an area of the
story: only into its cells below light 8, by day also sky light counts. Areas may name many boxes; the box around
them holds at most `DARK_GRID_MAX` (60 000) cells. What to know when building one:

- **They need room.** One waits at least 4 blocks from every lit cell. Two torches 12 cells apart leave 4 dark steps
  between them and no place to wait: give such a stretch a side niche (from 5 deep), or it is safe.
- **What it costs** (`npx vite-node scripts/darkRun.ts`): 4, 7, 9 dark steps at a sprint cost 3, 6, 9 health; walking one bite
  more from 7 steps on.
- **With a sword** the cost of one run hangs on where the niche lies: 9 steps with iron cost 3 or 9 (`npx vite-node scripts/hallRun.ts`). Unarmed it is always the same; plan with that. A niche whose mouth lies in a lamp's
  light makes a run of 4 to 6 steps free: put it in the middle of the run, away from the lamps.
- **Measure a place from what players really bring,** not from a full bag: `scripts/storyRun.ts --from morning --starts <file>`, then `scripts/hallRun.ts --starts <file>` (Story 3; `docs/story-3-details-2.md`, "A first look at the balance"). A new level fills the health, so a task just before a place decides with how much one enters it.
- **Two ways side by side need two dark areas.** Dark that hangs together is one place for its pack: all of it waits in one of the ways, and the other is empty.
- **At most 16 hostile creatures are awake** (`HOSTILE_CAP`), and a pack wakes within 48 blocks: a pack that does not fit stays away without a word. Give the areas of a large place a `when` (only the half the player is
  in). But `lightAt` in a story with rooms needs a dark area without `when` round its cells; `checkStory` says so.
- **Glass** lets the player see them and lets neither side strike.
- A light the player sets keeps its cells free for good: leave the ground unprotected or name `open` cells for torches.
- **Outdoors (Story 3 H3):** `night: true` (only at night), `onFoot: true` (only ground one can walk to from the edge of the box: never a roof,
  a tree or a closed room; use both on open land), `when: { flag: … }` (only while it holds; world leaves, no `time`).
- `checkStory` refuses an unknown area, a count outside 1 to 6, too large a box, and a Murkling as a camp.

`KIT_DARK` (`kit-dark`; lab `murklings`, `murkling-window`) shows all of it (played alone). In a room: "Stories in rooms".

## Story chests (Story 1a)

```ts
chests: [{ id: 'supply', at: 'altar.chest', items: [{ item: Item.STONE_SWORD, count: 1 }] }];
```

A chest block must stand in the cell after stamping (put it into the template and name
the cell with a marker). The items fill the slots in order (1–27 stacks, each within its
item's stack size; at most `STORY_CHESTS_MAX` 16 chests, one per cell). The contents are
derived from the story, never written into the save, until the player changes the chest:
then the world's saved chest state takes over as for any chest. The bot takes an item from
a story chest before it makes it.

**A closed fighting ground (Trial 1b):** `ground: '<area id>'` on a camp of a hostile species whose cell
lies in that area. Its creatures never leave the area, ignore players outside it and cannot be hit from
outside. With no player inside the living are whole and the dead stand again at once. When all are dead
at the same time the flag `camp.<id>.beaten` is set for good, the camp is gone and the last kill gives the
drops of all of them. Read it with `{ campBeaten: '<camp id>' }`; no trigger or sign may write it. The gateway
does not belong to the area, so a step through it is a step out. `height: 'marker'`: the camp looks for
its floor from its marker, not from the land's surface (a cellar, a walled yard). Lab: `closed-ground`.

## Hunting story camps (Story 1a)

A book's `hunt` task works in a story world: the bot fights the story's camps (`camps`, at
any tier) with the sword it holds best (iron, stone, antler spear, else a tool). With
`naturalCamps: false` a `hunt` task needs a story camp of its species. A camp's `while` decides
when the creatures are there; a trigger `taskDone` of the hunt task can then clear it.

**Guard camps (Story 2a):** a story whose base is generator 4 and whose `naturalCamps` is
true has the base's guard camps (the Cragkeeper in its chamber at the foot of a shaft);
a camp whose shaft lies inside a placement's box is dropped. A `hunt` task of species 4
then works and may carry `mapTarget: { kind: 'guardCamp' }`; the bot plays it with the
adventure's guard fight at the nearest guard camp whose footprint touches no hostile zone.
In story worlds the bot keeps out of natural hostile camps' zones (`HOSTILE_ZONE`) except
for the species its task hunts.

## Lab scenarios at a point of the story (Story 1a)

A story scenario may name `flags: ['sword.taken', 'socket.lit']`: they are set when the
scenario loads (after its camps), so it starts in the middle of the story. Every flag must
be settable in the story (`registry.test.ts`). See `story-fight`.

**Mid-book (Story 2a):** a story scenario may name `book: { openChapter }`: the story
book's tasks of the earlier chapters are done, the player has their XP (hence the level and
its unlocks), and the scenario's `inventory` gives the tools of that point. The chapter must
be in the story's book (`registry.test.ts`). See `story-midbook`.

## The pacing report (Story 2a)

`npx vite-node scripts/storyPacing.ts <story id>` plays the story bot once and prints the
report of `formatPacing` (`src/bot/pacing.ts`): total bot time and estimated player minutes,
level-up times, the success gaps (largest and median, start and end included; events of the
same moment count as one), the share of time with at least 2 and 3 open tasks, the task
kinds per chapter, building cells and tasks per chapter, the tour (straight distances
between the places the bot reached for its tasks) and the farthest distance from the start,
each criterion of `docs/story-2-plan.md` section 8 checked. **The formula, stated once:**
player minutes = bot ms × factor / 60 000 (`estimatedPlayerMinutes`), with
`STORY_HUMAN_FACTOR_LOW` 1.4 (Story 1's real data point) and `_HIGH` 2.5. A task's kind is
its type, or for a flag task what the bot did: `read`, `reach`, `build`, `chest`, else
`story`. The thresholds are the `PACING_*` constants in `src/game/config.ts`. For Story 3 use `scripts/storyRun.ts`: the simple bot dies in the second half.

## Publishing a story (Story 1b)

A story shows in the world menu's public **Story** view when it says `listed: true`; it then
needs a `blurb` (1 to `STORY_BLURB_MAX` (80) printable characters, no spoilers: it is the
card's only line). The card's "Start" creates a world of the story under its `name` (at most
24 characters, the world name's limit). Keep task labels within the adventure's longest (the
tracker shares the top line with the notice). Prove the story with a bot test like
`src/bot/story1.slow.test.ts` (every place reachable, the bot plays the book through), lab
scenarios at its points, and a browser playthrough like `e2e/story1.spec.ts`.

## The worked example: `KIT_EXTRAS` (Story 1a)

`KIT_EXTRAS` (`kit-extras`, "Test story: extras") uses the Story 1a tools: the placement
`altar` (`TEST_SOCKET`, markers `chest` and `socket`); the chest `supply` at `altar.chest`
(a glowing wardstone, a stone sword, cooked meat); triggers `fill-socket` (`blockAt
altar.socket` → `socket.lit`, `once`, a `say`), `armed` (`hasItem` sword → `sword.taken`)
and `den-cleared` (`taskDone 1002` → `den.cleared`, a `say`); the camp `den` (two tier 1
hostiles while `socket.lit` and not `den.cleared`); a book of flag tasks around a `hunt`
task (1002). Scenarios `socket`, `story-chest`, `story-fight`.

## The worked example: `KIT_ALL`

`KIT_ALL` in `src/story/testStories.ts` uses every tool; read it next to this list.

- **Base:** seed 1337, generator 2 with the flat, few-camps options (`FLAT_FEW`), `naturalCamps: false`, noon.
- **Placements:** `yard` (`TEST_YARD`, a walled yard with a gate, rotated 270, on the
  surface) and `post` (`TEST_SIGNS`, a row of sign blocks, on the surface). Their markers
  become `yard.gate`, `yard.inner`, `yard.walls`, `post.a`.
- **Areas:** `meadow` (plain boxes south of the start), `yard-inner` (the marker
  `yard.inner`), `yard-zone` (`{ marker: 'yard.walls', margin: 5, top: true }`, the margin
  rule) with `protect: { not: { flag: 'gate.open' } }`: the yard stays protected until the
  gate opens.
- **Triggers:** `enter-meadow` (`inArea` → `meadow.entered`), `clue` (`all` of
  `meadow.entered` and `sign.read` → `clue.found`), `open-gate` (`clue.found` →
  `gate.open`, `once`), `enter-yard` (`gate.open` and `inArea yard-inner` →
  `yard.entered`).
- **Sign:** `old-sign` at `post.a`, two texts (meadow visited or not), sets `sign.read`.
- **Camp:** `yard-camp`, two creatures at `yard.inner` while the gate is shut. **Mark:**
  `gate` at `yard.gate`, revealed by `clue.found`.
- **Book:** one chapter, flag tasks 1000–1003 for `meadow.entered`, `sign.read`,
  `gate.open`, `yard.entered`; `recipes: 'all'`.

**Adding a story, step by step:** (1) templates into `testTemplates.ts` (or a story's own
file) and `TEST_TEMPLATES`; (2) the entry into `STORIES`; (3) `npx vitest run
src/story/check.test.ts` until it passes with no warning; (4) pin its terrain with
`TERRAIN_CHECKSUMS_KIT` (`src/testing/terrainChecksum.ts`) and its version in
`story.test.ts`; (5) a lab scenario (`src/scenarios/registry.ts`: `story: '<id>'`, an anchor
`spawn` or `{ marker }`, `stand`, `look`; see `kit-all`, `signs`); (6) the bot proof: a test
in `src/bot/story.slow.test.ts` that `runStoryBot('<id>')` finishes the book with
`verifyLight()` 0 (`kit-all` also checks protection, camp and mark before and after).

## Stories in rooms (Story rooms)

A story world can be opened to others like any world ("Playing together" in its pause
menu); up to four players play it. The host runs the story, guests show what it sends. No
story needs a change for it, but write with these rules in mind:

| Element                                                                                      | In a room                                                                                      |
| -------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Trigger `when`                                                                               | holds when it holds for at least one player (each player whole); fires on that edge            |
| `inArea`, `hasItem`, `level`, `feature`, `playerRing`                                        | that player's own; never under `not` in a trigger (`checkStory`)                               |
| `flag`, `time`, `taskDone`, `chapterReached`, `huntReached`, `blockAt`, `covered`, `blockIn` | the world's (the room's time of day, the shared book, any chunk)                               |
| `say`                                                                                        | shown once on every screen                                                                     |
| `protect`                                                                                    | for the player who acts; each screen shows its own zones                                       |
| Sign text                                                                                    | for the reader, with the flags before the read; only the reader sees the panel; `sets` for all |
| Story chest                                                                                  | one chest for everyone: whoever takes first                                                    |
| `keepsakes`                                                                                  | a guest who leaves gives them back into their chest                                            |
| `feeds`                                                                                      | either player's block counts                                                                   |
| `appearing`                                                                                  | the same on every screen; waits while anyone stands in the cell                                |
| `rules.shareDrops`                                                                           | everyone who hit a hostile creature gets its drops; absent: the last hit                       |
| `rules.sleep`                                                                                | everyone must rest; each gets what their own fire gives; midnight wakes all                    |
| `dark`                                                                                       | the same Murklings for everyone, also where only a guest is; by the room's time of day         |
| Camp `while`                                                                                 | world leaves only (`checkStory`); the host's sim holds the camp for everyone                   |
| Mark `reveal`                                                                                | each screen with its own player                                                                |
| Flag task                                                                                    | the shared book; the finishing player's name in the notice                                     |

So `all: [inArea, hasItem]` means one player in the area holding the item; a trigger that
set a flag for one player has set it for everyone. **`blockAt` differs alone and in a
room:** alone a cell in a chunk the player has unloaded never holds; in a room the host
reads any chunk (a guest building far away fires its trigger). Groups are not balanced by
player count: the shared book makes a group faster and its fights easier. The story bot
and story pacing stay single-player.

## Tiered hints on a sign (a recipe of existing tools, Polish 4b; replaced by the task hints, "Guiding the player")

New stories use the task `hints` of "Guiding the player" and need no sign chain; Story 2 does too since Guide 1c (`src/story/story2/guide.ts`).

A sign can give a stronger hint at each read, for the first open task. Neutral example for
tasks `T1`, `T2` of one chapter (a technique no shipped story uses any more):

- The sign's `sets` holds `hint.ask`. Per task, one `once` trigger per level: `when` is an `all` of
  `flag hint.ask`, "T is the first open task" (`chapterReached`, a `taskDone` for each earlier task of
  its chapter, `not taskDone T`) and the level before (`flag hint.T.1` for level 2); it sets
  `hint.T.<level>` and `hint.done`. List the highest level first so one read lifts one level.
  A last, non-`once` trigger sets only `hint.done` while the top level is set.
- `hint-answered` (`when flag hint.done`, clears `hint.ask`) comes after every level trigger;
  `hint-reset` (`when not flag hint.ask`, clears `hint.done`) comes before them. A trigger may not
  clear a flag its own condition needs, and `once` is the only way to set a flag its condition
  reads under `not`; the two flags and the order are what make it work.
- The sign's texts, the strongest first: `all [flag hint.T.<level>, not taskDone T]`, then today's
  chapter texts with a closing line ("Read again for a hint."). The first read shows today's text.
- A sign holds at most `SIGN_TEXTS_MAX` (128) texts; three levels for 35 tasks fit.
- A sign read that itself finishes a task (a flag task set by that sign) needs a `once` trigger first
  that clears `hint.ask` (`hint-first`), or the next task's first level comes at once.

## Guiding the player (Guide 1a)

All fields are optional table data of the book (never saved); a book without them (the
Adventure) shows none of the screens below. `checkTables` and `checkStory` refuse a text over its
limit (`src/game/config.ts`), blank, or with a control character (no line breaks: the screens wrap).

- **Chapter** `intro` (≤ `GUIDE_LONG_MAX` 400): the panel that opens when the chapter opens (the
  first chapter: when a story world is created, never on a load). It lists the chapter's task
  titles. The panel never pauses the game and waits while the player is hurt or a hostile creature
  chases them (`GUIDE_PANEL_CALM_MS`); the notice line says "New chapter: <title>" meanwhile.
- **Task** `about` (≤ `GUIDE_ABOUT_MAX` 200; the first sentence ≤ `GUIDE_NOTICE_MAX` 90) and `hints`
  (three texts, rough to exact, each ≤ `GUIDE_HINT_MAX` 200; hints need an `about`). Whenever the
  tracker moves to another task, the notice line says "<title> – <first sentence>". The quest
  book (Tasks tab) shows the selected task's description and a hint button ("Hint (1 of 3)"); each
  press is a `hint` action and opens the next level, stored as the world flag
  `guide.hint.<task>.<level>`. Flags starting `guide.` are reserved: no trigger, sign, condition or
  task may name them (`checkStory`).
- **Book** `ending` (≤ 400): the panel opens with it (title: the story's name) when the book is
  complete; the quest book keeps a last line "Ending". Finished chapters keep their page too.
- **The writing rule:** simple English (A2–B1), sentences of at most 15 words, no lower-case word
  over 12 letters; `plainTextIssues` (`src/story/plainText.ts`) checks it and every new text must
  pass. Neutral example: `kit-guide` (`src/story/testStories.ts`), lab `?lab=guide-quest`.

## Guiding the map and the sites (Guide 1b)

Data-driven rules for every story; nothing to write except what is named here.

- **Marks belong to tasks.** `StoryMark.tasks` (task ids) with `show: 'tracked'` (default: the mark
  shows while one of them is the tracked task) or `'open'` (an open task of the open chapter). With a
  `reveal` too, both must hold. A mark needs `tasks` or a `reveal`; `show` needs `tasks`. Marks with
  only a `reveal` keep their old meaning. One goal on the map at a time: bind every mark to its task.
- **Building sites.** A flag task whose flag a trigger sets on `blockAt` leaves (the condition itself
  or under `all`s) has a site: `buildSitesOf(story)` lists the cells and the wanted block. The tracker,
  the quest line and the quest book's detail area show "· Planks 3 / 6" (the commonest block of the
  site, filled cells over all cells; a cell not loaded: "–"). The empty cells of the open chapter's
  build tasks within `GHOST_RANGE` (32) show as see-through "ghost" cubes (at most `GHOST_MAX`), drawn
  only: no block, no light, no raycast hit.
- **Targets in story worlds (generator 5).** A tracked `hunt` task without `mapTarget` gets `huntCamp`
  (the nearest camp of its species within 512: natural, or a story camp that holds). A tracked build
  task without a task-bound mark gets `buildSite` (the nearest empty cell). To let the map show a mark
  instead of the site, bind a mark to the task. An explicit `mapTarget` always wins.
- **Direction.** The tracker adds " · NE 240" (eight directions, N is −z, distance rounded to 10 above
  50, nothing within `GUIDE_NEAR` 6) for the tracked task's shown mark, else its target.
- **The socket rule** (`checkSockets`, `src/story/sockets.ts`, slow test over every story): each
  `blockAt` cell must be free, have a solid neighbour and be reachable by the game's own aim: from a
  standing player (they may hang 0.3 past an edge) a ray within `REACH` must hit a neighbour's face
  turned to the cell. Each cell is judged as the last one filled. Template authors: keep the cell in
  front of and behind every socket free, and clear base trees near sockets (leaves of a tree outside
  the template's footprint are the usual cause). Neutral examples: `kit-guide`, `kit-sites`
  (`?lab=guide-sites`).

## Trying a story

- With Developer tools on: "New story world" in the world menu lists every story.
- `?test=1&story=<id>` opens a test world of the story (add `save=1&world=<name>` to keep
  it); `getState().flags` and `getState().story` show the state.
- A lab scenario with `story: '<id>'` (`src/scenarios/registry.ts`, e.g. `flags`, `zones`)
  starts where the story is to be tried, its anchor may be a marker (`{ marker: 'yard.gate' }`);
  the dev tools (F4) set and clear its flags, show every trigger's condition and the step
  it last fired, and "Zone outlines" draws every area (protected red).
- `runStoryBot('<id>')` (`src/bot/story.ts`) plays the book. A flag task must be solvable:
  the bot fulfils `flag`, `taskDone`, `all`, `any`, `not { flag }`, `hasItem` (a story chest
  first), `time`, `inArea` and `blockAt`, plays `hunt` tasks against story camps, and reads a sign that sets a flag no solvable trigger sets; any other leaf on the way to a flag task's flag fails the run naming the rule.
  It never edits a protected cell: it walks out of a zone before it digs.

## Resting skips time (Camp 1b)

A campfire rest sets the time of day to 0.02 at once. A `time` condition is a state, so a trigger
whose time range was jumped over never sees its edge; write such a trigger on the state (the
morning), not on passing through the night. `campfires: false` on a `Story` keeps rest and
recipe 29 out of a story (`docs/camp-details.md`).
