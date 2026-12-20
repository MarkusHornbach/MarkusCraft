// PiStore: the WorldStore on the Pi's storage server, plus its lock calls. No DOM, fetch injected.
import {
  type Decoded,
  type LoadedWorld,
  type WorldEdits,
  type WorldListEntry,
  type WorldMeta,
  decodeWorld,
  encodeChunks,
  encodeMeta,
  listEntries,
} from '../save/saveFormat';
import type { WorldStore } from '../save/WorldStore';
import { chunkKey } from '../world/chunk';
import type { WorldStates } from '../world/blockState';
import {
  PI_KEEPALIVE_MAX_BYTES,
  PI_REQUEST_TIMEOUT_MS,
  STORAGE_CHUNKS_PER_REQUEST,
} from './config';

export type PiFailure = 'unreachable' | 'elsewhere' | 'notFound' | 'exists' | 'full' | 'server';

export class PiStoreError extends Error {
  constructor(
    readonly reason: PiFailure,
    message: string,
  ) {
    super(message);
    this.name = 'PiStoreError';
  }
}

export interface PiStoreOptions {
  /** Absolute URL ending in '/'. */
  baseUrl: string;
  /** Sent as X-MC-Site only when not null. */
  site: string | null;
  /** Called the first time a lock is needed, so single-player on the device leaves no trace. */
  holder: () => string;
  fetch: typeof fetch;
  timeoutMs?: number;
}

export type LockOutcome = 'held' | 'elsewhere';

interface Answer {
  ok: boolean;
  error: PiFailure | null;
  body: Record<string, unknown>;
}

const KNOWN_ERRORS: readonly PiFailure[] = ['elsewhere', 'notFound', 'exists', 'full'];

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

interface Call {
  method: 'GET' | 'POST' | 'PUT' | 'DELETE';
  path: string;
  body?: unknown;
  /** The world whose token goes into the lock headers. */
  lockFor?: string;
  keepalive?: boolean;
}

export class PiStore implements WorldStore {
  private readonly tokens = new Map<string, string>();
  private readonly timeoutMs: number;

  constructor(private readonly options: PiStoreOptions) {
    this.timeoutMs = options.timeoutMs ?? PI_REQUEST_TIMEOUT_MS;
  }

  async list(): Promise<WorldListEntry[]> {
    const answer = await this.call({ method: 'GET', path: 'worlds' });
    const worlds = this.expectOk(answer).worlds;
    if (!Array.isArray(worlds)) throw new PiStoreError('server', 'Unexpected answer to the list');
    const records: unknown[] = [];
    const ids: string[] = [];
    for (const world of worlds) {
      if (!isObject(world) || typeof world.id !== 'string')
        throw new PiStoreError('server', 'Unexpected world in the list');
      ids.push(world.id);
      records.push(world.meta ?? null);
    }
    return listEntries(records, ids);
  }

  async create(meta: WorldMeta): Promise<void> {
    const answer = await this.call({
      method: 'POST',
      path: `worlds/${encodeURIComponent(meta.id)}`,
      body: { meta: encodeMeta(meta) },
    });
    if (answer.ok) return;
    if (answer.error === 'exists')
      throw new PiStoreError('exists', `World ${meta.id} exists already`);
    this.expectOk(answer);
  }

  async load(id: string): Promise<Decoded<LoadedWorld> | null> {
    const answer = await this.call({ method: 'GET', path: `worlds/${encodeURIComponent(id)}` });
    if (answer.error === 'notFound') return null;
    const body = this.expectOk(answer);
    if (!Array.isArray(body.chunks)) throw new PiStoreError('server', 'Unexpected world answer');
    return decodeWorld(body.meta ?? null, body.chunks);
  }

  async saveMeta(meta: WorldMeta): Promise<void> {
    this.expectOk(
      await this.call({
        method: 'PUT',
        path: `worlds/${encodeURIComponent(meta.id)}/meta`,
        body: { meta: encodeMeta(meta) },
        lockFor: meta.id,
      }),
    );
  }

  async saveChunks(
    worldId: string,
    edits: WorldEdits,
    keys: Iterable<string>,
    states?: WorldStates,
  ): Promise<void> {
    // Encoded before the first await: later edits must not leak into this write.
    const records = encodeChunks(worldId, edits, keys, states);
    for (let i = 0; i < records.length; i += STORAGE_CHUNKS_PER_REQUEST) {
      const chunks = records
        .slice(i, i + STORAGE_CHUNKS_PER_REQUEST)
        .map((record) => ({ key: chunkKey(record.cx, record.cz), record }));
      this.expectOk(
        await this.call({
          method: 'PUT',
          path: `worlds/${encodeURIComponent(worldId)}/chunks`,
          body: { chunks },
          lockFor: worldId,
        }),
      );
    }
  }

