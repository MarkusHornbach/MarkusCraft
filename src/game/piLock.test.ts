import { describe, expect, it } from 'vitest';
import { LockKeeper } from './piLock';
import type { LockOutcome } from './piStore';

function fakeBeat() {
  const calls: { resolve: (o: LockOutcome) => void; reject: (e: Error) => void }[] = [];
  const beat = () =>
    new Promise<LockOutcome>((resolve, reject) => {
      calls.push({ resolve, reject });
    });
  return { beat, calls };
}
const settle = () => new Promise<void>((r) => setTimeout(r, 0));

describe('LockKeeper', () => {
  it('beats once per interval', async () => {
    const { beat, calls } = fakeBeat();
    const keeper = new LockKeeper(beat, 1000);
    keeper.tick(500);
    expect(calls).toHaveLength(0);
    keeper.tick(1000);
    expect(calls).toHaveLength(1);
    calls[0].resolve('held');
    await settle();
    keeper.tick(1500);
    expect(calls).toHaveLength(1);
    keeper.tick(2000);
    expect(calls).toHaveLength(2);
  });
  it('never runs two beats at once', async () => {
    const { beat, calls } = fakeBeat();
    const keeper = new LockKeeper(beat, 1000);
    keeper.tick(1000);
    keeper.tick(5000);
    expect(calls).toHaveLength(1);
    calls[0].resolve('held');
    await settle();
    keeper.tick(6000);
    expect(calls).toHaveLength(2);
  });
  it('goes to unreachable and back to held', async () => {
    const { beat, calls } = fakeBeat();
    const keeper = new LockKeeper(beat, 1000);
    keeper.tick(1000);
    calls[0].reject(new Error('down'));
    await settle();
    expect(keeper.state).toBe('unreachable');
    keeper.tick(2000);
    expect(calls).toHaveLength(2);
    calls[1].resolve('held');
    await settle();
    expect(keeper.state).toBe('held');
  });
  it('goes to elsewhere and stays', async () => {
    const { beat, calls } = fakeBeat();
    const keeper = new LockKeeper(beat, 1000);
    keeper.tick(1000);
    calls[0].resolve('elsewhere');
    await settle();
    expect(keeper.state).toBe('elsewhere');
    keeper.tick(9000);
    expect(calls).toHaveLength(1);
  });
  it('an accepted write brings unreachable back to held, but never undoes elsewhere', async () => {
    const { beat, calls } = fakeBeat();
    const keeper = new LockKeeper(beat, 1000);
    keeper.tick(1000);
    calls[0].reject(new Error('down'));
    await settle();
    keeper.confirmHeld();
    expect(keeper.state).toBe('held');
    keeper.tick(2000);
    calls[1].resolve('elsewhere');
    await settle();
    keeper.confirmHeld();
    expect(keeper.state).toBe('elsewhere');
  });
});
