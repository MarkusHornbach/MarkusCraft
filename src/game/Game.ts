// Game: wires world, player, renderer and UI together and runs the fixed-step loop.
import { hasBoundMark, storyMap, taskMarkCell } from '../story/mapItems';
import { emptySockets, siteCount, siteOf } from '../story/buildSites';
import { ghostCells } from '../story/ghosts';
import { directionText, siteCountText, trackerExtras } from '../progress/guideMap';
import { type PlacedStoryCamp, storyCampsHolding } from '../story/camps';
import { type Action, HURT_BLOCKS_MAX } from '../actions/actions';
import { type ActionResult, type BlockChange, heldItem } from '../actions/apply';
import { type GameMode, TRACK_HIDDEN, createPlayerRecord } from '../actions/playerRecord';
import { type PlayerRecord } from '../actions/playerRecord';
import {
  type ChestViewers,
  LOCAL_PLAYER_ID,
  LocalSession,
  type Session,
  type SessionStory,
  type StoryPose,
} from '../actions/Session';
import { type BenchResult, issueText, parseIssueBody } from '../bench/benchReport';
import { type BenchHost, BenchRunner } from '../bench/BenchRunner';
import { SAMPLE_RESULT } from '../bench/sampleResult';
import {
  type BenchCamp,
  type GuestScript,
  type SuiteKind,
  benchGuardSite,
} from '../bench/scenarios';
import { chamberEdits } from '../guards/chamber';
import { GamepadSource, type PadTarget } from '../input/GamepadSource';
import { Input, type PressAction } from '../input/Input';
import { isLetterKey } from '../input/keyLabels';
import { PadButton, type PadFrame } from '../input/padMapping';
import { breakTimeMs, missingTool } from '../items/hardness';
import { addItems } from '../items/inventory';
import { isItem, itemLabel } from '../items/items';
import { RECIPES, type RecipeStatus, getRecipe, listRecipes, stationsNear } from '../items/recipes';
import { TouchControls } from '../input/TouchControls';
import { MovementWorld, type MoveInput, respawnIfFallen, stepPlayer } from '../player/physics';
import { applyLook, createPlayer, eyeY, type PlayerState, viewDirection } from '../player/player';
import { BreathTracker } from '../health/breath';
import { FRESH_VITALS, type Vitals } from '../health/vitals';
import { FallTracker, feetInWater, headInWater } from '../health/fallTracker';
import { type Attacker, type DamageCause, deathText, fallDamage } from '../health/health';
import { maxHealthOf } from '../health/maxHealth';
import { campfireStand } from '../health/respawn';
import { isNight } from '../health/rest';
import { Renderer } from '../render/Renderer';
import {
  type LoadedWorld,
  type WorldEdits,
  type WorldMeta,
  makeWorldId,
  decodeProgress,
  metaGen,
  normalizeName,
  seedFromText,
} from '../save/saveFormat';
import { MemoryStore, type WorldStore } from '../save/WorldStore';
import { type WorldLocation, RoutedStore } from '../save/routedStore';
import { BenchScreen } from '../ui/BenchScreen';
import { DebugOverlay, chestsRow, healthRow } from '../ui/DebugOverlay';
import { HurtEffects } from '../ui/HurtEffects';
import { FocusManager } from '../ui/FocusManager';
import type { PadHint } from '../ui/PadHints';
import { glyphSheet } from '../ui/padGlyphs';
import { figureSheet } from '../ui/figureIcons';
import { type ChestHintInput, Hud, type UseVerb } from '../ui/Hud';
import { ChestScreen } from '../ui/ChestScreen';
import { ROAD_REFUSALS, RoadPanel } from '../ui/RoadPanel';
import { SignPanel } from '../ui/SignPanel';
import { GuidePanel } from '../ui/GuidePanel';
import { SplitPicker } from '../ui/SplitPicker';
import type { SplitChoice } from '../ui/SplitChoice';
import { TrashConfirm } from '../ui/TrashConfirm';
import {
  type GuideTarget,
  guideAfter,
  guideAtStart,
  guideBookView,
  guideCalm,
  guideContent,
  newChapterText,
  trackedNotice,
} from '../progress/guide';
import { type LanguageChoice, chooseHelp, withLanguage } from '../text/choice';
import { InventoryScreen } from '../ui/InventoryScreen';
import { type InputMode, PauseScreen, SAVE_FAILED_TEXT } from '../ui/PauseScreen';
import {
  DEFAULT_SETTINGS,
  type Settings,
  browserStorage,
  hasStoredSettings,
  loadSettings,
  saveSettings,
} from '../ui/settings';
import { TouchHud } from '../ui/TouchHud';
import { WorldMenu } from '../ui/WorldMenu';
import type { NetTestScreen } from '../ui/NetTestScreen';
import type { Network } from '../net/transport';
import type { Welcome } from '../net/protocol';
import { worldHash } from '../net/snapshot';
import { Multiplayer, RoomProblem } from './multiplayer';
import { JoinSection, type RoomListView } from '../ui/JoinSection';
import { RoomPanel } from '../ui/RoomPanel';
import { PlayerSection } from '../ui/PlayerSection';
import { lookById, lookForKey } from '../player/looks';
import { CRACK_STAGES } from '../render/textures/cracks';
import { Block, getBlockDef, isLever, isSign } from '../world/blocks';
import {
  type StateChange,
  type WorldStates,
  emptyChest,
  summarizeStates,
} from '../world/blockState';
import { ChunkManager } from '../world/ChunkManager';
import { PerfStats } from './perfStats';
import { chunkKey, toChunkCoord } from '../world/chunk';
import { advanceTime, wrapTime } from '../world/dayNight';
import { findSpawn, type SpawnPoint } from '../world/generation/spawn';
import { getTerrain, terrainChecksumAt } from '../world/generation/terrain';
import { TerrainV3, caveSites } from '../world/generation/terrainV3';
import { TerrainV4, lootSites } from '../world/generation/terrainV4';
import {
  type WorldGen,
  type WorldOptions,
  debugWorldGen,
  optionsOf,
} from '../world/generation/worldOptions';
import { lightChecksumOf } from '../world/light/lightChunk';
import { blockOf, skyOf } from '../world/light/lightRules';
import { type RayHit, raycast } from '../world/raycast';
import { World } from '../world/World';
import { Autosave, type SaveBatch } from './autosave';
import { BackGuard } from './backGuard';
import { heapMb, readBenchEnv } from './benchEnv';
import { heldLightLevel } from '../items/heldLight';
import type { HeldLight } from '../render/heldLight';
import { NoticeQueue } from './noticeQueue';
import {
  ACTION_REPEAT_MS,
  BENCH_RADAR_MAP_PX,
  BENCH_SEED,
  BENCH_START_DELAY_MS,
  BENCH_STORAGE_KEY,
  ATTACK_BUFFER_MS,
  BENCH_TIME,
  CHUNK_BUDGET_MS,
  CRAFT_HOLD_DELAY_MS,
  CRAFT_REPEAT_MS,
  DEATH_OVERLAY_MS,
  EAT_MS,
  GENERATOR_VERSION,
  HEALTH_CHANGE_MS,
  HEALTH_MAX,
  HELD_LIGHTS_MAX,
  HELD_LIGHT_HAND_HEIGHT,
  TARGET_FRAME_RANGE,
  HURT_FLASH_MS,
  REST_FADE_MS,
  ROAD_CHUNK_BUDGET_MS,
  ROAD_FADE_MS,
  HOTBAR_SLOTS,
  LOOK_RADIANS_PER_PIXEL,
  MAX_STEPS_PER_FRAME,
  NOTICE_MS,
  SLATE_TURN_MS,
  STORY_NOTICE_MS,
  PROGRESS_NOTICE_MS,
  PIXEL_RATIO_MAX,
  PLAYER_EYE_HEIGHT,
  REACH,
  REACH_TOLERANCE,
  ROOM_LIST_REFRESH_MS,
  BOOK_VERSION,
  SAVE_FORMAT_VERSION,
  SIM_DT,
  SIM_HZ,
  SMELT_MS,
  START_TIME_OF_DAY,
  TEST_RENDER_DISTANCE,
  TEST_VIEW_HEIGHT,
  TEST_VIEW_WIDTH,
  TOUCH_LOOK_RADIANS_PER_PIXEL,
  TOUCH_PIXEL_RATIO_MAX,
  TOUCH_RENDER_DISTANCE_DEFAULT,
  VOID_Y,
  WATER_SURFACE_DROP,
  CIRCLE_ZOOM_RADII,
  MAP_ZOOM_RADII,
  GUIDE_LINE_STEPS,
  PI_LOCK_HEARTBEAT_MS,
  PI_STORAGE_PATH,
} from './config';
import {
  EMPTY_PROGRESS,
  type ProgressOutcome,
  type WorldProgress,
  completeProgress,
  countOf,
  levelOf,
  maxLevelXp,
  nextLevelXp,
  featureUnlocked,
  openChapter,
  recipeUnlocked,
  tasksOf,
  unlockText,
} from '../progress/progress';
import { layerByKey } from '../radar/layers/catalogue';
import {
  flagsMapLine,
  focusOf,
  NO_DEV,
  progressMapLine,
  type MapDev,
} from '../radar/layers/states';
import type { MapContext } from '../radar/layers/rules';
import { AreaIndex, type CellEdit } from '../story/areas';
import { SIGN_NOTHING, SignIndex, type SignView } from '../story/signs';
import { inBox, outlinedAreas } from '../story/areas';
import { layersOf } from '../story/mapLayers';
import { layoutOf } from '../story/baseLayout';
import { type StoryFeed, feedCells } from '../story/feeds';
import { type LockUse, lockUseAt } from '../story/locks';
import { type RoadList, type RoadReader, roadList } from '../story/fireRoad';
import { NO_AREAS, NO_FLAGS, STORY_GENERATOR, evalCondition } from '../story/conditions';
import { type StoryDevView, storyDevView } from '../story/devView';
import { blockLookup } from '../story/blockLookup';
import { MIDNIGHT_COLD_FLAG, sortedFlags } from '../story/flags';
import { darkAreasOf } from '../story/dark';
import { hostileRulesOf } from '../story/rules';
import type { StoryState } from '../story/triggers';
import { TEXT_STORY_UPDATED, carriedOn, mapLineSince, pageSince } from '../story/goesOn';
import { type Story, storyById, tablesOf } from '../story/story';
import { NOT_HURT, type TellCode, isWakingPlace, tellOf } from '../story/tells';
import { keepsakePlaces } from '../actions/keepsakes';
import { storyStartRecord } from '../actions/storyStart';
import {
  type TargetCell,
  type TargetExtras,
  TargetCache,
  implicitTarget,
} from '../radar/layers/targets';
import { campPlanner } from '../creatures/camps';
import { ringOf, speciesById } from '../creatures/species';
import { MapTab } from '../ui/MapTab';
import { Radar, type RadarPlayer } from './Radar';
import { type CreaturePick, type CreatureRoom, CreatureShell } from './CreatureShell';
import { Journey, type JourneyReport } from './journey';
import { meleeOf } from '../hunting/attack';
import { EatTimer } from '../hunting/eatTimer';
import { creatureAim, pickMarginOf } from '../hunting/pick';
import { healOf, isFood } from '../hunting/food';
import { allowedCount } from '../hunting/foodLimit';
import { type FrameLookup, TargetFrame } from '../combat/targetFrame';
import { FloatNumbers } from '../combat/floatNumbers';
import { TargetFrameUi } from '../ui/TargetFrame';
import { FloatNumbersUi } from '../ui/FloatNumbers';
import { solidDistance } from '../world/raycast';
import { creatureSheet } from '../ui/creatureSheet';
import { PROGRESS_TABLES, type ProgressTables, type Task } from '../progress/tables';
import {
  bookView,
  featureLockText,
  lockedText,
  noticeTexts,
  progressRow,
  trackedTask,
  trackerCount,
} from '../progress/view';
import { ProgressNotice } from '../ui/ProgressNotice';
import { guardTestSite } from '../scenarios/devTools';
import { SCENARIOS, labScenario } from '../scenarios/registry';
import type { Scenario } from '../scenarios/types';
import { LabScreen } from '../ui/LabScreen';
import { IdbStore } from './idbStore';
import { deviceHolder } from './deviceId';
import { LockKeeper } from './piLock';
import { PiStore } from './piStore';
import { saveProblem } from './saveProblem';
import { type PiStorageConfig, readPiStorage } from './storageConfig';
import { type NetConfig, readNetConfig } from './netConfig';
import {
  type BenchPhase,
  type BenchStop,
  type GameState,
  type PlayerPatch,
  type TestApi,
  installTestApi,
} from './testApi';
import type { GameParams } from './urlParams';
import { type ReleaseLock, acquireWorldLock } from './worldLock';
import { type LabWorld, labSetFlags, labWorld } from './lab';
import { LabTools } from './LabTools';
import { BACK, CLOSE, INVENTORY_FULL, CRAFT, NO_MULTIPLAYER } from '../text/common';
import {
  type HelpLines,
  type HelpText,
  type Shown,
  type UiText,
  enOnly,
  english,
  raw,
  t,
  tHelp,
  tLines,
} from '../text/text';

/** If the browser has not captured the mouse this long after a request, the game pauses. */
const POINTER_LOCK_WAIT_MS = 1000;
/** Time the view may need to settle after entering or leaving fullscreen. */
const FULLSCREEN_SETTLE_MS = 500;
/** The touch layout's gap (`--touch-gap` in `ui.css`): the circle starts this far below the bag. */
const TOUCH_CIRCLE_GAP_PX = 8;

/** While the recipe list is open, the stations around the player are looked for this often. */
const STATION_CHECK_STEPS = 15;
/** Polish 3: an `eat`'s answer and its record's earlier rise belong together within this (ms). */
const EAT_RISE_WINDOW_MS = 1000;

/** What covers the view outside test mode: a menu, or nothing while playing. */
type Screen = 'worlds' | 'settings' | 'pause' | 'play' | 'bench' | 'nettest' | 'lab';

/** Why a performance test run was thrown away, as the "Interrupted" screen says it. */
const BENCH_STOP_TEXT: Record<BenchStop, string> = {
  hidden: 'The page was hidden: the tab was switched, the screen went off or the app left.',
  portrait: 'The device was turned upright.',
  resize: 'The size of the view changed: the window was resized or fullscreen was left.',
  cancel: 'The test was cancelled.',
};

/** A performance test run in progress, with what it has to put back afterwards. */
interface BenchRun {
  runner: BenchRunner;
  /** Nothing is loaded or measured before this time: the view may still settle. */
  startAt: number;
  /** Canvas size the run started with; 0 until its first frame. */
  width: number;
  height: number;
  /** Settings and debug overlay as they were before the run. */
  settings: Settings;
  debug: boolean;
  wake: WakeLockSentinel | null;
  wakeGranted: boolean;
  /** Most figures of other players drawn at once (the scenario `players`). */
  figures: number;
  /** Most creatures active in each scenario's window, by scenario id (Phase 9A1). */
  creatures: Record<string, number>;
  /** Most hostile creatures active, and most creature draw calls, per scenario (9D1). */
  hostile: Record<string, number>;
  /** Guards active in each scenario's window (Phase 9E1). */
  guards: Record<string, number>;
  creatureDraws: Record<string, number>;
}

type SimRoomModule = typeof import('../bench/simGuests');

/** A session as `Game` uses it; the test tools may replace a record where it can. */
type GameSession = Session & {
  replaceRecord?: (record: PlayerRecord) => void;
  /** Single-player only: the task book (Phase 8). */
  replaceProgress?: (progress: WorldProgress) => void;
  notePose?: (y: number) => void;
  /** Story worlds alone and as a room's host (Kit 1a): the story step of a simulation step. */
  noteStory?: (pose: StoryPose) => void;
  /** Story worlds alone and as a room's host (Story 3 A5): the first step of a world saved by an older version is over. */
  noteUpdated?: () => void;
  /** Story worlds alone (Story 3 H3): the test tool set blocks past the session. */
  noteEdits?: (cells: readonly { x: number; y: number; z: number }[]) => void;
  /** Story worlds (Kit 1b; rooms: for the screen only): whether a cell is protected now. */
  protectedAt?: (x: number, y: number, z: number, edit?: CellEdit) => boolean;
  /** Single-player only: regeneration on the simulation clock (Phase 9 part B). */
  noteTime?: (nowMs: number) => void;
  /** Single-player only: the lab's "Invulnerable" (Lab 1b). */
  readonly invulnerable?: boolean;
  setInvulnerable?: (on: boolean) => void;
  /** Single-player story worlds: the lab's flag door (Kit 1a; Story 1a scenario flags). */
  changeFlags?: (set: readonly string[], clear: readonly string[]) => void;
  /** Single-player story worlds: the whole story state, which a room takes over (decision 12). */
  readonly storyState?: StoryState | null;
};

const ZOOM: UiText = { en: 'Zoom', de: 'Zoom' };

/** A problem the world menu tells the player about. */
class MenuProblem extends Error {
  constructor(readonly text: UiText) {
    super(text.en);
  }
}

const TEXT_OTHER_TAB: UiText = {
  en: 'This world is open in another tab.',
  de: 'Diese Welt ist schon in einem anderen Tab offen.',
};
const TEXT_NOT_OPENED: UiText = {
  en: 'This world could not be opened.',
  de: 'Diese Welt ließ sich nicht öffnen.',
};
/** Storage 1b: texts of the Pi worlds. */
const TEXT_PI_LIST_FAILED: UiText = {
  en: 'Worlds on the Pi cannot be shown right now.',
  de: 'Die Welten auf dem Pi können gerade nicht gezeigt werden.',
};
const TEXT_OPEN_ELSEWHERE: UiText = {
  en: 'This world is open on another device. Try again in a minute or two if it was closed there.',
  de: 'Diese Welt ist auf einem anderen Gerät offen. Wurde sie dort geschlossen, versuche es in ein bis zwei Minuten noch einmal.',
};
const TEXT_PI_UNREACHABLE: UiText = {
  en: 'The Pi cannot be reached.',
  de: 'Der Pi ist nicht erreichbar.',
};
/** Guide 1a: the creature states that count as a fight (names of `STATE_NAMES`). */
const GUIDE_FIGHT_STATES: ReadonlySet<string> = new Set([
  'chase',
  'windup',
  'recover',
  'telegraph',
  'lunge',
  'dazed',
]);
const TEXT_NOT_CREATED: UiText = {
  en: 'The world could not be created. Free up storage space.',
  de: 'Die Welt ließ sich nicht erstellen. Bitte Speicherplatz frei machen.',
};
const TEXT_NO_STORAGE: UiText = {
  en: 'Worlds cannot be saved in this browser window.',
  de: 'In diesem Browserfenster können keine Welten gespeichert werden.',
};
const TEXT_CHEST_FULL: HelpText = {
  en: "No room for the chest's items",
  de: 'Kein Platz für den Inhalt der Truhe',
};
const TEXT_CHEST_NOT_EMPTY: HelpText = {
  en: 'Empty the chest first',
  de: 'Leere zuerst die Truhe',
};
/** The campfire's messages (Camp 1b). */
const TEXT_RESPAWN_SET: HelpText = { en: 'Respawn point set', de: 'Aufwachpunkt gesetzt' };
const TEXT_RESPAWN_GONE: HelpText = {
  en: 'Your respawn point is gone',
  de: 'Dein Aufwachpunkt ist weg',
};
const TEXT_REST_DANGER: HelpText = { en: "You can't rest now", de: 'Du kannst jetzt nicht ruhen' };
const TEXT_RESTED: HelpText = {
  en: 'You rested until morning',
  de: 'Du hast bis zum Morgen geruht',
};
const TEXT_REST_LOCKED: HelpText = { en: 'Not in this story', de: 'Nicht in dieser Geschichte' };
/** The hint bar of the chest screen (Phase 8 part B3a2). */
function chestHints(): PadHint[] {
  return [
    { glyphs: ['A'], text: t({ en: 'Move', de: 'Bewegen' }) },
    { glyphs: ['X'], text: t({ en: 'Quick move', de: 'Schnell bewegen' }) },
    { glyphs: ['Y'], text: t(CLOSE) },
  ];
}
const TEXT_NEEDS_PICKAXE: HelpText = { en: 'Needs a pickaxe', de: 'Braucht eine Spitzhacke' };
const TEXT_NEEDS_SUPPORT: HelpText = {
  en: 'Needs a block underneath',
  de: 'Braucht einen Block darunter',
};
/** Kit 1b: a refused edit in a protected area, and the notice on entering one. */
const TEXT_PROTECTED: HelpText = { en: 'This place is protected', de: 'Dieser Ort ist geschützt' };
/** Story 3 H13: the bowl's own hint says "Put in a log", but the hand holds something else. */
const TEXT_HOLD_LOG: HelpText = {
  en: 'Hold a log in your hand',
  de: 'Nimm einen Stamm in die Hand',
};
const TEXT_PROTECTED_AREA: HelpText = { en: 'Protected area', de: 'Geschütztes Gebiet' };
/** Story 3 H5: a story's keepsake on the bin. */
const TEXT_KEEPSAKE: HelpText = {
  en: 'You keep this: the story needs it',
  de: 'Das behältst du: Die Geschichte braucht es',
};
const TEXT_NEEDS_STONE_PICKAXE: HelpText = {
  en: 'Needs a stone pickaxe',
  de: 'Braucht eine Steinspitzhacke',
};
const TEXT_PAD_CONNECTED: UiText = { en: 'Controller connected', de: 'Controller verbunden' };
const TEXT_PAD_DISCONNECTED: UiText = { en: 'Controller disconnected', de: 'Controller getrennt' };
const TEXT_PAD_UNSUPPORTED: UiText = {
  en: 'This controller is not supported',
  de: 'Dieser Controller geht hier nicht',
};

/** A timed break as the screen shows it: the cell and how far it has come (0..1). */
interface BreakView {
  x: number;
  y: number;
  z: number;
  progress: number;
}

/** Input types whose browser menu offers paste; buttons, sliders and switches have none. */
const TEXT_INPUT_TYPES = new Set(['text', 'search', 'url', 'email', 'tel', 'password', 'number']);

/** A field the player types into: it keeps the browser's menu. */
function isTextField(target: EventTarget | null): boolean {
  if (target instanceof HTMLTextAreaElement) return true;
  return target instanceof HTMLInputElement && TEXT_INPUT_TYPES.has(target.type);
}

/** True on devices whose main pointer is a finger (phones and tablets). */
function prefersTouch(): boolean {
  return window.matchMedia('(pointer: coarse)').matches;
}

/** The bench scenario `radarWide` reveals every layer (Map 1a). */
const BENCH_MAP_DEV: MapDev = Object.freeze({ ...NO_DEV, revealAll: true });

export class Game {
  readonly params: GameParams;
  // World, chunk manager, player and session belong to the open world; `loadWorld`
  // replaces them. Until a world is open they are empty placeholders.
  private world: World;
  /** The world as movement sees it (leaves passable unless "Collide with leaves"). */
  private movement: MovementWorld;
  private readonly renderer: Renderer;
  private chunkManager: ChunkManager;
  private player: PlayerState;
  private spawn: SpawnPoint;
  /** Where worlds are kept: IndexedDB, or memory in test mode. */
  private store: WorldStore = new MemoryStore();
  /** Storage 1b: `store` as a RoutedStore (device and Pi), once the menu opened it. */
  private routed: RoutedStore | null = null;
  private piStore: PiStore | null = null;
  /** Null: this build or page does not offer worlds on the Pi. */
  private readonly piConfig: PiStorageConfig | null;
  /** The heartbeat of the open Pi world's lock, and its timer. */
  private keeper: LockKeeper | null = null;
  private keeperTimer: number | undefined;
  private openPiId: string | null = null;
  /** The open world as it was loaded or last saved; null while no world is open. */
  private meta: WorldMeta | null = null;
  private autosave: Autosave;
  /** Milliseconds the last load and the last save of a world took (for tests). */
  private lastLoadMs = 0;
  private lastSaveMs = 0;
  private readonly input: Input;
  private readonly hud: Hud;
  /** The hurt flash and the death overlay (Phase 9 part B1). */
  private readonly hurtEffects: HurtEffects;
  /** The screen's fall and breath measurements (Phase 9 part B1). */
  private readonly fallTracker = new FallTracker();
  private readonly breath = new BreathTracker();
  /** The eye was in water in the last step: the breath bar shows. */
  private headUnder = false;
  /** The death overlay: the cause and the simulation time of the respawn. */
  private death: { cause: DamageCause; untilMs: number; tells: readonly TellCode[] } | null = null;
  /** Balance 1a: hits that landed in this lab world (the fight readout). */
  private labHits = 0;
  /** A `hurt` for the void waits for its answer; the player is held where it is. */
  private voidPending = false;
  /** The health of the record last reported: a guest's screen flashes when it falls (9B2). */
  private lastHealth = HEALTH_MAX;
  /**
   * Polish 3: the health the hearts showed last (null: hidden), when the change label
   * hides, and the last rise (an `eat`'s answer may come after its record, in a room).
   */
  private hudHealth: number | null = null;
  private healthChangeUntilMs = -Infinity;
  private lastRise: { from: number; atMs: number } | null = null;
  /** The radar circle and the scans behind it and the Map tab (Phase 8 part B1). */
  private readonly radar: Radar;
  /** The creatures of the open world (Phase 9 part A1). */
  private readonly creatures: CreatureShell;
  /** The circle's task focus (a layer key), set with the tracker. */
  private radarFocusKey: string | null = null;
  /** The dev tools' map section (Map 1a): in memory, never saved. */
  private mapDev: MapDev = NO_DEV;
  /** The bench scenario `radarWide`'s off-screen Map tab (Map 1a). */
  private benchMap: MapTab | null = null;
  /** The book and XP the map's layers were last worked out for ("New on the map"). */
  private mapSeen: { progress: WorldProgress; record: PlayerRecord } | null = null;
  /** The radar was unlocked and on at the last step (a change makes the scan stale). */
  private radarActive = false;
  /** The Map tab while the radar draws on it (open and unlocked). */
  private mapSurface: MapTab | null = null;
  private readonly debug: DebugOverlay;
  private readonly pauseScreen: PauseScreen | null = null;
  /** The start screen with the list of worlds; like the pause screen not in test mode. */
  private readonly worldMenu: WorldMenu | null = null;
  /** The test lab's screen (Lab 1a), next to the world menu. */
  private readonly labScreen: LabScreen | null = null;
  /** The open world is a lab world (Lab 1a): never stored, its own pause menu. */
  private lab: LabWorld | null = null;
  /** The open world's story (Kit 1a): null outside story worlds. */
  private story: Story | null = null;
  private storyAreas: AreaIndex | null = null;
  /** Kit 1b: the dev tools' "Zone outlines" (lab worlds of a story; off after each load). */
  private zoneOutlinesOn = false;
  /** The world's flags as the session last reported them (Kit 1a). */
  private flags: ReadonlySet<string> = NO_FLAGS;
  /** The simulation step each trigger last fired at (Kit 1a, dev tools; in memory only). */
  private storyFired = new Map<string, number>();
  /** Story 3 A5: the older version that saved the open world, until its first step told the news. */
  private updatedFrom: number | null = null;
  /** Story 3 A5: the version the world is saved as until its player has seen what is new. */
  private untoldFrom: number | null = null;
  /** The open world's progress tables: its story's book, else the adventure's. */
  private tables: ProgressTables = PROGRESS_TABLES;
  /** The dev tools panel of lab worlds (Lab 1b); lies over the running game. */
  private readonly labTools: LabTools;
  private screen: Screen = 'play';
  /** Screens of the performance test; like the menus not in test mode. */
  private readonly benchScreen: BenchScreen | null = null;
  /** Where the performance test is: on one of its screens, running, or not open (null). */
  private benchPhase: BenchPhase | null = null;
  private benchSuite: SuiteKind = 'full';
  private bench: BenchRun | null = null;
  /** The simulated guests of the scenario `players`, their chunk, and what was asked for. */
  private simRoom: import('../bench/simGuests').SimRoom | null = null;
  private simModule: Promise<SimRoomModule | null> | null = null;
  private simWanted: { script: GuestScript } | null = null;
  private lastBenchFigures = 0;
  private lastBenchCreatures: Record<string, number> = {};
  private lastBenchHostile: Record<string, number> = {};
  private lastBenchGuards: Record<string, number> = {};
  private lastBenchDraws: Record<string, number> = {};
  /** The result on the result screen. */
  private benchResult: BenchResult | null = null;
  private benchStop: BenchStop | null = null;
  private readonly inventoryScreen: InventoryScreen;
  /** Where multiplayer finds its servers (build variables, URL parameters). */
  private readonly netConfig: NetConfig;
  /** The network test, opened from the settings page; like the menus not in test mode. */
  private netTestScreen: NetTestScreen | null = null;
  /** The network test's screen is being loaded (its own chunk). */
  private netTestLoading = false;
  /** The inventory covers the view. Unlike the menus it does not pause the world. */
  private inventoryOpen = false;
  /** The chest screen (Phase 8 part B3a2), and the chest it shows while it is open. */
  private readonly chestScreen: ChestScreen;
  private chestOpen: { x: number; y: number; z: number } | null = null;
  /** An `openChest` was submitted for this cell; the screen opens on its answer. */
  private chestPending: { x: number; y: number; z: number } | null = null;
  /** The room's last `viewers` news: it reaches a guest before the answer to its `openChest`. */
  private chestViewers: ChestViewers | null = null;
  /** The sign panel (Kit 1c), and the sign it shows while it is open. */
  private readonly signPanel: SignPanel;
  private signOpen: { x: number; y: number; z: number } | null = null;
  /** Trial 1f: the place text of the open slate, and the slate closed last with its page. */
  private slateRead: HelpLines | null = null;
  private slateClosed: {
    x: number;
    y: number;
    z: number;
    lines: HelpLines;
    page: 1 | 2;
    atMs: number;
  } | null = null;
  /** Trial 1f: the last notice of the story while a sign covered the notice line. */
  private signSay: Shown | null = null;
  /** Story 3 A4: the fire road's list, and the bowl it was opened at. */
  private readonly roadPanel: RoadPanel;
  private roadOpen: { x: number; y: number; z: number; list: RoadList; night: boolean } | null =
    null;
  /** The dark of a journey: no input and no harm until the picture returns. */
  private journey: Journey | null = null;
  private lastJourney: JourneyReport | null = null;
  private readonly guidePanel: GuidePanel;
  private readonly trashConfirm: TrashConfirm;
  /** Guide 1a: the slot the bin's question is about, as the screen showed it. */
  private trashOpen: {
    slot: number;
    item: number;
    count: number;
    /** Language 1a: the chosen part of the stack; null: all of it. */
    amount: number | null;
  } | null = null;
  /** Language 1a: the amount picker, and the screen's choice it asks for. */
  private readonly splitPicker: SplitPicker;
  private splitOpen: SplitChoice | null = null;
  /** Guide 1a: the page the guide panel shows, or null. */
  private guideOpen: GuideTarget | null = null;
  /** Opened from the quest book (over the open inventory), not by a chapter opening. */
  private guideFromBook = false;
  /** A page that waits for calm (a fight) or for the game to run. */
  private guideQueued: GuideTarget | null = null;
  /** Simulation time of the last damage the player took, or null. */
  private lastHurtMs: number | null = null;
  /** The count part of the tracker's line as shown now (the test API reads it). */
  private trackerCountShown: Shown = '';
  /** Guide 1b: the story camps that hold now (any role), for the hunt target. */
  private storyCampsHeld: readonly PlacedStoryCamp[] = [];
  /** Guide 1b: the empty sockets of a task's site, worked out once per simulation step. */
  private socketCache: { key: string; cells: readonly TargetCell[] } | null = null;
  /** Guide 1b: the quest book's build counts last shown (a change refreshes the tab). */
  private bookCountsKey = '';
  /** The task the tracker showed last (`undefined`: nothing yet, as right after a load). */
  private shownTaskId: number | null | undefined = undefined;
  /** The world a menu just created: its opening shows the first page and the first task. */
  private freshWorldId: string | null = null;
  /** The settle of a world that opens must not open a page. */
  private guideSuppressed = false;
  /** True while a world is being opened, created or deleted from the menu. */
  private menuBusy = false;
  /** A world or room failed to open: a mouse capture the click asked for comes too late. */
  private lockUnwanted = false;
  /** Releases the tab lock of the open world. */
  private releaseWorldLock: ReleaseLock | null = null;
  private persistRequested = false;
  /** The player chose "Exit fullscreen" during this visit: do not enter it again unasked. */
  private fullscreenDeclined = false;
  /** Until this time (performance clock) a portrait view does not pause the game. */
  private orientationQuietUntil = 0;
  private settings: Settings;
  private mode: InputMode = 'mouse';
  /** Touch source and its on-screen controls; they exist only in touch mode. */
  private touch: TouchControls | null = null;
  private touchHud: TouchHud | null = null;
  /** The controller: a source on top of mouse or touch mode, not a mode of its own. */
  private readonly gamepad: GamepadSource;
  /**
   * The controller is the active source: the touch controls are covered, mouse mode
   * plays without pointer lock, menus show the focus frame.
   */
  private padActive = false;
  /** A controller was used during this visit (its settings rows are shown from then on). */
  private padSeen = false;
  /** The controller's focus on the menus. */
  private readonly focus: FocusManager;
  /** Keeps the browser's Back inside the game while a menu or a world is shown. */
  private readonly backGuard: BackGuard | null = null;
  /** A controller notice in play ("Controller connected") and the action time it stays until. */
  private readonly padNotice = new NoticeQueue();
  /**
   * The hint that one stands in a protected area: a state, not news, so it takes the line
   * only while no notice does and nothing waits behind it (Story 3 H6).
   */
  private readonly areaHint = new NoticeQueue();
  /** The hint of an entry that found the line taken: said once it is free, while one is inside. */
  private areaHintDue = false;
  /** Progress notices waiting their turn, and the one shown until its time (Phase 8). */
  private progressQueue: Shown[] = [];
  private progressShown: { text: Shown; untilMs: number } | null = null;
  private readonly progressNotice: ProgressNotice;
  /** The HUD's "Locked: Level 3" after a refused craft, until this action time. */
  private lockedUntilMs = -1;
  private lockedText: Shown = '';
  /** The controller notice last shown, which a menu clears once the controller is used. */
  private menuPadNotice: Shown | null = null;
  /** The last notice about the controller on the notice line: the next one takes it back. */
  private padStateNotice: Shown | null = null;
  /** Smoothed frames per second for the debug overlay. */
  private fps = 0;
  private readonly perf = new PerfStats();
  /** Time spent on chunk jobs since the last frame was recorded. */
  private chunkWorkMs = 0;
  private fpsFrames = 0;
  private fpsTime = 0;
  private readonly root: HTMLElement;
  /**
   * Every change to blocks and to the player's items goes through the session: a local
   * one in single-player, the host's own door into its room, or a guest's session.
   */
  private session: GameSession;
  /** Multiplayer (Phase 6): the room this page hosts or has joined. */
  private readonly mp: Multiplayer;
  /** Test tool: the frame loop does nothing (a hidden tab). */
  private framesSuspended = false;
  /** Frames drawn since the page loaded, also by `step` (the test API's `frames`). */
  private framesDrawn = 0;
  /** "Join a world" on the world menu and "Playing together" in the pause menu. */
  private joinSection: JoinSection | null = null;
  private playerSection: PlayerSection | null = null;
  private roomPanel: RoomPanel | null = null;
  /** The line of the room panel ("Opening…", an error, "Link copied"). */
  private roomMessage: Shown = '';
  /** When the room list was last asked for, and whether an answer is pending. */
  private roomListAt = -Infinity;
  private roomListPending = false;
  private gameMode: GameMode = 'creative';
  /** The open world's task book (Adventure); empty in Creative. */
  private progress: WorldProgress = EMPTY_PROGRESS;
  /** Simulation steps since the world was opened: the clock of the action layer. */
  private simSteps = 0;
  /** Answer to the action submitted last (the test API returns it). */
  private lastResult: ActionResult | null = null;
  private target: RayHit | null = null;
  /** The creature under the crosshair (Phase 9 part C); while set, `target` is null. */
  private creatureTarget: CreaturePick | null = null;
  /** Polish 3: the target frame and the floating hit numbers (choice and pool, screen). */
  private readonly targetFrame = new TargetFrame();
  private readonly floatNumbers = new FloatNumbers();
  private targetFrameUi!: TargetFrameUi; // made with the HUD in the constructor
  private floatNumbersUi!: FloatNumbersUi; // made with the HUD in the constructor
  private readonly projectedAt = { x: 0, y: 0 };
  private readonly readoutEye = { x: 0, y: 0, z: 0 };
  /** The look's direction, reused each step (the readout allocates nothing per step). */
  private readonly readoutDir: [number, number, number] = [0, 0, 0];
  private readonly frameLookup: FrameLookup = (id, out) => this.creatures.frameSource(id, out);
  private readonly getBlockAt = (x: number, y: number, z: number): number =>
    this.world.getBlock(x, y, z);
  private readonly endFloatNumber = (slot: number): void => this.floatNumbersUi.end(slot);
  /**
   * Balance 1: the screen's own ready time of the next hit (the action time of the last
   * `hit` sent plus the held item's cooldown) and that cooldown, for the arc.
   */
  private hitReadyMs = -Infinity;
  private hitCooldownMs = 0;
  /** A press during the cooldown (its action time), sent when the cooldown ends; or null. */
  private bufferedPressMs: number | null = null;
  /** Holding the place input with food selected (Phase 9 part C). */
  private readonly eatTimer = new EatTimer();
  /** The test tool `eat` holds the place input. */
  private testEatHeld = false;
  /** Until when "You are not hurt" shows. */
  private notHurtUntilMs = -1;
  /** The respawn point of the last record shown (Camp 1b). */
  private lastRespawn: PlayerRecord['respawn'] = null;
  /** The campfire's message (Camp 1b) and until when it shows. */
  private campText: Shown = '';
  private campUntilMs = -1;
  /** Gathering: the session confirmed the break that the held button is working on. */
  private breakActive = false;
  /**
   * Gathering: a `startBreak` or `break` was submitted and the session has not answered
   * yet. A room's host answers a moment later; until then nothing is sent again.
   */
  private breakInFlight = false;
  /** The pickup notice on screen ("+2 Dirt") and the action time until it stays. */
  private pickup: { item: number; count: number; untilMs: number } | null = null;
  /** "Inventory full" shows until this action time. */
  private fullUntilMs = -1;
  /** What the "full" message says: the inventory, or a chest's items (Phase 8 part B3a). */
  private fullText = tHelp(INVENTORY_FULL);
  /** Until when "Empty the chest first" shows, after a refused Creative break. */
  private notEmptyUntilMs = -1;
  /** Until when "Needs a block underneath" shows, after a refused torch. */
  private supportUntilMs = -1;
  /** Kit 1b: "This place is protected" until then. */
  private protectedUntilMs = -1;
  private protectedText = TEXT_PROTECTED;
  /** Kit 1b: whether the feet stood in a protected area at the last step (notice per entry). */
  private inProtected = false;
  /** The item in the furnace: its recipe and the action time the progress bar started. */
  private smelt: { recipe: number; startMs: number } | null = null;
  /** A "Craft" button that is held down: its recipe, and how often it has repeated. */
  private craftHold: { recipe: number; timer: number; repeats: number } | null = null;
  /** The click that ends a hold which already crafted must not craft once more. */
  private suppressCraftClick = false;
  /** Seconds a mouse button has been held since the last break/place action. */
  private repeatTimer = 0;
  /**
   * Story 3 H4: the held place input rested at a fire or fed a bowl: it does nothing more until
   * the next press, else one long press sleeps, feeds and sleeps again.
   */
  private fireUsed = false;
  /** Player position before the latest simulation step, for render interpolation. */
  private readonly previous = { x: 0, y: 0, z: 0 };
  private time: number;
  private paused = false;
  private lastFrameMs = 0;
  private accumulator = 0;
  private framesSinceIdle = 0;
  private idleWaiters: (() => void)[] = [];

