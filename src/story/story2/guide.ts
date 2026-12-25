// Story 2's guidance texts (Guide 1c): chapter intros, task descriptions, three hint levels, the ending. Data only.
import type { Chapter, Task } from '../../progress/tables';
import type { HelpText } from '../../text/text';

type Hints = readonly [HelpText, HelpText, HelpText];

/** Polish 4b's start-sign hints, moved unchanged for the tasks Guide 1c did not rewrite. */
const MOVED_HINTS: Readonly<Record<number, Hints>> = {
  1001: [
    {
      en: 'Logs come from trees. Wood is the start of everything: planks, sticks, a bench.',
      de: 'Stämme kommen von Bäumen. Holz ist der Anfang von allem: Bretter, Stöcke und eine Werkbank.',
    },
    {
      en: 'Break tree trunks with your bare hand. Every log you collect counts, so keep going until you hold 32.',
      de: 'Baue Baumstämme mit der bloßen Hand ab. Jeder gesammelte Stamm zählt. Mach weiter, bis du 32 hast.',
    },
    {
      en: 'Trees stand all round Fernhold, on the grass outside its walls. Face a trunk, hold the break button on its lowest block, and collect the logs.',
      de: 'Rund um Fernhold stehen Bäume, draußen im Gras vor den Mauern. Ziele auf den untersten Block eines Stamms. Halte die Taste zum Abbauen und sammle die Stämme ein.',
    },
  ],
  1003: [
    { en: 'A pickaxe opens up stone.', de: 'Eine Spitzhacke erschließt dir den Stein.' },
    {
      en: 'A wooden pickaxe needs planks and sticks, and a bench within reach. Sticks are made from planks.',
      de: 'Eine Holzspitzhacke braucht Bretter und Stöcke und eine Werkbank in Reichweite. Stöcke macht man aus Brettern.',
    },
    {
      en: 'Stand next to your bench, press E for the inventory, then open the Crafting tab: make sticks first, then the wooden pickaxe.',
      de: 'Stell dich neben deine Werkbank und öffne mit E das Inventar. Öffne den Reiter „Herstellen“. Mach zuerst Stöcke, dann die Holzspitzhacke.',
    },
  ],
  1004: [
    {
      en: 'Stone lies under the grass and in the hills.',
      de: 'Stein liegt unter dem Gras und in den Hügeln.',
    },
    {
      en: 'Break grey stone with your pickaxe; by hand it yields nothing. You need 48 blocks.',
      de: 'Baue grauen Stein mit deiner Spitzhacke ab. Mit der Hand bekommst du nichts. Du brauchst 48 Blöcke.',
    },
    {
      en: 'Dig down a few blocks near the hold, or break bare grey rock on a hillside, until you hold 48 stone.',
      de: 'Grab nahe der Burg ein paar Blöcke tief. Oder baue an einem Hang blanken grauen Fels ab. Mach weiter, bis du 48 Stein hast.',
    },
  ],
  1035: [
    { en: 'A chest keeps your things safe.', de: 'Eine Truhe bewahrt deine Sachen sicher auf.' },
    {
      en: 'A chest is made from planks at a bench. Set it down, open it, and move stone into it.',
      de: 'Eine Truhe macht man an der Werkbank aus Brettern. Stell sie auf, öffne sie und leg Stein hinein.',
    },
    {
      en: 'Craft a chest from eight planks at the bench and place it in the hold. Open it with a right click and move 16 stone in; a double click moves a whole stack.',
      de: 'Mach an der Werkbank aus acht Brettern eine Truhe. Setz sie in die Burg und öffne sie mit einem Rechtsklick. Leg 16 Stein hinein. Ein Doppelklick bewegt einen ganzen Stapel.',
    },
  ],
  1005: [
    {
      en: 'Stone tools last longer and reach farther.',
      de: 'Steinwerkzeuge halten länger und schaffen mehr.',
    },
    {
      en: 'A stone pickaxe takes stone and sticks, made at a bench.',
      de: 'Eine Steinspitzhacke braucht Stein und Stöcke. Man macht sie an der Werkbank.',
    },
    {
      en: "Stand at Fernhold's bench, open the Crafting tab and make the stone pickaxe.",
      de: 'Stell dich in Fernhold an die Werkbank. Öffne den Reiter „Herstellen“ und mach die Steinspitzhacke.',
    },
  ],
  1006: [
    {
      en: 'The first Light stands out in the meadow.',
      de: 'Das erste Licht steht draußen auf der Wiese.',
    },
    {
      en: 'Your map shows a flag where the Meadow Light stands. Walk there until you arrive.',
      de: 'Deine Karte zeigt eine Flagge, wo das Wiesenlicht steht. Folge ihr, bis du davorstehst.',
    },
    {
      en: 'From Fernhold go north, a little east, about 160 blocks over open meadow. Look for a squat round tower with a broken stair, or follow the flag on the Map tab.',
      de: 'Geh von Fernhold nach Norden und ein wenig nach Osten. Nach etwa 160 Blöcken Wiese kommt ein gedrungener runder Turm. Seine Treppe ist kaputt. Oder folge der Flagge im Reiter „Karte“.',
    },
  ],
  1007: [
    { en: 'Tufthops graze the meadow.', de: 'Flaumhopser grasen auf der Wiese.' },
    {
      en: 'Tufthops are small animals. Strike them until they fall; three count.',
      de: 'Flaumhopser sind kleine Tiere. Schlag sie, bis sie umfallen. Drei genügen.',
    },
    {
      en: 'They graze on the grass around the Meadow Light, north of Fernhold. Walk up and strike; they hop away, so chase them in the open.',
      de: 'Sie grasen rund um das Wiesenlicht, nördlich von Fernhold. Geh hin und schlag zu. Sie hüpfen weg, also jage sie im offenen Gelände.',
    },
  ],
  1009: [
    { en: 'A blade helps in fights.', de: 'Eine Klinge hilft im Kampf.' },
    {
      en: 'A stone sword takes stone and a stick, made at a bench.',
      de: 'Ein Steinschwert braucht Stein und einen Stock. Man macht es an der Werkbank.',
    },
    {
      en: "At Fernhold's bench open the Crafting tab and make the stone sword.",
      de: 'Öffne an der Werkbank in Fernhold den Reiter „Herstellen“ und mach das Steinschwert.',
    },
  ],
  1011: [
    { en: 'Fire needs a furnace.', de: 'Feuer braucht einen Ofen.' },
    {
      en: 'A furnace is made from stone at a bench.',
      de: 'Einen Ofen macht man an der Werkbank aus Stein.',
    },
    {
      en: 'At the bench open the Crafting tab and make a furnace; it takes eight stone.',
      de: 'Öffne an der Werkbank den Reiter „Herstellen“ und mach einen Ofen. Er braucht acht Stein.',
    },
  ],
  1013: [
    { en: 'Coal comes from logs.', de: 'Kohle kommt aus Stämmen.' },
    {
      en: 'At a furnace, logs burn to coal: two logs make one coal.',
      de: 'Im Ofen werden Stämme zu Kohle: Zwei Stämme geben eine Kohle.',
    },
    {
      en: 'Stand beside a furnace, open the Crafting tab and make coal again and again until you hold 16. Bring about 32 logs.',
      de: 'Stell dich neben einen Ofen und öffne den Reiter „Herstellen“. Mach immer wieder Kohle, bis du 16 hast. Bring etwa 32 Stämme mit.',
    },
  ],
  1014: [
    { en: 'Iron lies in the old adit.', de: 'Eisen liegt im alten Stollen.' },
    {
      en: 'The adit is a mine in the hills with a timbered mouth. Your map marks it.',
      de: 'Der Stollen ist ein Bergwerk in den Hügeln. Sein Eingang ist mit Holz gestützt. Deine Karte zeigt ihn.',
    },
    {
      en: 'Go south, a little east, about 150 blocks from Fernhold to a hillside. The mouth is a timbered gap at its foot; the tunnel leads down to a hall. Follow the flag on the Map tab.',
      de: 'Geh von Fernhold nach Süden und ein wenig nach Osten. Nach etwa 150 Blöcken kommt ein Hang. An seinem Fuß ist ein Eingang aus Holzbalken. Der Gang führt hinab in eine Halle. Folge der Flagge im Reiter „Karte“.',
    },
  ],
  1015: [
    {
      en: 'The adit is dark. Torches light it.',
      de: 'Der Stollen ist dunkel. Fackeln machen ihn hell.',
    },
    {
      en: 'A torch takes a stick and a coal, and one craft gives four.',
      de: 'Eine Fackel braucht einen Stock und eine Kohle. Einmal Herstellen gibt vier.',
    },
    {
      en: 'In your inventory, no bench needed, craft torches from sticks and coal. Six crafts make 24.',
      de: 'Im Inventar machst du Fackeln aus Stöcken und Kohle, ganz ohne Werkbank. Sechsmal Herstellen gibt 24.',
    },
  ],
  1016: [
    {
      en: 'Iron ore sits in the adit and in the hills.',
      de: 'Eisenerz sitzt im Stollen und in den Hügeln.',
    },
    {
      en: 'Break ore with your stone pickaxe, in the dark, with a torch in hand.',
      de: 'Baue das Erz im Dunkeln mit deiner Steinspitzhacke ab. Halte eine Fackel bereit.',
    },
    {
      en: 'The hall at the bottom of the adit tunnel has ore in its walls, flecked stone. Place torches as you go. If it is not enough, dig on into the hill.',
      de: 'Die Halle am Ende des Gangs hat Erz in den Wänden: gesprenkelten Stein. Setz unterwegs Fackeln. Reicht das Erz nicht, dann grab weiter in den Hügel.',
    },
  ],
  1017: [
    { en: 'Smelt the ore.', de: 'Schmelze das Erz.' },
    {
      en: 'A furnace turns iron ore and coal into ingots, one for one.',
      de: 'Ein Ofen macht aus Eisenerz und Kohle Barren. Ein Erz und eine Kohle geben einen Barren.',
    },
    {
      en: "At Fernhold's furnace open the Crafting tab and make iron ingots: each takes one ore and one coal. Make 12.",
      de: 'Öffne am Ofen in Fernhold den Reiter „Herstellen“ und mach Eisenbarren. Jeder braucht ein Erz und eine Kohle. Mach 12.',
    },
  ],
  1018: [
    { en: 'Iron tools need ingots.', de: 'Eisenwerkzeuge brauchen Barren.' },
    {
      en: 'An iron pickaxe takes iron ingots and sticks, made at a bench.',
      de: 'Eine Eisenspitzhacke braucht Eisenbarren und Stöcke. Man macht sie an der Werkbank.',
    },
    {
      en: 'At the bench open the Crafting tab and make the iron pickaxe.',
      de: 'Öffne an der Werkbank den Reiter „Herstellen“ und mach die Eisenspitzhacke.',
    },
  ],
  1024: [
    { en: 'Glass is melted sand.', de: 'Glas ist geschmolzener Sand.' },
    {
      en: 'Sand lies by water. Smelt it with coal in a furnace.',
      de: 'Sand liegt am Wasser. Schmelze ihn mit Kohle im Ofen.',
    },
    {
      en: 'Dig sand on a beach or lake shore; the north-west has a shore near the grove. At the furnace, two sand and a coal make two glass. Make 16.',
      de: 'Grab Sand an einem Strand oder Seeufer. Im Nordwesten liegt ein Ufer nahe dem Hain. Am Ofen geben zwei Sand und eine Kohle zwei Glas. Mach 16.',
    },
  ],
  1026: [
    { en: 'Wardens keep the Thorn Grove.', de: 'Wächter hüten den Dornenhain.' },
    {
      en: 'Two strong Snarlstumps. Bring your best blade, food and salve.',
      de: 'Es sind zwei starke Knurrstümpfe. Bring deine beste Klinge, Essen und Heilmoos mit.',
    },
    {
      en: 'Travel north-west about 400 blocks to a ring of six huge old trees round a mossy clearing. The wardens wait in the clearing; fight them one at a time if you can.',
      de: 'Geh etwa 400 Blöcke nach Nordwesten. Sechs riesige alte Bäume stehen dort im Ring um eine moosige Lichtung. Die Wächter warten auf der Lichtung. Kämpfe möglichst gegen einen nach dem anderen.',
    },
  ],
  1027: [
    { en: "A warden's blade needs heartwood.", de: 'Die Klinge eines Burgwarts braucht Herzholz.' },
    {
      en: 'An iron sword takes two iron ingots and two heartwood at a bench. Heartwood comes from the wardens or the grove.',
      de: 'Ein Eisenschwert braucht zwei Eisenbarren, zwei Herzholz und eine Werkbank. Herzholz kommt von den Wächtern oder aus dem Hain.',
    },
    {
      en: "Collect heartwood from the grove, where the heart-tree's hollow keeps some. Bring two ingots and craft the iron sword at the bench.",
      de: 'Sammle Herzholz im Hain. Der hohle Herzbaum bewahrt etwas davon auf. Bring zwei Barren mit und mach an der Werkbank das Eisenschwert.',
    },
  ],
  1028: [
    { en: 'Cooked meat keeps well.', de: 'Gebratenes Fleisch hält sich gut.' },
    {
      en: 'Hunt for raw meat, cook it with coal at a furnace, then move six cooked meat into a chest.',
      de: 'Hol dir auf der Jagd rohes Fleisch. Brate es mit Kohle im Ofen. Leg dann sechs Stück in eine Truhe.',
    },
    {
      en: "Hunt Tufthops or Bramblebucks, cook the meat at Fernhold's furnace, two meat and a coal, and move 6 cooked meat into your chest.",
      de: 'Jage Flaumhopser oder Dornböcke. Brate das Fleisch im Ofen von Fernhold: zwei Fleisch und eine Kohle. Leg 6 gebratene Stücke in deine Truhe.',
    },
  ],
  1029: [
    { en: 'A Cragkeeper sits in a shaft.', de: 'Ein Felswächter sitzt in einem Schacht.' },
    {
      en: 'Your map knows where. It is strong and lunges, so come with the iron sword and food.',
      de: 'Deine Karte weiß, wo. Er ist stark und springt dich an. Komm mit dem Eisenschwert und mit Essen.',
    },
    {
      en: 'Open the Map tab and follow the guard-camp mark: a shaft near the road to the north-north-east, toward the Far Light. Dodge the lunge, then strike back.',
      de: 'Öffne den Reiter „Karte“ und folge dem Zeichen für das Felswächter-Lager. Der Schacht liegt nahe der Straße nach Nordnordosten, zum Fernen Licht. Weich dem Sprung aus und schlag dann zurück.',
    },
  ],
  1030: [
    { en: 'Emberglass is glass with fire in it.', de: 'Glutglas ist Glas mit Feuer darin.' },
    {
      en: 'At a furnace, four glass, an iron ingot and two coal make four emberglass.',
      de: 'Im Ofen werden aus vier Glas, einem Eisenbarren und zwei Kohle vier Glutglas.',
    },
    {
      en: 'At the furnace craft emberglass twice for 8 pieces: you need 8 glass, 2 iron ingots and 4 coal.',
      de: 'Mach am Ofen zweimal Glutglas, das gibt 8 Stück. Du brauchst 8 Glas, 2 Eisenbarren und 4 Kohle.',
    },
  ],
  1032: [
    { en: "A pack roams the crag's slopes.", de: 'Ein Rudel streift über die Hänge des Felsens.' },
    {
      en: 'Two tough Snarlstumps. Bring salve and your iron sword.',
      de: 'Es sind zwei zähe Knurrstümpfe. Bring Heilmoos und dein Eisenschwert mit.',
    },
    {
      en: 'Travel north-north-east about 500 blocks to the high crag with the tall tower. The pack waits on the way up, a little below the summit.',
      de: 'Geh etwa 500 Blöcke nach Nordnordosten zum hohen Felsen mit dem großen Turm. Das Rudel wartet auf dem Weg nach oben, etwas unter dem Gipfel.',
    },
  ],
  1034: [
    { en: 'Go home, Warden.', de: 'Geh heim, Burgwart.' },
    {
      en: 'The ledger has a new page, waiting.',
      de: 'Die Chronik hat eine neue Seite. Sie wartet auf dich.',
    },
    {
      en: 'Walk back to Fernhold, about 500 blocks south-south-west, and stand inside its yard.',
      de: 'Geh etwa 500 Blöcke nach Südsüdwesten, zurück nach Fernhold. Stell dich in seinen Hof.',
    },
  ],
};