  async delete(id: string): Promise<void> {
    this.expectOk(
      await this.call({
        method: 'DELETE',
        path: `worlds/${encodeURIComponent(id)}`,
        lockFor: id,
      }),
    );
    this.tokens.delete(id);
  }

  /** Takes the world's lock; the token is kept for the writes. */
  async lock(id: string): Promise<LockOutcome> {
    const answer = await this.call({
      method: 'POST',
      path: `worlds/${encodeURIComponent(id)}/lock`,
      body: { holder: this.options.holder() },
    });
    if (answer.error === 'elsewhere') {
      this.tokens.delete(id);
      return 'elsewhere';
    }
    const token = this.expectOk(answer).token;
    if (typeof token !== 'string') throw new PiStoreError('server', 'Unexpected lock answer');
    this.tokens.set(id, token);
    return 'held';
  }

  /** Extends the lock. 'elsewhere' also forgets the token. */
  async heartbeat(id: string): Promise<LockOutcome> {
    if (!this.tokens.has(id)) return 'elsewhere';
    const answer = await this.call({
      method: 'POST',
      path: `worlds/${encodeURIComponent(id)}/lock/beat`,
      lockFor: id,
    });
    if (answer.error === 'elsewhere') {
      this.tokens.delete(id);
      return 'elsewhere';
    }
    this.expectOk(answer);
    return 'held';
  }

  /** Best effort: never rejects. */
  async unlock(id: string, keepalive = false): Promise<void> {
    if (!this.tokens.has(id)) return;
    try {
      await this.call({
        method: 'DELETE',
        path: `worlds/${encodeURIComponent(id)}/lock`,
        lockFor: id,
        keepalive,
      });
    } catch {
      // The lock expires by itself.
    }
    this.tokens.delete(id);
  }

  holds(id: string): boolean {
    return this.tokens.has(id);
  }

  private expectOk(answer: Answer): Record<string, unknown> {
    if (answer.ok) return answer.body;
    throw new PiStoreError(answer.error ?? 'server', `The Pi refused: ${answer.error ?? 'server'}`);
  }

  private async call(call: Call): Promise<Answer> {
    const headers: Record<string, string> = {};
    if (this.options.site !== null) headers['X-MC-Site'] = this.options.site;
    if (call.lockFor !== undefined) {
      const token = this.tokens.get(call.lockFor);
      if (token === undefined) throw new PiStoreError('elsewhere', 'This world is not locked here');
      headers['X-MC-Holder'] = this.options.holder();
      headers['X-MC-Token'] = token;
    }
    const init: RequestInit = { method: call.method, headers };
    if (call.body !== undefined) {
      const text = JSON.stringify(call.body);
      headers['Content-Type'] = 'application/json';
      init.body = text;
      if (new TextEncoder().encode(text).length <= PI_KEEPALIVE_MAX_BYTES) init.keepalive = true;
    } else if (call.keepalive) {
      init.keepalive = true;
    }
    const controller = new AbortController();
    init.signal = controller.signal;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let parsed: unknown;
    try {
      const timeout = new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          controller.abort();
          reject(new PiStoreError('unreachable', 'The Pi did not answer in time'));
        }, this.timeoutMs);
      });
      const exchange = async (): Promise<unknown> => {
        const response = await this.options.fetch(new URL(call.path, this.options.baseUrl), init);
        if (!response.ok) throw new PiStoreError('server', `The Pi answered ${response.status}`);
        try {
          return await response.json();
        } catch {
          throw new PiStoreError('server', 'The Pi sent no JSON');
        }
      };
      parsed = await Promise.race([exchange(), timeout]);
    } catch (error) {
      if (error instanceof PiStoreError) throw error;
      throw new PiStoreError('unreachable', 'The Pi cannot be reached');
    } finally {
      clearTimeout(timer);
    }
    if (!isObject(parsed) || typeof parsed.ok !== 'boolean')
      throw new PiStoreError('server', 'Unexpected answer from the Pi');
    if (parsed.ok) return { ok: true, error: null, body: parsed };
    const known = KNOWN_ERRORS.find((reason) => reason === parsed.error);
    return { ok: false, error: known ?? 'server', body: parsed };
  }
}
