// Central game constants. Pure data: may be imported from every layer.

export const CHUNK_SIZE = 16;
export const WORLD_HEIGHT = 128;
export const CHUNK_VOLUME = CHUNK_SIZE * CHUNK_SIZE * WORLD_HEIGHT;
export const SEA_LEVEL = 48;

export const RENDER_DISTANCE_DEFAULT = 8;
export const RENDER_DISTANCE_MIN = 2;
export const RENDER_DISTANCE_MAX = 16;
export const TEST_RENDER_DISTANCE = 4;
export const CHUNK_BUDGET_MS = 6;
/** The debug overlay's performance numbers cover this long. */
export const PERF_WINDOW_MS = 10_000;
/** A frame that takes longer than this is counted as a long frame (below 30 per second). */
export const LONG_FRAME_MS = 33;

export const FOG_START_FACTOR = 0.6;
export const UNDERWATER_FOG_NEAR = 1;
export const UNDERWATER_FOG_FAR = 24;

/**
 * Version of the terrain generator that worlds of the "New world" form get (stored per
 * world). The automatic world of `?test=1` stays version 1 (Phase 7 part A).
 */
export const GENERATOR_VERSION = 4;
// --- Generator 3: caves (Phase 8 part B2a). Tuned to the face budget; never change a value
// after the merge (generator 3 is then frozen; a change is a generator 4).

/** Carving never reaches below this cell (the bedrock and the cell above it stay). */
export const BEDROCK_SAFE_Y = 3;
/** Edge length of a cave region in columns; its hash decides its tunnels. */
export const CAVE_REGION = 64;
/** A tunnel stays within this many blocks of its region on every side. */
export const CAVE_REACH = 32;
/** Tunnel radius range (blocks): 3 to 5 blocks wide. */
export const CAVE_RADIUS_MIN = 1.8;
export const CAVE_RADIUS_MAX = 2.4;
/** Tunnels per region: 0 to this many, decided by the region's hash. */
export const CAVE_TUNNELS_MAX = 4;
/** Share of tunnels that are entrances (open at the surface). */
export const CAVE_ENTRANCE_SHARE = 0.7;
/** Entrances start only on dry land up to this surface height. */
export const CAVE_ENTRANCE_MAX_Y = 84;
/** Entrances descend to a hashed height in this range. */
export const CAVE_TARGET_MIN_Y = 16;
export const CAVE_TARGET_MAX_Y = 30;
/** Edge length of a ravine region in columns and the chance that one holds a ravine. */
export const RAVINE_REGION = 256;
export const RAVINE_CHANCE = 0.5;
/** Mine shafts: a jittered grid of cells of this size, a chance per cell. */
export const SHAFT_GRID = 160;
export const SHAFT_CHANCE = 0.7;
/** A shaft's footprint columns differ in height by at most this much. */
export const SHAFT_MAX_HEIGHT_DIFF = 4;

/** Generator 2 spawn: at least this many trunks within `SPAWN_WOOD_RADIUS` (Chebyshev). */
export const SPAWN_MIN_TREES = 8;
export const SPAWN_WOOD_RADIUS = 40;
/** Generator 2 spawn: rings searched for a spot with wood before the plain rule applies. */
export const SPAWN_WOOD_RINGS = 256;
/** Land at or above this height (shifted by noise) is bare rock without soil. */
export const ROCK_HEIGHT = 80;
/** Largest shift of the rock line by its low-frequency noise, in blocks. */
export const ROCK_HEIGHT_SHIFT = 4;
/** A land column this much higher or lower than a direct neighbour is bare rock. */
export const ROCK_SLOPE = 3;
export const COAL_MIN_Y = 12;
export const COAL_MAX_Y = 110;
export const IRON_MIN_Y = 4;
export const IRON_MAX_Y = 44;
/** Clay needs at least this much water above the lake bed. */
export const CLAY_MIN_WATER_DEPTH = 2;
/** Clay replaces this many blocks from the top of the lake bed. */
export const CLAY_DEPTH = 2;

export const TILE_SIZE = 32;
export const ATLAS_TILES_PER_ROW = 8;
/** Fixed seed for the tile painters: textures do not vary with the world seed. */
export const TEXTURE_SEED = 0x7e57ab1e;

export const FACE_SHADE_TOP = 1.0;
export const FACE_SHADE_NORTH_SOUTH = 0.8;
export const FACE_SHADE_EAST_WEST = 0.65;
export const FACE_SHADE_BOTTOM = 0.5;
export const AO_LEVELS: readonly number[] = [1.0, 0.8, 0.65, 0.5];
export const WATER_SURFACE_DROP = 1 / 8;

/** Brightest light level of a cell; sky light and block light both run from 0 to this. */
export const LIGHT_MAX = 15;
/** Light lost in a leaf or water block, on top of the one level every step costs. */
export const LEAVES_OPACITY = 1;
export const WATER_OPACITY = 1;
/** Block light of a torch in its own cell; it reaches 13 cells further. */
export const TORCH_LIGHT = 14;
/**
 * Polish 4a: a held light block lights its surroundings by its emission minus this (a torch in
 * hand: 12, placed: 14); render only, never stored (a conservative feel value).
 */
export const HELD_LIGHT_DROP = 2;
/** Polish 4a: another player's held light sits this high above their feet (the hand). */
export const HELD_LIGHT_HAND_HEIGHT = 1.1;
/** Polish 4a: how many held lights the shaders take at once (the nearest first). */
export const HELD_LIGHTS_MAX = 4;
/** Kit 1b: the glowing wardstone's block light, so a boundary shows at night. */
export const WARDSTONE_LIGHT = 10;
/** Trial 1h: a burning keepers' lamp: it lights the place it stands in by night. */
export const KEEPERS_LAMP_LIGHT = 12;
/** Story 2a: the block light of Emberglass (a torch's, so a wall of it lights a room). */
export const EMBERGLASS_LIGHT = 14;
/** Camp 1a: the block light of a campfire (a torch's 14 less one; it reaches 12 cells further). */
export const CAMPFIRE_LIGHT = 13;
/** The box a campfire is aimed at with (and its target outline): 14/16 × 8/16 × 14/16 of a block. */
export const CAMPFIRE_AIM_WIDTH = 14 / 16;
export const CAMPFIRE_AIM_HEIGHT = 8 / 16;
/**
 * The box a torch is aimed at with (and its target outline), in blocks: wider than the
 * drawn stick so a finger can hit it, and as high as the flame. It stands on the cell's
 * floor, centred.
 */
export const TORCH_AIM_WIDTH = 6 / 16;
export const TORCH_AIM_HEIGHT = 14 / 16;
/** Brightness of a light level on screen: (level ÷ 15) to this power. */
export const LIGHT_GAMMA = 1.5;
/** Colour of block light at full strength: warm, like fire. */
export const TORCH_TINT: readonly [number, number, number] = [1.0, 0.86, 0.62];
/**
 * The darkest a place gets on screen, as a share of full daylight. The Brightness setting
 * moves it between the two ends; the light values themselves never change with it.
 */
export const MIN_LIGHT_DARKEST = 0.02;
/** The floor at the default Brightness (the middle of the slider). */
export const MIN_LIGHT_DEFAULT = 0.11;
/**
 * The floor with the slider at its top (Phase 4 part B: 0.20 → 0.35). Dark values lose
 * more on screen than the factor says (the sRGB curve is linear near black), and a phone
 * at night needs the top of the slider to show about a fifth of daylight (AC8.2).
 */
export const MIN_LIGHT_BRIGHTEST = 0.35;
export const BRIGHTNESS_DEFAULT = 0.5;

export const PLAYER_WIDTH = 0.6;
export const PLAYER_HEIGHT = 1.8;
export const PLAYER_EYE_HEIGHT = 1.62;
export const FOV_DEFAULT = 75;
export const FOV_MIN = 60;
export const FOV_MAX = 110;
export const MOUSE_SENSITIVITY_DEFAULT = 1;
export const MOUSE_SENSITIVITY_MIN = 0.2;
export const MOUSE_SENSITIVITY_MAX = 3;
/** Radians of rotation per pixel of mouse movement at sensitivity 1. */
export const LOOK_RADIANS_PER_PIXEL = 0.0025;
export const MAX_PITCH = (89 * Math.PI) / 180;

export const SIM_HZ = 60;
export const SIM_DT = 1 / SIM_HZ;
/** Upper bound of simulation steps per rendered frame, so a slow frame cannot spiral. */
export const MAX_STEPS_PER_FRAME = 5;

export const WALK_SPEED = 4.3;
export const SPRINT_SPEED = 5.6;
export const GROUND_ACCEL = 60;
export const AIR_ACCEL = 12;
export const GRAVITY = 28;
/** Gives a jump apex of about 1.25 blocks with the discrete 60 Hz integration. */
export const JUMP_SPEED = 8.6;
export const MAX_FALL_SPEED = 50;
export const FLY_SPEED = 10;
export const FLY_SPRINT_SPEED = 20;
export const FLY_ACCEL = 60;
export const SWIM_SPEED = 2.2;
export const SWIM_ACCEL = 20;
export const SWIM_SINK_SPEED = 2;
export const SWIM_RISE_SPEED = 3;
export const SWIM_VERTICAL_ACCEL = 30;
/**
 * Upward speed while jumping against a bank with the feet still in water. Leaving the
 * water at this speed lifts the feet about 1.1 blocks: enough for a bank one block
 * above the water surface, not for two.
 */
