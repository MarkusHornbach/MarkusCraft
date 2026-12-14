// The floating numbers' pool (Polish 3 AC3.1): lifetimes on simulation time, reuse of the oldest, no allocation per add.
import { describe, expect, it } from 'vitest';
import { FLOAT_NUMBERS_MAX, FLOAT_NUMBER_MS } from '../game/config';
import { FloatNumbers } from './floatNumbers';

describe('FloatNumbers', () => {
  it('ends a label after its lifetime of simulation time', () => {
    const pool = new FloatNumbers();
    const ended: number[] = [];
    const slot = pool.add('-8', 'hit', 100, 50, 1000);
    pool.expire(1000 + FLOAT_NUMBER_MS - 17, (s) => ended.push(s));
    expect(ended).toEqual([]);
    expect(pool.live()).toEqual([{ text: '-8', kind: 'hit' }]);
    pool.expire(1000 + FLOAT_NUMBER_MS, (s) => ended.push(s));
    expect(ended).toEqual([slot]);
    expect(pool.live()).toEqual([]);
  });

  it('reuses the oldest label when the pool is full', () => {
    const pool = new FloatNumbers();
    for (let i = 0; i < FLOAT_NUMBERS_MAX; i++) pool.add(`-${i}`, 'hit', 0, 0, i);
    const first = pool.items.findIndex((n) => n.text === '-0');
    expect(pool.add('-99', 'kill', 0, 0, 10)).toBe(first);
    const texts = pool.live().map((n) => n.text);
    expect(texts).toHaveLength(FLOAT_NUMBERS_MAX);
    expect(texts[0]).toBe('-1');
    expect(texts.at(-1)).toBe('-99');
    // A freed slot is taken before the oldest live one.
    const ended: number[] = [];
    pool.expire(5 + FLOAT_NUMBER_MS, (s) => ended.push(s));
    expect(ended.length).toBeGreaterThan(0);
    expect(pool.add('-1', 'hit', 0, 0, 900)).toBe(ended[0]);
    pool.clear(() => undefined);
    expect(pool.live()).toEqual([]);
  });

  it('allocates no label object per add', () => {
    const pool = new FloatNumbers();
    const objects = [...pool.items];
    for (let i = 0; i < 50; i++) pool.add('-6', 'hit', i, i, i * 10);
    expect(pool.items).toHaveLength(FLOAT_NUMBERS_MAX);
    pool.items.forEach((n, i) => expect(n).toBe(objects[i]));
  });
});
