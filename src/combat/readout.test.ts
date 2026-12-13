// The arena's fight readout (Balance 1a, AC1.10).
import { describe, expect, it } from 'vitest';
import { FightReadout, type FightSample, formatFight } from './readout';

function sample(over: Partial<FightSample>): FightSample {
  return { nowMs: 0, targeted: false, health: 20, dead: false, hits: 0, dodged: 0, ...over };
}

describe('the fight readout (Balance 1a AC1.10)', () => {
  it('starts at the first aggro and ends when nothing targets the player', () => {
    const r = new FightReadout();
    r.update(sample({ nowMs: 0, hits: 2 }));
    expect(r.fighting).toBe(false);
    // The hit that provoked the creature lands in the step the fight starts: it counts.
    r.update(sample({ nowMs: 1000, targeted: true, hits: 3, dodged: 0 }));
    expect(r.fighting).toBe(true);
    r.update(sample({ nowMs: 5000, targeted: true, health: 15, hits: 5, dodged: 1 }));
    // Eating gives health back: the loss stays counted.
    r.update(sample({ nowMs: 6000, targeted: true, health: 20, hits: 6, dodged: 1 }));
    r.update(sample({ nowMs: 9000, targeted: true, health: 16, hits: 9, dodged: 2 }));
    expect(r.last()).toBeNull();
    r.update(sample({ nowMs: 15200, health: 16, hits: 9, dodged: 2 }));
    expect(r.last()).toEqual({ ms: 14200, lost: 9, of: 20, hits: 7, dodged: 2, died: false });
    expect(formatFight(r.last())).toBe('Last fight: 14.2 s, lost 9 of 20 health, 7 hits, 2 dodged');
  });

  it('a death ends the fight; reset forgets it', () => {
    const r = new FightReadout();
    r.update(sample({ nowMs: 0, targeted: true, health: 6 }));
    r.update(sample({ nowMs: 2500, targeted: true, health: 0, dead: true, hits: 1 }));
    expect(r.last()).toEqual({ ms: 2500, lost: 6, of: 6, hits: 1, dodged: 0, died: true });
    expect(formatFight(r.last())).toBe(
      'Last fight: 2.5 s, lost 6 of 6 health, 1 hit, 0 dodged, died',
    );
    // Dead and still targeted starts no new fight.
    r.update(sample({ nowMs: 2600, targeted: true, health: 0, dead: true }));
    expect(r.fighting).toBe(false);
    r.reset();
    expect(r.last()).toBeNull();
    expect(formatFight(null)).toBe('Last fight: none yet');
  });
});
