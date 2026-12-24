// Five test players of Story 3's trial (Trial 1g): the story bot with a player's habits, deaths and second tries.
import { STORY_3_TRIAL } from '../story/story3/trial';
import { SKILLED } from '../combat/yardRows';
import { openChapter } from '../progress/progress';
import { deriveSeed, mulberry32 } from '../util/rng';
import { secondsUntil } from '../world/dayNight';
import {
  type Activity,
  CAREFUL,
  type Death,
  DEATHS_MAX,
  HabitPlayer,
  type Habits,
  type Segment,
  type Try,
  mostly,
} from './habitPlayer';

export const TRIAL_PLAYERS = ['careful', 'hasty', 'unprepared', 'night', 'skilled'] as const;
export type TrialPlayerId = (typeof TRIAL_PLAYERS)[number];

const HABITS: Record<TrialPlayerId, Habits> = {
  careful: CAREFUL,
  hasty: {
    ...CAREFUL,
    style: 'careless',
    minds: false,
    looksAround: false,
    food: [0, 0],
    foodAgain: [0, 3],
    cooks: false,
    thinkS: [40, 120],
  },
  unprepared: {
    ...CAREFUL,
    swordAfter: 1,
    looksAround: false,
    food: [0, 0],
    foodAgain: [0, 3],
    cooks: false,
  },
  night: CAREFUL,
  skilled: {
    ...CAREFUL,
    reactionMs: SKILLED.reactionMs,
    noticeMs: SKILLED.noticeMs,
    swordAfter: 3,
    looksAround: false,
    food: [0, 0],
  },
};

/** The night player reaches the stair at this time of day. */
const NIGHT_ARRIVAL: readonly [number, number] = [0.55, 0.8];
/** A stretch without anything new is reported from this length of player time on (s). */
export const TRIAL_GAP_S = 90;

export interface TrialRun {
  readonly player: TrialPlayerId;
  readonly index: number;
  readonly completed: boolean;
  /** Why it stopped, if it did. */
  readonly reason: string | null;
  readonly totalMs: number;
  /** A person's time per bot time, drawn for this run; the day goes by with it. */
  readonly factor: number;
  readonly segments: readonly Segment[];
  readonly tries: readonly Try[];
  readonly deaths: readonly Death[];
  /** The sun went down before it had crossed; it slept a night. */
  readonly dusk: boolean;
  readonly rested: number;
  readonly fed: number;
  /** Stretches over `TRIAL_GAP_S` of player time with nothing new: from, length, mostly doing. */
  readonly gaps: readonly { fromMs: number; ms: number; mode: Activity }[];
  readonly doorMs: number | null;
  readonly lightErrors: number;
}

export class TrialPlayer extends HabitPlayer {
  private arrivedByNight = false;

  constructor(
    readonly player: TrialPlayerId,
    seed: number,
    readonly index: number,
  ) {
    super(
      STORY_3_TRIAL,
      HABITS[player],
      mulberry32(deriveSeed(seed, index * TRIAL_PLAYERS.length + nth(player))),
    );
  }

  protected override get nocturnal(): boolean {
    return this.player === 'night';
  }

  protected override comesByNight(): boolean {
    if (!this.nocturnal || this.arrivedByNight) return false;
    this.arrivedByNight = true;
    const { bot } = this;
    const to = this.between(NIGHT_ARRIVAL);
    bot.dayShiftS += secondsUntil(bot.timeOfDay, to);
    return true;
  }

  // --- the whole trial ------------------------------------------------------------------

  run(): TrialRun {
    let reason: string | null = null;
    try {
      this.playOn();
    } catch (e) {
      reason = e instanceof Error ? e.message : String(e);
    }
    const { bot } = this;
    this.turnTo('walk');
    return {
      player: this.player,
      index: this.index,
      completed: reason === null && openChapter(bot.session.progress, this.tables) === null,
      reason,
      totalMs: bot.clockMs,
      factor: this.factor,
      segments: this.segments,
      tries: this.tries,
      deaths: this.deaths,
      dusk: bot.session.flags.has('once.dusk') || bot.said.some((t) => t.startsWith('The sun')),
      rested: this.rested,
      fed: this.fed,
      gaps: this.gaps(),
      doorMs: this.taskMs.find((t) => t.task === 1000)?.ms ?? null,
      // Slow, and the same code in every run: the first of each player is checked.
      lightErrors: this.index === 0 ? bot.world.verifyLight() : 0,
    };
  }

  private playOn(): void {
    const { bot } = this;
    bot.pass(0);
    this.watch();
    this.readAll(['trial-slate', 'gate-slate', 'gate-stone', 'fire-stone', 'sketch-stone']);
    while (openChapter(bot.session.progress, this.tables)) {
      try {
        const before = this.taskMs.length;
        this.playNext();
        if (this.taskMs.length > before) this.newThing();
      } catch (e) {
        if (bot.health.died === null) throw e;
        this.wake();
        if (this.deaths.length >= DEATHS_MAX) {
          throw new Error(`gives up after ${DEATHS_MAX} deaths`, { cause: e });
        }
      }
    }
    this.readAll(['bunk-stone', 'bunk-slate']);
  }

  // --- the readout ------------------------------------------------------------------------

  /** Player time in stretches between new things, the long ones. */
  private gaps(): TrialRun['gaps'] {
    const marks = [...this.news, ...this.bot.timeline.map((e) => e.ms), this.bot.clockMs].sort(
      (a, b) => a - b,
    );
    const out: { fromMs: number; ms: number; mode: Activity }[] = [];
    for (let i = 1; i < marks.length; i++) {
      const [fromMs, toMs] = [marks[i - 1], marks[i]];
      if (((toMs - fromMs) * this.factor) / 1000 <= TRIAL_GAP_S) continue;
      out.push({ fromMs, ms: toMs - fromMs, mode: mostly(this.segments, fromMs, toMs) });
    }
    return out;
  }
}

function nth(player: TrialPlayerId): number {
  return TRIAL_PLAYERS.indexOf(player) + 1;
}

/** One run of one player; deterministic. */
export function runTrial(player: TrialPlayerId, seed: number, index: number): TrialRun {
  return new TrialPlayer(player, seed, index).run();
}
