# Kit 1 plan – Story kit, foundation: flags, rules, zones, templates, signs

Read `CLAUDE.md`, `docs/testing.md`, `e2e/CLAUDE.md`, `src/radar/layers/CLAUDE.md`,
`src/progress/CLAUDE.md`, `src/world/CLAUDE.md`, `src/world/generation/CLAUDE.md`,
`src/save/CLAUDE.md`, `src/scenarios/CLAUDE.md`, `src/actions/CLAUDE.md`, `src/bot/CLAUDE.md`
and `src/creatures/CLAUDE.md` first. Then read the "Decisions and deviations" of
`docs/map-1a-report.md` and `docs/map-1b-report.md` (rules, layers), `docs/phase-8b3a1-report.md`
(save format 6, block state), `docs/phase-8b3b-report.md` (generator 4),
`docs/lab-1a-report.md` and `docs/lab-1b-report.md` (scenarios, dev tools).

The owner's long-term goal is a **story mode**: hand-designed chapters, playable alone and
later with two players, designed, built and tuned by Claude Code and secured only by
automated tests (the owner does not test, he plays). Before any story content is written,
every tool a story needs must exist and be tested on its own. Kit 1 builds the foundational
set. **It contains no story content**: no chapter, no plot, no story texts beyond neutral
test data ("Test sign A"). After Kit 1 a separate part builds one short single-player test
chapter with these tools.

Kit 1 has three parts, each with its own implementation session, branch and pull request,
each starting from `main` with the part before merged:

