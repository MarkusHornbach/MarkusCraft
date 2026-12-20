// LockKeeper: sends the heartbeat of a Pi world's lock and remembers how it went.
import type { LockOutcome } from './piStore';

export type KeeperState = 'held' | 'unreachable' | 'elsewhere';

export class LockKeeper {
  private current: KeeperState = 'held';
  private lastMs: number;
  private beating = false;

  /** `startMs`: when the lock was taken (the first beat is due one interval later). */
  constructor(
    private readonly beat: () => Promise<LockOutcome>,
    private readonly intervalMs: number,
    startMs = 0,
  ) {
    this.lastMs = startMs;
  }

  get state(): KeeperState {
    return this.current;
  }

  /** A write that the server accepted proves the lock is held: the Pi is back. */
  confirmHeld(): void {
    if (this.current === 'unreachable') this.current = 'held';
  }

  /** Starts a beat when one interval has passed since the last and none is under way. */
  tick(nowMs: number): void {
    if (this.beating || this.current === 'elsewhere') return;
    if (nowMs - this.lastMs < this.intervalMs) return;
    this.beating = true;
    this.lastMs = nowMs;
    this.beat().then(
      (outcome) => {
        this.beating = false;
        this.current = outcome === 'held' ? 'held' : 'elsewhere';
      },
      () => {
        this.beating = false;
        this.current = 'unreachable';
      },
    );
  }
}
