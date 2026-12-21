# Menu 1 – a readable world list and a tidier start screen (plan)

Planned with the owner on 2026-12-21. Two parts, each one session, one branch and one pull
request: **Menu 1a** (world list rows and list height), **Menu 1b** (start screen hierarchy,
developer block, collapsible join section, footer note). Reports `docs/menu-1a-report.md` and
`docs/menu-1b-report.md`. The implementing session makes no design decision of its own: every
selector, text, CSS rule and number is fixed below. If something is still open, it takes the
simplest option consistent with this plan and records it under "Decisions and deviations".

## 1. Goal

On the Pi build at desktop width the world names in the list are unreadable ("The Light…",
"M", empty) and the list scrolls sideways. The start screen shows eight equal buttons. After
Menu 1:

- Each world row has two lines: the **name alone on line 1**, using the row's full width;
  location, mode and options, and date small on line 2. No horizontal scrollbar at any width.
  The list shows more rows, also on phones in landscape.
- The list view reads top to bottom: list, big play button with a small red "Delete" beside it,
  one row "New world · Story · Settings", the collapsed "Join a world", and, only with
  "Developer tools" on, a quiet block with "Performance test", "New story world", "Test lab".
- "Join a world" is collapsed until clicked, opens by itself when open worlds at home are
  listed, and is absent in builds without multiplayer.
- The note "Worlds are saved in this browser, on this device only." shows only in builds
  without the Pi option.

## 2. Hard constraints (both parts)

- **No behaviour change** beyond the visibility rules of section 1: saving, stores, locks,
  rooms, stories, world data, the "New world" form's fields and the confirm and restart views
  stay as they are. No change to `src/save/`, `src/net/`, `src/story/`, `src/world/`.
- **Texts stay.** Every button and row text tests read today keeps its wording ("Click to
  play", "Tap to play", "Press A to play", "New world", "Story", "Delete", "Settings",
  "Performance test", "New story world", "Test lab", "Join a world", the row summaries,
  dates and problem texts). Class names stay (`.world-row`, `.world-row-name`,
  `.world-row-mode`, `.world-row-date`, `.world-row-problem`, `.world-location`,
  `.world-play-button`, `.world-delete-button`, `.world-new-button`, `.world-settings-button`,
  `.world-bench-button`, `.world-story-button`, `.world-lab-button`, `.world-tales-button`,
  `.join-section`, `#player-name`, `#room-code`, `.join-link-button`, `.join-status`).
- **Input:** mouse, touch (every tapped element at least 48 × 48 px in touch mode) and the
  controller (every button reachable by the D-pad; text fields never focused) work on every
  view. The UI stays DOM and CSS in `src/ui/`; no new dependency.
- Gate deterministic (`docs/test-tiers.md`); no tests with children, no child-specific
  adaptations; no device test (the testing principle: nothing here waits on a device).
- Root `CLAUDE.md` ≤ 25 000 bytes, each nested file ≤ 8 000 (`npm run docs:budget`).
- Hard rule 1: no third-party names or assets.

## 3. Findings of the planning session

- **Cause of the unreadable names:** `.world-row` is one flex line; `.world-location`,
  `.world-row-mode` and `.world-row-date` are `flex: none`, `.world-row-name` is `flex: 1;
min-width: 0`, so the name gets what is left. The row itself has no `min-width: 0`; the list
  (`overflow-y: auto`) then also scrolls sideways. The Pi badge (Storage 1b) made it worse.
- **List height today:** `.world-list` `max-height: min(216px, 38vh)`; in touch mode on
  screens up to 480 px high `108px` (two rows of 48 px).
- **"Performance test" is not a developer button today:** it shows always, twice in the DOM
  (list row and form row, `benchButton()`); `e2e/bench.spec.ts` clicks
  `.world-bench-button:visible` without developer tools. "New story world" and "Test lab" are
  added to the list or form row only while "Developer tools" is on (`placeLabButton`), and
  removed from the DOM otherwise (`e2e/lab.spec.ts` and `e2e/storyMenu.spec.ts` assert a count
  of 0).
