// Story 2's tiered hints at the start sign (Polish 4b): text per task, triggers and sign variants. Data only.
import type { Condition } from '../conditions';
import type { SignVariant, StorySign } from '../signs';
import type { Story } from '../story';
import type { Trigger } from '../triggers';

/** The sign that gives hints, and the flag a read raises. */
export const HINT_SIGN = 'ledger';
export const HINT_ASK = 'hint.ask';
/** The line a first read shows under today's text. */
export const HINT_LINE = 'Read again for a hint.';

const HINT_DONE = 'hint.done';
/** Task 1000 is the first read itself: it has no hint, and that read raises no ask. */
const FIRST_TASK = 1000;

/** Three levels per task: a rough idea, more exact, then where and what (direction, landmark). */
export const HINT_TEXTS: Readonly<Record<number, readonly [string, string, string]>> = {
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

/** Words onto lines of at most `width` characters. */
export function wrapLines(text: string, width = 48): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(' ')) {
    if (line.length > 0 && line.length + 1 + word.length > width) {
      lines.push(line);
      line = word;
    } else {
      line = line.length > 0 ? `${line} ${word}` : word;
    }
  }
  if (line.length > 0) lines.push(line);
  return lines;
}

/** Every task id with a text (tests compare it with the book). */
export const HINT_TASK_IDS: readonly number[] = Object.keys(HINT_TEXTS).map(Number);

const flag = (name: string): Condition => ({ flag: name });
const not = (rule: Condition): Condition => ({ not: rule });

/** The first open task of a chapter in table order: its chapter reached, it and nothing before it open. */
function firstOpen(tasks: readonly { id: number; chapter: number }[], index: number): Condition {
  const task = tasks[index];
  const before = tasks.filter((t, i) => i < index && t.chapter === task.chapter);
  return {
    all: [
      { chapterReached: task.chapter },
      ...before.map((t): Condition => ({ taskDone: t.id })),
      not({ taskDone: task.id }),
    ],
  };
}

const hintFlag = (task: number, level: number): string => `hint.${task}.${level}`;

/**
 * Story 2's story with the hint chain added. A read of the start sign raises `hint.ask`; per
 * task, triggers lift its level one step per read (each `once`, the highest level first in table order, so
 * one read lifts one level) and raise `hint.done`; `hint.done` clears `hint.ask`, and the
 * loss of `hint.ask` clears `hint.done` again (a trigger may not clear a flag its own
 * condition needs). The sign's texts, precise first, show the level of the first open task.
 */
export function withHints(story: Story): Story {
  const tasks = story.book.tasks;
  // The first read finishes the first task and gives today's text only: it raises no ask. The
  // trigger runs first, so the next task's triggers never see that read's ask.
  const triggers: Trigger[] = [
    { id: 'hint-first', when: flag('ledger.read'), clear: [HINT_ASK], once: true },
    // Before the levels, so that it sees the ask while it lasts: its loss is an edge it can take.
    { id: 'hint-reset', when: not(flag(HINT_ASK)), clear: [HINT_DONE] },
  ];
  const texts: SignVariant[] = [];
  tasks.forEach((task, index) => {
    const open = firstOpen(tasks, index);
    if (task.id === FIRST_TASK) return;
    const levels = HINT_TEXTS[task.id];
    if (!levels) throw new Error(`no hint text for task ${task.id}`);
    // Highest level first: after a level was raised, the next one waits for the next read.
    triggers.push(
      {
        id: `hint-${task.id}-4`,
        when: { all: [flag(HINT_ASK), open, flag(hintFlag(task.id, 3))] },
        set: [HINT_DONE],
      },
      {
        id: `hint-${task.id}-3`,
        when: { all: [flag(HINT_ASK), open, flag(hintFlag(task.id, 2))] },
        set: [hintFlag(task.id, 3), HINT_DONE],
        once: true,
      },
      {
        id: `hint-${task.id}-2`,
        when: { all: [flag(HINT_ASK), open, flag(hintFlag(task.id, 1))] },
        set: [hintFlag(task.id, 2), HINT_DONE],
        once: true,
      },
      {
        id: `hint-${task.id}-1`,
        when: { all: [flag(HINT_ASK), open] },
        set: [hintFlag(task.id, 1), HINT_DONE],
        once: true,
      },
    );
    // Texts: precise first. A level's flag stays set after its task is done, so each text
    // also needs the task open.
    for (const level of [3, 2, 1]) {
      texts.push({
        if: { all: [flag(hintFlag(task.id, level)), not({ taskDone: task.id })] },
        lines: wrapLines(levels[level - 1]),
      });
    }
  });
  triggers.push({ id: 'hint-answered', when: flag(HINT_DONE), clear: [HINT_ASK] });

  const signs = (story.signs ?? []).map((sign): StorySign => {
    if (sign.id !== HINT_SIGN) return sign;
    const today = sign.texts.map((variant): SignVariant => {
      // The finished ledger has no task left to hint at.
      if (variant.if !== undefined && 'flag' in variant.if && variant.if.flag === 'road.open') {
        return variant;
      }
      return { ...variant, lines: [...variant.lines, HINT_LINE] };
    });
    return { ...sign, texts: [...texts, ...today], sets: [...(sign.sets ?? []), HINT_ASK] };
  });
  return { ...story, triggers: [...story.triggers, ...triggers], signs };
}
