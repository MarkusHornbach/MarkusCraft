// Language 1a: splitting stacks by mouse, keyboard and controller (AC1.5): chest to inventory
// and back, inside the inventory, into the bin; wrong targets, a changed stack, the food limit.
import { layoutOf } from '../src/story/baseLayout';
import { KIT_BODY } from '../src/story/testStories';
import { getChest } from './chests';
import { expect, test } from './fixtures';
import { getState, give, step, submit, whenIdle } from './game';
import { BUTTON, Pad, focusOn, installFakePads } from './gamepad';
import { untilReady } from './labHelpers';
import {
  PLANKS,
  STONE,
  chestSel,
  inChest,
  infoLine,
  invSel,
  mine,
  mineSel,
  openSplitLab,
  openTheChest,
  ui,
} from './splitHelpers';

test('Language 1a AC1.5: mouse, the chest screen: a chosen amount out, back, onto the same item; wrong targets keep it', async ({
  page,
}) => {
  await openSplitLab(page);
  await openTheChest(page);
  const split = page.locator('.chest-split');
  await expect(split).toBeDisabled();

  // 99 stone: the picker starts at half, rounded up.
  await page.locator(chestSel(0)).click();
  await expect(split).toBeEnabled();
  await split.click();
  expect(await ui(page)).toMatchObject({
    screen: 'split',
    split: { item: STONE, count: 99, amount: 50 },
  });
  await expect(page.locator('.split-title')).toHaveText('Stone');
  await expect(page.locator('.split-count')).toHaveText('50 of 99');
  await expect(page.locator('.split-choose')).toBeFocused();
  // It stops at 1 and at the whole stack.
  await page.locator('.split-one').click();
  await page.locator('.split-less').click();
  await expect(page.locator('.split-count')).toHaveText('1 of 99');
  await page.locator('.split-all').click();
  await page.locator('.split-more').click();
  await expect(page.locator('.split-count')).toHaveText('99 of 99');
  await page.locator('.split-half').click();
  await page.locator('.split-less').click();
  await expect(page.locator('.split-count')).toHaveText('49 of 99');
  await page.locator('.split-choose').click();
  expect((await ui(page)).screen).toBe('chest');
  await expect(page.locator(`${chestSel(0)} .slot-amount`)).toHaveText('49');
  await expect(page.locator(chestSel(0))).toHaveClass(/picked/);

  // Another item and a full stack: refused on the screen, the amount stays.
  await page.locator(mineSel(1)).click();
  expect(await infoLine(page)).toBe('Another item is in that slot');
  await page.locator(chestSel(1)).click();
  expect(await infoLine(page)).toBe('Another item is in that slot');
  await expect(page.locator('.slot-amount')).toHaveText('49');
  expect(await inChest(page, 0)).toEqual({ item: STONE, count: 99 });

  // A free slot takes it; one split, one target.
  await page.locator(mineSel(34)).click();
  await whenIdle(page);
  expect(await inChest(page, 0)).toEqual({ item: STONE, count: 50 });
  expect(await mine(page, 34)).toEqual({ item: STONE, count: 49 });
  await expect(page.locator('.slot-amount')).toHaveCount(0);
  await expect(page.locator('.chest-slot.picked')).toHaveCount(0);
  await expect(split).toBeDisabled();

  // Back into the chest, onto the same item: 12 of 49.
  await page.locator(mineSel(34)).click();
  await split.click();
  await page.locator('.split-one').click();
  for (let i = 0; i < 11; i++) await page.locator('.split-more').click();
  await page.locator('.split-choose').click();
  await page.locator(chestSel(0)).click();
  await whenIdle(page);
  expect(await inChest(page, 0)).toEqual({ item: STONE, count: 62 });
  expect(await mine(page, 34)).toEqual({ item: STONE, count: 37 });

  // A full stack of the same item says so; the source chosen again puts the amount down.
  await page.locator(mineSel(1)).click();
  await split.click();
  await page.locator('.split-choose').click();
  await page.locator(chestSel(1)).click();
  expect(await infoLine(page)).toBe('That stack is full');
  await expect(page.locator(`${mineSel(1)} .slot-amount`)).toHaveText('45');
  await page.locator(mineSel(1)).click();
  await expect(page.locator('.slot-amount')).toHaveCount(0);
  expect(await inChest(page, 1)).toEqual({ item: PLANKS, count: 99 });
  expect(await mine(page, 1)).toEqual({ item: PLANKS, count: 90 });

  // "Back", Esc and a click outside leave the stack picked, whole as before.
  await page.locator(chestSel(4)).click();
  await split.click();
  await expect(page.locator('.split-count')).toHaveText('4 of 7');
  await page.locator('.split-back').click();
  await split.click();
  await page.keyboard.press('Escape');
  await split.click();
  await page.locator('.split-screen').click({ position: { x: 4, y: 4 } });
  expect((await ui(page)).screen).toBe('chest');
  await expect(page.locator(chestSel(4))).toHaveClass(/picked/);
  await expect(page.locator('.slot-amount')).toHaveCount(0);
  await page.locator(mineSel(35)).click();
  expect(await mine(page, 35)).toEqual({ item: 19, count: 7 });
});

