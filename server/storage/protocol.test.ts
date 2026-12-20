import { describe, expect, it } from 'vitest';
import {
  PI_LOCK_TTL_MS as CLIENT_TTL,
  PI_STORAGE_PATH,
  STORAGE_CHUNKS_PER_REQUEST as CLIENT_CHUNKS,
} from '../../src/game/config';
import { chunkKey } from '../../src/world/chunk';
import { isWorldId } from '../../src/save/saveFormat';
import {
  CHUNK_KEY_PATTERN,
  PI_LOCK_TTL_MS,
  STORAGE_CHUNKS_PER_REQUEST,
  STORAGE_PATH_PREFIX,
  WORLD_ID_PATTERN,
} from './protocol.mjs';

describe('Storage 1 AC-A5: client and server constants agree', () => {
  it('shares the limits, the lock expiry and the path', () => {
    expect(CLIENT_CHUNKS).toBe(STORAGE_CHUNKS_PER_REQUEST);
    expect(CLIENT_TTL).toBe(PI_LOCK_TTL_MS);
    expect(STORAGE_PATH_PREFIX).toBe(`/${PI_STORAGE_PATH}`);
  });

  it('accepts what the client writes: chunk keys and world ids', () => {
    for (const [cx, cz] of [
      [0, 0],
      [-5, 12],
      [1234567, -1234567],
    ])
      expect(CHUNK_KEY_PATTERN.test(chunkKey(cx, cz))).toBe(true);
    for (const id of ['w1', 'w8x2k1-abc123def', 'a_b-C']) {
      expect(isWorldId(id)).toBe(true);
      expect(WORLD_ID_PATTERN.test(id)).toBe(true);
    }
    expect(WORLD_ID_PATTERN.test('../x')).toBe(false);
  });
});