- **The form view has its own row** (Create and play, Back, Settings, Performance test, and
  "Story" plus the developer buttons while no world is stored).
- **A row is a `<button>`**: a Delete button inside it would be a button in a button.
- **Join section:** built always by `Game` (`src/game/Game.ts`, after `new WorldMenu`), even
  without a signaling address, where it only says "Multiplayer is not available in this
  build." (`TEXT_UNAVAILABLE`). The join link (`?join=CODE`) is its main button. `Game` keeps
  `this.joinSection` nullable and uses `?.` everywhere.
- **Pad focus names** come from `aria-label`, else the text (`FocusManager.ts`); CSS
  `::after` content is not part of the text.
- `WORLD_NAME_MAX` is 24: with the full row width (436 px at a 520 px panel) a name of 24
  characters fits; an ellipsis is needed only on phones.
- **Prototype:** the CSS of section 4.2 was tried in a static page with `src/ui/ui.css`
  (rows with a Pi badge, "Adventure · Balanced · Normal trees · Caves · Loot", a story row with
  "Story updated – restart needed", a name of 24 × "W"). Results: no horizontal overflow; name
  width 436 px (desktop), 536 px (640 × 360 touch), 244 px (360 × 740 touch); row height
  53 px; list 300 px (1280 × 720), 188 px (640 × 360 touch, the list view ends at y 330),
  218 px (844 × 390 touch).
