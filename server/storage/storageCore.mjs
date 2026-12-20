// The storage server's request handler: opaque world records on disk, one lock per world.
// @ts-check
import { randomBytes } from 'node:crypto';
import { mkdir, readdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import {
  CHUNK_KEY_PATTERN,
  LOCK_ID_PATTERN,
  PI_LOCK_TTL_MS,
  SITE_PATTERN,
  STORAGE_API_VERSION,
  STORAGE_CHUNKS_PER_REQUEST,
  STORAGE_MAX_BODY_BYTES,
  STORAGE_MAX_WORLDS_PER_SITE,
  STORAGE_PATH_PREFIX,
  WORLD_ID_PATTERN,
} from './protocol.mjs';

/**
 * @typedef {{ holder: string, token: string, expiresMs: number }} Lock
 * @typedef {{ status: number, body: Record<string, unknown> }} Reply
 * @typedef {{
 *   root: string,
 *   now?: () => number,
 *   randomToken?: () => string,
 *   maxWorlds?: number,
 * }} StorageOptions
 */

/** A malformed request: answered 400/413. */
class BadRequest extends Error {
  /** @param {string} message @param {number} [status] */
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

/** @param {Record<string, unknown>} [body] @returns {Reply} */
const ok = (body = {}) => ({ status: 200, body: { ok: true, ...body } });
/** Expected outcomes are answered 200 (decision 6). @param {string} error @returns {Reply} */
const refused = (error) => ({ status: 200, body: { ok: false, error } });

/** @param {unknown} value @returns {value is Record<string, unknown>} */
function isObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** @param {string} path */
async function exists(path) {
  try {
    await stat(path);
    return true;
  } catch {
    return false;
  }
}

/** Reads and parses a JSON file; `undefined` if it is missing, `null` if it is broken. @param {string} path */
async function readJson(path) {
  let text;
  try {
    text = await readFile(path, 'utf8');
  } catch {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/** A reader never sees half a record: write beside it, then rename. @param {string} path @param {unknown} value */
async function writeAtomic(path, value) {
  const tmp = join(path, '..', `.tmp-${randomBytes(6).toString('hex')}`);
  await writeFile(tmp, JSON.stringify(value));
  await rename(tmp, path);
}

/** @param {string} name */
const visible = (name) => !name.startsWith('.');

/**
 * @param {StorageOptions} options
 * @returns {(req: import('node:http').IncomingMessage, res: import('node:http').ServerResponse) => void}
 */
export function createStorageHandler(options) {
  const root = options.root;
  const now = options.now ?? (() => Date.now());
  const randomToken = options.randomToken ?? (() => randomBytes(16).toString('hex'));
  const maxWorlds = options.maxWorlds ?? STORAGE_MAX_WORLDS_PER_SITE;
  /** @type {Map<string, Lock>} */
  const locks = new Map();
  /** @type {Map<string, Promise<unknown>>} */
  const queues = new Map();

  /**
   * Runs `task` after everything queued before it under `key`.
   * @template T @param {string} key @param {() => Promise<T>} task @returns {Promise<T>}
   */
  function enqueue(key, task) {
    const run = (queues.get(key) ?? Promise.resolve()).then(task, task);
    const tail = run.catch(() => undefined);
    queues.set(key, tail);
    void tail.then(() => {
      if (queues.get(key) === tail) queues.delete(key);
    });
    return run;
  }

  /** @param {string} site @param {string} id */
  const worldDir = (site, id) => join(root, site, id);

  /**
   * The lock rules of decision 7 for a write or a heartbeat: a current token passes, a free or
   * expired lock is re-taken with the token sent, anything else is "elsewhere".
   * @param {string} key @param {Record<string, string | string[] | undefined>} headers
   * @returns {boolean}
   */
  function admit(key, headers) {
    const holder = headers['x-mc-holder'];
    const token = headers['x-mc-token'];
    if (typeof holder !== 'string' || typeof token !== 'string') return false;
    if (!LOCK_ID_PATTERN.test(holder) || !LOCK_ID_PATTERN.test(token)) return false;
    const lock = locks.get(key);
    const t = now();
    if (lock && t < lock.expiresMs) return lock.token === token && lock.holder === holder;
    locks.set(key, { holder, token, expiresMs: t + PI_LOCK_TTL_MS });
    return true;
  }

  /** @param {string} key */
  function extend(key) {
    const lock = locks.get(key);
    if (lock) lock.expiresMs = now() + PI_LOCK_TTL_MS;
  }

  /** @param {string} site */
  async function listWorlds(site) {
    let names;
    try {
      names = await readdir(join(root, site));
    } catch {
      return [];
    }
    const worlds = [];
    for (const name of names.filter(visible).sort()) {
      if (!WORLD_ID_PATTERN.test(name)) continue;
      const meta = await readJson(join(root, site, name, 'meta.json'));
      worlds.push({ id: name, meta: isObject(meta) ? meta : null });
    }
    return worlds;
  }

  /**
   * @param {string} site @param {string} id @param {unknown} meta @returns {Promise<Reply>}
   */
  function createWorld(site, id, meta) {
    // The outer queue keeps the world count honest while two creates race.
    return enqueue(`${site}/`, () =>
      enqueue(`${site}/${id}`, async () => {
        const dir = worldDir(site, id);
        if (await exists(dir)) return refused('exists');
        const siteDir = join(root, site);
        await mkdir(siteDir, { recursive: true });
        const count = (await readdir(siteDir)).filter(visible).length;
        if (count >= maxWorlds) return refused('full');
        // Built beside the final name, so a reader never sees a world without its meta.
        const staging = join(siteDir, `.tmp-${randomBytes(6).toString('hex')}`);
        await mkdir(staging);
        await writeFile(join(staging, 'meta.json'), JSON.stringify(meta));
        await rename(staging, dir);
        return ok();
      }),
    );
  }

  /** @param {string} site @param {string} id @returns {Promise<Reply>} */
  function loadWorld(site, id) {
    return enqueue(`${site}/${id}`, async () => {
      const dir = worldDir(site, id);
      if (!(await exists(dir))) return refused('notFound');
      const meta = await readJson(join(dir, 'meta.json'));
      /** @type {string[]} */
      let names = [];
      try {
        names = (await readdir(join(dir, 'chunks'))).filter(visible).sort();
      } catch {
        // No chunk written yet.
      }
      const chunks = [];
      for (const name of names) {
        const record = await readJson(join(dir, 'chunks', name));
        // A broken record stays in the answer as null: the client calls the world damaged.
        if (record !== undefined) chunks.push(record);
      }
      return ok({ meta: meta === undefined ? null : meta, chunks });
    });
  }

  /**
   * @param {string} site @param {string} id @param {Record<string, string | string[] | undefined>} headers
   * @param {(dir: string) => Promise<void>} write @returns {Promise<Reply>}
   */
  function writeWorld(site, id, headers, write) {
    return enqueue(`${site}/${id}`, async () => {
      const dir = worldDir(site, id);
      if (!(await exists(dir))) return refused('notFound');
      if (!admit(`${site}/${id}`, headers)) return refused('elsewhere');
      await write(dir);
      return ok();
    });
  }

  /** @param {string} site @param {string} id @param {Record<string, string | string[] | undefined>} headers */
  function deleteWorld(site, id, headers) {
    return enqueue(`${site}/${id}`, async () => {
      const dir = worldDir(site, id);
      const key = `${site}/${id}`;
      if (!(await exists(dir))) {
        locks.delete(key);
        return ok();
      }
      if (!admit(key, headers)) return refused('elsewhere');
      const trash = join(root, site, `.trash-${randomBytes(6).toString('hex')}`);
      await rename(dir, trash);
      await rm(trash, { recursive: true, force: true });
      locks.delete(key);
      return ok();
    });
  }

  /** @param {string} site @param {string} id @param {unknown} holder @returns {Promise<Reply>} */
  function acquire(site, id, holder) {
    if (typeof holder !== 'string' || !LOCK_ID_PATTERN.test(holder)) throw new BadRequest('holder');
    return enqueue(`${site}/${id}`, async () => {
      if (!(await exists(worldDir(site, id)))) return refused('notFound');
      const key = `${site}/${id}`;
      const lock = locks.get(key);
      const t = now();
      if (lock && t < lock.expiresMs && lock.holder !== holder) return refused('elsewhere');
      const token = randomToken();
      locks.set(key, { holder, token, expiresMs: t + PI_LOCK_TTL_MS });
      return ok({ token, ttlMs: PI_LOCK_TTL_MS });
    });
  }

  /** @param {string} site @param {string} id @param {Record<string, string | string[] | undefined>} headers */
  function beat(site, id, headers) {
    return enqueue(`${site}/${id}`, async () => {
      if (!(await exists(worldDir(site, id)))) return refused('notFound');
      const key = `${site}/${id}`;
      if (!admit(key, headers)) return refused('elsewhere');
      extend(key);
      return ok({ ttlMs: PI_LOCK_TTL_MS });
    });
  }

  /** A stale token is answered ok and leaves the current lock alone. @param {string} site @param {string} id @param {Record<string, string | string[] | undefined>} headers @returns {Promise<Reply>} */
  function release(site, id, headers) {
    return enqueue(`${site}/${id}`, async () => {
      const key = `${site}/${id}`;
      const lock = locks.get(key);
      if (lock && lock.token === headers['x-mc-token'] && lock.holder === headers['x-mc-holder'])
        locks.delete(key);
      return ok();
    });
  }

  /**
   * @param {import('node:http').IncomingMessage} req
   * @returns {Promise<unknown>} the parsed body (undefined for an empty one)
   */
  function readBody(req) {
    return new Promise((resolve, reject) => {
      /** @type {Buffer[]} */
      const parts = [];
      let size = 0;
      let tooLarge = false;
      req.on('data', (/** @type {Buffer} */ chunk) => {
        size += chunk.length;
        // Keep draining so the client gets its answer instead of a reset connection.
        if (size > STORAGE_MAX_BODY_BYTES) tooLarge = true;
        else parts.push(chunk);
      });
      req.on('error', reject);
      req.on('end', () => {
        if (tooLarge) return reject(new BadRequest('body too large', 413));
        if (size === 0) return resolve(undefined);
        try {
          resolve(JSON.parse(Buffer.concat(parts).toString('utf8')));
        } catch {
          reject(new BadRequest('body is not JSON'));
        }
      });
    });
  }

  /**
   * @param {import('node:http').IncomingMessage} req
   * @returns {Promise<Reply>}
   */
  async function route(req) {
    const url = new URL(req.url ?? '/', 'http://storage.invalid');
    if (!url.pathname.startsWith(STORAGE_PATH_PREFIX)) return { status: 404, body: { ok: false } };
    const method = req.method ?? 'GET';
    const parts = url.pathname.slice(STORAGE_PATH_PREFIX.length).split('/');
    if (parts[parts.length - 1] === '') parts.pop();
    /** @param {string[]} allowed @returns {Reply | null} */
    const methodCheck = (allowed) =>
      allowed.includes(method) ? null : { status: 405, body: { ok: false } };

    if (parts.length === 1 && parts[0] === 'health') {
      return methodCheck(['GET']) ?? ok({ version: STORAGE_API_VERSION });
    }
    if (parts[0] !== 'worlds' || parts.length > 4) return { status: 404, body: { ok: false } };

    const site = req.headers['x-mc-site'];
    if (typeof site !== 'string' || !SITE_PATTERN.test(site)) throw new BadRequest('site');
    /** @type {string} */
    let id = '';
    if (parts.length > 1) {
      try {
        id = decodeURIComponent(parts[1]);
      } catch {
        throw new BadRequest('world id');
      }
      if (!WORLD_ID_PATTERN.test(id)) throw new BadRequest('world id');
    }
    const sub = parts.slice(2).join('/');

    if (parts.length === 1) {
      return methodCheck(['GET']) ?? ok({ worlds: await listWorlds(site) });
    }
    if (sub === '') {
      const bad = methodCheck(['GET', 'POST', 'DELETE']);
      if (bad) return bad;
      const body = await readBody(req);
      if (method === 'GET') return loadWorld(site, id);
      if (method === 'DELETE') return deleteWorld(site, id, req.headers);
      if (!isObject(body) || !isObject(body.meta)) throw new BadRequest('meta');
      return createWorld(site, id, body.meta);
    }
    if (sub === 'meta') {
      const bad = methodCheck(['PUT']);
      if (bad) return bad;
      const body = await readBody(req);
      if (!isObject(body) || !isObject(body.meta)) throw new BadRequest('meta');
      const meta = body.meta;
      return writeWorld(site, id, req.headers, (dir) => writeAtomic(join(dir, 'meta.json'), meta));
    }
    if (sub === 'chunks') {
      const bad = methodCheck(['PUT']);
      if (bad) return bad;
      const body = await readBody(req);
      if (!isObject(body) || !Array.isArray(body.chunks)) throw new BadRequest('chunks');
      if (body.chunks.length > STORAGE_CHUNKS_PER_REQUEST) throw new BadRequest('too many chunks');
      /** @type {{ key: string, record: Record<string, unknown> }[]} */
      const entries = [];
      for (const entry of body.chunks) {
        if (
          !isObject(entry) ||
          typeof entry.key !== 'string' ||
          !CHUNK_KEY_PATTERN.test(entry.key) ||
          !isObject(entry.record)
        )
          throw new BadRequest('chunk entry');
        entries.push({ key: entry.key, record: entry.record });
      }
      return writeWorld(site, id, req.headers, async (dir) => {
        await mkdir(join(dir, 'chunks'), { recursive: true });
        for (const { key, record } of entries)
          await writeAtomic(join(dir, 'chunks', `${key.replace(',', '_')}.json`), record);
      });
    }
    if (sub === 'lock') {
      const bad = methodCheck(['POST', 'DELETE']);
      if (bad) return bad;
      const body = await readBody(req);
      if (method === 'DELETE') return release(site, id, req.headers);
      if (!isObject(body)) throw new BadRequest('holder');
      return acquire(site, id, body.holder);
    }
    if (sub === 'lock/beat') {
      const bad = methodCheck(['POST']);
      if (bad) return bad;
      await readBody(req);
      return beat(site, id, req.headers);
    }
    return { status: 404, body: { ok: false } };
  }

  return (req, res) => {
    route(req)
      .catch(
        /** @returns {Reply} */ (error) => {
          if (error instanceof BadRequest)
            return { status: error.status, body: { ok: false, error: error.message } };
          return { status: 500, body: { ok: false, error: 'server' } };
        },
      )
      .then((reply) => {
        const text = JSON.stringify(reply.body);
        res.writeHead(reply.status, {
          'Content-Type': 'application/json',
          'Cache-Control': 'no-store',
          'Content-Length': Buffer.byteLength(text),
        });
        res.end(text);
      });
  };
}
