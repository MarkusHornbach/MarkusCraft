// The map's layers in a world (Story 3 H5): a story may let some appear by its own conditions.
import { MAP_LAYERS, type MapLayer } from '../radar/layers/catalogue';
import type { Story } from './story';

/** What a narrowed map still draws: the player, the room's others and the place's outline. */
const NARROW_KEPT: readonly string[] = ['self', 'players', 'zones'];

/** The layers inside a place of `Story.mapNarrow`: its outline and who is there, nothing else. */
export const NARROW_LAYERS: readonly MapLayer[] = MAP_LAYERS.map((l) => {
  const { forced, ...plain } = l;
  if (l.key === 'zones') return { ...plain, reveal: { always: true }, forced: { always: true } };
  if (!NARROW_KEPT.includes(l.key)) return { ...plain, reveal: { not: { always: true } } };
  return forced ? { ...plain, forced } : l;
});

const cache = new WeakMap<Story, readonly MapLayer[]>();

/**
 * The map's layers in a world: the catalogue's, each one the story names in `mapLayers` with the
 * story's condition in place of its reveal rule. The same layers in the same order, always.
 */
export function layersOf(story: Story | null | undefined): readonly MapLayer[] {
  const own = story?.mapLayers;
  if (!story || !own) return MAP_LAYERS;
  let layers = cache.get(story);
  if (!layers) {
    layers = MAP_LAYERS.map((l) => (Object.hasOwn(own, l.key) ? { ...l, reveal: own[l.key] } : l));
    cache.set(story, layers);
  }
  return layers;
}
