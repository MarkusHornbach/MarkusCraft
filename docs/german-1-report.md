# German 1 report: the German of Story 3, written anew

Branch `claude/pensive-lamport-8enu3s`, from `213b97e`. No plan file: the owner's starting prompt was the plan. The nightly at the start
(issue "Nightly status", #70) was green for `213b97e`.

**Spoilers:** the clue table and the last section tell the first half of Story 3. The 12 text pairs right below do not go past the inner door.

## In short

- Every German text of Story 3 and its trial was written anew, voice by voice; the English was only the list of what has to be told.
- The names of the game are German everywhere: creatures, places, the key, also in the help, Adventure and Story 2.
- `docs/german-style.md` is the guide for German texts: the one rule, voices, names, bad and good examples.
- Fresh readers gave every voice 4 or more of 5 in the third round, and found every clue from the German alone.
- Worlds go on: story version, save format, ids, flags and English texts are the same.

## Fifteen texts, old and new

How to see them: a device with a German browser shows them by itself; otherwise the settings, "Language / Sprache", or `?lang=de` behind the
address. A world begun before goes on and shows the new texts at once.

| Voice         | Where in the game                               | Old                                                                                                                                                                                                                                                                                                 | New                                                                                                                                                                                                                                                                                                                                           |
| ------------- | ----------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Writer        | slate on top of the first hill                  | Du stehst auf dem Brow. Ich zähle deine Schritte auf dem Gipfelstein. Wo zwei Lampen auf einem Tor brennen: die Old Works. Sie sind mein. Wo eine Lampe unter einem großen Baum brennt: eine Kiste der Hüter. Nimm, was darin ist. Was um ein Ding herum steht, spüre ich nicht. Über der Erde nie. | Du bist auf der Kuppe, ich zähle deine Schritte auf dem Stein ganz oben. Zwei Lampen auf einem Tor, das ist das Alte Werk, und es gehört mir. Unter einem großen Baum brennt noch eine Lampe, ganz allein. Dort steht eine Kiste der Hüter. Nimm, was darin ist. Ob dort etwas wartet, spüre ich nicht. Über der Erde spüre ich so etwas nie. |
| Merrin        | stone at the Old Oak                            | Drei Snarlstumps hüten die Eiche. Nicht mit einem Stock. Nicht mit einer Spitzhacke. Solange einer von ihnen steht, halten die Wurzeln die Tür zu.                                                                                                                                                  | Drei Knurrstümpfe hocken um die Eiche und lassen keinen an die Tür. Komm ihnen nicht mit einem Stock. Auch nicht mit einer Spitzhacke. Solange noch einer steht, geben die Wurzeln die Tür nicht frei.                                                                                                                                        |
| Merrin        | stone in the bunkhouse of the Works             | Einst waren wir neun, dann sechs. Sechs schliefen hier. Eines Nachts ging die Lampe aus. Am Morgen waren fünf Betten leer und nichts war zerbrochen. Es zerbricht keine Dinge. Es nimmt, was im Dunkeln liegt. Im sechsten Bett lag ich. M.                                                         | Wir waren einmal neun, dann sechs. Zu sechst haben wir hier geschlafen. Eines Nachts ging die Lampe aus. Am Morgen waren fünf Betten leer, und nichts war zerbrochen. Es macht nichts kaputt. Es nimmt sich, was im Dunkeln liegt. Das sechste Bett war meins. M.                                                                             |
| Writer        | slate in the same bunkhouse                     | Fünf Hüter. Ich erinnere mich an ihre Füße auf der Treppe. Eines Nachts kamen sie im Dunkeln zu mir herunter. Ich rief sie nicht. Ich schickte sie nicht zurück. Sie antworten nicht mehr.                                                                                                          | Fünf Hüter. An ihre Füße auf der Treppe erinnere ich mich gut. Eines Nachts kamen sie im Dunkeln zu mir herunter. Gerufen habe ich sie nicht. Zurückgeschickt habe ich sie auch nicht. Sie antworten nicht mehr.                                                                                                                              |
| Merrin        | stone at the small door of the bunkhouse        | Die kleine Tür öffnet sich, wenn ihre Lampe brennt. Lass die Lampe hinter dir brennen. Wir taten es nicht. M.                                                                                                                                                                                       | Die kleine Tür geht auf, wenn ihre Lampe brennt. Lass sie brennen, wenn du gehst. Wir haben sie ausgehen lassen. M.                                                                                                                                                                                                                           |
| Merrin        | stone at the inner door                         | Diese Tür öffnet sich nur für Hüter. Ein Hüter hat ein Dach und einen Ofen. Er hat eine Truhe und eine Hüterlampe. Das alte Haus am Ufer sagt es der Tür. Drei Lampen brennen im Old Cut unter dem Kran, für niemanden. M.                                                                          | Diese Tür geht nur für Hüter auf. Ein Hüter hat ein Dach über dem Kopf, einen Ofen, eine Truhe und eine Hüterlampe. Ob du das alles hast, sagt ihr das alte Haus am Ufer. In der Alten Grube, unter dem Kran, brennen drei Lampen für niemanden. M.                                                                                           |
| Narrator      | world menu, "Geschichte", the card of the story | Jemand schreibt dir. Wer es ist, hast du nie gesehen.                                                                                                                                                                                                                                               | Jemand schreibt dir. Gesehen hast du ihn noch nie.                                                                                                                                                                                                                                                                                            |
| Narrator      | page that opens over a new world                | Sand und eine kalte Feuerschale, daneben eine Tafel mit frischen Worten. Jemand weiß, dass du hier bist.                                                                                                                                                                                            | Sand unter dir, daneben eine kalte Feuerschale und eine Tafel mit frischer Schrift. Jemand weiß, dass du hier bist.                                                                                                                                                                                                                           |
| Narrator      | page at the start of chapter 2                  | Der Writer kann nicht zu dir kommen. Du sollst zu ihm kommen, wenn du stark genug bist. Sieh dich zuerst um.                                                                                                                                                                                        | Der Schreiber kann nicht zu dir kommen. Also sollst du zu ihm, sobald du stark genug bist. Aber erst einmal liegt ein ganzes Tal vor dir. Sieh dich um.                                                                                                                                                                                       |
| Narrator      | page at the start of chapter 4                  | Die Tür hinter den fünf Betten öffnet sich nur für Hüter. Sie will ein Dach und eine Lampe am alten Haus beim Ufer. Das Land steht dir offen: Lass dir Zeit.                                                                                                                                        | Hinter den fünf Betten ist eine Tür, die nur Hüter durchlässt. Zeig ihr, dass du einer bist: mit einem Dach und einer Lampe für das alte Haus am Ufer. Du kannst gehen, wohin du willst. Lass dir Zeit.                                                                                                                                       |
| Hint / notice | notice after dying with food in the bag         | Der Writer holte dich zurück. Dein Essen ist weg, in einer Truhe ist es sicher.                                                                                                                                                                                                                     | Der Schreiber hat dich zurückgeholt. Dein Essen ist weg. In einer Truhe wäre es sicher gewesen.                                                                                                                                                                                                                                               |
| Hint / notice | notice when you walk out of a closed fight      | Gehst du weg, stehen alle wieder auf. Besiege sie in einem Zug.                                                                                                                                                                                                                                     | Gehst du weg, stehen alle wieder auf. Besiege sie in einem Anlauf.                                                                                                                                                                                                                                                                            |

Three more, from the vault onwards, stand at the end under a spoiler heading.

## What was built

- **Texts:** all German of `src/story/story3/`, also the texts put together while playing (what the house still misses, where light is
  missing). Names only: `src/story/story2/`, `src/items/items.ts`, `src/progress/tables.ts`, `src/story/testStories.ts`.
- **Names in code:** a species' `label` and the radar's `layerLabel` are `HelpText`, so target frame, map tab and map labels follow "signs and
  help" like the texts that mention them.
- **The German rule** (`plainTextIssues(text, 'de')`): 22 words and 4 commas a sentence, lower-case words up to 16 letters, capitalized ones up to
  20 (before: 15 words and one comma). "Sie" after a colon counts as "they". English is untouched.
- **The guard:** `src/text/germanNames.test.ts` looks for every English name of the table in all German texts of the game.
- **Room:** with German help a long notice breaks into two rows instead of being cut, and by touch it stands left of the buttons
  (`src/ui/ui.css`). `expectStoryFits` (`e2e/german.ts`) checks both for every notice.

## Acceptance criteria

| AC  | Result | Where                                                                                                                                                                                      |
| --- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | met    | `src/text/germanNames.test.ts`                                                                                                                                                             |
| 2   | met    | "The readers"; the small fixes made after the third round were not marked again                                                                                                            |
| 3   | met    | "The clues"                                                                                                                                                                                |
| 4   | met    | third comparer: nothing serious in 187 pairs; kept deviations below                                                                                                                        |
| 5   | met    | `e2e/german.spec.ts` (trial, Story 2, Story 3; mouse 960 × 540, touch 640 × 360); longest texts looked at                                                                                  |
| 6   | met    | all 306 English texts, places and ids compared with `main`: equal; a world saved by the build of `main` opened by this one, same version and flags; the save tests are unchanged and green |
| 7   | met    | the pairs above and at the end                                                                                                                                                             |

## The readers

Nine sub-agents, three a round, each new and without the English (the comparer excepted), the earlier versions or the wanted mark.

| Mark of the editor | Writer | Merrin | Narrator | Hints and notices | Titles |
| ------------------ | ------ | ------ | -------- | ----------------- | ------ |
| Round 1            | 4      | 4.5    | 4        | **3.5**           | 4.5    |
| Round 2            | 4      | 4.5    | 4        | **3.5**           | 4.5    |
| Round 3            | 4.5    | 4.5    | 4        | 4                 | 4.5    |

- **Below 4:** only hints and notices, in rounds 1 and 2; both times they were written again.
- **The third editor:** "Die Texte lesen sich wie auf Deutsch gedacht, und die vier Stimmen sind ohne Etikett zu unterscheiden. Es gibt keine
  Rechtschreib- oder Beugungsfehler."
- **The comparer:** round 1 one serious finding (the well stone gave away that the count lies in the ground) and 16 small ones; rounds 2 and 3
  none serious, 12 small ones each.
- **After the third round** 40 texts got small fixes from its remarks (a half sentence, an unclear "which gate"). No further reader
  round was allowed; the independent reviewer of the pull request compared these with the English: no blocker, 3 minor findings and 8 nits,
  all taken over (among them seven sentences and two more tests).

## The clues

The player answered 48 questions from the German alone; in round 3 all of them. "Without hints" means signs and notices only.

| Clue                            | The German words that carry it                                                                         | Found                                     |
| ------------------------------- | ------------------------------------------------------------------------------------------------------ | ----------------------------------------- |
| The bowl wants wood             | "Neben dir im Boden ist eine Schale. Gib ihr Holz, dann brennt sie."                                   | yes                                       |
| Stone, then the hill            | "er liegt gleich unter dem Gras. Dann steig auf den Hügel hinter dir"                                  | yes                                       |
| Food is safe in a chest         | "Essen in der Kiste behältst du."                                                                      | yes                                       |
| The oak's door                  | "Solange noch einer steht, geben die Wurzeln die Tür nicht frei."                                      | yes                                       |
| Where the morning count lies    | "wo wir alle jeden Morgen drübergelaufen sind. Wer auf seinem Platz stand, dessen Lampe brannte."      | without hints half guessed, with them yes |
| A block will do on a plate      | "Ein Fuß auf einer Platte. Oder ein Stein? Für mich fühlt sich beides gleich an."                      | yes                                       |
| Which way round the count is    | "Der Eisenpfosten dort steht an derselben Ecke wie der im Hof."                                        | yes, worked out                           |
| The way under the Cleft         | "Das letzte Stück ist vor langer Zeit abgestürzt. Seitdem sind die Hüter unten herum gegangen."        | yes                                       |
| Fire below only in bowls        | "Da unten hält sich Feuer nur in den Schalen."                                                         | yes                                       |
| What opens the inner door       | "ein Dach über dem Kopf, einen Ofen, eine Truhe und eine Hüterlampe", "sagt ihr das alte Haus am Ufer" | yes                                       |
| The keepers' lamps              | "In der Alten Grube, unter dem Kran", "Grab, wo du willst."                                            | yes                                       |
| What the levers say             | "Steht ein Hebel oben, dann sagt er: Diese Werkstatt ist noch warm."                                   | yes                                       |
| The glassmakers' oven is warm   | "ist der Schornstein eingestürzt. Die Glasmacher haben weitergearbeitet."                              | yes                                       |
| The eye and the eighth stone    | "Mein Auge sitzt in der Rückwand dieser Kammer.", "Mein Auge sieht sieben. Der achte ist von mir."     | yes                                       |
| The stair                       | "Meine Treppe beginnt unter der Platte neben diesem Stein."                                            | yes                                       |
| Light keeps the small ones away | "Sie stehen dort, wo es dunkel ist.", "In deinem Licht ist keiner stehen geblieben."                   | yes                                       |
| Where a torch is missing        | "Benutz dann die Schale: Sie sagt dir, wo noch eine fehlt."                                            | yes                                       |

**As in English:** the hint says torches at eight steps, the bowl may name a dark place at twelve. The player stumbled over it; the numbers belong to
the game, not to the language.

## Decisions and deviations

- **Names I found or changed** (the whole table: `docs/german-style.md`): der Unterkeller (Undercroft), der Tiefschacht (Delve), der Vorhof (Gate
  Court), die Dämmertür, die Riegelkammer, die Lange Strecke, die Alte Eiche, die Acht Steine, das Dornenherz. The story is "Die zweite
  Handschrift": "Hand" alone does not mean writing in German. In Story 2 a beacon is "das Licht": Wiesenlicht, Gratlicht, das Ferne Licht.
- **Karn Tor stays** and has no article ("der Berg Karn Tor"), because "der Tor" is a fool and "das Tor" a gate.
- **Names follow "signs and help"**, not the interface: with an English interface and German help the target frame says "Knurrstumpf", as the
  signs do.
- **Two rows for notices** only with German help; the English screen is as it was.
- **`CLAUDE.md`:** the row of Chain 1 moved to `docs/architecture.md` to make room for the pointer to the guide.

**Differences from the English kept on purpose:**

- Merrin says "was dir schreibt", "das, was schreibt" and then "es", also where the English says "the Writer". It is colder, and it is how Merrin sees it.
- The stone at the stair says "Das andere auch nicht" for the thing that is not named yet.
- The list of what the house misses begins with "Ich habe nachgezählt": the Writer counts.
- "Wieder und wieder" (last slate of the shore), "Ein Stück ins Feuer" (stone about heartwood), "Darin habe ich mehr Übung als du" (court slate), "So eine habe
  ich lange nicht mehr gezählt", "Den darfst du wegnehmen" (ring stone): the same facts, said the way German says them.
- The walk slate loses the double sense of "went under": German has no word that does both without giving it away.

## Tests for real devices

None added. No decision waits for one.

## Known issues

- A notice of two rows by touch covers a strip above the hearts for its few seconds.
- The general help, the menus, Adventure and the texts of Story 2 still have their old German, except the names.

## For the Pi side

Nothing.

## Suggestions

- **German 2:** help, menus, Adventure and Story 2 by the same guide, one voice at a time.
- Write the German of the second half of Story 3 from the storybook, not from the finished English.

## Spoilers: three texts from the vault onwards

| Voice    | Where in the game                        | Old                                                                                                                                                                                                                                                                                 | New                                                                                                                                                                                                                                                                                                    |
| -------- | ---------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Merrin   | stone in the vault                       | Der Schlüssel ist nicht hier. Ich habe ihn genommen. Der Writer spürt Platten, Hebel und Lampen. Er sieht nicht. Darum habe ich den Schlüssel nur für Augen versteckt. Mein Auge ist in der hinteren Wand dieses Raums. Öffne die Tür unter dem Karn Tor nicht. Er schreibt gut. M. | Der Schlüssel ist nicht hier. Ich habe ihn genommen. Was dir da schreibt, spürt Platten, Hebel und Lampen, aber es sieht nicht. Also habe ich ihn dort versteckt, wo nur Augen ihn finden. Mein Auge sitzt in der Rückwand dieser Kammer. Lass die Tür unter dem Berg Karn Tor zu. Es schreibt gut. M. |
| Merrin   | first stone in the cellar under the ring | Du hast Augen, also bist du nicht der Writer. Hier ist der Schlüssel. Ich bitte dich: Benutze ihn nicht. Wenn du musst, dann nicht jetzt. Die Hall da unten ist dunkel. Sie sind schnell, und eine Klinge aus Stein braucht zwei Schnitte.                                          | Du hast Augen. Dann bist du nicht das, was schreibt. Hier ist der Schlüssel. Ich bitte dich, benutz ihn nicht. Und wenn du es doch tust, dann nicht jetzt. Die Halle da unten ist dunkel, und die darin sind schnell. Mit einer Klinge aus Stein brauchst du für jeden zwei Hiebe.                     |
| Narrator | page after the first night with visitors | Die Nacht ist vorbei, und dein Haus steht. Du hast einen Schlüssel, ein Dach und zwei Stimmen. Eine von ihnen will, dass du kommst. Du wirst wissen, wann. Bis dahin gehört das Tal dir.                                                                                            | Die Nacht ist vorbei, und dein Haus steht noch. Du hast einen Schlüssel, ein Dach über dem Kopf und zwei Stimmen im Ohr. Eine davon will, dass du kommst. Du wirst schon merken, wann es so weit ist. Bis dahin gehört das Tal dir.                                                                    |