export const SWIM_EXIT_SPEED = 8;
export const VOID_Y = -20;

export const REACH = 5;
/** Slack for the reach check of the action layer (block centre against the actor's eye). */
export const REACH_TOLERANCE = 1.5;
export const ACTION_REPEAT_MS = 250;
/** A workbench or furnace unlocks its recipes within this distance of the eye. */
export const STATION_REACH = 5;
/** A furnace recipe shows its progress bar this long before the item is made. */
export const SMELT_MS = 2000;
/**
 * A held "Craft" makes its first item after this long, so that a finger resting on the
 * button before it scrolls the list does not craft (polishing session 1).
 */
export const CRAFT_HOLD_DELAY_MS = 500;
/** After the first, holding "Craft" repeats at this interval. */
export const CRAFT_REPEAT_MS = 250;
/** Slots of a player's inventory; the first `HOTBAR_SLOTS` are the bar. */
export const INVENTORY_SLOTS = 36;
export const STACK_SIZE = 99;
/** Slots of a chest (Phase 8 part B3a): three rows of nine. */
export const CHEST_SLOTS = 27;
/**
 * Two activations of one slot of the chest screen within this many milliseconds of
 * simulation time, with nothing picked before the first, move its stack to the other side.
 */
export const QUICK_MOVE_MS = 350;
export const HOTBAR_SLOTS = 9;
/** A `break` may arrive this much before its time is up (Gathering). */
export const BREAK_TOLERANCE_MS = 100;
/** A pickup notice ("+1 Stone") and the "Inventory full" hint stay this long. */
export const NOTICE_MS = 1500;
/** Why a chosen part of a stack cannot be put down, on the info line (Language 1a). */
export const SPLIT_NOTICE_MS = 3000;
/** How long one progress notice ("Task done: …") shows, in simulation time (Phase 8). */
export const PROGRESS_NOTICE_MS = 3000;

/**
 * Polish 4a: sunrise to sunset (time of day in [0, 0.5)) lasts `DAY_SECONDS`, the night
 * (in [0.5, 1)) `NIGHT_SECONDS`; one cycle is 18 minutes. The time-of-day fraction keeps its
 * meaning, only its speed depends on the half (`timeAfter`).
 */
export const DAY_SECONDS = 12 * 60;
export const NIGHT_SECONDS = 6 * 60;
export const START_TIME_OF_DAY = 0.1;
/**
 * Daylight at midnight (Phase 4 part B: 0.25 → 0.14). On screen open ground then has about
 * 7 % of its noon brightness, a little above an unlit cave at the default Brightness.
 */
export const DAYLIGHT_MIN = 0.14;

export const TEST_VIEW_WIDTH = 960;
export const TEST_VIEW_HEIGHT = 540;

export const SETTINGS_STORAGE_KEY = 'markuscraft.settings.v1';

/** Stick deflection (0..1) below which the player does not move. */
export const TOUCH_STICK_DEADZONE = 0.15;
/** Finger travel in CSS pixels for full stick deflection. */
export const TOUCH_STICK_RADIUS = 60;
/** Stick deflection beyond which the player sprints. */
export const TOUCH_SPRINT_THRESHOLD = 0.9;
/** The stick can start in the left half of the view, below this fraction of its height. */
export const TOUCH_STICK_ZONE_TOP = 0.3;
/** Radians of rotation per CSS pixel of a look drag at touch sensitivity 1. */
export const TOUCH_LOOK_RADIANS_PER_PIXEL = 0.004;
export const TOUCH_SENSITIVITY_DEFAULT = 1;
export const TOUCH_SENSITIVITY_MIN = 0.2;
export const TOUCH_SENSITIVITY_MAX = 3;
/** Render distance in touch mode while no setting is stored. */
export const TOUCH_RENDER_DISTANCE_DEFAULT = 5;
export const PIXEL_RATIO_MAX = 2;
export const TOUCH_PIXEL_RATIO_MAX = 1.5;

/**
 * Version of the save format; a world saved by a newer version is not opened. Version 2
 * (Phase 6 part C) adds the guests of the world; version 1 records load without any.
 * Version 3 adds the world options, version 4 (Phase 8) the task book and the progress
 * fields of player records, version 5 (Polish 2) the tracked task of player records,
 * version 6 (Phase 8 part B3a) block states in chunk records and the book version,
 * version 7 (Phase 9 part B) the health of player records, version 8 (Kit 1a) the world's
 * story and flags.
 */
export const SAVE_FORMAT_VERSION = 10;
/**
 * Version of the task book (`progress.book` in the save, format 6). A world with a higher
 * book is "newer"; a lower one is upgraded on loading (`upgradeBook`). 1 = the 20 tasks
 * of Phase 8 part A and Fix Adventure 1; 2 = task 21 "Store 32 stone in a chest" in
 * chapter 3 (Phase 8 part B3a2).
 */
export const BOOK_VERSION = 2;
/** Guests a world keeps (items and place); beyond this the one seen longest ago goes. */
export const GUESTS_MAX = 32;
export const WORLD_NAME_MAX = 24;
export const DEFAULT_WORLD_NAME = 'My world';
/** Unsaved changes are written this long after the first of them. */
export const AUTOSAVE_INTERVAL_MS = 5000;
export const SAVE_DATABASE = 'markuscraft';

// --- Pi storage (Storage 1): `docs/storage-details.md`. Copies of `server/storage/protocol.mjs`
// (`server/storage/protocol.test.ts` checks they agree). Feel values: heartbeat, expiry, timeout.
/** Relative to the page, so no address of the Pi is ever written into the repository. */
export const PI_STORAGE_PATH = 'api/storage/v1/';
/** Site names the `pisite` parameter accepts (the server's pattern). */
export const STORAGE_SITE_PATTERN = /^[a-z0-9][a-z0-9-]{0,39}$/;
export const STORAGE_CHUNKS_PER_REQUEST = 256;
export const PI_LOCK_TTL_MS = 90_000;
export const PI_LOCK_HEARTBEAT_MS = 20_000;
export const PI_REQUEST_TIMEOUT_MS = 10_000;
/** Browsers refuse a keepalive request with a larger body (the limit is 64 KiB in all). */
export const PI_KEEPALIVE_MAX_BYTES = 60_000;

// --- Performance test (Phase 4 part P) ---

/** Raised when a scenario is added or the order of the suite changes. */
export const BENCH_SUITE_VERSION = 10;
/** Version of the result record and of the issue text built from it. */
export const BENCH_FORMAT_VERSION = 1;
export const BENCH_SEED = 1337;
/** The test world is generated by this version for ever, whatever new worlds get. */
export const BENCH_GENERATOR_VERSION = 1;
/** Noon; the clock stands still during a run. */
export const BENCH_TIME = 0.25;
/** Render distances of the two blocks of the full suite and of the quick suite. */
export const BENCH_RENDER_DISTANCES: readonly number[] = [5, 8];
export const BENCH_QUICK_RENDER_DISTANCES: readonly number[] = [2, 3];
/** Steps with the scenario's input before its measurement window opens. */
export const BENCH_WARMUP_STEPS = 120;
export const BENCH_QUICK_WARMUP_STEPS = 6;
/** The quick suite runs a scenario for its steps divided by this, but at least the minimum. */
export const BENCH_QUICK_DIVISOR = 20;
export const BENCH_QUICK_MIN_STEPS = 20;
/** A window that takes this many times its nominal duration is cut off. */
export const BENCH_CUT_FACTOR = 3;
/** Longest wait for idle chunks before the run goes on. */
export const BENCH_IDLE_TIMEOUT_MS = 120_000;
/** Chunk work of one frame above this counts for the chunk-work light. */
export const BENCH_CHUNK_WORK_LIMIT_MS = 30;
/** Upper edges of the histogram buckets, in ms; one more bucket holds everything above. */
export const BENCH_FRAME_EDGES: readonly number[] = [9, 12, 17, 22, 33, 50, 100, 250];
export const BENCH_CHUNK_EDGES: readonly number[] = [1, 2, 4, 6, 8, 12, 16, 30, 50, 100];
/** The `edit` scenario submits one action every this many steps. */
export const BENCH_EDIT_INTERVAL = 6;
/** The `fly` scenario lets go of the keys this many steps before its window ends. */
export const BENCH_FLY_STOP_STEPS = 20;
/** `torches`: the share of the window at its end in which the player moves past the line. */
export const BENCH_TORCH_MOVE_SHARE = 0.4;
/**
 * `players` (Phase 6 part E): three simulated guests walk arcs in front of the player at
 * these radii (blocks), at most this angle to either side, at walking speed.
 */
