// Dev tool (Trial 1h): lets an agent play the game by what a person sees: a picture, the texts on
// the screen and keys. The game's time stands still between two calls.
//   npm run build && npm run preview
//   node scripts/playerEyes.mjs serve <pictureDir> <logFile> [labId] [maxCalls] [port]
//   node scripts/playerEyes.mjs do "<commands>" [port]
// Commands and what they mean: HELP below (`do help` prints them).
import { appendFileSync, mkdirSync } from 'node:fs';
import { createServer, request } from 'node:http';

const HELP = `You play a game in first person. Time stands still until you act.
One call may hold several commands, separated by ";". Each call answers with the texts on
the screen (also those that came and went) and a new picture (960 x 540).
  look left|right|up|down <degrees>     turn the head
  hold <keys> <seconds>                 hold keys: W A S D walk, Shift runs, Space jumps; e.g. hold W+Shift 2
  dig <seconds>                         hold the left mouse button on what the crosshair (+) shows
  use                                   right mouse button once: read, open, place, put in
  eat                                   hold the right mouse button with food in the hand
  fight <seconds> [keys]                keep the crosshair on the nearest creature before you and
                                        strike again and again, keys held meanwhile; e.g. fight 3 S
  key <name>                            press a key: 1 to 9 (what is in the hand), E inventory, M map, Escape closes
  mouse <x> <y> [right|shift]           click at a point of the picture (in menus only)
  point <x> <y>                         move the mouse there without a click (in menus only)
  scroll <x> <y> up|down                turn the mouse wheel at a point of the picture (in menus only)
  wait <seconds>                        let time pass`;

const [, , verb, ...rest] = process.argv;
const PORT = 4299;

if (verb === 'do') ask(rest[0] ?? 'help', Number(rest[1] ?? PORT));
else if (verb === 'serve') await serve();
else console.log('serve | do; see the head of this file');

function ask(text, port) {
  const req = request({ host: '127.0.0.1', port, method: 'POST' }, (res) => {
    res.setEncoding('utf8');
    res.on('data', (d) => process.stdout.write(d));
  });
  req.on('error', (e) => console.log(`The game is not running (${e.message}).`));
  req.end(text);
}

