# Language 1b report: the game in German and English

Plan: `docs/language-1-plan.md`, sections 5 to 7. Branch `claude/laughing-euler-egfbdi`.

## In short

- Every text of the game itself exists in English and German: menus, HUD, rooms, network test, inventory, tasks, map, items, blocks, notices.
- German shows with `?lang=de` in the address. Without it nothing changes for a player: English, no language row.
- The stories' texts follow in 1c; until then they stay English on a German page.

## What was built

- **`src/text/`:** the two-language type, one language per page, the address parameter, the setting `language`, the row "Language / Sprache"
  (only with `?lang=`). How it works and how to add a text: `docs/language-details.md`.
- **The door:** a text reaches a screen only as `Shown`, through six helpers of `src/ui/activate.ts`; the type checker and an ESLint rule hold it.
- **The tests:** a walk through 35 stops in both languages, a layout check, a room with one page in each language, equal saves.

## Acceptance criteria

| AC    | Result | Where                                                                                                                           |
| ----- | ------ | ------------------------------------------------------------------------------------------------------------------------------- |
| AC2.1 | met    | `src/text/text.test.ts` (`@ts-expect-error`)                                                                                    |
| AC2.2 | met    | the same file                                                                                                                   |
| AC2.3 | met    | `e2e/german.spec.ts`, two tests                                                                                                 |
| AC2.4 | met    | the same file, `src/text/text.test.ts`; no reference changed                                                                    |
| AC2.5 | met    | `expectFits` in `e2e/german.ts`                                                                                                 |
| AC3.1 | met    | `e2e/german.spec.ts`, four walks; equal texts must be on the list `SAME`                                                        |
| AC3.2 | met    | the same walks: menus and world by mouse and touch, the later screens (chapters 1 to 8, map, controller, Creative) at 960 × 540 |
| AC3.3 | met    | `e2e/mpLanguage.spec.ts`                                                                                                        |
| AC3.4 | met    | `e2e/german.spec.ts`; left out: ids, creation and play time                                                                     |
| AC3.5 | met    | `e2e/german.spec.ts`: every row as high as on the English page                                                                  |

## Decisions and deviations

- **Steps 2 to 6 are one commit.** Once the helpers and tables take the new types, a screen, its table and its notices only compile together.
- **Tests that pin a table's label** now read its English side (`label.en`, `english(...)`); no English word in an expectation changed.
- **ESLint forbids more than the plan asked:** any direct assignment of `textContent` or a placeholder, not only of a literal.
- **Developer screens** use `src/ui/devElements.ts`, which wraps `enOnly` once, instead of `enOnly` at each text. The start screen's developer block,
  the test lab, the performance test and the F3 overlay stay English; the network test's "Copy result" text stays English too, as it goes to the developer.
- **Opening a room** used to show the technical text of an unforeseen error; it now says "The world could not be opened."
- **The proposed world name** is "Meine Welt" on a German page.
- **Layout, German only** (`:lang(de)`): narrower inventory tabs, no title beside them (the tab says the same), slightly smaller world details, two
  wider label columns.
