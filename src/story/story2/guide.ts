// Story 2's guidance texts (Guide 1c): chapter intros, task descriptions, three hint levels, the ending. Data only.
import type { Chapter, Task } from '../../progress/tables';

type Hints = readonly [string, string, string];

/** Polish 4b's start-sign hints, moved unchanged for the tasks Guide 1c did not rewrite. */
const MOVED_HINTS: Readonly<Record<number, readonly [string, string, string]>> = {
  1001: [
    'Logs come from trees. Wood is the start of everything: planks, sticks, a bench.',
    'Break tree trunks with your bare hand. Every log you collect counts, so keep going until you hold 32.',
    'Trees stand all round Fernhold, on the grass outside its walls. Face a trunk, hold the break button on its lowest block, and collect the logs.',
  ],
  1002: [
    'The hold needs a working bench. A bench is made from planks, then set down.',
    'Turn logs into planks in your inventory, opened with E, then make a workbench from four planks. It must stand in the hold, not outside.',
    "Inside Fernhold's walls a recess is meant for the bench. Craft planks, then a workbench, and place it there.",
  ],
  1003: [
    'A pickaxe opens up stone.',
    'A wooden pickaxe needs planks and sticks, and a bench within reach. Sticks are made from planks.',
    'Stand next to your bench, press E for the inventory, then open the Crafting tab: make sticks first, then the wooden pickaxe.',
  ],
  1004: [
    'Stone lies under the grass and in the hills.',
    'Break grey stone with your pickaxe; by hand it yields nothing. You need 48 blocks.',
    'Dig down a few blocks near the hold, or break bare grey rock on a hillside, until you hold 48 stone.',
  ],
  1035: [
    'A chest keeps your things safe.',
    'A chest is made from planks at a bench. Set it down, open it, and move stone into it.',
    'Craft a chest from eight planks at the bench and place it in the hold. Open it with a right click and move 16 stone in; a double click moves a whole stack.',
  ],
  1005: [
    'Stone tools last longer and reach farther.',
    'A stone pickaxe takes stone and sticks, made at a bench.',
    "Stand at Fernhold's bench, open the Crafting tab and make the stone pickaxe.",
  ],
  1006: [
    'The first Light stands out in the meadow.',
    'Your map shows a flag where the Meadow Light stands. Walk there until you arrive.',
    'From Fernhold go north, a little east, about 160 blocks over open meadow. Look for a squat round tower with a broken stair, or follow the flag on the Map tab.',
  ],
  1007: [
    'Tufthops graze the meadow.',
    'Tufthops are small animals. Strike them until they fall; three count.',
    'They graze on the grass around the Meadow Light, north of Fernhold. Walk up and strike; they hop away, so chase them in the open.',
  ],
  1008: [
    "The tower's stair has fallen.",
    'Six steps are missing. Stone blocks fill them.',
    'On the outside of the Meadow Light the stair has six gaps leading up. Stand against the tower and place a stone block in each gap, from the bottom to the top. Bring at least six stone.',
  ],
  1009: [
    'A blade helps in fights.',
    'A stone sword takes stone and a stick, made at a bench.',
    "At Fernhold's bench open the Crafting tab and make the stone sword.",
  ],
  1010: [
    'A Light wants fuel.',
    'The fuel of this Light is a log, laid on the stone at the top.',
    'Climb the mended stair, take a log from your bar and place it on the hearth-stone at the top of the tower.',
  ],
  1011: [
    'Fire needs a furnace.',
    'A furnace is made from stone at a bench.',
    'At the bench open the Crafting tab and make a furnace; it takes eight stone.',
  ],
  1012: [
    "The hold's hearth wants its furnace.",
    'Place the furnace you made in the hearth niche of Fernhold.',
    "Inside Fernhold's walls look for the niche in the wall meant for a hearth, and place the furnace there.",
  ],
  1013: [
    'Coal comes from logs.',
    'At a furnace, logs burn to coal: two logs make one coal.',
    'Stand beside a furnace, open the Crafting tab and make coal again and again until you hold 16. Bring about 32 logs.',
  ],
  1014: [
    'Iron lies in the old adit.',
    'The adit is a mine in the hills with a timbered mouth. Your map marks it.',
    'Go south, a little east, about 150 blocks from Fernhold to a hillside. The mouth is a timbered gap at its foot; the tunnel leads down to a hall. Follow the flag on the Map tab.',
  ],
  1015: [
    'The adit is dark. Torches light it.',
    'A torch takes a stick and a coal, and one craft gives four.',
    'In your inventory, no bench needed, craft torches from sticks and coal. Six crafts make 24.',
  ],
  1016: [
    'Iron ore sits in the adit and in the hills.',
    'Break ore with your stone pickaxe, in the dark, with a torch in hand.',
    'The hall at the bottom of the adit tunnel has ore in its walls, flecked stone. Place torches as you go. If it is not enough, dig on into the hill.',
  ],
  1017: [
    'Smelt the ore.',
    'A furnace turns iron ore and coal into ingots, one for one.',
    "At Fernhold's furnace open the Crafting tab and make iron ingots: each takes one ore and one coal. Make 12.",
  ],
  1018: [
    'Iron tools need ingots.',
    'An iron pickaxe takes iron ingots and sticks, made at a bench.',
    'At the bench open the Crafting tab and make the iron pickaxe.',
  ],
  1019: [
    'The road is cut by a deep cleft.',
    'Seven planks span it. Place them from the near edge outward.',
    'Go south-west about 300 blocks from Fernhold to the marker post by a deep cut across the ridge path. Stand at the near edge and place a plank on each of the seven gap cells, in a row to the far edge.',
  ],
  1020: [
    'A pack holds the ridge.',
    'Three Snarlstumps guard it. Fight with a good blade and keep your health up.',
    "Across the Cleft the pack waits near the foot of the Ridge Light's pillar, south of the bridge. Strike after a wind-up, back off to heal and eat.",
  ],
  1021: [
    'The Ridge Light burns a torch.',
    'Set a torch in the cup at the top of the pillar.',
    'Climb the steps of the pillar on the stone platform and place a torch in the cup on top, ringed by dark stones.',
  ],
  1022: [
    "Fernhold's south side is open.",
    'Twelve stone bricks fill the gap in the wall.',
    "Make stone bricks at the bench: stone gives four at a time. Then fill the gap in Fernhold's south wall, two rows of six.",
  ],
  1023: [
    'Bramblebucks roam the edges of the woods.',
    'They are bigger than Tufthops and strike back. Use your best blade.',
    'Look along the edges of the forests around the moor, where trees meet open grass. Two are enough.',
  ],
  1024: [
    'Glass is melted sand.',
    'Sand lies by water. Smelt it with coal in a furnace.',
    'Dig sand on a beach or lake shore; the north-west has a shore near the grove. At the furnace, two sand and a coal make two glass. Make 16.',
  ],
  1025: [
    "Fernhold's windows are open.",
    'Six window holes in the walls take glass.',
    'Place a glass block into each window hole in the hold: the north wall and the east wall.',
  ],
  1026: [
    'Wardens keep the Thorn Grove.',
    'Two strong Snarlstumps. Bring your best blade, food and salve.',
    'Travel north-west about 400 blocks to a ring of six huge old trees round a mossy clearing. The wardens wait in the clearing; fight them one at a time if you can.',
  ],
  1027: [
    "A warden's blade needs heartwood.",
    'An iron sword takes two iron ingots and two heartwood at a bench. Heartwood comes from the wardens or the grove.',
    "Collect heartwood from the grove, where the heart-tree's hollow keeps some. Bring two ingots and craft the iron sword at the bench.",
  ],
  1028: [
    'Cooked meat keeps well.',
    'Hunt for raw meat, cook it with coal at a furnace, then move six cooked meat into a chest.',
    "Hunt Tufthops or Bramblebucks, cook the meat at Fernhold's furnace, two meat and a coal, and move 6 cooked meat into your chest.",
  ],
  1029: [
    'A Cragkeeper sits in a shaft.',
    'Your map knows where. It is strong and lunges, so come with the iron sword and food.',
    'Open the Map tab and follow the guard-camp mark: a shaft near the road to the north-north-east, toward the Far Light. Dodge the lunge, then strike back.',
  ],
  1030: [
    'Emberglass is glass with fire in it.',
    'At a furnace, four glass, an iron ingot and two coal make four emberglass.',
    'At the furnace craft emberglass twice for 8 pieces: you need 8 glass, 2 iron ingots and 4 coal.',
  ],
  1031: [
    "Fernhold's pillar wants a crown.",
    'Five emberglass blocks go on the central pillar.',
    'In the middle of the hold stands a tall dark pillar. Place one emberglass in the socket on top and one on each of the four sides round it.',
  ],
  1032: [
    "A pack roams the crag's slopes.",
    'Two tough Snarlstumps. Bring salve and your iron sword.',
    'Travel north-north-east about 500 blocks to the high crag with the tall tower. The pack waits on the way up, a little below the summit.',
  ],
  1033: [
    'The last Light burns emberglass.',
    'Place an emberglass block in the cup on top of the tower.',
    "Climb the stair that winds up the tower's outside and set the emberglass in the cup at the top.",
  ],
  1034: [
    'Go home, Warden.',
    'The ledger has a new page, waiting.',
    'Walk back to Fernhold, about 500 blocks south-south-west, and stand inside its yard.',
  ],
};

