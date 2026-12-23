// Player settings: defaults, validation and persistence in localStorage.
import {
  BRIGHTNESS_DEFAULT,
  CIRCLE_ZOOM_DEFAULT,
  CIRCLE_ZOOM_RADII,
  MAP_SYMBOL_PX,
  MAP_SYMBOL_SIZE_DEFAULT,
  MAP_ZOOM_DEFAULT,
  MAP_ZOOM_RADII,
  FOV_DEFAULT,
  FOV_MAX,
  FOV_MIN,
  MOUSE_SENSITIVITY_DEFAULT,
  MOUSE_SENSITIVITY_MAX,
  MOUSE_SENSITIVITY_MIN,
  PAD_SENSITIVITY_DEFAULT,
  PAD_SENSITIVITY_MAX,
  PAD_SENSITIVITY_MIN,
  RADAR_SIZE_DEFAULT,
  RADAR_SIZE_MAX,
  RENDER_DISTANCE_DEFAULT,
  RENDER_DISTANCE_MAX,
  RENDER_DISTANCE_MIN,
  SETTINGS_STORAGE_KEY,
  TOUCH_SENSITIVITY_DEFAULT,
  TOUCH_SENSITIVITY_MAX,
  TOUCH_SENSITIVITY_MIN,
} from '../game/config';
import { languageOf } from '../text/choice';
import type { Language } from '../text/text';

export interface Settings {
  /** Render distance in chunks. */
  renderDistance: number;
  /** Multiplier on the mouse look speed. */
  mouseSensitivity: number;
  /** Vertical field of view in degrees. */
  fov: number;
  /** Multiplier on the look speed of a touch drag. */
  touchSensitivity: number;
  /**
   * How bright the darkest places are drawn, 0..1. It changes the picture only, never
   * the light of the world.
   */
  brightness: number;
  /** Multiplier on the look speed of the controller's right stick. */
  padSensitivity: number;
  /** The controller's right stick pushed up looks down. */
  padInvertY: boolean;
  /** Leaves stop the player (Phase 7 part A); off: the player walks and falls through them. */
  collideLeaves: boolean;
  /** The radar circle on the game screen (Phase 8 part B1); the Map tab stays either way. */
  radar: boolean;
  /** "Radar circle size" (after Phase 8 part B2b): 0 Small, 1 Medium, 2 Large. */
  radarSize: number;
  /** "Developer tools" (Lab 1a): the world menu offers the test lab. */
  devTools: boolean;
  /** The Map tab's zoom level (Map 1a): an index into `MAP_ZOOM_RADII`. */
  mapZoom: number;
  /** "Radar circle zoom" (Map 1a): an index into `CIRCLE_ZOOM_RADII`. */
  circleZoom: number;
  /** "Map symbol size" (Map 1a): 0 Small, 1 Medium, 2 Large; the circle and the map. */
  mapSymbolSize: number;
  /**
   * The map's layer toggles (Map 1a): only the keys that differ from the layer's default.
   * Unknown keys are kept (a newer build's layers) and ignored.
   */
  mapLayers: Record<string, boolean>;
  /** "Language / Sprache" (Language 1b); null until the player chose one. */
  language: Language | null;
  /** "Signs and help / Schilder und Hilfe" (Language 1d); null: "Same as language". */
  helpLanguage: Language | null;
}

/** The settings that are numbers (each has a slider). */
export type NumberSetting = Exclude<
  keyof Settings,
  | 'padInvertY'
  | 'collideLeaves'
  | 'radar'
  | 'devTools'
  | 'mapZoom'
  | 'mapLayers'
  | 'language'
  | 'helpLanguage'
>;

export const DEFAULT_SETTINGS: Readonly<Settings> = {
  renderDistance: RENDER_DISTANCE_DEFAULT,
  mouseSensitivity: MOUSE_SENSITIVITY_DEFAULT,
  fov: FOV_DEFAULT,
  touchSensitivity: TOUCH_SENSITIVITY_DEFAULT,
  brightness: BRIGHTNESS_DEFAULT,
  padSensitivity: PAD_SENSITIVITY_DEFAULT,
  padInvertY: false,
  collideLeaves: false,
  radar: true,
  radarSize: RADAR_SIZE_DEFAULT,
  devTools: false,
  mapZoom: MAP_ZOOM_DEFAULT,
  circleZoom: CIRCLE_ZOOM_DEFAULT,
  mapSymbolSize: MAP_SYMBOL_SIZE_DEFAULT,
  mapLayers: {},
  language: null,
  helpLanguage: null,
};

/** A zoom or size index: a whole number in 0..`count`-1, else the fallback. */
function indexIn(value: unknown, count: number, fallback: number): number {
  return Math.round(numberInRange(value, 0, count - 1, fallback));
}

/** The layer toggles: an object of booleans; anything else is dropped. */
function layerToggles(value: unknown): Record<string, boolean> {
  const out: Record<string, boolean> = {};
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return out;
  for (const [key, on] of Object.entries(value as Record<string, unknown>)) {
    if (typeof on === 'boolean') out[key] = on;
  }
  return out;
}

