# Polish 5 – find the animals in story worlds, list Story 2 (plan)

Planned with the owner on 2026-12-19. One part, one branch, one pull request, report
`docs/polish-5-report.md` (with "For the Pi side"). A small fix to unblock Story 2. It must not
anticipate the later part "Guide 1 and the Story 2 rework", which reworks quest guidance and
Story 2 itself.

## 1. Goal

The owner is playing a stored Story 2 world and is stuck at a hunt task, because the map never
shows animal camps in story worlds. After Polish 5:

- In every world, the camp layer of an animal species on the radar and the map is revealed once
  the book has reached a hunt task of that species. The circle narrows to the tracked hunt's
  species, as in the Adventure.
- The world menu's public "Story" view lists Story 2 with an honest blurb. Story 1 leaves the
  public view but can still be started under Developer tools.

## 2. Hard constraints

- **The owner's stored Story 2 world keeps working unchanged:** no change to seed, templates,
  placements, markers, story `version`, terrain or layout checksums, generator versions,
  `SAVE_FORMAT_VERSION` (8) or world options. Story data do not change, except `listed` and
  `blurb`, which are menu fields only. The reveal is derived at runtime from the book. Nothing
  new is saved.
- **Adventure and Creative worlds behave exactly as before** (section 4.1, the proof).
- **Data-driven:** one general rule in the layer catalogue, no Story-2-only special case.
  `checkLayers` and `checkStory` keep passing.
- **Spoiler rule** (`docs/story-2-plan.md`, section 12): this plan, the report above "Spoilers
  below", commits, the PR text, test names and the blurb name no places, people or events of the
  story. This part does not need to read `docs/story-2-content.md`.
- Gate deterministic; root `CLAUDE.md` ≤ 25 000 bytes, nested files ≤ 8 000.
- Hard rule 1: no third-party names or assets.

## 3. Findings of the planning session

- **Cause:** each animal camp layer (`animalLayers` in `src/radar/layers/catalogue.ts`) has the
  reveal rule `{ all: [RADAR, { chapterReached: 6 }] }`. Chapter 6 belongs to the Adventure
  book. A story book has no chapter 6, so `chapterReached` (`src/story/conditions.ts`) stays
  false until the whole story book is done.
- **Radar in Story 2:** its unlock table opens the radar feature at level 1, so the radar is
  there whenever a hunt task is open. Nothing to add.
- **Where the animals come from:** Story 2 has `naturalCamps: true`. Its animals live in the
  planner's natural camps, which `scanRadar` already lists for the camp layers
  (`CampPlanner.animalCampsIn`). Story 2's own camps are hostile ones only. The nearest camp of
  each animal species lies within the map's range of the story's start, so a revealed layer
  shows a symbol or a rim arrow.
- **Focus and notice come free:** `focusOf` narrows the circle to the tracked hunt's species in
  any world once the layer is no longer hidden. `progressMapLine` shows "New on the map: …"
  when a progress step reveals the layer.
- **Adventure:** its only hunt tasks of non-hostile species are tasks 22 and 23, both in chapter 6. Hostile species have no animal layer. Among the other stories, only `story-2` has hunt
  tasks of non-hostile species. `story-1` and the `kit-*` test stories hunt only hostile species
  or Cragkeepers, so their maps and references do not change.
- **Rooms:** story worlds can be played in rooms (Story rooms a/b). The host's map evaluates the
  same rule from the host's book. Guests have no map in story worlds; this part adds none.
- **Menu:** `story-2` has `listed: false` and the blurb "… about two hours of exploring." Its
  measured length is shorter (`docs/story-2c-report.md`). `e2e/storyMenu.spec.ts` and
  `e2e/story1.spec.ts` start `story-1` from the public Story view today. The reference
  `story-menu.png` shows that view (the session confirms whether `pad-world-menu.png` shows it too).
