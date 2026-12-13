// The arena's fight readout (Balance 1a): one fight's time, health lost, hits and dodges.

/** What the screen reads each step: the time, the player's health and running counters. */
export interface FightSample {
  nowMs: number;
  /** Some creature targets the player now. */
  targeted: boolean;
  health: number;
  dead: boolean;
  /** Hits the player landed so far (any count that only grows). */
  hits: number;
  /** Slams and dashes on the player that missed so far (only grows). */
  dodged: number;
}

/** One finished fight. */
export interface FightSummary {
  ms: number;
  /** Health taken (eating during the fight does not give it back). */
  lost: number;
  /** Health at the fight's start. */
  of: number;
  hits: number;
  dodged: number;
  died: boolean;
}

interface Running {
  startMs: number;
  of: number;
  lost: number;
  health: number;
  hits: number;
  dodged: number;
}

/**
 * A fight starts with the first step in which a creature targets the player (a hit in that
 * step, the provoking one, counts) and ends when none does any more, or at a death.
 */
export class FightReadout {
  private running: Running | null = null;
  private lastFight: FightSummary | null = null;
  /** The counters of the step before: the hit that starts a fight (a provoke) counts. */
  private prevHits = 0;
  private prevDodged = 0;

  update(s: FightSample): void {
    const r = this.running;
    const prevHits = Math.min(this.prevHits, s.hits);
    const prevDodged = Math.min(this.prevDodged, s.dodged);
    this.prevHits = s.hits;
    this.prevDodged = s.dodged;
    if (!r) {
      if (s.targeted && !s.dead) {
        this.running = {
          startMs: s.nowMs,
          of: s.health,
          lost: 0,
          health: s.health,
          hits: prevHits,
          dodged: prevDodged,
        };
      }
      return;
    }
    if (s.health < r.health) r.lost += r.health - s.health;
    r.health = s.health;
    if (s.dead || !s.targeted) {
      this.lastFight = {
        ms: s.nowMs - r.startMs,
        lost: Math.min(r.lost, r.of),
        of: r.of,
        hits: s.hits - r.hits,
        dodged: s.dodged - r.dodged,
        died: s.dead,
      };
      this.running = null;
    }
  }

  /** The last finished fight, or null. */
  last(): FightSummary | null {
    return this.lastFight;
  }

  get fighting(): boolean {
    return this.running !== null;
  }

  /** Forgets everything (a world load). */
  reset(): void {
    this.running = null;
    this.lastFight = null;
    this.prevHits = 0;
    this.prevDodged = 0;
  }
}

/** "Last fight: 14.2 s, lost 9 of 20 health, 7 hits, 2 dodged" (", died" after a death). */
export function formatFight(f: FightSummary | null): string {
  if (!f) return 'Last fight: none yet';
  const hits = f.hits === 1 ? '1 hit' : `${f.hits} hits`;
  const died = f.died ? ', died' : '';
  return `Last fight: ${(f.ms / 1000).toFixed(1)} s, lost ${f.lost} of ${f.of} health, ${hits}, ${f.dodged} dodged${died}`;
}