export const BENCH_GUEST_RADII: readonly number[] = [3.5, 6.5, 9.5];
export const BENCH_GUEST_ARC = Math.PI / 4;
/** Their looks: Ember, Moss and Plum. */
export const BENCH_GUEST_LOOKS: readonly number[] = [2, 5, 8];
/** Each guest acts every this many steps (place, then break the same block). */
export const BENCH_GUEST_EDIT_INTERVAL = 30;
/** Steps before each break in which the guest holds break (its arm swings). */
export const BENCH_GUEST_BUSY_STEPS = 15;
/** Smoothness light: share of long frames and 99th percentile, for green and for yellow. */
export const BENCH_LONG_SHARE_GREEN = 0.01;
export const BENCH_LONG_SHARE_YELLOW = 0.05;
export const BENCH_P99_GREEN_MS = 33;
export const BENCH_P99_YELLOW_MS = 50;
/** Chunk-work light: share of frames above `BENCH_CHUNK_WORK_LIMIT_MS`. */
export const BENCH_WORK_SHARE_GREEN = 0.001;
export const BENCH_WORK_SHARE_YELLOW = 0.01;
/** The device "slowed down" if the last `stand` has frames this much longer than the first. */
export const BENCH_THROTTLE_FACTOR = 1.2;
/**
 * Radar light (Map 1a): scan p95 and draw p95 (circle and map together) at most these;
 * yellow above, red above twice.
 */
export const BENCH_RADAR_SCAN_MS = 4;
export const BENCH_RADAR_DRAW_MS = 6;
/** The side of `radarWide`'s off-screen map in CSS px (a phone's map tab is about this). */
export const BENCH_RADAR_MAP_PX = 320;
/** The Web Workers line is decided at this render distance (the touch default). */
export const BENCH_WORKERS_RENDER_DISTANCE = 5;
/** Longest issue link, after encoding. */
export const BENCH_ISSUE_URL_MAX = 7000;
/** User agent and GPU name are cut to this length. */
export const BENCH_TEXT_MAX = 200;
export const BENCH_REPOSITORY = 'MarkusHornbach/MarkusCraft';
export const BENCH_LABEL = 'perf-run';
export const BENCH_STORAGE_KEY = 'markuscraft.lastPerfRun.v1';
/** After "Start" the view may settle (fullscreen) this long before anything is loaded. */
export const BENCH_START_DELAY_MS = 800;

// --- Controller (Phase 5) ---

/** Button value from which a button counts as down, and below which it counts as up again. */
export const PAD_BUTTON_DOWN = 0.5;
export const PAD_BUTTON_UP = 0.35;
/** Radial dead zone of both sticks; outside it the deflection is rescaled to 0..1. */
export const PAD_DEADZONE = 0.15;
/** Look rate = (rescaled deflection ^ exponent) × maximum × controller sensitivity. */
export const PAD_LOOK_EXPONENT = 2;
export const PAD_LOOK_MAX_RAD_PER_S = 3.0;
/** Held beyond this horizontal deflection, turning speeds up (the ramp). */
export const PAD_RAMP_THRESHOLD = 0.95;
export const PAD_RAMP_DELAY_MS = 250;
export const PAD_RAMP_MS = 400;
export const PAD_RAMP_FACTOR = 1.6;
/** A stick makes the controller the active source only when pushed this far. */
export const PAD_ACTIVATE_THRESHOLD = 0.5;
/** The left stick moves the focus in menus when pushed this far along one axis. */
export const PAD_NAV_THRESHOLD = 0.5;
/** Holding a direction in menus: first repeat after this delay, then at this interval. */
export const PAD_NAV_DELAY_MS = 400;
export const PAD_NAV_REPEAT_MS = 120;
/** The right stick scrolls a menu this many pixels per second at full deflection. */
export const PAD_SCROLL_PX_PER_S = 900;
/** Longest time one poll may account for (as the simulation's 0.25 s cap). */
export const PAD_MAX_ELAPSED_MS = 250;
export const PAD_SENSITIVITY_DEFAULT = 1;
export const PAD_SENSITIVITY_MIN = 0.2;
export const PAD_SENSITIVITY_MAX = 3;
/**
 * A browser "Back" this soon after the controller's B press is the same press. The time is
 * counted per frame, each frame (and the wait since the last one) at most
 * `BACK_PAIR_FRAME_MS`: a slow frame does not use up the window (fix-ci-flaky).
 */
export const BACK_PAIR_MS = 150;
export const BACK_PAIR_FRAME_MS = 25;

// --- Multiplayer (Phase 6) ---

/** Characters of room codes and test codes: no I, O, 0 or 1, which are easily mixed up. */
export const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
/** Length of the network test's own code (the part after `mc-<build>-t-`). */
export const NET_TEST_CODE_LENGTH = 4;
/** The PeerJS server's key (its default). */
export const PEERJS_KEY = 'peerjs';
/** Registering with the signaling server must succeed within this time. */
export const SIGNAL_TIMEOUT_MS = 15_000;
/** A data channel must open within this time after "Connect" (ICE). */
export const ICE_TIMEOUT_MS = 15_000;
/** The room list and the network test's list of others are refreshed this often. */
export const ROOM_LIST_REFRESH_MS = 3_000;
/** The network test: pings for the round-trip time, then bytes in messages of this size. */
export const NET_TEST_PINGS = 20;
export const NET_TEST_BYTES = 1_048_576;
export const NET_TEST_MESSAGE_BYTES = 16_384;
/** The pings and the transfer of the network test must be done within this time. */
export const NET_TEST_RUN_TIMEOUT_MS = 30_000;

// --- Multiplayer: rooms and sessions (Phase 6 part B) ---

/** Players in one room, the host included. */
export const NET_MAX_PLAYERS = 4;
/** Length of a room code (the part after `mc-<build>-r-`). */
export const ROOM_CODE_LENGTH = 6;
/** A room code that is taken is drawn again up to this many times. */
export const ROOM_CODE_ATTEMPTS = 5;
/** A room that does not answer `info` within this time is left out of the room list. */
export const INFO_TIMEOUT_MS = 3_000;
/** Joining fails if the world has not arrived within this time. */
export const JOIN_TIMEOUT_MS = 15_000;
/**
 * A join whose connection closes before the world arrived is tried again, within
 * `JOIN_TIMEOUT_MS`, up to this many attempts in all (Fix Join 1).
 */
export const JOIN_ATTEMPTS = 3;
/** Longest message the decoder accepts, in characters. */
export const MAX_MESSAGE_BYTES = 65_536;
/** A peer that sends this many invalid messages is disconnected. */
export const MAX_PROTOCOL_ERRORS = 20;
/** Longest part of the world's edits sent on joining, in characters. */
export const SNAPSHOT_PART_BYTES = 16_384;
/** The host sends a guest more only while less than this is queued in its channel. */
export const NET_QUEUE_HIGH_WATER = 262_144;
/** Chunks the host keeps generated on the side for actions far from its own player. */
export const AUTHORITY_CACHE_CHUNKS = 32;
/** A player's pose is sent at most this often, and only while it changes. */
export const POSE_SEND_HZ = 20;
/** Other players are drawn this far in the past, between two received poses. */
export const INTERP_DELAY_MS = 100;
/** A pose this many blocks from the last one is a jump, not a movement. */
export const SNAP_DISTANCE = 8;
/** A guest pings the host this often; the pong carries the time of day. */
export const PING_INTERVAL_MS = 1_000;
/** A peer that sent nothing for this long counts as lost. */
export const HEARTBEAT_TIMEOUT_MS = 5_000;
/** A guest whose earlier connection was silent this long may replace it (a reconnect). */
export const DUPLICATE_STALE_MS = 2_500;
/** A guest that lost the host tries again this often, for this long. */
export const RECONNECT_INTERVAL_MS = 2_000;
export const RECONNECT_WINDOW_MS = 10_000;
/** "<name> joined", "<name> left" and connection notices stay this long; at most this many. */
export const NET_NOTICE_MS = 5_000;
export const NET_NOTICES_MAX = 4;
/** Longest player name, after trimming. */
export const PLAYER_NAME_MAX = 16;
/** Poses beyond these bounds are dropped by the host. */
export const POSE_LIMIT_XZ = 30_000_000;
export const POSE_MIN_Y = -64;
export const POSE_MAX_Y = 512;
/** A new guest starts on free ground within this many blocks of the host. */
export const START_POSE_RADIUS = 3;

// --- Multiplayer: Gathering together (Phase 6 part C) ---

/**
 * A guest's `break` that reaches the host at most this much before its time is up is held
 * and decided when it is due (Wi-Fi jitter shortens the time between two messages).
 */
export const NET_BREAK_GRACE_MS = 400;
/** A guest's actions beyond this many within one second are refused (`rate`). */
export const ACTION_RATE_LIMIT = 30;
export const ACTION_RATE_WINDOW_MS = 1_000;
/** Where a device keeps its player key and name (per site). */
export const PLAYER_STORAGE_KEY = 'markuscraft.player.v1';

// --- Player figure (Phase 6 part D) ---

/**
 * The figure's parts in figure texels (width × height × depth). Proportions of this game's
 * own: a smaller head, thinner arms and a deeper body than the best-known blocky figure.
 * 11 + 11 + 7 = 29 texels tall, scaled to `PLAYER_HEIGHT`.
 */
