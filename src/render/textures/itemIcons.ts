// Icon painters for items that are not blocks: pure functions from an RNG to RGBA pixels.
import { TEXTURE_SEED } from '../../game/config';
import { ITEMS, Item, type ToolClass, type ToolTier } from '../../items/items';
import { type Rng, deriveSeed, mulberry32 } from '../../util/rng';
import { Block } from '../../world/blocks';

/** Icons are square, this many pixels wide, with a transparent background. */
export const ITEM_ICON_SIZE = 32;

export type IconPainter = (rng: Rng) => Uint8ClampedArray;
type Rgb = readonly [number, number, number];

const S = ITEM_ICON_SIZE;

function setPixel(px: Uint8ClampedArray, x: number, y: number, c: Rgb): void {
  if (x < 0 || y < 0 || x >= S || y >= S) return;
  const i = (y * S + x) * 4;
  px[i] = c[0];
  px[i + 1] = c[1];
  px[i + 2] = c[2];
  px[i + 3] = 255;
}

function isSet(px: Uint8ClampedArray, x: number, y: number): boolean {
  return x >= 0 && y >= 0 && x < S && y < S && px[(y * S + x) * 4 + 3] !== 0;
}

/** Draws a dark rim around everything painted so far, so the icon reads on any slot. */
function outline(px: Uint8ClampedArray, colour: Rgb): void {
  const rim: [number, number][] = [];
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      if (isSet(px, x, y)) continue;
      if (isSet(px, x - 1, y) || isSet(px, x + 1, y) || isSet(px, x, y - 1) || isSet(px, x, y + 1))
        rim.push([x, y]);
    }
  }
  for (const [x, y] of rim) setPixel(px, x, y, colour);
}

/**
 * Coal: a lump with an uneven edge, lit from the upper left. Flat facets with a few
 * bright glints make it read as a hard, shiny mineral rather than a dark ball.
 */
function paintCoal(rng: Rng): Uint8ClampedArray {
  const px = new Uint8ClampedArray(S * S * 4);
  const cx = 15.5;
  const cy = 16.5;
  // The radius changes from corner to corner: an angular outline.
  const corners = 9;
  const radii: number[] = [];
  for (let i = 0; i < corners; i++) radii.push(9.5 + rng() * 3.5);
  const dark: Rgb = [24, 24, 30];
  const mid: Rgb = [46, 47, 56];
  const light: Rgb = [84, 86, 100];
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const dx = x - cx;
      const dy = (y - cy) * 1.18;
      const angle = (Math.atan2(dy, dx) / (Math.PI * 2) + 1) % 1;
      const at = angle * corners;
      const i0 = Math.floor(at) % corners;
      const t = at - Math.floor(at);
      const radius = radii[i0] + (radii[(i0 + 1) % corners] - radii[i0]) * t;
      const d = Math.hypot(dx, dy);
      if (d > radius) continue;
      // Facets: bands across the lump, brighter towards the upper left.
      const facet = Math.floor((dx * 0.8 + dy * 1.3 + 40) / 5);
      const lit = -dx - dy * 1.2 > 4 ? 1 : 0;
      const tone = facet % 2 === 0 ? (lit ? light : mid) : lit ? mid : dark;
      setPixel(px, x, y, tone);
    }
  }
  // Glints on the lit side.
  for (let i = 0; i < 5; i++) {
    const x = Math.floor(cx - 7 + rng() * 9);
    const y = Math.floor(cy - 7 + rng() * 8);
    if (!isSet(px, x, y)) continue;
    setPixel(px, x, y, [168, 172, 190]);
    if (isSet(px, x + 1, y)) setPixel(px, x + 1, y, [120, 124, 142]);
  }
  outline(px, [8, 8, 10]);
  return px;
}

/** Fills every pixel whose centre satisfies `inside`, with the colour `tone` gives it. */
function fill(
  px: Uint8ClampedArray,
  inside: (x: number, y: number) => boolean,
  tone: (x: number, y: number) => Rgb,
): void {
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      if (inside(x, y)) setPixel(px, x, y, tone(x, y));
    }
  }
}