test('Language 1a AC1.5: mouse, the inventory: split to a free slot, hold +, a part into the bin', async ({
  page,
}) => {
  await openSplitLab(page);
  await page.keyboard.press('KeyE');
  const split = page.locator('.inv-split');
  await expect(split).toBeDisabled();
  await page.locator(invSel(0)).click();
  await split.click();
  await expect(page.locator('.split-count')).toHaveText('10 of 20');

  // A held + goes on after 500 ms, then every 250 ms of simulation time; its click adds nothing.
  await page.locator('.split-more').hover();
  await page.mouse.down();
  await step(page, 29);
  await expect(page.locator('.split-count')).toHaveText('10 of 20');
  await step(page, 1);
  await expect(page.locator('.split-count')).toHaveText('11 of 20');
  await step(page, 30);
  await expect(page.locator('.split-count')).toHaveText('13 of 20');
  await page.mouse.up();
  await step(page, 60);
  await expect(page.locator('.split-count')).toHaveText('13 of 20');
  await page.locator('.split-choose').click();
  await page.locator(invSel(34)).click();
  expect(await mine(page, 0)).toEqual({ item: STONE, count: 7 });
  expect(await mine(page, 34)).toEqual({ item: STONE, count: 13 });

  // The bin asks about the chosen part; "Keep" keeps it, "Throw away" takes only that part.
  for (const answer of ['.trash-keep', '.trash-confirm']) {
    await page.locator(invSel(34)).click();
    await split.click();
    await page.locator('.split-one').click();
    for (let i = 0; i < 4; i++) await page.locator('.split-more').click();
    await page.locator('.split-choose').click();
    await page.locator('.inv-bin').click();
    await expect(page.locator('.trash-question')).toHaveText('Throw away 5 Stone?');
    expect((await ui(page)).trash).toMatchObject({ slot: 34, count: 13, amount: 5 });
    await page.locator(answer).click();
    expect((await ui(page)).screen).toBe('inventory');
    const left = answer === '.trash-keep' ? 13 : 8;
    expect(await mine(page, 34)).toEqual({ item: STONE, count: left });
  }

  // A single item cannot be split.
  await page.locator(invSel(34)).click();
  await split.click();
  await page.locator('.split-one').click();
  await page.locator('.split-choose').click();
  await page.locator(invSel(35)).click();
  await page.locator(invSel(35)).click();
  await expect(split).toBeDisabled();
});

test('Language 1a: a stack that changes under the picker or a chosen amount drops both and says so', async ({
  page,
}) => {
  await openSplitLab(page);
  await page.keyboard.press('KeyE');
  await page.locator(invSel(0)).click();
  await page.locator('.inv-split').click();
  await give(page, STONE, 1);
  expect((await ui(page)).screen).toBe('inventory');
  expect(await infoLine(page)).toBe('The stack has changed');
  await expect(page.locator('.inv-slot.picked')).toHaveCount(0);
  // The line goes by itself after three seconds of simulation time.
  await step(page, 181);
  expect(await infoLine(page)).not.toBe('The stack has changed');

  await page.locator(invSel(0)).click();
  await page.locator('.inv-split').click();
  await page.locator('.split-choose').click();
  await expect(page.locator('.slot-amount')).toHaveText('11');
  await give(page, STONE, 1);
  await expect(page.locator('.slot-amount')).toHaveCount(0);
  expect(await infoLine(page)).toBe('The stack has changed');
  // Nothing was sent, and a whole stack that grows while it is picked stays picked as before.
  expect(await mine(page, 0)).toEqual({ item: STONE, count: 22 });
  await page.locator(invSel(0)).click();
  await give(page, STONE, 1);
  await expect(page.locator(invSel(0))).toHaveClass(/picked/);
});

test('Language 1a: Creative has no "Split"', async ({ page }) => {
  await page.goto('/?test=1&seed=1337&time=0.25&freeze=1&mode=creative');
  await untilReady(page);
  await page.keyboard.press('KeyE');
  await expect(page.locator('.inventory-screen')).toBeVisible();
  await expect(page.locator('.inv-split')).toBeHidden();
  await expect(page.locator('.chest-split')).toBeHidden();
});

test('Language 1a AC1.4: five of the meat with four carried: two move, the notice shows', async ({
  page,
}) => {
  await page.goto('/?test=1&lab=food-limit');
  await untilReady(page);
  await whenIdle(page);
  const m = layoutOf(KIT_BODY).markers.get('hearth.food');
  if (!m) throw new Error('no food chest');
  const [x, y, z] = m.from;
  expect(await submit(page, { kind: 'openChest', x, y, z })).toBe(true);
  const before = (await getChest(page, x, y, z)) ?? [];
  const from = before.findIndex((s) => (s?.count ?? 0) >= 3);
  const stack = before[from];
  if (!stack) throw new Error('no stack to split');
  await page.locator(chestSel(from)).click();
  await page.locator('.chest-split').click();
  await page.locator('.split-one').click();
  await page.locator('.split-more').click();
  await page.locator('.split-more').click();
  await page.locator('.split-choose').click();
  await page.locator(mineSel(20)).click();
  await step(page, 1);
  expect((await getState(page)).inventory.slots[20]).toEqual({ item: stack.item, count: 2 });
  expect((await getChest(page, x, y, z))?.[from]?.count).toBe(stack.count - 2);
  await expect(page.locator('.progress-notice')).toHaveText(/You can carry only 6 pieces of food/);
});