/** Guide 1c: hints written new or changed (the writing rule applies: `plainText.ts`). */
const NEW_HINTS: Readonly<Record<number, Hints>> = {
  1000: [
    'The ledger is a sign in Fernhold.',
    'A sign board stands on a post inside the hold. Walk up to it.',
    'Face the sign board on its post, a few steps south of where you began. Use the place button to read it.',
  ],
  1002: [
    'The hold needs a working bench.',
    'Make planks from logs, then a workbench. It must stand in the hold, not outside.',
    'The bench nook is in the north-west corner of the hold, between two stone pillars. Place the workbench on the floor there.',
  ],
  1008: [
    "The tower's stair has fallen.",
    'Six steps are missing on the outside of the tower. Each one takes a stone block.',
    'Go to the Meadow Light, 160 blocks north of Fernhold. Place a stone block in each gap, from the bottom step up. Pale ghost blocks show where.',
  ],
  1010: [
    'A Light wants fuel.',
    'The fuel of this Light is a log. It goes in the cup on top of the tower.',
    'Climb the mended stair and place a log in the cup at the top. The cup opens once the stair is mended.',
  ],
  1012: [
    "The hold's hearth wants its furnace.",
    'Place the furnace you made in the hearth niche of Fernhold.',
    'The hearth niche is in the east wall of the hold, between two stone pillars. Place the furnace on the floor there.',
  ],
  1019: [
    'The road is cut by a deep cleft.',
    'Seven planks span it. Place them one after another, from the near edge outward.',
    'Go south-west about 300 blocks to the marker post at the cut. Stand at the near edge and place a plank in each of the seven gaps.',
  ],
  1020: [
    'A pack holds the ridge.',
    'Three Snarlstumps guard it, across the Cleft. Bring a sword, food and salve.',
    "The pack waits at the Ridge Light's pillar, 300 blocks south-west of Fernhold. Strike after a wind-up, then back off to heal.",
  ],
  1021: [
    'The Ridge Light burns a torch.',
    'Set a torch in the cup at the top of the pillar. The cup opens when the pack is driven off.',
    'Climb the steps of the pillar and place a torch in the cup on top. Bring a torch in your bar.',
  ],
  1022: [
    "Fernhold's south side is open.",
    'Stone bricks fill the gap in the south wall. Make them at the bench: four stone make four bricks.',
    'You need 12 stone bricks, two rows of six. The recipe opens at level 4. Place them in the gap in the south wall; pale ghost blocks show each cell.',
  ],
  1023: [
    'Bramblebucks roam the edges of the woods.',
    'They are bigger than Tufthops and fight back. Use your best blade and bring food.',
    'Track this task and follow the map to the nearest Bramblebuck camp. Two are enough. Eat or heal when you are hurt.',
  ],
  1025: [
    "Fernhold's windows are open.",
    'Six window holes take glass. Four are in the north wall and two in the east wall.',
    'Place a glass block in each hole. You can stand inside the hold or outside. Pale ghost blocks show the holes.',
  ],
  1031: [
    "Fernhold's pillar wants a crown.",
    'Five emberglass blocks go on top of the central pillar. The middle one goes first.',
    'The tall dark pillar stands in the middle of the hold. Place one emberglass on top, then one on each side of it.',
  ],
  1033: [
    'The last Light burns emberglass.',
    'Place an emberglass block in the cup on top of the tower. The cup opens when the pack is gone.',
    "Climb the stair up the tower's outside. Set the emberglass in the cup at the top.",
  ],
};

