// The sheet of every animal species from four sides, standing still (reference
// `creature-sheet`); the Snarlstump has its own reference (`snarl-tiers`, Phase 9D1).
import { SPECIES } from '../creatures/species';
import {
  CREATURE_VIEW_H,
  CREATURE_VIEW_W,
  VIEW_SIDES,
  creatureView,
  paintCreatureAtlas,
} from '../render/textures/creatureTexture';
import { setText } from './activate';
import { raw } from '../text/text';

const SCALE = 3;

function viewCanvas(pixels: Uint8ClampedArray): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = CREATURE_VIEW_W * SCALE;
  canvas.height = CREATURE_VIEW_H * SCALE;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;
  const image = ctx.createImageData(canvas.width, canvas.height);
  for (let y = 0; y < canvas.height; y++) {
    for (let x = 0; x < canvas.width; x++) {
      const from = (Math.floor(y / SCALE) * CREATURE_VIEW_W + Math.floor(x / SCALE)) * 4;
      image.data.set(pixels.subarray(from, from + 4), (y * canvas.width + x) * 4);
    }
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}

export function creatureSheet(): HTMLElement {
  const atlas = paintCreatureAtlas();
  const sheet = document.createElement('div');
  sheet.className = 'creature-sheet';
  for (const species of SPECIES) {
    if (species.hostile) continue;
    const row = document.createElement('div');
    row.className = 'creature-sheet-row';
    for (const side of VIEW_SIDES)
      row.appendChild(viewCanvas(creatureView(atlas, species.id, side)));
    const name = document.createElement('span');
    setText(name, raw(species.name));
    row.appendChild(name);
    sheet.appendChild(row);
  }
  return sheet;
}