/** The part of the Storage interface that is used; lets tests pass a fake. */
export interface SettingsStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function numberInRange(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

/** Turns anything into valid settings: unknown or broken fields fall back to defaults. */
export function validateSettings(raw: unknown): Settings {
  const source = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>;
  return {
    renderDistance: Math.round(
      numberInRange(
        source.renderDistance,
        RENDER_DISTANCE_MIN,
        RENDER_DISTANCE_MAX,
        DEFAULT_SETTINGS.renderDistance,
      ),
    ),
    mouseSensitivity: numberInRange(
      source.mouseSensitivity,
      MOUSE_SENSITIVITY_MIN,
      MOUSE_SENSITIVITY_MAX,
      DEFAULT_SETTINGS.mouseSensitivity,
    ),
    fov: Math.round(numberInRange(source.fov, FOV_MIN, FOV_MAX, DEFAULT_SETTINGS.fov)),
    touchSensitivity: numberInRange(
      source.touchSensitivity,
      TOUCH_SENSITIVITY_MIN,
      TOUCH_SENSITIVITY_MAX,
      DEFAULT_SETTINGS.touchSensitivity,
    ),
    brightness: numberInRange(source.brightness, 0, 1, DEFAULT_SETTINGS.brightness),
    padSensitivity: numberInRange(
      source.padSensitivity,
      PAD_SENSITIVITY_MIN,
      PAD_SENSITIVITY_MAX,
      DEFAULT_SETTINGS.padSensitivity,
    ),
    padInvertY:
      typeof source.padInvertY === 'boolean' ? source.padInvertY : DEFAULT_SETTINGS.padInvertY,
    collideLeaves:
      typeof source.collideLeaves === 'boolean'
        ? source.collideLeaves
        : DEFAULT_SETTINGS.collideLeaves,
    // A missing field reads as on (the default).
    radar: typeof source.radar === 'boolean' ? source.radar : DEFAULT_SETTINGS.radar,
    radarSize: Math.round(
      numberInRange(source.radarSize, 0, RADAR_SIZE_MAX, DEFAULT_SETTINGS.radarSize),
    ),
    // Only a stored `true` turns it on.
    devTools: source.devTools === true,
    mapZoom: indexIn(source.mapZoom, MAP_ZOOM_RADII.length, DEFAULT_SETTINGS.mapZoom),
    circleZoom: indexIn(source.circleZoom, CIRCLE_ZOOM_RADII.length, DEFAULT_SETTINGS.circleZoom),
    mapSymbolSize: indexIn(
      source.mapSymbolSize,
      MAP_SYMBOL_PX.length,
      DEFAULT_SETTINGS.mapSymbolSize,
    ),
    mapLayers: layerToggles(source.mapLayers),
    language: languageOf(source.language),
    helpLanguage: languageOf(source.helpLanguage),
  };
}

/** Reads the stored settings. Missing, corrupt or inaccessible storage yields defaults. */
export function loadSettings(storage: SettingsStorage | null): Settings {
  if (!storage) return { ...DEFAULT_SETTINGS };
  try {
    const text = storage.getItem(SETTINGS_STORAGE_KEY);
    if (text === null) return { ...DEFAULT_SETTINGS };
    return validateSettings(JSON.parse(text));
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

/** True if settings were saved before (then they win over mode-dependent defaults). */
export function hasStoredSettings(storage: SettingsStorage | null): boolean {
  if (!storage) return false;
  try {
    return storage.getItem(SETTINGS_STORAGE_KEY) !== null;
  } catch {
    return false;
  }
}

export function saveSettings(storage: SettingsStorage | null, settings: Settings): void {
  if (!storage) return;
  try {
    const {
      touchSensitivity,
      brightness,
      padSensitivity,
      padInvertY,
      collideLeaves,
      radar,
      radarSize,
      devTools,
      mapZoom,
      circleZoom,
      mapSymbolSize,
      mapLayers,
      language,
      helpLanguage,
      ...rest
    } = validateSettings(settings);
    // The settings added after Phase 1 are only written once they were changed, so the
    // stored text of players who never touched them stays as it was before they existed.
    const stored: Partial<Settings> = rest;
    if (touchSensitivity !== DEFAULT_SETTINGS.touchSensitivity) {
      stored.touchSensitivity = touchSensitivity;
    }
    if (brightness !== DEFAULT_SETTINGS.brightness) stored.brightness = brightness;
    if (padSensitivity !== DEFAULT_SETTINGS.padSensitivity) stored.padSensitivity = padSensitivity;
    if (padInvertY !== DEFAULT_SETTINGS.padInvertY) stored.padInvertY = padInvertY;
    if (collideLeaves !== DEFAULT_SETTINGS.collideLeaves) stored.collideLeaves = collideLeaves;
    if (devTools !== DEFAULT_SETTINGS.devTools) stored.devTools = devTools;
    if (radar !== DEFAULT_SETTINGS.radar) stored.radar = radar;
    if (radarSize !== DEFAULT_SETTINGS.radarSize) stored.radarSize = radarSize;
    if (mapZoom !== DEFAULT_SETTINGS.mapZoom) stored.mapZoom = mapZoom;
    if (circleZoom !== DEFAULT_SETTINGS.circleZoom) stored.circleZoom = circleZoom;
    if (mapSymbolSize !== DEFAULT_SETTINGS.mapSymbolSize) stored.mapSymbolSize = mapSymbolSize;
    if (Object.keys(mapLayers).length > 0) stored.mapLayers = mapLayers;
    if (language !== null) stored.language = language;
    if (helpLanguage !== null) stored.helpLanguage = helpLanguage;
    storage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(stored));
  } catch {
    // Storage can be full or blocked (private mode); the game works without it.
  }
}

/** `window.localStorage`, or null where the browser denies access to it. */
export function browserStorage(): SettingsStorage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}
