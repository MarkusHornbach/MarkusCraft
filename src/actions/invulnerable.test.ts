// The lab's "Invulnerable" switch in LocalSession (Lab 1b AC6.3).
import { describe, expect, it } from 'vitest';
import { DROWN_DAMAGE, HEALTH_MAX } from '../game/config';
import { Block } from '../world/blocks';
import type { ActionResult } from './apply';
import { type PlayerRecord, createPlayerRecord } from './playerRecord';
import { LocalSession } from './Session';

const pose = { x: 0.5, y: 10, z: 0.5 };

function session() {
  let now = 0;
  const heard = { records: [] as PlayerRecord[], results: [] as ActionResult[], deaths: 0 };
  const s = new LocalSession(
    {
      world: { getBlock: () => Block.AIR, setBlock: () => true },
      mode: 'gathering',
      pose: () => pose,
      nowMs: () => now,
    },
    createPlayerRecord('gathering'),
    {
      onBlocks: () => {},
      onPlayer: (r) => heard.records.push(r),
      onResult: (_a, r) => heard.results.push(r),
      onDeath: () => heard.deaths++,
    },
  );
  return { s, heard, advance: (ms: number) => (now += ms) };
}

describe('Invulnerable (Lab 1b AC6.3)', () => {
  it('Lab 1b AC6.3, 9D1 AC3.1: while on, no hurt of any cause and no damage (creature hits too) costs health', () => {
    const { s, heard, advance } = session();
    expect(s.invulnerable).toBe(false);
    s.setInvulnerable(true);
    expect(s.invulnerable).toBe(true);
    for (let i = 0; i < 30; i++) {
      advance(1000);
      s.submit({ kind: 'hurt', cause: 'fall', blocks: 20 });
      s.submit({ kind: 'hurt', cause: 'drown' });
      s.submit({ kind: 'hurt', cause: 'void' });
      expect(s.damage({ cause: 'fall', amount: 50 })).toBe(false);
      // Phase 9D1 AC3.1: creature hits.
      expect(s.damage({ cause: 'creature', amount: 3 })).toBe(false);
    }
    expect(s.record.health).toBe(HEALTH_MAX);
    expect(heard.records).toEqual([]);
    expect(heard.deaths).toBe(0);
    expect(heard.results.every((r) => r.ok && !r.death && r.player === null)).toBe(true);
    expect(s.invulnerable).toBe(true);
  });

  it('Lab 1b AC6.3: switched off, damage works again', () => {
    const { s, advance } = session();
    s.setInvulnerable(true);
    advance(5000);
    s.setInvulnerable(false);
    expect(s.invulnerable).toBe(false);
    s.submit({ kind: 'hurt', cause: 'fall', blocks: 12 });
    expect(s.record.health).toBe(HEALTH_MAX - 8);
    s.submit({ kind: 'hurt', cause: 'drown' });
    expect(s.record.health).toBe(HEALTH_MAX - 8 - DROWN_DAMAGE);
    s.submit({ kind: 'hurt', cause: 'void' });
    // A death refills the record and starts the usual respawn protection.
    expect(s.record.health).toBe(HEALTH_MAX);
    expect(s.invulnerable).toBe(false);
  });

  it('Lab 1b AC6.3: switching it on mid-way keeps the health the player has', () => {
    const { s } = session();
    s.submit({ kind: 'hurt', cause: 'fall', blocks: 10 });
    const health = s.record.health;
    s.setInvulnerable(true);
    s.submit({ kind: 'hurt', cause: 'fall', blocks: 10 });
    expect(s.record.health).toBe(health);
  });
});