/** Guide 1c: hints written new or changed (the writing rule applies: `plainText.ts`). */
const NEW_HINTS: Readonly<Record<number, Hints>> = {
  1000: [
    { en: 'The ledger is a sign in Fernhold.', de: 'Die Chronik ist ein Schild in Fernhold.' },
    {
      en: 'A sign board stands on a post inside the hold. Walk up to it.',
      de: 'Ein Schild steht auf einem Pfosten in der Burg. Geh zu ihm hin.',
    },
    {
      en: 'Face the sign board on its post, a few steps south of where you began. Use the place button to read it.',
      de: 'Das Schild auf seinem Pfosten steht ein paar Schritte südlich von deinem Start. Sieh es an. Lies es mit der Taste zum Setzen.',
    },
  ],
  1002: [
    { en: 'The hold needs a working bench.', de: 'Die Burg braucht eine Werkbank.' },
    {
      en: 'Make planks from logs, then a workbench. It must stand in the hold, not outside.',
      de: 'Mach aus Stämmen Bretter, dann eine Werkbank. Sie muss in der Burg stehen, nicht draußen.',
    },
    {
      en: 'The bench nook is in the north-west corner of the hold, between two stone pillars. Place the workbench on the floor there.',
      de: 'Die Nische für die Werkbank ist in der Nordwestecke der Burg, zwischen zwei Steinsäulen. Setz die Werkbank dort auf den Boden.',
    },
  ],
  1008: [
    { en: "The tower's stair has fallen.", de: 'Die Treppe des Turms ist eingestürzt.' },
    {
      en: 'Six steps are missing on the outside of the tower. Each one takes a stone block.',
      de: 'Außen am Turm fehlen sechs Stufen. Jede braucht einen Steinblock.',
    },
    {
      en: 'Go to the Meadow Light, 160 blocks north of Fernhold. Place a stone block in each gap, from the bottom step up. Pale ghost blocks show where.',
      de: 'Geh zum Wiesenlicht, 160 Blöcke nördlich von Fernhold. Setz in jede Lücke einen Steinblock, von unten nach oben. Blasse Geisterblöcke zeigen die Stellen.',
    },
  ],
  1010: [
    { en: 'A Light wants fuel.', de: 'Ein Licht will Brennstoff.' },
    {
      en: 'The fuel of this Light is a log. It goes in the cup on top of the tower.',
      de: 'Der Brennstoff für dieses Licht ist ein Stamm. Er kommt in die Schale oben auf dem Turm.',
    },
    {
      en: 'Climb the mended stair and place a log in the cup at the top. The cup opens once the stair is mended.',
      de: 'Steig die reparierte Treppe hinauf und leg einen Stamm in die Schale. Die Schale öffnet sich, sobald die Treppe heil ist.',
    },
  ],
  1012: [
    { en: "The hold's hearth wants its furnace.", de: 'Der Herd der Burg will seinen Ofen.' },
    {
      en: 'Place the furnace you made in the hearth niche of Fernhold.',
      de: 'Setz deinen fertigen Ofen in die Herdnische von Fernhold.',
    },
    {
      en: 'The hearth niche is in the east wall of the hold, between two stone pillars. Place the furnace on the floor there.',
      de: 'Die Herdnische ist in der Ostwand der Burg, zwischen zwei Steinsäulen. Setz den Ofen dort auf den Boden.',
    },
  ],
  1019: [
    { en: 'The road is cut by a deep cleft.', de: 'Eine tiefe Kluft unterbricht die Straße.' },
    {
      en: 'Seven planks span it. Place them one after another, from the near edge outward.',
      de: 'Sieben Bretter überspannen sie. Setz eins nach dem anderen, vom nahen Rand nach drüben.',
    },
    {
      en: 'Go south-west about 300 blocks to the marker post at the cut. Stand at the near edge and place a plank in each of the seven gaps.',
      de: 'Geh etwa 300 Blöcke nach Südwesten zum Wegpfosten an der Kluft. Stell dich an den nahen Rand. Setz in jede der sieben Lücken ein Brett.',
    },
  ],
  1020: [
    { en: 'A pack holds the ridge.', de: 'Ein Rudel hält den Bergrücken.' },
    {
      en: 'Three Snarlstumps guard it, across the Cleft. Bring a sword, food and salve.',
      de: 'Drei Knurrstümpfe bewachen ihn, jenseits der Kluft. Bring ein Schwert, Essen und Heilmoos mit.',
    },
    {
      en: "The pack waits at the Ridge Light's pillar, 300 blocks south-west of Fernhold. Strike after a wind-up, then back off to heal.",
      de: 'Das Rudel wartet an der Säule des Gratlichts, 300 Blöcke südwestlich von Fernhold. Lass sie ausholen und schlag dann zu. Weich danach zurück und heile dich.',
    },
  ],
  1021: [
    { en: 'The Ridge Light burns a torch.', de: 'Das Gratlicht brennt mit einer Fackel.' },
    {
      en: 'Set a torch in the cup at the top of the pillar. The cup opens when the pack is driven off.',
      de: 'Stell eine Fackel in die Schale oben auf der Säule. Die Schale öffnet sich, wenn das Rudel vertrieben ist.',
    },
    {
      en: 'Climb the steps of the pillar and place a torch in the cup on top. Bring a torch in your bar.',
      de: 'Steig die Stufen der Säule hinauf und stell eine Fackel in die Schale. Nimm dafür eine Fackel in deiner Leiste mit.',
    },
  ],
  1022: [
    { en: "Fernhold's south side is open.", de: 'Die Südseite von Fernhold ist offen.' },
    {
      en: 'Stone bricks fill the gap in the south wall. Make them at the bench: four stone make four bricks.',
      de: 'Steinziegel füllen die Lücke in der Südwand. Mach sie an der Werkbank: Vier Stein geben vier Steinziegel.',
    },
    {
      en: 'You need 12 stone bricks, two rows of six. The recipe opens at level 4. Place them in the gap in the south wall; pale ghost blocks show each cell.',
      de: 'Du brauchst 12 Steinziegel in zwei Reihen zu sechs. Das Rezept öffnet sich auf Stufe 4. Setz sie in die Lücke in der Südwand. Blasse Geisterblöcke zeigen jede Stelle.',
    },
  ],
  1023: [
    {
      en: 'Bramblebucks roam the edges of the woods.',
      de: 'Dornböcke streifen an den Waldrändern umher.',
    },
    {
      en: 'They are bigger than Tufthops and fight back. Use your best blade and bring food.',
      de: 'Sie sind größer als Flaumhopser und wehren sich. Nimm deine beste Klinge und bring Essen mit.',
    },
    {
      en: 'Track this task and follow the map to the nearest Bramblebuck camp. Two are enough. Eat or heal when you are hurt.',
      de: 'Verfolge diese Aufgabe und folge der Karte zum nächsten Dornbock-Lager. Zwei genügen. Iss oder heile dich, wenn du verletzt bist.',
    },
  ],
  1025: [
    { en: "Fernhold's windows are open.", de: 'Die Fenster von Fernhold sind offen.' },
    {
      en: 'Six window holes take glass. Four are in the north wall and two in the east wall.',
      de: 'Sechs Fensterlöcher brauchen Glas. Vier sind in der Nordwand und zwei in der Ostwand.',
    },
    {
      en: 'Place a glass block in each hole. You can stand inside the hold or outside. Pale ghost blocks show the holes.',
      de: 'Setz in jedes Loch einen Glasblock. Du kannst in der Burg stehen oder draußen. Blasse Geisterblöcke zeigen die Löcher.',
    },
  ],
  1031: [
    { en: "Fernhold's pillar wants a crown.", de: 'Die Säule von Fernhold will eine Krone.' },
    {
      en: 'Five emberglass blocks go on top of the central pillar. The middle one goes first.',
      de: 'Fünf Blöcke Glutglas kommen oben auf die mittlere Säule. Der Block in der Mitte kommt zuerst.',
    },
    {
      en: 'The tall dark pillar stands in the middle of the hold. Place one emberglass on top, then one on each side of it.',
      de: 'Die hohe dunkle Säule steht in der Mitte der Burg. Setz ein Glutglas oben darauf, dann eins an jede Seite davon.',
    },
  ],
  1033: [
    { en: 'The last Light burns emberglass.', de: 'Das letzte Licht brennt mit Glutglas.' },
    {
      en: 'Place an emberglass block in the cup on top of the tower. The cup opens when the pack is gone.',
      de: 'Setz einen Block Glutglas in die Schale oben auf dem Turm. Die Schale öffnet sich, wenn das Rudel weg ist.',
    },
    {
      en: "Climb the stair up the tower's outside. Set the emberglass in the cup at the top.",
      de: 'Steig die Treppe außen am Turm hinauf. Setz das Glutglas in die Schale ganz oben.',
    },
  ],
};