/** Three levels per task: a rough idea, more exact, then where and what. */
export const TASK_HINTS: Readonly<Record<number, Hints>> = { ...MOVED_HINTS, ...NEW_HINTS };

/** Every task's description (at most 200 characters, its first sentence at most 90). */
export const TASK_ABOUT: Readonly<Record<number, string>> = {
  1000: 'Read the ledger on the post in the hold. It tells you what to do first.',
  1001: 'Mine 32 logs from the trees round Fernhold. Wood is the start of everything.',
  1002: 'Set a workbench in the bench nook, in the north-west corner of the hold. Make it from planks.',
  1003: 'Make a wooden pickaxe at your bench. It needs planks and sticks.',
  1004: 'Mine 48 stone with your pickaxe. Stone lies under the grass and in the hills.',
  1035: 'Store 16 stone in a chest. Make a chest at the bench, set it down and move stone in.',
  1005: 'Make a stone pickaxe at the bench. It needs stone and sticks.',
  1006: 'Walk to the Meadow Light, about 160 blocks north of Fernhold. The map shows a flag.',
  1007: 'Hunt 3 Tufthops. They graze near the Meadow Light. The map shows the nearest camp while you track this task.',
  1008: 'Place 6 stone blocks in the broken steps of the Meadow Light, bottom first. It stands 160 blocks north of Fernhold.',
  1009: 'Make a stone sword at the bench. It needs stone and a stick.',
  1010: 'Place a log in the cup on top of the Meadow Light. The cup opens when the stair is mended.',
  1011: 'Make a furnace at the bench. It takes eight stone.',
  1012: 'Set the furnace in the hearth niche, in the east wall of the hold.',
  1013: 'Make 16 coal at the furnace. Two logs burn to one coal.',
  1014: 'Find the old adit, a mine in the hills about 150 blocks south of Fernhold. The map shows a flag.',
  1015: 'Make 24 torches. A torch needs a stick and a coal, and one craft gives four.',
  1016: 'Mine 20 iron ore in the dark adit. Bring torches and a stone pickaxe.',
  1017: 'Smelt 12 iron ingots at the furnace. Each one takes an ore and a coal.',
  1018: 'Make an iron pickaxe at the bench. It needs iron ingots and sticks.',
  1019: 'Place 7 planks in a row across the Cleft, from its near edge. The marker post is south-west of Fernhold.',
  1020: 'Defeat 3 Snarlstumps to drive off the ridge pack. They wait at the foot of the Ridge Light, across the Cleft.',
  1021: 'Place a torch in the cup on top of the Ridge Light. The cup opens when the pack is gone.',
  1022: "Fill the gap in Fernhold's south wall with 12 stone bricks, two rows of six.",
  1023: 'Hunt 2 Bramblebucks. The map points to the nearest camp while this task is tracked.',
  1024: 'Make 16 glass. Smelt sand with coal at the furnace.',
  1025: "Place 6 glass blocks in the hold's window holes: 4 north, 2 east. Place them from inside or outside.",
  1026: 'Defeat 2 Snarlstumps in the Thorn Grove, about 400 blocks north-west of Fernhold.',
  1027: 'Make an iron sword at the bench. It needs two iron ingots and two heartwood.',
  1028: 'Move 6 cooked meat into a chest. Cook raw meat with coal at the furnace.',
  1029: 'Defeat the Cragkeeper in its shaft. The map shows where it is. Bring the iron sword and food.',
  1030: 'Make 8 emberglass at the furnace. It takes glass, an iron ingot and coal.',
  1031: 'Place 5 emberglass on top of the pillar in the hold. Put the centre one first, then the four round it.',
  1032: "Defeat 2 Snarlstumps on the crag's slopes, far to the north. Bring salve and your iron sword.",
  1033: 'Place an emberglass block in the cup on top of the Far Light. The cup opens when the road is clear.',
  1034: 'Walk home to Fernhold and stand in its yard.',
};