export const FIGURE_LEG: readonly [number, number, number] = [4, 11, 4];
export const FIGURE_BODY: readonly [number, number, number] = [8, 11, 5];
export const FIGURE_ARM: readonly [number, number, number] = [3, 10, 3];
export const FIGURE_HEAD: readonly [number, number, number] = [7, 7, 7];
export const FIGURE_TEXELS_TALL = 29;
/** Largest swing of a leg while walking, in radians (reached at walking speed). */
export const FIGURE_LEG_SWING = 0.6;
/** Blocks walked per full step cycle (both legs once forward). */
export const FIGURE_STRIDE = 1.6;
/** The limbs come to rest this long after the player stops. */
export const FIGURE_SETTLE_MS = 200;
/** Time constant of the smoothed walking speed and direction. */
export const FIGURE_SPEED_SMOOTH_MS = 40;
/** Below this speed (blocks per second) a figure counts as standing. */
export const FIGURE_STAND_SPEED = 0.3;
/** Fastest turn of the body towards the walking direction, in radians per second. */
export const FIGURE_BODY_TURN = 8;
/** The head is never turned further than this from the body. */
export const FIGURE_HEAD_YAW_MAX = Math.PI / 4;
/** One swing of the right arm (breaking, placing). */
export const FIGURE_SWING_MS = 300;
/** Largest angle of that swing. */
export const FIGURE_SWING_ANGLE = 1.1;
/** A longer gap between two frames (a hidden tab) counts as this long for a figure. */
export const FIGURE_MAX_FRAME_MS = 1_000;

// The radar (Phase 8 part B1): `src/radar/CLAUDE.md`.
/** Horizontal distance of the radar's veins (the circle's rim, the map's edge). */
export const RADAR_RADIUS = 48;
/** A kind with no vein in range points to its nearest one up to this far. */
export const RADAR_FAR_RADIUS = 96;
export const RADAR_CIRCLE_PER_KIND = 4;
export const RADAR_MAP_PER_KIND = 8;
/** Over this 3D distance a vein shows no depth hint. */
export const RADAR_COARSE_DIST = 24;
/** Up to this 3D distance the hint is the exact height difference. */
export const RADAR_EXACT_DIST = 12;
/** In the coarse range a height difference within ± this is "level". */
export const RADAR_LEVEL_DY = 3;
/** At most one scan per this many simulation steps (only if something changed). */
export const RADAR_SCAN_STEPS = 15;
/** At most one draw per this many simulation steps. */
export const RADAR_DRAW_STEPS = 4;
/** The heading-up circle redraws after the view turned by this many degrees. */
export const RADAR_TURN_DEG = 2;
/** The circle's edge per setting "Radar circle size" (Small, Medium, Large); PC and touch. */
export const RADAR_CIRCLE_SIZES_PX: readonly number[] = [112, 168, 224];
export const RADAR_CIRCLE_TOUCH_SIZES_PX: readonly number[] = [88, 128, 168];
/** "Radar circle size": 0 Small, 1 Medium (the default), 2 Large. */
export const RADAR_SIZE_DEFAULT = 1;
export const RADAR_SIZE_MAX = 2;
// Places on the radar (Phase 8 part B2b): mine shafts and cave entrances.
/** Nearest places per place kind on the circle and on the Map tab. */
export const RADAR_CIRCLE_PLACES = 2;
export const RADAR_MAP_PLACES = 6;
/** A place kind with none in range points to its nearest place up to this far. */
export const RADAR_PLACE_FAR_RADIUS = 192;
/** `PlaceIndex` caches places per square region of this edge, at most this many regions. */
export const PLACE_REGION = 64;
export const PLACE_INDEX_REGIONS = 256;

// --- Creatures (Phase 9 part A1): `src/creatures/CLAUDE.md`. Species values live in `SPECIES`.

/** Most creatures active at once, on one screen. */
export const CREATURE_CAP = 32;
/** Creatures are stepped once per this many fixed steps (20 Hz in the 60 Hz loop). */
export const CREATURE_TICK_STEPS = 3;
/** Creatures decide what to do this often (per second); they move every creature tick. */
export const CREATURE_THINK_HZ = 4;
/** A creature never walks into a column whose ground lies further below its feet. */
export const CREATURE_MAX_DROP = 2;
/** Creatures farther than this from the camera are not drawn. */
export const CREATURE_DRAW_DISTANCE = 48;
/** Camps: one candidate per square cell of this edge, at this chance. */
export const CAMP_CELL = 48;
export const CAMP_CHANCE = 0.5;
/** A camp wakes with a player this close to its centre; it sleeps beyond the second radius. */
export const CAMP_WAKE_RADIUS = 48;
export const CAMP_SLEEP_RADIUS = 64;
/**
 * Ring 0, the safe zone around the spawn: no hostile camp inside. Set from the goal bot's
 * largest distance from the spawn plus 32, rounded up to 16, at least 96 (Phase 9A1 AC8.2):
 * measured 140.4 (the maximum of 12 worlds, `scripts/progressRun.ts`), so 176.
 */
export const SAFE_RADIUS = 176;
/** Beyond the safe zone, one difficulty ring per this many blocks. */
export const RING_WIDTH = 128;
/** Upward speed of a hopping creature's hop: clears one block (blocks per second). */
export const CREATURE_HOP_SPEED = 9;
/** A flee or wander may take a creature this far beyond its leash; then it returns. */
export const CREATURE_LEASH_SLACK = 6;
/** A wandering creature that has not moved a block in this long is stuck and despawns. */
export const CREATURE_STUCK_MS = 60_000;
/** Blocks walked per gait cycle: a hop, or a full stride of the legs. */
export const CREATURE_HOP_STRIDE = 1.1;
export const CREATURE_WALK_STRIDE = 1.2;
/** A creature that moved this far in one frame snapped: its gait starts again. */
export const CREATURE_SNAP_DISTANCE = 4;
/** Time constant of the gait's amplitude (ms) and the speed below which it rests. */
export const CREATURE_GAIT_SMOOTH_MS = 150;
export const CREATURE_STAND_SPEED = 0.3;
/** The largest cap the URL parameter `animals=` accepts (bench and load tests). */
export const ANIMALS_MAX = 64;
/** The bench scenario `animals` (Phase 9A1): creatures active, camps on a ring this wide. */
export const BENCH_CREATURES = CREATURE_CAP;
export const BENCH_ANIMAL_RING = 10;
/** Creatures per test camp of `animals`. */
export const BENCH_ANIMALS_PER_CAMP = 4;
/** The bench scenario `enemies` (Phase 9D1): Snarlstumps, 8 per tier, in four camps. */
export const BENCH_ENEMIES = 16;
export const BENCH_ENEMY_CAMPS = 4;
/** Animals of `enemies`, beside the Snarlstumps. */
export const BENCH_ENEMY_ANIMALS = 16;
/**
 * The bench scenario `guards` (Phase 9E1): four Cragkeeper test camps (two per tier) whose
 * chambers' centres lie on a ring this wide, so the walk passes their lunge range; 12
 * Snarlstumps and 16 animals on `animals`' ring.
 */
export const BENCH_GUARDS = 4;
export const BENCH_GUARD_RING = 6;
export const BENCH_GUARD_ENEMIES = 12;
export const BENCH_GUARD_ANIMALS = 16;

// --- Creatures in rooms (Phase 9 part A2): `src/creatures/CLAUDE.md`, "Rooms".

/** The host sends each guest its creatures this often (per second). */
export const CREATURE_SEND_HZ = 5;
/** A guest is sent the creatures within this many blocks (horizontal) of its pose. */
export const CREATURE_GUEST_RADIUS = 48;
/** A creature leaves a guest's interest set only this far beyond the radius (hysteresis). */
export const CREATURE_GUEST_SLACK = 4;
/** Guests draw creatures this far in the past, between two received positions. */
export const CREATURE_INTERP_DELAY_MS = 300;
/** A guest drops a creature it has not heard of for this long. */
export const CREATURE_GUEST_TIMEOUT_MS = 2_000;
/** The host sends a creature that did not change at least this often, so it is not dropped. */
export const CREATURE_KEEPALIVE_MS = 1_000;
/**
 * Delta rows (Phase 9 part E2): every creature in a guest's set gets an absolute row at
 * least this often, so a guest that missed a delta is back in step soon.
 */
export const CREATURE_ABSOLUTE_MS = 2_000;
/** A delta row's position components stay within ± this many `CREATURE_POS_UNIT` steps. */
export const CREATURE_DELTA_MAX = 1024;
/** Chunks of `AUTHORITY_CACHE_CHUNKS` the host's creatures leave for guests' actions. */
export const CREATURE_FAR_RESERVE = 8;
/** Creature ticks the host makes up after a stall at most; beyond, it skips ahead. */
export const CREATURE_CATCH_UP_TICKS = 20;

// --- Health (Phase 9 part B): `src/health/CLAUDE.md`. Feel values "Gentle" (plan 6.2).

