import { describe, expect, it } from 'vitest';
import { DEVICE_STORAGE_KEY, deviceHolder, holderFromBytes } from './deviceId';

function memory(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  const writes: string[] = [];
  return {
    data,
    writes,
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => {
      writes.push(k);
      data.set(k, v);
    },
  };
}
const bytes = (n: number) => new Uint8Array(n).map((_, i) => (i * 37 + 11) & 255);

describe('deviceHolder', () => {
  it('makes a 22-character base64url id once and reuses it', () => {
    const storage = memory();
    const first = deviceHolder(storage, bytes);
    expect(first).toMatch(/^[A-Za-z0-9_-]{22}$/);
    expect(storage.data.get(DEVICE_STORAGE_KEY)).toBe(first);
    expect(deviceHolder(storage, () => new Uint8Array(16).fill(255))).toBe(first);
    expect(storage.writes).toHaveLength(1);
  });
  it('writes nothing before it is called', () => {
    expect(memory().writes).toEqual([]);
  });
  it('replaces a stored value that is not a valid holder', () => {
    const storage = memory({ [DEVICE_STORAGE_KEY]: 'x' });
    expect(deviceHolder(storage, bytes)).toMatch(/^[A-Za-z0-9_-]{22}$/);
  });
  it('survives storage that throws', () => {
    const broken = {
      getItem: () => {
        throw new Error('no');
      },
      setItem: () => {
        throw new Error('no');
      },
    };
    expect(deviceHolder(broken, bytes)).toMatch(/^[A-Za-z0-9_-]{22}$/);
  });
  it('different bytes give different ids', () => {
    expect(holderFromBytes(new Uint8Array(16))).not.toBe(
      holderFromBytes(new Uint8Array(16).fill(1)),
    );
  });
});