/** Three levels per task: a rough idea, more exact, then where and what. */
export const TASK_HINTS: Readonly<Record<number, Hints>> = { ...MOVED_HINTS, ...NEW_HINTS };

/** Every task's description (at most 200 characters, its first sentence at most 90). */
export const TASK_ABOUT: Readonly<Record<number, HelpText>> = {
  1000: {
    en: 'Read the ledger on the post in the hold. It tells you what to do first.',
    de: 'Lies die Chronik auf dem Pfosten in der Burg. Sie sagt dir, was du zuerst tun sollst.',
  },
  1001: {
    en: 'Mine 32 logs from the trees round Fernhold. Wood is the start of everything.',
    de: 'Baue 32 Stämme von den Bäumen rund um Fernhold ab. Holz ist der Anfang von allem.',
  },
  1002: {
    en: 'Set a workbench in the bench nook, in the north-west corner of the hold. Make it from planks.',
    de: 'Setz eine Werkbank in ihre Nische, in der Nordwestecke der Burg. Mach sie aus Brettern.',
  },
  1003: {
    en: 'Make a wooden pickaxe at your bench. It needs planks and sticks.',
    de: 'Mach an deiner Werkbank eine Holzspitzhacke. Sie braucht Bretter und Stöcke.',
  },
  1004: {
    en: 'Mine 48 stone with your pickaxe. Stone lies under the grass and in the hills.',
    de: 'Baue mit deiner Spitzhacke 48 Stein ab. Stein liegt unter dem Gras und in den Hügeln.',
  },
  1035: {
    en: 'Store 16 stone in a chest. Make a chest at the bench, set it down and move stone in.',
    de: 'Leg 16 Stein in eine Truhe. Mach an der Werkbank eine Truhe, stell sie auf und leg Stein hinein.',
  },
  1005: {
    en: 'Make a stone pickaxe at the bench. It needs stone and sticks.',
    de: 'Mach an der Werkbank eine Steinspitzhacke. Sie braucht Stein und Stöcke.',
  },
  1006: {
    en: 'Walk to the Meadow Light, about 160 blocks north of Fernhold. The map shows a flag.',
    de: 'Geh zum Wiesenlicht, etwa 160 Blöcke nördlich von Fernhold. Die Karte zeigt eine Flagge.',
  },
  1007: {
    en: 'Hunt 3 Tufthops. They graze near the Meadow Light. The map shows the nearest camp while you track this task.',
    de: 'Jage 3 Flaumhopser. Sie grasen nahe dem Wiesenlicht. Die Karte zeigt das nächste Lager, solange du diese Aufgabe verfolgst.',
  },
  1008: {
    en: 'Place 6 stone blocks in the broken steps of the Meadow Light, bottom first. It stands 160 blocks north of Fernhold.',
    de: 'Setz 6 Steinblöcke in die kaputten Stufen des Wiesenlichts, von unten nach oben. Es steht 160 Blöcke nördlich von Fernhold.',
  },
  1009: {
    en: 'Make a stone sword at the bench. It needs stone and a stick.',
    de: 'Mach an der Werkbank ein Steinschwert. Es braucht Stein und einen Stock.',
  },
  1010: {
    en: 'Place a log in the cup on top of the Meadow Light. The cup opens when the stair is mended.',
    de: 'Leg einen Stamm in die Schale oben auf dem Wiesenlicht. Die Schale öffnet sich, wenn die Treppe heil ist.',
  },
  1011: {
    en: 'Make a furnace at the bench. It takes eight stone.',
    de: 'Mach an der Werkbank einen Ofen. Er braucht acht Stein.',
  },
  1012: {
    en: 'Set the furnace in the hearth niche, in the east wall of the hold.',
    de: 'Setz den Ofen in die Herdnische, in der Ostwand der Burg.',
  },
  1013: {
    en: 'Make 16 coal at the furnace. Two logs burn to one coal.',
    de: 'Mach am Ofen 16 Kohle. Zwei Stämme geben eine Kohle.',
  },
  1014: {
    en: 'Find the old adit, a mine in the hills about 150 blocks south of Fernhold. The map shows a flag.',
    de: 'Finde den alten Stollen, ein Bergwerk etwa 150 Blöcke südlich von Fernhold. Er liegt in den Hügeln. Die Karte zeigt eine Flagge.',
  },
  1015: {
    en: 'Make 24 torches. A torch needs a stick and a coal, and one craft gives four.',
    de: 'Mach 24 Fackeln. Eine Fackel braucht einen Stock und eine Kohle. Einmal Herstellen gibt vier.',
  },
  1016: {
    en: 'Mine 20 iron ore in the dark adit. Bring torches and a stone pickaxe.',
    de: 'Baue im dunklen Stollen 20 Eisenerz ab. Bring Fackeln und eine Steinspitzhacke mit.',
  },
  1017: {
    en: 'Smelt 12 iron ingots at the furnace. Each one takes an ore and a coal.',
    de: 'Schmelze am Ofen 12 Eisenbarren. Jeder braucht ein Erz und eine Kohle.',
  },
  1018: {
    en: 'Make an iron pickaxe at the bench. It needs iron ingots and sticks.',
    de: 'Mach an der Werkbank eine Eisenspitzhacke. Sie braucht Eisenbarren und Stöcke.',
  },
  1019: {
    en: 'Place 7 planks in a row across the Cleft, from its near edge. The marker post is south-west of Fernhold.',
    de: 'Setz 7 Bretter in einer Reihe über die Kluft, vom nahen Rand aus. Der Wegpfosten steht südwestlich von Fernhold.',
  },
  1020: {
    en: 'Defeat 3 Snarlstumps to drive off the ridge pack. They wait at the foot of the Ridge Light, across the Cleft.',
    de: 'Besiege 3 Knurrstümpfe und vertreibe so das Rudel. Sie warten am Fuß des Gratlichts, jenseits der Kluft.',
  },
  1021: {
    en: 'Place a torch in the cup on top of the Ridge Light. The cup opens when the pack is gone.',
    de: 'Stell eine Fackel in die Schale oben auf dem Gratlicht. Die Schale öffnet sich, wenn das Rudel weg ist.',
  },
  1022: {
    en: "Fill the gap in Fernhold's south wall with 12 stone bricks, two rows of six.",
    de: 'Füll die Lücke in der Südwand von Fernhold. Du brauchst 12 Steinziegel in zwei Reihen zu sechs.',
  },
  1023: {
    en: 'Hunt 2 Bramblebucks. The map points to the nearest camp while this task is tracked.',
    de: 'Jage 2 Dornböcke. Die Karte zeigt das nächste Lager, solange du diese Aufgabe verfolgst.',
  },
  1024: {
    en: 'Make 16 glass. Smelt sand with coal at the furnace.',
    de: 'Mach 16 Glas. Schmelze am Ofen Sand mit Kohle.',
  },
  1025: {
    en: "Place 6 glass blocks in the hold's window holes: 4 north, 2 east. Place them from inside or outside.",
    de: 'Setz 6 Glasblöcke in die Fensterlöcher der Burg: 4 im Norden, 2 im Osten. Das geht von innen und von außen.',
  },
  1026: {
    en: 'Defeat 2 Snarlstumps in the Thorn Grove, about 400 blocks north-west of Fernhold.',
    de: 'Besiege 2 Knurrstümpfe im Dornenhain, etwa 400 Blöcke nordwestlich von Fernhold.',
  },
  1027: {
    en: 'Make an iron sword at the bench. It needs two iron ingots and two heartwood.',
    de: 'Mach an der Werkbank ein Eisenschwert. Es braucht zwei Eisenbarren und zwei Herzholz.',
  },
  1028: {
    en: 'Move 6 cooked meat into a chest. Cook raw meat with coal at the furnace.',
    de: 'Leg 6 Stück gebratenes Fleisch in eine Truhe. Brate rohes Fleisch mit Kohle im Ofen.',
  },
  1029: {
    en: 'Defeat the Cragkeeper in its shaft. The map shows where it is. Bring the iron sword and food.',
    de: 'Besiege den Felswächter in seinem Schacht. Die Karte zeigt, wo er ist. Bring das Eisenschwert und Essen mit.',
  },
  1030: {
    en: 'Make 8 emberglass at the furnace. It takes glass, an iron ingot and coal.',
    de: 'Mach am Ofen 8 Glutglas. Es braucht Glas, einen Eisenbarren und Kohle.',
  },
  1031: {
    en: 'Place 5 emberglass on top of the pillar in the hold. Put the centre one first, then the four round it.',
    de: 'Setz 5 Glutglas oben auf die Säule in der Burg. Setz zuerst das mittlere, dann die vier darum herum.',
  },
  1032: {
    en: "Defeat 2 Snarlstumps on the crag's slopes, far to the north. Bring salve and your iron sword.",
    de: 'Besiege 2 Knurrstümpfe an den Hängen des Felsens, weit im Norden. Bring Heilmoos und dein Eisenschwert mit.',
  },
  1033: {
    en: 'Place an emberglass block in the cup on top of the Far Light. The cup opens when the road is clear.',
    de: 'Setz einen Block Glutglas in die Schale oben auf dem Fernen Licht. Die Schale öffnet sich, wenn der Weg frei ist.',
  },
  1034: {
    en: 'Walk home to Fernhold and stand in its yard.',
    de: 'Geh heim nach Fernhold und stell dich in seinen Hof.',
  },
};

