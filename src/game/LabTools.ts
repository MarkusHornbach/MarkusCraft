// The dev tools of lab worlds (Lab 1b): the panel and what its buttons do to the game.
import type { PlayerRecord } from '../actions/playerRecord';
import { DEV_CAMP_NEAR } from './config';
import { itemText } from '../items/items';
import type { MapDev } from '../radar/layers/states';
import {
  type BlockReader,
  DEV_CAMPS,
  DEV_MAP_FOCUS,
  DEV_MAP_RINGS,
  cycleDevLayer,
  devLayerMode,
  devLayerModeLabel,
  DEV_JUMPS,
  type JumpPose,
  NO_LAND_AHEAD,
  campJump,
  campSite,
  giveCount,
  guardSiteAt,
  guardedJump,
  nearestHostileCamp,
  placeJump,
  usualCampCount,
} from '../scenarios/devTools';
import { anchorCell } from '../scenarios/resolve';
import { FightReadout, type FightSample, type FightSummary } from '../combat/readout';
import { speciesById } from '../creatures/species';
import type { GuardSite } from '../guards/chamber';
import type { StoryDevView } from '../story/devView';
import { DevPanel } from '../ui/DevPanel';
import { getTerrain } from '../world/generation/terrain';
import type { StoryRules } from '../story/rules';
import type { World } from '../world/World';
import { type LabWorld, labGive, labHeal, labReader, labSetFlag } from './lab';
import { INVENTORY_FULL } from '../text/common';

/** The session of a lab world as the tools see it (a `LocalSession`). */
export interface LabSession {
  readonly record: PlayerRecord;
  replaceRecord?: (record: PlayerRecord) => void;
  readonly invulnerable?: boolean;
  setInvulnerable?: (on: boolean) => void;
  /** The flag door (Kit 1a, story worlds). */
  changeFlags?: (set: readonly string[], clear: readonly string[]) => void;
}

/** What the tools need of `Game`. */
export interface LabToolsHost {
  lab(): LabWorld | null;
  session(): LabSession;
  world(): World;
  player(): { x: number; y: number; z: number; yaw: number };
  /** A teleport (`Game.setPlayer`: never a fall). */
  teleport(pose: JumpPose): void;
  setTime(time: number): void;
  spawnCamp(species: number, x: number, z: number, count: number, tier: 1 | 2): void;
  /** A guard test camp whose chamber is the 7 × 7 × 3 box at the site (Phase 9 part E1). */
  spawnGuardCamp(site: GuardSite, tier: 1 | 2): void;
  camps(radius: number): readonly { species: number; x: number; z: number }[];
  /** "Clear creatures" (Balance 1a): every test camp and its creatures go. */
  clearCreatures(): void;
  /** Health changed past the action layer: the hearts. */
  healthChanged(): void;
  /** The map overrides (Map 1a; in memory, reset with each world load). */
  mapDev(): MapDev;
  setMapDev(dev: MapDev): void;
  /** The "Story" section's rows (Kit 1a), or null outside story lab worlds. */
  story(): StoryDevView | null;
  /** Trial 1c: the open story's body rules (full health, the food limit); undefined: none. */
  rules(): StoryRules | undefined;
  /** Kit 1b: the "Zone outlines" switch (in memory, off after each world load). */
  zoneOutlines(): boolean;
  setZoneOutlines(on: boolean): void;
  /** "Close" (the button; F4, Esc and B are `Game`'s). */
  close(): void;
}

export class LabTools {
  private panel: DevPanel | null = null;
  /** The arena's fight readout (Balance 1a), fed each step in lab worlds. */
  private readonly fights = new FightReadout();

  constructor(
    private readonly parent: HTMLElement,
    private readonly before: Node | null,
    private readonly tiles: Uint8ClampedArray[],
    private readonly host: LabToolsHost,
  ) {}

  /** The panel, built on first use (only lab worlds open it). */
  private ensurePanel(): DevPanel {
    if (this.panel) return this.panel;
    this.panel = new DevPanel(this.parent, this.before, this.tiles, {
      onGive: (item) => this.give(item),
      onHeal: () => this.healFully(),
      onInvulnerable: (on) => this.setInvulnerable(on),
      onCamp: (index) => this.camp(index),
      onClearCreatures: () => {
        if (!this.host.lab()) return;
        this.host.clearCreatures();
        this.say('Creatures cleared');
        this.refreshJumps();
      },
      onTime: (time) => this.host.setTime(time),
      onJump: (index) => this.jump(index),
      onRevealAll: (on) => {
        this.changeMap({ ...this.host.mapDev(), revealAll: on });
        this.say(on ? 'Map: every layer revealed' : 'Map: layers by their rules');
      },
      onLayer: (key) => {
        const dev = cycleDevLayer(this.host.mapDev(), key);
        this.changeMap(dev);
        this.say(`Map layer ${key}: ${devLayerModeLabel(devLayerMode(dev, key))}`);
      },
      onRing: (index) => {
        const entry = DEV_MAP_RINGS[index];
        if (!entry) return;
        this.changeMap({ ...this.host.mapDev(), ring: entry.ring });
        this.say(`Ring: ${entry.label}`);
      },
      onFocus: (index) => {
        const entry = DEV_MAP_FOCUS[index];
        if (!entry) return;
        this.changeMap({ ...this.host.mapDev(), focus: entry.focus });
        this.say(`Focus: ${entry.label}`);
      },
      onFlag: (flag, on) => {
        if (!this.host.lab()) return;
        labSetFlag(this.host.session(), flag, on);
        this.say(`Flag ${flag}: ${on ? 'set' : 'cleared'}`);
        this.refreshStory();
      },
      onZoneOutlines: (on) => {
        if (!this.host.lab()) return;
        this.host.setZoneOutlines(on);
        this.panel?.setZoneOutlines(this.host.zoneOutlines());
        this.say(`Zone outlines: ${on ? 'on' : 'off'}`);
      },
      onClose: () => this.host.close(),
    });
    return this.panel;
  }