- **Shortened to fit:** terrain "Balanced" is "Mittel", look "Automatic" is "Auto", "Needs a world with loot chests" is "Nur mit Beute" (the option's name).
- **Words the plan left open:** see the list below and `docs/language-details.md`. "Slot" is "Platz", as in the plan's "Platz wählen".
- **Stories on a German page:** names, blurbs, signs, tasks and hints are English until 1c; the walk leaves out the stories' names and blurbs.

## Existing tests

No reference and no English expectation changed.

## The nightly at the start

For `main` (`2c2f051`, run 51309078019, dispatched by this session): green, 742 tests, nothing unstable.

## The deferred tests

The gate deferred 518 browser tests (107 spec files) and 8 slow unit files.

- **Unit files:** run in the session, all green (56 tests).
- **Browser tests:** two `repeat.yml` runs on `e130044`, 51319275863 and 51319279342. Four tests were red, all of them tests of this part's making,
  none a fault of the game:
  - three in `e2e/trial.spec.ts` compared the slate's title with the two-language text instead of its English side;
  - one walk in `e2e/german.spec.ts` ran into its 2-minute limit on CI. It is now two walks, and pictures are only taken outside CI.
- **After the fix**, both spec files ran again on the pull request's final code; the run is linked in the pull request.

## Feel values chosen as constants

None.

## Performance

No hot path is touched; nothing was measured.

## Known issues

None new.

## Suggestions for part 1c

- Remove `string` from the tables' types, `tableText`, and `PART_1C` in `e2e/german.spec.ts`; add story stops to `e2e/germanWalk.ts`.
- The controls list and the setting rows are the tightest places on a phone.

## For the Pi side

Nothing: no change to the save format, the storage protocol or the build variables.

## Every new German text

‹…› is an inserted number or name.

**`src/combat/targetFrame.ts`**

| English          | German            |
| ---------------- | ----------------- |
| Strong ‹name›    | Starker ‹name›    |
| Unknown creature | Unbekanntes Wesen |

**`src/game/Game.ts`**

| English                                                                                    | German                                                                                                                     |
| ------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------- |
| Zoom                                                                                       | Zoom                                                                                                                       |
| You can carry only ‹max› pieces of food                                                    | Du kannst nur ‹max› Stück Essen tragen                                                                                     |
| This world is open in another tab.                                                         | Diese Welt ist schon in einem anderen Tab offen.                                                                           |
| This world could not be opened.                                                            | Diese Welt ließ sich nicht öffnen.                                                                                         |
| Worlds on the Pi cannot be shown right now.                                                | Die Welten auf dem Pi können gerade nicht gezeigt werden.                                                                  |
| This world is open on another device. Try again in a minute or two if it was closed there. | Diese Welt ist auf einem anderen Gerät offen. Wurde sie dort geschlossen, versuche es in ein bis zwei Minuten noch einmal. |
| The Pi cannot be reached.                                                                  | Der Pi ist nicht erreichbar.                                                                                               |
| The world could not be created. Free up storage space.                                     | Die Welt ließ sich nicht erstellen. Bitte Speicherplatz frei machen.                                                       |
| Worlds cannot be saved in this browser window.                                             | In diesem Browserfenster können keine Welten gespeichert werden.                                                           |
| This story was updated                                                                     | Diese Geschichte wurde geändert                                                                                            |
| No room for the chest's items                                                              | Kein Platz für den Inhalt der Truhe                                                                                        |
| Empty the chest first                                                                      | Leere zuerst die Truhe                                                                                                     |
| You are not hurt                                                                           | Du bist nicht verletzt                                                                                                     |
| Respawn point set                                                                          | Aufwachpunkt gesetzt                                                                                                       |
| Your respawn point is gone                                                                 | Dein Aufwachpunkt ist weg                                                                                                  |
| You can't rest now                                                                         | Du kannst jetzt nicht ruhen                                                                                                |
| Not with an enemy near                                                                     | Nicht, solange ein Gegner in der Nähe ist                                                                                  |
| The fire already heals you                                                                 | Das Feuer heilt dich schon                                                                                                 |
| The fire heals you                                                                         | Das Feuer heilt dich                                                                                                       |
| You rested until morning                                                                   | Du hast bis zum Morgen geruht                                                                                              |
| Not in this story                                                                          | Nicht in dieser Geschichte                                                                                                 |
| Move                                                                                       | Bewegen                                                                                                                    |
| Quick move                                                                                 | Schnell bewegen                                                                                                            |
| Needs a pickaxe                                                                            | Braucht eine Spitzhacke                                                                                                    |
| Needs a block underneath                                                                   | Braucht einen Block darunter                                                                                               |
| This place is protected                                                                    | Dieser Ort ist geschützt                                                                                                   |
| Protected area                                                                             | Geschütztes Gebiet                                                                                                         |
| Needs a stone pickaxe                                                                      | Braucht eine Steinspitzhacke                                                                                               |
| Controller connected                                                                       | Controller verbunden                                                                                                       |
| Controller disconnected                                                                    | Controller getrennt                                                                                                        |
| This controller is not supported                                                           | Dieser Controller geht hier nicht                                                                                          |
| The network test could not be loaded.                                                      | Der Netzwerktest ließ sich nicht laden.                                                                                    |
| Opening…                                                                                   | Wird geöffnet …                                                                                                            |
| The world could not be opened.                                                             | Die Welt ließ sich nicht öffnen.                                                                                           |
| Link copied                                                                                | Link kopiert                                                                                                               |
| Connecting…                                                                                | Verbinde …                                                                                                                 |
| The browser did not capture the mouse yet. Please click again.                             | Der Browser hat die Maus noch nicht gefangen. Bitte klicke noch einmal.                                                    |
| Saving…                                                                                    | Speichert …                                                                                                                |
| Saved                                                                                      | Gespeichert                                                                                                                |
| Select                                                                                     | Wählen                                                                                                                     |
| Track                                                                                      | Verfolgen                                                                                                                  |
| Pick / Put                                                                                 | Nehmen / Legen                                                                                                             |
| Show / hide                                                                                | Zeigen / verbergen                                                                                                         |
| Tabs                                                                                       | Reiter                                                                                                                     |

**`src/game/multiplayer.ts`**

| English                                                                            | German                                                                                         |
| ---------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Already in a room                                                                  | Schon in einem Raum                                                                            |
| ‹name› joined                                                                      | ‹name› ist dabei                                                                               |
| ‹name› left                                                                        | ‹name› ist gegangen                                                                            |
| ‹name› is resting                                                                  | ‹name› ruht                                                                                    |
| Resting – ‹resting› of ‹all› players                                               | Du ruhst – ‹resting› von ‹all› Spielern                                                        |
| The host closed the world.                                                         | Der Gastgeber hat die Welt geschlossen.                                                        |
| Lost the connection to the host.                                                   | Die Verbindung zum Gastgeber ist abgebrochen.                                                  |
| Room not found                                                                     | Raum nicht gefunden                                                                            |
| Room is full                                                                       | Der Raum ist voll                                                                              |
| Different game version. Reload the page on both devices.                           | Andere Spielversion. Bitte die Seite auf beiden Geräten neu laden.                             |
| Could not reach the connection service. Is this device on the home network?        | Der Verbindungsdienst ist nicht erreichbar. Ist dieses Gerät im Heimnetz?                      |
| You are already in this world in another tab.                                      | Du bist in dieser Welt schon in einem anderen Tab.                                             |
| This browser generates the world differently from the host's. Try another browser. | Dieser Browser erzeugt die Welt anders als der des Gastgebers. Probiere einen anderen Browser. |
| The host did not answer.                                                           | Der Gastgeber hat nicht geantwortet.                                                           |
| Connection lost. Reconnecting…                                                     | Verbindung verloren. Neuer Versuch …                                                           |
| Connected again                                                                    | Wieder verbunden                                                                               |
| No world is open                                                                   | Keine Welt ist offen                                                                           |
| This story is played alone                                                         | Diese Geschichte spielt man allein                                                             |

**`src/game/saveProblem.ts`**

| English                                                        | German                                                                          |
| -------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| Opened on another device – this world is no longer saved here. | Auf einem anderen Gerät geöffnet – hier wird diese Welt nicht mehr gespeichert. |
| Pi not reachable – not saved yet. Retrying…                    | Pi nicht erreichbar – noch nicht gespeichert. Neuer Versuch …                   |

**`src/health/health.ts`**

| English                   | German                        |
| ------------------------- | ----------------------------- |
| You fell too far          | Du bist zu tief gefallen      |
| You ran out of air        | Dir ist die Luft ausgegangen  |
| You fell out of the world | Du bist aus der Welt gefallen |
| You lost a fight          | Du hast einen Kampf verloren  |
| ‹n› fell too far          | ‹n› ist zu tief gefallen      |
| ‹n› ran out of air        | ‹n› ist die Luft ausgegangen  |
| ‹n› fell out of the world | ‹n› ist aus der Welt gefallen |
| ‹n› lost a fight          | ‹n› hat einen Kampf verloren  |
| ‹n› died                  | ‹n› ist gestorben             |

**`src/items/itemFacts.ts`**

| English         | German              |
| --------------- | ------------------- |
| ‹times›× faster | ‹times›× schneller  |
| Mines ‹names›   | Baut ‹joinNames› ab |
| Damage ‹points› | Schaden ‹points›    |
| Reach ‹blocks›  | Reichweite ‹blocks› |
| Heals ‹points›  | Heilt ‹points›      |

**`src/items/items.ts`**

| English        | German                 |
| -------------- | ---------------------- |
| Unknown item   | Unbekannter Gegenstand |
| Coal           | Kohle                  |
| Stick          | Stock                  |
| Iron ingot     | Eisenbarren            |
| Wooden pickaxe | Holzspitzhacke         |
| Wooden axe     | Holzaxt                |
| Wooden shovel  | Holzschaufel           |
| Stone pickaxe  | Steinspitzhacke        |
| Stone axe      | Steinaxt               |
| Stone shovel   | Steinschaufel          |
| Iron pickaxe   | Eisenspitzhacke        |
| Iron axe       | Eisenaxt               |
| Iron shovel    | Eisenschaufel          |
| Raw meat       | Rohes Fleisch          |
| Cooked meat    | Gebratenes Fleisch     |
| Antler         | Geweih                 |
| Tuft           | Flaum                  |
| Antler spear   | Geweihspeer            |
| Heartwood      | Herzholz               |
| Stone sword    | Steinschwert           |
| Iron sword     | Eisenschwert           |
| Salve moss     | Heilmoos               |

**`src/main.ts`**

| English                                                                                                                           | German                                                                                                                                     |
| --------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| MarkusCraft needs WebGL2, which this browser or device does not provide. Please try a current version of Chrome, Edge or Firefox. | MarkusCraft braucht WebGL2. Dieser Browser oder dieses Gerät hat es nicht. Bitte nimm eine aktuelle Version von Chrome, Edge oder Firefox. |

**`src/net/netTest.ts`**

| English                                                                 | German                                                                    |
| ----------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| Direct connection OK                                                    | Direkte Verbindung klappt                                                 |
| Signaling server unreachable. Is this device on the home network?       | Der Verbindungsserver ist nicht erreichbar. Ist dieses Gerät im Heimnetz? |
| Lost the connection to the signaling server.                            | Die Verbindung zum Verbindungsserver ist abgebrochen.                     |
| No ICE candidate pair within 15 s: the devices cannot reach each other. | Kein ICE-Kandidatenpaar in 15 s: Die Geräte erreichen einander nicht.     |
| The other device is no longer testing.                                  | Das andere Gerät testet nicht mehr.                                       |
| The connection closed before the test was done.                         | Die Verbindung wurde getrennt, bevor der Test fertig war.                 |
| Discovery off: other devices are not listed on this server.             | Raumliste aus: Andere Geräte stehen auf diesem Server nicht in der Liste. |
| Test failed: ‹why›.                                                     | Test fehlgeschlagen: ‹why›.                                               |

**`src/progress/guide.ts`**

| English                         | German                              |
| ------------------------------- | ----------------------------------- |
| New chapter: ‹title›            | Neues Kapitel: ‹title›              |
| Hint (‹level› of ‹HINT_LEVELS›) | Hinweis (‹level› von ‹HINT_LEVELS›) |

**`src/progress/guideMap.ts`**

| English | German |
| ------- | ------ |
| N       | N      |
| NE      | NO     |
| E       | O      |
| SE      | SO     |
| S       | S      |
| SW      | SW     |
| W       | W      |
| NW      | NW     |

**`src/progress/tables.ts`**

| English                   | German                          |
| ------------------------- | ------------------------------- |
| Radar                     | Radar                           |
| First wood                | Erstes Holz                     |
| Tools                     | Werkzeuge                       |
| Stone and fire            | Stein und Feuer                 |
| Into the dark             | Ins Dunkle                      |
| Iron                      | Eisen                           |
| Hunting                   | Jagd                            |
| First fights              | Erste Kämpfe                    |
| Guarded shafts            | Bewachte Schächte               |
| Mine 32 logs              | 32 Stämme abbauen               |
| Make 64 planks            | 64 Bretter herstellen           |
| Make a workbench          | Eine Werkbank herstellen        |
| Place a workbench         | Eine Werkbank aufstellen        |
| Make a wooden pickaxe     | Eine Holzspitzhacke herstellen  |
| Mine 64 stone             | 64 Stein abbauen                |
| Make a stone pickaxe      | Eine Steinspitzhacke herstellen |
| Climb to height 64        | Auf Höhe 64 steigen             |
| Make a furnace            | Einen Ofen herstellen           |
| Place a furnace           | Einen Ofen aufstellen           |
| Make 16 coal              | 16 Kohle herstellen             |
| Mine 32 coal              | 32 Kohle abbauen                |
| Store 32 stone in a chest | 32 Stein in eine Truhe legen    |
| Make 32 torches           | 32 Fackeln herstellen           |
| Reach depth 30            | Tiefe 30 erreichen              |
| Place 32 torches          | 32 Fackeln setzen               |
| Mine 20 iron ore          | 20 Eisenerz abbauen             |
| Make 20 iron ingots       | 20 Eisenbarren herstellen       |
| Make an iron pickaxe      | Eine Eisenspitzhacke herstellen |
| Make 24 glass             | 24 Glas herstellen              |
| Place 64 stone bricks     | 64 Steinziegel setzen           |
| Hunt 4 Tufthops           | 4 Tufthops jagen                |
| Hunt 2 Bramblebucks       | 2 Bramblebucks jagen            |
| Make an antler spear      | Einen Geweihspeer herstellen    |
| Make 8 cooked meat        | 8 Stück Fleisch braten          |
| Make 4 tuft blocks        | 4 Flaumblöcke herstellen        |
| Defeat 3 Snarlstumps      | 3 Snarlstumps besiegen          |
| Make a heartwood block    | Einen Herzholzblock herstellen  |
| Make an iron sword        | Ein Eisenschwert herstellen     |
| Defeat a Cragkeeper       | Einen Cragkeeper besiegen       |

**`src/progress/view.ts`**

| English                            | German                                  |
| ---------------------------------- | --------------------------------------- |
| ‹xp› / ‹next› XP                   | ‹xp› / ‹next› EP                        |
| Next level: ‹names›                | Nächste Stufe: ‹names›                  |
| Chapter ‹number› · ‹title›         | Kapitel ‹number› · ‹title›              |
| ‹n› more chapters (1 more chapter) | Noch ‹n› Kapitel                        |
| Task done: ‹task› · +‹xp› XP       | Aufgabe erledigt: ‹task› · +‹xp› EP     |
| Chapter done: ‹title›              | Kapitel geschafft: ‹title›              |
| Level ‹level› · Unlocked: ‹names›  | Stufe ‹level› · Freigeschaltet: ‹names› |
| Unlocked: ‹names›                  | Freigeschaltet: ‹names›                 |
| First find: ‹block› · +‹xp› XP     | Erster Fund: ‹block› · +‹xp› EP         |
| Locked: ‹by›                       | Gesperrt: ‹by›                          |
| Needs a world with loot chests     | Nur mit Beute                           |
| Max level                          | Höchste Stufe                           |
| Next level: nothing new            | Nächste Stufe: nichts Neues             |
| All tasks done.                    | Alle Aufgaben erledigt.                 |
| Locked                             | Gesperrt                                |

**`src/radar/layers/catalogue.ts`**

| English         | German              |
| --------------- | ------------------- |
| ‹s› camp        | ‹s›-Lager           |
| Coal            | Kohle               |
| Iron            | Eisen               |
| Shaft           | Schacht             |
| Cave            | Höhle               |
| Chest           | Truhe               |
| Camp            | Lager               |
| Players         | Spieler             |
| Spawn           | Startpunkt          |
| Your campfire   | Dein Lagerfeuer     |
| Target          | Ziel                |
| Protected areas | Schutzgebiete       |
| Story marks     | Orte der Geschichte |
| You             | Du                  |

**`src/radar/layers/states.ts`**

| English                 | German                     |
| ----------------------- | -------------------------- |
| New on the map: ‹names› | Neu auf der Karte: ‹names› |

**`src/radar/map.ts`**

| English              | German                             |
| -------------------- | ---------------------------------- |
| far                  | weit weg                           |
| level                | gleiche Höhe                       |
| ‹n› below            | ‹n› tiefer                         |
| ‹n› above            | ‹n› höher                          |
| none within ‹radius› | nichts bis ‹radius›                |
| Guarded ‹kind›       | Bewachte ‹kind›                    |
| ‹n› blocks (1 block) | (n === 1 ? '1 Block' : ‹n› Blöcke) |
| above                | weiter oben                        |
| below                | weiter unten                       |

**`src/story/signs.ts`**

| English                  | German             |
| ------------------------ | ------------------ |
| Nothing is written here. | Hier steht nichts. |

**`src/text/common.ts`**

| English                                     | German                                       |
| ------------------------------------------- | -------------------------------------------- |
| Back                                        | Zurück                                       |
| Close                                       | Schließen                                    |
| Keep                                        | Behalten                                     |
| Name                                        | Name                                         |
| Your name                                   | Dein Name                                    |
| Settings                                    | Einstellungen                                |
| Inventory                                   | Inventar                                     |
| Inventory full                              | Inventar voll                                |
| Craft                                       | Herstellen                                   |
| Map                                         | Karte                                        |
| Tasks                                       | Aufgaben                                     |
| Debug overlay                               | Debug-Anzeige                                |
| Multiplayer is not available in this build. | Mehrspieler gibt es in dieser Version nicht. |
| Creative                                    | Kreativ                                      |
| Adventure                                   | Abenteuer                                    |
| Ring borders                                | Ringgrenzen                                  |
| Level ‹level›                               | Stufe ‹level›                                |
| Task: ‹task›                                | Aufgabe: ‹task›                              |

**`src/ui/ChestScreen.ts`**

| English                                                                                                                    | German                                                                                                                                                 |
| -------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Choose a slot, then another slot to move its items there. Choose a slot twice quickly to move its items to the other side. | Wähle einen Platz, dann einen zweiten, um den Inhalt dorthin zu legen. Wähle einen Platz zweimal schnell, um den Inhalt auf die andere Seite zu legen. |
| Slot ‹n›                                                                                                                   | Platz ‹n›                                                                                                                                              |
| Chest slot ‹n›                                                                                                             | Truhenplatz ‹n›                                                                                                                                        |
| Also open: ‹names›                                                                                                         | Auch offen: ‹names›                                                                                                                                    |
| Chest                                                                                                                      | Truhe                                                                                                                                                  |
| Take all                                                                                                                   | Alles nehmen                                                                                                                                           |

**`src/ui/FocusManager.ts`**

| English | German |
| ------- | ------ |
| Select  | Wählen |
| Change  | Ändern |

**`src/ui/Hud.ts`**

| English             | German              |
| ------------------- | ------------------- |
| Open                | Öffnen              |
| Read                | Lesen               |
| Rest                | Ruhen               |
| Feed the fire       | Feuer füttern       |
| Right click: ‹verb› | Rechtsklick: ‹verb› |
| Place: ‹verb›       | Setzen: ‹verb›      |

**`src/ui/InventoryScreen.ts`**

| English                                                                             | German                                                                                              |
| ----------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| Items                                                                               | Gegenstände                                                                                         |
| Crafting                                                                            | Herstellen                                                                                          |
| Slot ‹n›                                                                            | Platz ‹n›                                                                                           |
| Choose a slot, then another slot to move its items there. The bin throws them away. | Wähle einen Platz, dann einen zweiten, um den Inhalt dorthin zu legen. Der Mülleimer wirft ihn weg. |
| Choose a block to put it into the selected slot of the bar.                         | Wähle einen Block, um ihn auf den gewählten Platz der Leiste zu legen.                              |
| Blocks                                                                              | Blöcke                                                                                              |
| No crafting in Creative: every block is in the palette.                             | In Kreativ gibt es kein Herstellen: Alle Blöcke sind in der Auswahl.                                |
| Tasks belong to Adventure worlds.                                                   | Aufgaben gibt es nur in Abenteuer-Welten.                                                           |
| Bin                                                                                 | Mülleimer                                                                                           |

**`src/ui/JoinSection.ts`**

| English                                                                     | German                                                                    |
| --------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| No open worlds right now.                                                   | Gerade keine offenen Welten.                                              |
| No room list on this server. Use a room code.                               | Dieser Server hat keine Raumliste. Nimm einen Raumcode.                   |
| Could not reach the connection service. Is this device on the home network? | Der Verbindungsdienst ist nicht erreichbar. Ist dieses Gerät im Heimnetz? |
| Join                                                                        | Mitspielen                                                                |
| Join ‹name›                                                                 | Mitspielen: ‹name›                                                        |
| Join world ‹code›                                                           | Mitspielen in Welt ‹code›                                                 |
| Join a world                                                                | Mitspielen                                                                |
| Open worlds at home                                                         | Offene Welten im Heimnetz                                                 |
| Code                                                                        | Code                                                                      |
| Looking for open worlds…                                                    | Suche offene Welten …                                                     |

**`src/ui/MapTab.ts`**

| English              | German                               |
| -------------------- | ------------------------------------ |
| Map · Locked         | Karte · Gesperrt                     |
| Zoom out             | Herauszoomen                         |
| Zoom in              | Hineinzoomen                         |
| ‹n› boxes (1 box)    | (n === 1 ? '1 Fläche' : ‹n› Flächen) |
| ‹row› · always shown | ‹row› · immer sichtbar               |

**`src/ui/NetTestScreen.ts`**

| English                                      | German                                               |
| -------------------------------------------- | ---------------------------------------------------- |
| Unreachable                                  | Nicht erreichbar                                     |
| Connect to ‹code›                            | Verbinden mit ‹code›                                 |
| Network test                                 | Netzwerktest                                         |
| Build                                        | Version                                              |
| Multiplayer                                  | Mehrspieler                                          |
| Signaling host                               | Verbindungsserver                                    |
| ICE servers                                  | ICE-Server                                           |
| Signaling                                    | Verbindung zum Server                                |
| Discovery                                    | Raumliste                                            |
| Your test code                               | Dein Testcode                                        |
| Others testing now                           | Andere, die gerade testen                            |
| Connection                                   | Verbindung                                           |
| Candidate pair                               | Kandidatenpaar                                       |
| Round trip                                   | Laufzeit                                             |
| Throughput                                   | Durchsatz                                            |
| Other device                                 | Anderes Gerät                                        |
| Copy result                                  | Ergebnis kopieren                                    |
| Available                                    | Verfügbar                                            |
| Not available in this build                  | In dieser Version nicht                              |
| None                                         | Keine                                                |
| None (STUN off)                              | Keine (STUN aus)                                     |
| Connecting…                                  | Verbinde …                                           |
| Connected                                    | Verbunden                                            |
| Lost, reconnecting…                          | Abgebrochen, neuer Versuch …                         |
| On                                           | An                                                   |
| Off                                          | Aus                                                  |
| Use STUN: on                                 | STUN benutzen: an                                    |
| Use STUN: off                                | STUN benutzen: aus                                   |
| Not listed: discovery is off on this server. | Nicht aufgeführt: Dieser Server hat keine Raumliste. |
| Nobody else right now.                       | Gerade niemand sonst.                                |
| Connect                                      | Verbinden                                            |
| Copying is not allowed here.                 | Kopieren ist hier nicht erlaubt.                     |
| Copied                                       | Kopiert                                              |

**`src/ui/PauseScreen.ts`**

| English                                      | German                                                     |
| -------------------------------------------- | ---------------------------------------------------------- |
| English                                      | Deutsch                                                    |
| Small                                        | Klein                                                      |
| Medium                                       | Mittel                                                     |
| Large                                        | Groß                                                       |
| ‹n› chunks                                   | ‹n› Chunks                                                 |
| ‹n› blocks                                   | ‹n› Blöcke                                                 |
| Copy link to this world                      | Link zu dieser Welt kopieren                               |
| Fullscreen                                   | Vollbild                                                   |
| Back to worlds                               | Zurück zu den Welten                                       |
| Click to play                                | Klicken zum Spielen                                        |
| Tap to play                                  | Tippen zum Spielen                                         |
| Press A to play                              | A drücken zum Spielen                                      |
| Click to continue                            | Klicken zum Weiterspielen                                  |
| Tap to continue                              | Tippen zum Weiterspielen                                   |
| Press A to continue                          | A drücken zum Weiterspielen                                |
| Saving failed. Free up storage space.        | Speichern fehlgeschlagen. Bitte Speicherplatz frei machen. |
| Press a button on the controller to use it   | Zum Benutzen eine Taste am Controller drücken              |
| Network test                                 | Netzwerktest                                               |
| Controls                                     | Steuerung                                                  |
| Render distance                              | Sichtweite                                                 |
| Mouse sensitivity                            | Mausgefühl                                                 |
| Touch sensitivity                            | Touchgefühl                                                |
| Field of view                                | Blickfeld                                                  |
| Brightness                                   | Helligkeit                                                 |
| Controller sensitivity                       | Controllergefühl                                           |
| Radar circle size                            | Radargröße                                                 |
| Radar circle zoom                            | Radarzoom                                                  |
| Map symbol size                              | Kartensymbole                                              |
| Invert controller look                       | Controllerblick umkehren                                   |
| Collide with leaves                          | Laub ist fest                                              |
| Radar circle                                 | Radarkreis                                                 |
| Developer tools                              | Entwicklertools                                            |
| World                                        | Welt                                                       |
| Seed:                                        | Startwert:                                                 |
| Link to this world                           | Link zu dieser Welt                                        |
| Leave world                                  | Welt verlassen                                             |
| Save and back to worlds                      | Speichern und zu den Welten                                |
| Fullscreen is not available in this browser. | Vollbild gibt es in diesem Browser nicht.                  |
| Exit fullscreen                              | Vollbild beenden                                           |
| Link copied                                  | Link kopiert                                               |
| Press Ctrl+C to copy                         | Zum Kopieren Strg+C drücken                                |

**`src/ui/PlayerSection.ts`**

| English      | German           |
| ------------ | ---------------- |
| Look: ‹name› | Aussehen: ‹name› |
| Your player  | Deine Figur      |
| Look         | Aussehen         |
| Automatic    | Auto             |

**`src/ui/RecipeList.ts`**

| English                  | German                     |
| ------------------------ | -------------------------- |
| Needs a workbench nearby | Werkbank in der Nähe nötig |
| Needs a furnace nearby   | Ofen in der Nähe nötig     |
| Craft ‹item›             | Herstellen: ‹item›         |
| Task                     | Aufgabe                    |

**`src/ui/RoomPanel.ts`**

| English                                                                                                      | German                                                                                                                            |
| ------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------- |
| The world closes for everyone if this screen locks or you switch apps. A computer is the more reliable host. | Die Welt schließt sich für alle, wenn dieser Bildschirm sperrt oder du die App wechselst. Ein Computer ist der bessere Gastgeber. |
| Playing together                                                                                             | Zusammen spielen                                                                                                                  |
| Open to others                                                                                               | Für andere öffnen                                                                                                                 |
| Room code                                                                                                    | Raumcode                                                                                                                          |
| Players                                                                                                      | Spieler                                                                                                                           |
| (host)                                                                                                       | (Gastgeber)                                                                                                                       |
| (you)                                                                                                        | (du)                                                                                                                              |
| (resting)                                                                                                    | (ruht)                                                                                                                            |
| Copy join link                                                                                               | Link zum Mitspielen kopieren                                                                                                      |
| Close to others                                                                                              | Für andere schließen                                                                                                              |

**`src/ui/SignPanel.ts`**

| English         | German           |
| --------------- | ---------------- |
| The newest word | Das neueste Wort |
| Turn the page   | Umblättern       |

**`src/ui/SplitChoice.ts`**

| English                      | German                               |
| ---------------------------- | ------------------------------------ |
| The stack has changed        | Der Stapel hat sich geändert         |
| Another item is in that slot | Auf diesem Platz liegt etwas anderes |
| That stack is full           | Dieser Stapel ist voll               |
| Split                        | Teilen                               |

**`src/ui/SplitPicker.ts`**

| English           | German             |
| ----------------- | ------------------ |
| ‹chosen› of ‹all› | ‹chosen› von ‹all› |
| Half              | Hälfte             |
| All               | Alle               |
| Choose slot       | Platz wählen       |
| Less              | Weniger            |
| More              | Mehr               |

**`src/ui/TargetFrame.ts`**

| English  | German  |
| -------- | ------- |
| Defeated | Besiegt |

**`src/ui/TasksTab.ts`**

| English | German   |
| ------- | -------- |
| Ending  | Das Ende |
| Tracked | Verfolgt |

**`src/ui/TouchHud.ts`**

| English                                 | German                                 |
| --------------------------------------- | -------------------------------------- |
| Menu                                    | Menü                                   |
| Fly                                     | Fliegen                                |
| Up                                      | Hoch                                   |
| Down                                    | Runter                                 |
| Break                                   | Abbauen                                |
| Place                                   | Setzen                                 |
| Please rotate your device to landscape. | Bitte drehe dein Gerät ins Querformat. |

**`src/ui/TrashConfirm.ts`**

| English            | German            |
| ------------------ | ----------------- |
| Throw away ‹what›? | ‹what› wegwerfen? |
| Throw away         | Wegwerfen         |

**`src/ui/WorldMenu.ts`**

| English                                                       | German                                                             |
| ------------------------------------------------------------- | ------------------------------------------------------------------ |
| Story updated – restart needed                                | Geschichte geändert – Neustart nötig                               |
| Adventure: gather, craft and follow the task book.            | Abenteuer: sammeln, herstellen, dem Aufgabenbuch folgen.           |
| All blocks, instant breaking, flying.                         | Alle Blöcke, sofort abbauen, fliegen.                              |
| No trees only in Creative: Adventure needs wood.              | „Keine“ nur in Kreativ: Abenteuer braucht Holz.                    |
| This device                                                   | Dieses Gerät                                                       |
| Pi                                                            | Pi                                                                 |
| Worlds are saved in this browser, on this device only.        | Welten werden in diesem Browser gespeichert, nur auf diesem Gerät. |
| Story · ‹name›                                                | Geschichte · ‹name›                                                |
| Unnamed world                                                 | Welt ohne Namen                                                    |
| Worlds                                                        | Welten                                                             |
| New world                                                     | Neue Welt                                                          |
| Delete                                                        | Löschen                                                            |
| Story                                                         | Geschichte                                                         |
| Start                                                         | Starten                                                            |
| Seed                                                          | Startwert                                                          |
| Random                                                        | Zufall                                                             |
| Mode                                                          | Modus                                                              |
| Game mode                                                     | Spielmodus                                                         |
| Terrain                                                       | Gelände                                                            |
| Trees                                                         | Bäume                                                              |
| Create and play                                               | Erstellen und spielen                                              |
| Delete this world for ever?                                   | Diese Welt für immer löschen?                                      |
| The story was updated. Restart this world from the beginning? | Die Geschichte wurde geändert. Diese Welt von vorn beginnen?       |
| Restart                                                       | Neu starten                                                        |
| Saved on                                                      | Gespeichert auf                                                    |
| Saved by a newer version                                      | Von einer neueren Version gespeichert                              |
| Damaged                                                       | Beschädigt                                                         |

**`src/ui/controlLines.ts`**

| English                                  | German                                       |
| ---------------------------------------- | -------------------------------------------- |
| Mouse                                    | Maus                                         |
| Look around                              | Umsehen                                      |
| W A S D                                  | W A S D                                      |
| Move                                     | Gehen                                        |
| Space                                    | Leertaste                                    |
| Jump / swim up / fly up                  | Springen / auftauchen / steigen              |
| Jump / swim up                           | Springen / auftauchen                        |
| Shift                                    | Umschalt                                     |
| Sprint                                   | Sprinten                                     |
| F                                        | F                                            |
| Toggle fly mode                          | Fliegen an / aus                             |
| C                                        | C                                            |
| Fly down                                 | Sinken                                       |
| Left click                               | Linksklick                                   |
| Break block                              | Block abbauen                                |
| Right click                              | Rechtsklick                                  |
| Place block                              | Block setzen                                 |
| 1–9, wheel                               | 1–9, Mausrad                                 |
| Select block                             | Block wählen                                 |
| E                                        | E                                            |
| M                                        | M                                            |
| Z                                        | Z                                            |
| Radar zoom                               | Radarzoom                                    |
| F3                                       | F3                                           |
| Esc                                      | Esc                                          |
| Pause                                    | Pause                                        |
| Left thumb                               | Linker Daumen                                |
| Move with the stick (push far to sprint) | Mit dem Stick gehen (weit drücken: sprinten) |
| Drag right side                          | Rechts wischen                               |
| Break / Place                            | Abbauen / Setzen                             |
| Break or place a block at the crosshair  | Block am Fadenkreuz abbauen oder setzen      |
| Up                                       | Hoch                                         |
| Down                                     | Runter                                       |
| Fly                                      | Fliegen                                      |
| Block bar                                | Blockleiste                                  |
| Tap a block to select it                 | Block antippen, um ihn zu wählen             |
| Bag                                      | Tasche                                       |
| Open the inventory                       | Inventar öffnen                              |
| Radar                                    | Radar                                        |
| Tap it to open the map                   | Antippen öffnet die Karte                    |
| Menu                                     | Menü                                         |
| Pause and open this menu                 | Pause und dieses Menü                        |
| Sprint (until the stick is let go)       | Sprinten (bis der Stick losgelassen wird)    |
| Select block (also the D-pad)            | Block wählen (auch das Steuerkreuz)          |

**`src/ui/padGlyphs.ts`**

| English              | German                       |
| -------------------- | ---------------------------- |
| Left stick           | Linker Stick                 |
| Right stick          | Rechter Stick                |
| Left stick click     | Linker Stick gedrückt        |
| Right stick click    | Rechter Stick gedrückt       |
| D-pad                | Steuerkreuz                  |
| D-pad up             | Steuerkreuz hoch             |
| D-pad down           | Steuerkreuz runter           |
| D-pad left           | Steuerkreuz links            |
| D-pad right          | Steuerkreuz rechts           |
| D-pad left and right | Steuerkreuz links und rechts |
| D-pad up and down    | Steuerkreuz hoch und runter  |
| Start                | Start                        |
| Select               | Select                       |

**`src/world/blocks.ts`**

| English               | German                |
| --------------------- | --------------------- |
| Air                   | Luft                  |
| Grass                 | Gras                  |
| Dirt                  | Erde                  |
| Stone                 | Stein                 |
| Sand                  | Sand                  |
| Log                   | Stamm                 |
| Leaves                | Laub                  |
| Planks                | Bretter               |
| Bricks                | Ziegel                |
| Glass                 | Glas                  |
| Water                 | Wasser                |
| Bedrock               | Grundgestein          |
| Coal ore              | Kohleerz              |
| Iron ore              | Eisenerz              |
| Clay                  | Ton                   |
| Workbench             | Werkbank              |
| Furnace               | Ofen                  |
| Stone bricks          | Steinziegel           |
| Iron block            | Eisenblock            |
| Torch                 | Fackel                |
| Chest                 | Truhe                 |
| Tuft block            | Flaumblock            |
| Heartwood block       | Herzholzblock         |
| Wardstone             | Wachstein             |
| Wardstone bricks      | Wachsteinziegel       |
| Glowing wardstone     | Leuchtender Wachstein |
| Inscribed stone       | Beschriebener Stein   |
| Sign board            | Schild                |
| Emberglass            | Glutglas              |
| Campfire              | Lagerfeuer            |
| Stone plate           | Steinplatte           |
| Slate                 | Schiefertafel         |
| Keepers' lamp         | Hüterlampe            |
| Burning keepers' lamp | Brennende Hüterlampe  |

**`src/world/generation/worldOptions.ts`**

| English      | German             |
| ------------ | ------------------ |
| Flat         | Flach              |
| Balanced     | Mittel             |
| Hilly        | Hügelig            |
| No trees     | Keine Bäume        |
| Few trees    | Wenig Bäume        |
| Normal trees | Normal viele Bäume |
| Many trees   | Viele Bäume        |
| None         | Keine              |
| Few          | Wenig              |
| Normal       | Normal             |
| Many         | Viele              |
| Classic      | Klassisch          |
| Caves        | Höhlen             |
| Loot         | Beute              |
