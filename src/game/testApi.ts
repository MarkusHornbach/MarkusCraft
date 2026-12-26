// Test API on `window.__mc`: lets headless tests observe and drive the game deterministically.
import type { CaveSites } from '../world/generation/terrainV3';
import type { LootSites } from '../world/generation/terrainV4';
import type { ActionResult } from '../actions/apply';
import type { FightSummary } from '../combat/readout';
import type { GameMode, ItemStack } from '../actions/playerRecord';
import type { BenchResult } from '../bench/benchReport';
import type { WorldOptions } from '../world/generation/worldOptions';
import type { Network } from '../net/transport';
import type { RoomList } from './multiplayer';
import type { FigureAngles } from '../player/figureMotion';
import type { MoveMode } from '../player/player';
import type { NetTestState } from '../ui/NetTestScreen';
import type { CampInfo, CreatureInfo, StrikeInfo } from './CreatureShell';

export interface TargetInfo {
  x: number;
  y: number;
  z: number;
  /** Block id of the targeted block. */
  id: number;
  /** Outward normal of the face that was hit. */
  face: [number, number, number];
}

/** The screens of the performance test, and the run itself. */
export type BenchPhase = 'start' | 'running' | 'result' | 'interrupted';
/** Why a run of the performance test was thrown away. */
export type BenchStop = 'hidden' | 'portrait' | 'resize' | 'cancel';

