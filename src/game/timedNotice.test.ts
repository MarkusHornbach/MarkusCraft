import { describe, expect, it } from 'vitest';
import { TimedNotice } from './timedNotice';
import { raw } from '../text/text';

describe('TimedNotice (Polish 4a: a notice vanishes on time)', () => {
  it('shows for its duration and is gone after it', () => {
    const n = new TimedNotice();
    n.show(raw('Hello'), 1000, 4000);
    expect(n.at(1000)).toBe('Hello');
    expect(n.at(5000)).toBe('Hello');
    expect(n.at(5001)).toBeNull();
  });

  it('is not shown before it was stamped', () => {
    const n = new TimedNotice();
    n.show(raw('Later'), 1000, 500);
    expect(n.at(900)).toBeNull();
  });

  it('a clock that restarts after the stamp (a world load) ends the notice at once', () => {
    const n = new TimedNotice();
    // The earlier world had run 10 minutes when the notice was set.
    n.show(raw('Old world'), 600_000, 4000);
    // The next world's clock starts at 0: without the guard it would show for 10 minutes.
    expect(n.at(0)).toBeNull();
    expect(n.at(100)).toBeNull();
  });

  it('reset clears it', () => {
    const n = new TimedNotice();
    n.show(raw('x'), 0, 4000);
    n.reset();
    expect(n.at(0)).toBeNull();
  });
});