async function serve() {
  const { chromium } = await import('@playwright/test');
  const [dir, log, lab = 'trial', max = '150', port = String(PORT)] = rest;
  mkdirSync(dir, { recursive: true });
  const browser = await chromium.launch({
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
  });
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  page.on('pageerror', (e) => note({ pageerror: e.message }));
  await page.goto(`http://localhost:4173/?test=1&lab=${lab}`);
  await page.waitForFunction(() => window.__mc?.isReady(), null, { timeout: 60_000 });
  await page.evaluate(() => window.__mc.whenIdle());

  let calls = 0;
  let seconds = 0;
  const note = (o) => appendFileSync(log, `${JSON.stringify(o)}\n`);

  /** The texts a person sees now, top to bottom. */
  const texts = () =>
    page.evaluate(() => {
      const out = [];
      const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      for (let n = walk.nextNode(); n; n = walk.nextNode()) {
        const el = n.parentElement;
        const text = n.textContent.trim();
        if (!text || !el || ['SCRIPT', 'STYLE'].includes(el.tagName)) continue;
        if (!el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.bottom < 0 || r.top > innerHeight) continue;
        out.push(text);
      }
      return out;
    });

  /** Lets game time pass in slices, collecting what comes and goes on the screen. */
  async function pass(time, seen, slice) {
    const steps = Math.max(1, Math.round(time * 60));
    for (let done = 0; done < steps; done += 15) {
      if (slice) await slice();
      await page.evaluate((n) => window.__mc.step(n), Math.min(15, steps - done));
      for (const t of await texts()) seen.add(t);
    }
    seconds += steps / 60;
    await page.evaluate(() => window.__mc.whenIdle());
  }

  const KEYS = { W: 'KeyW', A: 'KeyA', S: 'KeyS', D: 'KeyD', SHIFT: 'ShiftLeft', SPACE: 'Space' };
  const keysOf = (text) =>
    text.split('+').map((k) => {
      const key = KEYS[k.toUpperCase()];
      if (!key) throw new Error(`no such key to hold: ${k}`);
      return key;
    });
  const secondsOf = (text) => {
    const s = Number(text);
    if (!(s > 0)) throw new Error(`how many seconds? "${text}"`);
    return Math.min(s, 30);
  };

  async function held(keys, act) {
    for (const k of keys) await page.keyboard.down(k);
    try {
      await act();
    } finally {
      for (const k of keys) await page.keyboard.up(k);
    }
  }

  async function button(name, act) {
    await page.mouse.move(480, 270);
    await page.mouse.down({ button: name });
    try {
      await act();
    } finally {
      await page.mouse.up({ button: name });
    }
  }

  async function run(command, seen) {
    const [name, ...args] = command.trim().split(/\s+/);
    switch (name.toLowerCase()) {
      case 'look': {
        const angle = (Number(args[1]) * Math.PI) / 180;
        const dir = { left: [1, 0], right: [-1, 0], up: [0, 1], down: [0, -1] }[args[0]];
        if (!dir || !(angle > 0)) throw new Error('look left|right|up|down <degrees>');
        await page.evaluate(
          ([y, p]) => {
            const { yaw, pitch } = window.__mc.getState().player;
            const top = Math.PI / 2 - 0.01;
            window.__mc.setPlayer({
              yaw: yaw + y,
              pitch: Math.max(-top, Math.min(top, pitch + p)),
            });
          },
          [dir[0] * angle, dir[1] * angle],
        );
        return pass(0.1, seen);
      }
      case 'hold':
        return held(keysOf(args[0] ?? ''), () => pass(secondsOf(args[1]), seen));
      case 'dig':
        return button('left', () => pass(secondsOf(args[0]), seen));
      case 'use':
        return button('right', () => pass(0.05, seen));
      case 'eat':
        return button('right', () => pass(2, seen));
      case 'fight':
        return held(args[1] ? keysOf(args[1]) : [], () =>
          pass(secondsOf(args[0]), seen, () =>
            page.evaluate(() => {
              const mc = window.__mc;
              const { x, y, z, yaw } = mc.getState().player;
              const near = mc
                .creatures()
                .filter((c) => c.state !== 'dying' && Math.abs(c.y - y) < 4)
                .map((c) => ({ id: c.id, dx: c.x - x, dz: c.z - z }))
                .map((c) => ({ ...c, d: Math.hypot(c.dx, c.dz) }))
                // In front of the player, as far as an eye follows a creature.
                .filter((c) => c.d < 8 && -Math.sin(yaw) * c.dx - Math.cos(yaw) * c.dz > -0.3 * c.d)
                .sort((a, b) => a.d - b.d)[0];
              if (near && mc.aimAt(near.id) && mc.attackCooldown().readyInMs <= 0) mc.hit();
            }),
          ),
        );
      case 'key': {
        const key = args[0] ?? '';
        const code = /^[1-9]$/.test(key)
          ? `Digit${key}`
          : { E: 'KeyE', M: 'KeyM', Z: 'KeyZ', ESCAPE: 'Escape' }[key.toUpperCase()];
        if (!code) throw new Error(`no such key: ${key}`);
        await page.keyboard.press(code);
        return pass(0.1, seen);
      }
      case 'mouse':
      case 'point': {
        const [x, y] = args.map(Number);
        if (!(x >= 0 && x < 960 && y >= 0 && y < 540)) throw new Error('a point of the picture');
        await page.mouse.move(x, y);
        if (name === 'mouse') {
          if (args[2] === 'shift') await page.keyboard.down('Shift');
          await page.mouse.click(x, y, { button: args[2] === 'right' ? 'right' : 'left' });
          if (args[2] === 'shift') await page.keyboard.up('Shift');
        }
        return pass(0.1, seen);
      }
      case 'scroll': {
        const [x, y] = args.map(Number);
        if (!(x >= 0 && x < 960 && y >= 0 && y < 540)) throw new Error('a point of the picture');
        await page.mouse.move(x, y);
        await page.mouse.wheel(0, args[2] === 'up' ? -150 : 150);
        return pass(0.2, seen);
      }
      case 'wait':
        return pass(secondsOf(args[0]), seen);
      default:
        throw new Error(`no such command: ${name}`);
    }
  }

  async function answer(text) {
    if (text.trim() === 'help') return `${HELP}\nYou have ${max} calls.\n`;
    if (calls >= Number(max)) return 'No calls are left. The game is over.\n';
    calls++;
    const seen = new Set();
    let trouble = '';
    try {
      for (const c of text.split(';')) if (c.trim()) await run(c, seen);
    } catch (e) {
      trouble = `NOT DONE: ${e.message.split('\n')[0]}\n`;
    }
    const now = await texts();
    const file = `${dir}/${String(calls).padStart(3, '0')}.png`;
    await page.screenshot({ path: file });
    const state = await page.evaluate(() => {
      const s = window.__mc.getState();
      const { x, y, z } = s.player;
      return {
        at: [x, y, z].map((v) => Math.round(v * 10) / 10),
        health: s.health,
        time: Math.round(s.time * 1000) / 1000,
        flags: s.flags,
        done: s.progress?.done,
        bag: s.inventory.slots.filter(Boolean).map((i) => [i.item, i.count]),
      };
    });
    note({ call: calls, seconds: Math.round(seconds), text, trouble, ...state });
    const gone = [...seen].filter((t) => !now.includes(t));
    return (
      `${trouble}Call ${calls} of ${max}. Picture: ${file}\nOn the screen: ${now.join(' | ')}\n` +
      (gone.length > 0 ? `Came and went: ${gone.join(' | ')}\n` : '')
    );
  }

  let queue = Promise.resolve();
  createServer((req, res) => {
    let body = '';
    req.on('data', (d) => (body += d));
    req.on('end', () => {
      queue = queue.then(async () => {
        res.setHeader('content-type', 'text/plain; charset=utf-8');
        try {
          res.end(await answer(body));
        } catch (e) {
          res.end(`The game broke: ${e.message}\n`);
        }
      });
    });
  }).listen(Number(port), '127.0.0.1', () => console.log(`ready on ${port}`));
}
