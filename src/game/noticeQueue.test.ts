// The notice line's queue (Story 3 H6, AC6.2), and Polish 4a: a notice vanishes on time.
import { describe, expect, it } from 'vitest';
import { raw } from '../text/text';
import { NOTICE_QUEUE_MIN_MS } from './config';
import { NoticeQueue } from './noticeQueue';

/** What the line shows every 100 ms from 0 to `until`: the texts in order, with how long each stood. */
function watch(q: NoticeQueue, until: number, from = 0): [string, number][] {
  const out: [string, number][] = [];
  for (let t = from; t <= until; t += 100) {
    const text = q.at(t);
    if (text === null) continue;
    const last = out[out.length - 1];
    if (last?.[0] === text) last[1] += 100;
    else out.push([text, 100]);
  }
  return out;
}

describe('NoticeQueue', () => {
  it('shows one notice until its time is over', () => {
    const q = new NoticeQueue();
    q.show(raw('a'), 1000, 1500);
    expect(q.at(1000)).toBe('a');
    expect(q.at(2500)).toBe('a');
    expect(q.at(2501)).toBeNull();
  });

  it('Polish 4a: a clock that restarted ends the notice and what waits', () => {
    const q = new NoticeQueue();
    q.show(raw('a'), 5000, 1500);
    q.show(raw('b'), 5000, 1500);
    expect(q.at(0)).toBeNull();
    expect(q.at(6000)).toBeNull();
  });

  it('AC6.2: five notices at once come one after the other, each at least 2.5 s', () => {
    const q = new NoticeQueue();
    for (const t of ['a', 'b', 'c', 'd', 'e']) q.show(raw(t), 0, 1500);
    const seen = watch(q, 20000);
    expect(seen.map(([t]) => t)).toEqual(['a', 'b', 'c', 'd', 'e']);
    for (const [, ms] of seen.slice(0, -1)) expect(ms).toBe(NOTICE_QUEUE_MIN_MS);
  });

  it('AC6.2: at most four wait; the oldest waiting one gives way', () => {
    const q = new NoticeQueue();
    for (const t of ['a', 'b', 'c', 'd', 'e', 'f']) q.show(raw(t), 0, 1500);
    expect(watch(q, 20000).map(([t]) => t)).toEqual(['a', 'c', 'd', 'e', 'f']);
  });

  it('AC6.2: the same text never twice in a row', () => {
    const q = new NoticeQueue();
    q.show(raw('a'), 0, 1500);
    q.show(raw('a'), 500, 1500);
    expect(q.at(2000)).toBe('a');
    expect(q.at(2001)).toBeNull();
    q.show(raw('a'), 3000, 1500);
    q.show(raw('b'), 3000, 1500);
    q.show(raw('b'), 3000, 1500);
    expect(
      watch(q, 20000, 3000)
        .slice(-2)
        .map(([t]) => t),
    ).toEqual(['a', 'b']);
  });

  it('a new notice takes over at once when the shown one has had its minimum', () => {
    const q = new NoticeQueue();
    q.show(raw('a'), 0, 4000);
    q.show(raw('b'), 3000, 4000);
    expect(q.at(3000)).toBe('b');
  });

  it('takes back a notice that no longer holds, shown or waiting', () => {
    const q = new NoticeQueue();
    q.show(raw('cold'), 0, 4000);
    q.show(raw('b'), 0, 4000);
    q.show(raw('cold2'), 0, 4000);
    q.remove(raw('cold2'), 100);
    q.remove(raw('cold'), 100);
    expect(q.at(100)).toBe('b');
    expect(q.at(10000)).toBeNull();
  });
});
