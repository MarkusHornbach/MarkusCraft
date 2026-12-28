// The pin of a finished story (Story 3, second half, A1): checksums of its data and of the blocks its templates write.
import { createHash } from 'node:crypto';
import type { DarkSpot, Side } from '../health/rest';
import { layoutOf } from '../story/baseLayout';
import type { Story } from '../story/story';

const SIDES: readonly Side[] = ['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw'];

/** Every kind of place a text with a place in it can name: what the text says is pinned, not its code. */
const SPOTS: readonly DarkSpot[] = SIDES.flatMap((side, i) =>
  [undefined, 'up' as const, 'down' as const].map((level) => ({
    side,
    steps: i + 4,
    sides: i + 1,
    ...(level ? { level } : {}),
  })),
);

/** The same text for the same data, whatever the order its keys were written in. */
export function canonical(value: unknown): string {
  if (typeof value === 'function') {
    return `fn(${SPOTS.map((spot) => JSON.stringify(value(spot))).join(',')})`;
  }
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (typeof value === 'object' && value !== null) {
    const entries = Object.entries(value).filter(([, v]) => v !== undefined);
    entries.sort(([a], [b]) => (a < b ? -1 : 1));
    return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonical(v)}`).join(',')}}`;
  }
  return JSON.stringify(value);
}

function checksum(...parts: readonly (string | Int16Array)[]): string {
  const hash = createHash('sha256');
  for (const part of parts) hash.update(part);
  return hash.digest('hex').slice(0, 16);
}

/**
 * One checksum for each field of the story (so a red pin names what changed; a new field is a new
 * name), and `blocks`: every placed template with its cells, its markers and where it stands.
 */
export function storyPin(story: Story): Record<string, string> {
  const pin: Record<string, string> = {};
  for (const [field, value] of Object.entries(story)) {
    if (value !== undefined && field !== 'placements') pin[field] = checksum(canonical(value));
  }
  const layout = layoutOf(story);
  pin.blocks = checksum(
    ...layout.placed.flatMap(({ id, template, orientation, box }) => [
      canonical([id, orientation, box, template.foundation, template.clearAbove]),
      canonical([...template.markers]),
      template.cells,
    ]),
  );
  return pin;
}
