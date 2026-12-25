// The target frame's choice, timers and view (Polish 3): which creature it names, with its health and tone.
import {
  TARGET_FRAME_DEFEATED_MS,
  TARGET_FRAME_HIDE_MS,
  TARGET_TONE_LOW,
  TARGET_TONE_MID,
} from '../game/config';
import { speciesById } from '../creatures/species';
import { type HelpFn, tHelp } from '../text/text';

/** The bar's colour by the share of health left. */
export type HealthTone = 'green' | 'yellow' | 'red';

/** What the screen knows of a drawn creature (filled by the shell's lookup). */
export interface FrameSource {
  species: number;
  tier: number;
  health: number;
  max: number;
  /** Falling over (killed): the frame reads "Defeated". */
  dying: boolean;
}

/** What the frame shows (one object, reused every step). */
export interface FrameView {
  id: number;
  name: string;
  health: number;
  max: number;
  tone: HealthTone;
  defeated: boolean;
}

/** Fills `out` with a drawn creature's facts; false when it is not drawn (gone). */
export type FrameLookup = (id: number, out: FrameSource) => boolean;

/** The species' name, "Strong " before it at tier 2 of a hostile species. */
const STRONG: HelpFn<[name: string]> = {
  en: (name) => `Strong ${name}`,
  // Every hostile species is a masculine word in German (`docs/german-style.md`).
  de: (name) => `Starker ${name}`,
};

export function frameName(species: number, tier: number): string {
  const s = speciesById(species);
  if (!s) return tHelp({ en: 'Unknown creature', de: 'Unbekanntes Wesen' });
  const name = tHelp(s.label);
  return s.hostile && tier === 2 ? tHelp(STRONG, name) : name;
}

/** Above `TARGET_TONE_MID` green, above `TARGET_TONE_LOW` yellow, else red. */
export function healthTone(share: number): HealthTone {
  if (share > TARGET_TONE_MID) return 'green';
  if (share > TARGET_TONE_LOW) return 'yellow';
  return 'red';
}

/**
 * The frame's choice: the creature looked at if any; else the one last looked at or hit,
 * until `TARGET_FRAME_HIDE_MS` after that. A creature that dies while shown reads
 * "Defeated" for `TARGET_FRAME_DEFEATED_MS`, then the frame hides; one that leaves the
 * drawn set hides it at once. All on simulation time; allocates only on a new name.
 */
export class TargetFrame {
  private id: number | null = null;
  private lastMs = -Infinity;
  private defeatedUntilMs: number | null = null;
  private readonly source: FrameSource = { species: 0, tier: 1, health: 0, max: 0, dying: false };
  private readonly view: FrameView = {
    id: 0,
    name: '',
    health: 0,
    max: 0,
    tone: 'green',
    defeated: false,
  };
  private nameOf = { species: -1, tier: -1 };

  /** This player's accepted hit on a creature: it becomes the remembered one. */
  noteHit(id: number, nowMs: number): void {
    if (this.id !== id) this.defeatedUntilMs = null;
    this.id = id;
    this.lastMs = nowMs;
  }

  /** Forgets everything (a new world, the frame not allowed). */
  reset(): void {
    this.id = null;
    this.defeatedUntilMs = null;
    this.lastMs = -Infinity;
  }

  /**
   * One step: `looked` is the creature on the view ray (dying ones skipped) or null. The
   * view to show, or null for none.
   */
  step(nowMs: number, looked: number | null, lookup: FrameLookup): FrameView | null {
    if (looked !== null) {
      if (looked !== this.id) this.defeatedUntilMs = null;
      this.id = looked;
      this.lastMs = nowMs;
    }
    const id = this.id;
    if (id === null) return null;
    const view = this.view;
    if (this.defeatedUntilMs !== null) {
      // "Defeated" stays its whole time, also once the creature is gone.
      if (nowMs >= this.defeatedUntilMs - 1e-6) return this.hide();
      return view;
    }
    const src = this.source;
    if (!lookup(id, src)) return this.hide();
    if (src.dying || src.health <= 0) {
      this.defeatedUntilMs = nowMs + TARGET_FRAME_DEFEATED_MS;
      this.fill(id, src, true);
      return view;
    }
    if (looked === null && nowMs - this.lastMs > TARGET_FRAME_HIDE_MS + 1e-6) return this.hide();
    this.fill(id, src, false);
    return view;
  }

  private fill(id: number, src: FrameSource, defeated: boolean): void {
    const view = this.view;
    if (this.nameOf.species !== src.species || this.nameOf.tier !== src.tier || view.id !== id) {
      view.name = frameName(src.species, src.tier);
      this.nameOf.species = src.species;
      this.nameOf.tier = src.tier;
    }
    view.id = id;
    view.max = src.max;
    view.health = defeated ? 0 : Math.max(0, Math.min(src.health, src.max));
    view.tone = healthTone(src.max > 0 ? view.health / src.max : 0);
    view.defeated = defeated;
  }

  private hide(): null {
    this.id = null;
    this.defeatedUntilMs = null;
    return null;
  }
}
