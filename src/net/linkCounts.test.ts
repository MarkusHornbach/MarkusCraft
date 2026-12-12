// The delivery barrier's counters on the memory transport (Test 1c1, AC1.4).
import { describe, expect, it } from 'vitest';
import { LinkCounter, countingNetwork, linkCounterFor, linkedNetwork } from './linkCounts';
import { MemoryNetwork } from './memoryTransport';
import type { Connection, Network } from './transport';

function memory(net: MemoryNetwork): Network {
  return { signaling: () => net.signaling(), directory: net.directory() };
}

async function pair() {
  const net = new MemoryNetwork({ minDelayMs: 20, maxDelayMs: 20 });
  const hostCounts = new LinkCounter();
  const guestCounts = new LinkCounter();
  const hostNet = countingNetwork(memory(net), hostCounts);
  const guestNet = countingNetwork(memory(net), guestCounts);
  const host = hostNet.signaling();
  const guest = guestNet.signaling();
  const opened = Promise.all([host.open('host'), guest.open('guest')]);
  net.advance(100);
  await opened;
  let atHost: Connection | null = null;
  host.onConnection = (c) => (atHost = c);
  const connecting = guest.connect('host');
  net.advance(100);
  const atGuest = await connecting;
  net.advance(100);
  if (atHost === null) throw new Error('the host saw no connection');
  return { net, hostCounts, guestCounts, hostNet, guestNet, atGuest, atHost: atHost as Connection };
}

describe('LinkCounter', () => {
  it('counts unequal while a message is in flight and equal once it was handled', async () => {
    const { net, hostCounts, guestCounts, atGuest, atHost, hostNet, guestNet } = await pair();
    expect(hostNet.selfId).toBe('host');
    expect(guestNet.selfId).toBe('guest');
    const seen: string[] = [];
    atHost.onMessage = (text) => {
      // While the handler runs the message is not counted yet.
      expect(hostCounts.list('host')[0]?.received).toBe(seen.length);
      seen.push(text);
    };
    atGuest.send('a');
    atGuest.send('b');
    expect(guestCounts.list('guest')).toEqual([
      { peer: 'host', sent: 2, received: 0, connections: 1, open: 1 },
    ]);
    expect(hostCounts.list('host')).toEqual([
      { peer: 'guest', sent: 0, received: 0, connections: 1, open: 1 },
    ]);
    net.advance(30);
    expect(seen).toEqual(['a', 'b']);
    expect(hostCounts.list('host')).toEqual([
      { peer: 'guest', sent: 0, received: 2, connections: 1, open: 1 },
    ]);

    atHost.send('c');
    atGuest.onMessage = () => {};
    expect(hostCounts.list('host')[0]?.sent).toBe(1);
    expect(guestCounts.list('guest')[0]?.received).toBe(0);
    net.advance(30);
    expect(guestCounts.list('guest')).toEqual([
      { peer: 'host', sent: 2, received: 1, connections: 1, open: 1 },
    ]);
  });

  it('counts a message whose handler throws, and none sent on a closed connection', async () => {
    const { net, hostCounts, guestCounts, atGuest, atHost } = await pair();
    atHost.onMessage = () => {
      throw new Error('bad message');
    };
    atGuest.send('x');
    expect(() => net.advance(30)).toThrow('bad message');
    expect(hostCounts.list('host')[0]?.received).toBe(1);
    expect(guestCounts.list('guest')[0]?.sent).toBe(1);
    atGuest.close();
    atGuest.send('y');
    // A closed connection's messages leave the comparison; the new one is dropped.
    expect(guestCounts.list('guest')[0]).toMatchObject({ sent: 0, open: 0 });
  });

  it('a connection that broke leaves the counts on both ends, its lost message too', async () => {
    const { net, hostCounts, guestCounts, atGuest, atHost } = await pair();
    atHost.onMessage = () => {};
    atGuest.onMessage = () => {};
    atGuest.send('lost');
    atHost.send('ok');
    // The channel breaks before the guest's message arrives: it is never handled.
    atGuest.close();
    net.advance(100);
    expect(hostCounts.list('host')[0]).toMatchObject({ sent: 0, received: 0, open: 0 });
    expect(guestCounts.list('guest')[0]).toMatchObject({ sent: 0, received: 0, open: 0 });
  });
});

describe('open connections', () => {
  it('a closed connection leaves the open count; a rejoin adds a connection, not an open one', async () => {
    const { net, hostCounts, guestCounts, atGuest } = await pair();
    atGuest.close();
    net.advance(100);
    expect(guestCounts.list('guest')[0]).toMatchObject({ connections: 1, open: 0 });
    expect(hostCounts.list('host')[0]).toMatchObject({ connections: 1, open: 0 });
    // Closed twice (here, then by the other side) still counts once.
    atGuest.close();
    expect(guestCounts.list('guest')[0]?.open).toBe(0);
    const counter = new LinkCounter();
    const a = counter.wrap(atGuest);
    counter.wrap(atGuest);
    expect(counter.list()[0]).toMatchObject({ connections: 2, open: 2 });
    a.close();
    expect(counter.list()[0]).toMatchObject({ connections: 2, open: 1 });
  });
});

describe('own ids', () => {
  it('a guest that comes back under a new id starts its counts afresh', () => {
    const counter = new LinkCounter();
    const fake = { remoteId: 'host', open: true } as unknown as Connection;
    counter.wrap(fake, 'g1');
    counter.wrap(fake, 'g2');
    expect(counter.list('g1')).toMatchObject([{ peer: 'host', connections: 1 }]);
    expect(counter.list('g2')).toMatchObject([{ peer: 'host', connections: 1 }]);
    expect(counter.list(null)).toEqual([]);
  });
});

describe('outside test mode', () => {
  it('there is no counter and the network is not wrapped', () => {
    const net = memory(new MemoryNetwork());
    expect(linkCounterFor(false)).toBeNull();
    const plain = linkedNetwork(net, linkCounterFor(false));
    expect(plain.network).toBe(net);
    expect(plain.selfId()).toBeNull();
    const counted = linkedNetwork(net, linkCounterFor(true));
    expect(counted.network).not.toBe(net);
  });
});