  constructor(container: HTMLElement, params: GameParams) {
    this.params = params;
    this.netConfig = readNetConfig(window.location.search);
    // Test mode never uses the Pi (Storage 1 decision 9).
    this.piConfig = params.test ? null : readPiStorage(window.location.search);
    this.mp = this.createMultiplayer();
    if (params.name) this.mp.setName(params.name);
    if (params.look !== null) this.mp.setLook(params.look);
    this.time = params.time;
    this.world = new World(0);
    this.movement = new MovementWorld(this.world);

    this.root = document.createElement('div');
    this.root.className = 'game-root';
    container.appendChild(this.root);
    const canvas = document.createElement('canvas');
    canvas.className = 'game-canvas';
    this.root.appendChild(canvas);
    this.renderer = new Renderer(canvas, {
      preserveDrawingBuffer: params.test,
      pixelRatio: 1,
    });
    // Test mode ignores stored settings so results do not depend on the browser profile.
    this.settings = params.test
      ? { ...DEFAULT_SETTINGS, renderDistance: params.view ?? TEST_RENDER_DISTANCE }
      : loadSettings(browserStorage());
    this.renderer.setFov(this.settings.fov);
    this.renderer.setBrightness(this.settings.brightness);
    const radius = this.settings.renderDistance;
    this.renderer.setRenderDistance(radius);

    this.chunkManager = this.createChunkManager(radius);
    this.spawn = { x: 0, y: 0, z: 0 };
    this.player = createPlayer(0, 0, 0);
    this.autosave = this.createAutosave();

    this.input = new Input({
      element: canvas,
      isActive: () => !this.paused && !this.overlayOpen,
      onPress: (action) => this.handlePress(action),
    });

    this.gamepad = new GamepadSource({
      input: this.input,
      target: () => this.padTarget(),
      onFrame: (frame, target, elapsedMs) => this.onPadFrame(frame, target, elapsedMs),
      onUse: () => this.setPadActive(true),
      onConnect: () => {
        this.showPadNotice(t(TEXT_PAD_CONNECTED));
        this.pauseScreen?.setPadWaiting(!this.padSeen);
      },
      onDisconnect: () => this.onPadDisconnect(),
      onUnsupported: () => this.showPadNotice(t(TEXT_PAD_UNSUPPORTED)),
    });
    this.gamepad.setLook(this.settings.padSensitivity, this.settings.padInvertY);
    this.focus = new FocusManager({
      host: this.root,
      screen: () => this.focusScreen(),
      onStart: () => this.onPadStart(),
      hintsFor: (root, element) =>
        root === this.inventoryScreen.element
          ? this.inventoryHints(element)
          : root === this.chestScreen.element
            ? [...chestHints()]
            : null,
    });

    this.session = this.createSession(createPlayerRecord(this.gameMode));
    this.hud = new Hud(this.root, this.renderer.atlas.tiles, params.test);
    this.hurtEffects = new HurtEffects(this.root);
    this.hud.setSelected(this.selectedSlot, false);
    this.radar = new Radar(this.hud.element);
    this.targetFrameUi = new TargetFrameUi(this.hud.element);
    this.floatNumbersUi = new FloatNumbersUi(this.hud.element);
    this.radar.onTiming = (kind, ms) => this.bench?.runner.noteRadar(kind, ms);
    this.creatures = new CreatureShell(this.renderer, params.animals);
    this.radar.circle.setSize(this.settings.radarSize);
    this.radar.circle.setRoomMeasure(() => this.touchCircleRoom());
    this.radar.circle.onTap = () => {
      if (this.isPlaying()) this.openMap();
    };
    this.debug = new DebugOverlay(this.root);
    this.inventoryScreen = new InventoryScreen(this.root, {
      tiles: this.renderer.atlas.tiles,
      onMove: (from, to) => this.session.submit({ kind: 'moveStack', from, to }),
      onMoveSome: (from, to, item, count) =>
        this.session.submit({ kind: 'moveSome', from, to, item, count }),
      onSplit: (choice) => this.openSplit(choice),
      onSplitDrop: () => this.hideSplit(),
      nowMs: () => this.nowMs(),
      onDiscard: (slot, amount) => this.askTrash(slot, amount),
      onPalette: (item, barSlot) =>
        this.session.submit({
          kind: 'setBarSlot',
          slot: barSlot ?? this.session.record.selectedSlot,
          item,
        }),
      onClose: () => this.closeInventory(),
      onCraftDown: (recipe) => {
        this.suppressCraftClick = false;
        this.craftHold = { recipe, timer: 0, repeats: 0 };
      },
      onCraftUp: () => {
        // A hold that ended by itself (nothing left to craft) has set this already.
        if (this.craftHold) this.suppressCraftClick = this.craftHold.repeats > 0;
        this.craftHold = null;
      },
      onCraftClick: (recipe) => {
        const suppressed = this.suppressCraftClick;
        this.suppressCraftClick = false;
        if (!suppressed) this.craft(recipe);
      },
      onTab: () => {
        this.refreshRecipes();
        this.refreshBook();
        this.syncMapTab();
      },
      onTrack: (task) => {
        // Choosing the row the tracker shows hides it; any other row (or any row while
        // hidden) is chosen. The action itself is a plain "set".
        const shown = this.trackedNow();
        this.session.submit({ kind: 'track', task: shown?.id === task ? TRACK_HIDDEN : task });
      },
      // Guide 1a: the quest book's hint button and its chapter pages.
      onHint: (task) => this.session.submit({ kind: 'hint', task }),
      onPage: (target) => this.openGuide(target, true),
    });
    // Map 1a: the Map tab's zoom buttons, wheel and legend toggles change the settings.
    this.inventoryScreen.map.onZoom = (delta) => this.zoomMap(delta);
    this.inventoryScreen.map.onToggle = (key) => this.toggleMapLayer(key);
    this.chestScreen = new ChestScreen(this.root, {
      tiles: this.renderer.atlas.tiles,
      onMove: (from, to, item) => {
        const c = this.chestOpen;
        if (!c) return;
        this.session.submit({
          kind: 'chestMove',
          ...c,
          from: from.slot,
          fromChest: from.chest,
          to: to.slot,
          toChest: to.chest,
          item,
        });
      },
      onMoveSome: (from, to, item, count) => {
        const c = this.chestOpen;
        if (!c) return;
        this.session.submit({
          kind: 'chestMoveSome',
          ...c,
          from: from.slot,
          fromChest: from.chest,
          to: to.slot,
          toChest: to.chest,
          item,
          count,
        });
      },
      onSplit: (choice) => this.openSplit(choice),
      onSplitDrop: () => this.hideSplit(),
      onQuickMove: (from, item) => {
        const c = this.chestOpen;
        if (c) {
          this.session.submit({
            kind: 'quickMove',
            ...c,
            slot: from.slot,
            fromChest: from.chest,
            item,
          });
        }
      },
      onTakeAll: () => {
        const c = this.chestOpen;
        if (c) this.session.submit({ kind: 'takeAll', ...c });
      },
      onClose: () => this.closeChest(),
      nowMs: () => this.nowMs(),
    });
    this.signPanel = new SignPanel(this.root, { onClose: () => this.closeSign() });
    this.roadPanel = new RoadPanel(this.root, {
      onTravel: (to) => this.chooseStop(to),
      onSleep: () => this.sleepAtBowl(),
      onClose: () => this.closeRoad(),
    });
    this.guidePanel = new GuidePanel(this.root, { onClose: () => this.closeGuide() });
    this.trashConfirm = new TrashConfirm(this.root, {
      onConfirm: () => this.confirmTrash(),
      onKeep: () => this.closeTrash(),
    });
    this.splitPicker = new SplitPicker(this.root, {
      onChoose: (amount) => this.chooseSplit(amount),
      onBack: () => this.hideSplit(),
    });
    // Above the inventory and chest screens (it comes later in the document), below the menus.
    this.progressNotice = new ProgressNotice(this.root);
    this.labTools = new LabTools(
      this.root,
      this.progressNotice.element,
      this.renderer.atlas.tiles,
      {
        lab: () => this.lab,
        session: () => this.session as GameSession,
        world: () => this.world,
        player: () => this.player,
        teleport: (pose) => this.setPlayer(pose),
        setTime: (time) => {
          this.time = wrapTime(time);
        },
        spawnCamp: (species, x, z, count, tier) =>
          void this.creatures.spawnCamp(species, x, z, count, tier),
        spawnGuardCamp: (site, tier) => void this.creatures.spawnGuardCamp(site, tier),
        camps: (radius) => this.creatures.camps(this.player, radius),
        clearCreatures: () => this.creatures.clearTestCamps(),
        healthChanged: () => this.updateHealthHud(),
        mapDev: () => this.mapDev,
        setMapDev: (dev) => {
          this.mapDev = dev;
        },
        story: () => this.storyDevState(),
        rules: () => this.story?.rules,
        zoneOutlines: () => this.zoneOutlinesOn,
        setZoneOutlines: (on) => {
          this.zoneOutlinesOn = on;
          this.refreshZoneOutlines();
        },
        close: () => this.closeDevTools(),
      },
    );
    // E opens and closes the inventory, Esc closes it. Not while a text field is typed in.
    window.addEventListener('keydown', (e) => {
      if (e.repeat || e.target instanceof HTMLInputElement) return;
      // The dark of a journey takes no key but the pause of a controller without pointer lock.
      if (this.journey && e.code !== 'Escape') return;
      if (this.bench) {
        // A run takes no keys but the one that cancels it.
        if (e.code === 'Escape') this.interruptBench('cancel');
        return;
      }
      if (e.code === 'F4') {
        // The dev tools panel of a lab world (Lab 1b); elsewhere F4 does nothing.
        if (this.labTools.open) this.closeDevTools();
        else this.openDevTools();
      } else if (this.splitOpen) {
        // Language 1a: Esc goes back; Enter acts on the focused button by itself.
        if (e.code === 'Escape') this.hideSplit();
      } else if (this.trashOpen) {
        // Guide 1a: Esc keeps the items; Enter acts on the focused button by itself.
        if (e.code === 'Escape') this.closeTrash();
      } else if (this.labTools.open) {
        if (e.code === 'Escape') this.closeDevTools();
      } else if (this.guideOpen) {
        // Guide 1a: Esc and E close the guide panel, as they do the sign panel.
        if (e.code === 'Escape' || e.code === 'KeyE') this.closeGuide();
      } else if (this.signOpen) {
        // Kit 1c: Esc (and E, as on the chest screen) closes the sign panel.
        if (e.code === 'Escape' || e.code === 'KeyE') this.closeSign();
      } else if (this.roadOpen) {
        if (e.code === 'Escape' || e.code === 'KeyE') this.closeRoad();
      } else if (e.code === 'KeyE') {
        if (this.chestOpen) this.closeChest();
        else if (this.inventoryOpen) this.closeInventory();
        else this.openInventory();
      } else if (e.code === 'KeyM' && !this.chestOpen) {
        // Map 1a: M opens the inventory on the Map tab and closes it there.
        if (this.inventoryOpen && this.inventoryScreen.currentTab === 'map') this.closeInventory();
        else this.openMap();
      } else if (isLetterKey(e.code, e.key, 'z') && this.isPlaying()) {
        // By the label: the Z of a German keyboard is at `KeyY` (`src/input/keyLabels.ts`).
        this.cycleCircleZoom();
      } else if (e.code === 'Escape' && this.chestOpen) {
        this.closeChest();
      } else if (e.code === 'Escape' && this.inventoryOpen) {
        this.closeInventory();
      } else if (e.code === 'Escape' && this.screen === 'lab' && !this.meta) {
        this.showScreen('worlds');
      } else if (e.code === 'Escape' && this.padActive && this.isPlaying()) {
        // Without pointer lock there is no lock for Esc to release: it pauses directly.
        this.setPaused(true);
      }
    });
    this.watchOtherSources(canvas);

    if (!params.test) {
      // Normal play starts in the world menu; no world is open until one is chosen.
      this.pauseScreen = new PauseScreen(this.root, {
        settings: this.settings,
        mode: this.mode,
        onPlay: (via) => this.requestPlay(via),
        onBack: () => void this.backToWorlds(),
        onSettingsChange: (settings) => this.applySettings(settings),
        onDebugChange: (visible) => this.setDebugVisible(visible),
        onFullscreenExit: () => {
          this.fullscreenDeclined = true;
        },
        onNetTest: () => void this.openNetTest(),
        onRestart: (via) => this.restartScenario(via),
        onDevTools: (via) => this.openDevToolsFromPause(via),
        helpLanguage: chooseHelp(window.location.search, this.settings.helpLanguage),
        onLanguage: (choice) => this.changeLanguage(choice),
      });
      document.addEventListener('fullscreenchange', () => {
        this.orientationQuietUntil = performance.now() + FULLSCREEN_SETTLE_MS;
        window.setTimeout(() => this.resize(), FULLSCREEN_SETTLE_MS + 20);
      });
      this.worldMenu = new WorldMenu(this.root, {
        mode: this.mode,
        piOffered: this.piConfig !== null,
        onPlay: (id, via) => void this.startWorld(() => this.loadStoredWorld(id), via),
        onCreate: (name, seedText, mode, options, via, location) =>
          void this.startWorld(
            () => this.createStoredWorld(name, seedText, mode, options, location),
            via,
          ),
        onDelete: (id) => void this.deleteWorld(id),
        onSettings: () => this.showScreen('settings'),
        onBench: () => this.openBench(),
        onLab: () => this.openLab(),
        onCreateStory: (storyId, via, location) =>
          void this.startWorld(() => this.createStoryWorld(storyId, location), via),
        onRestart: (id, via) => void this.startWorld(() => this.restartStoryWorld(id), via),
      });
      this.worldMenu.setDevTools(this.settings.devTools);
      this.labScreen = new LabScreen(this.root, SCENARIOS, {
        onOpen: (scenario, via) => this.startScenario(scenario, via),
        onBack: () => this.showScreen('worlds'),
      });
      // Menu 1b: no join section in a build without multiplayer.
      if (this.netConfig.signal !== null) {
        this.joinSection = new JoinSection({
          name: this.mp.identity.name,
          available: this.netConfig.signal !== null,
          onName: (name) => {
            this.mp.setName(name);
            this.playerSection?.setName(name);
          },
          onJoin: (code, via) => void this.joinFromMenu(code, via),
        });
        this.joinSection.setLink(params.join);
        this.worldMenu.addSection(this.joinSection.element);
      }
      this.roomPanel = new RoomPanel({
        onOpen: () => void this.openRoomFromMenu(),
        onClose: () => {
          this.roomMessage = '';
          this.mp.leave();
        },
        onCopyLink: () => void this.copyJoinLink(),
      });
      this.pauseScreen.setRoomPanel(this.roomPanel.element);
      this.playerSection = new PlayerSection({
        name: this.mp.identity.name,
        choice: this.mp.identity.look,
        automatic: lookForKey(this.mp.identity.key),
        previewGl: params.previewGl,
        onName: (name) => {
          this.mp.setName(name);
          this.joinSection?.setName(name);
        },
        onNameCommit: () => {
          this.mp.commitName();
          this.updateRoomPanel();
        },
        onLook: (choice) => {
          this.mp.setLook(choice);
          this.updateRoomPanel();
        },
      });
      this.pauseScreen.setPlayerSection(this.playerSection.element);
      this.benchScreen = new BenchScreen(this.root, {
        onStart: (via) => this.startBench(via),
        onBack: () => this.closeBench(),
        onCancel: () => this.interruptBench('cancel'),
        onShowLast: () => this.showBenchResult(this.storedBenchResult()),
      });
      if (params.bench === 'quick') this.benchSuite = 'quick';
      this.paused = true;
      this.showScreen('worlds');
      if (params.bench === 'sample') this.showBenchResult(SAMPLE_RESULT);
      else if (params.bench !== 'off') this.openBench();
      else if (params.lab !== null) this.openLabFromUrl(params.lab);
      this.backGuard = new BackGuard(
        () => this.onBrowserBack(),
        () => this.wantsBackGuard(),
      );
      document.addEventListener('pointerlockchange', () => this.onPointerLockChange());
      document.addEventListener('pointerlockerror', () => this.onPointerLockError());
      void this.openStore();
    } else if (params.lab !== null) {
      // `test=1&lab=`: the scenario replaces the automatic test world, step-driven like it.
      const scenario = labScenario(params.lab);
      if (!scenario) throw new Error(`No test scenario named '${params.lab}'`);
      this.loadScenario(scenario);
    } else if (params.save) {
      // The stored world arrives asynchronously; until then no world is open.
      void this.openStoredTestWorld();
    } else {
      // A new world in memory. It is never stored. `story=` makes it a story world (Kit 1a).
      const story = this.testStory();
      this.loadWorld(
        story
          ? this.newStoryMeta(params.world, story)
          : this.withTestProgress(
              this.newWorldMeta(
                params.world,
                params.seed,
                params.time,
                params.mode,
                this.testWorldGen(),
              ),
              params.progress,
            ),
        new Map(),
      );
    }

    // Phones and tablets start in touch mode; the play button can still switch the mode.
    this.setMode(params.touch || (!params.test && prefersTouch()) ? 'touch' : 'mouse');
    window.addEventListener('resize', () => this.resize());
    // Neither a right click nor a long press opens the browser's menu anywhere in the game:
    // a right click on a chest opens the chest screen over the canvas, and on Windows the
    // menu's event comes with the button's release, aimed at that screen. Text fields keep
    // it (paste).
    this.root.addEventListener('contextmenu', (e) => {
      if (!isTextField(e.target)) e.preventDefault();
    });
    // Leaving or hiding the page may be the last chance to save.
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'hidden') return;
      this.interruptBench('hidden');
      void this.saveNow();
    });
    window.addEventListener('pagehide', (event) => {
      // The others learn at once that this player or this room is gone.
      this.mp.leave();
      void this.saveNow();
      // Best effort: a page that may come back from the cache keeps its lock.
      if (!event.persisted) this.endPiWorld(true);
    });
    window.addEventListener('beforeunload', (event) => {
      // A Pi world whose last write failed would lose what is not written yet (decision 8).
      if (this.openPiId === null || !this.autosave.dirty || this.currentSaveProblem() === null) {
        return;
      }
      event.preventDefault();
      event.returnValue = '';
    });
    installTestApi(this.createTestApi());
    // `join=CODE` in test mode joins at once (the world menu offers it otherwise).
    if (params.test && params.join) void this.joinRoom(params.join).catch(() => {});
  }

  private createChunkManager(radius: number): ChunkManager {
    return new ChunkManager(
      this.world,
      {
        onMesh: (cx, cz, data) => this.renderer.setChunkMesh(cx, cz, data),
        onUnload: (cx, cz) => this.renderer.removeChunkMesh(cx, cz),
      },
      radius,
    );
  }

  /**
   * The generator of the automatic test world: version 1, as the specs before Phase 7 part A
   * expect, unless the URL names `terrain` or `trees`.
   */
  private testWorldGen(): WorldGen {
    return this.params.testGen;
  }

  /**
   * Test tool: the automatic test world of an Adventure world starts with the book complete
   * and the player at the maximum level (`progress=all`, the default), so specs that craft
   * keep working; `fresh` starts the book. Worlds of the form are always fresh.
   */
  private withTestProgress(meta: WorldMeta, choice: 'all' | 'fresh'): WorldMeta {
    if (meta.mode !== 'gathering' || choice === 'fresh') return meta;
    return { ...meta, progress: completeProgress(), player: { ...meta.player, xp: maxLevelXp() } };
  }

  /** The record of a world that does not exist yet: at its start point, in the morning. */
  private newWorldMeta(
    name: string,
    seed: number,
    time: number,
    mode: GameMode,
    gen: WorldGen,
  ): WorldMeta {
    const spawn = findSpawn(getTerrain(seed, gen));
    const now = Date.now();
    const random = (): number => Math.floor(Math.random() * 0x100000000);
    return {
      id: makeWorldId(now, random(), random()),
      name: normalizeName(name),
      seed: seed >>> 0,
      mode,
      generatorVersion: gen.version,
      options: optionsOf(gen),
      formatVersion: SAVE_FORMAT_VERSION,
      createdMs: now,
      playedMs: now,
      time,
      pose: { x: spawn.x + 0.5, y: spawn.y, z: spawn.z + 0.5, yaw: 0, pitch: 0 },
      moveMode: 'walk',
      player: createPlayerRecord(mode),
      guests: [],
      progress: EMPTY_PROGRESS,
      book: BOOK_VERSION,
      story: null,
      flags: [],
    };
  }

  /**
   * The record of a new world of a story (Kit 1a): an Adventure world of generator 5 with
   * the story's seed, base and start time, at its start cell, no flags, its own book.
   */
  private newStoryMeta(name: string, story: Story): WorldMeta {
    const base = story.base;
    const meta = this.newWorldMeta(name, story.seed, story.time, 'gathering', {
      version: 5,
      story: story.id,
      base,
    });
    this.freshWorldId = meta.id;
    return {
      ...meta,
      // A story world keeps its base in its story record, not in `options`.
      options: null,
      story: { id: story.id, version: story.version, base },
      flags: [],
      book: 1,
      pose: { ...meta.pose, yaw: story.start.yaw },
      player: storyStartRecord(story),
    };
  }

  /** `story=<id>` with `test=1` (Kit 1a): the story of the test worlds, or null. */
  private testStory(): Story | null {
    const id = this.params.story;
    if (id === null) return null;
    const story = storyById(id);
    if (!story) throw new Error(`No story named '${id}'`);
    return story;
  }

  /**
   * Opens a world in place: replaces world, chunk manager, chunk meshes, player and
   * session without reloading the page, and frees the GPU buffers of the old world.
   * `edits` and `states` are taken over by the new world.
   */
  loadWorld(
    meta: WorldMeta,
    edits: WorldEdits,
    states: WorldStates = new Map(),
    lab: LabWorld | null = null,
  ): void {
    // A room belongs to its world: another world closes it.
    if (this.mp.role === 'host') this.mp.leave();
    this.lab = lab;
    this.labTools.resetFights();
    this.labHits = 0;
    this.renderer.clearChunkMeshes();
    const gen = metaGen(meta);
    // Kit 1a: a story world runs its story; a world of an older story version is told so.
    this.story = meta.story ? (storyById(meta.story.id) ?? null) : null;
    this.storyAreas = this.story ? new AreaIndex(layoutOf(this.story).areas) : null;
    this.zoneOutlinesOn = false;
    this.renderer.zoneOutlines.set([]);
    this.renderer.ghosts.set([]);
    this.flags = new Set(meta.flags ?? []);
    this.storyFired = new Map();
    this.tables = tablesOf(meta);
    const savedBy = meta.story?.version;
    const updated = this.story !== null && savedBy !== undefined && savedBy < this.story.version;
    const world = new World(meta.seed, gen, edits, states);
    this.world = world;
    // Story 3 A5: a world of another version goes on as one of this build's.
    if (this.story) {
      const cache = new Map<string, Uint8Array>();
      const getBlock = (x: number, y: number, z: number) => world.peekBlock(x, y, z, cache);
      meta = carriedOn(meta, this.story, { getBlock });
    }
    this.updatedFrom = updated ? savedBy : null;
    this.untoldFrom = this.updatedFrom;
    this.movement = this.movementOf(this.world);
    this.chunkManager = this.createChunkManager(this.settings.renderDistance);
    this.spawn = findSpawn(getTerrain(meta.seed, gen));
    this.player = createPlayer(meta.pose.x, meta.pose.y, meta.pose.z);
    applyLook(this.player, meta.pose.yaw, meta.pose.pitch);
    // Nobody flies in a Gathering world, whatever the record says.
    this.player.mode = meta.mode === 'gathering' ? 'walk' : meta.moveMode;
    this.rememberPosition();
    this.time = meta.time;
    this.gameMode = meta.mode;
    this.simSteps = 0;
    // Every notice is stamped with this clock, which just restarted (Polish 4a).
    this.padNotice.reset();
    this.areaHint.reset();
    this.areaHintDue = false;
    this.resetHealthState();
    this.radar.reset();
    this.repeatTimer = 0;
    this.breakActive = false;
    this.breakInFlight = false;
    this.pickup = null;
    this.fullUntilMs = -1;
    this.notEmptyUntilMs = -1;
    this.supportUntilMs = -1;
    this.protectedUntilMs = -1;
    this.inProtected = false;
    this.lockedUntilMs = -1;
    this.notHurtUntilMs = -1;
    this.campUntilMs = -1;
    this.hitReadyMs = -Infinity;
    this.hitCooldownMs = 0;
    this.bufferedPressMs = null;
    this.eatTimer.cancel();
    this.progressQueue = [];
    this.progressShown = null;
    const fresh = meta.id === this.freshWorldId;
    this.freshWorldId = null;
    this.guideQueued = null;
    this.lastHurtMs = null;
    this.target = null;
    this.creatureTarget = null;
    this.stopCrafting();
    this.meta = meta;
    this.progress = meta.mode === 'gathering' ? meta.progress : EMPTY_PROGRESS;
    // A load never notifies "New on the map"; the dev tools' map section starts empty.
    this.mapSeen = null;
    this.mapDev = NO_DEV;
    const session = this.createSession(meta.player);
    this.session = session;
    this.lastHealth = meta.player.health;
    if (updated) this.progressQueue.push(tHelp(TEXT_STORY_UPDATED));
    this.autosave = this.createAutosave();
    // Story 3 H1: a page closed with its room open saved the guests with what they carried.
    const guests = session.sweepGuests(meta.guests);
    if (guests !== meta.guests) {
      this.meta = meta = { ...meta, guests, player: session.record };
      this.markMetaDirty();
    }
    this.hud.setSlots(meta.player.slots);
    this.hud.setSelected(this.selectedSlot, false);
    this.hideInventory();
    this.hideDevTools();
    this.hideChest();
    this.signSay = null;
    this.hideSign();
    this.hideRoad();
    this.endJourney();
    this.slateClosed = null;
    this.hideGuide();
    this.hideTrash();
    this.chestScreen.setGameMode(meta.mode);
    this.inventoryScreen.setGameMode(meta.mode);
    this.inventoryScreen.setSlots(meta.player.slots, meta.player.selectedSlot);
    this.pauseScreen?.setWorld(meta.seed);
    this.pauseScreen?.setGameMode(meta.mode);
    this.pauseScreen?.setLab(lab ? meta.name : null);
    this.pauseScreen?.setStory(
      meta.story !== null && meta.story !== undefined,
      this.story?.rooms !== false,
    );
    this.touchHud?.setFlyAvailable(meta.mode === 'creative');
    // Guide 1a: a new world says its first task and shows its first page; a load says nothing.
    // (Only a task with a description speaks at the start: the title shows on the tracker.)
    this.shownTaskId = fresh && this.trackedNow()?.about !== undefined ? null : undefined;
    this.refreshTracker();
    if (fresh && meta.mode === 'gathering') {
      const first = guideAtStart(this.progress, this.tables);
      if (first) this.requestGuide(first);
    }
    this.syncCreatures();
    this.updateChunkCenter();
    this.framesSinceIdle = 0;
  }

  /**
   * Creatures exist while a world is open and the page wants them; while hosting the room
   * ticks them, a guest draws the host's (Phase 9 part A2).
   */
  private syncCreatures(): void {
    // The room's clock (outside test mode `performance.now()`): on a step clock the host's
    // ticks and the guest's 2 s timeout run on the one room time (Test 1c2).
    const clock = (): number => this.mp.now();
    const client = this.mp.client;
    const room: CreatureRoom =
      this.mp.role === 'host'
        ? { role: 'host', host: this.mp.host?.creatures ?? null, clock }
        : this.mp.role === 'guest' && client
          ? { role: 'guest', buffer: client.creatures, clock }
          : { role: 'off' };
    this.creatures.sync(this.meta ? this.world : null, room);
    this.syncStoryCamps();
  }

  /** Kit 1b: the story's camps follow their conditions (on load and when flags change). */
  private syncStoryCamps(): void {
    const story = this.story;
    this.creatures.setHostileRules(hostileRulesOf(story?.rules));
    this.creatures.setDarkAreas(darkAreasOf(story, story?.dark ? this.mapContext() : null));
    if (!story?.camps || !this.meta) {
      this.storyCampsHeld = [];
      return;
    }
    this.storyCampsHeld = storyCampsHolding(story.camps, layoutOf(story), this.mapContext());
    // Story rooms b: while a room is open its host holds the camps (decision 10).
    if (this.mp.role !== 'off') return;
    this.creatures.setStoryCamps(this.storyCampsHeld);
  }

  /** The open world's record with the current pose, time and player record. */
  private currentMeta(meta: WorldMeta): WorldMeta {
    const p = this.player;
    return {
      ...meta,
      playedMs: Date.now(),
      time: this.time,
      pose: { x: p.x, y: p.y, z: p.z, yaw: p.yaw, pitch: p.pitch },
      moveMode: p.mode,
      // A break in progress is measured on a clock that restarts with the world.
      player: { ...this.session.record, breaking: null },
      // While the world is open to others, its guests as they are now.
      guests: this.mp.host?.guestEntries() ?? meta.guests,
      progress: this.progress,
      flags: sortedFlags(this.flags),
    };
  }

  /**
   * Story 3 A5: a world left before its first step, or before the new chapter's page opened, stays
   * one of the older version in the store, so that the next load tells the news.
   */
  private asStored(meta: WorldMeta): WorldMeta {
    if (this.untoldFrom === null || !meta.story) return meta;
    return { ...meta, story: { ...meta.story, version: this.untoldFrom } };
  }

  private noteTold(): void {
    if (this.untoldFrom === null) return;
    this.untoldFrom = null;
    this.markMetaDirty();
  }

  /** A fresh autosave for the world that is open right now. */
  private createAutosave(): Autosave {
    const world = this.world;
    const store = this.store;
    return new Autosave(async (batch: SaveBatch) => {
      const meta = this.meta;
      // The world of the performance test is never stored, nor a guest's copy of a room,
      // nor a lab world (Lab 1a).
      if (!meta || this.world !== world || this.bench || this.lab || this.mp.role === 'guest') {
        return;
      }
      const start = performance.now();
      // Both calls take their snapshot at once, before anything is awaited.
      const chunks = store.saveChunks(meta.id, world.edits, batch.chunks, world.states);
      const saved = this.currentMeta(meta);
      const record = batch.meta ? store.saveMeta(this.asStored(saved)) : Promise.resolve();
      await Promise.all([chunks, record]);
      this.keeper?.confirmHeld();
      if (batch.meta && this.meta === meta) this.meta = saved;
      this.lastSaveMs = performance.now() - start;
    });
  }

  /** Writes everything unsaved now. Never rejects; a failure shows in the save state. */
  private saveNow(): Promise<void> {
    return this.autosave.flush(performance.now());
  }

  private markMetaDirty(): void {
    if (this.meta) this.autosave.markMeta(performance.now());
  }

  private markChunkDirty(x: number, z: number): void {
    this.autosave.markChunk(chunkKey(toChunkCoord(x), toChunkCoord(z)), performance.now());
  }

  /**
   * Opens the world with this name from the store, creating it from the seed if there
   * is none. Saves the world that is open first.
   */
  private async openNamedWorld(
    name: string,
    seed: number,
    mode: GameMode,
    progress: 'all' | 'fresh' = this.params.progress,
  ): Promise<void> {
    await this.saveNow();
    const start = performance.now();
    const wanted = normalizeName(name);
    const entries = await this.store.list();
    const entry = entries.find((e) => e.status === 'ok' && e.meta.name === wanted);
    if (!entry) {
      const story = this.testStory();
      const meta = story
        ? this.newStoryMeta(wanted, story)
        : this.withTestProgress(
            this.newWorldMeta(wanted, seed, this.params.time, mode, this.testWorldGen()),
            progress,
          );
      await this.store.create(meta);
      this.loadWorld(meta, new Map());
    } else {
      const loaded = await this.store.load(entry.id);
      if (!loaded || !loaded.ok) throw new Error(`World "${wanted}" cannot be opened`);
      this.loadWorld(loaded.value.meta, loaded.value.edits, loaded.value.states);
    }
    this.lastLoadMs = performance.now() - start;
  }

  // --- world menu (not in test mode) --------------------------------------------------

  /** Opens IndexedDB and fills the world list. Without it worlds live in memory only. */
  private async openStore(): Promise<void> {
    let device: WorldStore = this.store;
    try {
      device = await IdbStore.open();
    } catch {
      // Private windows of some browsers have no IndexedDB: play without saving.
      this.worldMenu?.setMessage(t(TEXT_NO_STORAGE));
    }
    this.piStore = this.piConfig ? this.createPiStore(this.piConfig) : null;
    this.routed = new RoutedStore(device, this.piStore);
    this.store = this.routed;
    // The autosave of the placeholder world was bound to the first store.
    this.autosave = this.createAutosave();
    await this.refreshWorldList();
    // A link with a seed opens the form for a new world with that seed.
    if (this.params.seedFromUrl) this.worldMenu?.showForm(String(this.params.seed));
  }

  private createPiStore(config: PiStorageConfig): PiStore {
    return new PiStore({
      baseUrl: new URL(PI_STORAGE_PATH, document.baseURI).href,
      site: config.site,
      holder: () =>
        deviceHolder(window.localStorage, (n) => crypto.getRandomValues(new Uint8Array(n))),
      fetch: (input, init) => fetch(input, init),
    });
  }

  private async refreshWorldList(): Promise<void> {
    try {
      if (this.routed) {
        const { entries, piFailed } = await this.routed.listLocated();
        this.worldMenu?.setWorlds(entries);
        if (piFailed) this.worldMenu?.setMessage(t(TEXT_PI_LIST_FAILED));
      } else {
        this.worldMenu?.setWorlds(await this.store.list());
      }
    } catch {
      this.worldMenu?.setWorlds([]);
      this.worldMenu?.setMessage(t(TEXT_NO_STORAGE));
    }
  }

  /** Shows one of the menus, or the game. Only outside test mode. */
  private showScreen(screen: Screen): void {
    // The room list registers with the signaling server only while it is shown.
    if (screen !== 'worlds' && this.screen === 'worlds') this.mp.closeRoomList();
    if (screen === 'worlds') this.roomListAt = -Infinity;
    this.screen = screen;
    this.worldMenu?.setVisible(screen === 'worlds');
    this.labScreen?.setVisible(screen === 'lab');
    this.pauseScreen?.setKind(screen === 'settings' ? 'settings' : 'pause');
    this.pauseScreen?.setVisible(screen === 'settings' || screen === 'pause');
    this.playerSection?.setShown(screen === 'settings' || screen === 'pause');
    if (screen === 'nettest') {
      if (!this.netTestScreen?.isOpen) this.netTestScreen?.open();
    } else if (this.netTestScreen?.isOpen) {
      this.netTestScreen.close();
    }
    this.hud.setVisible(screen === 'play');
    this.touchHud?.setVisible(screen === 'play');
    this.syncFocus();
  }

  /**
   * The focus follows a screen change at once rather than with the next frame: a screen
   * often changes outside a frame (a world finished loading), and until the frame the
   * focus would still name an element of the screen that went away.
   */
  private syncFocus(): void {
    this.focus.update();
  }

  /** Reads a stored world for playing; takes its tab lock. */
  private async loadStoredWorld(id: string): Promise<LoadedWorld> {
    const release = await this.lockWorld(id);
    const loaded = await this.store.load(id).catch(() => null);
    if (!loaded || !loaded.ok) {
      release();
      void this.piStore?.unlock(id);
      throw new MenuProblem(TEXT_NOT_OPENED);
    }
    this.releaseWorldLock = release;
    this.holdPiWorld(id);
    return loaded.value;
  }

  /**
   * Takes the tab lock of a world and, for a world on the Pi, its lock there (Storage 1b).
   * Throws a MenuProblem that names the reason; nothing stays locked then.
   */
  private async lockWorld(id: string): Promise<ReleaseLock> {
    const release = await acquireWorldLock(id);
    if (!release) throw new MenuProblem(TEXT_OTHER_TAB);
    if (this.routed?.locationOf(id) !== 'pi') return release;
    const pi = this.piStore;
    if (!pi) {
      release();
      throw new MenuProblem(TEXT_NOT_OPENED);
    }
    let outcome: 'held' | 'elsewhere';
    try {
      outcome = await pi.lock(id);
    } catch {
      release();
      throw new MenuProblem(TEXT_PI_UNREACHABLE);
    }
    if (outcome === 'elsewhere') {
      release();
      throw new MenuProblem(TEXT_OPEN_ELSEWHERE);
    }
    return release;
  }

  /** The world with this id is open now: for a Pi world, keep its lock alive. */
  private holdPiWorld(id: string): void {
    this.endPiWorld();
    const pi = this.piStore;
    if (!pi || this.routed?.locationOf(id) !== 'pi') return;
    this.openPiId = id;
    this.keeper = new LockKeeper(() => pi.heartbeat(id), PI_LOCK_HEARTBEAT_MS, performance.now());
    // A timer, not the frame loop: a hidden tab and a room host still keep the lock.
    this.keeperTimer = window.setInterval(
      () => this.keeper?.tick(performance.now()),
      PI_LOCK_HEARTBEAT_MS / 4,
    );
  }

  /** Stops the heartbeat and frees the Pi lock of the open world (best effort). */
  private endPiWorld(keepalive = false): void {
    window.clearInterval(this.keeperTimer);
    this.keeperTimer = undefined;
    this.keeper = null;
    const id = this.openPiId;
    this.openPiId = null;
    if (id !== null) void this.piStore?.unlock(id, keepalive);
  }

  /** What is wrong with saving the open world, as one text; null when nothing is. */
  private currentSaveProblem(): Shown | null {
    const problem = saveProblem(
      this.autosave.lastFailure,
      this.keeper?.state ?? null,
      SAVE_FAILED_TEXT,
    );
    return problem === null ? null : t(problem);
  }

  private async newWorldAt(location: WorldLocation, meta: WorldMeta): Promise<void> {
    if (this.routed) await this.routed.createAt(location, meta);
    else await this.store.create(meta);
  }

  /** Creates and stores the world of the "New world" form. */
  private async createStoredWorld(
    name: string,
    seedText: string,
    mode: GameMode,
    options: WorldOptions,
    location: WorldLocation,
  ): Promise<LoadedWorld> {
    const seed = seedFromText(seedText) ?? Math.floor(Math.random() * 0x100000000);
    const time = this.params.timeFromUrl ? this.params.time : START_TIME_OF_DAY;
    const meta = this.newWorldMeta(name, seed, time, mode, {
      version: GENERATOR_VERSION,
      options,
    });
    try {
      await this.newWorldAt(location, meta);
    } catch {
      throw new MenuProblem(TEXT_NOT_CREATED);
    }
    this.requestPersistence();
    this.releaseWorldLock = await this.lockWorld(meta.id);
    this.holdPiWorld(meta.id);
    this.freshWorldId = meta.id;
    return { meta, edits: new Map(), states: new Map() };
  }

  /** Creates and stores a new world of a story (Kit 1a, "New story world"). */
  private async createStoryWorld(storyId: string, location: WorldLocation): Promise<LoadedWorld> {
    const story = storyById(storyId);
    if (!story) throw new MenuProblem(TEXT_NOT_CREATED);
    return this.storeNewWorld(this.newStoryMeta(english(story.name), story), location);
  }

  /**
   * "Restart" of a story world below its story's `resetBelow` (Kit 1a): the stored world
   * is replaced by a fresh world of the same story and name.
   */
  private async restartStoryWorld(id: string): Promise<LoadedWorld> {
    const location = this.routed?.locationOf(id) ?? 'device';
    const release = await this.lockWorld(id);
    let name: string;
    let story: Story | undefined;
    try {
      const loaded = await this.store.load(id).catch(() => null);
      if (!loaded?.ok || !loaded.value.meta.story) throw new MenuProblem(TEXT_NOT_OPENED);
      name = loaded.value.meta.name;
      story = storyById(loaded.value.meta.story.id);
      if (!story) throw new MenuProblem(TEXT_NOT_OPENED);
      await this.store.delete(id);
    } finally {
      release();
      void this.piStore?.unlock(id);
    }
    return this.storeNewWorld(this.newStoryMeta(name, story), location);
  }

  /** Stores a new world and takes its tab lock, ready for playing. */
  private async storeNewWorld(meta: WorldMeta, location: WorldLocation): Promise<LoadedWorld> {
    try {
      await this.newWorldAt(location, meta);
    } catch {
      throw new MenuProblem(TEXT_NOT_CREATED);
    }
    this.requestPersistence();
    this.releaseWorldLock = await this.lockWorld(meta.id);
    this.holdPiWorld(meta.id);
    return { meta, edits: new Map(), states: new Map() };
  }

  /** Asks the browser once not to evict the stored worlds. The answer does not matter. */
  private requestPersistence(): void {
    if (this.persistRequested) return;
    this.persistRequested = true;
    try {
      void navigator.storage?.persist?.().catch(() => {});
    } catch {
      // Not every browser has the API.
    }
  }

  /**
   * A play button of the world menu was activated: opens the world that `load` delivers
   * and starts playing. Mouse capture is requested at once, while the browser still
   * accepts the click as the reason for it; the world arrives a moment later.
   */
  private async startWorld(load: () => Promise<LoadedWorld>, via: InputMode | null): Promise<void> {
    if (this.menuBusy) return;
    this.setMenuBusy(true);
    this.worldMenu?.setMessage('');
    this.pauseScreen?.setHint('');
    // `touch=1` pins touch mode; otherwise the way the button was pressed decides.
    if (via) this.setPadActive(false);
    if (via && via !== this.mode && !this.params.touch) this.setMode(via);
    // With the controller, mouse mode plays without capturing the mouse.
    if (this.mode === 'touch') this.enterFullscreen();
    else if (!this.padActive) this.requestPointerLock();
    try {
      const loaded = await load();
      this.loadWorld(loaded.meta, loaded.edits, loaded.states);
      // Playing a world counts as "last played", also when nothing in it changes.
      this.markMetaDirty();
      if (this.mode === 'touch') {
        if (this.isPortrait()) this.showScreen('pause');
        else this.setPaused(false);
      } else if (this.input.pointerLocked || this.padActive) {
        this.setPaused(false);
      } else {
        // The mouse is not captured (yet): the pause menu offers "Click to play".
        this.showScreen('pause');
      }
    } catch (error) {
      this.dropUnwantedLock();
      this.endPiWorld();
      await this.refreshWorldList();
      this.worldMenu?.setMessage(t(error instanceof MenuProblem ? error.text : TEXT_NOT_OPENED));
    } finally {
      this.setMenuBusy(false);
    }
  }

  private setMenuBusy(busy: boolean): void {
    this.menuBusy = busy;
    this.worldMenu?.setBusy(busy);
  }

  /** "Save and back to worlds" (or "Back to worlds" on the settings page). */
  private async backToWorlds(): Promise<void> {
    if (this.screen === 'settings') {
      this.showScreen('worlds');
      return;
    }
    if (this.menuBusy || !this.meta) return;
    if (this.lab) {
      // "Back to test lab": nothing of a lab world is kept.
      this.closeWorld();
      this.showScreen('lab');
      return;
    }
    if (this.mp.role === 'guest') {
      // "Leave world": nothing of a guest's world is kept.
      this.mp.leave();
      this.leaveGuestWorld('');
      return;
    }
    // The room closes for everyone before the host's world is saved and closed.
    this.mp.leave();
    this.setMenuBusy(true);
    try {
      await this.saveNow();
      // An unsaved world is not closed: the pause menu shows why.
      if (this.autosave.lastError !== null) {
        this.pauseScreen?.setHint(this.currentSaveProblem() ?? t(SAVE_FAILED_TEXT));
        return;
      }
      this.closeWorld();
      this.worldMenu?.setMessage('');
      await this.refreshWorldList();
      this.showScreen('worlds');
    } finally {
      this.setMenuBusy(false);
    }
  }

  /** Leaves the open world: frees its meshes and its tab lock. Nothing is saved here. */
  private closeWorld(): void {
    if (this.mp.role === 'host') this.mp.leave();
    this.meta = null;
    this.lab = null;
    this.renderer.clearChunkMeshes();
    this.world = new World(0);
    this.movement = this.movementOf(this.world);
    this.chunkManager = this.createChunkManager(this.settings.renderDistance);
    this.autosave = this.createAutosave();
    this.target = null;
    this.creatureTarget = null;
    this.syncCreatures();
    this.releaseWorldLock?.();
    this.releaseWorldLock = null;
    this.endPiWorld();
  }

  private async deleteWorld(id: string): Promise<void> {
    if (this.menuBusy) return;
    this.setMenuBusy(true);
    try {
      // A world that is open in another tab stays.
      let release: ReleaseLock;
      try {
        release = await this.lockWorld(id);
      } catch (error) {
        this.worldMenu?.setMessage(t(error instanceof MenuProblem ? error.text : TEXT_NOT_OPENED));
        return;
      }
      try {
        await this.store.delete(id);
        this.worldMenu?.setMessage('');
      } catch {
        this.worldMenu?.setMessage(t(TEXT_NOT_OPENED));
      } finally {
        release();
        void this.piStore?.unlock(id);
      }
      await this.refreshWorldList();
    } finally {
      this.setMenuBusy(false);
    }
  }

  /** `test=1&save=1`: the world named by the URL, kept in IndexedDB. */
  private async openStoredTestWorld(): Promise<void> {
    this.store = await IdbStore.open();
    await this.openNamedWorld(this.params.world, this.params.seed, this.params.mode);
  }

  // --- network (Phase 6) ----------------------------------------------------------------

  /**
   * The PeerJS network for these ICE servers. `peerjs` is loaded here, the first time it is
   * needed: single-player never requests it.
   */
  private async loadNetwork(iceServers: { urls: string }[]): Promise<Network> {
    const signal = this.netConfig.signal;
    if (!signal) throw new Error('Multiplayer is not available in this build.');
    const { createPeerNetwork } = await import('./peerTransport');
    return createPeerNetwork({ signal, iceServers }, signal);
  }

  /**
   * "Network test" on the settings page. The screen lives in a chunk of its own, loaded the
   * first time: single-player never fetches it.
   */
  private async openNetTest(): Promise<void> {
    if (this.netTestLoading || this.screen !== 'settings') return;
    if (!this.netTestScreen) {
      this.netTestLoading = true;
      try {
        const { NetTestScreen } = await import('../ui/NetTestScreen');
        this.netTestScreen ??= new NetTestScreen(this.root, {
          build: __BUILD_COMMIT__,
          config: this.netConfig,
          load: (iceServers) => this.loadNetwork(iceServers),
          randomBytes: (count) => crypto.getRandomValues(new Uint8Array(count)),
          onBack: () => this.showScreen('settings'),
        });
      } catch {
        this.pauseScreen?.setHint(
          t({
            en: 'The network test could not be loaded.',
            de: 'Der Netzwerktest ließ sich nicht laden.',
          }),
        );
        return;
      } finally {
        this.netTestLoading = false;
      }
      // The player may have left the settings page meanwhile.
      if (this.screen !== 'settings') return;
    }
    this.showScreen('nettest');
  }

  private netState(): GameState['net'] {
    const p = this.player;
    const own = { x: p.x, y: p.y, z: p.z, yaw: p.yaw, pitch: p.pitch };
    return {
      role: this.mp.role,
      status: this.mp.status,
      available: this.netConfig.signal !== null,
      build: __BUILD_COMMIT__,
      roomCode: this.mp.roomCode,
      selfId: this.mp.selfId,
      players: this.mp.players(own).map((player) => {
        const drawn = player.self ? null : this.drawnPose(player.id);
        const figure = player.self ? null : this.renderer.remotePlayers.state(player.id);
        return {
          ...player,
          renderX: drawn ? drawn.x : player.x,
          renderY: drawn ? drawn.y : player.y,
          renderZ: drawn ? drawn.z : player.z,
          renderYaw: drawn ? drawn.yaw : player.yaw,
          anim: figure?.anim ?? null,
          tagDraws: figure?.tagDraws ?? 0,
        };
      }),
      rttMs: this.mp.client?.rttMs ?? null,
      lastResult: this.mp.client?.lastResult ?? null,
      worldHash: worldHash(this.world.edits, this.world.states),
      lastError: this.mp.lastError,
      joinRetries: this.mp.joinRetries,
      notices: this.mp.currentNotices(),
      figures: this.renderer.remotePlayers.drawn,
      test: this.netTestScreen?.isOpen ? this.netTestScreen.state : null,
    };
  }

  /** The other players' figures at their interpolated poses (after the light uniforms). */
  private updateFigures(): void {
    const sim = this.simRoom;
    const roster = sim?.roster ?? this.mp.host?.roster ?? this.mp.client?.roster ?? null;
    // The simulated guests live on the simulation's clock.
    const now = sim ? sim.nowMs : this.mp.now();
    this.renderer.remotePlayers.update(
      roster
        ? roster.list().map((p) => ({
            id: p.id,
            name: p.name,
            slot: p.slot,
            look: p.look,
            pose: p.poses.sample(now),
            fly: p.fly,
            busy: p.busy,
            edits: p.edits,
            snaps: p.poses.snapsAt(now),
          }))
        : [],
      (x, y, z) => this.lightAt(x, y, z),
      now,
    );
  }

  /** The level of the light in the selected slot (0 = none). */
  private ownHeldLevel(): number {
    const record = this.session.record;
    return heldLightLevel(record.slots[record.selectedSlot]?.item);
  }

  /** Polish 4a: the held lights drawn this frame (reused; the own light first). */
  private readonly heldLights: HeldLight[] = [];

  /**
   * Held lights (render only): the own at the interpolated eye, the others at their figure's
   * hand height. Never stored and never read by a rule.
   */
  private updateHeldLights(x: number, y: number, z: number): void {
    const lights = this.heldLights;
    lights.length = 0;
    const own = this.ownHeldLevel();
    if (own > 0) lights.push({ x, y, z, level: own });
    const sim = this.simRoom;
    const roster = sim?.roster ?? this.mp.host?.roster ?? this.mp.client?.roster ?? null;
    const now = sim ? sim.nowMs : this.mp.now();
    if (roster) {
      for (const other of roster.list()) {
        if (other.held <= 0) continue;
        const pose = other.poses.sample(now);
        if (pose)
          lights.push({
            x: pose.x,
            y: pose.y + HELD_LIGHT_HAND_HEIGHT,
            z: pose.z,
            level: other.held,
          });
      }
    }
    // The nearest to the eye first when there are more than the shaders take.
    if (lights.length > HELD_LIGHTS_MAX) {
      lights.sort((a, b) => (a.x - x) ** 2 + (a.z - z) ** 2 - ((b.x - x) ** 2 + (b.z - z) ** 2));
    }
    this.renderer.setHeldLights(lights);
  }

  /** The open list of the fire road for the test API: no key while it is closed. */
  private roadState(): Pick<ReturnType<TestApi['getState']>['ui'], 'road'> {
    if (!this.roadOpen) return {};
    const { x, y, z, list, night } = this.roadOpen;
    const stops = list.stops.map((stop) => stop.id);
    return { road: { x, y, z, here: list.here.id, stops, sleep: night } };
  }

  /** The preview of "Your player" for the test API: no key while it does not exist. */
  private previewState(): { preview?: { frames: number } } {
    const preview = this.playerSection?.previewState ?? null;
    return preview ? { preview } : {};
  }

  /**
   * The player holds break on a block it aims at (the others' figure swings its arm): a
   * break in progress in Gathering, the held button in Creative.
   */
  private holdingBreak(): boolean {
    return !this.paused && this.target !== null && this.input.isHeld('break');
  }

  /** Where another player is drawn now, or null if it is not drawn. */
  private drawnPose(id: number): { x: number; y: number; z: number; yaw: number } | null {
    const roster = this.mp.host?.roster ?? this.mp.client?.roster;
    return roster?.get(id)?.poses.sample(this.mp.now()) ?? null;
  }

  /** The multiplayer controller and what it may do with the game. */
  private createMultiplayer(): Multiplayer {
    return new Multiplayer(
      {
        world: () => this.world,
        worldName: () => this.meta?.name ?? null,
        // Story 3 H1: a spec may open the trial to others before its menus offer it.
        roomsAllowed: () => this.params.test || this.story?.rooms !== false,
        mode: () => this.gameMode,
        record: () => this.session.record,
        pose: () => {
          const p = this.player;
          return { x: p.x, y: p.y, z: p.z, yaw: p.yaw, pitch: p.pitch };
        },
        flying: () => this.player.mode === 'fly',
        busy: () => this.holdingBreak(),
        held: () => this.ownHeldLevel(),
        creatureTarget: () => this.healthShown() && !this.death && !this.journey,
        actionClock: () => this.nowMs(),
        guests: () => this.meta?.guests ?? [],
        keepGuests: (guests) => {
          if (!this.meta) return;
          this.meta = { ...this.meta, guests };
          this.markMetaDirty();
        },
        guestsChanged: () => this.markMetaDirty(),
        progress: () => this.progress,
        creatureSim: () => this.creatures.current,
        story: () => {
          const config = this.sessionStory();
          return config
            ? { config, state: (this.session as GameSession).storyState ?? null }
            : null;
        },
        tables: () => this.tables,
        renderDistance: () => this.settings.renderDistance,
        time: () => this.time,
        frozen: () => this.params.freeze,
        listener: {
          onBlocks: (changes) => this.onBlocksChanged(changes),
          onStates: (changes) => this.onStatesChanged(changes),
          onViewers: (viewers) => this.onViewers(viewers),
          onPlayer: (record) => this.onPlayerChanged(record),
          onResult: (action, result) => this.onActionResult(action, result),
          onProgress: (progress, outcomes) => this.onProgressChanged(progress, outcomes),
          onDeath: (cause) => this.startDeath(cause),
          onTell: (codes) => this.onTell(codes),
          onFlags: (flags, _changes, fired, said) => this.onFlagsChanged(flags, fired, said),
          onSign: (cell, view) => this.openSignPanel(cell, view),
        },
        openGuestWorld: (welcome, edits, states, rejoin) =>
          this.openGuestWorld(welcome, edits, states, rejoin),
        useSession: (session, record, vitals, story) =>
          this.useSession(session, record, vitals, story),
        vitals: () => (this.session instanceof LocalSession ? this.session.vitals : FRESH_VITALS),
        guestEnded: (text) => this.leaveGuestWorld(text),
        roleChanged: () => this.onNetRoleChanged(),
        loadNetwork: () => this.loadNetwork(this.netConfig.iceServers),
        build: __BUILD_COMMIT__,
        available: this.netConfig.signal !== null,
      },
      this.params.roomClock,
      this.params.test,
    );
  }

  /** The session `Game` hands its actions to; null: a local one with this record. */
  private useSession(
    session: Session | null,
    record: PlayerRecord,
    vitals?: Vitals,
    story?: StoryState | null,
  ): void {
    // The chest screen belongs to the session before (a room opened, joined or left).
    this.hideChest(false);
    this.hideSign();
    this.hideRoad();
    this.endJourney();
    this.session = session ?? this.createSession(record, vitals, story ?? undefined);
    // Another session is no hit.
    this.lastHealth = this.session.record.health;
    this.breakActive = false;
    // An answer of the session before will not come.
    this.breakInFlight = false;
    this.onPlayerChanged(this.session.record);
    this.hud.setSelected(this.selectedSlot, false);
    this.syncCreatures();
    // Polish 4b: a world that opens finishes the tasks its book and record already cover.
    if (!session && this.session instanceof LocalSession) {
      this.guideSuppressed = true;
      try {
        this.session.settle();
      } finally {
        this.guideSuppressed = false;
      }
    }
  }

  /**
   * A guest's world arrived: it is opened like a stored world but never saved. After a
   * reconnect the player stays where it is.
   */
  private openGuestWorld(
    welcome: Welcome,
    edits: WorldEdits,
    states: WorldStates,
    rejoin: boolean,
  ): World {
    const p = this.player;
    const now = Date.now();
    const pose = rejoin ? { x: p.x, y: p.y, z: p.z, yaw: p.yaw, pitch: p.pitch } : welcome.pose;
    const moveMode = rejoin ? p.mode : welcome.moveMode;
    this.loadWorld(
      {
        id: 'guest',
        name: welcome.worldName,
        seed: welcome.seed,
        mode: welcome.mode,
        generatorVersion: welcome.generatorVersion,
        options: welcome.options,
        formatVersion: SAVE_FORMAT_VERSION,
        createdMs: now,
        playedMs: now,
        time: welcome.time,
        pose,
        moveMode,
        player: welcome.record,
        guests: [],
        // The room's book; a guest's world is never saved.
        progress: welcome.progress,
        book: BOOK_VERSION,
        // Story rooms b: the room's story and flags, so the book, map and signs work as alone.
        story: welcome.story,
        flags: welcome.flags,
      },
      edits,
      states,
    );
    this.mp.noteTeleport();
    return this.world;
  }

  /** A guest's room is over (left, closed by the host, lost): back to the world list. */
  private leaveGuestWorld(text: Shown): void {
    if (!this.pauseScreen) {
      // Test mode has no menus: a fresh world in memory, as at the start.
      this.loadWorld(
        this.withTestProgress(
          this.newWorldMeta(
            this.params.world,
            this.params.seed,
            this.params.time,
            this.params.mode,
            this.testWorldGen(),
          ),
          this.params.progress,
        ),
        new Map(),
      );
      return;
    }
    if (document.pointerLockElement) document.exitPointerLock();
    this.hideInventory();
    this.hideChest();
    this.hideSign();
    this.hideRoad();
    this.hideDevTools();
    this.paused = true;
    this.closeWorld();
    this.showScreen('worlds');
    this.worldMenu?.setMessage(text);
    void this.refreshWorldList();
  }

  /** The room was opened, joined, left or lost. */
  private onNetRoleChanged(): void {
    this.pauseScreen?.setGuest(this.mp.role === 'guest');
    // Hosting hands the sim to the room, closing it takes it back; a guest draws the host's.
    this.syncCreatures();
    this.updateRoomPanel();
  }

  /** "Playing together" in the pause menu, as the room is now. */
  private updateRoomPanel(): void {
    if (!this.roomPanel) return;
    const p = this.player;
    const players = this.mp.players({ x: p.x, y: p.y, z: p.z, yaw: p.yaw, pitch: p.pitch });
    this.roomPanel.set({
      role: this.mp.role,
      code: this.mp.roomCode,
      players: players.map(({ id, name, slot, look, host, self }) => ({
        id,
        name,
        slot,
        look,
        host,
        self,
        resting: this.mp.isResting(id),
      })),
      disabledReason: this.netConfig.signal === null ? t(NO_MULTIPLAYER) : null,
      touch: this.mode === 'touch',
      message: this.roomMessage,
    });
  }

  /** "Open to others" in the pause menu. */
  private async openRoomFromMenu(): Promise<void> {
    if (this.mp.role !== 'off' || !this.meta || this.story?.rooms === false) return;
    this.roomMessage = t({ en: 'Opening…', de: 'Wird geöffnet …' });
    this.updateRoomPanel();
    try {
      await this.mp.openRoom();
      this.roomMessage = '';
    } catch (error) {
      this.roomMessage =
        error instanceof RoomProblem
          ? error.shown
          : t({ en: 'The world could not be opened.', de: 'Die Welt ließ sich nicht öffnen.' });
    }
    this.updateRoomPanel();
  }

  /** The link that joins this room: the page with `join=CODE` (and the server parameters). */
  private joinLink(): string {
    const query = new URLSearchParams();
    query.set('join', this.mp.roomCode ?? '');
    const current = new URLSearchParams(window.location.search);
    for (const key of ['signal', 'stun']) {
      const value = current.get(key);
      if (value !== null) query.set(key, value);
    }
    return `${window.location.origin}${window.location.pathname}?${query.toString()}`;
  }

  private async copyJoinLink(): Promise<void> {
    const link = this.joinLink();
    try {
      await navigator.clipboard.writeText(link);
      this.roomMessage = t({ en: 'Link copied', de: 'Link kopiert' });
    } catch {
      // Clipboard access can be denied: the link is shown to copy by hand.
      this.roomMessage = raw(link);
    }
    this.updateRoomPanel();
  }

  /**
   * "Join" on the world menu (a listed room, the code field, the join link). Like a play
   * button: the way it was pressed decides mouse or touch mode, and the mouse is captured
   * inside the press; the world arrives when the host has sent it.
   */
  private async joinFromMenu(code: string, via: InputMode | null): Promise<void> {
    if (this.menuBusy || this.mp.role !== 'off') return;
    this.setMenuBusy(true);
    this.worldMenu?.setMessage('');
    this.joinSection?.setStatus(t({ en: 'Connecting…', de: 'Verbinde …' }));
    if (via) this.setPadActive(false);
    if (via && via !== this.mode && !this.params.touch) this.setMode(via);
    if (this.mode === 'touch') this.enterFullscreen();
    else if (!this.padActive) this.requestPointerLock();
    try {
      await this.mp.join(code);
      this.joinSection?.setStatus('');
      this.mp.closeRoomList();
      if (this.mode === 'touch') {
        if (this.isPortrait()) this.showScreen('pause');
        else this.setPaused(false);
      } else if (this.input.pointerLocked || this.padActive) {
        this.setPaused(false);
      } else {
        this.showScreen('pause');
      }
    } catch {
      this.dropUnwantedLock();
      this.joinSection?.setStatus(this.mp.lastError ?? '');
    } finally {
      this.setMenuBusy(false);
    }
  }

  /** The world menu asks for the open rooms every few seconds while it is shown. */
  private refreshRoomList(now: number): void {
    if (this.screen !== 'worlds' || !this.joinSection || this.roomListPending) return;
    if (this.netConfig.signal === null || this.mp.role !== 'off') return;
    if (now - this.roomListAt < ROOM_LIST_REFRESH_MS) return;
    this.roomListAt = now;
    this.roomListPending = true;
    void this.mp
      .rooms()
      .then((list) => {
        const view: RoomListView = list.ok
          ? { kind: 'rooms', rooms: list.rooms }
          : { kind: list.reason };
        this.joinSection?.setRooms(view);
      })
      .catch(() => this.joinSection?.setRooms({ kind: 'unreachable' }))
      .finally(() => {
        this.roomListPending = false;
      });
  }

  /**
   * Joins a room as a guest. Like a play button, the way it was pressed decides mouse or
   * touch mode; the world arrives when the host has sent it.
   */
  private async joinRoom(
    code: string,
    options: { name?: string; checksum?: number; build?: string; dropLinks?: number } = {},
  ): Promise<void> {
    try {
      await this.mp.join(code, options);
    } catch (error) {
      this.worldMenu?.setMessage(this.mp.lastError ?? '');
      throw error;
    }
    if (!this.pauseScreen) return;
    this.markMetaDirty();
    if (this.mode === 'touch' || this.input.pointerLocked || this.padActive) this.setPaused(false);
    else this.showScreen('pause');
  }

  // --- performance test (not in test mode) ---------------------------------------------

  /** Shows the start page of the performance test. */
  // --- the test lab (Lab 1a) --------------------------------------------------------------

  /** "Test lab" on the world menu. */
  private openLab(): void {
    if (this.menuBusy || this.bench) return;
    this.worldMenu?.setMessage('');
    this.showScreen('lab');
  }

  /**
   * Opens a scenario's world in memory: resolved anew, so it starts from scratch, with its
   * camps. The open world is closed first, unsaved (a lab world keeps nothing).
   */
  private loadScenario(scenario: Scenario): void {
    if (this.meta) this.closeWorld();
    const { lab, meta, edits, states } = labWorld(scenario);
    // Trial 1f: the story from its start, with its first page, as from the menu.
    if (scenario.asNew) this.freshWorldId = meta.id;
    this.loadWorld(meta, edits, states, lab);
    for (const c of lab.resolved.camps) {
      this.creatures.spawnCamp(c.species, c.x, c.z, c.count, c.tier);
    }
    // Story 1a: the scenario starts at its point of the story (the triggers then settle).
    labSetFlags(this.session as GameSession, scenario.flags ?? []);
  }

  /**
   * A card of the lab screen: like a play button of the world menu, the pointer lock (or
   * fullscreen) is requested inside the click; the world is there at once.
   */
  private startScenario(scenario: Scenario, via: InputMode | null): void {
    if (this.menuBusy) return;
    this.pauseScreen?.setHint('');
    if (via) this.setPadActive(false);
    if (via && via !== this.mode && !this.params.touch) this.setMode(via);
    if (this.mode === 'touch') this.enterFullscreen();
    else if (!this.padActive) this.requestPointerLock();
    this.loadScenario(scenario);
    if (this.mode === 'touch') {
      if (this.isPortrait()) this.showScreen('pause');
      else this.setPaused(false);
    } else if (this.input.pointerLocked || this.padActive) {
      this.setPaused(false);
    } else {
      // The lock arrives with `pointerlockchange`; until then "Click to play".
      this.showScreen('pause');
    }
  }

  /** "Restart scenario" in a lab world's pause menu: the same as choosing its card again. */
  private restartScenario(via: InputMode | null): void {
    const lab = this.lab;
    if (!lab || this.menuBusy) return;
    this.loadScenario(lab.scenario);
    this.requestPlay(via);
  }

  /**
   * `lab=<id>` without `test=1`: the scenario opens without a gesture, so the pause menu
   * offers the play button; an unknown id stays on the world menu with a line saying so.
   */
  private openLabFromUrl(id: string): void {
    const scenario = labScenario(id);
    if (!scenario) {
      this.worldMenu?.setMessage(enOnly(`No test scenario named '${id}'.`));
      return;
    }
    this.loadScenario(scenario);
    this.showScreen('pause');
  }

  private openBench(): void {
    if (this.menuBusy || this.bench || !this.benchScreen) return;
    this.benchPhase = 'start';
    this.showScreen('bench');
    this.benchScreen.showStart(this.storedBenchResult() !== null, this.benchSuite === 'quick');
  }

  /** "Back": from any screen of the performance test to the world menu. */
  private closeBench(): void {
    if (this.bench) return;
    this.benchPhase = null;
    this.benchResult = null;
    this.benchScreen?.hide();
    this.showScreen('worlds');
  }

  private showBenchResult(result: BenchResult | null): void {
    if (!result || this.bench || !this.benchScreen) return;
    this.benchResult = result;
    this.benchPhase = 'result';
    this.showScreen('bench');
    this.benchScreen.showResult(result);
  }

  /** The result of the last finished run, if the browser kept a valid one. */
  private storedBenchResult(): BenchResult | null {
    try {
      return parseIssueBody(window.localStorage.getItem(BENCH_STORAGE_KEY));
    } catch {
      return null;
    }
  }

  /**
   * "Start" was activated: a run begins. Like a play button, the way it was pressed
   * selects mouse or touch mode, and touch mode enters fullscreen inside the tap. The
   * run uses default settings and its own render distances; the stored ones stay as
   * they are and come back when it ends.
   */
  private startBench(via: InputMode | null): void {
    if (this.menuBusy || this.bench || !this.benchScreen) return;
    if (via) this.setPadActive(false);
    if (via && via !== this.mode && !this.params.touch) this.setMode(via);
    if (this.mode === 'touch') this.enterFullscreen();
    const suite = this.benchSuite;
    const run: BenchRun = {
      runner: new BenchRunner({
        suite,
        host: this.benchHost(),
        onProgress: (p) =>
          this.benchScreen?.showRunning(
            `Performance test – scenario ${p.index} of ${p.total}: ${p.label}`,
          ),
        info: () => ({
          commit: __BUILD_COMMIT__,
          date: new Date().toISOString(),
          env: readBenchEnv(
            this.renderer.canvas,
            this.renderer.pixelRatio,
            this.mode,
            run.wakeGranted,
          ),
        }),
        onDone: (result) => this.finishBench(result),
      }),
      startAt: performance.now() + BENCH_START_DELAY_MS,
      width: 0,
      height: 0,
      settings: this.settings,
      debug: this.debug.visible,
      wake: null,
      wakeGranted: false,
      figures: 0,
      creatures: {},
      hostile: {},
      guards: {},
      creatureDraws: {},
    };
    this.bench = run;
    // A run has no creatures except in its scenario `animals` (Phase 9A1).
    this.creatures.cap = 0;
    this.syncCreatures();
    // The simulated guests' code is a chunk of its own, loaded when a run starts.
    this.simModule ??= import('../bench/simGuests').then(
      (module) => module,
      () => null,
    );
    this.benchPhase = 'running';
    this.benchResult = null;
    this.benchStop = null;
    this.setDebugVisible(false);
    this.benchScreen.showRunning('Performance test – starting');
    this.requestWakeLock(run);
    // Fullscreen may take a moment; an upright device shows before anything is measured.
    if (this.isPortrait()) this.interruptBench('portrait');
  }

  /** Keeps the screen on during a run, where the browser can. A refusal changes nothing. */
  private requestWakeLock(run: BenchRun): void {
    const wakeLock = (navigator as Navigator & { wakeLock?: WakeLock }).wakeLock;
    if (!wakeLock) return;
    try {
      wakeLock.request('screen').then(
        (sentinel) => {
          if (this.bench !== run) {
            void sentinel.release().catch(() => {});
            return;
          }
          run.wake = sentinel;
          run.wakeGranted = true;
        },
        () => {},
      );
    } catch {
      // Some browsers throw instead of rejecting.
    }
  }

  /** What the runner may do with the game: the real world, physics and action layer. */
  private benchHost(): BenchHost {
    return {
      loadWorld: (renderDistance, gen) => {
        // The circle keeps B1's size, so the radar scenario stays comparable.
        this.useSettings({ ...DEFAULT_SETTINGS, renderDistance, radarSize: 0 });
        const meta = this.newWorldMeta('Performance test', BENCH_SEED, BENCH_TIME, 'creative', gen);
        this.loadWorld(meta, new Map());
        // The loop runs the simulation; no pointer lock is asked for.
        this.paused = false;
        this.showScreen('play');
        this.updateTouchCover();
      },
      setPlayer: (pose) => this.setPlayer(pose),
      setTime: (time) => {
        this.time = wrapTime(time);
      },
      setInput: (input) => this.input.setScript(input),
      submit: (action) => this.session.submit(action),
      setYaw: (yaw) => {
        applyLook(this.player, yaw - this.player.yaw, 0);
      },
      chunksIdle: () => this.chunksIdle(),
      pendingChunks: () => this.chunkManager.pending,
      missingMeshDistance: () => this.chunkManager.missingMeshDistance(),
      heapMb,
      openGuests: (script) => this.openSimRoom(script),
      guestsReady: () => this.simWanted === null || this.simRoom?.ready === true,
      stepGuests: (step, steps) => this.simRoom?.step(step, steps),
      closeGuests: () => this.closeSimRoom(),
      fillCreatures: (camps) => {
        this.levelBenchChambers(camps);
        this.creatures.startBench(this.world, camps);
      },
      clearCreatures: () => this.creatures.stopBench(),
    };
  }

  /**
   * The room of simulated guests of a run: made as soon as its chunk is loaded. It plays
   * in the run's world, next to the player's own session.
   */
  private openSimRoom(script: GuestScript): void {
    this.closeSimRoom();
    const wanted = { script };
    this.simWanted = wanted;
    void (this.simModule ?? Promise.resolve(null)).then((module) => {
      if (this.simWanted !== wanted || !this.bench) return;
      if (!module) return;
      const p = this.player;
      this.simRoom = new module.SimRoom({
        world: this.world,
        hostPose: () => ({ x: p.x, y: p.y, z: p.z, yaw: p.yaw, pitch: p.pitch }),
        hostRecord: this.session.record,
        script,
        onBlocks: (changes) => this.onBlocksChanged(changes),
      });
    });
  }

  private closeSimRoom(): void {
    this.simWanted = null;
    this.simRoom?.close();
    this.simRoom = null;
  }

  /** One frame of a run: the rules that throw it away, then the runner. */
  private benchFrame(ms: number, frameMs: number, chunkWorkMs: number): void {
    const run = this.bench;
    if (!run || ms < run.startAt) return;
    const canvas = this.renderer.canvas;
    if (run.width === 0) {
      run.width = canvas.width;
      run.height = canvas.height;
    } else if (canvas.width !== run.width || canvas.height !== run.height) {
      this.interruptBench('resize');
      return;
    }
    this.simRoom?.frame();
    run.figures = Math.max(run.figures, this.renderer.remotePlayers.drawn);
    // Creatures active in each scenario's window (Phase 9A1 AC7.1).
    const scenario = run.runner.progress.scenario;
    if (run.runner.measuring && scenario) {
      run.creatures[scenario] = Math.max(run.creatures[scenario] ?? 0, this.creatures.active);
      const hostile = this.creatures.hostileActive;
      run.hostile[scenario] = Math.max(run.hostile[scenario] ?? 0, hostile);
      const guards = this.creatures.guardsActive;
      run.guards[scenario] = Math.max(run.guards[scenario] ?? 0, guards);
      const draws = this.creatures.drawCalls;
      run.creatureDraws[scenario] = Math.max(run.creatureDraws[scenario] ?? 0, draws);
    }
    run.runner.frame(ms, frameMs, chunkWorkMs);
  }

  /** Throws the run away: nothing of it is kept. */
  private interruptBench(reason: BenchStop): void {
    const run = this.bench;
    if (!run) return;
    run.runner.interrupt();
    this.endBench(run);
    this.benchPhase = 'interrupted';
    this.benchStop = reason;
    this.benchScreen?.showInterrupted(BENCH_STOP_TEXT[reason]);
  }

  private finishBench(result: BenchResult): void {
    const run = this.bench;
    if (!run) return;
    this.endBench(run);
    try {
      // The one thing the test keeps: the text of its last result.
      window.localStorage.setItem(BENCH_STORAGE_KEY, issueText(result));
    } catch {
      // Storage can be full or blocked; the result is on screen all the same.
    }
    this.showBenchResult(result);
  }

  /** Leaves the test world and puts settings, input and overlay back. */
  private endBench(run: BenchRun): void {
    this.closeSimRoom();
    this.lastBenchFigures = run.figures;
    this.lastBenchCreatures = run.creatures;
    this.lastBenchHostile = run.hostile;
    this.lastBenchGuards = run.guards;
    this.lastBenchDraws = run.creatureDraws;
    this.creatures.stopBench();
    // The page's own animals come back with the next world.
    this.creatures.cap = this.params.animals;
    this.bench = null;
    void run.wake?.release().catch(() => {});
    this.input.setScript(null);
    this.touch?.tracker.reset();
    this.updateTouchCover();
    this.paused = true;
    this.useSettings(run.settings);
    this.closeWorld();
    this.setDebugVisible(run.debug);
    this.showScreen('bench');
  }

  /** Bar slot of the confirmed player record, 1-based as on the keyboard. */
  private get selectedSlot(): number {
    return this.session.record.selectedSlot + 1;
  }

  private createSession(
    record: PlayerRecord,
    vitals: Vitals = FRESH_VITALS,
    story?: StoryState,
  ): LocalSession {
    return new LocalSession(
      {
        world: this.world,
        mode: this.gameMode,
        pose: () => this.player,
        nowMs: () => this.nowMs(),
        // Hunting alone (Phase 9 part C); in a room the host passes its own (9C2).
        creatures: () => this.creatures.current,
        time: () => this.time,
      },
      record,
      {
        onBlocks: (changes) => this.onBlocksChanged(changes),
        onStates: (changes) => this.onStatesChanged(changes),
        onPlayer: (changed) => this.onPlayerChanged(changed),
        onResult: (action, result) => this.onActionResult(action, result),
        onProgress: (progress, outcomes) => this.onProgressChanged(progress, outcomes),
        onDeath: (cause) => this.startDeath(cause),
        onTell: (codes) => this.onTell(codes),
        onFlags: (flags, _changes, fired, said) => this.onFlagsChanged(flags, fired, said),
        onSign: (cell, view) => this.openSignPanel(cell, view),
        onTime: (time) => this.onNightSkipped(time),
      },
      this.progress,
      vitals,
      this.sessionStory(story),
    );
  }

  /**
   * What the local session needs to run the open world's story (Kit 1a), or null. Story
   * rooms b: `state` goes on from a room that closed (decision 12).
   */
  private sessionStory(state?: StoryState): SessionStory | null {
    const story = this.story;
    if (!story || !this.storyAreas) return null;
    return {
      triggers: story.triggers,
      areas: this.storyAreas,
      tables: this.tables,
      flags: sortedFlags(this.flags),
      gen: this.world.gen.version,
      spawn: { x: this.spawn.x, z: this.spawn.z },
      time: this.time,
      zones: this.storyAreas,
      signs: new SignIndex(story.signs ?? [], layoutOf(story), story.newest),
      layout: layoutOf(story),
      camps: story.camps ?? [],
      ...(story.campfires === false ? { campfires: false } : {}),
      ...(story.appearing ? { appearing: story.appearing } : {}),
      ...(story.feeds ? { feeds: story.feeds } : {}),
      ...(story.oneFlame ? { oneFlame: story.oneFlame } : {}),
      ...(story.levers ? { levers: story.levers } : {}),
      ...(story.locks ? { locks: story.locks } : {}),
      ...(story.fireRoad ? { fireRoad: story.fireRoad } : {}),
      ...(story.handLamps ? { handLamps: story.handLamps } : {}),
      ...(story.outlinesSeen ? { outlined: outlinedAreas(layoutOf(story).areas) } : {}),
      ...(story.rules ? { rules: story.rules } : {}),
      ...(story.keepsakes ? { keepsakes: keepsakePlaces(story) } : {}),
      ...(state ? { state } : {}),
    };
  }

  /** Story 3 H4: the feeds of a cell (`Story.feeds`), whether they take something now or not. */
  private feedsOf([x, y, z]: readonly [number, number, number]): readonly StoryFeed[] {
    const story = this.story;
    if (!story?.feeds) return [];
    const layout = layoutOf(story);
    return story.feeds.filter((feed) => {
      const cells = feedCells(feed, layout);
      return cells !== null && inBox(cells, x, y, z);
    });
  }

  private takesLog(cell: readonly [number, number, number]): boolean {
    const feeds = this.feedsOf(cell).filter((feed) => feed.block === Block.LOG);
    if (feeds.length === 0) return false;
    const ctx = this.mapContext();
    return feeds.some((feed) => evalCondition(feed.when, ctx));
  }

  /** Story 3 A1: what the use of a lock in the aimed cell does for this player; null: no lock. */
  private lockUse({ x, y, z }: { x: number; y: number; z: number }): LockUse | null {
    const story = this.story;
    if (!story?.locks) return null;
    let ctx: MapContext | null = null;
    return lockUseAt(story.locks, layoutOf(story), [x, y, z], this.world.getBlock(x, y, z), {
      holds: (rule) => evalCondition(rule, (ctx ??= this.mapContext())),
      carries: (item) => this.session.record.slots.some((s) => s?.item === item),
      hasFlag: (flag) => this.flags.has(flag),
    });
  }

  /**
   * Kit 1b: the notice line says "Protected area" once per entry into a protected area (the
   * feet cell, while its protection holds).
   */
  private noteProtectedArea(): void {
    const session = this.session as GameSession;
    const p = this.player;
    const cell = [Math.floor(p.x), Math.floor(p.y), Math.floor(p.z)] as const;
    // Story 3 H4: the cells a bowl is fed in are no area: the notice would hide its own.
    const inside = this.feedsOf(cell).length === 0 && (session.protectedAt?.(...cell) ?? false);
    if (inside && !this.inProtected) this.areaHintDue = true;
    this.inProtected = inside;
    if (!inside) this.areaHintDue = false;
    else if (this.areaHintDue && this.padNotice.at(this.nowMs()) === null) {
      this.areaHintDue = false;
      this.areaHint.show(tHelp(TEXT_PROTECTED_AREA), this.nowMs(), NOTICE_MS);
    }
  }

  /**
   * The story's flags changed (Kit 1a): keep them, save them. Story 1a: a trigger's `say`
   * goes to the notice line (the last of one step wins; they rarely come together).
   */
  private onFlagsChanged(
    flags: ReadonlySet<string>,
    fired: readonly string[],
    said: readonly HelpText[],
  ): void {
    // Story 3 H4: the bowl burns again: the notice that it is cold goes at once.
    if (this.flags.has(MIDNIGHT_COLD_FLAG) && !flags.has(MIDNIGHT_COLD_FLAG)) {
      const says = this.story?.rules?.sleep?.says;
      for (const text of [says?.cold, says?.midnight])
        if (text) this.padNotice.remove(tHelp(text), this.nowMs());
    }
    const flagsBefore = this.flags;
    this.flags = flags;
    this.noteMapFlags(flagsBefore);
    // A bowl became known, or the road ended.
    this.refreshRoad();
    // Guide 1a: an opened hint is a flag.
    this.refreshBook();
    const say = said[said.length - 1];
    if (say !== undefined) {
      const text = tHelp(say);
      this.padNotice.show(text, this.nowMs(), STORY_NOTICE_MS);
      if (this.signOpen) this.signSay = text;
    }
    for (const id of fired) this.storyFired.set(id, this.simSteps);
    // A guest's world is never saved; the room's host holds its camps (decision 10).
    if (this.mp.role !== 'guest') this.markMetaDirty();
    this.syncStoryCamps();
  }

  /**
   * Story 3 A5: after the first story step of a world saved by version `from` of its story: tasks
   * whose flags were set long ago, the new chapter's page, and all new map layers in one line.
   */
  private tellNews(from: number): void {
    this.updatedFrom = null;
    const { story } = this;
    if (!story) return;
    (this.session as GameSession).noteUpdated?.();
    const page = pageSince(story, from, this.progress, this.tables);
    if (page && !this.guideQueued && !this.guideOpen) this.requestGuide(page);
    const line = this.radarUnlocked() ? mapLineSince(story, from, this.mapContext()) : null;
    if (line !== null) this.progressQueue.push(line);
    if (!this.guideQueued) this.noteTold();
  }

  /** Story 3 H5: the layers a flag of the story brought onto the map, on the notice line. */
  private noteMapFlags(before: ReadonlySet<string>): void {
    if (!this.story?.mapLayers || !this.mapSeen || !this.radarUnlocked()) return;
    if (this.gameMode !== 'gathering') return;
    const after = this.mapContext();
    const line = flagsMapLine({ ...after, flags: before }, after, layersOf(this.story));
    if (line === null) return;
    this.progressQueue.push(line);
    this.advanceProgressNotice();
  }

  /**
   * Kit 1b: the story's area boxes as lines while "Zone outlines" is on in a story lab
   * world (protected red, others white); called on the switch and every simulation step.
   */
  private refreshZoneOutlines(): void {
    const story = this.story;
    if (!this.zoneOutlinesOn || !this.lab || !story) {
      this.renderer.zoneOutlines.set([]);
      return;
    }
    const ctx = this.mapContext();
    this.renderer.zoneOutlines.set(
      layoutOf(story).areas.flatMap((area) => {
        const shut = area.protect !== undefined && evalCondition(area.protect, ctx);
        return area.boxes.map((box) => ({ box, protected: shut }));
      }),
    );
  }

  /** The dev tools' "Story" rows (Kit 1a): lab worlds of a story only. */
  private storyDevState(): StoryDevView | null {
    // Story rooms b: the flag door belongs to the local session: no story rows in a room.
    if (!this.lab || !this.story || this.mp.role !== 'off') return null;
    // Story 1a: the trigger lines read blocks as the session does.
    const ctx = { ...this.mapContext(), blocks: blockLookup(this.world, layoutOf(this.story)) };
    return storyDevView(this.story, this.flags, ctx, this.storyFired);
  }

  /** The task book changed or a step had outcomes: keep it, save it, show it. */
  private onProgressChanged(progress: WorldProgress, outcomes: readonly ProgressOutcome[]): void {
    const before = this.mapSeen;
    this.progress = progress;
    this.markMetaDirty();
    this.mapSeen = { progress, record: this.session.record };
    let line: Shown | null = null;
    if (before && this.gameMode === 'gathering') {
      const after = this.mapContext();
      const was = { ...after, progress: before.progress, record: before.record };
      line = progressMapLine(outcomes, was, after, layersOf(this.story));
    }
    this.showProgress(outcomes, line);
  }

  /** Shows what changed in the task book: notices, the Tasks tab, unlocked rows. */
  private showProgress(outcomes: readonly ProgressOutcome[], mapLine: Shown | null = null): void {
    this.progressQueue.push(...noticeTexts(outcomes, LOCAL_PLAYER_ID, this.tables));
    // Map 1a: one more line of the same notice when the step revealed a map layer.
    if (mapLine !== null) this.progressQueue.push(mapLine);
    this.advanceProgressNotice();
    this.refreshRecipes();
    this.refreshBook();
    this.refreshTracker();
    // Guide 1a: a chapter that opened, or a complete book, shows its page.
    const page = guideAfter(outcomes, this.progress, this.tables);
    if (page) this.requestGuide(page);
  }

  /** The task the tracker shows now (Adventure), or null. */
  private trackedNow(): Task | null {
    if (this.gameMode !== 'gathering') return null;
    return trackedTask(this.session.record, this.progress, this.tables);
  }

  /** The HUD's task tracker; it hides with the HUD by itself. */
  private refreshTracker(): void {
    const task = this.trackedNow();
    // Guide 1a: a tracker that moves to another task says so once (never after a load).
    const said = trackedNotice(this.shownTaskId, task);
    this.shownTaskId = task === null ? null : task.id;
    if (said !== null) this.progressQueue.push(said);
    this.radarFocusKey = focusOf(task);
    this.showTrackerLine(task);
  }

  /** The tracker's line: count (a build task's cells, Guide 1b) and direction to the place. */
  private showTrackerLine(task: Task | null): void {
    let line: { id: number; label: Shown; count: Shown } | null = null;
    this.trackerCountShown = '';
    if (task) {
      const base = trackerCount(task, this.progress, this.world.gen.version);
      const site = this.story ? siteOf(this.story, task.id) : undefined;
      const count = site ? siteCount(site, this.world) : null;
      const place = this.trackedPlace(task);
      const direction = place ? directionText(this.player, place) : null;
      line = {
        id: task.id,
        label: tHelp(task.label),
        count: trackerExtras(base, count, direction),
      };
      this.trackerCountShown = line.count;
    }
    this.hud.setTracker(line);
    // Polish 4b: the same line on the inventory and chest screens, and the craft target's row.
    this.inventoryScreen.setQuest(line, task?.type === 'craft' ? task.target : null);
    this.chestScreen.setQuest(line);
  }

  /** Guide 1b: the tracked task's place: its shown mark, else its map target. */
  private trackedPlace(task: Task): { x: number; z: number } | null {
    const story = this.story;
    if (!story || this.world.gen.version !== STORY_GENERATOR) {
      const t = this.mapContext().target;
      return t ?? null;
    }
    const ctx = this.mapContext();
    const mark = story.marks ? taskMarkCell(story.marks, layoutOf(story), ctx, task.id) : null;
    return mark ?? ctx.target ?? null;
  }

  /** Guide 1b: counts and directions change with blocks and walking; a few times a second. */
  private refreshGuideLine(): void {
    if (this.gameMode !== 'gathering' || this.simSteps % GUIDE_LINE_STEPS !== 0) return;
    this.showTrackerLine(this.trackedNow());
    this.refreshGhosts();
    if (this.inventoryOpen && this.story) {
      const key = [...this.siteCounts()].join('|');
      if (key !== this.bookCountsKey) this.refreshBook();
    }
  }

  /** Guide 1b: the ghost blocks of the open chapter's build tasks (render only). */
  private refreshGhosts(): void {
    const story = this.story;
    if (!story) return;
    this.renderer.ghosts.set(
      ghostCells(story, this.progress, this.tables, this.world, {
        x: this.player.x,
        y: this.player.y + PLAYER_EYE_HEIGHT,
        z: this.player.z,
      }),
    );
  }

  /** The count texts of the open chapter's build tasks, by task id. */
  private siteCounts(): Map<number, Shown> {
    const out = new Map<number, Shown>();
    const story = this.story;
    if (!story || this.gameMode !== 'gathering') return out;
    for (const t of this.tables.tasks) {
      const site = siteOf(story, t.id);
      if (!site || this.progress.done.includes(t.id)) continue;
      const count = siteCount(site, this.world);
      if (count) out.set(t.id, siteCountText(count));
    }
    return out;
  }

  /** The task as the map's target search sees it: story worlds add implicit targets. */
  private targetTaskOf(task: Task | null): Task | null {
    const story = this.story;
    if (!task || !story || this.world.gen.version !== STORY_GENERATOR) return task;
    const target = implicitTarget(
      task,
      true,
      siteOf(story, task.id) !== undefined,
      story.marks ? hasBoundMark(story.marks, task.id) : false,
    );
    return target ? { ...task, mapTarget: target } : task;
  }

  /** The empty sockets of the task's site (once per simulation step), or none. */
  private socketsOf(task: Task | null): readonly TargetCell[] {
    const story = this.story;
    const site = task && story ? siteOf(story, task.id) : undefined;
    if (!task || !site || task.mapTarget?.kind !== 'buildSite') return [];
    const key = `${task.id}:${this.simSteps}`;
    if (this.socketCache?.key !== key) {
      this.socketCache = { key, cells: emptySockets(site, this.world) };
    }
    return this.socketCache.cells;
  }

  /** The next notice of the queue once the one shown has had its time (simulation time). */
  private advanceProgressNotice(): void {
    const now = this.nowMs();
    // The tolerance keeps 180 steps of 1/60 s from falling just short of 3 000 ms.
    if (this.progressShown && now < this.progressShown.untilMs - 1e-6) return;
    const text = this.progressQueue.shift();
    this.progressShown = text === undefined ? null : { text, untilMs: now + PROGRESS_NOTICE_MS };
  }

  /** The Tasks tab, while the inventory of an Adventure world is open. */
  private refreshBook(): void {
    if (!this.inventoryOpen || this.gameMode !== 'gathering') return;
    this.inventoryScreen.setBook(
      bookView(this.progress, this.session.record, this.tables, this.world.gen.version),
      this.trackedNow()?.id ?? null,
      guideBookView(this.progress, this.tables, this.flags, this.bookCounts()),
    );
  }

  /** The count texts as the quest book shows them now (remembered to see a change). */
  private bookCounts(): Map<number, Shown> {
    const counts = this.siteCounts();
    this.bookCountsKey = [...counts].join('|');
    return counts;
  }

  /** The clock of the action layer: simulation time since the world was opened. */
  private nowMs(): number {
    return (this.simSteps * 1000) / SIM_HZ;
  }

  /** The session set blocks: rebuild the meshes they touch, outside the frame budget. */
  private onBlocksChanged(changes: readonly BlockChange[]): void {
    this.radar.noteBlocks(changes);
    this.inventoryScreen.map.noteBlocks(changes);
    for (const { x, z } of changes) {
      this.markChunkDirty(x, z);
      this.remeshAround(x, z);
    }
    // A station may have been placed or taken away.
    this.refreshRecipes();
  }

  /** The session set block states (a chest's slots): their chunks are saved. */
  private onStatesChanged(changes: readonly StateChange[]): void {
    for (const { x, z } of changes) this.markChunkDirty(x, z);
    // An emptied loot chest leaves the radar (Phase 8 part B3b).
    this.radar.noteStates(changes);
    const c = this.chestOpen;
    if (c && changes.some((s) => s.x === c.x && s.y === c.y && s.z === c.z)) this.showChestSlots();
  }

  /** In a room: who else has the open chest open, by name. */
  private onViewers(viewers: ChestViewers): void {
    this.chestViewers = viewers;
    this.showChestViewers();
  }

  private showChestViewers(): void {
    const c = this.chestOpen;
    const viewers = this.chestViewers;
    if (!c || !viewers || viewers.x !== c.x || viewers.y !== c.y || viewers.z !== c.z) return;
    const others = this.mp
      .players({ x: 0, y: 0, z: 0, yaw: 0, pitch: 0 })
      .filter((p) => !p.self && viewers.ids.includes(p.id));
    this.chestScreen.setViewers(others.map((p) => p.name));
  }

  /** The session confirmed a new record of the player: show it and save it. */
  private onPlayerChanged(record: PlayerRecord): void {
    // In a room the host's records tell of hits, not the answers (9B2): every fall flashes.
    const hit = record.health < this.lastHealth;
    this.lastHealth = record.health;
    // Camp 1b: a binding that ends under the player (its campfire was broken, by anyone).
    if (this.lastRespawn !== null && record.respawn === null)
      this.sayCamp(tHelp(TEXT_RESPAWN_GONE));
    this.lastRespawn = record.respawn;
    // A slot that changed under the question: nothing is thrown away.
    if (this.trashOpen && !this.trashStillHolds(this.trashOpen)) this.hideTrash();
    if (hit) this.lastHurtMs = this.nowMs();
    if (hit) this.closeRoad();
    if (hit && this.mp.role !== 'off' && this.healthShown()) this.flashHurt();
    this.hud.setSlots(record.slots);
    this.inventoryScreen.setSlots(record.slots, record.selectedSlot);
    this.chestScreen.setSlots(record.slots, record.selectedSlot);
    this.refreshRecipes();
    this.refreshBook();
    this.refreshTracker();
    this.markMetaDirty();
  }

  // --- crafting ------------------------------------------------------------------------

  /** The recipes as the list shows them now: what the player has, which stations are near. */
  private recipeStatuses(): RecipeStatus[] {
    const statuses = listRecipes(this.session.record.slots, stationsNear(this.world, this.player));
    // A locked recipe cannot be made, whatever the player has (Phase 8).
    return statuses.map((status) =>
      status.craftable && this.recipeLocked(status.id) ? { ...status, craftable: false } : status,
    );
  }

  /** What unlocks each locked recipe, as the list says it ("Level 3", "Task: Make 2 coal"). */
  private recipeLocks(): Map<number, Shown> {
    const locks = new Map<number, Shown>();
    if (this.gameMode !== 'gathering') return locks;
    for (const recipe of RECIPES) {
      if (this.recipeLocked(recipe.id)) locks.set(recipe.id, unlockText(recipe.id, this.tables));
    }
    return locks;
  }

  /** Brings the recipe list up to date while it is on screen. */
  private refreshRecipes(): void {
    if (!this.inventoryOpen || this.gameMode !== 'gathering') return;
    this.inventoryScreen.setRecipes(this.recipeStatuses(), this.recipeLocks());
  }

  /**
   * "Craft" was pressed for a recipe. Workbench and hand recipes are made at once; a
   * furnace recipe first shows its progress bar for `SMELT_MS`. The wait is presentation
   * only: the action layer checks ingredients and station when the `craft` action comes.
   */
  private craft(id: number): void {
    const recipe = getRecipe(id);
    if (!recipe || !this.inventoryOpen || this.gameMode !== 'gathering') return;
    if (recipe.station !== 'furnace') {
      this.session.submit({ kind: 'craft', recipe: id });
      return;
    }
    // One item at a time, and only if it can be made at all.
    if (this.smelt) return;
    if (!this.recipeStatuses().some((status) => status.id === id && status.craftable)) return;
    this.smelt = { recipe: id, startMs: this.nowMs() };
  }

  /** One step of the furnace and of a held "Craft" button. */
  private continueCrafting(): void {
    if (!this.inventoryOpen) return;
    if (this.smelt && this.nowMs() - this.smelt.startMs >= SMELT_MS - 1e-6) {
      const recipe = this.smelt.recipe;
      this.smelt = null;
      this.session.submit({ kind: 'craft', recipe });
    }
    const hold = this.craftHold;
    if (hold) {
      hold.timer += SIM_DT;
      // The first craft of a hold waits longer than the repeats after it. The small
      // tolerance keeps 15 steps of 1/60 s from falling just short of 250 ms.
      const wait = hold.repeats === 0 ? CRAFT_HOLD_DELAY_MS : CRAFT_REPEAT_MS;
      if (hold.timer >= wait / 1000 - 1e-9) {
        hold.timer = 0;
        hold.repeats++;
        this.craft(hold.recipe);
      }
    }
    // The player may drift or fall while the list is open: look for the stations again.
    if (this.simSteps % STATION_CHECK_STEPS === 0) this.refreshRecipes();
  }

  /** Empties the furnace and lets go of the "Craft" button; nothing was taken yet. */
  private stopCrafting(): void {
    this.smelt = null;
    this.craftHold = null;
    this.suppressCraftClick = false;
    this.inventoryScreen.setSmelting(null, 0);
  }

  /** The furnace's progress bar. */
  private smeltView(): { recipe: number; progress: number } | null {
    if (!this.smelt) return null;
    const elapsed = this.nowMs() - this.smelt.startMs;
    return { recipe: this.smelt.recipe, progress: Math.max(0, Math.min(1, elapsed / SMELT_MS)) };
  }

  // --- inventory screen ----------------------------------------------------------------

  /**
   * Opens the inventory over the running game. The player gets no movement or look input
   * while it is open; in mouse mode the mouse is set free for it.
   */
  private openInventory(): void {
    if (!this.meta || this.paused || this.overlayOpen || this.bench || this.journey) return;
    this.inventoryOpen = true;
    this.touch?.tracker.reset();
    this.input.reset();
    const record = this.session.record;
    this.inventoryScreen.setSlots(record.slots, record.selectedSlot);
    this.inventoryScreen.setVisible(true);
    this.refreshRecipes();
    this.refreshBook();
    this.syncMapTab();
    // The screen has its own bar; the controls of the game would only shine through.
    this.hud.setVisible(false);
    this.updateTouchCover();
    this.syncFocus();
    if (this.pauseScreen && this.mode === 'mouse' && document.pointerLockElement) {
      document.exitPointerLock();
    }
  }

  /**
   * Closes the inventory and goes on playing. In mouse mode the mouse is captured again;
   * if the browser refuses (it may, right after Esc), the pause menu offers "Click to
   * continue" instead, so the player is never left without the mouse.
   */
  private closeInventory(): void {
    if (!this.inventoryOpen) return;
    this.hideInventory();
    // With the controller, mouse mode goes on without capturing the mouse.
    if (!this.pauseScreen || this.mode !== 'mouse' || this.padActive) return;
    this.requestPointerLock();
    window.setTimeout(() => this.pauseWithoutPointerLock(), POINTER_LOCK_WAIT_MS);
  }

  private hideInventory(): void {
    if (this.inventoryOpen && !this.paused) this.hud.setVisible(true);
    this.inventoryOpen = false;
    this.updateTouchCover();
    this.inventoryScreen.setVisible(false);
    this.syncMapTab();
    // Closing cancels what is in the furnace: its ingredients were never taken.
    this.stopCrafting();
    this.syncFocus();
  }

  // --- dev tools panel of lab worlds (Lab 1b) --------------------------------------------

  /**
   * Opens the dev tools over the running game, like the inventory: no movement or look
   * input, the HUD hidden, the touch controls covered, the mouse set free. Lab worlds only.
   */
  private openDevTools(): void {
    if (!this.lab || !this.meta || this.paused || this.overlayOpen || this.bench) return;
    if (this.death) return;
    this.touch?.tracker.reset();
    this.input.reset();
    this.labTools.show();
    this.hud.setVisible(false);
    this.updateTouchCover();
    this.syncFocus();
    if (this.pauseScreen && this.mode === 'mouse' && document.pointerLockElement) {
      document.exitPointerLock();
    }
  }

  /** Closes the dev tools and goes on playing (the mouse as after the inventory). */
  private closeDevTools(): void {
    if (!this.labTools.open) return;
    this.hideDevTools();
    if (!this.pauseScreen || this.mode !== 'mouse' || this.padActive) return;
    this.requestPointerLock();
    window.setTimeout(() => this.pauseWithoutPointerLock(), POINTER_LOCK_WAIT_MS);
  }

  private hideDevTools(): void {
    if (!this.labTools.open) return;
    this.labTools.hide();
    if (!this.paused) this.hud.setVisible(true);
    this.updateTouchCover();
    this.syncFocus();
  }

  /** "Dev tools" in a lab world's pause menu: back to the game with the panel open. */
  private openDevToolsFromPause(via: InputMode | null): void {
    if (!this.lab || !this.meta || this.menuBusy) return;
    this.pauseScreen?.setHint('');
    if (via) this.setPadActive(false);
    if (via && via !== this.mode && !this.params.touch) this.setMode(via);
    if (this.mode === 'touch') this.enterFullscreen();
    this.setPaused(false);
    this.openDevTools();
  }

  /** The controller on the dev tools: B closes, Start closes and pauses; the rest is focus. */
  private onDevToolsPadFrame(frame: PadFrame, elapsedMs: number): void {
    const pressed = frame.pressed;
    if (pressed.includes(PadButton.START)) {
      this.closeDevTools();
      if (this.pauseScreen) this.setPaused(true);
      return;
    }
    if (pressed.includes(PadButton.B)) {
      this.closeDevTools();
      return;
    }
    this.focus.handle(frame, elapsedMs);
  }

  // --- chest screen (Phase 8 part B3a2) -------------------------------------------------

  /** The inventory or the chest screen lies over the running game. */
  private get overlayOpen(): boolean {
    return (
      this.inventoryOpen ||
      this.chestOpen !== null ||
      this.signOpen !== null ||
      this.roadOpen !== null ||
      this.guideOpen !== null ||
      this.trashOpen !== null ||
      this.labTools.open
    );
  }

  /**
   * The session accepted `openChest`: the screen opens over the running game, like the
   * inventory. Not if something else has opened meanwhile (then the chest is closed again).
   */
  private openChestScreen(cell: { x: number; y: number; z: number }): void {
    if (!this.meta || this.paused || this.overlayOpen || this.bench || this.journey) {
      this.session.submit({ kind: 'closeChest' });
      return;
    }
    this.chestOpen = cell;
    this.touch?.tracker.reset();
    this.input.reset();
    const record = this.session.record;
    this.chestScreen.setSlots(record.slots, record.selectedSlot);
    this.showChestSlots();
    this.chestScreen.setVisible(true);
    this.showChestViewers();
    this.hud.setVisible(false);
    this.updateTouchCover();
    this.syncFocus();
    if (this.pauseScreen && this.mode === 'mouse' && document.pointerLockElement) {
      document.exitPointerLock();
    }
  }

  /** The open chest's slots, as the world holds them (a chest without state is empty). */
  private showChestSlots(): void {
    const c = this.chestOpen;
    if (!c) return;
    this.chestScreen.setChest(this.world.getState(c.x, c.y, c.z)?.slots ?? emptyChest().slots);
  }

  /** Closes the chest screen and goes on playing (the mouse as after the inventory). */
  private closeChest(): void {
    if (!this.chestOpen) return;
    this.hideChest();
    if (!this.pauseScreen || this.mode !== 'mouse' || this.padActive) return;
    this.requestPointerLock();
    window.setTimeout(() => this.pauseWithoutPointerLock(), POINTER_LOCK_WAIT_MS);
  }

  /** Hides the chest screen; `tell` submits `closeChest` (not to a session that is gone). */
  private hideChest(tell = true): void {
    this.chestPending = null;
    if (!this.chestOpen) return;
    this.chestOpen = null;
    this.chestViewers = null;
    if (tell) this.session.submit({ kind: 'closeChest' });
    if (!this.paused) this.hud.setVisible(true);
    this.updateTouchCover();
    this.chestScreen.setVisible(false);
    this.syncFocus();
  }

  /** Each step: the screen closes when its cell is no chest or the eye is out of reach. */
  private checkChestOpen(): void {
    const c = this.chestOpen;
    if (!c) return;
    const p = this.player;
    const dx = c.x + 0.5 - p.x;
    const dy = c.y + 0.5 - (p.y + PLAYER_EYE_HEIGHT);
    const dz = c.z + 0.5 - p.z;
    const limit = REACH + REACH_TOLERANCE;
    const far = dx * dx + dy * dy + dz * dz > limit * limit;
    if (far || this.world.getBlock(c.x, c.y, c.z) !== Block.CHEST) this.closeChest();
  }

  /** B (and the browser's Back) on the chest screen: a picked slot goes down, else it closes. */
  private chestBack(): void {
    if (!this.chestScreen.cancelPick()) this.closeChest();
  }

  // --- sign panel (Kit 1c) --------------------------------------------------------------

  /**
   * The session accepted a `read`: the panel opens over the running game with the sign's
   * text (the block's name and "Nothing is written here." without an entry). Not if a
   * screen or menu has opened meanwhile.
   */
  private openSignPanel(cell: { x: number; y: number; z: number }, view: SignView | null): void {
    if (!this.meta || this.paused || this.overlayOpen || this.bench || this.death) return;
    if (this.journey) return;
    const name = tHelp(getBlockDef(this.world.getBlock(cell.x, cell.y, cell.z)).label);
    this.signPanel.show(
      view?.title == null ? name : tHelp(view.title),
      tLines(view?.lines ?? SIGN_NOTHING),
      view?.newest ? tLines(view.newest) : null,
      this.slatePage(cell, view),
    );
    this.signOpen = { x: cell.x, y: cell.y, z: cell.z };
    this.touch?.tracker.reset();
    this.input.reset();
    this.signPanel.setVisible(true);
    this.hud.setVisible(false);
    this.updateTouchCover();
    this.syncFocus();
    if (this.pauseScreen && this.mode === 'mouse' && document.pointerLockElement) {
      document.exitPointerLock();
    }
  }

  /**
   * Trial 1f: the page a slate opens on: the other one if it is used again just after it was
   * closed and its place still has the same text, else the first.
   */
  private slatePage(cell: { x: number; y: number; z: number }, view: SignView | null): 1 | 2 {
    const last = this.slateClosed;
    this.slateClosed = null;
    this.slateRead = view?.newest ? view.lines : null;
    if (!last || !view?.newest || last.lines !== view.lines) return 1;
    const same = last.x === cell.x && last.y === cell.y && last.z === cell.z;
    if (!same || this.nowMs() - last.atMs > SLATE_TURN_MS) return 1;
    return last.page === 1 ? 2 : 1;
  }

  /** Closes the sign panel and goes on playing (the mouse as after the chest screen). */
  private closeSign(): void {
    if (!this.signOpen) return;
    this.hideSign();
    if (!this.pauseScreen || this.mode !== 'mouse' || this.padActive) return;
    this.requestPointerLock();
    window.setTimeout(() => this.pauseWithoutPointerLock(), POINTER_LOCK_WAIT_MS);
  }

  private hideSign(): void {
    if (!this.signOpen) return;
    const { page } = this.signPanel.text;
    if (page !== undefined && this.slateRead) {
      this.slateClosed = { ...this.signOpen, lines: this.slateRead, page, atMs: this.nowMs() };
    }
    this.signOpen = null;
    // Trial 1f: what a trigger said on this read stood behind the panel: say it now.
    if (this.signSay !== null) this.padNotice.show(this.signSay, this.nowMs(), STORY_NOTICE_MS);
    this.signSay = null;
    if (!this.paused) this.hud.setVisible(true);
    this.signPanel.setVisible(false);
    this.updateTouchCover();
    this.syncFocus();
  }

  // --- the fire road (Story 3 A4) --------------------------------------------------------

  /** The list a use of the fire in this cell opens; null: it is used as every fire. */
  private roadListAt({ x, y, z }: { x: number; y: number; z: number }): RoadList | null {
    const story = this.story;
    if (!story?.fireRoad) return null;
    let ctx: MapContext | null = null;
    // Far bowls lie in chunks this screen has not loaded.
    const cache = new Map<string, Uint8Array>();
    const read: RoadReader = {
      holds: (rule) => evalCondition(rule, (ctx ??= this.mapContext())),
      hasFlag: (flag) => this.flags.has(flag),
      block: (bx, by, bz) => this.world.peekBlock(bx, by, bz, cache),
    };
    return roadList(story.fireRoad, layoutOf(story), read, x, y, z);
  }

  /** The session accepted a use that only binds: the list opens over the running game, as a sign. */
  private openRoad({ x, y, z }: { x: number; y: number; z: number }): void {
    if (!this.meta || this.paused || this.overlayOpen || this.bench) return;
    if (this.death || this.journey) return;
    const list = this.roadListAt({ x, y, z });
    if (!list) return;
    const night = isNight(this.time);
    this.roadPanel.show(list, night);
    this.roadOpen = { x, y, z, list, night };
    this.touch?.tracker.reset();
    this.input.reset();
    this.roadPanel.setVisible(true);
    this.hud.setVisible(false);
    this.updateTouchCover();
    this.syncFocus();
    if (this.pauseScreen && this.mode === 'mouse' && document.pointerLockElement) {
      document.exitPointerLock();
    }
  }

  /** What the list shows changed under it: the flags, or day and night. */
  private refreshRoad(): void {
    const open = this.roadOpen;
    if (!open) return;
    const list = this.roadListAt(open);
    if (!list) {
      this.closeRoad();
      return;
    }
    this.roadOpen = { ...open, list, night: isNight(this.time) };
    this.roadPanel.show(list, this.roadOpen.night);
  }

  /** Each step: "Sleep" comes and goes with the night; out of the bowl's reach the list closes. */
  private checkRoadOpen(): void {
    const open = this.roadOpen;
    if (!open) return;
    if (!this.eyeReaches(open)) this.closeRoad();
    else if (isNight(this.time) !== open.night) this.refreshRoad();
  }

  /** Closes the list and goes on playing (the mouse as after the sign panel). */
  private closeRoad(): void {
    if (!this.roadOpen) return;
    this.hideRoad();
    if (!this.pauseScreen || this.mode !== 'mouse' || this.padActive) return;
    this.requestPointerLock();
    window.setTimeout(() => this.pauseWithoutPointerLock(), POINTER_LOCK_WAIT_MS);
  }

  private hideRoad(): void {
    if (!this.roadOpen) return;
    this.roadOpen = null;
    if (!this.paused) this.hud.setVisible(true);
    this.roadPanel.setVisible(false);
    this.updateTouchCover();
    this.syncFocus();
  }

  private chooseStop(to: string): void {
    const open = this.roadOpen;
    if (!open) return;
    this.closeRoad();
    this.session.submit({ kind: 'travel', x: open.x, y: open.y, z: open.z, to });
  }

  private sleepAtBowl(): void {
    const open = this.roadOpen;
    if (!open) return;
    this.closeRoad();
    this.session.submit({ kind: 'rest', x: open.x, y: open.y, z: open.z });
  }

  /**
   * The session took the player to another bowl. It stands there at once; the old picture stays
   * while the screen darkens over it, and the new one shows when its ground is drawn.
   */
  private startJourney(to: { x: number; y: number; z: number }): void {
    // A guest may have opened something while its host's answer was on the way.
    this.closeRoad();
    this.closeSign();
    this.closeChest();
    this.closeInventory();
    this.stopCrafting();
    this.breakActive = false;
    this.repeatTimer = 0;
    this.journey = new Journey(this.params.test ? Infinity : undefined);
    this.hurtEffects.darken(ROAD_FADE_MS);
    // A guest tells its arrival when its picture returns: until then the host shelters it.
    this.setPlayer(to, this.mp.role !== 'guest');
  }

  /** After each frame of a journey: whether the picture returns now. */
  private stepJourney(): void {
    const pending = this.chunkManager.pending + this.chunkManager.relight;
    const report = this.journey?.afterFrame(performance.now(), pending);
    if (!report) return;
    this.lastJourney = report;
    this.endJourney();
  }

  /**
   * The picture returns; also when a death or another world ends the journey. A death tells the room
   * nothing (`tell`): the host reads a guest's jump as its waking.
   */
  private endJourney(tell = true): void {
    if (!this.journey) return;
    this.journey = null;
    this.hurtEffects.brighten();
    if (tell && this.mp.role === 'guest') this.mp.noteTeleport();
  }

  /** The controller on the list: B and Y close, Start closes and pauses, A chooses. */
  private onRoadPadFrame(frame: PadFrame, elapsedMs: number): void {
    const pressed = frame.pressed;
    if (pressed.includes(PadButton.START)) {
      this.closeRoad();
      if (this.pauseScreen) this.setPaused(true);
      return;
    }
    if (pressed.includes(PadButton.B) || pressed.includes(PadButton.Y)) {
      this.closeRoad();
      return;
    }
    this.focus.handle(frame, elapsedMs);
  }

  // --- the amount picker (Language 1a) ---------------------------------------------------

  /** "Split" on the inventory or the chest screen: asks how many of the picked stack move. */
  private openSplit(choice: SplitChoice): void {
    const stack = choice.stack;
    if (!stack || this.splitOpen) return;
    this.splitOpen = choice;
    choice.setAsking(true);
    this.splitPicker.show(itemLabel(stack.item), stack.count);
    this.splitPicker.setVisible(true);
    this.syncFocus();
  }

  /** "Choose slot": the amount goes onto the picked slot; the next slot is its target. */
  private chooseSplit(amount: number): void {
    const choice = this.splitOpen;
    this.hideSplit();
    choice?.setAmount(amount);
  }

  /** Closes the picker; the controller's focus goes back to the picked slot. */
  private hideSplit(): void {
    const choice = this.splitOpen;
    if (!choice) return;
    this.splitOpen = null;
    choice.setAsking(false);
    this.splitPicker.setVisible(false);
    const root = this.focusScreen();
    if (root && choice.source && root.contains(choice.source)) {
      this.focus.returnTo(root, choice.source);
    }
    this.syncFocus();
  }

  /** B and Start go back; the rest is the focus system (A clicks, or holds − and +). */
  private onSplitPadFrame(frame: PadFrame, elapsedMs: number): void {
    if (frame.pressed.includes(PadButton.B) || frame.pressed.includes(PadButton.START)) {
      this.hideSplit();
      return;
    }
    this.focus.handle(frame, elapsedMs);
  }

  // --- the bin's question (Guide 1a) -----------------------------------------------------

  /** The bin was pressed with slot `slot` picked: ask before anything is thrown away. */
  private askTrash(slot: number, amount: number | null): void {
    const stack = this.session.record.slots[slot];
    if (!stack || this.trashOpen) return;
    // Story 3 H5: the bin never takes one; say so instead of asking.
    if (this.story?.keepsakes?.some((k) => k.item === stack.item)) {
      const text = tHelp(TEXT_KEEPSAKE);
      if (this.progressShown?.text !== text && !this.progressQueue.includes(text)) {
        this.progressQueue.push(text);
      }
      return;
    }
    this.trashConfirm.show(itemLabel(stack.item), amount ?? stack.count, amount !== null);
    this.trashOpen = { slot, item: stack.item, count: stack.count, amount };
    this.trashConfirm.setVisible(true);
    this.syncFocus();
  }

  /** "Throw away": the `discard` (or `discardSome`) action, if the slot still holds what the question named. */
  private confirmTrash(): void {
    const ask = this.trashOpen;
    if (!ask) return;
    this.hideTrash();
    if (!this.trashStillHolds(ask)) return;
    const { slot, item, amount } = ask;
    if (amount === null) this.session.submit({ kind: 'discard', slot });
    else this.session.submit({ kind: 'discardSome', slot, item, count: amount });
  }

  private closeTrash(): void {
    this.hideTrash();
  }

  private hideTrash(): void {
    if (!this.trashOpen) return;
    this.trashOpen = null;
    this.trashConfirm.setVisible(false);
    this.syncFocus();
  }

  private trashStillHolds(ask: { slot: number; item: number; count: number }): boolean {
    const now = this.session.record.slots[ask.slot];
    return now?.item === ask.item && now.count === ask.count;
  }

  /** B and Start keep the items; the rest is the focus system (A clicks the focused button). */
  private onTrashPadFrame(frame: PadFrame, elapsedMs: number): void {
    if (frame.pressed.includes(PadButton.B) || frame.pressed.includes(PadButton.START)) {
      this.closeTrash();
      return;
    }
    this.focus.handle(frame, elapsedMs);
  }

  // --- guide panel (Guide 1a) -----------------------------------------------------------

  /** The heading of the ending's page: in the language of the page under it, not of the menus. */
  private storyName(): Shown {
    if (!this.story) return raw(this.meta?.name ?? '');
    const { en, de } = this.story.name;
    return tHelp({ en, de });
  }

  /** Whether the player is out of a fight: no damage lately, no hostile creature on them. */
  private guideCalmNow(): boolean {
    const aggroed = this.creatures
      .creatures()
      .some((c) => GUIDE_FIGHT_STATES.has(c.state) && speciesById(c.species)?.hostile === true);
    return guideCalm(this.nowMs(), this.lastHurtMs, aggroed);
  }

  /**
   * A page to show (a chapter opened, a world was created, the book is complete): it opens
   * when the game runs and the player is calm; meanwhile the notice line names it.
   */
  private requestGuide(target: GuideTarget): void {
    if (this.guideSuppressed || !this.meta) return;
    if (!guideContent(target, this.tables, this.storyName())) return;
    this.guideQueued = target;
    const text = newChapterText(target, this.tables);
    if (text !== null && !this.guideCalmNow()) this.progressQueue.push(text);
    this.tryOpenQueuedGuide();
  }

  private tryOpenQueuedGuide(): void {
    const target = this.guideQueued;
    if (!target || !this.meta || this.paused || this.overlayOpen || this.bench || this.death)
      return;
    if (this.journey) return;
    if (this.pauseScreen && this.screen !== 'play') return;
    if (!this.guideCalmNow()) return;
    this.guideQueued = null;
    this.openGuide(target, false);
    this.noteTold();
  }

  /**
   * Opens the page over the running game; the quest book opens it over the inventory
   * (`fromBook`). Nothing is paused.
   */
  private openGuide(target: GuideTarget, fromBook: boolean): void {
    if (!this.meta || this.bench || this.death) return;
    if (!fromBook && (this.paused || this.overlayOpen)) return;
    const content = guideContent(
      target,
      this.tables,
      this.storyName(),
      target.kind === 'chapter' && target.finished === true,
    );
    if (!content) return;
    this.guidePanel.show(content);
    this.guideOpen = target;
    this.guideFromBook = fromBook;
    this.touch?.tracker.reset();
    this.input.reset();
    this.guidePanel.setVisible(true);
    this.hud.setVisible(false);
    this.updateTouchCover();
    this.syncFocus();
    if (!fromBook && this.pauseScreen && this.mode === 'mouse' && document.pointerLockElement) {
      document.exitPointerLock();
    }
  }

  /** Closes the guide panel and goes on playing (the mouse as after the sign panel). */
  private closeGuide(): void {
    if (!this.guideOpen) return;
    const fromBook = this.guideFromBook;
    this.hideGuide();
    if (fromBook || !this.pauseScreen || this.mode !== 'mouse' || this.padActive) return;
    this.requestPointerLock();
    window.setTimeout(() => this.pauseWithoutPointerLock(), POINTER_LOCK_WAIT_MS);
  }

  private hideGuide(): void {
    if (!this.guideOpen) return;
    this.guideOpen = null;
    if (!this.paused && !this.inventoryOpen && !this.chestOpen) this.hud.setVisible(true);
    this.guidePanel.setVisible(false);
    this.updateTouchCover();
    this.syncFocus();
  }

  /** The controller on the guide panel: B, Y and Start close it (Start also pauses). */
  private onGuidePadFrame(frame: PadFrame, elapsedMs: number): void {
    const pressed = frame.pressed;
    if (pressed.includes(PadButton.START)) {
      this.closeGuide();
      if (this.pauseScreen) this.setPaused(true);
      return;
    }
    if (pressed.includes(PadButton.B) || pressed.includes(PadButton.Y)) {
      this.closeGuide();
      return;
    }
    this.focus.handle(frame, elapsedMs);
  }

  /** Each step: the panel closes when the eye is out of reach of the sign. */
  private checkSignOpen(): void {
    if (this.signOpen && !this.eyeReaches(this.signOpen)) this.closeSign();
  }

  private eyeReaches(c: { x: number; y: number; z: number }): boolean {
    const p = this.player;
    const dx = c.x + 0.5 - p.x;
    const dy = c.y + 0.5 - (p.y + PLAYER_EYE_HEIGHT);
    const dz = c.z + 0.5 - p.z;
    const limit = REACH + REACH_TOLERANCE;
    return dx * dx + dy * dy + dz * dz <= limit * limit;
  }

  /** The controller on the sign panel: B and Y close, Start closes and pauses, A "Close". */
  private onSignPadFrame(frame: PadFrame, elapsedMs: number): void {
    const pressed = frame.pressed;
    if (pressed.includes(PadButton.START)) {
      this.closeSign();
      if (this.pauseScreen) this.setPaused(true);
      return;
    }
    if (pressed.includes(PadButton.B) || pressed.includes(PadButton.Y)) {
      this.closeSign();
      return;
    }
    this.focus.handle(frame, elapsedMs);
  }

  /** The controller on the chest screen: Y closes, Start closes and pauses, B, X quick moves. */
  private onChestPadFrame(frame: PadFrame, elapsedMs: number): void {
    const pressed = frame.pressed;
    if (pressed.includes(PadButton.START)) {
      this.closeChest();
      if (this.pauseScreen) this.setPaused(true);
      return;
    }
    if (pressed.includes(PadButton.Y)) {
      this.closeChest();
      return;
    }
    if (pressed.includes(PadButton.B)) {
      this.chestBack();
      if (!this.chestOpen) return;
    }
    if (pressed.includes(PadButton.X)) this.chestScreen.quickMoveAt(this.focus.focusedElement);
    const rest = pressed.filter(
      (b) => b !== PadButton.B && b !== PadButton.START && b !== PadButton.X,
    );
    this.focus.handle(
      rest.length === pressed.length ? frame : { ...frame, pressed: rest },
      elapsedMs,
    );
  }

  /** Mouse mode is played with a captured mouse; without it the pause menu shows. */
  private pauseWithoutPointerLock(): void {
    if (this.mode !== 'mouse' || this.overlayOpen || this.paused || !this.meta) return;
    if (!this.input.pointerLocked && !this.padActive) this.setPaused(true);
  }

  private onActionResult(action: Action, result: ActionResult): void {
    this.lastResult = result;
    // A malformed value is refused and reported as it came: it may not be an object.
    if (!result.ok && (typeof action !== 'object' || action === null)) return;
    // An accepted `openChest` opens the screen, whoever submitted it (the place input, or
    // the test API).
    if (action.kind === 'openChest') {
      this.chestPending = null;
      if (result.ok) this.openChestScreen({ x: action.x, y: action.y, z: action.z });
    }
    if (action.kind === 'hurt') this.onHurtResult(action.cause, result);
    if (action.kind === 'startBreak' || action.kind === 'break') this.breakInFlight = false;
    // A `break` the host found too early (its clock against the screen's): start over.
    if (action.kind === 'break' && !result.ok && result.reason === 'early') {
      this.breakActive = false;
    }
    if (action.kind === 'startBreak') {
      // The break runs from now on, or it does not start at all.
      this.breakActive = result.ok;
    }
    if ((action.kind === 'startBreak' || action.kind === 'break') && !result.ok) {
      const chest = this.world.getBlock(action.x, action.y, action.z) === Block.CHEST;
      if (result.reason === 'full') {
        this.fullUntilMs = this.nowMs() + NOTICE_MS;
        this.fullText = chest ? tHelp(TEXT_CHEST_FULL) : tHelp(INVENTORY_FULL);
      }
      if (result.reason === 'notEmpty') this.notEmptyUntilMs = this.nowMs() + NOTICE_MS;
    }
    if (action.kind === 'eat' && result.ok && this.healthShown()) this.noteEatAccepted(action.item);
    if (action.kind === 'eat' && !result.ok && result.reason === 'healthy') {
      this.notHurtUntilMs = this.nowMs() + NOTICE_MS;
    }
    if (action.kind === 'rest') {
      this.onRestResult(result);
      if (result.ok && action.bind) this.openRoad(action);
    }
    if (action.kind === 'travel' && !result.ok) {
      const why = ROAD_REFUSALS[result.reason];
      if (why) this.sayCamp(tHelp(why));
    }
    // Food that stayed behind of an accepted action is told by the session (`food.left`).
    if (!result.ok && result.reason === 'food') this.onTell(['food.left']);
    // Balance 1a: the arena's readout counts the hits that landed.
    if (action.kind === 'hit' && result.ok) this.labHits++;
    if (action.kind === 'hit' && result.ok && result.creature) this.noteOwnHit(result.creature);
    // A kill whose drops did not all fit (Phase 9 part C): the rest is lost.
    if (action.kind === 'hit' && result.ok && result.lost) {
      this.fullUntilMs = this.nowMs() + NOTICE_MS;
      this.fullText = tHelp(INVENTORY_FULL);
    }
    if (
      (action.kind === 'place' || action.kind === 'startBreak' || action.kind === 'break') &&
      !result.ok &&
      result.reason === 'protected'
    ) {
      this.protectedUntilMs = this.nowMs() + NOTICE_MS;
      const wantsLog = action.kind === 'place' && this.takesLog([action.x, action.y, action.z]);
      this.protectedText = wantsLog ? TEXT_HOLD_LOG : TEXT_PROTECTED;
    }
    if (action.kind === 'place' && !result.ok && result.reason === 'support') {
      this.supportUntilMs = this.nowMs() + NOTICE_MS;
    }
    if (action.kind === 'craft' && !result.ok && result.reason === 'locked') {
      this.lockedUntilMs = this.nowMs() + NOTICE_MS;
      this.lockedText = lockedText(action.recipe, this.tables);
    }
    // A recipe that cannot be made any more ends the hold on its button.
    if (action.kind === 'craft' && !result.ok && this.craftHold) {
      this.suppressCraftClick = this.craftHold.repeats > 0;
      this.craftHold = null;
    }
    if (!result.ok) return;
    // Story 3 A3: the session says where the journey ended; the screen moves itself, as after a death.
    if (result.travel) this.startJourney(result.travel);
    if (action.kind === 'selectSlot') this.hud.setSelected(this.selectedSlot, true);
    if (action.kind === 'break') this.breakActive = false;
    for (const notice of result.notices) this.showPickup(notice.item, notice.count);
  }

  /** Camp 1b: what using a campfire says. A rest that skips the night says it in `onTime`. */
  private onRestResult(result: ActionResult): void {
    if (!result.ok) {
      if (result.reason === 'locked') this.sayCamp(tHelp(TEXT_REST_LOCKED));
      return;
    }
    // Trial 1c: with the story's fuel in the hand the session tells what the fire did.
    if (result.fire || result.rest === 'dark' || result.rest === 'cold') return;
    const says = this.story?.rules?.sleep?.says;
    if (result.rest === 'danger') this.sayCamp(tHelp(says?.danger ?? TEXT_REST_DANGER));
    // Story 3 H13: who rests too early is told each time why nothing happens.
    else if (result.rest === 'day' && says?.day) this.sayCamp(tHelp(says.day));
    // A rest that went on says so itself (the night skip, or the room's rest line).
    else if (result.player !== null && result.rest !== 'resting')
      this.sayCamp(tHelp(TEXT_RESPAWN_SET));
  }

  /**
   * Words of the session for this player alone (`src/story/tells.ts`): on the message line
   * (over an open chest or inventory on the progress notice), on the notice line, or kept for
   * the waking of the death they belong to.
   */
  private onTell(codes: readonly TellCode[]): void {
    const atWaking = codes.filter((code) => isWakingPlace(tellOf(code).place));
    if (atWaking.length > 0 && this.death) this.death.tells = atWaking;
    for (const code of codes) {
      const { place, text } = tellOf(code);
      const words = isWakingPlace(place)
        ? undefined
        : text(this.story?.rules, this.story?.locks, this.story?.fireRoad);
      if (!words) continue;
      const shown = tHelp(words);
      if (place === 'notice') this.padNotice.show(shown, this.nowMs(), STORY_NOTICE_MS);
      else if (!this.overlayOpen) this.sayCamp(shown);
      else if (this.progressShown?.text !== shown && !this.progressQueue.includes(shown)) {
        this.progressQueue.push(shown);
      }
    }
  }

  private sayCamp(text: Shown): void {
    this.campText = text;
    this.campUntilMs = this.nowMs() + NOTICE_MS;
  }

  /** The session skipped the night (Camp 1b): the clock jumps and the screen fades. */
  private onNightSkipped(time: number): void {
    this.time = wrapTime(time);
    if (!this.journey) this.hurtEffects.fade(REST_FADE_MS);
    // Story 3 H4: the sleep that ended at midnight has a notice of its own.
    if (!isNight(this.time)) this.sayCamp(tHelp(TEXT_RESTED));
    this.markMetaDirty();
  }

  /**
   * Polish 3, each simulation step: the look pick for the target frame (the view ray up to
   * `TARGET_FRAME_RANGE`, stopped by the first solid block), the frame's choice, and the
   * floating numbers' ends. Only while the hearts show, the HUD shows and the player lives.
   */
  private stepReadout(): void {
    const now = this.nowMs();
    if (!this.readoutShown()) {
      this.hideReadout();
      return;
    }
    const p = this.player;
    const dir = this.readoutDir;
    const c = Math.cos(p.pitch);
    // As `viewDirection`, without its array.
    dir[0] = -Math.sin(p.yaw) * c;
    dir[1] = Math.sin(p.pitch);
    dir[2] = -Math.cos(p.yaw) * c;
    const eyeHeight = eyeY(p);
    const range = solidDistance(
      this.getBlockAt,
      p.x,
      eyeHeight,
      p.z,
      dir[0],
      dir[1],
      dir[2],
      TARGET_FRAME_RANGE,
    );
    const eye = this.readoutEye;
    eye.x = p.x;
    eye.y = eyeHeight;
    eye.z = p.z;
    const looked = this.creatures.pick(
      eye,
      dir,
      range,
      pickMarginOf(this.mode === 'touch' || this.padActive),
    );
    this.targetFrameUi.show(
      this.targetFrame.step(now, looked ? looked.id : null, this.frameLookup),
    );
    this.floatNumbers.expire(now, this.endFloatNumber);
  }

  /** The frame forgets its creature and hides; the numbers end (each write only once). */
  private hideReadout(): void {
    this.targetFrame.reset();
    this.targetFrameUi.show(null);
    this.floatNumbers.clear(this.endFloatNumber);
  }

  /** The readout shows: hearts on (Adventure, health on), a world, the HUD shown, alive. */
  private readoutShown(): boolean {
    return this.healthShown() && this.meta !== null && this.hud.visible && this.death === null;
  }

  /**
   * Polish 3: this player's accepted hit (alone, the host's own, a guest's own result):
   * the frame remembers the creature, a "-N" rises at its drawn head.
   */
  private noteOwnHit(hit: { id: number; damage: number; killed: boolean }): void {
    if (!this.readoutShown()) return;
    const now = this.nowMs();
    this.targetFrame.noteHit(hit.id, now);
    this.targetFrameUi.show(this.targetFrame.step(now, null, this.frameLookup));
    const at = this.creatures.drawnAt(hit.id);
    if (!at) return;
    const place = this.projectedAt;
    // Through the view as it is now: the last drawn frame may predate a turn (the view's
    // yaw and pitch are drawn unsmoothed, so the next frame sets the same).
    const p = this.player;
    this.renderer.setCamera({ x: p.x, y: p.y, z: p.z, yaw: p.yaw, pitch: p.pitch });
    if (!this.renderer.projectToScreen(at.x, at.y + at.height, at.z, place)) return;
    const kind = hit.killed ? 'kill' : 'hit';
    const text = raw(`-${hit.damage}`);
    const slot = this.floatNumbers.add(text, kind, place.x, place.y, now);
    this.floatNumbersUi.start(slot, text, kind, place.x, place.y);
  }

  /** "+1 Stone"; another pickup of the same item while it shows counts up. */
  private showPickup(item: number, count: number): void {
    const now = this.nowMs();
    const shown = this.pickup;
    const total =
      shown && shown.item === item && now <= shown.untilMs ? shown.count + count : count;
    this.pickup = { item, count: total, untilMs: now + NOTICE_MS };
  }

  start(): void {
    this.lastFrameMs = performance.now();
    requestAnimationFrame((ms) => this.frame(ms));
  }

  /**
   * Switches between mouse mode and touch mode. Touch mode has the on-screen controls,
   * no pointer lock, a lower pixel ratio and its own default render distance.
   */
  private setMode(mode: InputMode): void {
    this.mode = mode;
    const touch = mode === 'touch';
    this.radar.circle.setTouch(touch);
    this.root.classList.toggle('touch-mode', touch);
    this.input.setMouseEnabled(!touch);
    if (touch && !this.touch) {
      this.touchHud = new TouchHud(this.root, this.hud.element);
      this.touchHud.setFlyAvailable(this.gameMode === 'creative');
      this.touchHud.setVisible(!this.paused);
      this.updateTouchCover();
      this.touch = new TouchControls({
        root: this.root,
        sink: this.input,
        isActive: () => !this.paused && !this.overlayOpen && !this.bench,
      });
    } else if (!touch) {
      this.touch?.dispose();
      this.touch = null;
      this.touchHud?.remove();
      this.touchHud = null;
    }
    this.pauseScreen?.setMode(mode);
    this.worldMenu?.setMode(mode);
    if (!this.params.test) {
      const cap = touch ? TOUCH_PIXEL_RATIO_MAX : PIXEL_RATIO_MAX;
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, cap));
      if (!hasStoredSettings(browserStorage())) {
        // Nothing was chosen yet: use the mode's default without storing it.
        const renderDistance = touch
          ? TOUCH_RENDER_DISTANCE_DEFAULT
          : DEFAULT_SETTINGS.renderDistance;
        this.useSettings({ ...this.settings, renderDistance });
        this.pauseScreen?.setSettings(this.settings);
      }
    }
    this.resize();
  }

  /**
   * The play button was activated. In mouse mode the browser is asked to capture the
   * mouse and the game resumes once the lock is granted; in touch mode it resumes at once.
   */
  private requestPlay(via: InputMode | null): void {
    if (!this.meta) return;
    this.pauseScreen?.setHint('');
    if (via) this.setPadActive(false);
    // `touch=1` pins touch mode; otherwise the way the button was pressed decides.
    if (via && via !== this.mode && !this.params.touch) this.setMode(via);
    if (this.mode === 'touch') {
      this.enterFullscreen();
      if (!this.isPortrait()) this.setPaused(false);
      return;
    }
    // The controller plays without capturing the mouse.
    if (this.padActive) this.setPaused(false);
    else this.requestPointerLock();
  }

  /**
   * Touch mode: a tap on a play or continue button also enters fullscreen, where the
   * browser has it (not on iPhones). Must run inside the tap's event handler. A refusal
   * is silent; the fullscreen button of the menu stays for a deliberate try.
   */
  private enterFullscreen(): void {
    if (this.fullscreenDeclined || document.fullscreenElement) return;
    const root = document.documentElement as HTMLElement & {
      requestFullscreen?: () => Promise<void> | undefined;
    };
    if (typeof root.requestFullscreen !== 'function') return;
    try {
      root.requestFullscreen()?.catch(() => {});
    } catch {
      // Some browsers throw instead of rejecting.
    }
  }

  private requestPointerLock(): void {
    this.lockUnwanted = false;
    try {
      // Older browsers return nothing, newer ones a promise that rejects on failure.
      const result = this.renderer.canvas.requestPointerLock() as Promise<void> | undefined;
      result?.catch(() => this.onPointerLockError());
    } catch {
      this.onPointerLockError();
    }
  }

  private onPointerLockChange(): void {
    if (this.mode === 'touch' || this.benchPhase || this.padActive) return;
    // While a world is still being opened, `startWorld` looks at the lock when it is there.
    if (!this.meta) {
      if (this.lockUnwanted && document.pointerLockElement) document.exitPointerLock();
      return;
    }
    // The inventory and the chest set the mouse free without pausing.
    if (this.overlayOpen) return;
    this.setPaused(!this.input.pointerLocked);
  }

  /**
   * The world did not open: releases the mouse, also when the browser grants the capture the
   * click asked for only after the refusal (a world open in another tab answers quickly).
   */
  private dropUnwantedLock(): void {
    this.lockUnwanted = true;
    if (document.pointerLockElement) document.exitPointerLock();
  }

  private onPointerLockError(): void {
    // Browsers refuse to lock again for a moment after Esc; a second click works.
    this.pauseScreen?.setHint(
      t({
        en: 'The browser did not capture the mouse yet. Please click again.',
        de: 'Der Browser hat die Maus noch nicht gefangen. Bitte klicke noch einmal.',
      }),
    );
    this.pauseWithoutPointerLock();
  }

  private setPaused(paused: boolean): void {
    this.paused = paused;
    if (this.pauseScreen) {
      this.showScreen(paused ? 'pause' : 'play');
    } else {
      this.hud.setVisible(!paused);
      this.touchHud?.setVisible(!paused);
    }
    if (paused) {
      // A menu over the game closes the inventory, the chest, a sign and the dev tools.
      this.hideInventory();
      this.hideChest();
      this.hideSign();
      this.hideRoad();
      this.hideDevTools();
      this.touch?.tracker.reset();
      this.input.reset();
      void this.saveNow();
    } else {
      this.pauseScreen?.setResumeMode();
      // Do not let the time spent paused turn into a burst of simulation steps.
      this.accumulator = 0;
      this.lastFrameMs = performance.now();
    }
  }

  /** Applies settings live and stores them. */
  private applySettings(settings: Settings): void {
    this.useSettings(settings);
    this.worldMenu?.setDevTools(settings.devTools);
    saveSettings(browserStorage(), settings);
  }

  /** Language 1b: every screen is built in one language, so the page starts again in the other. */
  private changeLanguage(choice: LanguageChoice): void {
    this.applySettings({ ...this.settings, ...choice });
    const href = withLanguage(window.location.href, choice);
    // The same address is loaded again by `reload` alone (a `replace` to an address with a `#` is not).
    if (href === window.location.href) window.location.reload();
    else window.location.replace(href);
  }

  private useSettings(settings: Settings): void {
    this.settings = settings;
    this.renderer.setFov(settings.fov);
    this.renderer.setBrightness(settings.brightness);
    this.renderer.setRenderDistance(settings.renderDistance);
    this.chunkManager.setRadius(settings.renderDistance);
    this.gamepad.setLook(settings.padSensitivity, settings.padInvertY);
    // Takes effect at once; physics only tests the cells the player newly enters.
    this.movement.collideLeaves = settings.collideLeaves;
    if (this.radar.circle.size !== this.radar.circle.sizeFor(settings.radarSize)) {
      this.radar.circle.setSize(settings.radarSize);
      this.radar.invalidate();
    }
    if (!this.chunksIdle()) this.framesSinceIdle = 0;
  }

  private movementOf(world: World): MovementWorld {
    const movement = new MovementWorld(world);
    movement.collideLeaves = this.settings.collideLeaves;
    return movement;
  }

  private setDebugVisible(visible: boolean): void {
    this.debug.setVisible(visible);
    this.pauseScreen?.setDebugChecked(visible);
  }

  /** Touch mode is played in landscape only. Test mode has a fixed view and no menu. */
  private isPortrait(): boolean {
    return this.mode === 'touch' && !this.params.test && window.innerHeight > window.innerWidth;
  }

  /** Shows the rotate hint while the device is upright and pauses the game for it. */
  private updateOrientation(): void {
    // Entering or leaving fullscreen can report odd sizes for a moment; the view is
    // looked at again when it has settled.
    const portrait = this.isPortrait() && performance.now() >= this.orientationQuietUntil;
    this.touchHud?.setRotateVisible(portrait);
    // A run of the performance test is thrown away instead of paused.
    if (portrait && this.bench) this.interruptBench('portrait');
    else if (portrait && !this.paused) this.setPaused(true);
  }

  /**
   * On touch: from one gap below the bag button down to 4 px above the highest button on
   * the right (break, place, up, down); null while they are not laid out.
   */
  private touchCircleRoom(): number | null {
    const box = (name: string): DOMRect | null => {
      const node = this.root.querySelector(`.touch-${name}`);
      const rect = node?.getBoundingClientRect();
      return rect && rect.height > 0 ? rect : null;
    };
    const bag = box('bag');
    if (!bag) return null;
    let below = Infinity;
    for (const name of ['break', 'place', 'up', 'down']) {
      const rect = box(name);
      if (rect) below = Math.min(below, rect.top);
    }
    if (below === Infinity) return null;
    return below - 4 - (bag.bottom + TOUCH_CIRCLE_GAP_PX);
  }

  private resize(): void {
    this.updateOrientation();
    const circleSize = this.radar.circle.size;
    this.radar.circle.refit();
    if (this.radar.circle.size !== circleSize) this.radar.invalidate();
    if (this.params.test) {
      // Fixed logical resolution so screenshots do not depend on the window.
      this.root.style.width = `${TEST_VIEW_WIDTH}px`;
      this.root.style.height = `${TEST_VIEW_HEIGHT}px`;
      this.renderer.setSize(TEST_VIEW_WIDTH, TEST_VIEW_HEIGHT);
    } else {
      this.renderer.setSize(window.innerWidth, window.innerHeight);
    }
  }

  private frame(ms: number): void {
    requestAnimationFrame((next) => this.frame(next));
    if (this.framesSuspended) {
      // As in a hidden tab: nothing runs, and no burst of steps follows afterwards.
      this.lastFrameMs = ms;
      return;
    }
    // The time since the last frame, with the chunk work that was done since then.
    const frameMs = ms - this.lastFrameMs;
    if (this.meta) this.perf.record(ms, frameMs, this.chunkWorkMs);
    if (this.bench) this.benchFrame(ms, frameMs, this.chunkWorkMs);
    this.chunkWorkMs = 0;
    const elapsed = Math.max(0, Math.min((ms - this.lastFrameMs) / 1000, 0.25));
    this.lastFrameMs = ms;
    this.fpsFrames++;
    this.fpsTime += elapsed;
    if (this.fpsTime >= 0.5) {
      this.fps = this.fpsFrames / this.fpsTime;
      this.fpsFrames = 0;
      this.fpsTime = 0;
    }

    // The controller first: its input counts for this frame's steps and look.
    this.gamepad.poll(elapsed * 1000);

    // The room's sessions: messages that wait, poses, the time of day.
    this.mp.frame(this.mp.now());

    // In test mode the simulation only advances through `__mc.step()`. A shared world goes
    // on behind the pause menu (the player gets no input there).
    if (!this.params.test && (!this.paused || this.mp.active)) {
      this.accumulator += elapsed;
      let steps = 0;
      while (this.accumulator >= SIM_DT && steps < MAX_STEPS_PER_FRAME) {
        this.simulate();
        this.accumulator -= SIM_DT;
        steps++;
      }
      if (steps === MAX_STEPS_PER_FRAME) this.accumulator = 0;
    }
    const roomTime = this.mp.timeOfDay(this.mp.now());
    if (roomTime !== null) this.time = roomTime;

    if (this.journey) {
      // What the mouse, a finger or the stick did in the dark turns nothing afterwards.
      this.input.consumeLook();
      this.input.consumeTurn();
      this.touch?.tracker.consumeLook();
    } else if (!this.paused && !this.overlayOpen && !this.bench && !this.death) {
      const look = this.input.consumeLook();
      this.applyLookPixels(look.dx, look.dy);
      if (this.touch) {
        const drag = this.touch.tracker.consumeLook();
        this.applyTouchLook(drag.dx, drag.dy);
      }
      const turn = this.input.consumeTurn();
      if (turn.yaw !== 0 || turn.pitch !== 0) {
        applyLook(this.player, turn.yaw, turn.pitch);
        this.markMetaDirty();
      }
    }

    if (this.meta) this.updateChunks();
    this.autosave.tick(performance.now());
    this.refreshRoomList(performance.now());
    if (this.screen === 'pause') {
      this.updateRoomPanel();
      this.pauseScreen?.setSaveState(
        this.currentSaveProblem() ??
          (this.autosave.dirty
            ? t({ en: 'Saving…', de: 'Speichert …' })
            : t({ en: 'Saved', de: 'Gespeichert' })),
      );
    }
    this.hud.setSaveWarning(this.meta ? this.currentSaveProblem() : null);
    this.draw(this.params.test ? 1 : this.accumulator / SIM_DT);
    // The focus frame follows its element (lists reorder, content scrolls).
    this.focus.update();
    this.backGuard?.update();

    if (this.journey) this.stepJourney();
    if (this.chunksIdle() && !this.journey) {
      this.framesSinceIdle++;
      const waiters = this.idleWaiters;
      this.idleWaiters = [];
      for (const resolve of waiters) resolve();
    } else {
      this.framesSinceIdle = 0;
    }
  }

  /** One fixed simulation step. */
  private simulate(): void {
    // A performance test sets the input of this step and submits its action.
    this.bench?.runner.step();
    this.rememberPosition();
    if (this.death || this.journey) {
      // The death overlay: no movement until the respawn; a journey: until the picture returns.
      this.player.vx = 0;
      this.player.vy = 0;
      this.player.vz = 0;
    } else {
      stepPlayer(this.player, this.readMoveInput(), this.movement, SIM_DT);
      if (this.player.y < VOID_Y && this.healthActive()) this.fallOutOfWorld();
      else if (respawnIfFallen(this.player, this.spawnPosition())) this.rememberPosition();
    }
    // Creatures move after the player (every third step, Phase 9 part A1).
    // Hostile creatures go for the player while health is on and it is alive (Phase 9D).
    this.creatures.setTime(this.time);
    const target = this.healthShown() && !this.death && !this.journey;
    this.creatures.step(this.player, target, this.creatureStrike);
    this.stepReadout();
    if (this.lab) {
      this.labTools.noteFight({
        nowMs: this.simSteps * SIM_DT * 1000,
        targeted: this.creatures.targetsPlayer(),
        health: this.session.record.health,
        dead: this.death !== null,
        hits: this.labHits,
        dodged: this.creatures.missedStrikes(),
      });
    }
    // The reach tasks of the book read the feet (single-player; returns at once otherwise).
    (this.session as GameSession).notePose?.(this.player.y);
    // The story's triggers read the feet and the time of day (Kit 1a, story worlds only).
    (this.session as GameSession).noteStory?.({
      feet: this.player,
      time: this.time,
      dead: this.death !== null,
    });
    if (this.updatedFrom !== null) this.tellNews(this.updatedFrom);
    this.noteProtectedArea();
    this.refreshGuideLine();
    this.labTools.refreshStory();
    if (this.zoneOutlinesOn) this.refreshZoneOutlines();
    // The step is over: actions of this step carry its end time.
    this.simSteps++;
    this.stepHealth();
    if (!this.death && !this.journey) this.repeatHeldAction();
    this.continueCrafting();
    if (this.splitOpen) this.splitPicker.step(SIM_DT);
    if (this.chestOpen) this.chestScreen.tick();
    else if (this.inventoryOpen) this.inventoryScreen.tick();
    this.checkChestOpen();
    this.checkSignOpen();
    this.checkRoadOpen();
    if (this.guideQueued) this.tryOpenQueuedGuide();
    if (this.progressShown || this.progressQueue.length > 0) this.advanceProgressNotice();
    // Pose and time of day are part of the world's record.
    this.markMetaDirty();
    // The clock of a performance test stands still.
    this.time = advanceTime(this.time, SIM_DT, this.params.freeze || this.bench !== null);
    this.stepRadar();
  }

  /**
   * The radar is open to the player: always in Creative, in Adventure once its task is done
   * (Phase 8 part B1).
   */
  private radarUnlocked(): boolean {
    return (
      this.gameMode === 'creative' ||
      featureUnlocked('radar', this.session.record, this.progress, this.tables)
    );
  }

  /**
   * The circle shows: playing with the radar unlocked and switched on. Test mode's Creative
   * worlds show it only with `radar=1`, so the many Creative pictures and tests stay as
   * they were.
   */
  private radarCircleWanted(): boolean {
    if (this.bench) return this.bench.runner.showsRadar;
    if (this.params.test && this.gameMode === 'creative' && !this.params.radar) return false;
    return (
      this.isPlaying() && this.screen === 'play' && this.settings.radar && this.radarUnlocked()
    );
  }

  /**
   * The Map tab (Phase 8 part B1): while it is open its locked text or, unlocked, the
   * radar draws on it; its background cache goes when it closes.
   */
  private syncMapTab(): void {
    if (this.bench?.runner.wideRadar) {
      const bench = this.benchMapTab();
      bench.setWorld(this.world);
      if (this.mapSurface !== bench) {
        this.mapSurface = bench;
        this.radar.setMap(bench);
      }
      return;
    }
    if (this.benchMap && this.mapSurface === this.benchMap) this.benchMap.clear();
    const map = this.inventoryScreen.map;
    const open = this.inventoryOpen && this.inventoryScreen.currentTab === 'map';
    const unlocked = this.radarUnlocked();
    if (open) map.setLocked(!unlocked, featureLockText('radar', this.tables));
    const surface = open && unlocked ? map : null;
    if (surface) map.setWorld(this.world);
    if (surface === this.mapSurface) return;
    this.mapSurface = surface;
    if (!surface) map.clear();
    this.radar.setMap(surface);
  }

  /**
   * The off-screen Map tab of the bench scenario `radarWide` (Map 1a), made on first use:
   * the same drawing as the real tab into a detached element of a fixed size.
   */
  private benchMapTab(): MapTab {
    if (!this.benchMap) {
      this.benchMap = new MapTab(document.createElement('div'));
      this.benchMap.fixedSize = BENCH_RADAR_MAP_PX;
      this.benchMap.setLocked(false, '');
    }
    return this.benchMap;
  }

  private stepRadar(): void {
    this.syncMapTab();
    this.mapSeen ??= { progress: this.progress, record: this.session.record };
    const active = this.radarUnlocked() && this.settings.radar;
    if (active !== this.radarActive) {
      this.radarActive = active;
      this.radar.invalidate();
    }
    const p = this.player;
    const wide = this.bench?.runner.wideRadar ?? false;
    const context = this.mapContext();
    this.radar.step({
      world: this.world,
      x: p.x,
      y: p.y,
      z: p.z,
      yaw: p.yaw,
      step: this.simSteps,
      circle: this.radarCircleWanted(),
      context,
      toggles: this.settings.mapLayers,
      dev: wide ? BENCH_MAP_DEV : this.lab ? this.mapDev : NO_DEV,
      focus: this.radarFocusKey,
      circleZoom: wide ? CIRCLE_ZOOM_RADII.length - 1 : this.settings.circleZoom,
      mapZoom: wide ? MAP_ZOOM_RADII.length - 1 : this.settings.mapZoom,
      symbolSize: this.settings.mapSymbolSize,
      players: this.radarPlayers(),
      respawn: this.session.record.respawn,
      ...storyMap(this.story, this.story ? layoutOf(this.story) : null, context),
    });
  }

  /**
   * The other members of a room at the poses their figures are drawn with (Map 1b): the
   * roster's interpolated poses at the overlay's clock (`updateFigures`), in look colours.
   */
  private radarPlayers(): RadarPlayer[] {
    const sim = this.simRoom;
    const roster = sim?.roster ?? this.mp.host?.roster ?? this.mp.client?.roster ?? null;
    if (!roster) return [];
    const now = sim ? sim.nowMs : this.mp.now();
    const out: RadarPlayer[] = [];
    for (const p of roster.list()) {
      const pose = p.poses.sample(now);
      if (!pose) continue;
      const [r, g, b] = lookById(p.look).top;
      out.push({ name: p.name, colour: (r << 16) | (g << 8) | b, ...pose });
    }
    return out;
  }

  /**
   * What the map's reveal rules look at (Map 1a): the book and the record (Adventure), the
   * tracked task, the generator, the player's ring around the spawn and the room.
   */
  /** Map 1b: the tracked task's map target, cached per feet square. */
  private readonly targetCache = new TargetCache();

  private targetExtras(tracked: Task | null): TargetExtras {
    return { storyCamps: this.storyCampsHeld, sockets: this.socketsOf(this.targetTaskOf(tracked)) };
  }

  private mapContext(): MapContext {
    const p = this.player;
    const record = this.session.record;
    const gathering = this.gameMode === 'gathering';
    const tracked = this.trackedNow();
    return {
      progress: gathering ? this.progress : null,
      tables: this.tables,
      record,
      tracked,
      // Map 1b: the tracked task's target, found again only past a 16-block square.
      target: this.targetCache.get(
        this.targetTaskOf(tracked),
        p,
        campPlanner(this.world.seed, this.world.gen),
        this.targetExtras(tracked),
      ),
      mode: this.gameMode,
      gen: this.world.gen.version,
      feet: { x: p.x, y: p.y, z: p.z },
      playerRing: ringOf(Math.hypot(p.x - this.spawn.x, p.z - this.spawn.z)),
      spawn: { x: this.spawn.x, z: this.spawn.z },
      inRoom: this.mp.active,
      inventory: record.slots,
      flags: this.flags,
      time: this.time,
      areas: this.storyAreas ?? NO_AREAS,
    };
  }

  /** Changes the map settings (zoom, toggles) and stores them, like the settings page. */
  private changeMapSettings(patch: Partial<Settings>): void {
    this.applySettings({ ...this.settings, ...patch });
    this.pauseScreen?.setSettings(this.settings);
  }

  /** The Map tab's zoom one level out (+1) or in (−1), within the levels. */
  private zoomMap(delta: number): void {
    const next = Math.max(0, Math.min(MAP_ZOOM_RADII.length - 1, this.settings.mapZoom + delta));
    if (next !== this.settings.mapZoom) this.changeMapSettings({ mapZoom: next });
  }

  /** The circle's zoom cycles 32 → 48 → 96 → 32 (the key labelled Z, D-pad up). */
  private cycleCircleZoom(): void {
    this.changeMapSettings({
      circleZoom: (this.settings.circleZoom + 1) % CIRCLE_ZOOM_RADII.length,
    });
  }

  /** A legend row: the layer's toggle flips; only differences from its default are kept. */
  private toggleMapLayer(key: string, on?: boolean): void {
    const layer = layerByKey(key);
    if (!layer) return;
    const now = this.settings.mapLayers[key] ?? layer.default;
    const want = on ?? !now;
    const mapLayers = { ...this.settings.mapLayers };
    if (want === layer.default) delete mapLayers[key];
    else mapLayers[key] = want;
    this.changeMapSettings({ mapLayers });
  }

  /** Opens the inventory on the Map tab (`KeyM`, pad Select, a tap on the circle). */
  private openMap(): void {
    if (!this.inventoryOpen) this.openInventory();
    if (!this.inventoryOpen) return;
    this.inventoryScreen.setTab('map');
    this.syncMapTab();
    this.syncFocus();
  }

  /**
   * Holding a mouse button repeats its action at a fixed interval. In Gathering only
   * placing repeats; a held break button works on one block for its break time.
   */
  private repeatHeldAction(): void {
    this.stepEating();
    this.stepAttackBuffer();
    if (this.input.isHeld('break') && this.attack(false)) {
      this.repeatTimer = 0;
      return;
    }
    const timed = this.gameMode === 'gathering';
    if (timed) this.continueBreak();
    const breaking = !timed && this.input.isHeld('break');
    const placing = this.input.isHeld('place');
    if (!placing) this.fireUsed = false;
    if (!breaking && (!placing || this.fireUsed)) {
      this.repeatTimer = 0;
      return;
    }
    this.repeatTimer += SIM_DT;
    // The small tolerance keeps 15 steps of 1/60 s from falling just short of 250 ms.
    if (this.repeatTimer < ACTION_REPEAT_MS / 1000 - 1e-9) return;
    this.repeatTimer = 0;
    if (breaking) this.breakTarget();
    else this.placeAtTarget();
  }

  /**
   * Gathering: one step of a timed break. A press on a block submits `startBreak`;
   * looking at another block, or pressing again after a release, starts over; when the
   * block's time is up `break` follows, and holding on starts the next block.
   */
  private continueBreak(): void {
    if (!this.input.isHeld('break')) {
      this.breakActive = false;
      return;
    }
    this.updateTarget();
    const t = this.target;
    if (!t) {
      this.breakActive = false;
      return;
    }
    // Waiting for the session's answer to the last `startBreak` or `break`.
    if (this.breakInFlight) return;
    const started = this.session.record.breaking;
    const same = started && started.x === t.x && started.y === t.y && started.z === t.z;
    if (!this.breakActive || !started || !same) {
      this.breakActive = false;
      this.submitBreak({ kind: 'startBreak', x: t.x, y: t.y, z: t.z });
      // A block without break time (the torch) comes off in the step of its start, once
      // the session has accepted it; a session that answers later gets the next step.
      // An unbreakable block that was accepted is a hand lamp (Story 3 H5): no time either.
      if (!this.breakActive || (breakTimeMs(t.id, heldItem(this.session.record)) ?? 0) !== 0) {
        return;
      }
      this.submitBreak({ kind: 'break', x: t.x, y: t.y, z: t.z });
      this.updateTarget();
      return;
    }
    const required = breakTimeMs(t.id, heldItem(this.session.record)) ?? 0;
    // The tolerance keeps 36 steps of 1/60 s from falling just short of 600 ms.
    if (this.nowMs() - started.startMs < required - 1e-6) return;
    this.submitBreak({ kind: 'break', x: t.x, y: t.y, z: t.z });
    this.updateTarget();
  }

  /** A `startBreak` or `break` of the held button; nothing more until it is answered. */
  private submitBreak(action: Action): void {
    this.breakInFlight = true;
    this.session.submit(action);
  }

  /** The timed break on screen, or null while none runs. */
  private breakView(): BreakView | null {
    const started = this.session.record.breaking;
    const t = this.target;
    if (!this.breakActive || !started || !t || !this.input.isHeld('break')) return null;
    if (started.x !== t.x || started.y !== t.y || started.z !== t.z) return null;
    const required = breakTimeMs(t.id, heldItem(this.session.record)) ?? 0;
    const elapsed = this.nowMs() - started.startMs;
    const progress = required > 0 ? Math.max(0, Math.min(1, (elapsed + 1e-6) / required)) : 1;
    return { x: started.x, y: started.y, z: started.z, progress };
  }

  /** What the use input does to a campfire: rest, or (Trial 1c) feed it with the fuel in hand. */
  private campfireVerb(): UseVerb {
    const fuel = this.story?.rules?.fire?.fuel;
    return fuel !== undefined && heldItem(this.session.record) === fuel ? 'feed' : 'rest';
  }

  /** What the use input does to the aimed block itself; null: nothing, it places. */
  private useVerb(): UseVerb | null {
    const t = this.target;
    if (!t) return null;
    if (t.id === Block.CAMPFIRE) return this.campfireVerb();
    if (t.id === Block.CHEST) return 'open';
    if (isSign(t.id)) return 'read';
    if (isLever(t.id)) return 'pull';
    // Story 3 A1: only the one with the key is shown what to do; a shut door says it when used.
    const lock = this.lockUse(t);
    if (lock) return 'item' in lock ? 'unlock' : null;
    // Story 3 H4: a cold bowl says what it wants, whatever is in the hand.
    return this.takesLog([t.x + t.face[0], t.y + t.face[1], t.z + t.face[2]]) ? 'log' : null;
  }

  /** Break progress, pickup notice and hints of the HUD. */
  private updateHudStatus(): void {
    const view = this.breakView();
    // Five stages of cracks over the break time.
    const stage = view ? Math.min(CRACK_STAGES - 1, Math.floor(view.progress * CRACK_STAGES)) : 0;
    this.renderer.setBreakOverlay(view, stage);
    this.hud.setBreakProgress(view ? view.progress : null);
    this.hud.setEatProgress(this.eatTimer.progress);
    this.hud.setOnCreature(this.creatureTarget !== null);
    this.hud.setAttackCooldown(this.attackCooldownFraction());
    const verb = this.useVerb();
    this.hud.setChestHint(verb ? this.useHintInput(view !== null) : null, verb ?? 'open');
    const now = this.nowMs();
    const pickup = this.pickup && now <= this.pickup.untilMs ? this.pickup : null;
    const padNotice = this.padNotice.at(now) ?? this.areaHint.at(now);
    this.hud.setNetNotices(this.mp.currentNotices());
    this.hud.setNotice(
      padNotice !== null
        ? padNotice
        : pickup
          ? raw(`+${pickup.count} ${itemLabel(pickup.item)}`)
          : null,
    );
    this.hud.setMessage(
      now <= this.fullUntilMs
        ? this.fullText
        : now <= this.notEmptyUntilMs
          ? tHelp(TEXT_CHEST_NOT_EMPTY)
          : now <= this.protectedUntilMs
            ? tHelp(this.protectedText)
            : now <= this.supportUntilMs
              ? tHelp(TEXT_NEEDS_SUPPORT)
              : now <= this.lockedUntilMs
                ? this.lockedText
                : now <= this.notHurtUntilMs
                  ? tHelp(NOT_HURT)
                  : now <= this.campUntilMs
                    ? this.campText
                    : this.toolHint(),
    );
    // Over the HUD and the open inventory; not over the pause menu or the world menu.
    const playing =
      (this.overlayOpen || !this.paused) && (!this.pauseScreen || this.screen === 'play');
    const noticeText = playing ? (this.progressShown?.text ?? null) : null;
    if (this.progressNotice.show(noticeText, this.overlayOpen)) {
      this.targetFrameUi.clearBelow(this.progressNotice.lowEdge);
    }
    const smelt = this.smeltView();
    this.inventoryScreen.setSmelting(smelt ? smelt.recipe : null, smelt ? smelt.progress : 0);
    this.updateHealthHud();
    // Polish 3: a pause stops the steps; the readout hides with the HUD at once.
    if (!this.readoutShown()) this.hideReadout();
  }

  // --- health (Phase 9 part B1) -----------------------------------------------------------

  /** The page and the world have health (Adventure, `health=on`, no performance test). */
  private healthShown(): boolean {
    return this.params.health && this.gameMode === 'gathering' && this.bench === null;
  }

  /**
   * The screen measures and reports (rooms too since 9B2: the host decides). Kept apart
   * from `healthShown` for the places that mean the measurements.
   */
  private healthActive(): boolean {
    return this.healthShown();
  }

  /** A loaded world: no fall, full breath, no overlay. */
  private resetHealthState(): void {
    this.fallTracker.reset();
    this.breath.reset();
    this.headUnder = false;
    this.death = null;
    this.voidPending = false;
    this.hurtEffects.setDeath(null);
  }

  /**
   * One step of the screen's measurements, after physics: a landing's drop and the breath
   * become `hurt` actions; regeneration runs on the simulation clock; the overlay ends.
   */
  private stepHealth(): void {
    if (!this.healthActive()) return;
    if (this.death) {
      if (this.nowMs() >= this.death.untilMs - 1e-6) this.respawn();
      return;
    }
    if (this.journey) {
      (this.session as GameSession).noteTime?.(this.nowMs());
      return;
    }
    const p = this.player;
    const drop = this.fallTracker.step(
      p.y,
      p.onGround,
      feetInWater(p.x, p.y, p.z, this.movement),
      p.mode === 'fly',
    );
    if (fallDamage(drop) > 0) {
      // The host caps a guest's fall by its poses: the landing pose goes first.
      this.mp.sendPoseNow();
      this.session.submit({ kind: 'hurt', cause: 'fall', blocks: Math.min(drop, HURT_BLOCKS_MAX) });
    }
    this.headUnder = headInWater(p.x, eyeY(p), p.z, this.movement);
    const ticks = this.breath.step(this.headUnder, SIM_DT * 1000);
    for (let i = 0; i < ticks && !this.death; i++) {
      this.session.submit({ kind: 'hurt', cause: 'drown' });
    }
    (this.session as GameSession).noteTime?.(this.nowMs());
  }

  /**
   * A creature's slam on this screen's player (Phase 9 part D): alone the session takes it
   * as damage (cause `creature`; invulnerable takes nothing) and says whether it killed.
   * The death path is `onDeath`; a hit that only hurts flashes here, as a `hurt` does.
   */
  private readonly creatureStrike = (amount: number, by?: Attacker): boolean => {
    const session = this.session;
    if (!(session instanceof LocalSession) || this.journey) return false;
    const before = session.record.health;
    const died = session.damage({ cause: 'creature', amount, by });
    if (!died && session.record.health < before) this.flashHurt();
    return died;
  };

  /** Below the void in Adventure: held where it is until the session answers the `hurt`. */
  private fallOutOfWorld(): void {
    const p = this.player;
    p.x = this.previous.x;
    p.y = Math.max(this.previous.y, VOID_Y);
    p.z = this.previous.z;
    p.vx = 0;
    p.vy = 0;
    p.vz = 0;
    if (this.voidPending) return;
    this.voidPending = true;
    this.session.submit({ kind: 'hurt', cause: 'void' });
  }

  /** The answer to a `hurt`: the flash, the death state, the void's way out. */
  private onHurtResult(cause: DamageCause, result: ActionResult): void {
    if (cause === 'void') this.voidPending = false;
    // In a room the records flash (`onPlayerChanged`), a death flashes in `startDeath`.
    if (result.ok && !result.death && result.player !== null && this.mp.role === 'off') {
      this.flashHurt();
    }
    if (result.ok && result.death) {
      this.startDeath(result.death.cause);
    }
    // A void the session did not answer with a death (protection): the old safety net;
    // invulnerable in a lab world (Lab 1b), back to the scenario's start.
    else if (cause === 'void') {
      if (this.lab && this.labTools.invulnerable) this.setPlayer(this.lab.resolved.pose);
      else this.teleportToSpawn();
    }
  }

  /** The death state (plan 6.6): screens close, input stops, the overlay names the cause. */
  private startDeath(cause: DamageCause): void {
    // A page without health has no overlay to end (a room's host may still decide one).
    if (this.death || !this.healthActive()) return;
    this.flashHurt();
    if (this.chestOpen) this.closeChest();
    this.hideSign();
    this.hideRoad();
    this.endJourney(false);
    if (this.inventoryOpen) this.hideInventory();
    this.hideDevTools();
    this.stopCrafting();
    this.breakActive = false;
    this.repeatTimer = 0;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.vz = 0;
    this.death = { cause, untilMs: this.nowMs() + DEATH_OVERLAY_MS, tells: [] };
    this.hurtEffects.setDeath(deathText(cause));
  }

  /** The red edge flash and the hearts' shake of a hit. */
  private flashHurt(): void {
    this.hurtEffects.flash(HURT_FLASH_MS);
    this.hud.health.shake();
  }

  /** The overlay is over: the player stands at the world spawn with full breath. */
  private respawn(): void {
    const tells = this.death?.tells ?? [];
    this.death = null;
    this.hurtEffects.setDeath(null);
    // Camp 1b: beside the bound campfire if it still stands and has room, else the world start.
    const atFire = this.teleportToCampfire();
    if (!atFire) this.teleportToSpawn();
    this.breath.reset();
    this.headUnder = false;
    // Trial 1c: what the death cost, in the story's words.
    // What it cost in one notice; then (Story 3 H6) the lesson in one of its own.
    for (const place of ['waking', 'lesson'] as const) {
      const lines = tells
        // The fire may have gone while the overlay stood.
        .filter((code) => tellOf(code).place === place && (atFire || code !== 'woke.fire'))
        .flatMap((code) => tellOf(code).text(this.story?.rules) ?? []);
      if (lines.length === 0) continue;
      const text = raw(lines.map((line) => tHelp(line)).join(' '));
      this.padNotice.show(text, this.nowMs(), STORY_NOTICE_MS);
    }
  }

  /**
   * Camp 1b: puts the player beside its bound campfire. The campfire's cell is read as it is,
   * also when its chunk is not loaded (`peekBlock`). False: no binding, the campfire is gone or
   * nothing beside it is free; the caller falls back to the world start.
   */
  private teleportToCampfire(): boolean {
    const cell = this.session.record.respawn;
    if (!cell) return false;
    const cache = new Map<string, Uint8Array>();
    const reader = {
      getBlock: (x: number, y: number, z: number) => this.world.peekBlock(x, y, z, cache),
    };
    const stand = campfireStand(cell, reader);
    if (!stand) return false;
    this.setPlayer(stand);
    return true;
  }

  private teleportToSpawn(): void {
    const spawn = this.spawnPosition();
    this.setPlayer({ x: spawn.x, y: spawn.y, z: spawn.z });
  }

  /** Full health of the player in the open world (Trial 1c: a story may count it by level). */
  private fullHealth(): number {
    return maxHealthOf(this.session.record, this.story?.rules);
  }

  /** The hearts and the breath bar; they write the page only when a value changes. */
  private updateHealthHud(): void {
    const bar = this.hud.health;
    const shown = this.healthShown() && this.meta !== null;
    bar.setVisible(shown);
    if (!shown) {
      this.hudHealth = null;
      bar.hideChange();
      return;
    }
    // The record is full again at once, but the hearts read like a death until the respawn.
    const points = this.death ? 0 : this.session.record.health;
    this.noteHealthChange(points);
    bar.setHealth(points, this.fullHealth());
    const breath = this.breath.fraction;
    bar.setBreath(this.healthActive() && (this.headUnder || breath < 1) ? breath : null);
  }

  /**
   * Polish 3: the change label above the hearts. Every fall shows "-N" (a death: the health
   * it took); a rise is silent here (regeneration, the respawn's refill): an accepted `eat`
   * shows its own "+N" (`noteEatAccepted`). Hidden `HEALTH_CHANGE_MS` of simulation time
   * after it started.
   */
  private noteHealthChange(points: number): void {
    const now = this.nowMs();
    const before = this.hudHealth;
    this.hudHealth = points;
    if (before !== null && points < before)
      this.showHealthChange(raw(`-${before - points}`), 'loss');
    else if (before !== null && points > before) this.lastRise = { from: before, atMs: now };
    if (now > this.healthChangeUntilMs) this.hud.health.hideChange();
  }

  private showHealthChange(text: Shown, kind: 'loss' | 'heal'): void {
    this.healthChangeUntilMs = this.nowMs() + HEALTH_CHANGE_MS - 1e-6;
    this.hud.health.showChange(text, kind);
  }

  /**
   * An accepted `eat`: "+N", the points it gave from the health shown before it (in a room
   * its record may have been drawn already: the rise's start).
   */
  private noteEatAccepted(item: number): void {
    const rise = this.lastRise;
    this.lastRise = null;
    const recent = rise !== null && this.nowMs() - rise.atMs <= EAT_RISE_WINDOW_MS;
    const base = recent ? rise.from : this.hudHealth;
    if (base === null) return;
    const gained = Math.min(healOf(item), this.fullHealth() - base);
    if (gained > 0) this.showHealthChange(raw(`+${gained}`), 'heal');
  }

  /**
   * How the crosshair hint on something to use names the input (Phase 8 part B3b), in
   * both modes; none while a break is in progress.
   */
  private useHintInput(breaking: boolean): ChestHintInput | null {
    if (breaking || this.input.isHeld('break')) return null;
    if (this.padActive) return 'pad';
    return this.mode === 'touch' ? 'touch' : 'mouse';
  }

  /**
   * Gathering: "Needs a pickaxe" while the targeted block would yield nothing with the
   * item in the hand. It shows before and during breaking.
   */
  private toolHint(): Shown | null {
    const target = this.target;
    if (!target || this.gameMode !== 'gathering') return null;
    const needed = missingTool(target.id, heldItem(this.session.record));
    if (!needed) return null;
    if (this.story?.rules?.quietProtected) {
      const edit = { kind: 'take', block: target.id } as const;
      const session = this.session as GameSession;
      if (session.protectedAt?.(target.x, target.y, target.z, edit)) return null;
      // A place the map hides gives itself away no more here: the one stone that may be dug.
      const areas = this.storyAreas?.areaAt(target.x, target.y, target.z) ?? [];
      if (areas.some((area) => area.offMap !== undefined)) return null;
    }
    return needed.tier > 1 ? tHelp(TEXT_NEEDS_STONE_PICKAXE) : tHelp(TEXT_NEEDS_PICKAXE);
  }

  /**
   * Finds what the player is looking at within reach: the nearer of the block the ray hits
   * and a drawn creature (Phase 9 part C). A creature hides the block target.
   */
  private updateTarget(): void {
    const p = this.player;
    const dir = viewDirection(p.yaw, p.pitch);
    const block = raycast(
      (x, y, z) => this.world.getBlock(x, y, z),
      p.x,
      eyeY(p),
      p.z,
      dir[0],
      dir[1],
      dir[2],
      REACH,
    );
    const eye = { x: p.x, y: eyeY(p), z: p.z };
    // Balance 1: the held item's reach; a wider margin with touch or a controller.
    const margin = pickMarginOf(this.mode === 'touch' || this.padActive);
    const creature = this.creatures.pick(eye, dir, block ? block.distance : REACH, margin);
    const reach = meleeOf(heldItem(this.session.record)).reach;
    const aim = creatureAim(creature ? creature.distance : null, reach);
    if (aim === 'blocked') {
      // A creature beyond the item's reach hides the block behind it, but is no target.
      this.creatureTarget = null;
      this.target = null;
    } else if (creature) {
      const kept = this.creatureTarget ?? { id: 0, distance: 0 };
      kept.id = creature.id;
      kept.distance = creature.distance;
      this.creatureTarget = kept;
      this.target = null;
    } else {
      this.creatureTarget = null;
      this.target = block;
    }
  }

  /**
   * The break input on a creature (Phase 9 part C, Balance 1): a press sends `hit` when the
   * held item's cooldown is over, else it is kept as the one buffered press; a held input
   * sends `hit` at each ready time while still aimed at one. True while a creature is aimed
   * at, so the block break leaves it alone.
   */
  private attack(press: boolean): boolean {
    this.updateTarget();
    const t = this.creatureTarget;
    if (!t) return false;
    this.breakActive = false;
    const now = this.nowMs();
    // The tolerance keeps whole steps of 1/60 s from falling just short of the cooldown.
    if (now < this.hitReadyMs - 1e-6) {
      if (press) this.bufferedPressMs = now;
      return true;
    }
    this.sendHit(t.id, now);
    return true;
  }

  /** Sends `hit` on a creature and starts the screen's cooldown with the held item's. */
  private sendHit(id: number, now: number): void {
    this.bufferedPressMs = null;
    this.hitCooldownMs = meleeOf(heldItem(this.session.record)).cooldownMs;
    this.hitReadyMs = now + this.hitCooldownMs;
    this.session.submit({ kind: 'hit', creature: id });
    this.updateTarget();
  }

  /**
   * Each simulation step (Balance 1): a buffered press is sent at the ready time if a
   * creature is aimed at then, dropped if it is older than `ATTACK_BUFFER_MS` or nothing
   * is aimed at.
   */
  private stepAttackBuffer(): void {
    const pressed = this.bufferedPressMs;
    if (pressed === null) return;
    const now = this.nowMs();
    if (now - pressed > ATTACK_BUFFER_MS + 1e-6) {
      this.bufferedPressMs = null;
      return;
    }
    if (now < this.hitReadyMs - 1e-6) return;
    this.bufferedPressMs = null;
    this.updateTarget();
    if (this.creatureTarget) this.sendHit(this.creatureTarget.id, now);
  }

  /** How far the cooldown after a hit has filled (0..1), or null while none runs. */
  private attackCooldownFraction(): number | null {
    const left = this.hitReadyMs - this.nowMs();
    if (left <= 0 || this.hitCooldownMs <= 0 || this.gameMode !== 'gathering') return null;
    return 1 - left / this.hitCooldownMs;
  }

  /**
   * One step of eating (Phase 9 part C): the place input held with food selected, in
   * Adventure with health on, alive, no screen open.
   */
  private stepEating(): void {
    const record = this.session.record;
    const slot = record.selectedSlot;
    const event = this.eatTimer.step(
      {
        held: this.input.isHeld('place') || this.testEatHeld,
        slot,
        item: record.slots[slot]?.item ?? null,
        allowed: this.healthShown() && !this.death && !this.paused && !this.overlayOpen,
        full: record.health >= this.fullHealth(),
      },
      SIM_DT * 1000,
    );
    if (event === 'notHurt') this.notHurtUntilMs = this.nowMs() + NOTICE_MS;
    if (event === 'eat') {
      const item = record.slots[slot]?.item;
      if (item !== undefined) this.session.submit({ kind: 'eat', slot, item });
    }
  }

  private breakTarget(): void {
    this.updateTarget();
    const t = this.target;
    if (!t) return;
    this.session.submit({ kind: 'break', x: t.x, y: t.y, z: t.z });
    this.updateTarget();
  }

  private placeAtTarget(): void {
    this.updateTarget();
    const t = this.target;
    if (!t) return;
    // The place input on a chest opens it (Phase 8 part B3a2); building goes elsewhere.
    if (this.world.getBlock(t.x, t.y, t.z) === Block.CHEST) {
      if (this.chestPending || this.overlayOpen) return;
      this.chestPending = { x: t.x, y: t.y, z: t.z };
      this.session.submit({ kind: 'openChest', x: t.x, y: t.y, z: t.z });
      return;
    }
    // Kit 1c: the place input on a sign reads it; the panel opens on the session's answer.
    if (isSign(this.world.getBlock(t.x, t.y, t.z))) {
      if (!this.overlayOpen) this.session.submit({ kind: 'read', x: t.x, y: t.y, z: t.z });
      return;
    }
    // Camp 1b: the place input on a campfire uses it (binds the respawn point, rests at night).
    if (this.world.getBlock(t.x, t.y, t.z) === Block.CAMPFIRE) {
      this.fireUsed = true;
      if (this.overlayOpen) return;
      // Story 3 A4: a bowl of the open fire road shows where it leads; with the fuel in the hand it burns that.
      const burns = this.campfireVerb() === 'feed' && this.gameMode === 'gathering';
      const list = !burns && this.roadListAt(t) !== null;
      const cell = { x: t.x, y: t.y, z: t.z };
      this.session.submit({ kind: 'rest', ...cell, ...(list ? { bind: true as const } : {}) });
      return;
    }
    // Story 3 H5: the place input on a lever pulls it, once a press.
    if (isLever(this.world.getBlock(t.x, t.y, t.z))) {
      this.fireUsed = true;
      if (!this.overlayOpen) this.session.submit({ kind: 'pull', x: t.x, y: t.y, z: t.z });
      return;
    }
    // Story 3 A1: the place input on a lock opens it or asks why it is shut, once a press.
    if (this.lockUse(t)) {
      this.fireUsed = true;
      if (!this.overlayOpen) this.session.submit({ kind: 'use', x: t.x, y: t.y, z: t.z });
      return;
    }
    // Food is eaten (the eat timer), never placed.
    const held = heldItem(this.session.record);
    if (isFood(held)) return;
    const [x, y, z] = [t.x + t.face[0], t.y + t.face[1], t.z + t.face[2]] as const;
    if (held === Block.LOG && this.takesLog([x, y, z])) this.fireUsed = true;
    this.session.submit({
      kind: 'place',
      x,
      y,
      z,
      slot: this.session.record.selectedSlot,
    });
    this.updateTarget();
  }

  private selectSlot(slot: number): void {
    // Wrap around in both directions (mouse wheel). Actions count slots from 0.
    const wrapped = (((slot - 1) % HOTBAR_SLOTS) + HOTBAR_SLOTS) % HOTBAR_SLOTS;
    this.session.submit({ kind: 'selectSlot', slot: wrapped });
  }

  private rememberPosition(): void {
    this.previous.x = this.player.x;
    this.previous.y = this.player.y;
    this.previous.z = this.player.z;
  }

  private spawnPosition(): { x: number; y: number; z: number } {
    return { x: this.spawn.x + 0.5, y: this.spawn.y, z: this.spawn.z + 0.5 };
  }

  private readMoveInput(): MoveInput {
    const input = this.input;
    const axes = input.moveAxes();
    return {
      forward: axes.forward,
      strafe: axes.strafe,
      jump: input.isHeld('jump'),
      sprint: input.isHeld('sprint'),
      descend: input.isHeld('descend'),
    };
  }

  private handlePress(action: PressAction): void {
    // The death overlay and the dark of a journey take no input but the menu and the debug overlay.
    const resting = this.death !== null || this.journey !== null;
    if (resting && action.type !== 'menu' && action.type !== 'toggleDebug') return;
    switch (action.type) {
      case 'toggleFly':
        // Gathering worlds are walked and swum.
        if (this.gameMode === 'gathering') break;
        this.player.mode = this.player.mode === 'fly' ? 'walk' : 'fly';
        this.player.vy = 0;
        break;
      case 'break':
        this.repeatTimer = 0;
        if (this.attack(true)) break;
        if (this.gameMode === 'gathering') {
          // A new press starts over, also on the block of the press before.
          this.breakActive = false;
          this.continueBreak();
        } else {
          this.breakTarget();
        }
        break;
      case 'place':
        this.repeatTimer = 0;
        this.fireUsed = false;
        this.placeAtTarget();
        break;
      case 'selectSlot':
        this.selectSlot(action.slot);
        break;
      case 'cycleSlot':
        this.selectSlot(this.selectedSlot + action.direction);
        break;
      case 'toggleDebug':
        this.setDebugVisible(!this.debug.visible);
        break;
      case 'inventory':
        this.openInventory();
        break;
      case 'map':
        this.openMap();
        break;
      case 'radarZoom':
        this.cycleCircleZoom();
        break;
      case 'menu':
        // Test mode has no menu to come back from.
        if (this.pauseScreen) this.setPaused(true);
        break;
    }
  }

  // --- controller ------------------------------------------------------------------------

  /** A world is on screen and played: no menu, no inventory, no performance test. */
  private isPlaying(): boolean {
    return this.meta !== null && !this.paused && !this.overlayOpen && this.bench === null;
  }

  /** Something covers the game that a mouse or finger may use: a menu or the inventory. */
  private screenShown(): boolean {
    return this.overlayOpen || (this.pauseScreen !== null && this.screen !== 'play');
  }

  private padTarget(): PadTarget {
    return this.isPlaying() ? 'play' : 'other';
  }

  /** The controller's frame outside play: the inventory, a run, the menus. */
  private onPadFrame(frame: PadFrame, target: PadTarget, elapsedMs: number): void {
    const pressed = frame.pressed;
    // A browser that also sends B as "Back" must not make it act twice.
    if (pressed.includes(PadButton.B)) this.backGuard?.notePadBack();
    if (target === 'play') return;
    if (this.bench) {
      // A run takes no input but what cancels it.
      if (pressed.includes(PadButton.B) || pressed.includes(PadButton.START)) {
        this.interruptBench('cancel');
      }
      return;
    }
    if (this.splitOpen) {
      this.onSplitPadFrame(frame, elapsedMs);
      return;
    }
    if (this.chestOpen) {
      this.onChestPadFrame(frame, elapsedMs);
      return;
    }
    if (this.trashOpen) {
      this.onTrashPadFrame(frame, elapsedMs);
      return;
    }
    if (this.guideOpen) {
      this.onGuidePadFrame(frame, elapsedMs);
      return;
    }
    if (this.signOpen) {
      this.onSignPadFrame(frame, elapsedMs);
      return;
    }
    if (this.roadOpen) {
      this.onRoadPadFrame(frame, elapsedMs);
      return;
    }
    if (this.inventoryOpen) {
      this.onInventoryPadFrame(frame, elapsedMs);
      return;
    }
    if (this.labTools.open) {
      this.onDevToolsPadFrame(frame, elapsedMs);
      return;
    }
    this.focus.handle(frame, elapsedMs);
  }

  /**
   * The controller on the inventory: Y closes it, Start closes it and pauses, B puts a
   * picked slot down or closes, LB / RB change the tab; the rest is the focus system.
   */
  private onInventoryPadFrame(input: PadFrame, elapsedMs: number): void {
    let frame = input;
    const pressed = frame.pressed;
    if (pressed.includes(PadButton.START)) {
      this.closeInventory();
      if (this.pauseScreen) this.setPaused(true);
      return;
    }
    if (pressed.includes(PadButton.Y)) {
      this.closeInventory();
      return;
    }
    const onMap = this.inventoryScreen.currentTab === 'map';
    // Map 1a: Select closes the Map tab; D-pad up and down zoom it (the stick moves the focus).
    if (onMap && pressed.includes(PadButton.SELECT)) {
      this.closeInventory();
      return;
    }
    if (onMap && pressed.includes(PadButton.UP)) this.zoomMap(-1);
    if (onMap && pressed.includes(PadButton.DOWN)) this.zoomMap(1);
    if (onMap && frame.navDpad && (frame.nav === 'up' || frame.nav === 'down')) {
      frame = { ...frame, nav: null };
    }
    if (pressed.includes(PadButton.B)) {
      this.inventoryBack();
      if (!this.inventoryOpen) return;
    }
    for (const [button, direction] of [
      [PadButton.LB, -1],
      [PadButton.RB, 1],
    ] as const) {
      // A hold of "Craft" ends with its page: it must not go on crafting unseen.
      if (pressed.includes(button) && this.inventoryScreen.cycleTab(direction)) {
        this.craftHold = null;
      }
    }
    // B and Start are handled above; the focus system gets A, the moves and the scrolling.
    const rest = pressed.filter((b) => b !== PadButton.B && b !== PadButton.START);
    this.focus.handle(
      rest.length === pressed.length ? frame : { ...frame, pressed: rest },
      elapsedMs,
    );
  }

  /** B (and the browser's Back) on the inventory: a picked slot is put down, else it closes. */
  private inventoryBack(): void {
    if (!this.inventoryScreen.cancelPick()) this.closeInventory();
  }

  /** The hint bar of the inventory: what A does on the focused element, B, Y, the tabs. */
  private inventoryHints(element: HTMLElement): PadHint[] {
    let select = t({ en: 'Select', de: 'Wählen' });
    if (element.classList.contains('recipe-craft')) select = t(CRAFT);
    else if (element.classList.contains('task-row')) select = t({ en: 'Track', de: 'Verfolgen' });
    else if (element.classList.contains('inv-slot'))
      select = t({ en: 'Pick / Put', de: 'Nehmen / Legen' });
    else if (element.classList.contains('map-legend-row'))
      select = t({ en: 'Show / hide', de: 'Zeigen / verbergen' });
    else if (element.classList.contains('map-zoom-button')) select = t(ZOOM);
    const hints: PadHint[] = [
      { glyphs: ['A'], text: select },
      { glyphs: ['B'], text: t(BACK) },
      { glyphs: ['Y'], text: t(CLOSE) },
    ];
    // Map 1a: on the Map tab the D-pad's up and down zoom.
    if (this.inventoryScreen.currentTab === 'map') {
      hints.push({ glyphs: ['dpad-vertical'], text: t(ZOOM) });
    }
    hints.push({ glyphs: ['LB', 'RB'], text: t({ en: 'Tabs', de: 'Reiter' }) });
    return hints;
  }

  /** The screen the controller's focus is on, or null (play, a run). */
  private focusScreen(): HTMLElement | null {
    if (this.bench) return null;
    // The inventory and the chest also in test mode, which has no menus.
    if (this.splitOpen) return this.splitPicker.element;
    if (this.chestOpen) return this.chestScreen.element;
    if (this.trashOpen) return this.trashConfirm.element;
    if (this.guideOpen) return this.guidePanel.element;
    if (this.signOpen) return this.signPanel.element;
    if (this.roadOpen) return this.roadPanel.element;
    if (this.inventoryOpen) return this.inventoryScreen.element;
    if (this.labTools.open) return this.labTools.element;
    if (!this.pauseScreen) return null;
    if (this.screen === 'bench') return this.benchScreen?.element ?? null;
    if (this.screen === 'worlds') return this.worldMenu?.element ?? null;
    if (this.screen === 'lab') return this.labScreen?.element ?? null;
    if (this.screen === 'pause' || this.screen === 'settings') return this.pauseScreen.element;
    if (this.screen === 'nettest') return this.netTestScreen?.element ?? null;
    return null;
  }

  /** Start on a screen: the pause menu continues the game; elsewhere it does nothing. */
  private onPadStart(): void {
    if (this.screen === 'pause' && this.meta && !this.menuBusy) this.requestPlay(null);
  }

  /**
   * The browser's Back (or the phone's back gesture) while the guard holds its entry: acts
   * as the controller's B would.
   */
  private onBrowserBack(): void {
    if (this.bench) this.interruptBench('cancel');
    else if (this.splitOpen) this.hideSplit();
    else if (this.chestOpen) this.chestBack();
    else if (this.trashOpen) this.closeTrash();
    else if (this.guideOpen) this.closeGuide();
    else if (this.signOpen) this.closeSign();
    else if (this.roadOpen) this.closeRoad();
    else if (this.inventoryOpen) this.inventoryBack();
    else if (this.labTools.open) this.closeDevTools();
    else if (this.screen === 'play') {
      if (!this.meta || this.paused) return;
      // The pause menu needs the mouse free, as after Esc.
      if (document.pointerLockElement) document.exitPointerLock();
      this.setPaused(true);
    } else if (this.screen === 'worlds') this.worldMenu?.backToList();
    else this.focus.back();
  }

  /** Back leaves the page only from the world list. */
  private wantsBackGuard(): boolean {
    return this.screen !== 'worlds' || this.worldMenu?.currentView !== 'list';
  }

  /**
   * Makes the controller the active source, or hands control back to the mouse or the
   * fingers. Keys never change it.
   */
  private setPadActive(active: boolean): void {
    if (active === this.padActive) return;
    this.padActive = active;
    this.root.classList.toggle('pad-active', active);
    if (active && !this.padSeen) {
      this.padSeen = true;
      this.pauseScreen?.setPadSeen();
      this.pauseScreen?.setPadWaiting(false);
    }
    if (active && this.menuPadNotice !== null) {
      // The notice has served its purpose: the controller is in use.
      if (this.worldMenu?.messageText === this.menuPadNotice) this.worldMenu.setMessage('');
      if (this.pauseScreen?.hintText === this.menuPadNotice) this.pauseScreen.setHint('');
      this.menuPadNotice = null;
    }
    this.focus.setActive(active);
    this.worldMenu?.setPadActive(active);
    this.pauseScreen?.setPadActive(active);
    // The mouse is set free: it does not look while the controller plays.
    if (active && this.mode === 'mouse' && document.pointerLockElement) document.exitPointerLock();
    this.updateTouchCover();
  }

  /** The touch controls are invisible under the inventory, during a run and with the pad. */
  private updateTouchCover(): void {
    this.touchHud?.setCovered(this.overlayOpen || this.bench !== null || this.padActive);
  }

  private onPadDisconnect(): void {
    this.setPadActive(false);
    this.pauseScreen?.setPadWaiting(false);
    // A player who loses the controller mid-walk must not walk on blind.
    if (this.pauseScreen && this.meta && !this.paused && !this.bench) this.setPaused(true);
    this.showPadNotice(t(TEXT_PAD_DISCONNECTED));
  }

  /**
   * A notice about the controller: over the game while it is played (for `NOTICE_MS` of
   * game time, like a pickup), otherwise in the message line of the menu, where it stays
   * until the controller is used or another message replaces it. It takes back the one before:
   * "connected" must not hold up the word that the controller is gone.
   */
  private showPadNotice(text: Shown): void {
    if (this.padStateNotice !== null) this.padNotice.remove(this.padStateNotice, this.nowMs());
    this.padStateNotice = text;
    this.menuPadNotice = text;
    if (!this.pauseScreen || this.screen === 'play') {
      this.padNotice.show(text, this.nowMs(), NOTICE_MS);
    } else if (this.screen === 'worlds') {
      this.worldMenu?.setMessage(text);
    } else if (this.screen !== 'bench') {
      this.pauseScreen.setHint(text);
    }
  }

  /**
   * A click on the game hands control back to the mouse, a finger on it back to touch;
   * that press does nothing else. In menus, moving the mouse or touching only hides the
   * focus frame.
   */
  private watchOtherSources(canvas: HTMLCanvasElement): void {
    this.root.addEventListener(
      'pointerdown',
      (e) => {
        if (!this.padActive || this.bench) return;
        if (this.screenShown()) {
          this.setPadActive(false);
          return;
        }
        if (e.pointerType !== 'touch' || this.mode !== 'touch') return;
        this.setPadActive(false);
        // Only the controls come back: this touch does not reach them.
        e.stopPropagation();
        e.preventDefault();
      },
      { capture: true },
    );
    // Mouse buttons reach Input as mouse events: the press that switches must not act.
    this.root.addEventListener(
      'mousedown',
      (e) => {
        if (!this.padActive || this.bench || this.mode !== 'mouse') return;
        if (e.target !== canvas || this.screenShown()) return;
        this.setPadActive(false);
        e.stopPropagation();
        e.preventDefault();
        // The mouse is captured inside this press, while the browser still allows it.
        if (this.pauseScreen && this.isPlaying()) this.requestPointerLock();
      },
      { capture: true },
    );
    window.addEventListener('pointermove', (e) => {
      if (!this.padActive || e.pointerType !== 'mouse') return;
      if (e.movementX === 0 && e.movementY === 0) return;
      if (this.screenShown()) this.setPadActive(false);
    });
  }

  /** Mouse movement in pixels → rotation. Moving right turns right, moving up looks up. */
  private applyLookPixels(dx: number, dy: number): void {
    if (dx === 0 && dy === 0) return;
    const scale = LOOK_RADIANS_PER_PIXEL * this.settings.mouseSensitivity;
    applyLook(this.player, -dx * scale, -dy * scale);
    this.markMetaDirty();
  }

  /** A touch drag in CSS pixels → rotation, with the same signs as the mouse. */
  private applyTouchLook(dx: number, dy: number): void {
    if (dx === 0 && dy === 0) return;
    const scale = TOUCH_LOOK_RADIANS_PER_PIXEL * this.settings.touchSensitivity;
    applyLook(this.player, -dx * scale, -dy * scale);
    this.markMetaDirty();
  }

  /** Sky light and block light of the cell around a point, or null where nothing is lit. */
  private lightAt(x: number, y: number, z: number): { sky: number; block: number } | null {
    const light = this.world.getLight(Math.floor(x), Math.floor(y), Math.floor(z));
    return light === null ? null : { sky: skyOf(light), block: blockOf(light) };
  }

  /** Nothing left to load, and no mesh waits for the light an edit changed. */
  private chunksIdle(): boolean {
    return this.chunkManager.pending === 0 && this.chunkManager.relight === 0;
  }

  private updateChunks(): void {
    const start = performance.now();
    this.chunkManager.setCenter(toChunkCoord(this.player.x), toChunkCoord(this.player.z));
    // An edit earlier in this frame already spent part of the budget, perhaps all of it.
    const dark = this.journey !== null && !this.journey.holdsPicture(start);
    const left = (dark ? ROAD_CHUNK_BUDGET_MS : CHUNK_BUDGET_MS) - this.chunkWorkMs;
    if (left > 0) this.chunkManager.update(() => performance.now(), left);
    this.chunkWorkMs += performance.now() - start;
  }

  /** Renders one frame; `alpha` blends from the previous to the current simulation state. */
  private draw(alpha: number): void {
    const p = this.player;
    const prev = this.previous;
    // A journey darkens the picture of the place it left.
    if (this.journey?.holdsPicture(performance.now())) return;
    this.updateTarget();
    this.renderer.setHighlight(this.target);
    this.updateHudStatus();
    const x = prev.x + (p.x - prev.x) * alpha;
    const y = prev.y + (p.y - prev.y) * alpha;
    const z = prev.z + (p.z - prev.z) * alpha;
    this.renderer.setCamera({ x, y, z, yaw: p.yaw, pitch: p.pitch });
    const underwater = this.isUnderWater(x, y + PLAYER_EYE_HEIGHT, z);
    this.hud.setUnderwater(underwater);
    this.renderer.setEnvironment(this.time, underwater);
    this.updateFigures();
    this.updateHeldLights(x, y + PLAYER_EYE_HEIGHT, z);
    this.creatures.draw(alpha, this.nowMs(), { x, z });
    this.renderer.render();
    this.framesDrawn++;
    if (this.touchHud && this.touch) {
      this.touchHud.setStick(this.touch.tracker.stick);
      this.touchHud.setFlying(p.mode === 'fly');
    }
    if (this.debug.visible) this.updateDebug();
  }

  /** The F3 row "Chests", or null while the world has no block states (Phase 8 part B3a). */
  private chestsDebug(): string | null {
    const world = this.world;
    if (world.states.size === 0 && world.droppedStates === 0) return null;
    const { filled, bytes } = summarizeStates(world.states);
    return chestsRow(filled, bytes, world.droppedStates);
  }

  private updateDebug(): void {
    const p = this.player;
    const stats = this.renderer.getStats();
    const t = this.target;
    this.debug.update({
      fps: this.fps,
      x: p.x,
      y: p.y,
      z: p.z,
      yaw: p.yaw,
      pitch: p.pitch,
      chunkX: toChunkCoord(p.x),
      chunkZ: toChunkCoord(p.z),
      loaded: this.chunkManager.loaded,
      pending: this.chunkManager.pending,
      jobs: this.chunkManager.jobs,
      ...this.perf.summary(performance.now()),
      light: this.lightAt(p.x, p.y + PLAYER_EYE_HEIGHT, p.z),
      drawCalls: stats.drawCalls,
      triangles: stats.triangles,
      seed: this.world.seed,
      generator: debugWorldGen(this.world.gen),
      progress:
        this.gameMode === 'gathering'
          ? progressRow(this.progress, this.session.record, this.tables)
          : null,
      health: this.healthShown()
        ? healthRow(this.session.record.health, this.fullHealth(), this.breath.fraction)
        : null,
      radar: this.radarUnlocked() ? (this.settings.radar ? this.radar.debugText() : 'off') : null,
      chests: this.chestsDebug(),
      creatures: this.creatures.debugRow(),
      time: this.time,
      mode: p.mode,
      onGround: p.onGround,
      inWater: p.inWater,
      target: t ? `${getBlockDef(t.id).name} at ${t.x} / ${t.y} / ${t.z}` : null,
      net: this.mp.debugInfo(performance.now()),
    });
  }

  /** Whether a point (the camera) is inside water, below the lowered water surface. */
  private isUnderWater(x: number, y: number, z: number): boolean {
    const bx = Math.floor(x);
    const by = Math.floor(y);
    const bz = Math.floor(z);
    if (this.world.getBlock(bx, by, bz) !== Block.WATER) return false;
    return y - by < 1 - WATER_SURFACE_DROP || this.world.getBlock(bx, by + 1, bz) === Block.WATER;
  }

  /**
   * The edited block's chunk is remeshed immediately, outside the per-frame budget. Its
   * neighbours across a border and other chunks whose light the edit changed wait in the
   * chunk manager's queue and follow in the next frames (Phase 4 part E): one frame never
   * builds more than one chunk because of an edit.
   */
  private remeshAround(x: number, z: number): void {
    const start = performance.now();
    this.chunkManager.remeshAfterEdit(x, z);
    this.chunkWorkMs += performance.now() - start;
    if (!this.chunksIdle()) this.framesSinceIdle = 0;
  }

  /**
   * The bench's guard camps (Phase 9E1) need a level chamber on sloped ground: its blocks
   * set like the test tool's, past the action layer (the bench's Creative world is never
   * stored).
   */
  private levelBenchChambers(camps: readonly BenchCamp[]): void {
    const terrain = getTerrain(this.world.seed, this.world.gen);
    for (const c of camps) {
      if (!c.guard) continue;
      const site = benchGuardSite(c, (x, z) => terrain.heightAt(x, z));
      const get = (x: number, y: number, z: number) => this.world.getBlock(x, y, z);
      for (const e of chamberEdits(get, site)) this.testSetBlock(e.x, e.y, e.z, e.id);
    }
  }

  /** Test tool: sets a block directly, past the action layer. */
  private testSetBlock(x: number, y: number, z: number, id: number): void {
    // A guest's world is the host's: it changes only through the host.
    if (this.mp.role === 'guest') throw new Error('setBlock is not available on a guest');
    if (!this.world.setBlock(x, y, z, id)) return;
    this.markChunkDirty(x, z);
    this.remeshAround(x, z);
    this.radar.noteBlocks([{ x, y, z, id }]);
    this.inventoryScreen.map.noteBlocks([{ x, z }]);
    this.mp.host?.broadcastBlocks([{ x, y, z, id }]);
    (this.session as GameSession).noteEdits?.([{ x, y, z }]);
  }

  /**
   * Test tool: puts items into the inventory, past the action layer; on a host with
   * `player`, into that guest's inventory.
   */
  private testGive(item: number, count: number, player?: number): void {
    if (!isItem(item) || !Number.isInteger(count) || count < 1) return;
    this.testEditRecord(player, (record) => ({
      ...record,
      slots: addItems(
        record.slots,
        item,
        // Trial 1c: no way in gives more food than the story lets a player carry.
        allowedCount(record.slots, item, count, this.story?.rules?.foodMax),
      ).slots,
    }));
  }

  /**
   * Test tools `give` and `setProgress`: replaces the record past the action layer; on a
   * host with `player`, that guest's record.
   */
  private testEditRecord(
    player: number | undefined,
    edit: (r: PlayerRecord) => PlayerRecord,
  ): void {
    const session: { record: PlayerRecord; replaceRecord?: (r: PlayerRecord) => void } | null =
      player === undefined ? this.session : (this.mp.host?.guestRecordDoor(player) ?? null);
    if (!session) throw new Error(`No guest with id ${String(player)}`);
    if (session.replaceRecord) session.replaceRecord(edit(session.record));
  }

  /**
   * Test tool: sets a player's XP and the world's done list (clearing the counts), past
   * the action layer.
   */
  private testSetProgress(
    patch: { xp?: number; done?: number[]; counts?: { task: number; count: number }[] },
    player?: number,
  ): void {
    const { xp, done, counts } = patch;
    if (xp !== undefined) {
      if (!Number.isInteger(xp) || xp < 0) throw new Error(`Bad XP ${String(xp)}`);
      this.testEditRecord(player, (record) => ({ ...record, xp }));
    }
    if (done !== undefined || counts !== undefined) {
      const progress = decodeProgress({ done: done ?? this.progress.done, counts: counts ?? [] });
      if (!progress) throw new Error(`Bad progress ${JSON.stringify(patch)}`);
      const session = this.session as GameSession;
      if (session.replaceProgress) session.replaceProgress(progress);
      else this.onProgressChanged(progress, []);
    }
  }

  /** Test tool: empties all slots. */
  private testClearInventory(): void {
    const record = this.session.record;
    const session = this.session;
    if (session.replaceRecord)
      session.replaceRecord({ ...record, slots: record.slots.map(() => null) });
  }

  /** Test tool: sets the player's health past the action layer (Phase 9 part B1). */
  private testSetHealth(points: number): void {
    const max = this.fullHealth();
    if (!Number.isInteger(points) || points < 1 || points > max) {
      throw new Error(`setHealth takes 1–${max}`);
    }
    const session = this.session as GameSession;
    if (!session.replaceRecord) throw new Error('setHealth is not available here');
    session.replaceRecord({ ...session.record, health: points });
    // Also while frames are suspended (the references).
    this.updateHealthHud();
  }

  /** Test tool: hands any value to the session as an action and returns the answer. */
  private testSubmit(action: unknown): ActionResult | null {
    this.lastResult = null;
    this.session.submit(action as Action);
    this.updateTarget();
    return this.lastResult;
  }

  /** Whether the player has not unlocked a recipe yet (Adventure only). */
  private recipeLocked(recipe: number): boolean {
    if (this.gameMode !== 'gathering') return false;
    return !recipeUnlocked(recipe, this.session.record, this.progress, this.tables);
  }

  /** `getState().progress`: the book and the player's level; null in Creative. */
  private progressState(): GameState['progress'] {
    if (this.gameMode !== 'gathering') return null;
    const xp = this.session.record.xp;
    const chapter = openChapter(this.progress, this.tables);
    const tracked = this.trackedNow();
    return {
      level: levelOf(xp, this.tables),
      xp,
      nextLevelXp: nextLevelXp(xp, this.tables),
      chapter: chapter?.id ?? null,
      done: [...this.progress.done],
      tasks: chapter
        ? tasksOf(chapter.id, this.tables).map((task) => ({
            id: task.id,
            count: countOf(this.progress, task),
            goal: task.count,
            done: this.progress.done.includes(task.id),
          }))
        : [],
      notice: this.progressNoticeText(),
      ghosts: this.renderer.ghosts.cells.map((c) => ({ ...c })),
      tracked: tracked
        ? { id: tracked.id, text: `${tHelp(tracked.label)}  ${this.trackerCountShown}` }
        : null,
      // Read for the test API; the record field is set only by the action layer.
      track: this.session.record.track,
    };
  }

  /** The radar for the test API (Phase 8 part B1). */
  private radarState(): GameState['radar'] {
    const circle = this.radar.circleState();
    return {
      unlocked: this.radarUnlocked(),
      setting: this.settings.radar,
      shown: this.radar.circle.shown && this.radarCircleWanted(),
      focus: this.radar.focusKey,
      entries: circle.entries,
      beyond: circle.beyond,
      scans: this.radar.scanCount,
      draws: this.radar.drawCount,
      zoom: this.radar.zoomRadii,
      layers: this.radar.layerStates.map((l) => ({ key: l.key, state: l.state, on: l.on })),
      north: this.radar.circle.northAt,
      size: this.radar.circle.size,
      warning: this.radar.circle.warningAt,
      borders: this.radar.circleOverlay.borders.map((b) => b.k),
      zones: this.radar.circle.zones,
    };
  }

  /** The Map tab while it is open, for the test API; undefined otherwise. */
  private mapState(): GameState['map'] {
    const open = this.inventoryOpen && this.inventoryScreen.currentTab === 'map';
    if (!open) return undefined;
    const map = this.inventoryScreen.map;
    return {
      locked: map.isLocked,
      entries: map.isLocked ? [] : map.entries,
      legend: map.isLocked ? [] : map.legendTexts,
      draws: this.radar.mapDrawCount,
      symbols: map.isLocked ? [] : map.symbols,
      zoom: this.radar.zoomRadii.map,
      rings: map.isLocked ? [] : map.ringLabels,
      toggles: { ...this.settings.mapLayers },
      scaleBoxes: map.isLocked ? [] : map.scaleBoxes,
      arrows: map.isLocked ? [] : map.arrows,
      zones: map.isLocked ? [] : map.zones,
      protected: map.isLocked ? [] : map.protectedRects,
      borders: map.isLocked ? [] : map.borders,
    };
  }

  /** The progress notice shown now, or null. */
  private progressNoticeText(): string | null {
    return this.progressShown?.text ?? null;
  }

  private getState(): GameState {
    const p = this.player;
    const stats = this.renderer.getStats();
    const record = this.session.record;
    return {
      seed: this.world.seed,
      time: this.time,
      paused: this.paused,
      mode: this.gameMode,
      world: this.meta
        ? {
            id: this.meta.id,
            name: this.meta.name,
            generatorVersion: this.meta.generatorVersion,
            options: this.meta.options,
            chests: summarizeStates(this.world.states).filled,
          }
        : null,
      save: {
        dirty: this.autosave.dirty,
        lastError: this.autosave.lastError,
        location: this.meta ? (this.routed?.locationOf(this.meta.id) ?? 'device') : null,
        problem: this.meta ? this.currentSaveProblem() : null,
        lastSaveMs: this.lastSaveMs,
        lastLoadMs: this.lastLoadMs,
      },
      inventory: {
        slots: record.slots.map((slot) => (slot ? { ...slot } : null)),
        selected: record.selectedSlot,
      },
      touch: this.mode === 'touch',
      ui: {
        screen: this.splitOpen
          ? 'split'
          : this.chestOpen
            ? 'chest'
            : this.trashOpen
              ? 'trash'
              : this.guideOpen
                ? 'guide'
                : this.signOpen
                  ? 'sign'
                  : this.roadOpen
                    ? 'road'
                    : this.inventoryOpen
                      ? 'inventory'
                      : this.labTools.open
                        ? 'devtools'
                        : this.pauseScreen
                          ? this.screen
                          : 'play',
        tab: this.inventoryOpen ? this.inventoryScreen.currentTab : null,
        ...(this.chestOpen
          ? { chest: { ...this.chestOpen, viewers: this.chestScreen.viewerNames } }
          : {}),
        ...(this.signOpen ? { sign: { ...this.signOpen, ...this.signPanel.text } } : {}),
        ...this.roadState(),
        ...(this.guideOpen ? { guide: this.guidePanel.content } : {}),
        ...(this.splitOpen?.stack
          ? { split: { ...this.splitOpen.stack, amount: this.splitPicker.amount } }
          : {}),
        ...(this.trashOpen ? { trash: { ...this.trashOpen, text: this.trashConfirm.text } } : {}),
        ...(this.focus.description !== null ? { focus: this.focus.description } : {}),
        ...this.previewState(),
      },
      recipes: this.recipeStatuses().map((status) => ({
        id: status.id,
        name: getRecipe(status.id)?.name ?? '',
        craftable: status.craftable,
        missing: status.missing,
        stationMissing: status.stationMissing,
        locked: this.recipeLocked(status.id),
        // Story 2a: the world's tables (a story's own unlocks), the adventure's elsewhere.
        unlock: this.tables.recipeUnlocks.find((u) => u.recipe === status.id)?.unlock ?? {
          level: 1,
        },
      })),
      health: this.gameMode === 'creative' ? null : record.health,
      breath: this.breath.fraction,
      dead: this.death !== null,
      journey: this.lastJourney,
      respawn: record.respawn ? [...record.respawn] : null,
      progress: this.progressState(),
      radar: this.radarState(),
      ...(this.mapState() ? { map: this.mapState() } : {}),
      smelting: this.smeltView(),
      lab: this.lab ? { id: this.lab.scenario.id, name: this.lab.scenario.name } : null,
      story:
        this.story && this.meta?.story
          ? { id: this.story.id, name: english(this.story.name), version: this.meta.story.version }
          : null,
      flags: sortedFlags(this.flags),
      devTools: this.lab
        ? {
            open: this.labTools.open,
            invulnerable: this.labTools.invulnerable,
            message: this.labTools.message,
            map: this.mapDev,
            zoneOutlines: this.renderer.zoneOutlines.count,
          }
        : null,
      bench: this.benchState(),
      net: this.netState(),
      player: {
        name: this.mp.identity.name,
        choice: this.mp.identity.look,
        look: this.mp.look,
        x: p.x,
        y: p.y,
        z: p.z,
        yaw: p.yaw,
        pitch: p.pitch,
        mode: p.mode,
        onGround: p.onGround,
        inWater: p.inWater,
      },
      chunks: {
        loaded: this.chunkManager.loaded,
        pending: this.chunkManager.pending,
        meshed: this.chunkManager.meshed,
        generated: this.world.chunkCount,
        lit: this.world.litCount,
        relight: this.chunkManager.relight,
      },
      perf: this.perf.summary(performance.now()),
      frames: this.framesDrawn,
      framesSuspended: this.framesSuspended,
      settings: {
        brightness: this.settings.brightness,
        padSensitivity: this.settings.padSensitivity,
        padInvertY: this.settings.padInvertY,
        collideLeaves: this.settings.collideLeaves,
        radar: this.settings.radar,
        radarSize: this.settings.radarSize,
        mapZoom: this.settings.mapZoom,
        circleZoom: this.settings.circleZoom,
        mapSymbolSize: this.settings.mapSymbolSize,
        mapLayers: { ...this.settings.mapLayers },
      },
      pad: this.gamepad.state(this.padActive),
      render: {
        drawCalls: stats.drawCalls,
        triangles: stats.triangles,
        geometries: stats.geometries,
        fov: this.renderer.fov,
        pixelRatio: this.renderer.pixelRatio,
        renderDistance: this.settings.renderDistance,
      },
      selectedSlot: this.selectedSlot,
      breaking: this.breakView(),
      target: this.target
        ? {
            x: this.target.x,
            y: this.target.y,
            z: this.target.z,
            id: this.target.id,
            face: this.target.face,
          }
        : null,
    };
  }

  private benchState(): GameState['bench'] {
    if (!this.benchPhase) return null;
    const progress = this.bench?.runner.progress;
    return {
      phase: this.benchPhase,
      suite: this.benchSuite,
      index: progress?.index ?? 0,
      total: progress?.total ?? 0,
      scenario: progress?.scenario ?? null,
      reason: this.benchPhase === 'interrupted' ? this.benchStop : null,
      figures: this.bench?.figures ?? this.lastBenchFigures,
    };
  }

  /** `tell`: the room hears of the jump at once (a guest's journey tells it when its picture returns). */
  private setPlayer(patch: PlayerPatch, tell = true): void {
    const p = this.player;
    if (patch.x !== undefined) p.x = patch.x;
    if (patch.y !== undefined) p.y = patch.y;
    if (patch.z !== undefined) p.z = patch.z;
    // Fly mode cannot be entered in a Gathering world, also not by a test.
    if (patch.mode !== undefined && (patch.mode === 'walk' || this.gameMode === 'creative')) {
      p.mode = patch.mode;
    }
    p.vx = 0;
    p.vy = 0;
    p.vz = 0;
    // Route angles through applyLook so they are wrapped and clamped like mouse input.
    const yaw = patch.yaw ?? p.yaw;
    const pitch = patch.pitch ?? p.pitch;
    p.yaw = 0;
    p.pitch = 0;
    applyLook(p, yaw, pitch);
    this.rememberPosition();
    // A teleport is never a fall; a fall from where it puts the player is.
    this.fallTracker.reset(p.y);
    this.markMetaDirty();
    // The others snap to the new place instead of seeing the player glide there.
    if (tell) this.mp.noteTeleport();
    // A teleport changes which chunks are needed: not idle until the next frame says so.
    this.updateChunkCenter();
  }

  private testStep(n: number): void {
    for (let i = 0; i < n; i++) {
      this.simulate();
      // The room's step clock moves with the simulation (`?roomclock=step`).
      this.mp.advance(1);
    }
    this.mp.settle();
    this.updateChunkCenter();
    this.draw(1);
  }

  /** Test tool: the view to a drawn creature's centre (Phase 9 part C). */
  private testAimAt(id: number): boolean {
    const at = this.creatures.drawnAt(id);
    if (!at) return false;
    const p = this.player;
    const dx = at.x - p.x;
    const dy = at.y + at.height / 2 - eyeY(p);
    const dz = at.z - p.z;
    const flat = Math.hypot(dx, dz);
    p.yaw = 0;
    p.pitch = 0;
    applyLook(p, Math.atan2(-dx, -dz), Math.atan2(dy, flat));
    this.rememberPosition();
    this.updateTarget();
    return true;
  }

  private updateChunkCenter(): void {
    this.chunkManager.setCenter(toChunkCoord(this.player.x), toChunkCoord(this.player.z));
    if (!this.chunksIdle()) this.framesSinceIdle = 0;
  }

  private createTestApi(): TestApi {
    return {
      isReady: () =>
        this.meta !== null && !this.journey && this.chunksIdle() && this.framesSinceIdle > 0,
      whenIdle: () =>
        new Promise<void>((resolve) => {
          this.idleWaiters.push(resolve);
        }),
      getState: () => {
        this.updateTarget();
        return this.getState();
      },
      setPlayer: (patch) => this.setPlayer(patch),
      look: (dx, dy) => {
        // As the mouse: it turns nothing while the inventory is open.
        if (!this.overlayOpen) this.applyLookPixels(dx, dy);
      },
      hotbarLabel: () => this.hud.labelText,
      infoLine: () => {
        if (this.chestScreen.isVisible) return this.chestScreen.infoText;
        return this.inventoryScreen.isVisible ? this.inventoryScreen.infoText : '';
      },
      getBlock: (x, y, z) => this.world.getBlock(x, y, z),
      getChest: (x, y, z) => {
        const state = this.world.getState(x, y, z);
        return state ? state.slots.map((s) => (s ? { item: s.item, count: s.count } : null)) : null;
      },
      setBlock: (x, y, z, id) => this.testSetBlock(x, y, z, id),
      submit: (action) => this.testSubmit(action),
      surfaceY: (x, z) => this.world.surfaceY(x, z),
      terrainChecksum: (cx, cz) =>
        terrainChecksumAt(this.world.seed, this.world.gen, cx ?? 0, cz ?? 0),
      caveSites: () => {
        const terrain = getTerrain(this.world.seed, this.world.gen);
        return terrain instanceof TerrainV3 ? caveSites(terrain) : null;
      },
      lootSites: () => {
        const terrain = getTerrain(this.world.seed, this.world.gen);
        return terrain instanceof TerrainV4 ? lootSites(terrain) : null;
      },
      getLight: (x, y, z) => this.lightAt(x, y, z),
      verifyLight: () => this.world.verifyLight(),
      lightChecksum: () => lightChecksumOf((cx, cz) => this.world.lightOf(cx, cz)),
      setTime: (t) => {
        this.time = wrapTime(t);
        this.mp.setTime(this.time);
        this.markMetaDirty();
      },
      save: () => this.saveNow(),
      saveNow: () => this.saveNow(),
      give: (item, count, player) => this.testGive(item, count, player),
      setHealth: (points) => this.testSetHealth(points),
      holdRestFade: (on) => this.hurtEffects.hold(on),
      setBreath: (fraction) => {
        this.breath.set(fraction);
        this.updateHealthHud();
      },
      hurt: (cause, blocks) =>
        this.testSubmit(
          blocks === undefined ? { kind: 'hurt', cause } : { kind: 'hurt', cause, blocks },
        ),
      setCollideLeaves: (on) => this.useSettings({ ...this.settings, collideLeaves: on }),
      setMapZoom: (i) => this.changeMapSettings({ mapZoom: i }),
      setCircleZoom: (i) => this.changeMapSettings({ circleZoom: i }),
      setMapSymbolSize: (i) => this.changeMapSettings({ mapSymbolSize: i }),
      setLayer: (key, on) => this.toggleMapLayer(key, on),
      clearInventory: () => this.testClearInventory(),
      benchResult: () => (this.benchPhase === 'result' ? this.benchResult : null),
      netNetwork: () =>
        this.netConfig.signal ? this.loadNetwork(this.netConfig.iceServers) : Promise.resolve(null),
      glyphSheet: () => {
        if (!this.root.querySelector('.pad-glyph-sheet')) this.root.appendChild(glyphSheet());
      },
      figureSheet: () => {
        if (!this.root.querySelector('.figure-sheet')) this.root.appendChild(figureSheet());
      },
      creatureSheet: () => {
        if (!this.root.querySelector('.creature-sheet')) this.root.appendChild(creatureSheet());
      },
      creatures: () => this.creatures.creatures(),
      strikes: () => this.creatures.strikes(),
      camps: (radius) => this.creatures.camps(this.player, radius),
      spawnCamp: (species, x, z, count, tier) =>
        this.creatures.spawnCamp(species, x, z, count, tier === 2 ? 2 : 1),
      spawnGuardCamp: (x, y, z, tier) =>
        this.creatures.spawnGuardCamp(guardTestSite({ x, y, z }), tier === 2 ? 2 : 1),
      removeCreature: (id) => this.creatures.removeCreature(id),
      creatureChecksum: () => this.creatures.checksum(),
      labScenarios: () => SCENARIOS.map((sc) => ({ id: sc.id, name: sc.name, line: sc.line })),
      devTools: (open) => {
        if (open) this.openDevTools();
        else this.closeDevTools();
      },
      benchCreatures: () => ({ ...(this.bench?.creatures ?? this.lastBenchCreatures) }),
      benchHostile: () => ({ ...(this.bench?.hostile ?? this.lastBenchHostile) }),
      benchGuards: () => ({ ...(this.bench?.guards ?? this.lastBenchGuards) }),
      benchCreatureDraws: () => ({ ...(this.bench?.creatureDraws ?? this.lastBenchDraws) }),
      net: {
        host: (options) => this.mp.openRoom(options),
        join: (code, options) => this.joinRoom(code, options),
        rooms: () => this.mp.rooms(),
        leave: () => {
          if (this.mp.role === 'guest') {
            this.mp.leave();
            this.leaveGuestWorld('');
          } else {
            this.mp.leave();
          }
        },
        sendRaw: (message) => this.mp.sendRaw(message),
        dropConnection: () => this.mp.dropConnection(),
        links: () => this.mp.linkCounts(),
        selfId: () => this.mp.selfPeerId(),
        roomTime: () => this.mp.now(),
        clock: () => this.mp.clockMode,
        flush: () => this.mp.frame(this.mp.now()),
        tick: (steps) => {
          this.mp.advance(steps);
          this.mp.settle();
        },
      },
      suspendFrames: (on) => {
        this.framesSuspended = on;
      },
      openWorld: (name, seed, mode, progress) =>
        this.openNamedWorld(name, seed, mode ?? this.params.mode, progress),
      setProgress: (patch, player) => this.testSetProgress(patch, player),
      step: (n) => this.testStep(n),
      aimAt: (id) => this.testAimAt(id),
      hit: () => {
        this.updateTarget();
        if (!this.creatureTarget) return null;
        this.lastResult = null;
        this.attack(true);
        return this.lastResult;
      },
      attackCooldown: () => ({
        readyInMs: Math.max(0, this.hitReadyMs - this.nowMs()),
        buffered: this.bufferedPressMs !== null,
      }),
      lastFight: () => this.labTools.lastFight(),
      healthChange: () => this.hud.health.changeShown,
      showGuidePanel: (content) => {
        this.guidePanel.show({
          title: raw(content.title),
          text: raw(content.text),
          tasks: content.tasks.map(({ label, about }) =>
            about === undefined ? { label: raw(label) } : { label: raw(label), about: raw(about) },
          ),
        });
        this.guideOpen = { kind: 'ending' };
        this.guideFromBook = false;
        this.guidePanel.setVisible(true);
        this.hud.setVisible(false);
        this.updateTouchCover();
        this.syncFocus();
      },
      queueNotice: (text: string) => {
        this.progressQueue.push(raw(text));
        this.advanceProgressNotice();
      },
      targetFrame: () => this.targetFrameUi.shown,
      floatNumbers: () => this.floatNumbers.live(),
      target: () => {
        this.updateTarget();
        if (this.creatureTarget) return { kind: 'creature', id: this.creatureTarget.id };
        return this.target ? { kind: 'block', id: this.target.id } : { kind: null };
      },
      eat: () => {
        this.lastResult = null;
        this.testEatHeld = true;
        try {
          this.testStep(Math.ceil(EAT_MS / (SIM_DT * 1000)) + 1);
        } finally {
          this.testEatHeld = false;
        }
        return this.lastResult;
      },
      holdEat: (on) => {
        this.testEatHeld = on;
      },
    };
  }
}
