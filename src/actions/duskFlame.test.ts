// Story 3 A2: one flame for three cups, played alone: lighting the next one puts the last one out.
import { describe, expect, it } from 'vitest';
import { TORCH_LIGHT } from '../game/config';
import { duskCell, duskRig, duskWorld } from '../testing/duskSite';
import { Block } from '../world/blocks';
import { blockOf } from '../world/light/lightRules';

describe('the one flame, alone (A2 AC2.5)', () => {
  it('burns in the cup lit last; the torch that went out is used up', () => {
    const r = duskRig({ at: 'cup-1' });
    expect(r.place('cup-1')).toBe('ok');
    expect([r.block('cup-1'), r.torches()]).toEqual([Block.TORCH, 8]);
    r.goTo('cup-2');
    expect(r.place('cup-2')).toBe('ok');
    expect([r.block('cup-1'), r.block('cup-2'), r.torches()]).toEqual([Block.AIR, Block.TORCH, 7]);
    const [x, y, z] = duskCell('cup-1');
    // What lights it now is the torch nine steps on.
    expect(blockOf(r.world.getLight(x, y, z) ?? 0)).toBe(TORCH_LIGHT - 9);
    expect(r.world.verifyLight()).toBe(0);
  });

  it('goes back to a cup that went out, and a refused torch puts nothing out', () => {
    const r = duskRig({ at: 'cup-1' });
    r.place('cup-1');
    expect(r.place('cup-2')).toBe('reach');
    expect(r.block('cup-1')).toBe(Block.TORCH);
    r.goTo('cup-2');
    r.place('cup-2');
    expect(r.place('cup-2')).toBe('occupied');
    r.goTo('cup-1');
    expect(r.place('cup-1')).toBe('ok');
    expect([r.block('cup-1'), r.block('cup-2')]).toEqual([Block.TORCH, Block.AIR]);
    expect(r.world.verifyLight()).toBe(0);
  });

  it('still burns where it burned after a load', () => {
    const r = duskRig({ at: 'cup-1' });
    r.place('cup-1');
    r.goTo('cup-2');
    r.place('cup-2');
    const again = duskRig({ world: duskWorld(r.world), record: r.session.record, at: 'cup-3' });
    expect([again.block('cup-1'), again.block('cup-2')]).toEqual([Block.AIR, Block.TORCH]);
    expect(again.place('cup-3')).toBe('ok');
    expect(again.block('cup-2')).toBe(Block.AIR);
    expect(again.world.verifyLight()).toBe(0);
  });
});
