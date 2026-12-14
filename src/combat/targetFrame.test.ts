// The target frame's choice and timers (Polish 3 AC2.1): look beats last hit, the hide timer, "Defeated", the name, the tones.
import { describe, expect, it } from 'vitest';
import {
  TARGET_FRAME_DEFEATED_MS,
  TARGET_FRAME_HIDE_MS,
  TARGET_TONE_LOW,
  TARGET_TONE_MID,
} from '../game/config';
import { SpeciesId } from '../creatures/species';
import {
  type FrameLookup,
  type FrameSource,
  TargetFrame,
  frameName,
  healthTone,
} from './targetFrame';

/** A drawn set the lookup reads; tests change it between steps. */
function drawn(): { set: Map<number, FrameSource>; lookup: FrameLookup } {
  const set = new Map<number, FrameSource>();
  const lookup: FrameLookup = (id, out) => {
    const c = set.get(id);
    if (!c) return false;
    Object.assign(out, c);
    return true;
  };
  return { set, lookup };
}

const snarl = (health: number, tier = 1): FrameSource => ({
  species: SpeciesId.SNARLSTUMP,
  tier,
  health,
  max: 27,
  dying: false,
});

describe('TargetFrame', () => {
  it('shows the looked-at creature, which beats the last hit', () => {
    const { set, lookup } = drawn();
    set.set(1, snarl(27));
    set.set(2, { ...snarl(10), species: SpeciesId.TUFTHOP, max: 10 });
    const frame = new TargetFrame();
    expect(frame.step(0, null, lookup)).toBeNull();
    frame.noteHit(1, 0);
    expect(frame.step(10, null, lookup)?.id).toBe(1);
    const view = frame.step(20, 2, lookup);
    expect(view).toMatchObject({ id: 2, name: 'Tufthop', health: 10, max: 10, defeated: false });
  });

  it('keeps the last look or hit for the hide time after it, then hides', () => {
    const { set, lookup } = drawn();
    set.set(1, snarl(21));
    const frame = new TargetFrame();
    expect(frame.step(0, 1, lookup)?.health).toBe(21);
    expect(frame.step(TARGET_FRAME_HIDE_MS, null, lookup)?.id).toBe(1);
    expect(frame.step(TARGET_FRAME_HIDE_MS + 17, null, lookup)).toBeNull();
    // A hit restarts the timer from the hit.
    frame.noteHit(1, 10_000);
    expect(frame.step(10_000 + TARGET_FRAME_HIDE_MS - 1, null, lookup)?.id).toBe(1);
    expect(frame.step(10_000 + TARGET_FRAME_HIDE_MS + 17, null, lookup)).toBeNull();
  });

  it('reads "Defeated" for its time after a kill, then hides, also once the creature is gone', () => {
    const { set, lookup } = drawn();
    set.set(1, snarl(6));
    const frame = new TargetFrame();
    frame.step(0, 1, lookup);
    set.set(1, { ...snarl(0), dying: true });
    frame.noteHit(1, 100);
    const view = frame.step(100, null, lookup);
    expect(view).toMatchObject({ defeated: true, health: 0, tone: 'red' });
    set.delete(1);
    expect(frame.step(100 + TARGET_FRAME_DEFEATED_MS - 20, null, lookup)?.defeated).toBe(true);
    expect(frame.step(100 + TARGET_FRAME_DEFEATED_MS, null, lookup)).toBeNull();
    // Health 0 without the dying state (a guest's hit result) is a kill too.
    set.set(3, snarl(0));
    expect(frame.step(2000, 3, lookup)?.defeated).toBe(true);
  });

  it('replaces "Defeated" at once with a new look', () => {
    const { set, lookup } = drawn();
    set.set(1, { ...snarl(0), dying: true });
    set.set(2, snarl(27));
    const frame = new TargetFrame();
    frame.noteHit(1, 0);
    expect(frame.step(0, null, lookup)?.defeated).toBe(true);
    expect(frame.step(17, 2, lookup)).toMatchObject({ id: 2, defeated: false, health: 27 });
  });

  it('hides at once when the creature leaves the drawn set; reset forgets', () => {
    const { set, lookup } = drawn();
    set.set(1, snarl(27));
    const frame = new TargetFrame();
    frame.step(0, 1, lookup);
    set.delete(1);
    expect(frame.step(17, null, lookup)).toBeNull();
    set.set(1, snarl(27));
    frame.step(34, 1, lookup);
    frame.reset();
    expect(frame.step(51, null, lookup)).toBeNull();
  });

  it('follows health changes and keeps the name of the same creature', () => {
    const { set, lookup } = drawn();
    set.set(1, snarl(27, 2));
    const frame = new TargetFrame();
    expect(frame.step(0, 1, lookup)?.name).toBe('Strong Snarlstump');
    set.set(1, snarl(12, 2));
    expect(frame.step(17, 1, lookup)).toMatchObject({ health: 12, tone: 'yellow' });
  });
});

describe('frameName and healthTone', () => {
  it('puts "Strong" before a tier-2 hostile species only', () => {
    expect(frameName(SpeciesId.CRAGKEEPER, 2)).toBe('Strong Cragkeeper');
    expect(frameName(SpeciesId.CRAGKEEPER, 1)).toBe('Cragkeeper');
    expect(frameName(SpeciesId.SNARLSTUMP, 2)).toBe('Strong Snarlstump');
    expect(frameName(SpeciesId.TUFTHOP, 2)).toBe('Tufthop');
    expect(frameName(SpeciesId.BRAMBLEBUCK, 1)).toBe('Bramblebuck');
    expect(frameName(999, 1)).toBe('Unknown creature');
  });

  it('gives the tones at their borders', () => {
    expect(healthTone(1)).toBe('green');
    expect(healthTone(TARGET_TONE_MID + 1e-9)).toBe('green');
    expect(healthTone(TARGET_TONE_MID)).toBe('yellow');
    expect(healthTone(TARGET_TONE_LOW + 1e-9)).toBe('yellow');
    expect(healthTone(TARGET_TONE_LOW)).toBe('red');
    expect(healthTone(0)).toBe('red');
    expect(healthTone(27 / 27)).toBe('green');
    expect(healthTone(12 / 27)).toBe('yellow');
    expect(healthTone(6 / 27)).toBe('red');
  });
});
