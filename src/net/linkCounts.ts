// Messages sent to and delivered from each remote peer, counted on a room's connections in
// test mode: the delivery barrier of the browser specs compares both ends (Test 1c, 6.2).
import type { Connection, Network, Signaling, StatsEntry } from './transport';

/** The counts of one remote peer, as the test API reports them. */
export interface LinkCount {
  peer: string;
  /** Messages handed to an open connection to `peer` (over the connections still open). */
  sent: number;
  /** Messages from `peer` whose handler has returned (over the connections still open). */
  received: number;
  /** Connections to `peer` wrapped so far (a diagnosis: one per join or rejoin). */
  connections: number;
  /** Wrapped connections to `peer` not yet closed: more than 1 is a doubled wrapper. */
  open: number;
}

/** The counts of one connection. */
interface Leg {
  sent: number;
  received: number;
}

interface Count {
  connections: number;
  /** The connections not yet closed: only their messages are compared. */
  live: Set<Leg>;
}

/**
 * Counts per own peer id and remote peer id. `sent` and `received` add up the connections
 * still open: what was sent on a connection that broke (a dropped data channel, then a
 * reconnect) never arrives, and both ends leave it out once each has seen the close. A
 * guest that joins again under a new id starts afresh.
 */
export class LinkCounter {
  /** Own id → remote id → counts. */
  private readonly counts = new Map<string, Map<string, Count>>();

  /** The counts of every peer seen so far by the own id `self` (null: no id), sorted by id. */
  list(self: string | null = null): LinkCount[] {
    return [...(this.counts.get(self ?? '') ?? [])]
      .map(([peer, c]) => {
        let sent = 0;
        let received = 0;
        for (const leg of c.live) {
          sent += leg.sent;
          received += leg.received;
        }
        return { peer, sent, received, connections: c.connections, open: c.live.size };
      })
      .sort((a, b) => (a.peer < b.peer ? -1 : a.peer > b.peer ? 1 : 0));
  }

  /** A connection of the own id `self` whose messages count from now on. */
  wrap(inner: Connection, self: string | null = null): Connection {
    const entry = this.entry(self ?? '', inner.remoteId);
    const leg: Leg = { sent: 0, received: 0 };
    entry.connections++;
    entry.live.add(leg);
    return new CountingConnection(inner, leg, () => entry.live.delete(leg));
  }

  private entry(self: string, peer: string): Count {
    let mine = this.counts.get(self);
    if (!mine) {
      mine = new Map();
      this.counts.set(self, mine);
    }
    let entry = mine.get(peer);
    if (!entry) {
      entry = { connections: 0, live: new Set() };
      mine.set(peer, entry);
    }
    return entry;
  }
}

class CountingConnection implements Connection {
  onMessage: ((text: string) => void) | null = null;
  onClose: (() => void) | null = null;
  private closed = false;

  constructor(
    private readonly inner: Connection,
    private readonly count: Leg,
    private readonly ended: () => void,
  ) {
    inner.onMessage = (text) => {
      try {
        this.onMessage?.(text);
      } finally {
        // Counted once the session has handled it: equal counts mean nothing is pending.
        count.received++;
      }
    };
    inner.onClose = () => {
      this.markClosed();
      this.onClose?.();
    };
  }

  /** Once per connection, however it ended (closed here, or by the other side). */
  private markClosed(): void {
    if (this.closed) return;
    this.closed = true;
    this.ended();
  }

  get remoteId(): string {
    return this.inner.remoteId;
  }

  get open(): boolean {
    return this.inner.open;
  }

  send(text: string): void {
    // A closed connection drops the message: it would never arrive, so it is not counted.
    if (!this.inner.open) return;
    this.count.sent++;
    this.inner.send(text);
  }

  close(): void {
    this.markClosed();
    this.inner.close();
  }

  bufferedAmount(): number {
    return this.inner.bufferedAmount();
  }

  stats(): Promise<StatsEntry[] | null> {
    return this.inner.stats();
  }
}

/** A signaling whose connections, made or accepted, are counted by `counter`. */
function countingSignaling(inner: Signaling, counter: LinkCounter): Signaling {
  const outer: Signaling = {
    get id() {
      return inner.id;
    },
    get state() {
      return inner.state;
    },
    open: (id) => inner.open(id),
    connect: async (remoteId) => counter.wrap(await inner.connect(remoteId), inner.id),
    onConnection: null,
    onStateChange: null,
    close: () => inner.close(),
  };
  inner.onConnection = (connection) => outer.onConnection?.(counter.wrap(connection, inner.id));
  inner.onStateChange = (state) => outer.onStateChange?.(state);
  return outer;
}

/**
 * The network with every connection counted by `counter`, and the id of the last signaling
 * it made (the page's own peer id: `selfId`).
 */
export function countingNetwork(
  network: Network,
  counter: LinkCounter,
): Network & { readonly selfId: string | null } {
  let last: Signaling | null = null;
  return {
    signaling: () => {
      last = countingSignaling(network.signaling(), counter);
      return last;
    },
    directory: network.directory,
    get selfId() {
      return last?.id ?? null;
    },
  };
}

/** The counter of a page: only test mode counts (outside it connections stay unwrapped). */
export function linkCounterFor(test: boolean): LinkCounter | null {
  return test ? new LinkCounter() : null;
}

/**
 * The room's network as `Multiplayer` uses it: counted when there is a counter, else the
 * very same network object (nothing is wrapped outside test mode).
 */
export function linkedNetwork(
  network: Network,
  counter: LinkCounter | null,
): { network: Network; selfId: () => string | null } {
  if (!counter) return { network, selfId: () => null };
  const counted = countingNetwork(network, counter);
  return { network: counted, selfId: () => counted.selfId };
}
