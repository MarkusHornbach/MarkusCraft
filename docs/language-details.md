# The game in two languages

English and German (Language 1). `src/text/` holds the machinery, each text stands where it is used. A page is German if
the settings say so or, without a choice, if the browser's first language is German.

## How the texts work

- **`Text`** is `{ en, de }`, both written together: `const CLOSE: Text = { en: 'Close', de: 'Schließen' }`. **`TextFn<[n: number]>`** is a pair
  of functions with the same parameters: each language builds its own sentence and plural. No sentence is glued from translated pieces;
  whole parts joined with " · " or ": " are fine. Words several screens share: `src/text/common.ts`.
- **`t(text)`**, `t(fn, ...args)` gives the page's language as a `Shown`, a branded string. A sign's lines are `TextLines`, shown by
  `tLines`. `enOnlyText`, `enOnlyLines` make a `Text` that is English on purpose (Story 1, test stories; `src/text/enOnly.test.ts` lists the files). `raw(...)` is for numbers and names a player typed, `enOnly(...)` for the developer tools, `english(...)` for scripts and
  reports, `comma(...)` for a German decimal number.
- **One language per page.** `src/main.ts` calls `setLanguage` once, before anything is built; it throws if `t` ran before, which catches a text
  fixed while a module loads (keep a `Text` in a constant, never `t(...)`). `chooseLanguage` (`src/text/choice.ts`): `?lang=de|en`, never
  stored; then `Settings.language`; then `navigator.languages[0]` starting with `de`; a test page (`test=1`) is English unless it names a
  language. The row "Language / Sprache" of the settings is disabled inside a world (on a phone: hidden); a change reloads the page.
- **Only screens hold words.** Saves, actions, the room protocol, flags and `data-` attributes carry ids or `name`s.
- **The door:** in `src/ui/` and `src/game/` a text reaches the document only through `element`, `button`, `setText`, `setTitle`, `setLabel`,
  `setPlaceholder` (`src/ui/activate.ts`), which take `Shown`; ESLint forbids the direct ways. The English developer screens (`BenchScreen`,
  `LabScreen`, `DevPanel`, `DebugOverlay`) import the same helpers for plain strings from `src/ui/devElements.ts`.
- **An object in a template string** (`${task.label}`) still compiles and shows "[object Object]": use `t` or `english`. In a test, `toEqual(task.label)` compiles too.

## Tests

- Node is English; `inGerman(run)` (`src/testing/language.ts`) runs a piece in German. `src/text/germanTexts.test.ts` tests the built sentences.
- `e2e/germanWalk.ts` walks the menus, a world and a world far along, the same way in both languages. `e2e/german.spec.ts` compares the
  visible texts with the English page (`SAME` lists what may be equal) and checks with `expectFits` that every text fits, at 960 × 540 by mouse and
  640 × 360 by touch. **A new screen gets a stop in the walk.** A new text that does not fit: a shorter word first, then a `:lang(de)` rule
  at the end of `ui.css`; English sizes never change for it.
- **Stories:** `src/story/texts.ts` lists every text; limits, both writing rules, clues: `docs/story-kit.md`, "Texts in two languages".
  `expectStoryFits` puts each into its panel. A story world is saved under its English name; the world list shows the translated one.
- `e2e/mpLanguage.spec.ts`: a German and an English page in one room.

## Names and words

Story 2: hold "Burg", ledger "Chronik", adit "Stollen", cup "Schale", hearth niche "Herdnische", ridge "Bergrücken", crag "Felsen", the enemies
"wardens" "Wächter" (the player is "Warden").

Address the player with "du"; buttons, menus and tasks in the infinitive ("32 Stämme abbauen"). Write so that an inserted name needs no article
("Herstellen: Fackel"). A place for items is "Platz". Looks (Fern, Ember, …) are names and stay.

**The rule for names:** what the English text writes with a capital in the middle of a sentence because it is a name stays English; what it
writes small is translated. "The Works" stays, "the yard" is "der Hof"; "a Light" of Story 2 stays, "a lamp" is "eine Lampe".

| Kind      | Stays, with its German article                                                                                                           |
| --------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Creatures | der Tufthop, der Bramblebuck, der Snarlstump, der Cragkeeper, der Murkling; plural with -s, genitive without ("des Snarlstump")          |
| People    | Merrin ("M."), der Writer, der Warden, der Road Council                                                                                  |
| Trial     | die Old Works (plural), das Waygate, der Count Yard, der Lamp Walk, der Undercroft, das Lever House, das Tor Gate, der Karn Tor, Lowfire |
| Story 2   | Fernhold, Wenmoor, das Meadow Light, das Ridge Light, das Far Light, der Thorn Grove, der Cleft                                          |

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