export interface GameState {
  seed: number;
  time: number;
  paused: boolean;
  /** Game mode of the open world. */
  mode: GameMode;
  /** The open world, or null while none is open. */
  world: {
    id: string;
    name: string;
    generatorVersion: number;
    /** The world options of generator 2; null for generator 1 (Phase 7 part A). */
    options: WorldOptions | null;
    /** Chests with at least one item (Phase 8 part B3a). */
    chests: number;
  } | null;
  save: {
    /** True while a change of the world is not written yet. */
    dirty: boolean;
    /** Message of the last failed write, or null. */
    lastError: string | null;
    /** Storage 1b: where the open world is stored; null with no world open. */
    location: 'device' | 'pi' | null;
    /** Storage 1b: what is wrong with saving the world (the text shown), or null. */
    problem: string | null;
    /** Milliseconds the last write and the last load of a stored world took. */
    lastSaveMs: number;
    lastLoadMs: number;
  };
  /** The player's confirmed item slots; `selected` counts from 0. */
  inventory: { slots: (ItemStack | null)[]; selected: number };
  /** True in touch mode (touch controls shown), false in mouse mode. */
  touch: boolean;
  /** What covers the view: a menu, the inventory, or nothing (`play`). */
  ui: {
    screen:
      | 'worlds'
      | 'settings'
      | 'pause'
      | 'play'
      | 'inventory'
      | 'chest'
      | 'sign'
      | 'road'
      | 'guide'
      | 'trash'
      | 'split'
      | 'bench'
      | 'nettest'
      | 'lab'
      | 'devtools';
    /**
     * The open chest of the chest screen (Phase 8 part B3a2) and the names its "Also open"
     * line shows. Left out while the screen is closed, like `focus`.
     */
    chest?: { x: number; y: number; z: number; viewers: string[] };
    /**
     * Kit 1c: the open sign panel's cell, title and lines; left out while it is closed.
     * Trial 1f: `page` of a slate (2: "The newest word").
     */
    sign?: { x: number; y: number; z: number; title: string; lines: string[]; page?: 1 | 2 };
    /** Story 3 A4: the open list of the fire road: the bowl's cell and id, the stops' ids, "Sleep". */
    road?: { x: number; y: number; z: number; here: string; stops: string[]; sleep: boolean };
    /** Guide 1a: what the open guide panel shows (a chapter's intro or the ending). */
    guide?: {
      title: string;
      text: string;
      tasks: { label: string; about?: string }[];
    };
    /** Guide 1a: the bin's question: the slot, what it holds and the question's text. */
    trash?: { slot: number; item: number; count: number; amount: number | null; text: string };
    /** Language 1a: the amount picker: the stack it asks about and the amount shown. */
    split?: { item: number; count: number; amount: number };
    /** The open page of the inventory screen, or null while it is closed. */
    tab: 'items' | 'crafting' | 'tasks' | 'map' | null;
    /**
     * The element the controller's focus is on (its `aria-label`, its text or its id).
     * Left out while there is none (the controller is not the active source, or no screen
     * is open), so that tests of earlier phases that compare `ui` as a whole still match.
     */
    focus?: string;
    /**
     * The preview of "Your player": pictures it drew. Left out while it does not exist,
     * like `focus`, so that older `toEqual` checks of `ui` still match.
     */
    preview?: { frames: number };
  };
  /**
   * Every recipe in the order of the recipe list (craftable ones first): whether it can
   * be made right now, which ingredients are short (item and missing count) and whether
   * its station is out of reach.
   */
  recipes: {
    id: number;
    name: string;
    craftable: boolean;
    missing: ItemStack[];
    stationMissing: boolean;
    /** Adventure: the player has not unlocked it yet (Phase 8). */
    locked: boolean;
    /** What unlocks it. */
    unlock: { level: number } | { task: number } | { later: true };
  }[];
  /**
   * Health (Phase 9 part B1): the record's points (1–20, the true record also during the
   * death overlay), or null in Creative; breath 0–1; `dead` while the death overlay shows.
   */
  health: number | null;
  breath: number;
  dead: boolean;
  /** Story 3 A4: the last finished journey along the fire road: its dark in ms, chunks then pending. */
  journey: { ms: number; pending: number } | null;
  /** Camp 1b: the record's bound campfire cell, or null. */
  respawn: [number, number, number] | null;
  /**
   * The task book and the player's level (Adventure, Phase 8); null in Creative. `tasks`
   * are those of the open chapter (`chapter` null: the book is complete); `notice` the
   * progress notice shown now; `tracked` and `track` the task tracker (Polish 2).
   */
  progress: {
    level: number;
    xp: number;
    nextLevelXp: number | null;
    chapter: number | null;
    done: number[];
    tasks: { id: number; count: number; goal: number; done: boolean }[];
    notice: string | null;
    /** Guide 1b: the ghost blocks drawn now (empty sockets of the open build tasks). */
    ghosts: { x: number; y: number; z: number; block: number }[];
    /** What the HUD's task tracker shows (Polish 2), or null while it is hidden. */
    tracked: { id: number; text: string } | null;
    /** The record's choice: 0 automatic, -1 hidden, or a task id. */
    track: number;
  } | null;
  /**
   * The radar (Phase 8 part B1; null was Creative's until it had the radar too). `entries` and `beyond` are what the
   * circle drew last (`screen`: the spot relative to its centre in CSS pixels, y down);
   * `scans` and `draws` (of the circle) count since the world was loaded.
   */
  radar: {
    unlocked: boolean;
    setting: boolean;
    shown: boolean;
    focus: string | null;
    entries: RadarStateEntry[];
    beyond: { kind: string; dx: number; dz: number; dist: number }[];
    scans: number;
    draws: number;
    /** The zoom radii of the circle and the Map tab (Map 1a). */
    zoom: { circle: number; map: number };
    /** Each layer's state and toggle, in catalogue order (Map 1a). */
    layers: { key: string; state: 'hidden' | 'revealed' | 'forced'; on: boolean }[];
    /** Where the circle's "N" was drawn, relative to its centre (Map 1a). */
    north: { x: number; y: number };
    /** The circle's edge in CSS pixels. */
    size: number;
    /**
     * Map 1b: the warning edge's centre on the circle (radians, 0 up, clockwise) or null,
     * and the ring borders the circle draws (their k: 0 is the safe zone's edge).
     */
    warning: number | null;
    borders: number[];
    /** Map 1b (AC9.2): the danger zones drawn, relative to the circle's centre (CSS px). */
    zones: { x: number; y: number; r: number }[];
  } | null;
  /** The Map tab while it is open (Phase 8 part B1); left out otherwise. */
  map?: {
    locked: boolean;
    entries: RadarStateEntry[];
    legend: string[];
    draws: number;
    /** The drawn symbols in map pixels with their radius (Map 1a). */
    symbols: { layer: string; x: number; y: number; r: number }[];
    /** The zoom radius, the ring labels and the stored layer toggles (Map 1a). */
    zoom: number;
    rings: string[];
    toggles: Record<string, boolean>;
    /**
     * Map 1b (AC8.3): the scale labels' boxes and the ring borders with their colour and
     * label box (null: no room), in map pixels.
     */
    scaleBoxes: { x: number; y: number; w: number; h: number }[];
    /** The layers of the rim arrows drawn (Map 1b). */
    arrows: string[];
    /** The danger zones drawn, in map pixels (Map 1b, AC9.2). */
    zones: { x: number; y: number; r: number }[];
    /** Kit 1b: the protected footprints drawn, in map pixels. */
    protected: { x: number; y: number; w: number; h: number }[];
    borders: {
      k: number;
      label: string;
      colour: string;
      box: { x: number; y: number; w: number; h: number } | null;
    }[];
  };
  /** The furnace recipe whose progress bar runs (0..1), or null. */
  smelting: { recipe: number; progress: number } | null;
  /**
   * The performance test, or null while it is not open: its phase, the suite, the
   * scenario of a run (counted from 1) and why a run was interrupted.
   */
  /** The lab world's scenario (Lab 1a), or null in any other world and without one. */
  lab: { id: string; name: string } | null;
  /**
   * The open world's story (Kit 1a): id, name and the story version the world records;
   * null outside story worlds.
   */
  story: { id: string; name: string; version: number } | null;
  /** The world's flags (Kit 1a), sorted; empty outside story worlds. */
  flags: string[];
  /**
   * The dev tools panel of a lab world (Lab 1b): open, "Invulnerable" and the panel's line
   * ("Inventory full", "No land ahead"); null outside lab worlds.
   */
  devTools: {
    open: boolean;
    invulnerable: boolean;
    message: string;
    /** Map 1a: the dev tools' map overrides. */
    map: {
      revealAll: boolean;
      layers: Readonly<Record<string, 'force' | 'hide'>>;
      ring: number | null;
      focus: string | null;
    };
    /** Kit 1b: the boxes "Zone outlines" draws now (0 while off). */
    zoneOutlines: number;
  } | null;
  bench: {
    phase: BenchPhase;
    suite: 'full' | 'quick';
    index: number;
    total: number;
    scenario: string | null;
    reason: BenchStop | null;
    /** Most other players' figures drawn at once during the run (Phase 6 AC15.2). */
    figures: number;
  } | null;
  /**
   * Multiplayer (Phase 6): the role of this page, whether this build knows a signaling
   * server, the build id that must match between players, and the network test while its
   * screen is open.
   */
  net: {
    role: 'off' | 'host' | 'guest';
    status: 'offline' | 'connecting' | 'syncing' | 'online' | 'reconnecting';
    available: boolean;
    build: string;
    roomCode: string | null;
    /** The id the room gave this player. */
    selfId: number | null;
    /**
     * Everyone in the room: the last pose known (`x` …) and, for the others, where the
     * figure is drawn now (`renderX` …; the own player's pose for itself).
     */
    players: {
      id: number;
      name: string;
      slot: number;
      /** The figure's look (1–8, Part D). */
      look: number;
      self: boolean;
      host: boolean;
      /** Flying, and holding break on a block (relayed with the pose). */
      fly: boolean;
      busy: boolean;
      /** Polish 4a: the level of the light in hand (0 = none). */
      held: number;
      x: number;
      y: number;
      z: number;
      yaw: number;
      pitch: number;
      renderX: number;
      renderY: number;
      renderZ: number;
      renderYaw: number;
      /** The angles the figure was drawn with in the last frame; null if it is not drawn. */
      anim: FigureAngles | null;
      /** How often the figure's name tag was drawn (a new name draws it again). */
      tagDraws: number;
    }[];
    /** Round trip of the last ping to the host (guests only). */
    rttMs: number | null;
    /** The host's last answer to this guest (also to raw messages), or null. */
    lastResult: { seq: number; ok: boolean; reason: string | null } | null;
    /** Order-independent hash of the world's edits and block states (Phase 8 part B3a). */
    worldHash: number;
    lastError: string | null;
    /** Fix Join 1: joins this page tried again after a connection closed before the world. */
    joinRetries: number;
    /** The multiplayer notices on screen ("Anna joined"). */
    notices: string[];
    /** Figures of other players drawn in the last frame. */
    figures: number;
    test: NetTestState | null;
  };
  player: {
    /**
     * "Your player" (Phase 6 part D): the name as typed, the stored choice of look
     * (0 Automatic, 1–8) and the look it resolves to.
     */
    name: string;
    choice: number;
    look: number;
    x: number;
    y: number;
    z: number;
    /** Radians, see `PlayerState`. */
    yaw: number;
    pitch: number;
    mode: MoveMode;
    onGround: boolean;
    inWater: boolean;
  };
  chunks: {
    /** Meshed chunks inside the load radius. */
    loaded: number;
    /** Chunks inside the load radius still waiting for their mesh. */
    pending: number;
    /** All chunks that own a mesh, including the unload-hysteresis ring. */
    meshed: number;
    /** All chunks with block data in memory. */
    generated: number;
    /** All chunks with light in memory. */
    lit: number;
    /** Meshed chunks that wait for a new mesh because an edit changed their light. */
    relight: number;
  };
  /** Frames drawn since the page loaded (one counter; `untilFrames` waits on it). */
  frames: number;
  /** `suspendFrames(true)` is on: no frame is drawn until it is off again. */
  framesSuspended: boolean;
  /** Performance over the last ten seconds; a long frame takes more than 33 ms. */
  perf: { chunkWorkAvgMs: number; chunkWorkMaxMs: number; longFrames: number; frames: number };
  settings: {
    /** The Brightness setting, 0..1. */
    brightness: number;
    padSensitivity: number;
    padInvertY: boolean;
    /** "Collide with leaves" (Phase 7 part A). */
    collideLeaves: boolean;
    /** "Radar circle" (Phase 8 part B1). */
    radar: boolean;
    /** "Radar circle size": 0 Small, 1 Medium, 2 Large. */
    radarSize: number;
    /** Map 1a: zoom levels, "Map symbol size", the stored layer toggles. */
    mapZoom: number;
    circleZoom: number;
    mapSymbolSize: number;
    /** The stored layer toggles: only differences from the defaults (Map 1a). */
    mapLayers: Record<string, boolean>;
  };
  /**
   * The controller: pads the browser reports, whether one is the active source, how often
   * the game has polled (tests wait for it to grow), and whether an unsupported pad was
   * pressed.
   */
  pad: { connected: number; active: boolean; polls: number; unsupported: boolean };
  render: {
    drawCalls: number;
    triangles: number;
    geometries: number;
    fov: number;
    /** Device pixels per CSS pixel the renderer draws at. */
    pixelRatio: number;
    /** Render distance in chunks (the current setting). */
    renderDistance: number;
  };
  selectedSlot: number;
  /** The timed break in progress (Gathering): its cell and progress 0..1, or null. */
  breaking: { x: number; y: number; z: number; progress: number } | null;
  target: TargetInfo | null;
}

