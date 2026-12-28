// Before the Tor (B3, play section 11): the stores at home open the fire road between the old bowls; its last bowl lies behind the Tor Gate.
import { Item } from '../../../items/items';
import type { FireStop, StoryFireRoad } from '../../fireRoad';
import { FIRE_NEAR_SAID_FLAG, FIRE_NEAR_USED_FLAG } from '../../flags';
import type { Trigger } from '../../triggers';
import { BOWL_FED } from '../voicesHalf1';
import { TASK_2 } from './book';
import { ROAD_ENDS } from './sealed';
import type { Half2Values } from './values';
import { END_SEALED } from './voicesEnd';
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
  tor: { at: 'fire-room.fire' },
};

export const fireRoad = ({ road }: Half2Values): StoryFireRoad => ({
  when: road.opens,
  ...ROAD_ENDS,
  stops: road.stops.map((id) => ({ id, name: STOP_NAMES[id], ...BOWLS[id] })),
});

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
  // Whoever fills the stores only after the left lever is told of no road: it has ended.
  {
    id: 'road-opens',
    when: { all: [road.opens, { not: { flag: END_SEALED } }] },
    once: true,
    say: ROAD_OPENS,
  },
];