const WOOD_DARK: Rgb = [84, 56, 32];
const WOOD_MID: Rgb = [124, 88, 52];
const WOOD_LIGHT: Rgb = [164, 122, 76];
const RIM: Rgb = [20, 14, 10];

/**
 * A wooden shaft from the lower left to the upper right, `width` pixels thick. Positions
 * along it run from 0 (lower end) to 1; the upper-left edge is lit.
 */
function shaft(
  px: Uint8ClampedArray,
  rng: Rng,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  width: number,
): void {
  const length = Math.hypot(x1 - x0, y1 - y0);
  const ux = (x1 - x0) / length;
  const uy = (y1 - y0) / length;
  // One tone per two pixels along the shaft: the grain of the wood.
  const grain: number[] = [];
  for (let i = 0; i < length / 2 + 2; i++) grain.push(rng());
  fill(
    px,
    (x, y) => {
      const a = (x - x0) * ux + (y - y0) * uy;
      const b = (x - x0) * -uy + (y - y0) * ux;
      return a >= 0 && a <= length && Math.abs(b) <= width / 2;
    },
    (x, y) => {
      const a = (x - x0) * ux + (y - y0) * uy;
      const b = (x - x0) * -uy + (y - y0) * ux;
      if (b < -width / 2 + 1) return WOOD_LIGHT;
      if (b > width / 2 - 1) return WOOD_DARK;
      return grain[Math.floor(a / 2)] < 0.3 ? WOOD_DARK : WOOD_MID;
    },
  );
}

/** A stick: a thick twig with a stub where a side branch was cut off. */
function paintStick(rng: Rng): Uint8ClampedArray {
  const px = new Uint8ClampedArray(S * S * 4);
  shaft(px, rng, 5.5, 26.5, 26.5, 5.5, 5);
  shaft(px, rng, 15.5, 16.5, 19.5, 20.5, 3);
  outline(px, RIM);
  return px;
}

/**
 * A torch: a stick held slanted, charred at its top, with a flame on it. The flame is a
 * drop pointing up and away from the stick, orange at its edge and pale at its core.
 */
function paintTorch(rng: Rng): Uint8ClampedArray {
  const px = new Uint8ClampedArray(S * S * 4);
  shaft(px, rng, 7.5, 28.5, 19.5, 14.5, 5);
  // Charred end below the flame.
  fill(
    px,
    (x, y) => isSet(px, x, y) && x + -y > 1 && Math.hypot(x - 18.5, y - 15.5) < 3.6,
    () => [52, 36, 26],
  );
  // The flame: a circle drawn out to a point towards the upper right.
  const cx = 21;
  const cy = 11;
  fill(
    px,
    (x, y) => {
      const dx = x + 0.5 - cx;
      const dy = y + 0.5 - cy;
      // Along the flame's axis (up and to the right) the drop is longer.
      const along = (dx - dy) / Math.SQRT2;
      const across = (dx + dy) / Math.SQRT2;
      const radius = along > 0 ? 6.5 - along * 0.55 : 6.5;
      return Math.hypot(across, Math.min(along, 0)) < radius && along < 9.5;
    },
    (x, y) => {
      const d = Math.hypot(x + 0.5 - (cx - 0.8), y + 0.5 - (cy + 0.8));
      const flicker = rng() < 0.15 ? 1 : 0;
      if (d < 2.6) return [255, 248, 206];
      if (d < 4.4 - flicker) return [255, 210, 74];
      return [240, 120, 28];
    },
  );
  outline(px, RIM);
  return px;
}

/**
 * A campfire (Camp 1a), seen from the front and a little above: a ring of stones, two crossed
 * logs and a flame in three tongues. The front stones are drawn last so the logs sit inside.
 */
