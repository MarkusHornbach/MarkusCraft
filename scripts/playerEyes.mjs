// Dev tool (Trial 1h, Story 3 H13): lets an agent play the game by what a person sees: a picture,
// the texts on the screen and keys. The game's time stands still between two calls.
//   npm run build && npm run preview          (a pair also: npm run signal)
//   node scripts/playerEyes.mjs serve <pictureDir> <logFile> [lab=<id>] [story=<id> world=<folder> [from=<saved world>]]
//        [calls=150] [until=<flags, task ids>] [view=<chunks>] [port=4299] [lang=de] [pair=1]
//     lab: a scenario, never saved. world: the story's world, kept in that folder (the browser's
//     storage) after every call; an existing folder goes on where it was left. from: a new folder begins
//     with this file of src/testing/saved/, as a world of that story. until: once all these
//     are reached, the player is told that this part is over. pair: two players in
//     a room, in a scenario with the same bag and level; both act at the same time.
//   node scripts/playerEyes.mjs do "<commands>" [port] [player]
//   node scripts/playerEyes.mjs leg <pictureDir> <logFile> <calls> <until|-> [port]   the next player, same game
//   node scripts/playerEyes.mjs stop [port]
// Commands and what they mean: HELP below (`do help` prints them). The log is never shown to a player.
import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { createServer, request } from 'node:http';

const HELP = `You play a game in first person. Time stands still until you act.
One call may hold several commands, separated by ";". Each call answers with the texts on
the screen (also those that came and went) and a new picture (960 x 540).
  look left|right|up|down <degrees>     turn the head
  look at <x> <y>                       turn the head so that this point of the picture is at the crosshair
  hold <keys> <seconds>                 hold keys: W A S D walk, Shift runs, Space jumps; e.g. hold W+Shift 2
  dig <seconds>                         hold the left mouse button on what the crosshair (+) shows
  use                                   right mouse button once: read, open, place, put in, rest at a fire
  eat                                   hold the right mouse button with food in the hand
  fight <seconds> [keys]                keep the crosshair on the nearest creature before you and
                                        strike again and again, keys held meanwhile; e.g. fight 3 S
  key <name>                            press a key: 1 to 9 (what is in the hand), E inventory (also crafting
                                        and the book of tasks with its hints), M map, Escape closes
  click <text>                          click the button or line with this text (in menus only)
  mouse <x> <y> [right|shift]           click at a point of the picture (in menus only); shift moves
                                        a stack between chest and bag
  point <x> <y>                         move the mouse there without a click (in menus only)
  scroll <x> <y> up|down                turn the mouse wheel at a point of the picture (in menus only)
  wait <seconds>                        let time pass`;

const [, , verb, ...rest] = process.argv;
const PORT = 4299;
/** Steps per slice: alone, and in a room (`ROOM_STEP_SLICE` in `e2e/multiplayer.ts`). */
const SLICE = 15;
const ROOM_SLICE = 6;
/** How long a player of a pair waits for the other's call before acting alone (ms). */
const PAIR_WAIT_MS = 150_000;

if (verb === 'do') ask(`/${rest[2] ?? 1}`, rest[0] ?? 'help', Number(rest[1] ?? PORT));
else if (verb === 'leg') ask('/leg', JSON.stringify(rest.slice(0, 4)), Number(rest[4] ?? PORT));
else if (verb === 'stop') ask('/stop', '', Number(rest[0] ?? PORT));
else if (verb === 'serve') await serve();
else console.log('serve | do | leg | stop; see the head of this file');

function ask(path, text, port) {
  const req = request({ host: '127.0.0.1', port, path, method: 'POST' }, (res) => {
    res.setEncoding('utf8');
    res.on('data', (d) => process.stdout.write(d));
  });
  req.on('error', (e) => console.log(`The game is not running (${e.message}).`));
  req.end(text);
}

/** The flags and task ids that end a leg. */
function listOf(until) {
  return until && until !== '-' ? until.split(',') : [];
}

