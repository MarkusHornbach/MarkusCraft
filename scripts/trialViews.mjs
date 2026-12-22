// Dev tool (Trial 1h): pictures of every place of the Old Works from the player's eyes.
// Usage: npm run build && npm run preview, then
//   node scripts/trialViews.mjs <outDir> [day|night] [only,these,views]
import { mkdirSync } from 'node:fs';
import { chromium } from '@playwright/test';

const [, , out = 'views', when = 'day', only] = process.argv;
const TIME = when === 'night' ? 0.7 : 0.2;
const TORCH = 19;
/** The gate's front row in the world (`src/story/story3/site.ts`): views are written in work cells. */
const GATE = [123, 59];
const STEPS = 30;
const PLANKS = 9;
/** The open cells over the plates that make the count, but for one: the door stays as it is. */
const COUNT = [
  [14, 52, -3],
  [14, 52, 3],
  [11, 52, 0],
  [8, 52, 3],
];

/** name, feet [ahead, y, right], looked at [ahead, y, right], what is done first. */
const GROUPS = {
  trial: [
    ['far', [-45, 0, 2], [0, 60, 0]],
    ['near', [-16, 0, 3], [0, 57, 0]],
    ['start', [-4, 52, 0], [10, 53.6, 0]],
    ['gate-slates', [-3.5, 52, -0.6], [0, 53.2, -0.8]],
    ['gate-lamps', [-2, 52, 0], [1.2, 51, 0]],
    ['gate-lamps-inside', [0, 52, 0], [2.4, 51, 0]],
    ['gate-back', [6, 52, 0], [-4, 53.5, 0]],
    ['sketch-stone', [2, 52, 0.6], [1, 53.3, -2]],
    ['fire', [-4, 52, -1], [-4, 52.6, -6]],
    ['shed-outside', [-5, 52, -1], [-3, 53, 5]],
    ['shed-inside', [-4, 52, 4], [-2, 52.7, 6]],
    ['rock', [-14, 0, 10], ['rock']],
    ['rock-from-fire', [-8, 52, -4], ['rock']],
    ['meadow', [-3, 0, -13], ['meadow']],
    ['yard-entry', [3, 52, 0], [19, 55, 0]],
    ['yard-plates', [6, 52, -5], [11, 51, 0]],
    ['yard-panel', [13, 52, 0], [19, 56, 0]],
    ['yard-slate', [16, 52, 2], [19, 53.3, 3]],
    ['yard-well', [8, 52, 4], [5, 52.8, 5.5]],
    ['yard-stair-house', [12, 52, -3], [15, 53, -9]],
    ['wall-outside', [30, 0, -34], [30, 57, -23]],
    ['back-outside', [72, 0, 0], [60, 57, 0]],
  ],
  'trial-walk': [
    ['yard-panel-pressed', [12.6, 52, 1.5], [19, 56, 0], [], COUNT],
    ['walk-door', [16, 52, 0], [27, 53, 0]],
    ['walk-slate', [19, 52, 0], [22, 53.4, -2]],
    ['walk-window', [22, 51, 2.6], [22, 47, 4.2]],
    ['walk-window-slate', [22, 52, 1.8], [23, 52.5, 5]],
    ['walk-end-asleep', [24, 52, -0.5], [34, 52, 0.5]],
    ['walk-window-lit', [22, 51, 2.6], [22, 47, 4.2], ['window-cup']],
    ['walk-end-awake', [26, 52, -0.5], [34, 52, 0.5], ['walk-cup-1']],
    ['walk-pier', [32, 52, -0.5], [40, 53, 0], ['walk-cup-2']],
    ['cleft-from-pier', [33, 52, -0.5], [44, 42, -14]],
    ['cleft-floor', [36, 40, -8], [26, 44, -11]],
    ['cleft-up', [34, 40, -14], [34, 52, 0]],
    ['stair-head', [39, 52, 0], [41, 53.4, 0]],
    ['tower-stair', [40, 52, -1], [42, 49, -2]],
    ['tower-slit', [42, 52, -1], [50, 53.5, -1]],
  ],
  'trial-undercroft': [
    ['under-foot', [40, 35, 3], [40.5, 36, 14]],
    ['under-cup-1', [40, 35, 4.4], [40, 36, 21], ['under-cup-1']],
    ['under-run-1', [40, 35, 9], [40, 36, 21]],
    ['under-sun', [40, 35, 21], [57, 36, 21]],
    ['under-sun-up', [40, 35, 20], [40, 44, 22]],
    ['under-cup-2', [55, 35, 21], [57, 35.8, 22], ['under-cup-2']],
    ['under-back', [56, 35, 21], [40, 36, 21]],
    ['far-stair', [55, 35, 20], [55.5, 40, 12]],
    ['bunk-arrival', [58, 51, 17], [55, 53, 20]],
    ['bunk-beds', [56, 52, 20], [52, 52, 13]],
    ['bunk-beds-back', [55, 52, 10], [52, 52, 16]],
    ['bunk-signs', [57, 52, 19.5], [58, 53.2, 22]],
    ['bunk-slate', [55.5, 52, 20.5], [55, 53.2, 22]],
    ['bunk-window', [53, 52, 13.5], [40, 53, 4]],
    ['bunk-door', [55, 52, 12], [54, 53, 8]],
  ],
};
/** Places outside the Works, in world columns. */
const COLUMNS = { rock: [118, 54, 86], meadow: [124, 53, 28] };

