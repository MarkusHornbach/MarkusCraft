// Before the Tor (B3, play section 11): the stores at home open the fire road between the old bowls; chapter 10 waits at the shut gate.
import { Item } from '../../../items/items';
import type { FireStop, StoryFireRoad } from '../../fireRoad';
import { FIRE_NEAR_SAID_FLAG, FIRE_NEAR_USED_FLAG } from '../../flags';
import type { StoryArea } from '../../layout';
import type { Trigger } from '../../triggers';
import { GATE_LEAF } from '../later';
import { BOWL_FED } from '../voicesHalf1';
import { GATE_OPEN, TASK_2 } from './book';
import type { Half2Values } from './values';
import { HOME_STAGE_4, IRON_SEEN, ROAD_OPENS, type RoadStop, STOP_NAMES } from './voicesRoad';

/** The bowl's marker; `known` holds in a world older than the road. */
const BOWLS: Readonly<Record<RoadStop, Pick<FireStop, 'at' | 'known'>>> = {
  shore: { at: 'shore.fire', known: { flag: BOWL_FED } },
  // Whoever was told of it stood beside it.
  gate: {
    at: 'gate.fire',
    known: { any: [{ flag: FIRE_NEAR_USED_FLAG }, { flag: FIRE_NEAR_SAID_FLAG }] },
  },
  delve: { at: 'delve-bowl.fire' },
};

export const fireRoad = ({ road }: Half2Values): StoryFireRoad => ({
  when: road.opens,
  stops: road.stops.map((id) => ({ id, name: STOP_NAMES[id], ...BOWLS[id] })),
});

/** The gate's leaf: nobody stands in it while it is shut (`kept-gate-court`). The lock of B4 takes its place. */
const LEAF = 'tor-gate-leaf';
export const ROAD_AREAS: readonly StoryArea[] = [{ id: LEAF, boxes: [GATE_LEAF] }];

export const roadTriggers = ({ stores, road }: Half2Values): readonly Trigger[] => [
  { id: 'iron-seen', when: { hasItem: Item.IRON_SWORD }, set: [IRON_SEEN], once: true },
  {
    // Food laid by long before counts as soon as chapter 9 is open and somebody is at home: there
    // the evening may end, and until then each way is walked.
    id: 'home-stage-4',
    when: {
      all: [{ taskDone: TASK_2.sword }, { anyIn: 'home' }, { foodIn: 'home', atLeast: stores }],
    },
    set: [HOME_STAGE_4],
    once: true,
  },
  { id: 'road-opens', when: road.opens, once: true, say: ROAD_OPENS },
  { id: 'gate-open', when: { anyIn: LEAF }, set: [GATE_OPEN], once: true },
];
