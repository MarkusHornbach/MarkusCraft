// Phase 9 part D2: enemies in a room. The host's sim chases and strikes every member; a
// guest sees the wind-up as it arrives, its hearts fall, and the host sees its death.
import type { Page } from '@playwright/test';
import { expect, hostRoom, joinRoom, netOf, openTestPlayer, test, untilNet } from './multiplayer';

test.setTimeout(240_000);

// Wall clock: see `mpAnimals.spec.ts`.
const query = { animals: 'on', gen: '4', mode: 'gathering', health: 'on', roomclock: 'wall' };
const SNARLSTUMP = 3;

interface Row {
  id: number;
  species: number;
  x: number;
  z: number;
  state: string;
  tier: number;
}

function creatures(page: Page): Promise<Row[]> {
  return page.evaluate(() => window.__mc.creatures());
}

function hearts(page: Page): Promise<string | null> {
  return page.locator('.health-hearts').getAttribute('data-health');
}

/** Watches every frame how far the guest has ever drawn a Snarlstump wound up. */
async function watchWindup(page: Page): Promise<void> {
  await page.evaluate((species) => {
    const w = window as unknown as { windup: number };
    w.windup = 0;
    const look = () => {
      for (const row of window.__mc.creatures()) {
        if (row.species === species && row.drawn) w.windup = Math.max(w.windup, row.drawn.windup);
      }
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  }, SNARLSTUMP);
}

test('Phase 9D2 AC12.7: a guest sees the wind-up, is struck, dies; the host sees "Anna lost a fight"', async ({
  players,
}) => {
  const host = await openTestPlayer(players, { query });
  const guest = await openTestPlayer(players, { query });
  const code = await hostRoom(host.page);
  await joinRoom(guest.page, code, { name: 'Anna' });
  await watchWindup(guest.page);

  // A tier-1 Snarlstump camp three blocks beyond the guest, on the far side from the host.
  const h = (await host.page.evaluate(() => window.__mc.getState())).player;
  const g = (await guest.page.evaluate(() => window.__mc.getState())).player;
  const dx = g.x - h.x;
  const dz = g.z - h.z;
  const d = Math.hypot(dx, dz) || 1;
  const camp = { x: g.x + (dx / d) * 3, z: g.z + (dz / d) * 3 };
  await host.page.evaluate(
    ([species, x, z]) => window.__mc.spawnCamp(species, x, z, 1, 1),
    [SNARLSTUMP, camp.x, camp.z],
  );
  // The guest gets it with its tier.
  await expect
    .poll(async () => (await creatures(guest.page)).filter((c) => c.species === SNARLSTUMP), {
      timeout: 20_000,
    })
    .toHaveLength(1);
  expect((await creatures(guest.page)).find((c) => c.species === SNARLSTUMP)?.tier).toBe(1);

  // It winds up on the guest's screen, then the slam takes 2 points.
  await expect
    .poll(() => guest.page.evaluate(() => (window as unknown as { windup: number }).windup), {
      timeout: 30_000,
    })
    .toBeGreaterThan(0.5);
  await expect.poll(() => hearts(guest.page), { timeout: 30_000 }).toBe('18');

  // Standing still, ten slams kill: the overlay on the guest, the notice on the host.
  const overlay = guest.page.locator('.death-overlay');
  await expect(overlay).toHaveClass(/visible/, { timeout: 90_000 });
  await expect(overlay).toHaveText('You lost a fight');
  await untilNet(host.page, (n) => n.notices.includes('Anna lost a fight'), 10_000);
  expect((await netOf(guest.page)).notices).not.toContain('Anna lost a fight');
  // The fight on the dead guest ended at once on the host.
  const stump = (await creatures(host.page)).find((c) => c.species === SNARLSTUMP);
  expect(stump?.state).not.toBe('windup');
});
