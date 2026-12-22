// The land before the Old Works (Trial 1e): a rock face with coal and a meadow of Tufthops. Nothing here is protected.
import { SpeciesId } from '../../creatures/species';
import { Block } from '../../world/blocks';
import type { StoryCamp } from '../camps';
import type { StoryPlacement } from '../layout';
import { Sketch } from '../story2/sketch';
import type { Template } from '../templates/template';
import { WORKS_PALETTE } from './palette';
import { STORY3_MEADOW, STORY3_ROCK, STORY3_ROTATION } from './site';

const WIDE = 11;
const DEEP = 7;
const HIGH = 7;

/** A rock that breaks off in the south: its face shows coal from the ground up. */
function rock(): Template {
  const k = new Sketch(WIDE, HIGH, DEEP, ',');
  const mid = (WIDE - 1) / 2;
  for (let z = 0; z < DEEP; z++) {
    for (let x = 0; x < WIDE; x++) {
      // Highest in the middle of the face, falling off to the back and the sides.
      const top =
        HIGH - 1 - Math.round((Math.abs(x - mid) * 3) / 4) - Math.floor((DEEP - 1 - z) / 2);
      if (top >= 0) k.box([x, 0, z], [x, top, z], 'S');
    }
  }
  const face = DEEP - 1;
  for (const [x, y] of [
    [3, 1],
    [4, 1],
    [4, 2],
    [5, 3],
    [6, 3],
    [6, 2],
    [7, 1],
    [5, 4],
    // The flank towards the gate: seen from the fire.
    [0, 1],
    [1, 3],
    [2, 4],
  ]) {
    k.set(x, y, face, 'c');
  }
  return {
    id: 's3-rock-face',
    palette: WORKS_PALETTE,
    layers: k.layers(),
    foundation: Block.STONE,
    markers: { face: { at: [mid, 1, face] } },
  };
}

export const S3_ROCK_FACE: Template = rock();

export const OUTSIDE_PLACEMENTS: readonly StoryPlacement[] = [
  {
    id: 'rock',
    template: S3_ROCK_FACE,
    at: [STORY3_ROCK[0], 0, STORY3_ROCK[1]],
    rotation: STORY3_ROTATION,
    onSurface: true,
  },
];

export const OUTSIDE_CAMPS: readonly StoryCamp[] = [
  { id: 'meadow', species: SpeciesId.TUFTHOP, count: 5, at: STORY3_MEADOW },
];
