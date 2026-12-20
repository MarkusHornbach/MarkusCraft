// Test helper: a real storage server in this process, on a temporary root, with a PiStore for it.
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createStorageHandler } from '../../server/storage/storageCore.mjs';
import { PiStore } from '../game/piStore';

export interface PiHarness {
  store: PiStore;
  root: string;
  site: string;
  baseUrl: string;
  server: Server;
  /** Writes a raw meta.json beside the server's own files. */
  plantRaw(id: string, raw: unknown): Promise<void>;
  dispose(): Promise<void>;
}

export interface PiHarnessOptions {
  site?: string;
  holder?: string;
  now?: () => number;
  randomToken?: () => string;
  root?: string;
  port?: number;
}

export async function makePiHarness(options: PiHarnessOptions = {}): Promise<PiHarness> {
  const ownRoot = options.root === undefined;
  const root = options.root ?? (await mkdtemp(join(tmpdir(), 'mc-storage-test-')));
  const site = options.site ?? 'test';
  const server = createServer(
    createStorageHandler({ root, now: options.now, randomToken: options.randomToken }),
  );
  await new Promise<void>((resolve) => server.listen(options.port ?? 0, '127.0.0.1', resolve));
  const port = (server.address() as AddressInfo).port;
  const baseUrl = `http://127.0.0.1:${port}/api/storage/v1/`;
  const holder = options.holder ?? 'holder-test-device';
  const store = new PiStore({ baseUrl, site, holder: () => holder, fetch });
  return {
    store,
    root,
    site,
    baseUrl,
    server,
    async plantRaw(id, raw) {
      await mkdir(join(root, site, id), { recursive: true });
      await writeFile(join(root, site, id, 'meta.json'), JSON.stringify(raw));
    },
    async dispose() {
      server.closeAllConnections();
      await new Promise((resolve) => server.close(resolve));
      if (ownRoot) await rm(root, { recursive: true, force: true });
    },
  };
}
