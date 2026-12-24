# The game in two languages

English and German (Language 1). `src/text/` holds the machinery, each text stands where it is used. A page is German if
the settings say so or, without a choice, if the browser's first language is German. Signs and help can have a language of their own.

## The two groups (Language 1d)

Every text belongs to one group, chosen **once, where it is defined**, by its type:

| Group          | Type, with numbers in it          | Shown by          | What belongs to it                                                                                                                                                                                                                              |
| -------------- | --------------------------------- | ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Signs and help | `HelpText`, `HelpFn`, `HelpLines` | `tHelp`, `tLines` | what guides the player during play: signs, chapter pages, tasks and the whole Tasks tab, notices (story, death, dusk, refused actions), hints at the crosshair and under the slots, why a recipe is locked, names and facts of items and blocks |
| Interface      | `UiText`, `UiFn`                  | `t`               | the rest: start screen, settings, buttons, tabs, headings, pause menu, controls lists, controller hints, rooms, map labels                                                                                                                      |

- **How to choose:** does the sentence tell the player what to do, what happened or why something does not work in the world? Then it is help. Does it
  name a control, a screen or a setting? Then it is interface.
- **One sentence, one language.** What is put into a sentence must be of the same group; the only exception are names of items and blocks,
  which follow signs and help everywhere, also inside an interface text ("Craft Fackel", "Slot 3: Fackel"). A help sentence never
  takes in an interface text, or names a button by its word.
- **Checked:** `t` refuses a `HelpText`, `tHelp` a `UiText`; a constant `{ en, de }` without a type is refused by ESLint. `Text` means
  "either" and is only for code that passes texts on or checks them. The group exists only in the types, never in the value.
- **The setting:** `Settings.helpLanguage`, null for "Same as language" (`chooseHelp`, `src/text/choice.ts`): `help=de|en`, never stored; then the
  stored choice; then the page's language. A test page has one language unless its address names two. The row stands on the world
  menu's settings page only and reloads the page. `<html lang>` is the interface's, so a `:lang(de)` rule in `ui.css` serves interface texts, a `[data-help='de']` rule those of signs and help.

## How the texts work

- **A text** is `{ en, de }`, both written together: `const CLOSE: UiText = { en: 'Close', de: 'Schließen' }`. **`UiFn<[n: number]>`** is a pair
  of functions with the same parameters: each language builds its own sentence and plural. No sentence is glued from translated pieces;
  whole parts joined with " · " or ": " are fine. Words several screens share: `src/text/common.ts`.
- **`t(text)`**, `t(fn, ...args)` (and `tHelp`) gives the language of its group as a `Shown`, a branded string. A sign's lines are `HelpLines`, shown by
  `tLines`. `enOnlyText`, `enOnlyLines` make a `Text` that is English on purpose (Story 1, test stories; `src/text/enOnly.test.ts` lists the files). `raw(...)` is for numbers and names a player typed, `enOnly(...)` for the developer tools, `english(...)` for scripts and
  reports, `comma(...)` for a German decimal number.
- **Fixed per page.** `src/main.ts` calls `setLanguage(language, help)` once, before anything is built; it throws if `t` ran before, which catches a text
  fixed while a module loads (keep a `Text` in a constant, never `t(...)`). `chooseLanguage` (`src/text/choice.ts`): `?lang=de|en`, never
  stored; then `Settings.language`; then `navigator.languages[0]` starting with `de`; a test page (`test=1`) is English unless it names a
  language. The row "Language / Sprache" of the settings is disabled inside a world (by touch: hidden); a change reloads the page.
- **Only screens hold words.** Saves, actions, the room protocol, flags and `data-` attributes carry ids or `name`s.
- **The door:** in `src/ui/` and `src/game/` a text reaches the document only through `element`, `button`, `setText`, `setTitle`, `setLabel`,
  `setPlaceholder` (`src/ui/activate.ts`), which take `Shown`; ESLint forbids the direct ways. The English developer screens (`BenchScreen`,
  `LabScreen`, `DevPanel`, `DebugOverlay`) import the same helpers for plain strings from `src/ui/devElements.ts`.
- **An object in a template string** (`${task.label}`) still compiles and shows "[object Object]": use `t` or `english`. In a test, `toEqual(task.label)` compiles too.

## Tests

- Node is English; `inGerman(run)` and `inLanguages(ui, help, run)` (`src/testing/language.ts`) run a piece in other languages. `src/text/germanTexts.test.ts` tests the built sentences.
- `e2e/germanWalk.ts` walks the menus, a world and a world far along, the same way in both languages. `e2e/german.spec.ts` compares the
  visible texts with the English page (`SAME` lists what may be equal) and checks with `expectFits` that every text fits, at 960 × 540 by mouse and
  640 × 360 by touch. **A new screen gets a stop in the walk.** A new text that does not fit: a shorter word first, then a `:lang(de)` rule
  at the end of `ui.css`; English sizes never change for it.