function paintCampfire(rng: Rng): Uint8ClampedArray {
  const px = new Uint8ClampedArray(S * S * 4);
  const cx = 15.5;
  const cy = 24.5;
  const ringStone = (x: number, y: number, front: boolean): boolean => {
    const dx = (x + 0.5 - cx) / 12;
    const dy = (y + 0.5 - cy) / 5.6;
    const outer = Math.hypot(dx, dy) < 1;
    const inner = Math.hypot((x + 0.5 - cx) / 7.4, (y + 0.5 - cy) / 2.9) < 1;
    return outer && !inner && (front ? dy > 0 : true);
  };
  const stoneTone = (x: number, y: number): Rgb => {
    const angle = Math.atan2((y + 0.5 - cy) / 5.6, (x + 0.5 - cx) / 12);
    const block = Math.floor(((angle + Math.PI) / (Math.PI * 2)) * 9);
    const g = (block % 3) * 14 - 14 + Math.round((rng() - 0.5) * 8);
    const lit = y < cy ? 18 : 0;
    return [118 + g + lit, 108 + g + lit, 98 + g + lit];
  };
  fill(px, (x, y) => ringStone(x, y, false), stoneTone);
  // The flame: three tongues, a pale core and a red rim; its root sits behind the logs.
  const tongues = [
    { x: 15.5, h: 17, w: 5, root: 22 },
    { x: 9.4, h: 9, w: 2.9, root: 22 },
    { x: 21.8, h: 8, w: 2.7, root: 22 },
  ];
  fill(
    px,
    (x, y) =>
      tongues.some((t) => {
        const rise = (t.root - y) / t.h;
        if (rise < 0 || rise > 1) return false;
        const sway = Math.sin(rise * 5 + t.x) * 0.9;
        return Math.abs(x + 0.5 - t.x - sway) < t.w * (1 - rise ** 1.6);
      }),
    (x, y) => {
      const d = Math.hypot(x + 0.5 - 15.5, (y - 17) * 0.6);
      if (d < 2.6) return [255, 246, 196];
      if (d < 5) return [252, 190, 56];
      if (d < 7.4) return [236, 104, 26];
      return [176, 48, 22];
    },
  );
  shaft(px, rng, 8.5, 25.5, 22.5, 21.5, 4);
  shaft(px, rng, 9.5, 21.5, 22.5, 26.5, 4);
  fill(px, (x, y) => ringStone(x, y, true), stoneTone);
  outline(px, RIM);
  return px;
}

/** An ingot: a flat bar with slanted ends, seen from above the front edge. */
function paintIronIngot(rng: Rng): Uint8ClampedArray {
  const px = new Uint8ClampedArray(S * S * 4);
  const top: Rgb = [226, 232, 240];
  const front: Rgb = [164, 172, 186];
  const side: Rgb = [116, 124, 140];
  fill(
    px,
    (x, y) => {
      // The top face is a parallelogram leaning right; the front face hangs below it.
      if (y >= 9 && y <= 16) return x >= 6 + (16 - y) * 0.7 && x <= 21 + (16 - y) * 0.7 + 4;
      if (y > 16 && y <= 23) return x >= 6 - (y - 16) * 0.3 && x <= 25 + (y - 16) * 0.3;
      return false;
    },
    (x, y) => {
      const g = Math.round((rng() - 0.5) * 10);
      if (y <= 16) {
        // A bright streak across the top face.
        const streak = Math.abs(x - y * 0.9 - 4) < 1.2 ? 14 : 0;
        return [top[0] + g + streak, top[1] + g + streak, top[2] + g + streak];
      }
      const c = x > 21 + (y - 16) * 0.3 ? side : front;
      const shade = y === 17 ? 20 : y === 23 ? -24 : 0;
      return [c[0] + g + shade, c[1] + g + shade, c[2] + g + shade];
    },
  );
  outline(px, [34, 38, 48]);
  return px;
}

/** Dark, middle and light tone of a tool head, by tier (1 wood, 2 stone, 3 iron). */
export const TOOL_HEAD_COLOURS: Readonly<Record<ToolTier, readonly [Rgb, Rgb, Rgb]>> = {
  1: [
    [132, 94, 50],
    [182, 138, 78],
    [220, 180, 116],
  ],
  2: [
    [88, 90, 96],
    [128, 130, 138],
    [172, 174, 182],
  ],
  3: [
    [170, 180, 196],
    [212, 222, 234],
    [248, 251, 255],
  ],
};

