# The German of the game

For every German text a player reads (German 1). It says how the German sounds and what things are called. How texts work in
code: `docs/language-details.md`; limits of space, clues, checks: `docs/story-kit.md`.

## The one rule

**Do not translate. Know what the text has to tell, put the English away, and write it new.** Then compare the facts, not the sentences.

- **Free:** order, joining and splitting sentences, idioms, what is left to be understood.
- **Not free:** events, places, sounds, promises, warnings; numbers, directions, amounts, materials, riddle words; who knows what. Nothing
  is told earlier than in English, nothing is named that the player would look for in vain.
- **Read it aloud**, a whole voice in one go. What stumbles is wrong, also when every word is right.
- Spoken German of today: "war", "ist gegangen", "kaputt", "Benutz", "Stell". Perfect tense for what someone tells about themselves ("Ich habe ihn
  genommen"), not "ich nahm ihn". No "einst", "hüten", "darum", "sodann", no genitive where people say "von".
- **Address:** "du", never "Sie". Buttons, menus and task labels in the infinitive ("32 Stämme abbauen"), everything that speaks to the player in the
  imperative ("Zünde die Lampe an").
- **Limits** (`plainTextIssues(text, 'de')`): a sentence at most 22 words and 4 commas; a lower-case word 16 letters, a capitalized one 20 unless
  hyphenated. They are the ceiling for the one long sentence that needs it, not a target.

| Not so (the old text)                                                                         | But so                                                                                                                     | Why                                                          |
| --------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| Danke mir noch nicht. Bald wird es Nacht. Die Schale im Boden neben dir brennt, wenn du ihr … | … aber heb dir deinen Dank noch auf. Bald ist es Nacht. Neben dir im Boden ist eine Schale. Gib ihr Holz, dann brennt sie. | a chain of main clauses is a list, not a voice               |
| Drei Snarlstumps hüten die Eiche. Nicht mit einem Stock. Nicht mit einer Spitzhacke.          | Drei Knurrstümpfe hocken um die Eiche und lassen keinen an die Tür. Komm ihnen nicht mit einem Stock.                      | English drops the verb; German needs one, and has a good one |
| Ich rief sie nicht. Ich schickte sie nicht zurück.                                            | Gerufen habe ich sie nicht. Zurückgeschickt habe ich sie auch nicht.                                                       | the weight stands first, and people speak in the perfect     |
| Darum habe ich den Schlüssel nur für Augen versteckt.                                         | Also habe ich ihn dort versteckt, wo nur Augen ihn finden.                                                                 | "for eyes only" word by word means nothing                   |
| Besiege sie in einem Zug.                                                                     | Besiege sie in einem Anlauf.                                                                                               | the idiom, not its words                                     |

## Voices

- **The Writer** ("der Schreiber"; slates, second pages): calm, polite, a little uncanny. It is blind: it feels weight, stone, plates and lamps, and it counts. It
  never says that it sees, never describes a colour or a face. Long, quiet sentences, then a short one that stops. It asks, it does not instruct: even a rule
  comes as something it noticed. It says "Kiste" for a chest, since it only feels a box. "Gut." is its praise.
- **Merrin** (words cut in stone, signed "M."): terse, sober, personal, dry. Cutting stone is work, so no word too many, no adjective for beauty; whole sentences all the same.
  "Wir" for the keepers. Merrin never says "der Schreiber" but "was dir schreibt", "das, was schreibt", and then "es".
- **The narrator** (menu, chapters, tasks, ending): close to the player, vivid, present tense, "du". Says what is there and what pulls you on, never what you feel. Calls
  the Writer "der Schreiber", "er".
- **Hints and notices:** as one friend tells another what to do. The verb first, one thing per sentence, the exact name of the thing, numbers in full. Clear before
  beautiful: no riddles, no mood that costs a second. A refusal says what is missing, not that something failed ("Die Feuerschale ist kalt. Leg erst einen Stamm hinein.").
  A notice is one line and read in passing.
- **Every voice may be funny,** none explains its joke.

## Names

Names are German, in every language of the interface: they follow "signs and help". A name must bend naturally (der Zählhof, im Zählhof, zum Zählhof), carry the hint the English one
carries, and be mistaken for no other place. A new name joins this table and `TRANSLATED` in `src/text/germanNames.test.ts` in the same pull request.

**They stay as they are:** Merrin, Lowfire, Fernhold, Wenmoor, the boat Lark ("die Lark"), the player's looks. **Karn Tor** is a mountain and has no article: "der Berg Karn
Tor", "unter Karn Tor", never "der Tor"; where a text names it for the first time, "Berg" stands with it. In a story, "das Tor" is a gate, never the mountain.

| English                             | German                                                                  |
| ----------------------------------- | ----------------------------------------------------------------------- |
| **Creatures**                       |                                                                         |
| Tufthop                             | der Flaumhopser, die Flaumhopser                                        |
| Bramblebuck                         | der Dornbock, die Dornböcke                                             |
| Snarlstump, also "stump"            | der Knurrstumpf, die Knurrstümpfe                                       |
| Cragkeeper                          | der Felswächter, die Felswächter                                        |
| Murkling                            | der Finsterling, die Finsterlinge                                       |
| **Story 3, first half**             |                                                                         |
| The Second Hand                     | Die zweite Handschrift (a hand that writes; "Hand" alone would lose it) |
| Writer                              | der Schreiber                                                           |
| Brow                                | die Kuppe                                                               |
| Old Works, the Works                | das Alte Werk, short das Werk                                           |
| Waygate                             | das Wegtor                                                              |
| Count Yard; the morning count       | der Zählhof; die Morgenzählung                                          |
| Lever House; the asking lever       | das Hebelhaus; der Fragehebel                                           |
| Lamp Walk                           | der Lampengang                                                          |
| Undercroft                          | der Unterkeller (not "Gewölbe": that is the vault, "das Gewölbe")       |
| Old Cut                             | die Alte Grube                                                          |
| Stone Seat                          | der Steinsitz                                                           |
| Tor Gate                            | das Bergtor                                                             |
| Old Oak                             | die Alte Eiche                                                          |
| Eight Stones                        | die Acht Steine                                                         |
| Delve                               | der Tiefschacht                                                         |
| Gate Court                          | der Vorhof                                                              |
| Hall, Quiet Hall                    | die Halle, die Stille Halle                                             |
| the Hall's middle room, its rows    | der mittlere Raum; der Weg, die Wege                                    |
| Long Gallery; Dusk Door             | die Lange Strecke; die Dämmertür                                        |
| the bars, the chamber behind them   | die Riegel, die Kammer                                                  |
| **Story 3, second half** (proposed) | free to change until a text uses them                                   |
| Bar Room                            | die Riegelkammer                                                        |
| Thorn Heart                         | das Dornenherz                                                          |
| **Story 2**                         |                                                                         |
| a Light; Meadow Light, Ridge Light  | das Licht, die Lichter; das Wiesenlicht, das Gratlicht                  |
| Far Light                           | das Ferne Licht (not "Fernlicht": that is a car's)                      |
| Thorn Grove, Cleft                  | der Dornenhain, die Kluft                                               |
| Warden (the player), Road Council   | der Burgwart, der Straßenrat                                            |

A creature or place in a compound takes a hyphen where it would grow too long ("Flaumhopser-Lager").

**Words that belong to them:** keeper "Hüter", bowl "Feuerschale" or "Schale", a lamp's cup "Lampenschale", works (the five) "Werkstatt", vault "Gewölbe", slate "Tafel", cut
stone "Stein", chest "Truhe" (the Writer: "Kiste"), log "Stamm", heartwood "Herzholz"; Story 2: hold "Burg", ledger "Chronik", adit "Stollen", hearth niche "Herdnische",
ridge "Bergrücken", crag "Felsen", the enemies "wardens" "Wächter".
Items, blocks and the words of the game: `docs/language-details.md`.

## Before a text goes in

1. A clue table first, where a text carries a riddle: the question, the English, the German words that answer it.
2. Three fresh readers who know nothing of the work: an editor (German only, marks each voice), a player (German only, answers the questions of the clue table), a comparer (both
   languages, facts only). The first round of German 1 found what the author no longer could: `docs/german-1-report.md`.