- **Nightly** (#70, 2026-12-20): gate green, no failing tests; the flake hunt was cancelled
  (no report); four tests flaky once each in 7 days, none in the menu specs.

## 4. Part Menu 1a – world list rows and list height

### 4.1 Step 1: row markup (`src/ui/WorldMenu.ts`, `renderList`)

Each row stays `button.world-row` (`data-world`, `data-status`, `role="option"`) and gets
exactly two children:

1. `span.world-row-name`: the name (unchanged text rule).
2. `span.world-row-info` (new), holding in this order:
   - `span.world-location` ("This device" or "Pi"), only when `piOffered` and
     `entry.location` (unchanged rule);
   - for a story world: `span.world-row-mode` "Story · <name>", then
     `span.world-row-problem` (`STORY_UPDATED_TEXT`) or `span.world-row-date`;
   - for another ok world: `span.world-row-mode` "<Mode> · <describeWorldGen>", then
     `span.world-row-date`;
   - for a damaged or newer world: `span.world-row-problem` only.

Texts do not change. No `title` attribute.

### 4.2 Step 2: CSS (`src/ui/ui.css`, the world menu block)

Replace the rules `.world-row`, `.world-row-name`, `.world-row-mode, .world-row-date`,
`.world-location`, `.world-row-problem` and change `.world-list` as follows (other
properties of `.world-row` — border, radius, background, colour, cursor, `font: inherit`,
`text-align: left` — stay):

```css
.world-list {
  /* unchanged properties, plus: */
  max-height: min(300px, 45vh);
  overflow-x: hidden;
}

.world-row {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  justify-content: center;
  gap: 2px;
  flex: none;
  min-width: 0;
  min-height: 52px;
  padding: 5px 12px;
}

.world-row-name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 16px;
  line-height: 20px;
  font-weight: 700;
}

.world-row-info {
  display: flex;
  align-items: baseline;
  gap: 8px;
  min-width: 0;
  font-size: 13px;
  line-height: 17px;
  color: #a9c4e6;
  white-space: nowrap;
}

.world-row-mode {
  flex: 0 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}

.world-row-date {
  flex: none;
  margin-left: auto;
}

.world-location {
  flex: none;
  font-size: 12px;
  padding: 0 6px;
  border-radius: 4px;
  color: #cfe3ff;
  background: rgba(120, 160, 220, 0.25);
}

.world-row-problem {
  flex: none;
  color: #ffb199;
}
```

In `@media (max-height: 480px)` replace `.touch-mode .world-list { max-height: 108px; }` by:

```css
.touch-mode .world-list {
  max-height: max(108px, calc(100dvh - 172px));
}
```

The touch rule `.touch-mode .world-row { min-width: 48px; min-height: 48px; }` stays (52 px
rows already meet it). Decision: line 2 is one line; only `.world-row-mode` is cut with "…";
badge, date and problem text are always whole (owner, question "Line 2").

### 4.3 Step 3: test helpers and specs

- **New helper file `e2e/menuWorlds.ts`:**
  - `seedListWorlds(page, names: string[])`: reads the first record of the IndexedDB store
    `worlds` (database `markuscraft`; the page must already have created one world through
    the form), and puts one copy per name with `id: 'wmenu-<i>'`, `name`, and
    `playedMs: base.playedMs - (i + 1) * 86_400_000`; then `page.reload()` and waits for
    `.world-menu[data-ready]`. The pattern of the existing IndexedDB writes in
    `e2e/worldMenu.spec.ts` ("a damaged world …", "Phase 7 AC1.2").
  - `seedProblemWorlds(page)`: puts `{ id: 'broken', name: 'Broken world', seed: 'oops' }` and
    `{ id: 'future', name: 'From the future', formatVersion: 99 }` (as in AC4.7).
  - `putPiWorld(page, site, meta)`: `fetch('/api/storage/v1/worlds/<id>', { method: 'POST',
headers: { 'X-MC-Site': site, 'Content-Type': 'application/json' }, body: JSON.stringify({
meta }) })` from the page (`docs/storage-details.md`, protocol table).
  - `rowFacts(page)`: per row the widths, `scrollWidth`/`clientWidth` of name, mode, date,
    badge and problem, the row's box, and the list's `scrollWidth`/`clientWidth`.
- **The seeded set** (used by AC1a.1 to AC1a.4 and the references): one world created through
  the form in Adventure with Trees "Normal" ("Lighthouse shore"); clones "Castle by the lake",
  "M", "WWWWWWWWWWWWWWWWWWWWWWWW" (24 × W), "Winter camp", "Old mine"; the two problem worlds.
  In the Pi variant (`piQuery(piSite(info))`, `e2e/piSite.ts`) two of the clones are written
  with `putPiWorld` instead (names "Castle by the lake" and "Old mine"), so both badges show.
  Every spec using it fixes the clock (`page.clock.setFixedTime`) before creating the world.
- **New spec `e2e/worldList.spec.ts`** (project `game`, add it to a shard in
  `e2e/shards.json`): the criteria of 4.5 and the three new references.

### 4.4 Step 4: docs and report

- `docs/architecture.md`, "The "New world" form and the world list": one sentence on the two
  row lines (name alone; badge, summary, date or problem; only the summary is cut).
- `docs/menu-1a-report.md`, one status row in `CLAUDE.md` (`Menu 1a | docs/menu-1-plan.md |
docs/menu-1a-report.md | world list rows, list height`). If the root budget needs it, move
  the oldest status row to `docs/architecture.md`, "Status of earlier parts".

### 4.5 Acceptance criteria 1a

| AC     | Criterion                                                                                                                                                                                                                                                                                                                   | Test                                                                                 |
| ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| AC1a.1 | Desktop 1280 × 720 and 960 × 540, Pi build, seeded set: the list's `scrollWidth` ≤ `clientWidth` and `.world-menu`'s `scrollWidth` ≤ `clientWidth`; every `.world-row-name` is at least 400 px wide; no name except the 24 × W one is cut (`scrollWidth` ≤ `clientWidth`).                                                  | `e2e/worldList.spec.ts`                                                              |
| AC1a.2 | Touch 360 × 740 (portrait) and 640 × 360 (landscape), Pi build, seeded set: no horizontal overflow of list and menu; names at least 230 px (portrait) and 500 px (landscape) wide; every `.world-location`, `.world-row-date` and `.world-row-problem` is whole (`scrollWidth` ≤ `clientWidth`, right edge inside its row). | `e2e/worldList.spec.ts` (`TOUCH_DEVICE`)                                             |
| AC1a.3 | Every row has exactly the two children of 4.1; all rows are equally high (± 1 px); in touch mode every row is at least 48 px high.                                                                                                                                                                                          | `e2e/worldList.spec.ts`                                                              |
| AC1a.4 | Rows fully visible without scrolling the list: at least 5 at 1280 × 720, 4 at 960 × 540, 5 at 360 × 740 touch, 3 at 640 × 360 touch. At 640 × 360 touch the whole `.world-list-view` lies inside the viewport.                                                                                                              | `e2e/worldList.spec.ts`; the existing phone check in `worldMenu.spec.ts` stays green |
| AC1a.5 | Row texts are unchanged: summaries, dates, "Story · …", "Story updated – restart needed", "Damaged", "Saved by a newer version", the badges.                                                                                                                                                                                | existing `worldMenu`, `story`, `storyMenu`, `piStorage` specs green                  |
| AC1a.6 | References `world-list-desktop.png` (1280 × 720, Pi build), `world-list-portrait.png` (360 × 740 touch), `world-list-landscape.png` (640 × 360 touch), each `maxDiffPixelRatio` 0.05; `world-menu.png` and `pad-world-menu.png` regenerated. All five opened and judged by eye; the report lists them.                      | `worldList.spec.ts`, `worldMenu.spec.ts`, `gamepadMenus.spec.ts`                     |
| AC1a.7 | `npm run check` and `npm run build` pass; specs run locally: `worldList` (`--repeat-each 3`), `worldMenu`, `gamepadMenus`, `storyMenu`, `story`, `piStorage`. CI result green.                                                                                                                                              | local, CI                                                                            |

## 5. Part Menu 1b – start screen hierarchy, developer block, join section, footer note

### 5.1 Step 1: the list view (`WorldMenu.ts`, `ui.css`)

- **Play row:** a new `div.world-play-row` in `.world-list-view` holds the play button and
  `button.menu-button.danger.world-delete-button` "Delete" (moved out of the button row, same
  handler, same `disabled` rule). CSS:

  ```css
  .world-play-row {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 10px;
  }

  .world-play-row .world-delete-button {
    padding: 4px 10px;
    font-size: 13px;
  }

  .touch-mode .world-play-row .world-delete-button {
    padding: 0 12px;
  }
  ```

- **Button row** (`listRow`, `div.world-buttons`): "New world", "Story" (`publicStoryButton`,
  only when a story is listed), "Settings", in this order. `placeLabButton` inserts "Story"
  before the settings button (today: before Delete).
- **Form row** (`formRow`): "Create and play", "Back" (hidden without worlds), "Settings", and
  "Story" while no world is stored (unchanged rule). No "Performance test".

### 5.2 Step 2: the developer block

- One `div.world-dev` per menu, built in the constructor: `div.world-dev-label` with the text
  "Developer tools", then `button.menu-button.world-bench-button` "Performance test",
  `button.menu-button.world-story-button` "New story world",
  `button.menu-button.world-lab-button` "Test lab" (same handlers as today; `benchButton()`
  builds one button only).
- **In the DOM only while "Developer tools" is on** (owner, question "Perf button"):
  `setDevTools` and `placeLabButton` insert it into the panel right before the note (or at the
  panel's end when the note is absent), after the message line, and remove it when off.
  `setView` sets `hidden` on it unless the view is `list` or `form` (the views where the
  buttons are today).
- CSS (quiet, visibly separate):

  ```css
  .world-dev {
    margin-top: 10px;
    padding-top: 8px;
    border-top: 1px dashed rgba(169, 196, 230, 0.2);
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    align-items: center;
    gap: 6px;
  }

  .world-dev[hidden] {
    display: none;
  }

  .world-dev-label {
    width: 100%;
    font-size: 11px;
    letter-spacing: 1px;
    text-transform: uppercase;
    color: #7f93b3;
  }

  .world-dev .menu-button {
    padding: 4px 10px;
    font-size: 13px;
    color: #c4d2e6;
    background: #2c3a50;
    box-shadow: none;
  }

  .touch-mode .world-dev .menu-button {
    padding: 0 12px;
  }
  ```

  The 48 px touch rule of `.menu-button` keeps applying.

- `?bench=1` (`docs/testing.md`, "Performance test") is unchanged and stays the way to the
  performance test without developer tools.

### 5.3 Step 3: the join section (`src/ui/JoinSection.ts`, `Game.ts`, `ui.css`)

- **Not built without multiplayer** (owner, question "Join w/o MP"): `Game` creates the
  `JoinSection` (and calls `setLink`, `addSection`) only when `this.netConfig.signal !==
null`. Without it, `joinSection` stays null; a `?join=` outside test mode is then ignored
  (it could not join anyway). `TEXT_UNAVAILABLE` stays exported (the room panel uses it).
- **Structure** of `section.join-section`, in this order:
  1. `button.play-button.join-link-button` (unchanged, hidden without a link; outside the
     collapsible part, so a join link works with the section collapsed);
  2. `button.menu-button.join-toggle` with the text "Join a world", `aria-expanded`
     (`"false"` at start), `aria-controls="join-body"`; it replaces the `h2` heading;
  3. `div.join-body` (`id="join-body"`, `hidden` while collapsed) holding the name row, the
     subheading "Open worlds at home", the room list and the code form (unchanged);
  4. `div.join-status` (unchanged, outside the collapsible part, so "Connecting…" and errors
     show while collapsed).
- **Behaviour:** `JoinSection` gets `get open(): boolean` and `setOpen(open: boolean)`, which
  sets `hidden` on the body, `aria-expanded` on the toggle and the class `open` on the
  section. A click, tap or A on the toggle flips it and marks `userToggled = true`. In
  `setRooms`, a view of kind `rooms` with at least one room opens the section if it is closed
  and `userToggled` is false. The section never closes by itself. Nothing is stored.
- CSS:

  ```css
  .join-section {
    margin-top: 10px;
    padding-top: 8px;
    /* border-top, display, direction, alignment, gap: unchanged */
  }

  .join-toggle {
    padding: 4px 12px;
    font-size: 14px;
  }

  .join-toggle::after {
    content: ' ▸';
  }

  .join-section.open .join-toggle::after {
    content: ' ▾';
  }

  .join-body {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
    width: 100%;
  }

  .join-body[hidden] {
    display: none;
  }

  .join-status:empty {
    min-height: 0;
  }
  ```

  Remove the now unused `.join-section .pause-heading` rule.

### 5.4 Step 4: the footer note

`WorldMenu` appends `div.world-note` (`STORAGE_NOTE`) only when `piOffered` is false.

### 5.5 Step 5: specs

Adapted specs and the reason, to be repeated in the commit bodies:

- `e2e/game.ts`: new `openJoin(page, tap = false)`: clicks (or taps) `.join-toggle` when its
  `aria-expanded` is `"false"`, then waits for `#player-name` to be visible.
- `e2e/gamepadMenus.spec.ts` AC3.3: the list's focus order changes with the layout (owner
  agreed): Play (default) → Right → "Delete"; Down from Play reaches the row "New world",
  "Story", "Settings" (Left/Right inside it); Down from that row reaches "Join a world" (only
  with a signaling address; this spec has none, so it is absent). The Delete path becomes
  `focusTo(page, pad, 'Delete', [BUTTON.RIGHT])` from Play. AC3.8 `pad-world-menu`
  regenerated.
- `e2e/bench.spec.ts`: every test that clicks `.world-bench-button` opens the menu with
  developer tools stored (`openMenu(page, query, true, true)` or `storeSmallSettings(page,
true)` before `goto`), because the button is now a developer button.
- `e2e/mpMenus.spec.ts`: AC7.1 calls `openJoin` before the name and code fields; AC7.10's
  fifth player and AC7.3's typed code call `openJoin` before `#room-code`; AC7.13 and AC7.14
  open it before measuring and shooting; `join-section.png` regenerated (open state).
- `e2e/playerSection.spec.ts` AC13.1: opens the menu with `netQuery()`
  (`e2e/multiplayer.ts`) and calls `openJoin`, because the section exists only with a
  signaling address.
- `e2e/worldMenu.spec.ts`: AC4.1 keeps asserting the note (no Pi option there); the phone and
  tablet test adds `.world-play-row button` to its checks (the existing
  `.world-view button:not(.world-row)` already covers it) and, with developer tools on in a
  second pass at 640 × 360, `.world-dev button` (48 px, on screen after `scrollIntoView`, no
  overlap). `world-menu.png` regenerated.
- `e2e/storyMenu.spec.ts`: the row locator `.world-list-view .world-buttons` still finds
  "Story"; `story-menu.png` regenerated (the form row lost "Performance test").
- `e2e/piStorage.spec.ts`: asserts `.world-note` count 0 with the Pi option.
- `lab.spec.ts`, `labTouch.spec.ts`, `story.spec.ts`, `story1.spec.ts`: expected unchanged
  (they already turn developer tools on); run them.
- **New spec `e2e/startScreen.spec.ts`** for AC1b.1 to AC1b.6 and the references of AC1b.9.

### 5.6 Step 6: docs and report

- `src/ui/CLAUDE.md`: under the `WorldMenu.ts` bullet, at most 400 bytes: "the list view:
  play row with Delete, button row, the developer block (only with Developer tools); details
  `docs/ui-details.md`". If the file would exceed 8 000 bytes, move a section to
  `docs/ui-details.md` first.
- `docs/ui-details.md`: a section "The start screen (Menu 1)" with the layout, the developer
  block rule, the join section's open rule and the note rule.
- `docs/testing.md`, "Performance test": the menu button is in the developer block
  (Settings → "Developer tools"); `?bench=1` works without.
- `src/game/CLAUDE.md` is not changed (its screen order stays true).
- `docs/menu-1b-report.md`, one status row in `CLAUDE.md`, and the "Open" note's Menu 1
  sentence removed.

### 5.7 Acceptance criteria 1b

| AC      | Criterion                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | Test                                                                         |
| ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| AC1b.1  | List view, mouse, 960 × 540: play button and "Delete" in one row (vertical centres within 4 px), Delete right of play and lower than play; `.world-list-view .world-buttons` holds exactly "New world", "Story", "Settings" in this order. Delete is disabled without a selection and opens the confirmation (existing AC4.3 path).                                                                                                                                                                | `e2e/startScreen.spec.ts`, `worldMenu.spec.ts`                               |
| AC1b.2  | Developer tools off: `.world-dev`, `.world-bench-button`, `.world-story-button`, `.world-lab-button` have count 0 in list and form views. On: exactly one `.world-dev` with "Performance test", "New story world", "Test lab", visible in the list and the form view, hidden in the confirm, restart, "Story" and "New story world" views; its top lies below the bottom of `.join-section` (when present) and of `.world-list-view`. Each button opens its screen as before.                      | `startScreen.spec.ts`, `bench.spec.ts`, `lab.spec.ts`, `story.spec.ts`       |
| AC1b.3  | The form row holds "Create and play", "Back" (with worlds), "Settings", and "Story" without worlds; no "Performance test".                                                                                                                                                                                                                                                                                                                                                                         | `startScreen.spec.ts`, `storyMenu.spec.ts`                                   |
| AC1b.4  | Join section with a signaling address: collapsed at start (`aria-expanded="false"`, `#player-name` hidden); one click, tap or A opens it; it opens by itself when the room list shows a room; once the user closed it, a later list with rooms does not reopen it; with `?join=CODE` the link button is visible while collapsed, and after "Join world CODE" for a code with no room `.join-status` shows the error while the section stays collapsed (`.join-status` is not inside `.join-body`). | `startScreen.spec.ts` (local signal server, `netQuery()`), `mpMenus.spec.ts` |
| AC1b.5  | Without a signaling address `.join-section` has count 0.                                                                                                                                                                                                                                                                                                                                                                                                                                           | `startScreen.spec.ts`, `worldMenu.spec.ts`                                   |
| AC1b.6  | `.world-note` shows `STORAGE_NOTE` without the Pi option and has count 0 with it.                                                                                                                                                                                                                                                                                                                                                                                                                  | `worldMenu.spec.ts` AC4.1, `piStorage.spec.ts`                               |
| AC1b.7  | Controller: default focus "Press A to play"; Right reaches "Delete"; the D-pad reaches "New world", "Story", "Settings", "Join a world" (with signal) and, with developer tools on, the three developer buttons; B on the list does nothing; confirm view focus "Keep" as before.                                                                                                                                                                                                                  | `gamepadMenus.spec.ts`, `startScreen.spec.ts`                                |
| AC1b.8  | Touch at 640 × 360, 360 × 740 and 1280 × 800: every button of the list view, the join toggle and (developer tools on) the developer buttons is ≥ 48 × 48, inside the viewport after `scrollIntoViewIfNeeded`, and overlaps no other; the whole `.world-list-view` is inside the viewport at 640 × 360.                                                                                                                                                                                             | `worldMenu.spec.ts` (by touch), `startScreen.spec.ts`                        |
| AC1b.9  | References regenerated or new, each opened and judged by eye: `world-menu.png`, `pad-world-menu.png`, `story-menu.png`, `join-section.png`, `world-list-*.png` of 1a (if changed), and new `start-dev.png` (960 × 540, developer tools on, join section collapsed with signal). The PR text links the desktop, portrait and landscape pictures for the owner.                                                                                                                                      | specs above                                                                  |
| AC1b.10 | `npm run check`, `npm run build`; specs run locally: `startScreen` (`--repeat-each 3`), `worldList`, `worldMenu`, `gamepadMenus`, `storyMenu`, `mpMenus`, `playerSection`, `bench`, `lab`, `labTouch`, `story`, `story1`, `piStorage`. CI result green.                                                                                                                                                                                                                                            | local, CI                                                                    |

## 6. Test strategy (`docs/test-tiers.md`)

- Everything is browser-level DOM and CSS; there is no new pure logic, so no unit tests are
  required. `JoinSection`'s open rule is tested in the browser (AC1b.4).
- Specs wait on `.world-menu[data-ready]`, element states and `getState()`, never on sleeps.
  Dates in rows come from fixed `playedMs` values and `page.clock.setFixedTime`, so references
  are deterministic. The Pi variant uses its own site per test (`piSite`).
- New and changed specs pass `--repeat-each 3` locally (named in the commit body). Run the
  browser specs alone, with `MC_CONTAINER_GPU_STALL=1`.
- Text-only references use `maxDiffPixelRatio` 0.05; after regenerating with
  `--update-snapshots=all`, open every changed picture with the Read tool.
- No lab scenario: Menu 1 adds no game element (Definition of Done 4). No device test.

## 7. Out of scope (do not build)

Preview images or tiles for worlds, renaming worlds, a tabbed start screen, changes to the
pause menu, settings page, "New world" form fields, the confirm, restart, "Story" or "New
story world" views (other than the developer block's visibility), new menu features, a
remembered open state of the join section, tooltips on rows, shortening the summary text.

## 8. Risks and fallbacks

- **Fonts in CI differ** from this container: the criteria use widths with margins (400 px
  for a name at desktop where 436 px are available) and reference tolerances of 5 %.
- **`100dvh`** is supported by the Chromium of Playwright and current Android Chrome; the
  `max(108px, …)` keeps today's height as the floor.
- **Gamepad paths are spatial** (`src/input/focusMove.ts`): tests walk with `focusTo` and
  allowed sets, never with fixed counts across rows.
- **Specs that use the join fields** without opening the section fail with "element not
  visible": every such spec is listed in 5.5; a session that finds another one adds `openJoin`
  there and names it in the report.
- **Budget:** each part adds one status row of about 130 bytes to `CLAUDE.md` (23.9 KB now);
  if `docs:budget` fails, move the oldest status row to `docs/architecture.md`.

## 9. Feel values

None: sizes are layout values in `ui.css`, fixed above (row 52 px, list `min(300px, 45vh)`,
landscape touch `max(108px, 100dvh − 172px)`).

## 10. Decisions of the planning session (with the owner)

1. Delete sits **beside the play button**, small and red (question "Delete").
2. "Performance test" joins "New story world" and "Test lab" in the developer block and shows
   **only with "Developer tools" on** (question "Perf button").
3. The join section is **absent in builds without multiplayer** (question "Join w/o MP").
4. Line 2 of a row is **one line; only the summary is cut** with "…" (question "Line 2").
5. **Two parts**, 1a rows and list height, 1b the rest (question "Parts").
6. Planner's choices (no question needed): one developer block for the list and the form view
   (removes today's duplicate bench button); the join link button and the status line stay
   outside the collapsible part; the section never closes by itself and its open state is not
   stored; the toggle's arrow is CSS `::after`, so its text and pad name stay "Join a world".

## 11. Changes to the original scope

| Change                                                                                                                   | Reason                                                                                                                                     | Agreed                         |
| ------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------ |
| **Changed:** "Performance test" is shown only with "Developer tools" on (today: always).                                 | It is a developer tool; the brief's "same conditions as today" would have kept it in front of players. `?bench=1` still opens it directly. | Owner, 2026-12-21              |
| **Added:** no join section in builds without a signaling address (GitHub Pages).                                         | There it can only say "not available"; the name is still editable in "Your player".                                                        | Owner, 2026-12-21              |
| **Clarified:** the developer block also replaces the developer buttons of the form view (shown when no world is stored). | The brief named only the list view; one block for both avoids two layouts.                                                                 | Planner, within the brief      |
| **Clarified:** the gamepad focus order of the list view changes with the layout; every button stays reachable.           | Keeping today's order is impossible once Delete moves beside play.                                                                         | Owner (agreed with the layout) |

## 12. Implementation steps and commits

Each step is at least one commit (`<area>: <what changed>`), passes `npm run check` and
`npm run build`, runs its touched specs (named in the commit body), and is pushed.

- **1a:** 1 `ui: two-line world rows` (4.1, 4.2) → 2 `e2e: world list helpers and spec` (4.3,
  references) → 3 `e2e: regenerate world menu references` → 4 `docs: menu 1a report`.
- **1b:** 1 `ui: play row with Delete, button row` (5.1) → 2 `ui: developer block` (5.2, bench
  and lab spec changes) → 3 `ui: collapsible join section` (5.3, mpMenus, playerSection) → 4
  `ui: storage note only without the Pi` (5.4) → 5 `e2e: start screen spec and references`
  (5.5) → 6 `docs: menu 1b report` (5.6).

## 13. For the owner and for the Pi side

No protocol, save format, server or build variable change. On the Pi build the menu shows the
new layout after the usual deploy. To reach the performance test on a device: Settings →
"Developer tools", or open the build with `?bench=1`.