// Tool heads are described along the shaft: `a` runs up the shaft from the head's
// centre, `b` to the upper-left side of it.
const U: readonly [number, number] = [Math.SQRT1_2, -Math.SQRT1_2];
const V: readonly [number, number] = [-Math.SQRT1_2, -Math.SQRT1_2];

type HeadShape = (a: number, b: number) => boolean;

/** The head of each tool class and where its centre sits on the icon. */
const HEADS: Readonly<Record<ToolClass, { cx: number; cy: number; shape: HeadShape }>> = {
  // A curved bar across the end of the shaft, thick in the middle, pointed at both ends.
  pickaxe: {
    cx: 21.5,
    cy: 10.5,
    shape: (a, b) => {
      // An arc around a point far down the shaft.
      const r = Math.hypot(a + 19, b);
      const along = Math.atan2(b, a + 19) / 0.72;
      return Math.abs(along) <= 1 && Math.abs(r - 19) <= 3.1 - 2 * Math.abs(along);
    },
  },
  // A blade on one side of the shaft that flares towards a curved edge.
  axe: {
    cx: 20.5,
    cy: 11.5,
    shape: (a, b) =>
      b >= -3 && Math.abs(a) <= 3.2 + Math.max(0, b) * 0.5 && b <= 10.5 - (a * a) / 26,
  },
  // A flat blade in line with the shaft: straight shoulders, rounded tip.
  shovel: {
    cx: 21.5,
    cy: 10.5,
    shape: (a, b) => {
      if (a < -5.5 || Math.abs(b) > 5.6) return false;
      if (a <= 1.5) return true;
      const t = (a - 1.5) / 6;
      return t <= 1 && Math.abs(b) <= 5.6 * Math.sqrt(1 - t * t);
    },
  },
};

/** A tool: a wooden shaft with the head of its class in the colour of its tier. */
function toolPainter(cls: ToolClass, tier: ToolTier): IconPainter {
  return (rng) => {
    const px = new Uint8ClampedArray(S * S * 4);
    const head = HEADS[cls];
    const [dark, mid, light] = TOOL_HEAD_COLOURS[tier];
    shaft(px, rng, 4.5, 27.5, head.cx + 0.5, head.cy - 0.5, 3);
    const local = (x: number, y: number): [number, number] => {
      const dx = x - head.cx;
      const dy = y - head.cy;
      return [dx * U[0] + dy * U[1], dx * V[0] + dy * V[1]];
    };
    fill(
      px,
      (x, y) => head.shape(...local(x, y)),
      (x, y) => {
        // Lit from the upper left; a pixel is light if the head ends just above it.
        const above = head.shape(...local(x - 1, y - 1));
        const below = head.shape(...local(x + 1, y + 1));
        if (!above) return light;
        if (!below) return dark;
        return rng() < 0.12 ? dark : mid;
      },
    );
    outline(px, RIM);
    return px;
  };
}

/**
 * A cut of meat (Phase 9 part C): a rounded slab, lit from the upper left, with a pale rim
 * of fat along its lower edge and a few streaks across it. `cooked` browns it and adds
 * dark grill lines.
 */
function meatPainter(cooked: boolean): IconPainter {
  return (rng) => {
    const px = new Uint8ClampedArray(S * S * 4);
    const cx = 15.5;
    const cy = 16;
    const lean: readonly [Rgb, Rgb, Rgb] = cooked
      ? [
          [96, 52, 28],
          [140, 78, 40],
          [182, 112, 60],
        ]
      : [
          [150, 40, 44],
          [196, 66, 66],
          [228, 110, 104],
        ];
    const fat: Rgb = cooked ? [206, 160, 104] : [240, 214, 196];
    const inside = (x: number, y: number): boolean => {
      const dx = (x + 0.5 - cx) / 11.5;
      const dy = (y + 0.5 - cy) / 8.5;
      // A slab that leans a little: wider at the upper right.
      return dx * dx + dy * dy - dx * dy * 0.35 <= 1;
    };
    fill(px, inside, (x, y) => {
      const dx = (x + 0.5 - cx) / 11.5;
      const dy = (y + 0.5 - cy) / 8.5;
      // The fat rim: the outer band of the lower half.
      if (!inside(x, y + 2) && dy > 0.2) return fat;
      if (cooked && (x + y * 2) % 7 === 0 && Math.abs(dx) < 0.75) return [62, 34, 20];
      if (!cooked && Math.abs(Math.sin(x * 0.9 + y * 0.35)) < 0.12) return fat;
      const g = rng() < 0.15 ? -1 : 0;
      const lit = -dx - dy > 0.55 ? 2 : -dx - dy > -0.6 ? 1 : 0;
      return lean[Math.max(0, lit + g)];
    });
    outline(px, cooked ? [40, 22, 12] : [70, 18, 20]);
    return px;
  };
}

