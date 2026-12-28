// Test helper: which entries two stories have in different form, by field and id (Story 3, second half, B0).
import type { Story } from '../story/story';
import { canonical } from './storyPin';

/** Lists whose entries have a name of another kind than `id`. */
const NAMED_BY: Readonly<Record<string, string>> = {
  keepsakes: 'item',
  feeds: 'at',
  levers: 'at',
  resettle: 'area',
  news: 'version',
};

/** Lists whose entries have no name: each is known by what it says, so a changed one counts as gone. */
const NAMELESS: readonly string[] = [
  'campsKeepOut',
  'enemiesKeepOut',
  'filled',
  'mapNarrow',
  'newest',
];

function namelessOf(story: Story, field: string): string[] {
  const list: unknown = story[field as keyof Story];
  return Array.isArray(list) ? list.map((entry: unknown) => canonical(entry)) : [];
}

/** Every named part of a story: "signs shore-slate", "book tasks 1101", "rules foodMax", "seed". */
function partsOf(story: Story): Map<string, string> {
  const out = new Map<string, string>();
  const put = (what: string, value: unknown): void => {
    // Two feeds of one bowl differ by their condition: the second of a name gets a number.
    let name = what;
    for (let n = 2; out.has(name); n++) name = `${what} (${n})`;
    out.set(name, canonical(value));
  };
  const each = (field: string, value: unknown, key: string): boolean => {
    if (!Array.isArray(value)) return false;
    const names = value.map((entry: unknown) =>
      typeof entry === 'object' && entry !== null && key in entry
        ? String((entry as Record<string, unknown>)[key])
        : null,
    );
    if (names.length === 0 || names.includes(null)) return false;
    names.forEach((name, i) => put(`${field} ${name}`, value[i]));
    return true;
  };
  for (const [field, value] of Object.entries(story)) {
    if (value === undefined || NAMELESS.includes(field)) continue;
    if (each(field, value, NAMED_BY[field] ?? 'id')) continue;
    const parts = ['book', 'recipes', 'rules', 'mapLayers'].includes(field);
    if (!parts || typeof value !== 'object') {
      put(field, value);
      continue;
    }
    for (const [part, inner] of Object.entries(value as Record<string, unknown>)) {
      if (inner === undefined) continue;
      const key = part === 'unlocks' ? 'recipe' : part === 'features' ? 'feature' : 'id';
      if (!each(`${field} ${part}`, inner, key)) put(`${field} ${part}`, inner);
    }
  }
  return out;
}

/**
 * The parts of `from` that `story` has in another form or not at all; what it has more is not named.
 * An entry without a name is called by its place in `from`: "newest #3", counted from 0.
 */
export function changedParts(story: Story, from: Story): string[] {
  const parts = partsOf(story);
  const named = [...partsOf(from)].filter(([name, text]) => parts.get(name) !== text);
  const nameless = NAMELESS.flatMap((field) => {
    const has = new Set(namelessOf(story, field));
    return namelessOf(from, field).flatMap((text, i) => (has.has(text) ? [] : [`${field} #${i}`]));
  });
  return [...named.map(([name]) => name), ...nameless];
}
