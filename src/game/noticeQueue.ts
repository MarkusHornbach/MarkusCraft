// The HUD's notice line: notices follow each other on the simulation clock and never cover each other.
import type { Shown } from '../text/text';
import { NOTICE_QUEUE_MAX, NOTICE_QUEUE_MIN_MS } from './config';

interface Waiting {
  readonly text: Shown;
  readonly durationMs: number;
}

/**
 * The clock of a world (`Game.nowMs`) restarts at 0 when a world loads. A notice stamped with
 * the old clock must therefore not outlive the load: a clock that went back before the shown
 * notice's start ends it and everything that waits.
 */
export class NoticeQueue {
  private shown: (Waiting & { readonly startMs: number }) | null = null;
  private waiting: Waiting[] = [];

  /**
   * Shows `text` now, or after what is there: a shown notice keeps `NOTICE_QUEUE_MIN_MS`
   * while another waits. The text that came last is not added again; if nothing waits it lives
   * on from now. With the queue full the oldest waiting one is dropped.
   */
  show(text: Shown, nowMs: number, durationMs: number): void {
    this.advance(nowMs);
    const { shown } = this;
    if (!shown) {
      this.shown = { text, startMs: nowMs, durationMs };
      return;
    }
    const last = this.waiting[this.waiting.length - 1] ?? shown;
    if (last.text === text) {
      if (this.waiting.length === 0)
        this.shown = { ...shown, durationMs: nowMs - shown.startMs + durationMs };
      return;
    }
    this.waiting.push({ text, durationMs });
    if (this.waiting.length > NOTICE_QUEUE_MAX) this.waiting.shift();
    this.advance(nowMs);
  }

  /** The text to show at `nowMs`, or null. */
  at(nowMs: number): Shown | null {
    this.advance(nowMs);
    return this.shown?.text ?? null;
  }

  /** Takes a notice back, shown or waiting: what it says no longer holds. */
  remove(text: Shown, nowMs: number): void {
    this.waiting = this.waiting.filter((w) => w.text !== text);
    if (this.shown?.text === text) this.next(nowMs);
    this.advance(nowMs);
  }

  reset(): void {
    this.shown = null;
    this.waiting = [];
  }

  private advance(nowMs: number): void {
    const { shown } = this;
    if (!shown) return;
    if (nowMs < shown.startMs) {
      this.reset();
      return;
    }
    const age = nowMs - shown.startMs;
    // The tolerance keeps 150 steps of 1/60 s from falling just short of 2 500 ms.
    const over =
      this.waiting.length > 0 ? age >= NOTICE_QUEUE_MIN_MS - 1e-6 : age > shown.durationMs + 1e-6;
    if (over) this.next(nowMs);
  }

  private next(nowMs: number): void {
    const next = this.waiting.shift();
    this.shown = next ? { ...next, startMs: nowMs } : null;
  }
}