const TWIG: Rgb = [118, 90, 62];
const TWIG_DARK: Rgb = [84, 62, 44];
const LEAF_LIGHT: Rgb = [128, 184, 84];
const LEAF_DARK: Rgb = [84, 140, 56];

/** A thick line from (x0, y0) to (x1, y1), lit on its upper-left side. */
function branch(
  px: Uint8ClampedArray,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  width: number,
  light: Rgb,
  dark: Rgb,
): void {
  const length = Math.hypot(x1 - x0, y1 - y0);
  const ux = (x1 - x0) / length;
  const uy = (y1 - y0) / length;
  fill(
    px,
    (x, y) => {
      const a = (x + 0.5 - x0) * ux + (y + 0.5 - y0) * uy;
      const b = (x + 0.5 - x0) * -uy + (y + 0.5 - y0) * ux;
      return a >= -0.5 && a <= length + 0.5 && Math.abs(b) <= width / 2;
    },
    (x, y) => {
      const b = (x + 0.5 - x0) * -uy + (y + 0.5 - y0) * ux;
      return b * (ux + uy) < 0 ? light : dark;
    },
  );
}

/** A small leaf: a pointed oval. */
function leaf(px: Uint8ClampedArray, cx: number, cy: number, angle: number): void {
  const ux = Math.cos(angle);
  const uy = Math.sin(angle);
  fill(
    px,
    (x, y) => {
      const a = (x + 0.5 - cx) * ux + (y + 0.5 - cy) * uy;
      const b = (x + 0.5 - cx) * -uy + (y + 0.5 - cy) * ux;
      return Math.abs(a) <= 3 && Math.abs(b) <= 1.6 * (1 - (a * a) / 10);
    },
    (x, y) => ((x + y) % 3 === 0 ? LEAF_DARK : LEAF_LIGHT),
  );
}

/** The Bramblebuck's antler: a forked twig with leaves budding at its tips. */
function paintAntler(_rng: Rng): Uint8ClampedArray {
  const px = new Uint8ClampedArray(S * S * 4);
  branch(px, 8, 27, 15, 15, 3.4, TWIG, TWIG_DARK);
  branch(px, 15, 15, 12, 5, 2.6, TWIG, TWIG_DARK);
  branch(px, 15, 15, 25, 8, 2.6, TWIG, TWIG_DARK);
  branch(px, 12, 21, 5, 15, 2.2, TWIG, TWIG_DARK);
  branch(px, 20, 11, 22, 4, 2, TWIG, TWIG_DARK);
  leaf(px, 11.5, 4, -1.9);
  leaf(px, 26, 7, -0.6);
  leaf(px, 22.5, 3, -1.3);
  leaf(px, 4, 14, -2.6);
  outline(px, RIM);
  return px;
}

