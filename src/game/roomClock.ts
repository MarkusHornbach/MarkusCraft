// The room's clock: the wall clock, or in test mode a clock that moves only with `__mc.step`.
export type RoomClockMode = 'step' | 'wall';

export class RoomClock {
  private stepped = 0;

  constructor(
    readonly mode: RoomClockMode,
    private readonly wall: () => number,
  ) {}

  /** True if the room's time stands still until `advance` (no timer, no timeouts). */
  get isStep(): boolean {
    return this.mode === 'step';
  }

  /** Milliseconds on the room's clock. */
  now(): number {
    return this.isStep ? this.stepped : this.wall();
  }

  /** Moves a step clock on; the wall clock ignores it. */
  advance(ms: number): void {
    if (this.isStep && ms > 0) this.stepped += ms;
  }
}

/** `?roomclock=step|wall`: only in test mode, where `step` is the default. */
export function roomClockParam(text: string | null, test: boolean): RoomClockMode {
  return test && text !== 'wall' ? 'step' : 'wall';
}
