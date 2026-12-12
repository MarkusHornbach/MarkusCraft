// The PeerJS transport against a faked `peerjs`: one wrapper per incoming data channel.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Connection } from '../net/transport';
import type { NetConfig, SignalServer } from './netConfig';
import { createPeerNetwork } from './peerTransport';

type Handler = (...args: unknown[]) => void;

// `vi.mock` is hoisted above the imports, so the fakes it returns are hoisted with it.
const { FakeEmitter, FakePeer, peers } = vi.hoisted(() => {
  /** Just enough of an event emitter for the transport's `on` calls. */
  class FakeEmitter {
    private readonly handlers = new Map<string, Handler[]>();

    on(event: string, handler: Handler): void {
      this.handlers.set(event, [...(this.handlers.get(event) ?? []), handler]);
    }

    emit(event: string, ...args: unknown[]): void {
      for (const handler of this.handlers.get(event) ?? []) handler(...args);
    }
  }

  const peers: FakePeer[] = [];

  class FakePeer extends FakeEmitter {
    destroyed = false;
    disconnected = false;

    constructor() {
      super();
      peers.push(this);
    }

    destroy(): void {
      this.destroyed = true;
    }
  }

  return { FakeEmitter, FakePeer, peers };
});

class FakeDataConnection extends FakeEmitter {
  open = true;
  readonly peer: string;
  readonly sent: string[] = [];

  constructor(peer: string) {
    super();
    this.peer = peer;
  }

  send(text: string): void {
    this.sent.push(text);
  }

  close(): void {
    this.open = false;
  }
}

vi.mock('peerjs', () => ({ Peer: FakePeer }));

const SERVER: SignalServer = { host: 'localhost', port: 9000, path: '/', secure: false };
const CONFIG: NetConfig = { signal: SERVER, iceServers: [] };

/** An open signaling and the fake peer behind it. */
async function openSignaling(): Promise<{
  accepted: Connection[];
  peer: InstanceType<typeof FakePeer>;
}> {
  const network = createPeerNetwork(CONFIG, SERVER);
  const signaling = network.signaling();
  const accepted: Connection[] = [];
  signaling.onConnection = (connection) => accepted.push(connection);
  const opened = signaling.open('host-id');
  const peer = peers[peers.length - 1];
  if (!peer) throw new Error('no peer was made');
  peer.emit('open');
  await opened;
  return { accepted, peer };
}

describe('PeerSignaling, incoming connections', () => {
  beforeEach(() => {
    peers.length = 0;
    // The transport runs in a page and uses `window.setTimeout`.
    vi.stubGlobal('window', globalThis);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('wraps a channel whose open event fires twice only once (Test 1c1)', async () => {
    const { accepted, peer } = await openSignaling();
    const dc = new FakeDataConnection('guest-id');
    peer.emit('connection', dc);
    dc.emit('open');
    dc.emit('open');
    expect(accepted).toHaveLength(1);

    const received: string[] = [];
    const [connection] = accepted;
    if (!connection) throw new Error('no connection');
    connection.onMessage = (text) => received.push(text);
    dc.emit('data', 'hello');
    expect(received).toEqual(['hello']);
  });

  it('wraps a channel announced twice only once', async () => {
    const { accepted, peer } = await openSignaling();
    const dc = new FakeDataConnection('guest-id');
    peer.emit('connection', dc);
    peer.emit('connection', dc);
    dc.emit('open');
    expect(accepted).toHaveLength(1);
  });

  it('wraps two channels of two guests as two connections', async () => {
    const { accepted, peer } = await openSignaling();
    const first = new FakeDataConnection('guest-a');
    const second = new FakeDataConnection('guest-b');
    peer.emit('connection', first);
    peer.emit('connection', second);
    first.emit('open');
    second.emit('open');
    expect(accepted.map((connection) => connection.remoteId)).toEqual(['guest-a', 'guest-b']);
  });
});