/** A tuft of the Tufthop's fur: a cream puff of curls with a dark tip. */
function paintTuft(rng: Rng): Uint8ClampedArray {
  const px = new Uint8ClampedArray(S * S * 4);
  const puffs: readonly [number, number, number][] = [
    [12, 19, 6],
    [19, 18, 6.5],
    [16, 13, 6],
    [10, 13, 4],
    [22, 12, 4.2],
  ];
  const cream: Rgb = [232, 216, 180];
  const light: Rgb = [248, 240, 220];
  const shadow: Rgb = [196, 176, 138];
  const inside = (x: number, y: number): boolean =>
    puffs.some(([cx, cy, r]) => Math.hypot(x + 0.5 - cx, y + 0.5 - cy) <= r);
  fill(px, inside, (x, y) => {
    if (!inside(x - 1, y - 1)) return light;
    if (!inside(x + 1, y + 1)) return shadow;
    return rng() < 0.18 ? shadow : cream;
  });
  // The dark tip, curling up from the top of the puff.
  const tip: Rgb = [70, 56, 48];
  for (const [x, y] of [
    [16, 8],
    [17, 7],
    [17, 6],
    [18, 5],
    [16, 9],
    [15, 8],
  ] as const) {
    setPixel(px, x, y, tip);
  }
  outline(px, [64, 52, 40]);
  return px;
}

/** The antler spear: a long stick with a pale antler point bound on with a band. */
function paintSpear(rng: Rng): Uint8ClampedArray {
  const px = new Uint8ClampedArray(S * S * 4);
  shaft(px, rng, 3.5, 28.5, 21.5, 10.5, 3);
  // The point: a long, narrow blade of antler along the shaft's line.
  const point: Rgb = [226, 210, 178];
  const pointDark: Rgb = [170, 150, 118];
  const ux = Math.SQRT1_2;
  const uy = -Math.SQRT1_2;
  fill(
    px,
    (x, y) => {
      const a = (x + 0.5 - 19.5) * ux + (y + 0.5 - 12.5) * uy;
      const b = (x + 0.5 - 19.5) * -uy + (y + 0.5 - 12.5) * ux;
      return a >= 0 && a <= 12 && Math.abs(b) <= 2.6 * (1 - a / 12.5);
    },
    (x, y) => {
      const b = (x + 0.5 - 19.5) * -uy + (y + 0.5 - 12.5) * ux;
      return b < 0 ? point : pointDark;
    },
  );
  // The binding: a dark band where the point meets the shaft.
  branch(px, 17.5, 15.5, 19.5, 13.5, 4.2, [92, 120, 64], [64, 88, 44]);
  outline(px, RIM);
  return px;
}

/**
 * Heartwood (Phase 9 part D): a gnarled knot of dark red-brown wood, cut open on its face
 * to an amber core with a ring around it.
 */
function paintHeartwood(rng: Rng): Uint8ClampedArray {
  const px = new Uint8ClampedArray(S * S * 4);
  const cx = 15.5;
  const cy = 16.5;
  // A lumpy outline: the radius wanders around the knot.
  const lumps = 7;
  const radii: number[] = [];
  for (let i = 0; i < lumps; i++) radii.push(9 + rng() * 3);
  const radiusAt = (dx: number, dy: number): number => {
    const at = ((Math.atan2(dy, dx) / (Math.PI * 2) + 1) % 1) * lumps;
    const i0 = Math.floor(at) % lumps;
    const t = at - Math.floor(at);
    return radii[i0] + (radii[(i0 + 1) % lumps] - radii[i0]) * t;
  };
  const bark: Rgb = [70, 34, 26];
  const barkLight: Rgb = [108, 56, 38];
  const ring: Rgb = [140, 78, 44];
  const amber: Rgb = [222, 156, 64];
  const amberLight: Rgb = [246, 196, 104];
  fill(
    px,
    (x, y) => Math.hypot(x + 0.5 - cx, y + 0.5 - cy) <= radiusAt(x + 0.5 - cx, y + 0.5 - cy),
    (x, y) => {
      const dx = x + 0.5 - (cx + 1);
      const dy = y + 0.5 - (cy - 1);
      const d = Math.hypot(dx, dy);
      if (d <= 2.6) return d < 1.4 ? amberLight : amber;
      if (d <= 4.2) return ring;
      if (d <= 5.2) return bark;
      const lit = -(x - cx) - (y - cy) > 6;
      return lit || rng() < 0.15 ? barkLight : bark;
    },
  );
  outline(px, RIM);
  return px;
}

/** Tones of a sword's blade (light edge, middle, dark edge) and of its grip. */
interface SwordTones {
  readonly blade: readonly [Rgb, Rgb, Rgb];
  readonly grip: readonly [Rgb, Rgb];
  readonly guard: readonly [Rgb, Rgb];
}