  get element(): HTMLElement | null {
    return this.panel?.element ?? null;
  }

  get open(): boolean {
    return this.panel?.visible ?? false;
  }

  get invulnerable(): boolean {
    return this.host.session().invulnerable ?? false;
  }

  get message(): string {
    return this.panel?.messageText ?? '';
  }

  /** Sets the map overrides (lab worlds only) and shows them. */
  changeMap(dev: MapDev): void {
    if (!this.host.lab()) return;
    this.host.setMapDev(dev);
    this.panel?.setMapDev(this.host.mapDev());
  }

  show(): void {
    const panel = this.ensurePanel();
    panel.setInvulnerable(this.invulnerable);
    panel.setMapDev(this.host.mapDev());
    this.refreshJumps();
    panel.setStory(this.host.story());
    panel.setZoneOutlines(this.host.zoneOutlines());
    panel.setFight(this.fights.last());
    panel.setVisible(true);
  }

  /** The readout's step (Balance 1a): lab worlds only; the line follows while open. */
  noteFight(sample: FightSample): void {
    if (!this.host.lab()) return;
    this.fights.update(sample);
    if (this.panel?.visible) this.panel.setFight(this.fights.last());
  }

  /** The last finished fight (test API `lastFight()`). */
  lastFight(): FightSummary | null {
    return this.fights.last();
  }

  /** A world load forgets the last fight. */
  resetFights(): void {
    this.fights.reset();
    this.panel?.setFight(null);
  }

  /** The "Story" section follows the game while the panel is open (each step). */
  refreshStory(): void {
    if (this.panel?.visible) this.panel.setStory(this.host.story());
  }

  hide(): void {
    this.panel?.setVisible(false);
  }

  private say(text: string): void {
    this.panel?.setMessage(text);
  }

  private give(item: number): void {
    if (!this.host.lab()) return;
    const all = labGive(this.host.session(), item, this.host.rules());
    this.say(all ? `Given: ${giveCount(item)} ${itemText(item).en}` : INVENTORY_FULL.en);
  }

  private healFully(): void {
    if (!this.host.lab()) return;
    labHeal(this.host.session(), this.host.rules());
    this.host.healthChanged();
    this.say('Healed');
  }

  setInvulnerable(on: boolean): void {
    const session = this.host.session();
    if (!this.host.lab() || !session.setInvulnerable) return;
    session.setInvulnerable(on);
    this.panel?.setInvulnerable(this.invulnerable);
    this.say(on ? 'Invulnerable: no damage of any cause' : 'Damage is on again');
  }

  /** A camp button by its index in `DEV_CAMPS`. */
  private camp(index: number): void {
    const entry = DEV_CAMPS[index];
    if (!this.host.lab() || !entry) return;
    const p = this.host.player();
    if (entry.guard) {
      this.host.spawnGuardCamp(guardSiteAt(labReader(this.host.world()), p), entry.tier);
      this.say(`${entry.label} placed`);
      this.refreshJumps();
      return;
    }
    const site = campSite(labReader(this.host.world()), p, p.yaw);
    if (!site) {
      this.say(NO_LAND_AHEAD);
      return;
    }
    const count = entry.count ?? usualCampCount(entry.species);
    this.host.spawnCamp(entry.species, site.x, site.z, count, entry.tier);
    this.say(`${entry.label} placed`);
    this.refreshJumps();
  }

  private jump(index: number): void {
    const pose = this.jumpPose(index, labReader(this.host.world()));
    if (!pose) return;
    this.host.teleport(pose);
    this.say(`Jumped: ${DEV_JUMPS[index]?.label ?? ''}`);
    this.refreshJumps();
  }

  /** Where a jump button leads in this world now, or null ("None nearby"). */
  jumpPose(index: number, reader: BlockReader): JumpPose | null {
    const lab = this.host.lab();
    const target = DEV_JUMPS[index]?.target;
    if (!lab || !target) return null;
    if (target.kind === 'start') return { ...lab.resolved.pose };
    const p = this.host.player();
    const world = this.host.world();
    if (target.kind === 'anchor') {
      const place = anchorCell(target.anchor, getTerrain(world.seed, world.gen), world.gen);
      return place ? placeJump(reader, place, p.yaw) : null;
    }
    if (target.kind === 'guarded') {
      return guardedJump(reader, world.seed, world.gen, p, DEV_CAMP_NEAR);
    }
    if (speciesById(target.species)?.hostile) {
      const camp = nearestHostileCamp(world.seed, world.gen, target.species, p, DEV_CAMP_NEAR);
      return camp ? campJump(reader, camp, p) : null;
    }
    let nearest: { x: number; z: number } | null = null;
    let best = Infinity;
    for (const camp of this.host.camps(DEV_CAMP_NEAR)) {
      if (camp.species !== target.species) continue;
      const d = Math.hypot(camp.x + 0.5 - p.x, camp.z + 0.5 - p.z);
      if (d < best) {
        best = d;
        nearest = camp;
      }
    }
    return nearest ? campJump(reader, nearest, p) : null;
  }

  /** Enables the jumps this world has from here (on opening and after each tool). */
  refreshJumps(): void {
    if (!this.panel) return;
    const reader = labReader(this.host.world());
    this.panel.setJumps(DEV_JUMPS.map((_, i) => this.jumpPose(i, reader) !== null));
  }
}
