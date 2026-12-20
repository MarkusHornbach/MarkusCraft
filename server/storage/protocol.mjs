// Storage protocol v1: the constants the server enforces (the client keeps copies in config.ts).
// @ts-check

export const STORAGE_API_VERSION = 1;

/** The URL prefix every endpoint lives under. */
export const STORAGE_PATH_PREFIX = '/api/storage/v1/';

export const SITE_PATTERN = /^[a-z0-9][a-z0-9-]{0,39}$/;
export const WORLD_ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;
/** The client's `chunkKey(cx, cz)`. */
export const CHUNK_KEY_PATTERN = /^-?\d{1,7},-?\d{1,7}$/;
/** Lock holder and token. */
export const LOCK_ID_PATTERN = /^[A-Za-z0-9_-]{8,64}$/;

export const STORAGE_MAX_BODY_BYTES = 8 * 1024 * 1024;
export const STORAGE_CHUNKS_PER_REQUEST = 256;
export const STORAGE_MAX_WORLDS_PER_SITE = 1000;

/** How long a lock lives without a heartbeat. */
export const PI_LOCK_TTL_MS = 90_000;
