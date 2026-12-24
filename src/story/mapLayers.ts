// The map's layers in a world (Story 3 H5): a story may let some appear by its own conditions.
import { MAP_LAYERS, type MapLayer } from '../radar/layers/catalogue';
import type { Story } from './story';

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