test('Language 1a AC1.5: controller: split from the chest, back, B, and into the bin', async ({
  page,
}) => {
  test.setTimeout(180_000);
  await installFakePads(page);
  await openSplitLab(page);
  const pad = new Pad(page);
  await pad.connect();
  await openTheChest(page);
  // The first press makes the controller the input in use and shows its focus.
  await pad.tap(BUTTON.RIGHT);
  const focus = async () => (await ui(page)).focus;

  await focusOn(page, pad, chestSel(0));
  await pad.tap(BUTTON.A);
  await focusOn(page, pad, '.chest-split');
  expect(await focus()).toBe('Split');
  await pad.tap(BUTTON.A);
  expect((await ui(page)).screen).toBe('split');
  // The D-pad reaches every button of the picker.
  for (const [sel, name] of [
    ['.split-choose', 'Choose slot'],
    ['.split-back', 'Back'],
    ['.split-one', '1'],
    ['.split-half', 'Half'],
    ['.split-all', 'All'],
    ['.split-more', 'More'],
    ['.split-less', 'Less'],
  ]) {
    await focusOn(page, pad, sel);
    expect(await focus()).toBe(name);
  }
  await focusOn(page, pad, '.split-one');
  await pad.tap(BUTTON.A);
  // Holding A on + repeats like a held mouse button.
  await focusOn(page, pad, '.split-more');
  await pad.press(BUTTON.A);
  await step(page, 45);
  await pad.release(BUTTON.A);
  await expect(page.locator('.split-count')).toHaveText('3 of 99');
  await focusOn(page, pad, '.split-choose');
  await pad.tap(BUTTON.A);
  // The focus is on the source slot again.
  expect(await focus()).toBe('Chest slot 1: Stone');
  await expect(page.locator(`${chestSel(0)} .slot-amount`)).toHaveText('3');
  await focusOn(page, pad, mineSel(0));
  await pad.tap(BUTTON.A);
  await whenIdle(page);
  expect(await mine(page, 0)).toEqual({ item: STONE, count: 23 });
  expect(await inChest(page, 0)).toEqual({ item: STONE, count: 96 });

  // Back into the chest: half of the 23.
  await pad.tap(BUTTON.A);
  await focusOn(page, pad, '.chest-split');
  await pad.tap(BUTTON.A);
  await pad.tap(BUTTON.A);
  await focusOn(page, pad, chestSel(5));
  await pad.tap(BUTTON.A);
  await whenIdle(page);
  expect(await inChest(page, 5)).toEqual({ item: STONE, count: 12 });

  // B in the picker is "Back"; B puts the amount down; B closes.
  await pad.tap(BUTTON.A);
  await focusOn(page, pad, '.chest-split');
  await pad.tap(BUTTON.A);
  await pad.tap(BUTTON.B);
  expect((await ui(page)).screen).toBe('chest');
  expect(await focus()).toBe('Chest slot 6: Stone');
  await focusOn(page, pad, '.chest-split');
  await pad.tap(BUTTON.A);
  await pad.tap(BUTTON.A);
  await expect(page.locator('.slot-amount')).toHaveText('6');
  await pad.tap(BUTTON.B);
  await expect(page.locator('.slot-amount')).toHaveCount(0);
  expect((await ui(page)).screen).toBe('chest');
  await pad.tap(BUTTON.B);
  expect((await ui(page)).screen).toBe('play');

  // The inventory: a part of the stone into a free slot, another into the bin.
  await pad.tap(BUTTON.Y);
  await focusOn(page, pad, invSel(0));
  await pad.tap(BUTTON.A);
  await focusOn(page, pad, '.inv-split');
  await pad.tap(BUTTON.A);
  await pad.tap(BUTTON.A);
  expect(await focus()).toBe('Slot 1: Stone');
  await focusOn(page, pad, invSel(35));
  await pad.tap(BUTTON.A);
  expect(await mine(page, 0)).toEqual({ item: STONE, count: 5 });
  expect(await mine(page, 35)).toEqual({ item: STONE, count: 6 });
  await pad.tap(BUTTON.A);
  await focusOn(page, pad, '.inv-split');
  await pad.tap(BUTTON.A);
  await pad.tap(BUTTON.A);
  await focusOn(page, pad, '.inv-bin');
  await pad.tap(BUTTON.A);
  await expect(page.locator('.trash-question')).toHaveText('Throw away 3 Stone?');
  await focusOn(page, pad, '.trash-confirm');
  await pad.tap(BUTTON.A);
  expect(await mine(page, 35)).toEqual({ item: STONE, count: 3 });
});