/** Health points of a full player: five hearts of four quarters. */
export const HEALTH_MAX = 20;
/** The most health any rule gives a player (Trial 1c: level 7 of Story 3), the save's limit. */
export const HEALTH_CAP = 32;
/** A drop up to this many blocks never hurts. */
export const FALL_FREE_BLOCKS = 4;
/** Points per whole block of a drop beyond `FALL_FREE_BLOCKS`. */
export const FALL_DAMAGE_PER_BLOCK = 1;
/** Head under water this long (ms) before drowning starts. */
export const BREATH_MS = 20_000;
/** Empty to full breath with the head out of the water (ms). */
export const BREATH_REFILL_MS = 2_000;
/** One drowning tick per interval (ms) while breath is 0. */
export const DROWN_INTERVAL_MS = 2_000;
/** Points per drowning tick. */
export const DROWN_DAMAGE = 2;
/** No regeneration this long (ms) after the last damage. */
export const REGEN_DELAY_MS = 5_000;
/** One point per interval (ms) after the delay. */
export const REGEN_INTERVAL_MS = 2_000;
/** No damage this long (ms) after a respawn. */
export const RESPAWN_PROTECTION_MS = 3_000;
/** The death overlay shows this long (ms, simulation time) before the respawn. */
export const DEATH_OVERLAY_MS = 2_000;
/** The red edge flash on every hit (ms). */
export const HURT_FLASH_MS = 300;
/** The bot's lowest health over a run (plan 6.8, decision 7). */
export const BOT_MIN_HEALTH = 8;
/** A player's reaction: the bot reacts to a wind-up or telegraph this long after it started (ms). */
export const BOT_REACTION_MS = 300;
/** Below this health with no food the bot retreats and waits for full health. */
export const BOT_RETREAT_BELOW = BOT_MIN_HEALTH + 4;
/** Balance 1: a duel of the simulator ends after this much simulation time (ms). */
export const DUEL_TIMEOUT_MS = 120_000;
/** A guest's reported fall is capped to its highest pose of this window (ms, 9B2 6.12). */
export const NET_FALL_WINDOW_MS = 10_000;
/** … minus its current pose, plus this many blocks (late poses, the eye of a jump). */
export const NET_FALL_MARGIN = 2;
/** A guest's drowning ticks may come this much (ms) sooner than `DROWN_INTERVAL_MS`. */
export const NET_DROWN_SLACK_MS = 250;

// --- Hunting (Phase 9 part C): `src/hunting/CLAUDE.md`. Feel values "Gentle" (plan 6.2).

/** Health of a Tufthop and of a Bramblebuck (fields of the species table). */
export const TUFTHOP_HEALTH = 4;
export const BRAMBLEBUCK_HEALTH = 10;
/** A melee attack's values (Balance 1): damage, cooldown after a hit (ms), reach (blocks). */
export interface MeleeValues {
  readonly damage: number;
  readonly cooldownMs: number;
  readonly reach: number;
}
/** The hand and every item that is no tool or weapon (Balance 1, plan 6.2). */
export const MELEE_HAND: MeleeValues = Object.freeze({ damage: 1, cooldownMs: 400, reach: 2.5 });
/** Any pickaxe, axe or shovel, any tier. */
export const MELEE_TOOL: MeleeValues = Object.freeze({ damage: 2, cooldownMs: 500, reach: 2.5 });
/** The antler spear (a field of the item table): longer, but slower and weaker than a sword. */
export const SPEAR_MELEE: MeleeValues = Object.freeze({ damage: 5, cooldownMs: 700, reach: 3.5 });
/** The session accepts a hit whose eye is this much beyond the item's reach (blocks). */
export const MELEE_REACH_TOLERANCE = 0.5;
/** The session refuses hits before the ready time minus this (ms). */
export const ATTACK_COOLDOWN_SLACK_MS = 50;
/** A press during the cooldown is kept this long at most, then dropped (ms). */
export const ATTACK_BUFFER_MS = 300;
/** Horizontal push away from the hitter (blocks per second). */
export const CREATURE_KNOCKBACK = 4;
/** Upward speed with the push, a small hop (blocks per second). */
export const CREATURE_KNOCKBACK_UP = 3;
/** The red tint of a hit creature (ms). */
export const CREATURE_HURT_FLASH_MS = 250;
/** A killed creature falls over this long, then it is removed (ms). */
export const CREATURE_DEATH_MS = 600;
/** A hit creature flees this long, whatever the distance (ms). */
export const CREATURE_PANIC_MS = 4_000;
/** Creature boxes are grown by this much on each side for the crosshair (blocks), mouse. */
export const CREATURE_PICK_MARGIN = 0.1;
/** The same with touch or a controller (Balance 1): a moving target is harder to hold. */
export const CREATURE_PICK_MARGIN_PAD = 0.3;
/** Hold the place input this long to eat one piece (ms). */
export const EAT_MS = 1_200;
/** Health points a piece of raw and of cooked meat gives back. */
export const RAW_MEAT_HEAL = 2;
export const COOKED_MEAT_HEAL = 6;

// --- Hunting in rooms (Phase 9 part C2): `src/hunting/CLAUDE.md`, "Rooms".

/** The host checks a guest's hit against the creature's positions this far back (ms). */
export const HIT_REWIND_MS = 600;
/** Extra reach for a hit against a past position (blocks). */
export const HIT_REWIND_SLACK = 0.5;
/**
 * The host refuses a guest's hit before its ready time minus this (ms; Balance 1b, instead
 * of `ATTACK_COOLDOWN_SLACK_MS`): the delay of two hits may differ by this much.
 */
export const ROOM_HIT_SLACK_MS = 200;

// --- First enemies (Phase 9 part D1): `src/enemies/CLAUDE.md`. Feel values tuned by Balance 1a
// (the duel bands, `docs/balance-1a-report.md`).

/** Snarlstump health per tier (stone sword 6: 5 hits; iron sword 8: 5 hits). */
export const SNARL_HEALTH_1 = 27;
export const SNARL_HEALTH_2 = 40;
/** Chase speed per tier (blocks per second; the player walks at `WALK_SPEED` 4.3). */
export const SNARL_CHASE_SPEED_1 = 3.4;
export const SNARL_CHASE_SPEED_2 = 3.8;
/** A Snarlstump notices a player this close, horizontally (blocks). */
export const SNARL_AGGRO_RADIUS_1 = 10;
export const SNARL_AGGRO_RADIUS_2 = 12;
/** The wind-up before the slam: the creature stands still and rears back (ms). */
export const SNARL_WINDUP_MS_1 = 850;
export const SNARL_WINDUP_MS_2 = 850;
/** Health points a slam takes from a player. */
export const SNARL_DAMAGE_1 = 2;
export const SNARL_DAMAGE_2 = 2;
/** Rest after a slam before the next wind-up may start (ms). */
export const SNARL_COOLDOWN_MS_1 = 700;
export const SNARL_COOLDOWN_MS_2 = 700;
/** Tier 2's box and drawing are this much larger. */
export const SNARL_SCALE_2 = 1.2;
/** A wind-up starts when the gap between the boxes is at most this (blocks). */
export const SNARL_ENGAGE_GAP = 1.0;
/**
 * Balance 1: a camp starts at most one wind-up (or telegraph) per this interval (ms), so a
 * pulled camp's slams stay readable one by one.
 */
export const CAMP_WINDUP_GAP_MS = 500;
/** The slam hits when the gap between the boxes is at most this at its end (blocks). */
export const SNARL_STRIKE_REACH = 1.8;
/** … and the feet heights differ by at most this (blocks). */
export const SNARL_STRIKE_DY = 1.5;
/** Wandering speed (blocks per second). */
export const SNARL_WALK_SPEED = 1.2;
/** Wander radius around the camp centre (the species' leash). */
export const SNARL_LEASH = 8;
/** A killed Snarlstump comes back at its camp after this much simulation time (ms). */
export const SNARL_RESPAWN_MS = 300_000;
/** Snarlstumps per camp. */
export const SNARL_GROUP_MIN = 2;
export const SNARL_GROUP_MAX = 3;
/** A chase gives up beyond this distance from the camp centre (blocks). */
export const HOSTILE_CHASE_LEASH = 24;
/** A chase gives up when the target is beyond the aggro radius plus this (blocks). */
export const HOSTILE_LOSE_SLACK = 8;
/** A chase gives up after this long without getting one block closer (ms). */
export const HOSTILE_STUCK_MS = 5_000;
/** A Snarlstump notices only players at most this far up or down (blocks). */
export const HOSTILE_SIGHT_DY = 4;
/** Awake hostile creatures at most (within `CREATURE_CAP`). */
export const HOSTILE_CAP = 16;
/**
 * Enemies in rooms (Phase 9 part D2): a slam on a guest is decided this long after it, on
 * the host's clock; a pose of the guest out of reach arriving meanwhile makes it miss.
 */
export const STRIKE_GRACE_MS = 150;
/**
 * Story 3 H2: a guest this near to a dark area (blocks, horizontally) has the host light its
 * chunks on the side when its own world does not hold them; they go this long after it left (ms).
 */
export const SIDE_WORLD_RADIUS = 48;
export const SIDE_WORLD_DROP_MS = 20_000;
/** A guest's drawn creature glides to its planted place over this long when a wind-up arrives. */
export const CREATURE_EARLY_GLIDE_MS = 100;
/** Hostile camps: one candidate per square cell of this edge, at this chance. */
export const HOSTILE_CAMP_CELL = 96;
export const HOSTILE_CAMP_CHANCE = 0.6;
/** No hostile camp this close to an animal camp's centre (blocks). */
export const HOSTILE_CAMP_SPACING = 24;
/** The drawn wind-up: the arms rise over this long at its start (ms). */
export const SNARL_POSE_RAISE_MS = 200;
/** The drawn slam: arms and trunk swing forward and down over this long (ms). */
export const SNARL_POSE_SLAM_MS = 150;
/** After the slam the arms sink back to hanging over this long (ms). */
export const SNARL_POSE_REST_MS = 400;

// --- Guarded shafts (Phase 9 part E1): `src/guards/CLAUDE.md`. Feel values tuned by Balance 1a.