/**
 * A sword (Phase 9 part E1), point to the upper right: a straight blade with a ridge, a
 * crossguard across it and a wrapped grip with a round pommel.
 */
function swordPainter(tones: SwordTones): IconPainter {
  return (rng) => {
    const px = new Uint8ClampedArray(S * S * 4);
    const ux = Math.SQRT1_2;
    const uy = -Math.SQRT1_2;
    // Positions along the sword from the guard's centre (12, 20) towards the point.
    const gx = 12;
    const gy = 20;
    const nicks: number[] = [];
    for (let i = 0; i < 12; i++) nicks.push(rng());
    fill(
      px,
      (x, y) => {
        const a = (x + 0.5 - gx) * ux + (y + 0.5 - gy) * uy;
        const b = (x + 0.5 - gx) * -uy + (y + 0.5 - gy) * ux;
        // Full width to 12 px, then a point to 17.
        const half = a <= 12 ? 2.4 : 2.4 * (1 - (a - 12) / 5);
        return a >= 1 && a <= 17 && Math.abs(b) <= half;
      },
      (x, y) => {
        const a = (x + 0.5 - gx) * ux + (y + 0.5 - gy) * uy;
        const b = (x + 0.5 - gx) * -uy + (y + 0.5 - gy) * ux;
        if (Math.abs(b) < 0.6) return tones.blade[0];
        if (b < 0) return nicks[Math.floor(a) % 12] < 0.15 ? tones.blade[1] : tones.blade[0];
        return b > 1.6 ? tones.blade[2] : tones.blade[1];
      },
    );
    // The crossguard: a short bar across the blade's foot.
    branch(px, 8.5, 16.5, 15.5, 23.5, 2.6, tones.guard[0], tones.guard[1]);
    // The grip, wrapped in bands, and the pommel.
    fill(
      px,
      (x, y) => {
        const a = (x + 0.5 - gx) * ux + (y + 0.5 - gy) * uy;
        const b = (x + 0.5 - gx) * -uy + (y + 0.5 - gy) * ux;
        return a >= -7 && a < -1 && Math.abs(b) <= 1.3;
      },
      (x, y) => {
        const a = (x + 0.5 - gx) * ux + (y + 0.5 - gy) * uy;
        return Math.floor(-a) % 2 === 0 ? tones.grip[0] : tones.grip[1];
      },
    );
    fill(
      px,
      (x, y) => Math.hypot(x + 0.5 - 6, y + 0.5 - 26) <= 2,
      (x, y) => (x + y < 31 ? tones.guard[0] : tones.guard[1]),
    );
    outline(px, RIM);
    return px;
  };
}

const STONE_SWORD: SwordTones = {
  blade: [
    [170, 170, 166],
    [128, 128, 124],
    [88, 88, 86],
  ],
  grip: [
    [124, 88, 52],
    [84, 56, 32],
  ],
  guard: [
    [110, 110, 106],
    [70, 70, 68],
  ],
};

const IRON_SWORD: SwordTones = {
  blade: [
    [240, 242, 246],
    [196, 200, 208],
    [140, 146, 158],
  ],
  grip: [
    [72, 34, 26],
    [44, 22, 18],
  ],
  guard: [
    [222, 156, 64],
    [150, 96, 40],
  ],
};

/**
 * The Tor key (Story 3 H5): a long key lying aslant, of pale metal with a green stain, its bow a
 * ring, its bit with two teeth.
 */
function paintTorKey(rng: Rng): Uint8ClampedArray {
  const px = new Uint8ClampedArray(S * S * 4);
  const pale: Rgb = [206, 212, 196];
  const stain: Rgb = [122, 156, 138];
  const shade: Rgb = [138, 144, 134];
  const metal = (): Rgb => (rng() < 0.2 ? stain : rng() < 0.3 ? shade : pale);
  // The bow: a ring at the upper left.
  fill(
    px,
    (x, y) => {
      const d = Math.hypot(x + 0.5 - 10, y + 0.5 - 10);
      return d <= 7.5 && d >= 4;
    },
    metal,
  );
  // The shaft towards the lower right, and the two teeth of the bit.
  fill(px, (x, y) => x >= 14 && x <= 27 && Math.abs(x - y) <= 1.5, metal);
  for (const [at, long] of [
    [20, 8],
    [26, 6],
  ] as const) {
    fill(px, (x, y) => x - y >= 1 && x - y <= long && Math.abs(x + y - 2 * at) <= 2, metal);
  }
  outline(px, [44, 52, 50]);
  return px;
}

