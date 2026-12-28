// The readout of the test players from the first morning to the fire room (Story 3, B4b): what each kind carries into the Quiet Hall, as Markdown.
import { healOf } from '../hunting/food';
import { Item } from '../items/items';
import { inBox } from '../story/areas';
import { layoutOf } from '../story/baseLayout';
import { STORY_3_FULL } from '../story/story3/half2/full';
import {
  HALF_PLAYERS,
  type HalfDeath,
  type HalfRun,
  TOR_SECTIONS,
  type TorState,
} from './halfPlayer';
import { causeOf, minutesOf, sectionMinutes, table } from './halfReport';
import { at } from './trialReport';

/** Of the runs of a kind, the part with the least health and food at the door. */
const POOREST = 0.25;
const COOKED = healOf(Item.COOKED_MEAT);
const FIRST_SECTION = TOR_SECTIONS[0].id;

type Kind = HalfRun['player'];
/** What the Hall is begun with; food as pieces of cooked meat. */
export interface TorStart {
  readonly health: number;
  readonly food: number;
  readonly heartwood: number;
  readonly torches: number;
}
/** The median of a kind and of its poorest quarter. */
export interface TorStarts {
  readonly kind: Kind;
  readonly runs: number;
  readonly median: TorStart;
  readonly poorest: TorStart;
}

export const mid = (values: readonly number[]): number => at(values, 0.5);
export const whole = (n: number): string => (Number.isNaN(n) ? '–' : String(Math.round(n)));

export const kindsOf = (all: readonly HalfRun[]): Kind[] =>
  [...HALF_PLAYERS, 'pair' as const].filter((p) => all.some((r) => r.player === p));
const doorsOf = (all: readonly HalfRun[], kind: Kind): TorState[] =>
  all.flatMap((r) => (r.player === kind && r.tor?.door ? [r.tor.door] : []));

/** Food as so many pieces of cooked meat. */
export const mealsOf = (s: TorState): number => Math.floor(s.foodHeals / COOKED);

/** The quarter that has least to lose: health, and what its food gives back. */
export function poorestOf(states: readonly TorState[]): TorState[] {
  const worth = (s: TorState): number => s.health + s.foodHeals;
  return [...states]
    .sort((a, b) => worth(a) - worth(b))
    .slice(0, Math.max(1, Math.round(POOREST * states.length)));
}

function startOf(states: readonly TorState[]): TorStart {
  const of = (value: (s: TorState) => number): number => Math.floor(mid(states.map(value)));
  return {
    health: of((s) => s.health),
    food: of(mealsOf),
    heartwood: of((s) => s.heartwood),
    torches: of((s) => s.torches),
  };
}

/** What `scripts/hallRun.ts --starts` plays the Hall from. */
export function torStarts(all: readonly HalfRun[]): TorStarts[] {
  return kindsOf(all).flatMap((kind) => {
    const doors = doorsOf(all, kind);
    if (doors.length === 0) return [];
    return [
      { kind, runs: doors.length, median: startOf(doors), poorest: startOf(poorestOf(doors)) },
    ];
  });
}

/** Deaths after the first morning. */
export const torDeaths = (run: HalfRun): readonly HalfDeath[] =>
  run.deaths.filter((d) => d.section >= FIRST_SECTION);

const PLACES: readonly (readonly [area: string, name: string])[] = [
  ['gallery', 'the Long Gallery'],
  ['ore-hall', 'the ore hall'],
  ['gate-court', 'the Gate Court'],
  ['home-night', 'Murklings round the home'],
  ...['hall-1-middle', 'hall-1-aisle'].map((id) => [id, 'the Hall, first half'] as const),
  ...['hall-2-middle', 'hall-2-aisle'].map((id) => [id, 'the Hall, second half'] as const),
  ...['hall-door', 'dusk-stretch'].map((id) => [id, "the Hall's last stretch"] as const),
];

/** What killed after the first morning, where. */
export function torCauseOf(death: HalfDeath): string {
  const { areas } = layoutOf(STORY_3_FULL);
  const inside = PLACES.find(([id]) =>
    areas.find((a) => a.id === id)?.boxes.some((b) => inBox(b, ...death.at)),
  );
  if (inside && death.cause === 'creature') return inside[1];
  return causeOf(death);
}

function reachTable(all: readonly HalfRun[]): string {
  return table(
    [
      ...['Player', 'Arrived', 'Deaths from the morning on, median / most'],
      ...['Minutes from the morning on, median (10 % to 90 %)', 'Dug down', 'Stuck, tried again'],
    ],
    kindsOf(all).map((kind) => {
      const runs = all.filter((r) => r.player === kind);
      const deaths = runs.map((r) => torDeaths(r).length);
      const minutes = runs.flatMap((r) => {
        const { morning, door } = r.tor ?? {};
        return morning && door ? [minutesOf(r, door.ms - morning.ms)] : [];
      });
      const there = runs.filter((r) => r.completed).length;
      const above = runs.filter((r) => r.tor?.way === 'above').length;
      return [
        ...[kind, `${there} of ${runs.length}`],
        `${whole(mid(deaths))} / ${whole(Math.max(...deaths))}`,
        `${whole(mid(minutes))} (${whole(at(minutes, 0.1))} to ${whole(at(minutes, 0.9))})`,
        ...[String(above), String(runs.reduce((n, r) => n + r.stumbles, 0))],
      ];
    }),
  );
}