/** Cragkeeper health per tier (iron sword 8: 22 / 25 hits). */
export const CRAG_HEALTH_1 = 170;
export const CRAG_HEALTH_2 = 200;
/** Chase speed per tier (blocks per second). */
export const CRAG_CHASE_SPEED_1 = 3.0;
export const CRAG_CHASE_SPEED_2 = 3.3;
/** A Cragkeeper notices a player this close, horizontally (blocks), both tiers. */
export const CRAG_AGGRO_RADIUS = 8;
/** The slam's wind-up, planted (ms). */
export const CRAG_WINDUP_MS_1 = 900;
export const CRAG_WINDUP_MS_2 = 1000;
/** Health points a slam takes. */
export const CRAG_SLAM_DAMAGE_1 = 4;
export const CRAG_SLAM_DAMAGE_2 = 4;
/** Rest after a slam (ms). */
export const CRAG_COOLDOWN_MS_1 = 1_400;
export const CRAG_COOLDOWN_MS_2 = 1_200;
/** The lunge's telegraph: planted, the aim locked at its start (ms). */
export const CRAG_TELEGRAPH_MS_1 = 900;
export const CRAG_TELEGRAPH_MS_2 = 800;
/** Health points a lunge that hits takes. */
export const CRAG_LUNGE_DAMAGE_1 = 6;
export const CRAG_LUNGE_DAMAGE_2 = 7;
/** Standing still after every dash (ms). */
export const CRAG_DAZED_MS_1 = 900;
export const CRAG_DAZED_MS_2 = 700;
/** From one telegraph's start to the next at the earliest (ms). */
export const CRAG_LUNGE_COOLDOWN_MS = 4_000;
/** The gap band between the boxes in which a lunge may start (blocks). */
export const CRAG_LUNGE_MIN_GAP = 2.5;
export const CRAG_LUNGE_MAX_GAP = 5.5;
/** Speed of the dash (blocks per second). */
export const CRAG_LUNGE_SPEED = 14;
/** The dash runs to the locked spot plus this (blocks). */
export const CRAG_LUNGE_OVERSHOOT = 1.0;
/** The dash's longest length (blocks). */
export const CRAG_LUNGE_MAX = 6.5;
/** The dash hits if the gap between the boxes at its end is at most this (blocks). */
export const CRAG_LUNGE_HIT_GAP = 1.0;
/** The Cragkeeper's box, both tiers (the chamber is 3 high, the spiral 1 wide). */
export const CRAG_WIDTH = 1.3;
export const CRAG_HEIGHT = 2.4;
/** Slam and dash strike when the feet heights differ by at most this (blocks). */
export const CRAG_STRIKE_DY = 2.5;
/** Wander radius around its home cell (blocks). */
export const CRAG_LEASH = 2;
/** Wandering speed (blocks per second). */
export const CRAG_WALK_SPEED = 1.0;
/** The Cragkeeper's drawn crouch grows over this long at a telegraph's start (ms). */
export const CRAG_POSE_CROUCH_MS = 250;
/** The drawn slump eases in over this long when it is dazed (ms). */
export const CRAG_POSE_DAZE_MS = 200;
/** A killed Cragkeeper comes back after this much simulation time (ms). */
export const CRAG_RESPAWN_MS = 600_000;
/** A guard gives up at once when its target's feet are this far above the chamber's floor. */
export const GUARD_LOSE_DY = 8;
/** Awake guards at most (within `HOSTILE_CAP`). */
export const GUARD_CAP = 4;
/** Health salve moss heals; it stacks to this many. */
export const SALVE_MOSS_HEAL = 12;
export const SALVE_MOSS_STACK = 16;
/** The stone and the iron sword's melee values (Balance 1; the antler spear: `SPEAR_MELEE`). */
export const STONE_SWORD_MELEE: MeleeValues = Object.freeze({
  damage: 6,
  cooldownMs: 650,
  reach: 3,
});
export const IRON_SWORD_MELEE: MeleeValues = Object.freeze({
  damage: 8,
  cooldownMs: 650,
  reach: 3,
});
/** The bot looks for a guarded chamber within this distance of the spawn (blocks). */
export const GUARD_TRIP_RADIUS = 480;

// --- The lab's dev tools panel (Lab 1b): `docs/lab-details.md`, "Dev tools".

/** "Camp": the camp's centre lies this far ahead of the view, horizontally (blocks). */
export const DEV_CAMP_AHEAD = 8;
/** "Camp": the nearest land column within this distance of that spot is taken (blocks). */
export const DEV_CAMP_SEARCH = 4;
/** "Jump" to a camp: the nearest camp of the species within this distance (blocks). */
export const DEV_CAMP_NEAR = 256;
/** "Jump" to a camp: the player lands this far from its centre (blocks). */
export const DEV_CAMP_APPROACH = 4;
/** "Jump" to a place: a standing cell is searched this far up and down from it (blocks). */
export const DEV_SETTLE_RANGE = 8;

// --- Map (Map 1a): `src/radar/layers/CLAUDE.md`, `docs/architecture.md` "Radar on screen".

/** The Map tab's radius per zoom level (blocks); the default is the first (B1's view). */
export const MAP_ZOOM_RADII: readonly number[] = [48, 96, 192];
/** The circle's rim per zoom level (blocks); the default is the middle (B1's 48). */
export const CIRCLE_ZOOM_RADII: readonly number[] = [32, 48, 96];
export const MAP_ZOOM_DEFAULT = 0;
export const CIRCLE_ZOOM_DEFAULT = 1;
/** Ores reach at most this far at every zoom (the vein index covers about 150 blocks). */
export const MAP_ORE_RANGE = 96;
/** "Map symbol size" (Small, Medium, Large): symbol radius and label font in CSS px. */
export const MAP_SYMBOL_PX: readonly number[] = [4, 5, 6];
export const MAP_LABEL_PX: readonly number[] = [9, 10, 12];
export const MAP_SYMBOL_SIZE_DEFAULT = 1;
/** On the Map tab symbols grow with the canvas at most this much over the base square. */
export const MAP_SYMBOL_GROWTH = 1.3;
/** Two symbols may overlap by this share of the smaller radius before one gives way. */
export const MAP_OVERLAP_SHARE = 0.25;
/** A symbol that gives way is first drawn this much smaller. */
export const MAP_SHRINK = 0.6;
/** A tap on the touch circle: released within this long, moved less than this. */
export const MAP_TAP_MAX_MS = 300;
export const MAP_TAP_SLOP_PX = 10;

// --- Map 1b: `src/radar/layers/CLAUDE.md`.

/** The circle's warning edge shows within this many blocks of the next ring border outward. */
export const MAP_BORDER_WARN = 16;
/** The warning edge's arc on the circle's rim (degrees), centred away from the spawn. */
export const MAP_BORDER_WARN_ARC_DEG = 60;
/** Ring borders: line width in CSS px (at least 2, owner 2026-12-05) and the dash pattern. */
export const MAP_BORDER_LINE_PX = 2.5;
export const MAP_BORDER_DASH_PX: readonly number[] = [8, 5];
/** Task target markers search this far (blocks) from the feet; none found shows nothing. */
export const MAP_TARGET_RADIUS = 512;
/**
 * The target's pulsing ring: one phase per this many simulation steps, this many phases per
 * pulse (8 × 8 steps: about a second). It redraws only while the target is within a view.
 */
export const MAP_TARGET_PULSE_STEPS = 8;
export const MAP_TARGET_PULSE_PHASES = 8;
/** Animal camps per view (circle, map). */
export const RADAR_CIRCLE_CAMPS = 2;
export const RADAR_MAP_CAMPS = 8;

// --- Kit 1a (story kit: flags, areas, triggers): `src/story/CLAUDE.md`.

/** A world holds at most this many flags (save format 8). */
export const FLAGS_MAX = 512;
/** A flag name (or an area or trigger id) has at most this many characters. */
export const FLAG_NAME_MAX = 40;
/** `stepStory` evaluates a story's triggers at most this many passes per step (chains). */
export const STORY_TRIGGER_PASSES = 8;
/** A story holds at most this many areas and triggers. */
export const STORY_AREAS_MAX = 64;
export const STORY_TRIGGERS_MAX = 256;
/** A story's own task ids start here (its book's id range). */
export const STORY_TASK_MIN = 1000;
/** Kit 1b: a template's largest box (x × y × z cells), palette and marker count. */
export const TEMPLATE_MAX_X = 64;
export const TEMPLATE_MAX_Y = 48;
export const TEMPLATE_MAX_Z = 64;
export const TEMPLATE_PALETTE_MAX = 32;
/** Trial 1a: 64 (the Count Yard names a plate, a cell above it and a stone, nine times each). */
export const TEMPLATE_MARKERS_MAX = 32;
/** Kit 1b: a story's placements at most. */
export const STORY_PLACEMENTS_MAX = 64;
/** Story camps a story may name (Kit 1b). */
export const STORY_CAMPS_MAX = 16;
/** Map marks a story may name (Kit 1b). */
export const STORY_MARKS_MAX = 32;
/**
 * Kit 1b (plan 6.10): how far beyond a closed wall region a story's protection must reach
 * horizontally; `src/story/margin.test.ts` proves it with the real player physics (4, the
 * plan's number, let a sprint jump from a platform at wall height + 2 land on the walls).
 */
