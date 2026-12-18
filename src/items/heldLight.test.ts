import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { HELD_LIGHT_DROP, TORCH_LIGHT } from '../game/config';
import { Block } from '../world/blocks';
import { Item } from './items';
import { heldLightLevel } from './heldLight';

describe('heldLightLevel (Polish 4a)', () => {
  it('a torch in hand lights by its emission minus the drop', () => {
    expect(HELD_LIGHT_DROP).toBe(2);
    expect(heldLightLevel(Block.TORCH)).toBe(TORCH_LIGHT - HELD_LIGHT_DROP);
  });

  it('stone, items that are no blocks and an empty hand give none', () => {
    expect(heldLightLevel(Block.STONE)).toBe(0);
    expect(heldLightLevel(Item.COAL)).toBe(0);
    expect(heldLightLevel(null)).toBe(0);
    expect(heldLightLevel(undefined)).toBe(0);
    expect(heldLightLevel(-1)).toBe(0);
  });
});

function sources(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) out.push(...sources(path));
    else if (name.endsWith('.ts') && !name.endsWith('.test.ts')) out.push(path);
  }
  return out;
}

describe('the held light never reaches the rules (Polish 4a AC2.2)', () => {
  it('no file of the world, light or the rule cores reads it', () => {
    const dirs = [
      'world',
      'creatures',
      'enemies',
      'guards',
      'story',
      'scenarios',
      'bot',
      'actions',
    ];
    const offenders: string[] = [];
    for (const dir of dirs) {
      for (const file of sources(join(__dirname, '..', dir))) {
        if (/heldLight|HELD_LIGHT/.test(readFileSync(file, 'utf8'))) offenders.push(file);
      }
    }
    expect(offenders).toEqual([]);
  });
});