async function serve() {
  const { chromium } = await import('@playwright/test');
  const [dir, log, ...more] = rest;
  const options = Object.fromEntries(more.map((o) => o.split(/=(.*)/s).slice(0, 2)));
  const { lab, story, world, view = '8', lang, port = String(PORT) } = options;
  const pair = options.pair === '1';
  const leg = { dir, log, max: Number(options.calls ?? 150), until: listOf(options.until) };
  const launch = {
    viewport: { width: 960, height: 540 },
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
  };
  const query = new URLSearchParams({ test: '1', view, health: 'on', animals: 'on' });
  if (lang) for (const key of ['lang', 'help']) query.set(key, lang);
  if (pair) {
    query.set('signal', 'http://127.0.0.1:9000/');
    query.set('stun', 'none');
  }

  async function open(page, extra) {
    page.on('pageerror', (e) =>
      appendFileSync(leg.log, `${JSON.stringify({ pageerror: e.message })}\n`),
    );
    await page.goto(`http://localhost:4173/?${new URLSearchParams([...query, ...extra])}`);
    await page.waitForFunction(() => window.__mc?.isReady(), null, { timeout: 120_000 });
    await page.evaluate(() => window.__mc.whenIdle());
    return page;
  }

  const start = Object.entries(lab ? { lab } : { story: story ?? 'story-3' });
  if (world) start.push(['save', '1'], ['world', 'Player']);
  const isNew = world && !existsSync(world);
  const context = world
    ? await chromium.launchPersistentContext(world, launch)
    : await (await chromium.launch(launch)).newContext({ viewport: launch.viewport });
  if (isNew && options.from) {
    const saved = JSON.parse(readFileSync(options.from, 'utf8'));
    Object.assign(saved.meta, {
      name: 'Player',
      story: { ...saved.meta.story, id: story ?? 'story-3' },
    });
    // The game made its stores before the world is put into them.
    const page = await context.newPage();
    await page.goto('http://localhost:4173/');
    await page.locator('.world-menu[data-ready]').waitFor({ timeout: 60_000 });
    await page.evaluate(putWorld, saved);
    await page.close();
  }
  const pages = [await open(context.pages()[0] ?? (await context.newPage()), start)];
  if (pair) {
    const other = await context.browser().newContext({ viewport: launch.viewport });
    pages.push(await open(await other.newPage(), [['name', 'Two']]));
    const code = await pages[0].evaluate(() => window.__mc.net.host());
    await pages[1].evaluate((c) => window.__mc.net.join(c), code);
    await pages[1].waitForFunction(() => window.__mc.isReady(), null, { timeout: 120_000 });
    await settle();
    // One room time on both pages (`alignRoom` in `e2e/multiplayer.ts`).
    const times = await Promise.all(pages.map((p) => p.evaluate(() => window.__mc.net.roomTime())));
    for (const [i, p] of pages.entries()) {
      const behind = Math.round(((Math.max(...times) - times[i]) * 60) / 1000);
      if (behind > 0) await p.evaluate((n) => window.__mc.net.tick(n), behind);
    }
    await settle();
    // A scenario fills the host's bag only: the guest has come the same way.
    if (lab) {
      const guest = await pages[1].evaluate(() => window.__mc.getState().net.selfId);
      await pages[0].evaluate((id) => {
        const { progress } = window.__mc.getState();
        window.__mc.setProgress({ xp: progress.xp }, id);
        for (const s of window.__mc.getState().inventory.slots)
          if (s) window.__mc.give(s.item, s.count, id);
      }, guest);
      await settle();
    }
  }

  /** Waits until every message one page sent was handled by the other. */
  async function settle() {
    const deadline = Date.now() + 30_000;
    for (let last = ''; Date.now() < deadline;) {
      const reads = await Promise.all(
        pages.map((p) =>
          p.evaluate(() => {
            window.__mc.net.flush();
            return window.__mc.net.links().map((l) => [l.sent, l.received]);
          }),
        ),
      );
      const [a, b] = reads.map((r) => r[0]);
      const text = JSON.stringify(reads);
      if ((!a && !b) || (a && b && a[0] === b[1] && a[1] === b[0] && text === last)) break;
      last = text;
    }
    await Promise.all(pages.map((p) => p.evaluate(() => window.__mc.whenIdle())));
  }

  /** Players of a pair that act now, and those waiting for the next slice of time. */
  const acting = new Set();
  const waiting = [];
  /** One slice of the room's time: once every acting player has asked for it. */
  function roomSlice(player) {
    return new Promise((done) => {
      waiting.push({ player, done });
      void turnRoom();
    });
  }
  async function turnRoom() {
    if (waiting.length === 0 || waiting.length < acting.size) return;
    const now = waiting.splice(0);
    await Promise.all(pages.map((p) => p.evaluate((n) => window.__mc.step(n), ROOM_SLICE)));
    await settle();
    for (const w of now) w.done();
  }

  const players = pages.map((page, i) => makePlayer(page, i));

  function makePlayer(page, index) {
    let calls = 0;
    let seconds = 0;
    const note = (o) =>
      appendFileSync(leg.log, `${JSON.stringify(pair ? { player: index + 1, ...o } : o)}\n`);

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
      const size = pair ? ROOM_SLICE : SLICE;
      for (let done = 0; done < steps; done += size) {
        if (slice) await slice();
        if (pair) await roomSlice(index);
        else await page.evaluate((n) => window.__mc.step(n), Math.min(size, steps - done));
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

    const pointOf = (args) => {
      const [x, y] = args.map(Number);
      if (!(x >= 0 && x < 960 && y >= 0 && y < 540)) throw new Error('a point of the picture');
      return [x, y];
    };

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
          if (args[0] === 'at') {
            const [x, y] = pointOf(args.slice(1));
            await page.evaluate(lookAt, [x - 480, 270 - y]);
            return pass(0.1, seen);
          }
          const angle = (Number(args[1]) * Math.PI) / 180;
          const dir = { left: [1, 0], right: [-1, 0], up: [0, 1], down: [0, -1] }[args[0]];
          if (!dir || !(angle > 0))
            throw new Error('look left|right|up|down <degrees>, or look at <x> <y>');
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
                  .filter(
                    (c) => c.d < 8 && -Math.sin(yaw) * c.dx - Math.cos(yaw) * c.dz > -0.3 * c.d,
                  )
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
        case 'click': {
          const text = args.join(' ').replace(/^"|"$/g, '');
          const found = page.getByText(text).filter({ visible: true }).first();
          if ((await found.count()) === 0) throw new Error(`no such text on the screen: ${text}`);
          await found.click({ timeout: 3000 });
          return pass(0.1, seen);
        }
        case 'mouse':
        case 'point': {
          const [x, y] = pointOf(args);
          await page.mouse.move(x, y);
          if (name === 'mouse') {
            if (args[2] === 'shift') await page.keyboard.down('Shift');
            await page.mouse.click(x, y, { button: args[2] === 'right' ? 'right' : 'left' });
            if (args[2] === 'shift') await page.keyboard.up('Shift');
          }
          return pass(0.1, seen);
        }
        case 'scroll': {
          const [x, y] = pointOf(args);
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
      if (text.trim() === 'help') return `${HELP}\nYou have ${leg.max} calls.\n`;
      if (calls >= leg.max) return 'No calls are left. The game is over.\n';
      calls++;
      const seen = new Set();
      let trouble = '';
      try {
        for (const c of text.split(';')) if (c.trim()) await run(c, seen);
      } catch (e) {
        trouble = `NOT DONE: ${e.message.split('\n')[0]}\n`;
      }
      const now = await texts();
      const file = `${leg.dir}/${pair ? `player${index + 1}-` : ''}${String(calls).padStart(3, '0')}.png`;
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
      if (world) await page.evaluate(() => window.__mc.save());
      note({ call: calls, seconds: Math.round(seconds), text, trouble, ...state });
      const reached = new Set([...(state.flags ?? []), ...(state.done ?? []).map(String)]);
      const over = leg.until.length > 0 && leg.until.every((u) => reached.has(u));
      const gone = [...seen].filter((t) => !now.includes(t));
      return (
        `${trouble}Call ${calls} of ${leg.max}. Picture: ${file}\nOn the screen: ${now.join(' | ')}\n` +
        (gone.length > 0 ? `Came and went: ${gone.join(' | ')}\n` : '') +
        (over ? 'THIS PART IS OVER: stop here and write your diary.\n' : '')
      );
    }

    return { answer, reset: () => (calls = seconds = 0) };
  }

  /** The calls of a pair that wait for the other player's: both act at the same time. */
  const early = [];
  function inTurn(player, text) {
    if (!pair || text.trim() === 'help') return players[player].answer(text);
    return new Promise((done) => {
      const call = { player, text, done };
      early.push(call);
      const go = () => {
        const now = early.splice(0);
        for (const c of now) {
          clearTimeout(c.timer);
          acting.add(c.player);
        }
        for (const c of now) {
          void players[c.player].answer(c.text).then((answer) => {
            acting.delete(c.player);
            c.done(answer);
            void turnRoom();
          });
        }
      };
      if (early.length === pages.length) go();
      else call.timer = setTimeout(go, PAIR_WAIT_MS);
    });
  }

  async function handle(path, body) {
    if (path === '/leg') {
      const [nextDir, nextLog, max, until] = JSON.parse(body);
      mkdirSync(nextDir, { recursive: true });
      Object.assign(leg, { dir: nextDir, log: nextLog, max: Number(max), until: listOf(until) });
      for (const p of players) p.reset();
      return 'the next leg\n';
    }
    if (path === '/stop') {
      setTimeout(() => void context.close().then(() => process.exit(0)), 200);
      return 'stopped\n';
    }
    return inTurn(pair && path === '/2' ? 1 : 0, body);
  }

  mkdirSync(dir, { recursive: true });
  let queue = Promise.resolve();
  createServer((req, res) => {
    let body = '';
    req.on('data', (d) => (body += d));
    req.on('end', () => {
      const work = async () => {
        res.setHeader('content-type', 'text/plain; charset=utf-8');
        try {
          res.end(await handle(req.url, body));
        } catch (e) {
          res.end(`The game broke: ${e.message}\n`);
        }
      };
      // Alone one call after the other; the two of a pair wait for each other.
      if (pair) void work();
      else queue = queue.then(work);
    });
  }).listen(Number(port), '127.0.0.1', () => console.log(`ready on ${port}`));
}

/** Turns the head to a point of the picture, `[right, up]` from its middle; runs in the page. */
function lookAt([right, up]) {
  const { player, render } = window.__mc.getState();
  const depth = 270 / Math.tan((render.fov * Math.PI) / 360);
  // The ray in the picture, pitched by the head, then turned with it.
  const [sin, cos] = [Math.sin(player.pitch), Math.cos(player.pitch)];
  const ahead = depth * cos - up * sin;
  const height = depth * sin + up * cos;
  const top = Math.PI / 2 - 0.01;
  window.__mc.setPlayer({
    yaw: player.yaw - Math.atan2(right, ahead),
    pitch: Math.max(-top, Math.min(top, Math.atan2(height, Math.hypot(right, ahead)))),
  });
}

/** Puts a saved world into the browser's storage (as `e2e/storyGoesOn.spec.ts`); runs in the page. */
function putWorld({ meta, chunks }) {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('markuscraft');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const tx = open.result.transaction(['worlds', 'chunks'], 'readwrite');
      tx.objectStore('worlds').put(meta);
      for (const chunk of chunks) tx.objectStore('chunks').put(chunk);
      tx.oncomplete = () => resolve(open.result.close());
      tx.onerror = () => reject(tx.error);
    };
  });
}