function stateRow(name: string, states: readonly TorState[]): string[] {
  const of = (value: (s: TorState) => number): string => {
    const list = states.map(value);
    return `${whole(mid(list))} (${whole(Math.min(...list))} to ${whole(Math.max(...list))})`;
  };
  return [
    ...[name, `${of((s) => s.health)} of ${whole(mid(states.map((s) => s.full)))}`],
    ...[of((s) => s.food), of(mealsOf), of((s) => s.heartwood), of((s) => s.torches)],
    of((s) => s.foodAtHome),
  ];
}
const STATE_HEAD = [
  ...['Health', 'Food, pieces', 'As cooked meat', 'Heartwood', 'Torches', 'Food left at home'],
];

function stateTable(all: readonly HalfRun[], what: 'morning' | 'sword' | 'door'): string {
  return table(
    ['Player', ...STATE_HEAD],
    kindsOf(all).flatMap((kind) => {
      const states = all.flatMap((r) => {
        const state = r.player === kind ? r.tor?.[what] : null;
        return state ? [state] : [];
      });
      if (states.length === 0) return [];
      const rows = [stateRow(kind, states)];
      if (what === 'door') rows.push(stateRow(`${kind}, poorest quarter`, poorestOf(states)));
      return rows;
    }),
  );
}

function costTable(all: readonly HalfRun[]): string {
  return table(
    ['Player', 'Delve: tries, won', 'lost there, median / most', 'Court: tries, won', 'lost there'],
    kindsOf(all).map((kind) => [
      kind,
      ...(['delve', 'gate-court'] as const).flatMap((place) => {
        const tries = all
          .filter((r) => r.player === kind)
          .flatMap((r) => r.tries.filter((t) => t.place === place));
        const won = tries.filter((t) => !t.died);
        const lost = won.map((t) => t.lost);
        return [
          `${tries.length}, ${won.length}`,
          `${whole(mid(lost))} / ${lost.length ? whole(Math.max(...lost)) : '–'}`,
        ];
      }),
    ]),
  );
}

export function deathTable(all: readonly HalfRun[]): string {
  const kinds = kindsOf(all);
  const deaths = all.flatMap((r) =>
    torDeaths(r).map((d) => ({
      kind: r.player,
      cause: `${torCauseOf(d)}${d.night ? ', night' : ''}`,
    })),
  );
  const count = (cause: string, kind?: Kind): number =>
    deaths.filter((d) => d.cause === cause && (kind === undefined || d.kind === kind)).length;
  const causes = [...new Set(deaths.map((d) => d.cause))].sort((a, b) => count(b) - count(a));
  return table(
    ['What killed', 'All', ...kinds],
    causes.map((c) => [c, String(count(c)), ...kinds.map((k) => String(count(c, k)))]),
  );
}

export function sectionTable(all: readonly HalfRun[]): string {
  const kinds = kindsOf(all);
  return table(
    ['Play section', ...kinds],
    TOR_SECTIONS.filter(({ id }) => all.some((r) => r.sections.some((s) => s.section === id))).map(
      ({ id, name }) => [
        `${id} ${name}`,
        ...kinds.map((k) =>
          whole(
            mid(all.filter((r) => r.player === k && r.completed).map((r) => sectionMinutes(r, id))),
          ),
        ),
      ],
    ),
  );
}

function guestLine(all: readonly HalfRun[]): string {
  const guests = all.flatMap((r) => (r.guest && r.tor?.door ? [r.guest.door] : []));
  const there = guests.filter((d) => d !== null);
  const beside = `The guest stands in the fire room beside the host in ${there.length} of ${guests.length} pairs, with ${whole(mid(there.map((d) => d.health)))} health (least ${there.length ? whole(Math.min(...there.map((d) => d.health))) : '–'}) and ${whole(mid(there.map((d) => d.food)))} food.`;
  const goals = ['wheel', 'sword', 'stores', 'gate', 'fire-room'];
  const deaths = all.flatMap((r) => {
    const late = r.guest?.deaths.filter((d) => goals.some((g) => d.startsWith(`${g}:`)));
    return late ? [late] : [];
  });
  const where = new Map<string, number>();
  for (const d of deaths.flat()) where.set(d, (where.get(d) ?? 0) + 1);
  const list = [...where].map(([d, n]) => `${d} (${n})`).join('; ');
  const counts = deaths.map((d) => d.length);
  return `${beside} The pair's guest dies ${whole(mid(counts))} times from the morning on (median), at most ${whole(Math.max(...counts))}: ${list || 'nowhere'}.`;
}

/** The whole readout. */
export function formatTor(all: readonly HalfRun[]): string {
  const out = ['### From the first morning to the fire room', reachTable(all)];
  for (const r of all.filter((run) => !run.completed))
    out.push(`Not there: ${r.player} ${r.index}: ${r.reason}`);
  out.push("### At the fire room's door, median (least to most)", stateTable(all, 'door'));
  out.push('### On the first morning', stateTable(all, 'morning'));
  out.push('### With the sword just made', stateTable(all, 'sword'));
  out.push('### What the Delve (to the sword) and the Gate Court cost', costTable(all));
  out.push('### Deaths from the morning on', deathTable(all));
  out.push('### Player minutes by play section, median', sectionTable(all));
  if (all.some((r) => r.guest)) out.push(guestLine(all));
  out.push('### The starts for the Hall (`scripts/hallRun.ts --starts`)');
  out.push('```json\n' + JSON.stringify(torStarts(all)) + '\n```');
  return out.join('\n\n');
}
