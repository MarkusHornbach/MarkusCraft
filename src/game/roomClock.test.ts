// The room clock of test mode (Test 1c, 6.1).
import { describe, expect, it } from 'vitest';
import { SIM_DT } from './config';
import { RoomClock, roomClockParam } from './roomClock';
import { linkCounterFor } from '../net/linkCounts';

describe('RoomClock', () => {
  it('a step clock moves only when advanced, by whole steps', () => {
    let wall = 1000;
    const clock = new RoomClock('step', () => wall);
    expect(clock.now()).toBe(0);
    wall += 15_000;
    expect(clock.now()).toBe(0);
    clock.advance(1);
    clock.advance(1);
    expect(clock.stepCount).toBe(2);
    expect(clock.now()).toBeCloseTo(2 * SIM_DT * 1000, 9);
    expect(clock.isStep).toBe(true);
  });

  it('two clocks that moved as many steps in other batches show the same time', () => {
    const a = new RoomClock('step', () => 0);
    const b = new RoomClock('step', () => 0);
    for (let i = 0; i < 37; i++) a.advance(1);
    b.advance(30);
    b.advance(7);
    expect(a.now()).toBe(b.now());
  });

  it('a wall clock follows the wall and ignores advance', () => {
    let wall = 1000;
    const clock = new RoomClock('wall', () => wall);
    clock.advance(500);
    expect(clock.now()).toBe(1000);
    wall = 4000;
    expect(clock.now()).toBe(4000);
    expect(clock.isStep).toBe(false);
  });
});

describe('roomClockParam', () => {
  it('is step by default in test mode, wall when asked and always outside test mode', () => {
    expect(roomClockParam(null, true)).toBe('step');
    expect(roomClockParam('step', true)).toBe('step');
    expect(roomClockParam('wall', true)).toBe('wall');
    expect(roomClockParam('step', false)).toBe('wall');
    expect(roomClockParam(null, false)).toBe('wall');
  });
});

describe('outside test mode (Test 1c2 AC2.3)', () => {
  it('the room keeps its timer and timeouts on the wall clock, and its connections unwrapped', () => {
    for (const text of [null, 'step', 'wall']) {
      const clock = new RoomClock(roomClockParam(text, false), () => 0);
      expect(clock.isStep).toBe(false);
      expect(clock.wantsTimer).toBe(true);
      expect(clock.timeouts).toBe(true);
    }
    // `Multiplayer` wraps its connections only with a counter, and outside test mode there is none.
    expect(linkCounterFor(false)).toBeNull();
    const step = new RoomClock(roomClockParam(null, true), () => 0);
    expect(step.wantsTimer).toBe(false);
    expect(step.timeouts).toBe(false);
  });
});
