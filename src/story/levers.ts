// Levers (Story 3 H5): blocks a player pulls: one that stays where it is set, one that springs back. Pure.
import { LEVER_BACK_MS, LEVER_REST_MS } from '../game/config';
import { Block } from '../world/blocks';
import type { AppearingChange } from './appearing';
import { type StartAt, type StoryLayout, refCell } from './layout';

/**
 * A lever block of the story's templates that a pull moves. It stays where it was set (triggers
 * read it with `blockAt`); with `springs` it goes up, back down after `LEVER_BACK_MS`, and
 * `{ pulled: at }` holds in the one settle of the pull.
 */
export interface StoryLever {
  readonly at: StartAt;
  readonly springs?: true;
}

/**
 * What a pull at a cell does: move a lever that stays, or one that springs back; nothing (no
 * entry of the story); `busy`: it was pulled just now.
 */
export type LeverWay = 'stays' | 'springs' | 'none' | 'busy';

interface Entry {
  readonly lever: StoryLever;
  readonly cell: readonly [number, number, number];
  /** The session's clock at the last pull; −∞: none since the session began. */
  pulledMs: number;
  /** Whether a springing lever may stand up now (at first: a world saved within the second). */
  up: boolean;
}

/** The levers of a running story: who was pulled when, and what springs back. */
export class StoryLevers {
  private readonly entries: Entry[];
  /** The marker of the springing lever pulled for the settle that comes; null: none. */
  private now: string | null = null;

  constructor(levers: readonly StoryLever[], layout: StoryLayout) {
    this.entries = levers.flatMap((lever) => {
      const cell = refCell(lever.at, layout);
      return cell ? [{ lever, cell, pulledMs: -Infinity, up: lever.springs === true }] : [];
    });
  }

  private entryAt(x: number, y: number, z: number): Entry | undefined {
    return this.entries.find(({ cell }) => cell[0] === x && cell[1] === y && cell[2] === z);
  }

  /** What a pull here does at `nowMs`. Two pulls at the same moment are one: the second is `busy`. */
  wayAt(x: number, y: number, z: number, nowMs: number): LeverWay {
    const e = this.entryAt(x, y, z);
    if (!e) return 'none';
    if (e.lever.springs) return e.up ? 'busy' : 'springs';
    return nowMs - e.pulledMs < LEVER_REST_MS ? 'busy' : 'stays';
  }

  /** An accepted pull; the settle that follows sees `pulled`, `settled` ends it. */
  pull(x: number, y: number, z: number, nowMs: number): void {
    const e = this.entryAt(x, y, z);
    if (!e) return;
    e.pulledMs = nowMs;
    if (!e.lever.springs) return;
    e.up = true;
    this.now = typeof e.lever.at === 'string' ? e.lever.at : null;
  }

  pulled(marker: string): boolean {
    return this.now === marker;
  }

  settled(): void {
    this.now = null;
  }

  /** Whether a lever is due to spring back. */
  due(nowMs: number): boolean {
    return this.entries.some((e) => e.up && nowMs - e.pulledMs >= LEVER_BACK_MS);
  }

  /** The levers that spring back now; the first look after a load finds one saved while it was up. */
  back(
    read: (x: number, y: number, z: number) => number | null,
    nowMs: number,
  ): readonly AppearingChange[] {
    if (!this.due(nowMs)) return [];
    const out: AppearingChange[] = [];
    for (const e of this.entries) {
      if (!e.up || nowMs - e.pulledMs < LEVER_BACK_MS) continue;
      e.up = false;
      const [x, y, z] = e.cell;
      if (read(x, y, z) === Block.LEVER_UP) out.push({ x, y, z, id: Block.LEVER_DOWN });
    }
    return out;
  }
}