export const STORY_MARGIN = 5;
/** Kit 1c (plan 6.14): a sign text's lines at most, characters per line and per variant. */
export const SIGN_LINES_MAX = 8;
export const SIGN_LINE_CHARS = 48;
export const SIGN_TEXT_MAX = 280;
/**
 * Story rooms a: at most this many text variants a sign (`checkStory`); a room's
 * `result.sign` names the variant by its index (−1 to this − 1).
 */
export const SIGN_TEXTS_MAX = 128;
/** Story 3 H1: newest words a story may have; a room's `result.newest` names one by its index. */
export const STORY_NEWEST_MAX = 256;
/** Kit 1c: signs a story may name, and a sign's title at most. */
export const STORY_SIGNS_MAX = 64;
export const SIGN_TITLE_MAX = 32;
/** Trial 1f: a slate used again within this time of closing it opens on its other page (ms). */
export const SLATE_TURN_MS = 10_000;
/** Story 1a: chests a story may name (each at most `CHEST_SLOTS` stacks). */
export const STORY_CHESTS_MAX = 16;
/** Trial 1a: appearing entries a story may name, and the cells of one entry at most. */
export const STORY_APPEARING_MAX = 64;
export const STORY_APPEARING_CELLS_MAX = 256;
/** Story 1a: a trigger's notice (`say`) is at most this many characters, one line. */
export const STORY_SAY_MAX = 80;
/**
 * Story rooms a: at most this many `say` trigger ids in one `flags` message of a room (the
 * screen shows only the last anyway).
 */
export const STORY_SAID_MAX = 16;
/** Story 3 H1: at most this many codes in one `tell` of a room (words for one guest). */
export const TELL_CODES_MAX = 4;
/**
 * Story 1b: how long a trigger's notice stays on the notice line (simulation time): a
 * sentence needs longer than an item notice's `NOTICE_MS` (a conservative feel value).
 */
export const STORY_NOTICE_MS = 4000;
/** Story 3 H6: within so many blocks of an unused bowl one is told of it (`FireRules.near`). */
export const FIRE_NEAR_BLOCKS = 6;
/** Story 3 H6: and no more than so many blocks above or below it. */
export const FIRE_NEAR_HEIGHT = 3;
/** Story 3 H6: a notice keeps the line this long (ms) while another one waits, in every world. */
export const NOTICE_QUEUE_MIN_MS = 2500;
/** Story 3 H6: notices that wait at most; one more drops the oldest of them. */
export const NOTICE_QUEUE_MAX = 4;
/** Story 1b: a listed story's one-line description in the Story view at most. */
export const STORY_BLURB_MAX = 80;

// --- Guide 1a (guidance texts of a book): `docs/story-kit.md`, "Guiding the player".

/** A chapter's `intro` and a book's `ending` hold at most this many characters. */
export const GUIDE_LONG_MAX = 400;
/** A task's `about` (its description) at most; its first sentence at most `GUIDE_NOTICE_MAX`. */
export const GUIDE_ABOUT_MAX = 200;
export const GUIDE_NOTICE_MAX = 90;
/** One hint level at most. */
export const GUIDE_HINT_MAX = 200;
/** The writing rule (`src/story/plainText.ts`): sentence length in words, word length in letters. */
export const PLAIN_SENTENCE_WORDS = 15;
export const PLAIN_WORD_LETTERS = 12;
/** The German writing rule (German 1, `docs/german-style.md`): words and commas in a sentence, letters in a word. */
export const PLAIN_SENTENCE_WORDS_DE = 22;
export const PLAIN_WORD_LETTERS_DE = 16;
export const PLAIN_NOUN_LETTERS_DE = 20;
export const PLAIN_COMMAS_DE = 4;
/** A German text may be a fifth longer than the English limit. */
export function germanMax(max: number): number {
  return Math.floor((max * 6) / 5);
}
/** A chapter's title and a task's label in German: the adventure's longest label has 31. */
export const STORY_TITLE_MAX_DE = 32;
/**
 * The chapter panel waits while the player took damage in this many milliseconds of
 * simulation time, or a hostile creature is aggroed on them (a conservative feel value).
 */
export const GUIDE_PANEL_CALM_MS = 4000;

/** Guide 1b: ghost blocks (see-through cubes of a build site's empty sockets), feel values. */
export const GHOST_RANGE = 32;
export const GHOST_ALPHA = 0.35;
export const GHOST_MAX = 64;
/** Guide 1b: the tracker adds no direction within this many blocks of the place. */
export const GUIDE_NEAR = 6;
/** Guide 1b: the tracker's count and direction are worked out every this many steps (6 Hz). */
export const GUIDE_LINE_STEPS = 10;

// --- Combat readout (Polish 3): `docs/combat-readout.md`. Feel values chosen as constants.

/** The target frame picks a looked-at creature this far along the view ray (blocks). */
export const TARGET_FRAME_RANGE = 16;
/** The frame keeps the creature last looked at or hit this long after that (ms, sim time). */
export const TARGET_FRAME_HIDE_MS = 4_000;
/** A creature killed while shown reads "Defeated" this long (ms, simulation time). */
export const TARGET_FRAME_DEFEATED_MS = 1_000;
/** The frame's bar is green above this share of health left … */
export const TARGET_TONE_MID = 0.5;
/** … yellow above this one, else red. */
export const TARGET_TONE_LOW = 0.25;
/** A floating hit number lives this long (ms, simulation time). */
export const FLOAT_NUMBER_MS = 800;
/** Floating numbers at once; a full pool reuses the oldest. */
export const FLOAT_NUMBERS_MAX = 6;
/** The change label above the hearts hides after this long (ms, simulation time). */
export const HEALTH_CHANGE_MS = 1_000;
/** A creature row's health above this is refused by the decoder (a bound, not a feel value). */
export const CREATURE_HEALTH_LIMIT = 1_000;
/** Polish 3: the target frame's gap below a wrapped (two-line) progress notice, CSS px. */
export const TARGET_FRAME_NOTICE_GAP = 6;

// --- Story pacing (Story 2a, `docs/story-2-plan.md` sections 6.3 and 8) ---

/** The low player-time factor: Story 1's one real data point (owner 300 s, bot 214 s). */
export const STORY_HUMAN_FACTOR_LOW = 1.4;
/** The high player-time factor: the adventure's planning value (`BOT_TIME.humanFactor`). */
export const STORY_HUMAN_FACTOR_HIGH = 2.5;
/** P1: a fast player (the low factor) needs at least this many minutes … */
export const PACING_MIN_MINUTES = 90;
/** … and a slow one (the high factor) at most this many. */
export const PACING_MAX_MINUTES = 190;
/** P2: the top level after this share of the book's bot time and before the next. */
export const PACING_TOP_LEVEL_FROM = 0.7;
export const PACING_TOP_LEVEL_TO = 0.95;
/** P2: the first level-up before this share; no gap between level-ups above the next. */
export const PACING_FIRST_LEVEL_BY = 0.08;
export const PACING_LEVEL_GAP_MAX = 0.22;
/** P3: recipes open at the start at most. */
export const PACING_START_RECIPES_MAX = 8;
/** P4: the largest and the median stretch of bot time without a success event (ms). */
export const PACING_GAP_MAX_MS = 240_000;
export const PACING_GAP_MEDIAN_MS = 90_000;
/** P5: shares of bot time with at least 2 and at least 3 open tasks; tasks per chapter. */
export const PACING_OPEN2_SHARE = 0.75;
export const PACING_OPEN3_SHARE = 0.5;
export const PACING_CHAPTER_TASKS_MIN = 4;
export const PACING_CHAPTER_TASKS_MAX = 6;
/** P6: kinds in the book, kinds per chapter, tasks of one kind in a row at most. */
export const PACING_KINDS_MIN = 7;
export const PACING_CHAPTER_KINDS_MIN = 3;
export const PACING_SAME_KIND_RUN_MAX = 2;
/** P7: building tasks, their cells together, chapters with building. */
export const PACING_BUILD_TASKS_MIN = 5;
export const PACING_BUILD_CELLS_MIN = 40;
export const PACING_BUILD_CHAPTERS_MIN = 4;
/** P8: the tour in blocks, the farthest place from the start, directions (quadrants). */
export const PACING_TOUR_MIN = 4000;
export const PACING_FARTHEST_MIN = 350;
export const PACING_QUADRANTS_MIN = 4;
/** P10: fight tasks (hunting hostile species) at least. */
export const PACING_FIGHTS_MIN = 4;

// --- Camp 1b: resting at a campfire (feel values, no device test) --------------------------

/** Resting is refused for this long after the last damage taken (ms of simulation time). */
export const REST_SAFE_MS = 10_000;
/** A resting player that moves farther than this many blocks from where it rested stops. */
export const REST_MOVE_SLACK = 0.3;
/** The time of day a night skip ends at: just after sunrise. */
export const REST_MORNING_TIME = 0.02;
/** The fade to dark and back when a rest skips the night (wall-clock ms). */
export const REST_FADE_MS = 1200;

// --- Story 3 (Trial 1, `docs/trial-1-plan.md`) ---------------------------------------------