/** Every chapter's introduction (at most 400 characters). */
export const CHAPTER_INTROS: Readonly<Record<number, string>> = {
  1000: 'Fernhold is your hold now, but it is run down. Make it fit to work in. Read the ledger, gather wood and stone, and set up a bench. Then you can go out to the first Light.',
  1001: 'The first Light of the road stands in the meadow, north of Fernhold. Its stair has fallen and its fire is cold. Find it, mend the stair and kindle it. Tufthops graze there too.',
  1002: 'A Light needs fire, and fire needs a furnace. Set one in the hearth of the hold. Then make coal and torches, and find the old adit in the hills. Its walls hold the iron you need.',
  1003: 'The second Light stands on a ridge past a deep cleft. The old bridge is gone. Bridge the Cleft, drive off the pack on the ridge and kindle the Light. Wall in the hold too. Bring iron tools and food.',
  1004: 'Fernhold needs glass for its windows. You need a good blade, too. Hunt, smelt sand and make an iron sword. Heartwood from the Thorn Grove is needed, but its wardens are strong. Go ready.',
  1005: 'The last Light burns on a high crag far to the north. It needs emberglass. A Cragkeeper guards a shaft near the road, and a pack roams the crag. Crown the hold, kindle the Far Light and go home.',
};

/** The ending of the book, shown when the last task is done. */
export const BOOK_ENDING =
  'Every Light of Wenmoor burns again. The road is lit from end to end, and Fernhold is a home for travellers. Thank you, Warden. The moor is yours to roam.';

/** The chapters and tasks of `book` with their guidance texts. */
export function withGuide(book: { chapters: readonly Chapter[]; tasks: readonly Task[] }): {
  chapters: Chapter[];
  tasks: Task[];
  ending: string;
} {
  return {
    chapters: book.chapters.map((c) => ({ ...c, intro: CHAPTER_INTROS[c.id] })),
    tasks: book.tasks.map((t) => ({ ...t, about: TASK_ABOUT[t.id], hints: TASK_HINTS[t.id] })),
    ending: BOOK_ENDING,
  };
}
