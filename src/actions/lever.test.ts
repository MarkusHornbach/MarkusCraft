// Story 3 H5: levers alone: one that stays, one that asks and springs back, one of nobody.
import { describe, expect, it } from 'vitest';
import { LEVER_BACK_MS, LEVER_REST_MS } from '../game/config';
import { decodeWorld, encodeChunks, encodeMeta } from '../save/saveFormat';
import { checkStory } from '../story/check';
import type { Condition } from '../story/conditions';
import { KIT_TOOLS } from '../story/testStories';
import { sampleMeta } from '../testing/sampleWorld';
import { toolCell, toolsRig, toolsWorld } from '../testing/toolsSite';
import { Block } from '../world/blocks';
import { World } from '../world/World';
import { enOnlyText } from '../text/text';

const LEVER = toolCell('lever');
const ASKING = toolCell('asking');
const DOOR = toolCell('door');
const { LEVER_DOWN, LEVER_UP } = Block;

describe('a lever that stays (H5 AC5.1)', () => {
  it('goes up and down again, one pull at a time, and nothing breaks it', () => {
    const r = toolsRig();
    expect(r.at(LEVER)).toBe(LEVER_DOWN);
    expect(r.pull(LEVER)).toBe('ok');
    expect(r.at(LEVER)).toBe(LEVER_UP);
    // Two at the same moment are one pull.
    expect(r.pull(LEVER)).toBe('gone');
    expect(r.at(LEVER)).toBe(LEVER_UP);
    r.step(LEVER_REST_MS);
    expect(r.at(LEVER)).toBe(LEVER_UP);
    expect(r.pull(LEVER)).toBe('ok');
    expect(r.at(LEVER)).toBe(LEVER_DOWN);
    const [x, y, z] = LEVER;
    expect(r.submit({ kind: 'startBreak', x, y, z })).not.toBe('ok');
    expect(r.world.verifyLight()).toBe(0);
  });

  it('is refused out of reach and where no lever is', () => {
    const r = toolsRig();
    const [x, y, z] = toolCell('stand');
    expect(r.pull([x, y - 1, z])).toBe('gone');
    r.pose.x -= 12;
    expect(r.pull(LEVER)).toBe('reach');
    expect(r.at(LEVER)).toBe(LEVER_DOWN);
  });

  it('stands as it was left after saving and loading', () => {
    const r = toolsRig();
    r.pull(LEVER);
    const base = sampleMeta({ mode: 'gathering' });
    const meta = encodeMeta({
      ...base,
      story: { id: KIT_TOOLS.id, version: KIT_TOOLS.version, base: KIT_TOOLS.base },
      generatorVersion: 5,
      options: null,
      flags: [],
    });
    const chunks = encodeChunks(base.id, r.world.edits, undefined, r.world.states);
    const loaded = decodeWorld(
      JSON.parse(JSON.stringify(meta)),
      JSON.parse(JSON.stringify(chunks)) as unknown[],
    );
    if (!loaded.ok) throw new Error(loaded.error);
    const { edits, states } = loaded.value;
    const again = toolsRig({
      world: toolsWorld(new World(KIT_TOOLS.seed, r.world.gen, edits, states)),
    });
    again.step(LEVER_BACK_MS);
    expect(again.at(LEVER)).toBe(LEVER_UP);
    // The triggers read it as it stands.
    expect(again.pull(ASKING)).toBe('ok');
    expect(again.at(DOOR)).toBe(Block.AIR);
  });

  it('does nothing without an entry in the story', () => {
    const r = toolsRig();
    const dead = toolCell('dead');
    expect(r.pull(dead)).toBe('ok');
    r.step(LEVER_BACK_MS);
    expect(r.at(dead)).toBe(LEVER_DOWN);
    expect(r.said).toEqual([]);
  });
});

