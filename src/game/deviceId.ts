// The device's holder id for Pi world locks. Storage is injected; created only on first use.

export const DEVICE_STORAGE_KEY = 'markuscraft.device.v1';

/** The part of `Storage` this needs (local storage in the browser). */
export interface HolderStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

const HOLDER_PATTERN = /^[A-Za-z0-9_-]{8,64}$/;
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

/** A 22-character base64url id (16 random bytes). */
export function holderFromBytes(bytes: Uint8Array): string {
  let text = '';
  // 16 bytes → 128 bits → 22 characters of 6 bits (the last one holds 2 bits).
  let bits = 0;
  let value = 0;
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 6) {
      bits -= 6;
      text += ALPHABET[(value >> bits) & 63];
    }
    value &= (1 << bits) - 1;
  }
  if (bits > 0) text += ALPHABET[(value << (6 - bits)) & 63];
  return text;
}

/** Reads the stored holder or makes and stores one. Storage that throws gives a fresh id. */
export function deviceHolder(
  storage: HolderStorage,
  randomBytes: (n: number) => Uint8Array,
): string {
  try {
    const stored = storage.getItem(DEVICE_STORAGE_KEY);
    if (stored !== null && HOLDER_PATTERN.test(stored)) return stored;
  } catch {
    // Unreadable storage: use an id for this page only.
  }
  const holder = holderFromBytes(randomBytes(16));
  try {
    storage.setItem(DEVICE_STORAGE_KEY, holder);
  } catch {
    // Not stored: the same page keeps its id through the PiStore's own cache.
  }
  return holder;
}