mkdirSync(out, { recursive: true });
const browser = await chromium.launch({
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});

async function group(lab, views) {
  const wanted = views.filter(([name]) => !only || only.split(',').includes(name));
  if (wanted.length === 0) return;
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  page.on('pageerror', (e) => console.log('[pageerror]', e.message));
  await page.goto(`http://localhost:4173/?test=1&lab=${lab}&freeze=1`);
  await page.waitForFunction(() => window.__mc?.isReady(), null, { timeout: 60_000 });
  await page.keyboard.press('Escape');
  await page.evaluate((t) => window.__mc.setTime(t), TIME);
  for (const [name, from, to, cups, blocks] of views) {
    if (!wanted.some(([w]) => w === name) && !cups) continue;
    const target =
      typeof to[0] === 'string'
        ? COLUMNS[to[0]]
        : [GATE[0] + to[0] + 0.5, to[1], GATE[1] + to[2] + 0.5];
    const lit = await page.evaluate(
      async ({ x, y, z, target, cups, blocks, torch, steps, time }) => {
        const mc = window.__mc;
        const done = [];
        // A place far away has no ground yet: go there first, then stand on it.
        mc.setPlayer({ x, y: y || 80, z, mode: 'fly' });
        await mc.whenIdle();
        const feet = y || mc.surfaceY(Math.floor(x), Math.floor(z)) + 1;
        for (const [cx, cy, cz] of cups) {
          mc.give(torch, 1);
          const slot = mc.getState().inventory.slots.findIndex((s) => s?.item === torch);
          mc.setPlayer({ x: cx - 0.5, y: cy - 1, z: cz - 0.5, mode: 'fly' });
          done.push(mc.submit({ kind: 'place', x: cx, y: cy, z: cz, slot }));
          mc.step(6);
        }
        for (const [bx, by, bz, id] of blocks) mc.setBlock(bx, by, bz, id);
        const [dx, dy, dz] = [target[0] - x, target[1] - (feet + 1.62), target[2] - z];
        const pose = {
          x,
          y: feet,
          z,
          yaw: Math.atan2(-dx, -dz),
          pitch: Math.atan2(dy, Math.hypot(dx, dz)),
        };
        mc.setHealth(20);
        mc.setPlayer({ ...pose, mode: 'walk' });
        mc.step(steps);
        mc.setPlayer({ ...pose, mode: 'walk' });
        mc.setTime(time);
        await mc.whenIdle();
        return done;
      },
      {
        x: GATE[0] + from[0] + 0.5,
        y: from[1],
        z: GATE[1] + from[2] + 0.5,
        target,
        cups: (cups ?? []).map((c) => CUPS[c]),
        blocks: (blocks ?? []).map(([a, h, r]) => [GATE[0] + a, h, GATE[1] + r, PLANKS]),
        torch: TORCH,
        steps: STEPS,
        time: TIME,
      },
    );
    for (const answer of lit) if (answer && answer.ok === false) console.log(name, answer);
    // The chapter's or the trial's panel would cover the place.
    if (await page.locator('.guide-close').isVisible()) {
      await page.keyboard.press('Escape');
      await page.evaluate(() => window.__mc.whenIdle());
    }
    if (wanted.some(([w]) => w === name)) {
      await page.screenshot({ path: `${out}/${when}-${name}.png` });
    }
  }
  await page.close();
}

/** The lamp cups' open cells in the world (`src/story/story3/lampWalk.ts`). */
const CUPS = Object.fromEntries(
  Object.entries({
    'walk-cup-1': [26, 53, 1],
    'walk-cup-2': [33, 53, 1],
    'window-cup': [24, 52, 3],
    'under-cup-1': [41, 36, 4],
    'under-cup-2': [57, 36, 22],
  }).map(([name, [a, y, r]]) => [name, [GATE[0] + a, y, GATE[1] + r]]),
);

await Promise.all(Object.entries(GROUPS).map(([lab, views]) => group(lab, views)));
await browser.close();