- **Nightly** (#70, run 2026-12-17): all tiers green, no failing tests, quarantine empty. 9
  quarantine candidates are listed. The implementation session handles them first, as
  `docs/test-tiers.md`, "Session rule" says.

## 4. Steps

### 4.1 Step 1: the rule `huntReached` (map)

- **New condition kind** `{ huntReached: <species id> }` in `Condition`
  (`src/story/conditions.ts`). It holds when the book has a task of type `hunt` whose target is
  that species and whose chapter is reached, using the same meaning as `chapterReached`: the open
  chapter is that chapter or a later one in book order, or the book is complete. So the rule
  holds while the task is open, and also after it is done (the owner's choice).
  - With `complete` (Creative, `layerStates`): it holds if the tables have such a task (as
    `chapterReached` checks that the chapter exists). With no book (`progress` null and not
    complete): false.
  - It reads only `progress` and `tables`; no new context field, no allocation per call beyond
    what `chapterReached` already does.
- **The animal layers' reveal rule** becomes
  `{ all: [RADAR, { any: [{ chapterReached: 6 }, { huntReached: <species> }] }] }`.
  - Adventure book: `huntReached` of either species implies chapter 6 is reached, so the result
    is unchanged. A unit test proves it for every chapter state of the Adventure book.
  - Creative: `chapterReached: 6` already holds with `complete`, so the result is unchanged.
  - Story worlds: a species' layer appears from the chapter of its first hunt task on. After a
    story book is complete, the layers show, as they do today.
- **Checks:** `checkLayers` refuses `huntReached` with an id that is not a species in `SPECIES`.
  `checkStory` does the same for story conditions, so the kind is allowed in triggers like the
  other book leaves. It is not refused in camps, marks or `protect`, because it is not a player
  leaf. `eachRule` / `eachCondition` need no change (it is a leaf).
- **Unchanged:** `focusOf`, `taskTarget`, `TargetCache` and the scan. No task target flag for
  hunts (left for Guide 1).
- **Lab:** the existing scenario `story2-e` starts with an animal hunt open. It serves as the
  scenario that starts at the change (DoD 4); no new scenario. The report records this choice.

### 4.2 Step 2: the listing (menu)

- `story-2`: `listed: true`, blurb **"A longer tale full of exploring, building and a few
  fights."** (59 characters ≤ `STORY_BLURB_MAX` 80; no time promise, no player count, because
  story worlds can be played in rooms).
- `story-1`: `listed: false`; it keeps its blurb, its data and its tests. It can still be
  started under Developer tools ("New story world").
- `story1.test.ts`'s pin "only story-1 is listed" becomes "only story-2 is listed".
  `e2e/storyMenu.spec.ts` checks the one card of `story-2` (name, blurb), and its Start creates
  and plays a `story-2` world. `e2e/story1.spec.ts` starts `story-1` through Developer tools
  instead of the Story view; the rest of its playthrough does not change.
- Regenerate only the references that show the Story view (`story-menu.png`, and others if they
  show it) and look at them.

### 4.3 Step 3: docs and report

`src/radar/layers/CLAUDE.md` (the animal layers' rule), `src/story/CLAUDE.md` (the new leaf in
the condition language; `story-2` listed, `story-1` unlisted), `docs/story-kit.md` (the leaf in
the list of conditions, if that list exists there), the status row in `CLAUDE.md`, and
`docs/polish-5-report.md` with "For the Pi side".

## 5. Acceptance criteria

- **AC1.1** `conditions.test.ts`: `huntReached` holds with the hunt task's chapter open, holds
  after the task is done and its chapter passed, holds with the book complete, and does not hold
  before that chapter or for a species without a hunt task. With `complete` it holds if the
  tables have such a task; with no book it does not hold.
- **AC1.2** Adventure unchanged: for each open chapter of the Adventure book (and the complete
  book), each animal layer's state from `layerStates` equals the state under the old rule
  `{ all: [RADAR, { chapterReached: 6 }] }` (`states.test.ts`). Creative reveals every animal
  layer as before.
- **AC1.3** Story world: with `story-2`'s tables, the Bramblebuck layer is hidden in every
  chapter before its hunt task's chapter and revealed from that chapter on, also after the task
  is done. The same holds for the Tufthop layer and its hunt's chapter. With that hunt tracked,
  `focusOf` gives that species' layer (`states.test.ts`).
- **AC1.4** `checkLayers(MAP_LAYERS)` passes and refuses a `huntReached` naming an unknown
  species. `checkStory` passes for every entry of `STORIES` with no new warning, and refuses an
  unknown species in a trigger (`catalogue.test.ts`, `check.test.ts`).
- **AC1.5** Browser (`e2e/storyMap.spec.ts`, or a new spec): in `?lab=story2-e` the map lists the
  Bramblebuck camp layer as revealed, and draws a symbol or a rim arrow for it. The circle's
  focus is that layer while the hunt is tracked.
- **AC1.6** A Story 2 world saved before this build (format 8, its open chapter past the first
  animal hunt) opens with the layer revealed and no "This story was updated" notice. Its meta
  round-trips unchanged (unit test on load). The terrain and layout checksums and the story
  `version` pins are untouched.
- **AC1.7** "New on the map: Bramblebuck camp" (the layer's label) appears once when the
  chapter with that hunt opens during play, and not on a load (`states.test.ts` via
  `progressMapLine`).
- **AC2.1** `listedStories()` is `['story-2']`. `story-2`'s blurb is the text of 4.2 and within
  `STORY_BLURB_MAX` (`story1.test.ts`, Story 2's data test).
- **AC2.2** `e2e/storyMenu.spec.ts`: the Story view shows exactly one card, `story-2`, with its
  name and blurb. Start creates and plays a `story-2` world (`getState().story.id`).
- **AC2.3** `story-1` can be started under Developer tools, and `e2e/story1.spec.ts`,
  `e2e/story1Places.spec.ts` and `src/story/story1/` tests pass.
- **AC3.1** References: only those showing the Story view change; each is regenerated and looked
  at by the session. `map-story-layers.png` and the other map references compare unchanged.
- **AC3.2** `npm run check`, `npm run build`, the docs budget and the specs of section 6 pass;
  new or changed specs pass `--repeat-each 3`.

## 6. Test strategy (`docs/test-tiers.md`)

- Node (gate): `conditions.test.ts`, `states.test.ts`, `catalogue.test.ts`, `check.test.ts`,
  `story1.test.ts`, Story 2's data tests, the load test of AC1.6. The story bot tests run
  unchanged; they do not depend on map layers. If a run's notice list pins "New on the map"
  lines, update that pin and give the reason in the report.
- Browser (gate, wait on game state, `MC_CONTAINER_GPU_STALL=1`, alone): `storyMap`,
  `storyMenu`, `story1`, `story1Places`, `mapLayers1b`, `mapLayers`, `radarMap`, `labOpen`,
  `worldMenu`, the pad / touch menu specs that open the Story view, `mpStory` (the host's map in a
  story room is unaffected beyond the rule).
- References: only the Story view's; regenerate them as `docs/testing.md` describes, then look
  at them.

## 7. Out of scope (do not build)

More Bramblebucks or any camp change; the length, pacing or content of Story 2; quest hints or
announcements; a task target flag for hunt tasks; the trash confirmation; simplifying texts; new
story kit tools beyond the one condition leaf; a map for guests in story worlds; multiplayer
changes for story worlds; AC3.2, AC3.5–AC3.7 and AC3.9 of `docs/story-2-plan.md` (playthrough,
room spec, Story 2 references, length tuning).

## 8. Risks and fallbacks

- **Camps may be far from a later hunt's place:** a revealed layer only helps if a camp lies
  within the zoom or `RADAR_PLACE_FAR_RADIUS` (192). Measured near the start, this holds. If the
  session finds that the hunt's place lies farther, it records this; the fix (a target flag,
  camps) belongs to Guide 1.
- **A pinned notice list in a bot or browser test** gains a "New on the map" line: update the
  pin with the reason.
- **A guest cannot see the camps** in a story room (no guest map): known, out of scope; the
  report names it.

## 9. Changes to the original scope

| Change                                                                                                                     | Reason                                                                                                                                                                         |
| -------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **A general rule in every world:** radar AND (chapter 6 reached OR `huntReached` of the species), not a story-only branch  | One rule for all books; the Adventure's animal hunts are all in chapter 6, so Adventure and Creative stay provably unchanged (owner).                                          |
| **The layer stays after the hunt is done** (`huntReached`: the hunt's chapter is reached), not only while the task is open | The animals stay findable for food later; still derived from the book, nothing saved (owner).                                                                                  |
| **No task target flag for hunts**                                                                                          | Not "almost free" (a new target kind, its search, `checkTables`, story data); the revealed layer and the focus already point to the camp; quest guidance is Guide 1's (owner). |
| **Blurb without a player count:** "A longer tale full of exploring, building and a few fights."                            | Story worlds can be played in rooms, so "for one player" would be wrong (owner).                                                                                               |

## 10. Implementation steps and commits

Step 1 (`radar: …` / `story: …`), step 2 (`story: list the second story`, `e2e: …`), step 3
(docs, report, PR). After each step: `npm run check`, `npm run build`, the affected specs; push;
the commit messages name the specs run.

## 11. For the owner and for the Pi side

- **For the owner:** after Polish 5, your stored Story 2 world shows the camps of the animals you
  are asked to hunt, on the circle and the map; `?lab=story2-e` shows it at once. A new Story 2
  world can be started from the public "Story" view.
- **For the Pi side:** no protocol, build variable or save format change; only the usual deploy.
