// Whether this page offers worlds on the Pi: the build variable `VITE_PI_STORAGE` and the URL
// parameters `pistore` and `pisite`. Pure parsing.
import { STORAGE_SITE_PATTERN } from './config';

export interface PiStorageConfig {
  /** The site sent as `X-MC-Site` (tests only), or null: nginx sets it. */
  site: string | null;
}

/**
 * `null`: the Pi option is off. `pistore=1` turns it on, `pistore=0` off (it wins over the
 * build variable); without the parameter the build variable `1` turns it on.
 */
export function piStorageFrom(env: { piStorage?: string }, search: string): PiStorageConfig | null {
  const query = new URLSearchParams(search);
  const param = query.get('pistore');
  const on = param === '1' ? true : param === '0' ? false : env.piStorage === '1';
  if (!on) return null;
  const site = query.get('pisite');
  return { site: site !== null && STORAGE_SITE_PATTERN.test(site) ? site : null };
}

/** The configuration of this page: the build's variable and the page's URL. */
export function readPiStorage(search: string): PiStorageConfig | null {
  const piStorage: unknown = import.meta.env.VITE_PI_STORAGE;
  return piStorageFrom(
    { piStorage: typeof piStorage === 'string' ? piStorage : undefined },
    search,
  );
}