describe('a lever that springs back (H5 AC5.1)', () => {
  it('is up for a second and asks once a pull', () => {
    const r = toolsRig();
    expect(r.pull(ASKING)).toBe('ok');
    expect(r.at(ASKING)).toBe(LEVER_UP);
    expect(r.said).toEqual(['The door does not answer.']);
    expect(r.pull(ASKING)).toBe('gone');
    r.step(LEVER_BACK_MS - 1);
    expect(r.at(ASKING)).toBe(LEVER_UP);
    expect(r.pull(ASKING)).toBe('gone');
    r.step(1);
    expect(r.at(ASKING)).toBe(LEVER_DOWN);
    // One settle saw the pull: nothing is said again by itself, and the next pull asks again.
    expect(r.said).toHaveLength(1);
    expect(r.pull(ASKING)).toBe('ok');
    expect(r.said).toHaveLength(2);
    expect(r.fired).toEqual(['asked-wrong', 'asked-wrong']);
  });

  it('opens the door with the other lever up, and only then', () => {
    const r = toolsRig();
    r.pull(LEVER);
    r.step(LEVER_BACK_MS);
    expect(r.at(DOOR)).toBe(Block.WARDSTONE_BRICKS);
    r.pull(ASKING);
    expect(r.fired).toEqual(['asked-right']);
    expect(r.at(DOOR)).toBe(Block.AIR);
    expect(r.session.flags.has('door.open')).toBe(true);
  });

  it('springs back also when the world was closed within the second', () => {
    const r = toolsRig();
    r.pull(ASKING);
    const again = toolsRig({ world: toolsWorld(r.world) });
    expect(again.at(ASKING)).toBe(LEVER_DOWN);
    expect(again.said).toEqual([]);
    expect(again.pull(ASKING)).toBe('ok');
  });
});

describe('checkStory: levers (H5)', () => {
  const errors = (patch: Partial<typeof KIT_TOOLS>): string =>
    checkStory({ ...KIT_TOOLS, ...patch }).errors.join('\n');
  const say = enOnlyText('Nothing.');
  const speaking = (when: Condition) => [...KIT_TOOLS.triggers, { id: 'x', when, say }];

  it('wants a lever in every cell, once, and a marker for one that springs', () => {
    expect(errors({ levers: [{ at: 'yard.lever' }, { at: 'yard.store' }] })).toContain(
      'lever "yard.store": no lever after stamping',
    );
    const [a, b] = KIT_TOOLS.levers ?? [];
    expect(errors({ levers: [a, b, a] })).toContain('lever "yard.lever": its cell is taken');
    expect(errors({ levers: [a, b, { at: 'yard.no' }] })).toContain('unknown marker');
    expect(errors({ levers: [a, { at: ASKING, springs: true }] })).toContain(
      'springs needs a marker',
    );
  });

  it('Story 3 B6a: a solid block may take the place of a lever that stays, nothing else and of no other', () => {
    const entry = (at: string, block: number) => ({
      appearing: [
        ...(KIT_TOOLS.appearing ?? []),
        { id: 'over', at, block, when: { flag: 'door.open' } },
      ],
    });
    expect(errors(entry('yard.lever', Block.WARDSTONE))).toBe('');
    for (const [at, block] of [
      ['yard.lever', Block.AIR],
      ['yard.lever', LEVER_UP],
      ['yard.asking', Block.WARDSTONE],
    ] as const)
      expect(errors(entry(at, block)), at).toContain(`lever "${at}": its cell is taken`);
  });

  it('lets only triggers see a pull, and only a pull be answered in words alone', () => {
    const pulled = { pulled: 'yard.asking' };
    expect(errors({ triggers: speaking(pulled) })).toBe('');
    expect(errors({ triggers: speaking({ always: true }) })).toContain('changes no flag');
    expect(errors({ triggers: speaking({ any: [pulled, { always: true }] }) })).toContain(
      'changes no flag',
    );
    expect(errors({ triggers: speaking({ pulled: 'yard.lever' }) })).toContain(
      'no springing lever "yard.lever"',
    );
    const appearing = [{ id: 'door', at: 'yard.door', block: Block.AIR, when: pulled }];
    expect(errors({ appearing })).toContain('pulled only in triggers');
    const blockAt = { blockAt: 'yard.asking', block: LEVER_UP };
    expect(errors({ triggers: speaking({ all: [pulled, blockAt] }) })).toContain(
      'reads no lever that stays',
    );
  });
});