/** A plate is pressed by feet at most this far above it (blocks): standing, not jumping over. */
export const PLATE_FOOT_HEIGHT = 0.05;
/** Story 3 gives back one point of health per this many milliseconds (storybook section 10). */
export const STORY3_REGEN_INTERVAL_MS = 120_000;
/** Story 3 (Trial 1c): points of full health each level beyond the first adds. */
export const STORY3_HEALTH_PER_LEVEL = 2;
/** Story 3: one heartwood heals to full over this long (ms). */
export const STORY3_FIRE_HEAL_MS = 15_000;
/** Story 3: a death looks this far back (ms): who was hurt before wakes hurt. */
export const STORY3_DEATH_HISTORY_MS = 60_000;
/** Story 3: nobody wakes with less health than this. */
export const STORY3_DEATH_MIN_HEALTH = 6;
/** Story 3: pieces of food a player carries at most, all kinds together. */
export const STORY3_FOOD_MAX = 6;
/** In Story 3 a tool hits a hostile creature for this much (`MELEE_TOOL` elsewhere: 2). */
export const STORY3_TOOL_DAMAGE = 1;
/** In Story 3 a hostile creature that cannot reach its target goes back after this (ms). */
export const STORY3_STUCK_MS = 4000;
/**
 * A calm creature of a closed ground this near a player outside it walks back to its camp's
 * centre (blocks): farther than the longest weapon reaches.
 */
export const GROUND_BACK_OFF = 5;

// The Old Works (Trial 1e): `src/story/story3/`.
/**
 * Story 3's Works behind the yard door are protected this far around (blocks): the longest jump
 * from a pillar that a player with full health (`HEALTH_CAP`) survives covers 11.4.
 */
export const WORKS_MARGIN = 12;
/** Murklings awake in the Undercroft, and on the ledge under the window. */
export const UNDERCROFT_MURKLINGS = 6;
export const WINDOW_MURKLINGS = 3;
/** The dusk notice of Story 3: time of day from which it is said (0.5 is sunset). */
export const STORY3_DUSK = 0.46;

// The Murkling (Trial 1d, storybook section 10): `src/enemies/darkPack.ts`.
/** Safe light: block light, or by day sky light, of at least this. */
export const SAFE_LIGHT = 8;
/** Sky light counts as safe light while the time of day is below this (0 sunrise, 0.5 sunset). */
export const SAFE_LIGHT_DAY_END = 0.5;
export const MURKLING_WIDTH = 0.6;
export const MURKLING_HEIGHT = 0.7;
/** Two cuts of a stone sword (6), one of an iron sword (8). */
export const MURKLING_HEALTH = 8;
export const MURKLING_BITE = 3;
/** Largest gap between the boxes at which a bite lands (blocks). */
export const MURKLING_REACH = 1.5;
/** … and the largest difference of the feet: a jump does not save. */
export const MURKLING_STRIKE_DY = 2;
export const MURKLING_WINDUP_MS = 300;
export const MURKLING_COOLDOWN_MS = 700;
/** Blocks per second: faster than a sprint (`SPRINT_SPEED` 5.6). */
export const MURKLING_SPEED = 6.2;
/** Its pace while it waits in the dark. */
export const MURKLING_PROWL_SPEED = 1.8;
/** Awake around a player at most. */
export const MURKLING_AWAKE_MAX = 6;
/** Biting by turns at most: in the wind-up or the rest after a bite. */
export const MURKLING_BITERS = 2;
/** The first bite falls this long after the step into the dark, then one each (ms). */
export const MURKLING_BITE_EVERY_MS = 500;
/** While nobody is in the dark it keeps at least this far from every lit standing cell (blocks). */
export const MURKLING_LIGHT_GAP = 4;
/** A killed one is back after this much simulation time (ms). */
export const MURKLING_RESPAWN_MS = 20_000;
/** It never appears nearer to a player than this (blocks). */
export const MURKLING_APPEAR_MIN = 4;
/** Those farther than this from every player come up nearer to one (blocks). */
export const MURKLING_FOLLOW = 14;
/** A Murkling this many cells deep in a new light, or deeper, is gone and comes up elsewhere. */
export const MURKLING_FLEE_MAX = 8;
/** The ones whose turn it is not wait at this gap from the player (blocks). */
export const MURKLING_WAIT_GAP = 2.5;
/** Cells of the box around a story's dark area at most (its two grids are kept in memory). */
export const DARK_GRID_MAX = 60_000;
/** Story 3 H3: cells of a dark area read or worked on in one creature tick at most. */
export const DARK_GRID_BUDGET = 8_000;
/** Story 3 H3, `onFoot`: a piece of land with fewer standing cells at the edge of the box is a tree. */
export const DARK_EDGE_MIN = 12;
/** Story 3 H3: the part of full health a night's sleep gives in Story 3. */
export const STORY3_SLEEP_PART = 0.5;
/** Story 3 H3: a fire lets nobody sleep with a Murkling's place within so many walked steps. */
export const SLEEP_DARK_STEPS = 12;
/** H13: a refusing fire names the dark place nearest to this distance: a torch there lights most. */
export const SLEEP_TORCH_STEPS = 8;
/** H13: so many blocks over or under the fire the notice says above or below; the open land by the home is up to 2 higher. */
export const SLEEP_DARK_LEVEL = 3;
/** Story 3 H4: whether the first sleep at home ends at midnight, once; false: it lasts till morning. */
export const MIDNIGHT_ON = true;
/** The time of day it ends at (0.5 is sunset, 1 sunrise). A rest begun later wakes at once … */
export const MIDNIGHT_TIME = 0.75;
/** … and one begun from here on lasts till morning: midnight waits for the next night. */
export const MIDNIGHT_LAST = 0.9;
/** After that waking no Murkling hunts or comes near for so long (ms) … */
export const MIDNIGHT_GRACE_MS = 20_000;
/** … that is nearer to a player than this (blocks). */
export const MIDNIGHT_GRACE_GAP = 12;
/** Murklings awake at home at most until the bowl burns again. */
export const MIDNIGHT_AWAKE = 2;
/** Story 3 H3: a `covered` condition looks at most this many cells up. */
export const STORY_ROOF_UP_MAX = 16;
/** Story 3 A3: a `foodIn` condition asks for at most this many pieces of food in one chest. */
export const STORY_FOOD_MAX = 64;
/** Story 3 H5: a closed place's outline is on the map once a player was this near it (blocks). */
export const SEEN_RANGE = 24;
/** Story 3 H5: a lever that springs back is down again after this (ms). */
export const LEVER_BACK_MS = 1000;
/** A lever that stays takes no second pull within this (ms): two players' pulls at once are one. */
export const LEVER_REST_MS = 300;
// Story 3's land (H7): `src/story/story3/`.
/** The home ground: so many blocks round the bowl at the shore. */
export const STORY3_HOME_RADIUS = 12;
/** The old house has its roof when so many of its 30 floor cells have a block over them … */
export const STORY3_ROOF_CELLS = 27;
/** H13: at so many covered cells a notice says that half, or nearly all, of the roof is there. */
export const STORY3_ROOF_HALF = 16;
export const STORY3_ROOF_NEARLY = 24;
/** … at most this many cells up. */
export const STORY3_ROOF_UP = 8;
/** Murklings awake round the home by night, once somebody slept there (midnight holds them to fewer) … */
export const HOME_MURKLINGS = 6;
/** … and before that: with six, two in three who are caught behind the house at the first dusk die. */
export const HOME_FIRST_MURKLINGS = 1;
/** From this time of day it is night for the walkers and the slates (0.5 is sunset, 0 sunrise). */
export const STORY3_NIGHT = 0.5;
/** No natural enemy lives so near a place of Story 3 (blocks, a square box) … */
export const STORY3_CALM_RADIUS = 30;
/** … nor so near the straight way between two of them. */
export const STORY3_CALM_WAY = 20;
/** Story 3 A3: bowls of a fire road at most … */
export const STORY_STOPS_MAX = 16;
/** … and characters of a bowl's name, in English and in German. */
export const STORY_STOP_NAME_MAX = 24;
/** Story 3 A4: a journey darkens the screen, and brightens it again, over this long (wall-clock ms). */
export const ROAD_FADE_MS = 400;
/** The picture returns after this long at the latest, whatever is still to load (wall-clock ms). */
export const ROAD_FADE_MAX_MS = 6000;
/** One frame counts at most this much of that time: a hidden tab loads nothing meanwhile. */
export const ROAD_FRAME_MAX_MS = 1000;
/** Chunk work per frame in the dark: nobody sees a slow frame there. */
export const ROAD_CHUNK_BUDGET_MS = 40;
/** The host keeps creatures off a guest that travels for at most this long: its dark and the way of its word. */
export const ROAD_SHELTER_MS = ROAD_FADE_MAX_MS + 1000;
/** Levers of a story at most. */
export const STORY_LEVERS_MAX = 32;
/** Locks of a story at most (Story 3 A1) … */
export const STORY_LOCKS_MAX = 16;
/** … and answers of one lock at most. */
export const STORY_LOCK_ANSWERS_MAX = 8;
/** Dark areas of a story at most. */
export const STORY_DARK_MAX = 16;
/** Cells of a marker whose light a condition reads at most (Story 3 A2). */
export const STORY_LIGHT_CELLS_MAX = 16;
/** A room's story that reads the light looks this often without anybody's action (ms). */
export const STORY_LIGHT_LOOK_MS = 200;
/** So long after an appearing block turned solid it gives way to a guest whose late pose is in it (ms). */
export const APPEARING_RECALL_MS = 1000;
