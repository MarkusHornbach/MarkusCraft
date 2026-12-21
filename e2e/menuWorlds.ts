// Helpers of the world list specs (Menu 1a): a seeded set of worlds and the row measurements.
import type { Page } from '@playwright/test';

const DAY_MS = 86_400_000;

type WorldRecord = Record<string, unknown> & { id: string; name: string; playedMs: number };

/** The first world record in IndexedDB (the page must already have created one). */
function firstRecord(page: Page): Promise<WorldRecord> {
  return page.evaluate(
    () =>
      new Promise<WorldRecord>((resolve, reject) => {
        const open = indexedDB.open('markuscraft');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const all = open.result.transaction('worlds').objectStore('worlds').getAll();
          all.onsuccess = () => {
            open.result.close();
            resolve((all.result as WorldRecord[])[0]);
          };
        };
      }),
  );
}

function putRecords(page: Page, records: unknown[]): Promise<void> {
  return page.evaluate(
    (list) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('markuscraft');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const tx = open.result.transaction('worlds', 'readwrite');
          for (const record of list) tx.objectStore('worlds').put(record);
          tx.oncomplete = () => {
            open.result.close();
            resolve();
          };
          tx.onerror = () => reject(tx.error);
        };
      }),
    records,
  );
}

/** Writes a world to the Pi store of `site` (the page's own origin serves the storage API). */
export async function putPiWorld(page: Page, site: string, meta: WorldRecord): Promise<void> {
  const status = await page.evaluate(
    async ([siteName, body, id]) => {
      const response = await fetch(`/api/storage/v1/worlds/${id}`, {
        method: 'POST',
        headers: { 'X-MC-Site': siteName, 'Content-Type': 'application/json' },
        body,
      });
      return response.status;
    },
    [site, JSON.stringify({ meta }), meta.id],
  );
  if (status !== 200 && status !== 201) throw new Error(`Pi world write failed: ${status}`);
}

/** Clones of the stored world, one per name, played `i + 1` days before it. */
export async function seedListWorlds(
  page: Page,
  names: string[],
  options: { site?: string; piNames?: string[] } = {},
): Promise<void> {
  const base = await firstRecord(page);
  const device: unknown[] = [];
  for (const [i, name] of names.entries()) {
    const record = { ...base, id: `wmenu-${i}`, name, playedMs: base.playedMs - (i + 1) * DAY_MS };
    if (options.site && options.piNames?.includes(name)) {
      await putPiWorld(page, options.site, record);
    } else {
      device.push(record);
    }
  }
  await putRecords(page, device);
  await page.reload();
  await page.locator('.world-menu[data-ready]').waitFor();
  await page.locator('.world-list-view:visible').waitFor();
}

/** A damaged and a newer-version world (as the "Damaged" specs of worldMenu.spec.ts). */
export function seedProblemWorlds(page: Page): Promise<void> {
  return putRecords(page, [
    { id: 'broken', name: 'Broken world', seed: 'oops' },
    { id: 'future', name: 'From the future', formatVersion: 99 },
  ]);
}

export interface RowFacts {
  name: string;
  children: string[];
  nameWidth: number;
  nameCut: boolean;
  height: number;
  rowRight: number;
  parts: { cls: string; whole: boolean; right: number }[];
  hasDate: boolean;
}

export interface ListFacts {
  rows: RowFacts[];
  listOverflow: number;
  menuOverflow: number;
  fullyVisible: number;
  listViewInside: boolean;
}

/** Widths, cuts and boxes of every row, and the overflow of list and menu. */
export function rowFacts(page: Page): Promise<ListFacts> {
  return page.evaluate(() => {
    const list = document.querySelector<HTMLElement>('.world-list');
    const menu = document.querySelector<HTMLElement>('.world-menu');
    const view = document.querySelector<HTMLElement>('.world-list-view');
    if (!list || !menu || !view) throw new Error('no list');
    const listBox = list.getBoundingClientRect();
    const rows = [...list.querySelectorAll<HTMLElement>('.world-row')].map((row) => {
      const box = row.getBoundingClientRect();
      const name = row.querySelector<HTMLElement>('.world-row-name');
      if (!name) throw new Error('no name');
      const parts = ['.world-location', '.world-row-date', '.world-row-problem'].flatMap((sel) =>
        [...row.querySelectorAll<HTMLElement>(sel)].map((el) => ({
          cls: sel,
          whole: el.scrollWidth <= el.clientWidth,
          right: el.getBoundingClientRect().right,
        })),
      );
      return {
        name: name.textContent ?? '',
        children: [...row.children].map((c) => c.className),
        nameWidth: name.getBoundingClientRect().width,
        nameCut: name.scrollWidth > name.clientWidth,
        height: box.height,
        rowRight: box.right,
        parts,
        hasDate: row.querySelector('.world-row-date') !== null,
      };
    });
    const fullyVisible = [...list.querySelectorAll<HTMLElement>('.world-row')].filter((row) => {
      const box = row.getBoundingClientRect();
      return box.top >= listBox.top - 0.5 && box.bottom <= listBox.bottom + 0.5;
    }).length;
    const viewBox = view.getBoundingClientRect();
    return {
      rows,
      listOverflow: list.scrollWidth - list.clientWidth,
      menuOverflow: menu.scrollWidth - menu.clientWidth,
      fullyVisible,
      listViewInside: viewBox.top >= 0 && viewBox.bottom <= window.innerHeight,
    };
  });
}