/** Every chapter's introduction (at most 400 characters). */
export const CHAPTER_INTROS: Readonly<Record<number, HelpText>> = {
  1000: {
    en: 'Fernhold is your hold now, but it is run down. Make it fit to work in. Read the ledger, gather wood and stone, and set up a bench. Then you can go out to the first Light.',
    de: 'Fernhold ist jetzt deine Burg, aber sie ist verfallen. Richte sie her, damit du dort arbeiten kannst. Lies die Chronik, sammle Holz und Stein und stell eine Werkbank auf. Dann kannst du zum ersten Licht hinausgehen.',
  },
  1001: {
    en: 'The first Light of the road stands in the meadow, north of Fernhold. Its stair has fallen and its fire is cold. Find it, mend the stair and kindle it. Tufthops graze there too.',
    de: 'Das erste Licht der Straße steht auf der Wiese, nördlich von Fernhold. Seine Treppe ist eingestürzt und sein Feuer ist kalt. Finde es, repariere die Treppe und entzünde es. Dort grasen auch Flaumhopser.',
  },
  1002: {
    en: 'A Light needs fire, and fire needs a furnace. Set one in the hearth of the hold. Then make coal and torches, and find the old adit in the hills. Its walls hold the iron you need.',
    de: 'Ein Licht braucht Feuer und Feuer braucht einen Ofen. Setz einen in die Herdnische der Burg. Mach dann Kohle und Fackeln und finde den alten Stollen in den Hügeln. In seinen Wänden steckt das Eisen, das du brauchst.',
  },
  1003: {
    en: 'The second Light stands on a ridge past a deep cleft. The old bridge is gone. Bridge the Cleft, drive off the pack on the ridge and kindle the Light. Wall in the hold too. Bring iron tools and food.',
    de: 'Das zweite Licht steht auf einem Bergrücken hinter einer tiefen Kluft. Die alte Brücke ist weg. Überbrücke die Kluft, vertreibe das Rudel vom Bergrücken und entzünde das Licht. Schließ auch die Mauer der Burg. Bring Eisenwerkzeuge und Essen mit.',
  },
  1004: {
    en: 'Fernhold needs glass for its windows. You need a good blade, too. Hunt, smelt sand and make an iron sword. Heartwood from the Thorn Grove is needed, but its wardens are strong. Go ready.',
    de: 'Fernhold braucht Glas für seine Fenster. Du brauchst auch eine gute Klinge. Jage, schmelze Sand und mach ein Eisenschwert. Du brauchst Herzholz aus dem Dornenhain, aber seine Wächter sind stark. Geh gut gerüstet.',
  },
  1005: {
    en: 'The last Light burns on a high crag far to the north. It needs emberglass. A Cragkeeper guards a shaft near the road, and a pack roams the crag. Crown the hold, kindle the Far Light and go home.',
    de: 'Das letzte Licht steht auf einem hohen Felsen weit im Norden. Es braucht Glutglas. Ein Felswächter bewacht einen Schacht nahe der Straße. Ein Rudel streift über den Felsen. Kröne die Burg, entzünde das Ferne Licht und geh heim.',
  },
};

/** The ending of the book, shown when the last task is done. */
export const BOOK_ENDING: HelpText = {
  en: 'Every Light of Wenmoor burns again. The road is lit from end to end, and Fernhold is a home for travellers. Thank you, Warden. The moor is yours to roam.',
  de: 'Alle Lichter von Wenmoor brennen wieder. Die Straße ist von einem Ende zum anderen hell. Fernhold ist ein Zuhause für Reisende. Danke, Burgwart. Das Moor steht dir offen.',
};

/** The chapters and tasks of `book` with their guidance texts. */
export function withGuide(book: { chapters: readonly Chapter[]; tasks: readonly Task[] }): {
  chapters: Chapter[];
  tasks: Task[];
  ending: HelpText;
} {
  return {
    chapters: book.chapters.map((c) => ({ ...c, intro: CHAPTER_INTROS[c.id] })),
    tasks: book.tasks.map((t) => ({ ...t, about: TASK_ABOUT[t.id], hints: TASK_HINTS[t.id] })),
    ending: BOOK_ENDING,
  };
}