- **Split languages:** `e2e/helpLanguage.spec.ts` walks the same stops with an English interface and German help and compares each text with an
  English and a German page. Its list `HELP` names the elements that hold help: a new place for help is added there.
- **Stories:** `src/story/texts.ts` lists every text; limits, both writing rules, clues: `docs/story-kit.md`, "Texts in two languages".
  `expectStoryFits` puts each into its panel. A story world is saved under its English name; the world list shows the translated one.
- `e2e/mpLanguage.spec.ts`: a German and an English page in one room, and two split pages.

## Names and words

Story 2: hold "Burg", ledger "Chronik", adit "Stollen", cup "Schale", hearth niche "Herdnische", ridge "Bergrücken", crag "Felsen", the enemies
"wardens" "Wächter" (the player is "Warden").

Address the player with "du"; buttons, menus and tasks in the infinitive ("32 Stämme abbauen"). Write so that an inserted name needs no article
("Herstellen: Fackel"). A place for items is "Platz". Looks (Fern, Ember, …) are names and stay.

**The rule for names:** what the English text writes with a capital in the middle of a sentence because it is a name stays English; what it
writes small is translated. "The Works" stays, "the yard" is "der Hof"; "a Light" of Story 2 stays, "a lamp" is "eine Lampe".

| Kind      | Stays, with its German article                                                                                                                                                          |
| --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Creatures | der Tufthop, der Bramblebuck, der Snarlstump, der Cragkeeper, der Murkling; plural with -s, genitive without ("des Snarlstump")                                                         |
| People    | Merrin ("M."), der Writer, der Warden, der Road Council                                                                                                                                 |
| Trial     | die Old Works (plural), das Waygate, der Count Yard, der Lamp Walk, der Undercroft, das Lever House, das Tor Gate, der Karn Tor, Lowfire, der Brow, der Stone Seat (H7), die Hall (H10) |
| Story 2   | Fernhold, Wenmoor, das Meadow Light, das Ridge Light, das Far Light, der Thorn Grove, der Cleft                                                                                         |

A compound with an English name takes a hyphen ("Tufthop-Lager"). A name the table lacks: add it here in the same
pull request.

**Items and blocks:**

| English                          | German                            | English                  | German                            |
| -------------------------------- | --------------------------------- | ------------------------ | --------------------------------- |
| Grass, Dirt, Stone, Sand, Clay   | Gras, Erde, Stein, Sand, Ton      | Heartwood, ~ block       | Herzholz, Herzholzblock           |
| Log, Leaves, Planks, Stick       | Stamm, Laub, Bretter, Stock       | Wardstone, ~ bricks      | Wachstein, Wachsteinziegel        |
| Bricks, Stone bricks, Glass      | Ziegel, Steinziegel, Glas         | Glowing wardstone        | Leuchtender Wachstein             |
| Coal, Coal ore                   | Kohle, Kohleerz                   | Inscribed stone          | Beschriebener Stein               |
| Iron ingot, Iron ore, Iron block | Eisenbarren, Eisenerz, Eisenblock | Sign board, Slate        | Schild, Schiefertafel             |
| Workbench, Furnace, Chest        | Werkbank, Ofen, Truhe             | Emberglass               | Glutglas                          |
| Torch, Campfire                  | Fackel, Lagerfeuer                | Stone plate              | Steinplatte                       |
| Wooden, Stone, Iron pickaxe      | Holz-, Stein-, Eisenspitzhacke    | Keepers' lamp, Burning ~ | Hüterlampe, Brennende Hüterlampe  |
| ~ axe, ~ shovel                  | ~axt, ~schaufel (Holzaxt)         | Raw meat, Cooked meat    | Rohes Fleisch, Gebratenes Fleisch |
| Stone sword, Iron sword          | Steinschwert, Eisenschwert        | Antler, Antler spear     | Geweih, Geweihspeer               |
| Salve moss                       | Heilmoos                          | Tuft, Tuft block         | Flaum, Flaumblock                 |

**Words of the game:** Adventure "Abenteuer", Creative "Kreativ", level "Stufe", XP "EP", task "Aufgabe", chapter "Kapitel", hint "Hinweis",
health "Leben", respawn point "Aufwachpunkt", camp "Lager", keeper "Hüter", quest book "Aufgabenbuch", stump (alone) "Snarlstump", world seed "Startwert", split "Teilen".
Directions N, NO, O, SO, S, SW, W, NW. Keys as on a German keyboard (Leertaste, Umschalt). Decimal comma.