export interface PlayerPatch {
  x?: number;
  y?: number;
  z?: number;
  yaw?: number;
  pitch?: number;
  mode?: MoveMode;
}

export interface TestApi {
  /** True once all chunks within the load radius are meshed and one frame was rendered. */
  isReady(): boolean;
  /**
   * Resolves when no chunk jobs are pending, no mesh waits for changed light, and a frame
   * was rendered after that.
   */
  whenIdle(): Promise<void>;
  getState(): GameState;
  /** Teleport / orient / set walk or fly mode. Velocity is reset. Angles in radians. */
  setPlayer(patch: PlayerPatch): void;
  /** Feed a look delta in pixels, as if the mouse moved. */
  look(dx: number, dy: number): void;
  /**
   * The hotbar label while it shows: the selected item with its facts ("Iron sword ·
   * Damage 8"); '' when hidden (Phase 9 part E1).
   */
  hotbarLabel(): string;
  /**
   * The info line of the open chest screen or inventory: the pointed-at slot's item with its
   * facts; '' when empty or no such screen is open (Phase 9 part E1).
   */
  infoLine(): string;
  getBlock(x: number, y: number, z: number): number;
  /**
   * The slots of the chest in a cell (Phase 8 part B3a), or null if no chest is there
   * (also in a chunk that is not loaded).
   */
  getChest(x: number, y: number, z: number): (ItemStack | null)[] | null;
  /** Sets a block directly, past the action layer (test tool). */
  setBlock(x: number, y: number, z: number, id: number): void;
  /**
   * Hands an arbitrary value to the session as an action and returns the answer (null if
   * the session has not answered yet, which the local session never does).
   */
  submit(action: unknown): ActionResult | null;
  /** Highest non-air, non-leaf block of a column, or -1 if the column is not loaded. */
  surfaceY(x: number, z: number): number;
  /**
   * Checksum over the generated terrain around the origin (see `terrainChecksum`), or
   * around chunk (cx, cz) (`terrainChecksumAt`, Phase 8 part B3b).
   */
  terrainChecksum(cx?: number, cz?: number): number;
  /**
   * The spawn shaft, the nearest entrance and ravine of a generator 3 world (Phase 8 part
   * B2a), or null for an older generator.
   */
  caveSites(): CaveSites | null;
  /**
   * The spawn shaft's chest with a standing cell next to it, and the nearest grid shaft's
   * chest, of a generator 4 world (Phase 8 part B3b); null for an older generator.
   */
  lootSites(): LootSites | null;
  /** Sky light and block light (0–15) of a cell, or null in a chunk that is not lit. */
  getLight(x: number, y: number, z: number): { sky: number; block: number } | null;
  /**
   * Number of cells in lit chunks whose stored light differs from the slow reference
   * (`lightCheck`): 0 is correct. Slow; for tests.
   */
  verifyLight(): number;
  /** Checksum over the light of the 3 × 3 chunks around the origin (see `lightChecksumOf`). */
  lightChecksum(): number;
  setTime(t: number): void;
  /** Resolves when everything unsaved is written to the store. */
  save(): Promise<void>;
  /** Same as `save` (the Storage 1b specs' name for it). */
  saveNow(): Promise<void>;
  /**
   * Saves the open world, then opens the world with this name from the store in place,
   * creating it from the seed (and the mode, default: the `mode` parameter) if it does
   * not exist; a new Adventure world with the book as `progress` says (default `all`).
   */
  openWorld(name: string, seed: number, mode?: GameMode, progress?: 'all' | 'fresh'): Promise<void>;
  /**
   * Sets the XP of the player (on a host with `player`, of that guest) and replaces the
   * world's done list, clearing the counts, or setting them to `counts` (test tool, Phase 8;
   * on a host every guest learns the book).
   */
  setProgress(
    patch: { xp?: number; done?: number[]; counts?: { task: number; count: number }[] },
    player?: number,
  ): void;
  /**
   * Puts items into the inventory directly, as far as they fit (test tool); on a host with
   * `player`, into that guest's inventory (Phase 6 part C).
   */
  give(item: number, count: number, player?: number): void;
  /** Sets the player's health, 1–20, past the action layer (test tool, Phase 9 part B1). */
  setHealth(points: number): void;
  /** Camp 1b: holds the rest fade at a steady half-dark level (a reference picture); false lets go. */
  holdRestFade(on: boolean): void;
  /** Sets the screen's breath, 0–1 (test tool, Phase 9 part B1: the breath bar's reference). */
  setBreath(fraction: number): void;
  /** Submits `hurt` as the screen would and returns the session's answer (Phase 9 part B1). */
  hurt(cause: string, blocks?: number): unknown;
  /** Switches "Collide with leaves" (Phase 7 part A) without storing it (test tool). */
  setCollideLeaves(on: boolean): void;
  /** Sets the Map tab's zoom level (0–2) and stores it, like "−" / "+" (Map 1a). */
  setMapZoom(index: number): void;
  /** Sets the circle's zoom level (0–2) and stores it, like `Z` (Map 1a). */
  setCircleZoom(index: number): void;
  /** Sets "Map symbol size" (0–2) and stores it, like its slider (Map 1a). */
  setMapSymbolSize(index: number): void;
  /** Switches a map layer on or off and stores it, like its legend row (Map 1a). */
  setLayer(key: string, on: boolean): void;
  /** Empties the inventory directly (test tool). */
  clearInventory(): void;
  /** The result record on the performance test's result screen, or null. */
  benchResult(): BenchResult | null;
  /** The test lab's scenarios in registry order (Lab 1a). */
  labScenarios(): { id: string; name: string; line: string }[];
  /** Opens or closes the dev tools panel of a lab world (Lab 1b; elsewhere nothing). */
  devTools(open: boolean): void;
  /**
   * The PeerJS network of this page's configuration (loads `peerjs`), or null without a
   * signaling server. Tests drive its signaling and connections directly.
   */
  netNetwork(): Promise<Network | null>;
  /** Multiplayer (Phase 6 part B). */
  net: {
    /** Opens the open world to others; resolves with the room code. */
    host(options?: { code?: string; build?: string }): Promise<string>;
    /** Joins a room; resolves when synced, rejects with the text of the reason. */
    join(
      code: string,
      /** `dropLinks` (Fix Join 1): the first connections close as soon as they open. */
      options?: { name?: string; checksum?: number; build?: string; dropLinks?: number },
    ): Promise<void>;
    /** The room list as the world menu shows it. */
    rooms(): Promise<RoomList>;
    /** Leaves (guest) or closes (host) the room. */
    leave(): void;
    /** Any message to the host, past the encoder. */
    sendRaw(message: unknown): void;
    /** Kills the guest's transport without a goodbye. */
    dropConnection(): void;
    /**
     * Moves the room's step clock on by `steps` simulation steps without simulating (pings,
     * the time of day and pose interpolation advance; nothing else moves). No effect on a
     * wall clock.
     */
    tick(steps: number): void;
    /**
     * Messages this page sent to and handled from each peer of its room, by peer id (test
     * mode counts every room connection; `settleRoom` compares both ends, Test 1c).
     */
    links(): { peer: string; sent: number; received: number; connections: number; open: number }[];
    /** This page's peer id in its room (the `peer` the others count it under), or null. */
    selfId(): string | null;
    /** Milliseconds on the room clock (a step clock: steps × 1000 / 60). */
    roomTime(): number;
    /** How the room clock moves: `step` (test mode's default) or `wall` (`?roomclock=wall`). */
    clock(): 'step' | 'wall';
    /** Runs the room's frame work at the current room time (queued messages go out); no time moves. */
    flush(): void;
  };
  /** The frame loop skips all work while on (a hidden tab). */
  suspendFrames(on: boolean): void;
  /** Shows the sheet of all controller glyphs over the game (reference screenshot). */
  glyphSheet(): void;
  /** Shows every look from the front and the back over the game (reference screenshot). */
  figureSheet(): void;
  /** Shows every species from four sides, standing still (reference `creature-sheet`). */
  creatureSheet(): void;
  /** The active creatures (Phase 9 part A1); empty while there is no sim. */
  creatures(): CreatureInfo[];
  /** Slams that struck this screen's player, oldest first, at most 64 (Phase 9 part D). */
  strikes(): StrikeInfo[];
  /** The camps the sim knows, within `radius` of the player if given. */
  camps(radius?: number): CampInfo[];
  /** A test camp at a position (id ≥ 2³⁰); null without a sim or for an unknown species. */
  /** `tier` (Phase 9 part D): a hostile camp's strength, 1 or 2 (default 1). */
  spawnCamp(species: number, x: number, z: number, count: number, tier?: number): number | null;
  /**
   * A guard test camp (Phase 9 part E1): one Cragkeeper whose chamber is the 7 × 7 × 3 box
   * around column (x, z) from floor y up, its home at (x − 2, z + 2); tier 1 or 2.
   */
  spawnGuardCamp(x: number, y: number, z: number, tier?: number): number | null;
  /** Despawns a creature with its respawn timer; false if it is not active. */
  removeCreature(id: number): boolean;
  creatureChecksum(): number;
  /** Most creatures active in each scenario's window of the current or last run, by id. */
  benchCreatures(): Record<string, number>;
  /** Most hostile creatures active per scenario of the last run (Phase 9D1). */
  benchHostile(): Record<string, number>;
  /** Guards active at most in each scenario's window of the last run (Phase 9E1, ≤ 4). */
  benchGuards(): Record<string, number>;
  /** Most creature draw calls per scenario of the last run (Phase 9D1). */
  benchCreatureDraws(): Record<string, number>;
  /**
   * Turns the view to the centre of a creature as drawn (Phase 9 part C); false if it is
   * not drawn.
   */
  aimAt(id: number): boolean;
  /**
   * Presses the break input once on the current target: a creature gets `hit`, a block
   * what a press does. The answer of a `hit`, else null.
   */
  hit(): ActionResult | null;
  /**
   * The attack's cooldown on the screen (Balance 1): action time left until the next hit
   * may be sent (0 when ready) and whether a press is buffered.
   */
  attackCooldown(): { readyInMs: number; buffered: boolean };
  /** The arena's fight readout (Balance 1a, lab worlds): the last finished fight, or null. */
  lastFight(): FightSummary | null;
  /** Polish 3: the change label above the hearts ("-5" loss, "+6" heal), or null. */
  healthChange(): { text: string; kind: 'loss' | 'heal' } | null;
  /** Guide 1a: shows the guide panel with any content (layout tests). */
  showGuidePanel(content: {
    title: string;
    text: string;
    tasks: { label: string; about?: string }[];
  }): void;
  /** Polish 3: puts a line into the progress notice's queue (layout tests). */
  queueNotice(text: string): void;
  /** Polish 3: what the target frame shows, or null while hidden. */
  targetFrame(): {
    id: number;
    name: string;
    health: number;
    max: number;
    tone: 'green' | 'yellow' | 'red';
    defeated: boolean;
  } | null;
  /** Polish 3: the floating hit numbers showing now, oldest first. */
  floatNumbers(): { text: string; kind: 'hit' | 'kill' }[];
  /** What the crosshair is on: a block (its id) or a creature (its id), or nothing. */
  target(): { kind: 'block' | 'creature' | null; id?: number };
  /**
   * Holds the place input for `EAT_MS` and one step more (in steps), then lets go; the
   * answer of the `eat` it sent, or null.
   */
  eat(): ActionResult | null;
  /**
   * Holds or releases the eat input without stepping (Test 1c2): a room spec holds it while
   * `stepRoom` moves every page through `EAT_MS`, so the room keeps one time.
   */
  holdEat(on: boolean): void;
  /** Advance exactly `n` fixed simulation steps and render once. */
  step(n: number): void;
}

declare global {
  interface Window {
    __mc: TestApi;
  }
}

export function installTestApi(api: TestApi): void {
  window.__mc = api;
}

/** A vein the radar shows (Phase 8 part B1). */
export interface RadarStateEntry {
  kind: string;
  dx: number;
  dy: number;
  dz: number;
  dist: number;
  hint: 'none' | { coarse: 'up' | 'level' | 'down' } | { exact: number };
  screen?: { x: number; y: number } | null;
  /** The circle's drawn symbol radius in CSS pixels (Map 1a). */
  size?: number;
  /** A chest in a guarded chamber (Phase 9 part E1). */
  guarded?: true;
}