- **Kit 1a, rules, flags and the story frame:** the shared condition language, world flags,
  areas, edge-fired triggers, story definitions and their static check, save format 8,
  generator 5 (a frozen base plus the story's overlay, still empty), a story's own task book
  with the `flag` task, the story version rule, the developer-only "New story world", the
  dev tools' flags and triggers, the bot's goal solver. Branch: the one assigned to the cloud
  session, else `kit-1a-rules-flags`.
- **Kit 1b, zones and templates:** protection of areas, the margin rule, the wardstone
  blocks, the HUD line, templates (text layers, rotations, markers), stamping in generator 5,
  capture and compare, story camps with conditions, the map layers for zones and story marks,
  zone outlines in the dev tools, the bot respecting zones. Branch: the assigned one, else
  `kit-1b-zones-templates`.
- **Kit 1c, signs and the combined test:** sign blocks, the `read` action, the sign panel
  (mouse, touch, controller), conditional texts, the bot's read skill, the combined lab
  scenario and the integration test in which the bot solves a test story using every tool.
  Branch: the assigned one, else `kit-1c-signs`.

**Running beside Test 1c** (owner, 2026-12-12): Kit 1a may start while Test 1c1 or 1c2 is
still open. Rules while a Test 1c part is unmerged:

- Kit 1 does not edit `src/net/`, `e2e/mp*.spec.ts`, `e2e/multiplayer.ts`,
  `src/game/roomClock.ts`, `src/testing/netRig.ts`, `scripts/ci/`, `.github/workflows/`,
  the quarantine list or the nightly. Kit 1's session API is new and `LocalSession`-only
  (6.5), so the net sessions stay untouched.
- Conflicts in shared files (`e2e/shards.json`, `src/game/Game.ts`, `src/game/CLAUDE.md`,
  `e2e/CLAUDE.md`, the root `CLAUDE.md`) are solved by merging `main` into the Kit branch,
  never by changing Test 1c's text or code.
- A red room spec (`e2e-mp`) in Kit 1's CI that the Test 1c plan names as flaky is re-run
  once (`rerun-failed-jobs`), not fixed in Kit 1; the report lists it. Kit 1 leaves the
  nightly's quarantine candidates to Test 1c (decision 14).
- For the owner: do not merge a Kit 1 pull request while Test 1c2's proof series runs; if a
  Kit 1 part merges first, 1c2 merges `main` before its proof.

The sessions are autonomous: do not ask the owner questions. Where this plan leaves a
detail open, choose the simplest option consistent with it and record it in the part's
report (`docs/kit-1a-report.md`, `docs/kit-1b-report.md`, `docs/kit-1c-report.md`), section
"Decisions and deviations". Tests name their criterion in the title, as "Kit 1a AC2.3".

## 1. Goal

After Kit 1 a later session can write a story as **data only**: a `Story` entry in a table
names a seed and a frozen base generator, places templates (hand-built structures written as
text layers) into the terrain, defines areas (some protected), triggers that set flags,
signs whose text depends on conditions, camps that exist while a condition holds, map marks,
and a task book whose tasks are done when flags are set. A static check refuses inconsistent
stories, and the goal bot plays the story's book to the end in Node, which is the automated
proof that a chapter can be finished. Every tool has a lab scenario.

## 2. Findings of the planning session

- **The condition language exists.** `MapRule` (`src/radar/layers/rules.ts`) is a JSON-safe
  union with `all`, `any`, `not`, `taskDone`, `chapterReached`, `level`, `hasItem` and more,
  one evaluator `evalRule` and a reserved, unread `MapContext.flags`. It lives in the radar
  but nothing in it is radar-specific; moving it to a shared place costs little.
- **Task books are already injectable.** `ProgressTables` is a parameter everywhere (the
  engine tests use `startingTables`), so a story's own book is a second table, not new
  machinery. Task ids are written into saves; a story book uses its own id range.
- **A planner without natural camps exists** (`CampPlanner(…, natural = false)`, used by unit
  tests and the bench); lab scenarios place test camps after a load. Story camps follow that
  path.
- **A newer generator already reads as "newer".** `decodeMeta` answers a meta with generator
  5 as `newer` (`src/save/lootSave.test.ts`), so older builds list a story world as "Saved by
  a newer version" and never write it.
- **Scenarios turn placements into an edit map** (`resolveScenario`). That is right for lab
  worlds that are never saved; for saved story worlds it would put whole structures into the
  save. Kit 1 stamps templates during generation instead (decision 1).
- **The bot already has the pieces of a solver:** `obtain` (mine or craft an item), `walkTo`
  (a search over standing cells without digging), the time model and a strict "every action
  must be accepted" rule, which turns any protected edit by the bot into a test failure.
- **Budgets:** root `CLAUDE.md` is at 24 400 of 25 000 bytes; `src/scenarios/CLAUDE.md`,
  `src/bot/CLAUDE.md` and others are near 8 000. Kit 1's rules go into a new
  `src/story/CLAUDE.md` and an authoring guide `docs/story-kit.md`; the planning session
  moved the status rows 7A–8B3b to `docs/architecture.md` to make room in the root.
- **Nightly at planning time (2026-12-12):** gate green; quarantine × repeat red (the already
  quarantined `gamepadMenus` back-guard test still fails, so it stays); 7 quarantine
  candidates, mostly room specs. The owner decided to leave them to the Test 1c sessions.

## 3. Decisions made with the owner (2026-12-12)

1. **Story content lives in code, by story id.** A story is a data table in the repo, like a
   lab scenario. Template blocks are laid over the terrain when a chunk is generated
   (generator 5), so they cost nothing in saves. The save stores only the story's id,
   version and base generator, plus the world's flags.
2. **Terrain: the story picks a frozen base.** Each story names a seed and one of the frozen
   generators 2, 3 or 4 with options. Generator 5 = that base + the story's overlay.
   Templates bring their own foundation and clearing. Natural creature camps can be switched
   off per story.
3. **Zones protect edits; a margin rule keeps players out.** A protected area refuses
   breaking and placing while its condition holds; a box up to the world top is the ceiling.
   Keeping players out of a closed place is a design rule enforced by the static check: the
   protection reaches a margin beyond walls marked "closed". No entry barrier, no physics
   change.
4. **Signs are cube blocks read with the use input.** Using a sign (right click, tap,
   controller button) sends a `read` action and opens a small text panel; reading can set
   flags. The text comes from the story data by cell: the first variant whose condition
   holds.
5. **Triggers are conditions, fired on edges.** A trigger is `{ when, set, clear, once? }` and
   fires when its condition turns from false to true; the session checks after each accepted
   action and each pose step. Reading a sign sets the sign's own flags directly.
6. **Flags are boolean.** A flag is a name that is set or not. Counting stays with tasks.
7. **A story has its own task book** (same table shape, own id range) with the new task type
   `flag` (done when a flag is set). Recipe unlocks per story: all open, or the adventure's
   level table. The adventure book is untouched.
8. **The bot is a goal solver over flags**: for a `flag` task it finds a trigger (or sign)
   that sets the flag and fulfils its condition as sub-goals. It never edits a protected cell.
9. **Story worlds are fully saved; creating one is developer-only** in Kit 1 ("New story
   world" with Developer tools on; also `story=<id>` and lab scenarios). The test chapter part
   makes the entry public.
10. **Story versions:** a world made with an older story version opens with the new content,
    keeps flags and edits, ignores unknown flags and shows "This story was updated". A story
    version may declare that older worlds must restart: the world list then shows "Story
    updated – restart needed" and offers "Restart" instead of "Open".
11. **Templates are text layers with capture and compare** (rotations, mirror, markers). The
    round trip stamp → capture → compare is the main test now and the base for "build this
    shape" tasks later (not built).
12. **Extras in scope:** a dev tools "Story" section (flags, triggers, zone outlines), a HUD
    line for protected areas, story camps with conditions, map layers for zones and story
    marks.
13. **Three parts**, 1a, 1b, 1c, as listed above.
14. The nightly's quarantine candidates are left to Test 1c (see section 2).

## 4. Changes to the original scope

| Change                                                                                                                                                     | Reason                                                                                                                                                                        |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Story content in code, overlay generator 5** instead of an unspecified place; the save holds story id, version and flags.                                | Small save format change, content reviewable and checked in the repo, structures cost nothing in saves (decision 1).                                                          |
| **"World type with a fixed seed" → the story picks seed and a frozen base generator (2–4)**, natural camps switchable.                                     | No new terrain code; reuses frozen, tested generators; a story chooses the landscape it needs (decision 2).                                                                   |
| **Zones: protection + margin rule in the static check**; no entry barrier.                                                                                 | Protection alone does not stop walking in over a wall from a pillar outside; an entry barrier would touch physics and overlap with doors/keys (out of scope) (decision 3).    |
| **Areas split from protection:** an area is a named region (1a, used by `inArea` and triggers); protection is an area property (1b).                       | Composable: the same area serves a trigger, a zone, a map mark and the bot's goal.                                                                                            |
| **Triggers are edge-fired conditions** instead of a list of event kinds; "obtaining an item" is the edge of `hasItem`.                                     | One uniform mechanism; states without an event (night falls in an area) also fire (decision 5).                                                                               |
| **Flags are boolean** (decision 6).                                                                                                                        | Simplest save, rules and checks; counting belongs to tasks.                                                                                                                   |
| **Added: a story's own task book with the `flag` task type** (decision 7).                                                                                 | Without it the test chapter has no goals in the Tasks tab or tracker.                                                                                                         |
| **Added: the bot as a goal solver over flags** instead of one scripted skill per tool (decision 8).                                                        | It becomes the automated "the bot can finish this chapter" proof every later chapter needs.                                                                                   |
| **Added: story versions with an optional forced restart; a developer-only "New story world"** (decisions 9, 10).                                           | Story content in code reaches existing worlds; small fixes must not throw away progress, big reworks must be able to.                                                         |
| **Added: template capture and compare** (decision 11).                                                                                                     | The round-trip test of the format, and the base for "build this shape" later.                                                                                                 |
| **Added: the static story check `checkStory`** and the authoring guide `docs/story-kit.md`.                                                                | Autonomously written chapters need a check that refuses unknown flags, unreachable triggers and missing margins, and a guide that later sessions read before writing a story. |
| **Added extras:** dev tools "Story" section, the protected-area HUD line, story camps with conditions, map layers for zones and story marks (decision 12). | Every tool inspectable in the lab; players see why an edit fails; "creature camps if cheap" from the brief; map layers already take rules.                                    |
| **Story worlds cannot be opened to others in Kit 1** (no room panel, as in lab worlds).                                                                    | Rooms for the new tools are out of scope; a room would apply actions without zones and triggers.                                                                              |
| **Signs and wardstones are unbreakable** everywhere (like bedrock), placeable from the Creative palette and the dev tools.                                 | A sign's text is looked up by cell; a moved sign would lose it. Wardstones mark boundaries and must not be removable.                                                         |
| **Kit 1 may run beside Test 1c** instead of waiting for 1c2, under the rules at the top of this plan (owner, 2026-12-12).                                  | The two touch different files; the rules keep Test 1c's files and its measurement undisturbed.                                                                                |
| **Split into Kit 1a, 1b, 1c** (decision 13).                                                                                                               | The whole kit is about the size of two earlier phases; one session would not finish it.                                                                                       |

## 5. Out of scope (do not build)

Multiplayer rooms for any new tool (comes with Lab 2), build-shape tasks (only the template
format, capture and compare are built), doors, keys and levers, an entry barrier, water
mechanics, effects and particles, flying, item wear, hordes and timed tasks, NPCs, player-written
signs, counters in flags, a public "Story" entry in the world menu, any story content (no
chapter, no plot, no story texts beyond neutral test data), changes to generators 1–4, to the
adventure book or to existing lab scenarios.

## 6. Specification

### 6.1 Where things live

- `src/story/` (new, **pure core**: added to the ESLint pure list and to the root's list):
  `conditions.ts` (1a: `Condition`, `ConditionContext`, `evalCondition`, `eachCondition`),
  `flags.ts` (1a: names, limits, `FlagSet`), `areas.ts` (1a: boxes, `areaAt`, `inArea`; 1b:
  protection), `triggers.ts` (1a: `stepStory`), `story.ts` (1a: `Story`, `STORIES`,
  `storyById`, the derived book and unlocks), `check.ts` (1a: `checkStory`, extended by 1b and
  1c), `overlay.ts` (1a: the generator 5 overlay; 1b: stamping), `camps.ts` (1b),
  `marks.ts` (1b), `signs.ts` (1c: `signAt`, `signText`), `testStories.ts` (neutral test
  data of every part).
- `src/story/templates/` (1b, pure): `template.ts` (format, parse, validate),
  `orient.ts` (rotations, mirror), `stamp.ts` (cells of a placed template in a chunk),
  `capture.ts` (capture and compare), `testTemplates.ts`.
- `src/radar/layers/rules.ts` keeps its exports: `MapRule` becomes an alias of `Condition`,
  `MapContext` extends `ConditionContext`, `evalRule` calls `evalCondition` (no behaviour
  change; the Map 1 tests stay green unchanged).
- Shell: `src/game/Game.ts` (story context per step, the sign panel, the HUD line),
  `src/game/lab.ts` (the flag door), `src/ui/SignPanel.ts` (1c), `src/ui/DevPanel.ts`,
  `src/ui/WorldMenu.ts`, `src/render/` (zone outlines, 1b; tiles of the new blocks).
- Bot: `src/bot/story.ts` (the solver, `runStoryBot`), `src/bot/story.slow.test.ts`.
- Docs: `src/story/CLAUDE.md` (rules, ≤ 8 000 bytes), `src/story/templates/CLAUDE.md` (1b, if
  the first would exceed its budget), `docs/story-kit.md` (the authoring guide: how to write
  a story, the template syntax, the checks, the bot proof, the lab scenario).

### 6.2 The condition language (1a, `conditions.ts`)

`Condition` is `MapRule`'s union moved here, plus new members:

- `{ flag: string }`: the flag is set.
- `{ time: [from, to] }`: the time of day (0 sunrise, 0.25 noon, 0.5 sunset, 0.75 midnight)
  lies in `[from, to)`; `from > to` wraps over 0 (`[0.6, 0.1]` is night).
- `{ inArea: string }`: the player's feet cell is in the named area (6.4).
- `{ storyWorld: true }`: the world is a story world (for map layers, 1b).

`ConditionContext` is today's `MapContext` fields plus `flags: ReadonlySet<string>` (no
longer optional; empty outside story worlds), `time: number`, and `areas` (the world's areas
with a lookup, empty outside story worlds). The map-only kinds (`hasTarget`, `inRoom`,
`tracked`, `playerRing`) stay members; a trigger's context fills them as on the map. The
Creative `complete` rule is unchanged and does not apply to `flag`, `time` or `inArea`.

**The union stays open:** a later "another player within n blocks" is one member and one case
(room for it is noted in `src/story/CLAUDE.md`). Every new kind: one case in
`evalCondition`, its check in `checkStory` and `checkLayers`, a true and a false case in
`conditions.test.ts`.

### 6.3 Flags (1a, `flags.ts`, save format 8)

A flag name matches `[a-z0-9]+([.-][a-z0-9]+)*`, at most `FLAG_NAME_MAX` (40) characters; a
world holds at most `FLAGS_MAX` (512). `WorldMeta.flags` is a sorted list of distinct names,
saved for every world (empty outside story worlds and lab worlds). Flags change **only** in
the sessions through `stepStory` (triggers, sign reads) and through the lab's flag door
(`src/game/lab.ts`, dev tools); `pipeline.test.ts` guards that like `stepProgress`. A flag
a story does not name loads and is kept, never shown (it may come from an older or newer
story version).

### 6.4 Areas (1a, `areas.ts`; protection 1b)

An area is `{ id, boxes, protect? }`: `id` like a flag name, `boxes` one or more inclusive
cell boxes `{ from, to }` (in world cells, or from template markers in 1b), `protect` a
condition (1b). `areaAt(x, y, z)` lists the areas containing a cell (a per-story index of
column boxes, no allocation per call); `inArea` reads the feet cell. A story holds at most
64 areas; boxes lie within the world's height.

### 6.5 Triggers (1a, `triggers.ts`)

A trigger is `{ id, when: Condition, set?: string[], clear?: string[], once?: true }`.
`stepStory(state, ctx)` is pure: it evaluates the story's triggers in table order and fires
those whose condition is true now and was false at the previous evaluation; firing applies
`clear`, then `set`. A changed flag set evaluates again (flags may chain), at most
`STORY_TRIGGER_PASSES` (8) passes; more is a story error caught by `checkStory` (no trigger
may set a flag that makes its own condition false, no cycle of set and clear) and, at run
time, stops with the flags of the last pass. `once: true` adds the implicit flag
`once.<trigger id>`: set when it fires, and its condition requires it unset (saved like any
flag, so "once" survives a reload).

The previous values are kept in memory only. **After a world load every trigger's previous
value is false**, so a condition that holds at load fires once; set and clear are
idempotent, so this only re-establishes the state the flags describe.

**When it runs:** `LocalSession` calls it after every accepted action and in the new story
step `noteStory({ feet, time })`, which `Game` calls once per simulation step next to
`notePose(y)` (unchanged, so the net sessions need no change; a room's story step comes with
Lab 2). Flag changes are reported through
the listener (`onFlags(flags, changes)`), and a changed flag set is an event for the book
(6.7). Cost: `story.step` perf test with 64 triggers and 32 areas ≤ 0.05 ms per step.

### 6.6 Stories (1a, `story.ts`)

A `Story` is plain data:

- `id` (kebab-case, ≤ 24, stable, never reused), `name` (≤ 32), `version` (integer ≥ 1),
  `resetBelow?` (worlds made with a lower version must restart), `seed`, `base`
  (`{ version: 2 | 3 | 4, options }`), `naturalCamps` (boolean), `time` (start time of day).
- `start`: the start cell and yaw (a cell in 1a, also a template marker from 1b); the world's
  spawn and the respawn point.
- `areas`, `triggers` (1a); `placements`, `camps`, `marks` (1b); `signs` (1c).
- `book`: `{ chapters, tasks }` in `ProgressTables` shape with ids ≥ 1000 (append-only within
  a story, pinned by its test); `recipes`: `'all'` (every recipe and feature open from the
  start) or `'adventureLevels'` (the adventure's level unlocks; a recipe or feature the
  adventure unlocks by a task opens at the level the adventure's static check guarantees
  after that task's chapter, a pure derivation pinned by a test).

`STORIES` holds only neutral test stories in Kit 1 (`src/story/testStories.ts`, names
"Test story: …"). Story worlds are Adventure worlds; Creative has no story worlds.

**`checkStory(story)`** (unit-tested on every entry, extended by each part): ids and limits;
every flag a condition reads is set by some trigger or sign, every flag set is read somewhere
or named in the book (else a warning list the test pins as empty); every area, task, item,
chapter and marker named exists; the trigger rules of 6.5; the book passes `checkTables` with
the story's unlocks, every `flag` task's flag can be set; 1b: placements inside the world,
markers resolvable, overlapping placements refused, the margin rule (6.10); 1c: every sign
cell holds a sign block after stamping, text limits.

### 6.7 The story's book and the `flag` task (1a)

A story world's progress uses the story's book (`tablesOf(meta)`: the story's tables for a
story world, `PROGRESS_TABLES` otherwise). New task type `flag` with `flag: string` (count
1): done in the first progress step in which its chapter is open and its flag is set (a flag
event or the open chapter changing). `eventsOf` gains `{ kind: 'flag' }` from `onFlags`.
`upgradeBook` never runs for story worlds. Tasks tab, tracker and notices work unchanged
("Test task: enter area A"). `checkTables` treats a `flag` task as possible when the story's
check says its flag can be set.

### 6.8 Generator 5 and the story world (1a frame, 1b stamping)

`WorldGen` gains `{ version: 5, story: string, base: WorldGen }`. `generateChunk` for 5:
the base generator's chunk, then the overlay (`overlay.ts`; in 1a it changes nothing, in 1b
it stamps templates). Spawn: the story's start. The camp planner is natural only if the story
says so. Light and meshing are the normal code's (the overlay runs before lighting). The
base generators' checksums are untouched; generator 5 adds `TERRAIN_CHECKSUMS_KIT` for the
frozen test stories (`src/testing/terrainChecksum.ts`), changed only with those stories.

**The radar on generator 5** (1b): `oreHost` is false in cells a template writes, and places
(caves, shafts, chests) whose cell lies in a placement's box are left out; the agreement test
runs on the template test story.

### 6.9 Save format 8 (1a, `src/save/`)

`WorldMeta` gains `story: { id, version, base } | null` and `flags: string[]`. A format 8
record without valid `flags` (names, limits, sorted, distinct) is damaged; a story record
with a version above the build's story, or an unknown story id, is `newer` ("Saved by a newer
version"); formats 1–7 load with `story: null, flags: []` and are written back as 8. An older
build lists a format 8 world as "Saved by a newer version" and never writes it. A meta with
`generatorVersion` 5 must have a `story` and vice versa. `book` keeps its meaning for the
adventure book and is 1 for story worlds.

**World list:** a story world's line says "Story · <story name>"; a world below its story's
`resetBelow` shows "Story updated – restart needed" and "Restart" instead of "Open" (a
confirmation, then the world is replaced by a fresh one of the same story and name). A world
of an older version without forced restart opens with the notice "This story was updated".

**No rooms:** the pause menu of a story world has no room panel (as a lab world's), so it
cannot be opened to others in Kit 1.

### 6.10 Zones (1b, protection of areas)

An area with `protect` is protected while the condition holds. In a protected cell `break`
and `place` (and `startBreak`) answer the new refusal `protected` ("This place is
protected"); a break outside whose support rule would remove a protected cell's block is
refused too. Chest actions, `hit`, `eat`, `hurt` are unaffected. `ActionContext` gains
`protectedAt(x, y, z)` (the session builds it from the story and the current flags). Both
modes. A story world's protected boxes usually reach the world top (the ceiling).

**The margin rule:** a template marks a wall region as `closed`. `checkStory` refuses a story
where a closed region's protected boxes do not reach at least `STORY_MARGIN` (4) cells beyond
the closed region horizontally and up to the world top. `margin.test.ts` proves the number
with the real player physics: from every standing cell just outside the margin, at every
pillar height up to the wall's height + 2, with a running jump in each of 8 directions, the
player never lands on or inside a closed wall.

**HUD:** entering a protected area (any, while protected) shows the notice line "Protected
area" once per entry.

**Wardstones** (unbreakable like bedrock, `breakTimeMs` null; items with the block's id;
Creative palette, dev tools "Give"; no recipe): Wardstone, Wardstone bricks, Glowing
wardstone (emits `WARDSTONE_LIGHT` 10, so a boundary shows at night). Next free block ids in
this order; textures generated by code in a family look (a pale stone with a carved band, an
original design).

### 6.11 Templates (1b, `src/story/templates/`)

A template is TypeScript data:

```ts
{
  id: 'test-yard',
  palette: { '#': Block.WARDSTONE_BRICKS, 'o': Block.GLOWING_WARDSTONE, '.': 'air', ' ': 'keep' },
  layers: [            // bottom-up; each layer rows north → south (z), chars west → east (x)
    ['#####', '#...#', '#####'],
    ['#o#o#', '#...#', '#o#o#'],
  ],
  foundation: Block.STONE,  // fill under the bottom layer down to the base terrain
  clearAbove: true,         // remove base blocks above the template's box in its footprint
  markers: { gate: { at: [2, 1, 0] }, inner: { from: [1, 1, 1], to: [3, 1, 1] }, walls: { from: [0, 0, 0], to: [4, 1, 2], closed: true } },
}
```

`'keep'` leaves the base block, `'air'` clears. Limits: at most 64 × 48 × 64 cells, 32
palette entries, 32 markers. A **placement** is `{ id, template, at, rotation: 0 | 90 | 180 |
270, mirror?, onSurface? }`; `onSurface` adds the base terrain's `heightAt` at the footprint's
centre column (+ `at`'s y as an offset). Markers are named in story data as
`'<placement id>.<marker>'` and resolve to world cells or boxes after rotation (areas, start,
camps, marks, signs).

`stamp.ts` writes a placed template's cells into a chunk without allocations per cell (a
per-story index of placement boxes per chunk). `capture(reader, from, to)` builds a template
from blocks; `compare(reader, template, placement)` returns the mismatching cells (count and
the first 8). **The round trip** (unit test): every test template in all 8 orientations is
stamped, captured and compared with 0 mismatches. Generation cost: a generator 5 chunk with
templates ≤ 1.2 × the base chunk (`storyGen.perf.test.ts`).

### 6.12 Story camps (1b, `camps.ts`)

`camps: [{ id, species, count, at (a marker or cell), while?: Condition }]`. The shell places
a story camp like a lab test camp (deterministic creature ids from the story camp's index)
while its condition holds and removes it with its creatures when it stops holding; checked
when flags change and on load. With `naturalCamps: false` the planner has only story camps.
The sim's rules (aggro, respawn) are unchanged.

### 6.13 Map layers for zones and story marks (1b)

Two catalogue rows, revealed by `{ storyWorld: true }`: `zones` ("Protected areas": the
footprints of currently protected boxes as outlined translucent regions on the map, not on
the circle) and `marks` ("Story marks": `marks: [{ id, at (marker or cell), symbol,
reveal: Condition }]` of the story, a flag symbol per mark whose `reveal` holds, map and
circle, rim arrows beyond the zoom). Priority and limits like the camp layers; a reference
screenshot.

### 6.14 Signs (1c, `signs.ts`)

Blocks (unbreakable, cube, items, Creative palette, dev tools; next free ids): **Inscribed
stone** and **Sign board** (a wooden board look), textures by code. A story's `signs: [{ id,
at (marker or cell), title?, texts: [{ if?: Condition, lines: string[] }], sets?: string[]
}]`: at most `SIGN_LINES_MAX` (8) lines of at most 48 characters, `SIGN_TEXT_MAX` (280)
characters per variant; the first variant whose condition holds is shown, the last should
have none (`checkStory` warns otherwise).

**Reading:** the use input on a sign block (as on a chest) submits `read { x, y, z }`
(refusals `reach`, `invalid` for a cell without a sign block; Adventure and Creative). An
accepted read sets the sign's `sets` flags through `stepStory` (as a trigger would) and the
shell opens the **sign panel** over the running game: title (or the block's name), the
lines, "Close" (Esc, B, browser Back, tapping outside, the controller's default focus). Like
the chest screen it frees the mouse and covers the touch controls; closing asks for the lock
again. A sign without a story entry reads "Nothing is written here." Text is English and
neutral test data in Kit 1.

### 6.15 The dev tools "Story" section (1a, zone outlines 1b)

In lab worlds of story scenarios (F4): one row per flag the story names (set or clear by
button, through the flag door), one line per trigger (its condition now, the step it last
fired), and in 1b a switch "Zone outlines" that draws every area's boxes as lines in the world
(protected red, others white; `src/render/`). In memory only, reset with every load.

### 6.16 Lab scenarios

A scenario gains `story?: string`: its world is a generator 5 world of that story (seed and
base from the story; `seed`, `gen`, `options` then must be absent, checked by
`registry.test.ts`), and its anchors may be story markers (`{ marker: 'yard.gate' }`).

- 1a: `flags` ("Walk into the marked area and watch the task"), story `kit-flags`.
- 1b: `zones` (a walled, protected yard with wardstones), `templates` (the test templates in
  every orientation side by side), `story-camps` (a camp that leaves when a flag is set).
- 1c: `signs` (signs whose text changes after reading another), `kit-all` (the combined test
  story: area, trigger, protected yard with a closed gate area, a story camp, a sign that sets
  a flag, a map mark and a book of four `flag` tasks).

`e2e/lab.spec.ts` opens every new scenario; at about 20 scenarios split it across shards (the
rule in `src/scenarios/CLAUDE.md`).

### 6.17 The bot (each part)

`runStoryBot(storyId)` (`src/bot/story.ts`) plays a story world's book with a `LocalSession`
and the real story engine; every action must be accepted. For each open task in table order:
existing skills for the adventure task types, and for `flag` the **solver**: find the
triggers (and from 1c signs) that set the flag, take the first whose condition it can
fulfil, and fulfil it as sub-goals:

- `flag` → solve that flag (recursion, depth ≤ 8, no flag twice on the stack);
  `taskDone` → play that task; `all` → each in order; `any` → the first solvable;
  `not { flag }` → holds only if the flag is unset now (otherwise unsolvable);
- `hasItem` → `obtain`; `time` → wait (bot time advances the time of day);
- `inArea` → walk to the nearest standing cell in the area (1a: may dig; 1b: `walkTo` first,
  digging only outside protected cells); 1c: a sign → walk within reach, `read`.

Anything else is unsolvable: the run fails naming the rule. From 1b the bot checks
`protectedAt` before every break or place and routes around protected areas; a `protected`
refusal fails the run. `story.slow.test.ts` asserts per part: the part's test stories complete,
`World.verifyLight()` is 0, no refusal, and the expected flags are set at the end; 1c adds
`kit-all`.

## 7. Acceptance criteria

### Kit 1a

- **AC1.1** `MapRule` is an alias of `Condition`; every Map 1 unit test and spec passes
  unchanged; `conditions.test.ts` has a true and a false case for every member including
  `flag`, `time` (with wrap) and `inArea`.
- **AC1.2** `checkStory` passes on every entry of `STORIES` and refuses, each in its own case:
  an unknown flag read, a flag never set, an unknown area, task or item, a self-cancelling
  trigger, a set/clear cycle, a book that fails `checkTables`, a task id below 1000.
- **AC1.3** `stepStory`: fires on false → true only; chains up to 8 passes; `once` survives a
  save and load; after a load a holding condition fires once; never mutates its inputs.
- **AC1.4** `story.step` perf test: 64 triggers, 32 areas ≤ 0.05 ms per step (`test:perf`).
- **AC1.5** Save format 8: round trip of story and flags; formats 1–7 load with `story: null,
flags: []`; invalid flags make the record damaged; an unknown story id or a higher story
  version is `newer`; generator 5 without a story (and the reverse) is damaged.
- **AC1.6** Generator 5 with the empty overlay produces exactly the base generator's blocks
  for `kit-flags` (chunks within 2 of the start); the start cell is the spawn; with
  `naturalCamps: false` no natural camp exists within 256.
- **AC1.7** A `flag` task is done in the step its flag is set, and at the step its chapter
  opens when the flag was set before; Tasks tab and tracker show it (spec).
- **AC1.8** `pipeline.test.ts` fails if flags are changed outside `stepStory`'s callers and the
  flag door.
- **AC1.9** With Developer tools on, the world menu offers "New story world" listing the test
  stories; a story world is created, a flag set by walking into an area survives a reload
  (`save=1` store), the list line says "Story · Test story: flags" (spec).
- **AC1.10** Story versions: the test story `kit-versions` has version 3 and `resetBelow: 2`.
  A spec stores (test store) one world of it saved with version 2 and one with version 1: the
  first opens with "This story was updated", the second shows "Story updated – restart
  needed" and "Restart", which replaces it with a fresh version 3 world of the same name.
- **AC1.11** A story world's pause menu has no room panel (spec).
- **AC1.12** Dev tools "Story": flags set and cleared by button change `getState().flags`;
  the trigger lines show their state (spec).
- **AC1.13** Lab scenario `flags` opens (lab spec) and its behaviour spec walks into the area:
  flag set, task done notice.
- **AC1.14** `runStoryBot('kit-flags')` completes (slow test): `flag`, `taskDone`, `hasItem`,
  `time`, `inArea` and `any` sub-goals each solved at least once; an unsolvable rule fails the
  run with its name (unit test).

### Kit 1b

- **AC2.1** Protection: `break`, `startBreak`, `place` in a protected cell answer `protected`;
  a support break that would remove a protected block too; chest moves inside work; the
  protection follows its condition (flag set → unprotected) (unit tests on `applyAction`).
- **AC2.2** `margin.test.ts` (6.10) passes with `STORY_MARGIN`; `checkStory` refuses a closed
  region without the margin and accepts it with.
- **AC2.3** The HUD shows "Protected area" once per entry and "This place is protected" on a
  refused edit (spec, `zones` scenario).
- **AC2.4** Wardstones: unbreakable in both modes, the glowing one lights to 10, ids pinned;
  reference screenshot of the three blocks by day and the glowing one at night, looked at.
- **AC2.5** Templates: parse and validate (refusing unknown palette chars, ragged rows,
  limits); the round trip in 8 orientations has 0 mismatches for every test template;
  markers resolve to the same cells as the stamped blocks.
- **AC2.6** Generator 5 stamping: chunk borders agree in any generation order; `foundation`
  and `clearAbove` work on a hillside placement; light invariant 0; `TERRAIN_CHECKSUMS_KIT`
  pinned; cost ≤ 1.2 × the base (`storyGen.perf.test.ts`).
- **AC2.7** Radar on generator 5: the agreement test passes on the template test story; no
  place inside a placement's box is listed.
- **AC2.8** Story camps: present while their condition holds, gone with their creatures when
  it stops, back after a reload only if it holds (unit test on `camps.ts`, spec on
  `story-camps`).
- **AC2.9** Map: "Protected areas" and "Story marks" rows appear only in story worlds; a mark
  appears when its `reveal` flag is set; reference screenshot `map-story-layers`, looked at.
- **AC2.10** Dev tools "Zone outlines" draws the areas (reference screenshot, looked at).
- **AC2.11** Scenarios `zones`, `templates`, `story-camps` open; their behaviour specs pass.
- **AC2.12** `runStoryBot` on the 1b test story (a protected yard entered through its gate)
  completes with no refusal and never breaks or places a protected cell.

### Kit 1c

- **AC3.1** Sign blocks: unbreakable, ids pinned, textures by code; `read` refusals `reach`
  and `invalid`; an accepted read sets the sign's flags (unit tests).
- **AC3.2** Text choice: the first variant whose condition holds; a sign without an entry
  reads "Nothing is written here."; limits checked by `checkStory`.
- **AC3.3** The sign panel opens by mouse, touch and controller, closes by Esc, B, Back,
  "Close" and a tap outside, fits 640 × 360 without scrolling (specs, reference screenshot,
  looked at).
- **AC3.4** Reading sign A changes the text of sign B (spec, `signs` scenario).
- **AC3.5** Scenarios `signs` and `kit-all` open; `kit-all`'s behaviour spec plays it through
  the test API (enter area, read the sign, the camp leaves, the gate area unprotects, all four
  tasks done).
- **AC3.6** Integration: `runStoryBot('kit-all')` completes in Node using every tool (an area,
  a trigger chain, a protected area, a story camp's condition, a sign read, a map mark's
  flag), no refusal, light invariant 0, the expected final flag set.
- **AC3.7** `docs/story-kit.md` lets a later session write a story: every field of `Story`
  and of a template, the checks, how to add the lab scenario and the bot proof; its example
  is `kit-all`.

## 8. Test strategy

- **Unit tests (Node)** for every pure module: conditions, flags, areas, triggers, story
  check, overlay, templates (parse, orient, stamp, capture, compare), camps, marks, signs, the
  save format, the bot solver's sub-goals on small hand-made stories. The registry test
  covers every new scenario.
- **Slow tests:** `story.slow.test.ts` (the bot on each part's test stories); generator 5
  stamping identity and checksums; the radar agreement on generator 5 (1b); `margin.test.ts`
  may be slow.
- **Perf tests:** `story.step` (1a), `storyGen` (1b), registered in `test:perf` with limits.
- **Browser specs** (with `MC_CONTAINER_GPU_STALL=1`): `e2e/story.spec.ts` (1a),
  `e2e/zones.spec.ts` (1b), `e2e/signs.spec.ts` and `e2e/kitAll.spec.ts` (1c), plus the lab
  spec's new scenarios. They start from `?test=1&lab=<id>` or `story=<id>`; they wait on game
  state, never on sleeps. New specs go to the shard with the shortest time (CI budget,
  `docs/architecture.md`).
- **References:** wardstones, map story layers, zone outlines, the sign panel; each looked at.
- **Pipeline guards:** flags (1a), `protectedAt` built only by the sessions (1b), `read`
  through the session (1c).
- **Test data** stays neutral ("Test story: flags", "Test sign A"); every test story is frozen
  once its checksum is pinned (a change is a new story id or version).

## 9. Device tests

None. All feel values are constants (section 13); performance is secured by the perf tests
and the existing bench. No device test is added (testing principle).

## 10. Implementation steps

Each step ends with `npm run check`, `npm run build`, the affected specs, a commit and a push
(hard rule 4).

### Kit 1a

1. `src/story/` with `conditions.ts`; `MapRule` becomes an alias; Map 1 tests green (AC1.1).
2. `flags.ts`, `areas.ts`, `triggers.ts` with unit tests and the perf test (AC1.3, AC1.4).
3. `story.ts`, `testStories.ts` (`kit-flags`, `kit-versions`), `checkStory` (AC1.2).
4. Save format 8 with migration and tests (AC1.5).
5. Generator 5 frame (`WorldGen`, dispatch, spawn, camps) (AC1.6).
6. The story's book, the `flag` task, `tablesOf` (AC1.7 unit part).
7. Sessions: `noteStory({ feet, time })`, `stepStory`, `onFlags`, the pipeline guard (AC1.8).
8. Shell: story worlds in `Game`, the world list line, versions and restart, "New story
   world", no room panel, `story=` URL, test API (`getState().flags`, `story`) (AC1.9–AC1.11).
9. Dev tools "Story" (flags, triggers), the flag door; lab `story` field and scenario `flags`
   (AC1.12, AC1.13).
10. The bot's solver and `story.slow.test.ts` (AC1.14).
11. Docs: `src/story/CLAUDE.md`, `docs/story-kit.md` (first version), `docs/testing.md`
    (URL, test API), root status row; report.

### Kit 1b

1. Wardstone blocks, tiles, items (AC2.4 unit part).
2. Protection: `protect`, `protectedAt`, the `protected` refusal, the HUD line (AC2.1, AC2.3).
3. Templates: format, parse, orient, capture, compare (AC2.5).
4. Stamping in generator 5, checksums, perf (AC2.6); the radar on generator 5 (AC2.7).
5. The margin rule and `margin.test.ts` (AC2.2).
6. Story camps (AC2.8).
7. Map layers `zones`, `marks` (AC2.9).
8. Dev tools zone outlines (AC2.10); scenarios `zones`, `templates`, `story-camps` (AC2.11).
9. The bot in protected areas (AC2.12).
10. Docs, references, report.

### Kit 1c

1. Sign blocks, tiles, items; `signs.ts`; `read` in actions and sessions (AC3.1, AC3.2).
2. The sign panel and its inputs (AC3.3, AC3.4); scenario `signs`.
3. The bot's read skill; the combined story `kit-all` and its scenario (AC3.5).
4. The integration test (AC3.6).
5. `docs/story-kit.md` complete (AC3.7); docs, references, report.

## 11. For the owner and for the Pi side

- Nothing to test by hand; story worlds appear only with Developer tools on.
- **For the Pi side:** Kit 1a raises the save format to 8; the Pi's main build and previews
  need nothing else (no protocol, build variable or package change). An older build lists a
  format 8 world as "Saved by a newer version".

## 12. Documentation

- `src/story/CLAUDE.md` (new, each part extends it, ≤ 8 000 bytes; templates in
  `src/story/templates/CLAUDE.md` if needed) and `docs/story-kit.md` (the authoring guide).
- Root `CLAUDE.md`: `src/story/` in the pure lists, the generator line (5), the saving line
  (8), one line in "Where the rules are", one status row per part. The planning session moved
  rows 7A–8B3b to `docs/architecture.md` to make room.
- Short pointers in `src/radar/layers/CLAUDE.md` (rules moved), `src/save/CLAUDE.md`
  (format 8), `src/world/generation/CLAUDE.md` (generator 5), `src/scenarios/CLAUDE.md`
  (`story` field), `src/actions/CLAUDE.md` (`protected`, `read`), `src/bot/CLAUDE.md` (the
  solver); move text out where a nested file would pass 8 000 bytes.

## 13. Feel values chosen as constants (`src/game/config.ts`)

`FLAGS_MAX` 512, `FLAG_NAME_MAX` 40, `STORY_TRIGGER_PASSES` 8, `STORY_MARGIN` 4,
`WARDSTONE_LIGHT` 10, `SIGN_LINES_MAX` 8, `SIGN_LINE_CHARS` 48, `SIGN_TEXT_MAX` 280; each
part names them in its report.

## 14. Risks and fallbacks

- **Moving `MapRule` breaks Map 1 tests.** The alias keeps every export; if a test still
  changes, step 1 is reverted and `Condition` re-exports `MapRule` instead (the other way
  round), recorded in the report.
- **Generator 5 and the radar disagree** (templates over ores or places). Covered by AC2.7;
  fallback: the radar ignores generator 5 ore cells inside placement boxes entirely.
- **The margin of 4 is not enough** with the real physics. `margin.test.ts` decides; the
  constant rises until it passes, recorded in the report.
- **Edge-fired triggers at load surprise a story.** Documented in `docs/story-kit.md`;
  `once` covers one-shot effects.
- **The bot cannot solve a condition kind.** The run fails naming it; the part either extends
  the solver or restricts `checkStory` so that stories with unsolvable `flag` tasks are
  refused.
- **Part size.** If a part runs long, it still opens its pull request when its budget is
  spent, with the unfinished criteria marked "not met" in the report; the next planning
  session decides with the owner where they go. Order the steps so that the extras (1b: map
  layers, outlines) come last.
