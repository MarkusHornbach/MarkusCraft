// Fix Join 1: a join survives a connection that closes before the welcome, and only then.
import { describe, expect, it } from 'vitest';
import { JOIN_ATTEMPTS, JOIN_TIMEOUT_MS } from '../game/config';
import { Rig, type RigGuest } from '../testing/netRig';
import { encodeMessage } from './protocol';

/** The host's guests by key: exactly one entry per guest, none left over. */
function hostKeys(rig: Rig): string[] {
  return rig.host
    .players()
    .filter((p) => !p.host)
    .map((p) => p.id)
    .map((id) => rig.guests.find((g) => g.client.selfId === id)?.key ?? `ghost ${id}`);
}

async function joined(rig: Rig, guest: RigGuest): Promise<void> {
  expect(await rig.join(guest, 3000)).toBeNull();
  expect(guest.client.status).toBe('online');
  expect(guest.worlds).toBe(1);
  expect(rig.guestHash(guest)).toBe(rig.hostHash());
}

describe('a join whose connection closes before the welcome (Fix Join 1)', () => {
  for (const timeouts of [true, false]) {
    it(`is tried again and succeeds (timeouts ${timeouts})`, async () => {
      const rig = new Rig({ timeouts });
      await rig.open();
      const g = rig.guest({ name: 'Anna' });
      g.breaks.push('open');
      await joined(rig, g);
      expect(g.connects).toBe(2);
      expect(g.client.joinRetries).toBe(1);
      expect(g.client.selfName).toBe('Anna');
      expect(hostKeys(rig)).toEqual([g.key]);
      expect(g.statuses).toEqual(['connecting', 'syncing', 'connecting', 'syncing', 'online']);
      expect(g.ends).toEqual([]);
    });
  }

  it('after the host admitted it and saw the close: no ghost, its place kept', async () => {
    const rig = new Rig();
    await rig.open();
    const g = rig.guest({ name: 'Anna' });
    await joined(rig, g);
    g.client.setPose({ x: 3.5, y: 70, z: -4.5, yaw: 1, pitch: 0 }, rig.net.nowMs);
    await rig.run(200);
    g.client.leave();
    g.client.dispose();
    await rig.run(200);
    expect(hostKeys(rig)).toEqual([]);

    const back = rig.guest({ key: g.key, name: 'Anna' });
    back.breaks.push('welcome');
    await joined(rig, back);
    expect(back.client.joinRetries).toBe(1);
    expect(back.welcome?.pose.x).toBe(3.5);
    expect(back.welcome?.pose.z).toBe(-4.5);
    expect(back.client.selfName).toBe('Anna');
    expect(hostKeys(rig)).toEqual([back.key]);
    expect(rig.host.playerCount).toBe(2);
    expect(rig.host.guestEntries().filter((e) => e.key === g.key)).toHaveLength(1);
  });

  it('when the host never saw the close: the same peer replaces its channel at once', async () => {
    const rig = new Rig();
    await rig.open();
    const other = rig.guest();
    await joined(rig, other);
    const g = rig.guest({ name: 'Bo' });
    g.breaks.push('welcome-silent');
    const start = rig.net.nowMs;
    await joined(rig, g);
    // No wait for the duplicate rule's stale time: the host knew the peer.
    expect(rig.net.nowMs - start).toBeLessThan(500);
    expect(g.client.joinRetries).toBe(1);
    expect(hostKeys(rig)).toEqual([other.key, g.key]);
    expect(rig.host.playerCount).toBe(3);
    // The other guest's roster holds Bo once.
    await rig.run(200);
    expect(other.client.roster.list().filter((p) => p.name === 'Bo')).toHaveLength(1);
    // Bo's old channel is closed on the host: its messages go nowhere, its new one works.
    g.client.submit({ kind: 'selectSlot', slot: 2 });
    await rig.run(200);
    expect(g.answers.at(-1)?.result.ok).toBe(true);
  });

  it('a second tab of the same device is still refused', async () => {
    const rig = new Rig();
    await rig.open();
    const g = rig.guest();
    await joined(rig, g);
    const tab = rig.guest({ key: g.key });
    tab.breaks.push('open');
    expect(await rig.join(tab, 3000)).toBe('duplicate');
    expect(hostKeys(rig)).toEqual([g.key]);
  });

  for (const timeouts of [true, false]) {
    it(`fails as lost when every attempt closes (timeouts ${timeouts})`, async () => {
      const rig = new Rig({ timeouts });
      await rig.open();
      const g = rig.guest();
      for (let i = 0; i < JOIN_ATTEMPTS + 2; i++) g.breaks.push('welcome');
      expect(await rig.join(g, 5000)).toBe('lost');
      expect(g.connects).toBe(JOIN_ATTEMPTS);
      expect(g.client.joinRetries).toBe(JOIN_ATTEMPTS - 1);
      expect(g.client.status).toBe('offline');
      expect(g.ends).toEqual([]);
      await rig.run(200);
      expect(hostKeys(rig)).toEqual([]);
      expect(rig.host.playerCount).toBe(1);
    });
  }

  it('stays within the join timeout', async () => {
    const rig = new Rig();
    await rig.open();
    const g = rig.guest();
    g.breaks.push('open');
    // The room's host stops answering after the first connection.
    rig.hostSignaling.onConnection = () => {};
    const start = rig.net.nowMs;
    expect(await rig.join(g, JOIN_TIMEOUT_MS + 2000)).toBe('timeout');
    expect(rig.net.nowMs - start).toBeLessThanOrEqual(JOIN_TIMEOUT_MS + 100);
    expect(g.client.joinRetries).toBe(1);
  });

  it('the host closing the room during the join ends it at once with its own reason', async () => {
    const rig = new Rig();
    await rig.open();
    // A host that closes its room as the guest says hello: its `bye` before the world.
    rig.hostSignaling.onConnection = (conn) => {
      conn.onMessage = () => conn.send(encodeMessage({ t: 'bye' }));
    };
    const g = rig.guest();
    expect(await rig.join(g, 3000)).toBe('closed');
    expect(g.connects).toBe(1);
    expect(g.client.joinRetries).toBe(0);
  });

  it('a room gone while a repeated join connects is closed, not lost', async () => {
    const rig = new Rig();
    await rig.open();
    // The host closes its room as the first guest connects; the shell then closes the
    // signaling with every connection (no `bye` reached this guest: it had not joined).
    rig.hostSignaling.onConnection = (conn) => {
      rig.host.accept(conn);
      rig.host.close();
      rig.hostSignaling.close();
    };
    const g = rig.guest();
    expect(await rig.join(g, 3000)).toBe('closed');
    expect(g.client.joinRetries).toBe(1);
  });

  it('refusals end the join at once: room full, other build', async () => {
    const rig = new Rig();
    await rig.open();
    for (let i = 0; i < 3; i++) await joined(rig, rig.guest());
    const late = rig.guest();
    expect(await rig.join(late, 3000)).toBe('full');
    expect(late.connects).toBe(1);
    expect(late.client.joinRetries).toBe(0);

    const rig2 = new Rig();
    await rig2.open();
    // Another build's guest never reaches this build's room id: the version message.
    const other = rig2.guest({ build: 'other99' });
    expect(await rig2.join(other, 3000)).toBe('build');
    expect(other.client.joinRetries).toBe(0);
  });
});
