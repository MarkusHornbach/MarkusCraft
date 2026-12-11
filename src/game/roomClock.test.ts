import { describe, expect, it } from 'vitest';
import { RoomClock, roomClockParam } from './roomClock';

describe('RoomClock', () => {
  it('a step clock moves only when advanced', () => {
    let wall = 1000;
    const clock = new RoomClock('step', () => wall);
    expect(clock.now()).toBe(0);
    wall += 15_000;
    expect(clock.now()).toBe(0);
    clock.advance(1000 / 60);
    clock.advance(1000 / 60);
    expect(clock.now()).toBeCloseTo(2000 / 60, 9);
    expect(clock.isStep).toBe(true);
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
  it('is step by default in test mode and wall outside it', () => {
    expect(roomClockParam(null, true)).toBe('step');
    expect(roomClockParam('step', true)).toBe('step');
    expect(roomClockParam('wall', true)).toBe('wall');
    expect(roomClockParam('step', false)).toBe('wall');
    expect(roomClockParam(null, false)).toBe('wall');
  });
});
