// A saved world of another version of its story (Story 3 A5): who stood on ground that is gone is moved, and what is new is told. Pure.
import type { GuestEntry, SavedPose, WorldMeta } from '../save/saveFormat';
import type { PlayerRecord } from '../actions/playerRecord';
import { withoutBinding } from '../actions/respawnBinding';
import { type GuideTarget, guideAtStart } from '../progress/guide';
import type { WorldProgress } from '../progress/progress';
import type { ProgressTables } from '../progress/tables';
import { NO_DEV, layerStates, newOnMapText } from '../radar/layers/states';
import type { MapContext } from '../radar/layers/rules';
import { BLOCK_SOLID } from '../world/blocks';
import type { StandReader } from '../health/respawn';
import type { HelpText, Shown } from '../text/text';
import { inBox, type CellBox } from './areas';
import { layoutOf } from './baseLayout';
import { type StartAt, type StoryLayout, refCell } from './layout';
import { layersOf } from './mapLayers';
import type { Story } from './story';
import type { Cell3 } from './templates/template';

/** A story world saved with an older version of its story (Kit 1a). */
export const TEXT_STORY_UPDATED: HelpText = {
  en: 'This story was updated',
  de: 'Diese Geschichte wurde geändert',
};

/**
 * Ground that a version of the story took away: a world saved below `below` moves a player whose
 * feet were in `area` to the feet cell `to`, once, at the load. A campfire there is nobody's waking
 * place any more: who was bound to it wakes at the story's start.
 */
export interface StoryResettle {
  readonly area: string;
  readonly below: number;
  readonly to: StartAt;
}

/** What a version added, told once to a world saved below it: the chapter that opens, map layers. */
export interface StoryNews {
  readonly version: number;
  /** Chapters nobody has seen the introduction of. */
  readonly chapters?: readonly number[];
  /** Layers of the map (by key) whose conditions may hold already. */
  readonly layers?: readonly string[];
}

/** One player as a save has it: the world's own, or a guest. */
type SavedPlayer = { readonly pose: SavedPose; readonly record: PlayerRecord };

interface Gone {
  readonly boxes: readonly CellBox[];
  readonly to: Cell3;
}

/** The ground that is gone for a world of version `from`. */
function goneSince(story: Story, layout: StoryLayout, from: number): Gone[] {
  return (story.resettle ?? [])
    .filter((r) => from < r.below)
    .flatMap((r) => {
      const to = refCell(r.to, layout);
      const boxes = layout.areas.find((a) => a.id === r.area)?.boxes;
      return to && boxes ? [{ boxes, to }] : [];
    });
}

const feetCell = (pose: SavedPose): Cell3 => [
  Math.floor(pose.x),
  Math.floor(pose.y),
  Math.floor(pose.z),
];

const movedTo = (pose: SavedPose, [x, y, z]: Cell3): SavedPose => ({
  ...pose,
  x: x + 0.5,
  y,
  z: z + 0.5,
});

function resettled<P extends SavedPlayer>(player: P, gone: readonly Gone[]): P {
  const within = (cell: Cell3): Gone | undefined =>
    gone.find((g) => g.boxes.some((b) => inBox(b, ...cell)));
  const { pose, record } = player;
  const stood = within(feetCell(pose));
  const bed = record.respawn;
  const unbound = bed && within(bed) ? withoutBinding(record, [bed]) : record;
  if (!stood && unbound === record) return player;
  return {
    ...player,
    pose: stood ? movedTo(pose, stood.to) : pose,
    record: unbound,
  };
}

/** Who stood in a place that this build does not have (yet) would be inside a block: to the start. */
function freed<P extends SavedPlayer>(player: P, start: Cell3, land: StandReader): P {
  const [x, y, z] = feetCell(player.pose);
  const stuck = [y, y + 1].some((at) => BLOCK_SOLID[land.getBlock(x, at, z)] === 1);
  return stuck ? { ...player, pose: movedTo(player.pose, start) } : player;
}

/**
 * The record of a stored world as this build's version of its story goes on with it; the same
 * object if it was saved by this very version. A world of a later version (the player's way back to
 * an older build) becomes one of this version: what this build does not know stays in its book and
 * its flags, and the later build will resettle and tell again.
 */
export function carriedOn(meta: WorldMeta, story: Story, land: StandReader): WorldMeta {
  const from = meta.story?.version;
  if (!meta.story || from === undefined || from === story.version) return meta;
  const layout = layoutOf(story);
  const gone = goneSince(story, layout, from);
  const move = <P extends SavedPlayer>(p: P): P =>
    from < story.version ? resettled(p, gone) : freed(p, layout.start, land);
  const own = move({ pose: meta.pose, record: meta.player });
  return {
    ...meta,
    story: { ...meta.story, version: story.version },
    pose: own.pose,
    player: own.record,
    guests: meta.guests.map((g: GuestEntry) => move(g)),
  };
}

/** The new chapter's page for a world saved by version `from`, or null: its open chapter is an old one. */
export function pageSince(
  story: Story,
  from: number,
  progress: WorldProgress,
  tables: ProgressTables,
): GuideTarget | null {
  const page = guideAtStart(progress, tables);
  if (page?.kind !== 'chapter') return null;
  const isNew = (story.news ?? []).some(
    (n) => from < n.version && n.chapters?.includes(page.chapter),
  );
  return isNew ? page : null;
}

/** All map layers that came since version `from` and show already, in one line; null: none. */
export function mapLineSince(story: Story, from: number, ctx: MapContext): Shown | null {
  const added = new Set(
    (story.news ?? []).filter((n) => from < n.version).flatMap((n) => n.layers ?? []),
  );
  if (added.size === 0) return null;
  const layers = layersOf(story);
  const shown = layerStates(ctx, {}, NO_DEV, layers).filter((s) => s.state !== 'hidden');
  return newOnMapText(
    shown.map((s) => s.key).filter((key) => added.has(key)),
    layers,
  );
}