/**
 * Salve moss (Phase 9 part E1): a cushion of green-gold moss whose strands curl up from
 * the bottom, with glowing specks that make it read as a remedy.
 */
function paintSalveMoss(rng: Rng): Uint8ClampedArray {
  const px = new Uint8ClampedArray(S * S * 4);
  const deep: Rgb = [58, 112, 52];
  const moss: Rgb = [104, 168, 66];
  const gold: Rgb = [196, 206, 92];
  // The cushion: a low dome.
  fill(
    px,
    (x, y) => {
      const dx = (x + 0.5 - 16) / 12;
      const dy = (y + 0.5 - 24) / 7;
      return dx * dx + dy * dy <= 1 && y + 0.5 <= 27;
    },
    (_x, y) => {
      const r = rng();
      if (y < 20) return r < 0.4 ? gold : moss;
      return r < 0.25 ? deep : moss;
    },
  );
  // Strands curling up from the dome.
  for (const [x0, top, lean] of [
    [9, 9, -1],
    [13, 5, 0],
    [17, 4, 1],
    [21, 7, 1],
    [24, 12, 2],
  ] as const) {
    branch(px, x0, 19, x0 + lean, top, 1.8, gold, moss);
  }
  outline(px, [30, 44, 22]);
  // The glow: bright specks on the strands' tips and the dome.
  const glow: Rgb = [248, 244, 168];
  for (const [x, y] of [
    [8, 9],
    [13, 5],
    [18, 4],
    [22, 7],
    [26, 12],
  ] as const) {
    setPixel(px, x, y, glow);
  }
  for (let i = 0; i < 4; i++) {
    const x = Math.floor(8 + rng() * 16);
    const y = Math.floor(19 + rng() * 4);
    if (isSet(px, x, y)) setPixel(px, x, y, glow);
  }
  return px;
}

/** Painters by item id. */
const ICON_PAINTERS = new Map<number, IconPainter>([
  [Item.COAL, paintCoal],
  [Item.STICK, paintStick],
  [Item.IRON_INGOT, paintIronIngot],
  // The one block with a painted icon: a cube of its stick-and-flame tile says nothing.
  [Block.TORCH, paintTorch],
  [Block.CAMPFIRE, paintCampfire],
  [Item.RAW_MEAT, meatPainter(false)],
  [Item.COOKED_MEAT, meatPainter(true)],
  [Item.ANTLER, paintAntler],
  [Item.TUFT, paintTuft],
  [Item.ANTLER_SPEAR, paintSpear],
  [Item.HEARTWOOD, paintHeartwood],
  [Item.STONE_SWORD, swordPainter(STONE_SWORD)],
  [Item.IRON_SWORD, swordPainter(IRON_SWORD)],
  [Item.SALVE_MOSS, paintSalveMoss],
  [Item.TOR_KEY, paintTorKey],
]);
for (const item of ITEMS) {
  if (item.tool) ICON_PAINTERS.set(item.id, toolPainter(item.tool.class, item.tool.tier));
}

/** Ids of the items that have a painted icon. */
export const ICON_ITEMS: readonly number[] = [...ICON_PAINTERS.keys()];

/**
 * Paints the icon of an item with its fixed seed, or returns null if the item has none
 * (blocks other than the torch and the campfire are drawn as cubes from their tiles). Row 0 is the top.
 */
export function paintItemIcon(item: number): Uint8ClampedArray | null {
  const painter = ICON_PAINTERS.get(item);
  return painter ? painter(mulberry32(deriveSeed(TEXTURE_SEED, 1000 + item))) : null;
}
