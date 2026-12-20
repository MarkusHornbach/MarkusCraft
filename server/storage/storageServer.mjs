// The storage server's command line: serves `storageCore.mjs` on a port or a Unix socket.
// @ts-check
import { createServer } from 'node:http';
import { rmSync } from 'node:fs';
import { mkdtemp, rm, unlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { createStorageHandler } from './storageCore.mjs';

/**
 * @typedef {{ root?: string, temp?: boolean, port?: number, host?: string, socket?: string }} ServerOptions
 */

/**
 * Starts the server; resolves once it listens. `close()` stops it and removes a temporary root.
 * @param {ServerOptions} options
 */
export async function startStorageServer(options) {
  if (!options.root && !options.temp) throw new Error('--root <dir> or --temp is required');
  const root = options.root ?? (await mkdtemp(join(tmpdir(), 'markuscraft-storage-')));
  const server = createServer(createStorageHandler({ root }));
  if (options.socket) {
    // A socket left by a crashed run would make listen fail.
    await unlink(options.socket).catch(() => undefined);
  }
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    if (options.socket) server.listen(options.socket, () => resolve(undefined));
    else server.listen(options.port ?? 0, options.host ?? '127.0.0.1', () => resolve(undefined));
  });
  return {
    server,
    root,
    async close() {
      await new Promise((resolve) => {
        server.close(() => resolve(undefined));
        server.closeAllConnections();
      });
      if (options.temp) await rm(root, { recursive: true, force: true });
    },
  };
}

/** @param {string[]} argv @returns {ServerOptions} */
export function parseOptions(argv) {
  const { values } = parseArgs({
    args: argv,
    options: {
      root: { type: 'string' },
      temp: { type: 'boolean' },
      port: { type: 'string' },
      host: { type: 'string' },
      socket: { type: 'string' },
    },
  });
  /** @type {ServerOptions} */
  const options = {
    root: values.root,
    temp: values.temp,
    host: values.host,
    socket: values.socket,
  };
  if (values.port !== undefined) options.port = Number(values.port);
  return options;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const options = parseOptions(process.argv.slice(2));
  const running = await startStorageServer(options);
  const cleanup = () => {
    if (options.temp) rmSync(running.root, { recursive: true, force: true });
  };
  process.on('exit', cleanup);
  for (const signal of ['SIGINT', 'SIGTERM'])
    process.on(signal, () => {
      cleanup();
      process.exit(0);
    });
  console.log('storage server listening');
}
