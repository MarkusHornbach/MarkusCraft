// World menu: the start screen. Lists the saved worlds, creates and deletes them.
import type { GameMode } from '../actions/playerRecord';
import { DEFAULT_WORLD_NAME, WORLD_NAME_MAX } from '../game/config';
import { type WorldListEntry, type WorldMeta, metaGen, nextWorldName } from '../save/saveFormat';
import type { WorldLocation } from '../save/routedStore';
import { STORIES, listedStories, storyById } from '../story/story';
import {
  DEFAULT_WORLD_OPTIONS,
  TERRAIN_LABELS,
  TERRAIN_SHAPES,
  TREE_BUTTON_LABELS,
  TREE_DENSITIES,
  type TerrainShape,
  type TreeDensity,
  type WorldOptions,
  describeWorldGen,
} from '../world/generation/worldOptions';
import { PLAY_LABELS } from './PauseScreen';
import {
  button,
  element,
  onActivate,
  setLabel,
  setPlaceholder,
  setText,
  type InputMode,
} from './activate';
import { BACK, KEEP, NAME, SETTINGS, MODE_LABELS } from '../text/common';
import {
  type Shown,
  type UiFn,
  type UiText,
  currentLanguage,
  enOnly,
  english,
  raw,
  t,
} from '../text/text';

export interface WorldMenuOptions {
  mode: InputMode;
  /** Storage 1b: the build offers the Pi, so the menu asks where a world is saved. */
  piOffered?: boolean;
  /** Play the stored world with this id. */
  onPlay: (id: string, via: InputMode | null) => void;
  /** Create a world from the form (raw texts, chosen mode and options) and play it. */
  onCreate: (
    name: string,
    seedText: string,
    mode: GameMode,
    options: WorldOptions,
    via: InputMode | null,
    location: WorldLocation,
  ) => void;
  onDelete: (id: string) => void;
  onSettings: () => void;
  /** Open the performance test. */
  onBench: () => void;
  /** Open the test lab (Lab 1a; the button exists only while "Developer tools" is on). */
  onLab: () => void;
  /** Create a world of this story and play it (Kit 1a, with "Developer tools" on). */
  onCreateStory: (storyId: string, via: InputMode | null, location: WorldLocation) => void;
  /** Replace the stored story world with this id by a fresh one and play it (Kit 1a). */
  onRestart: (id: string, via: InputMode | null) => void;
}

/** The parts of the menu: the list of worlds, the "New world" form, the confirmation. */
export type View = 'list' | 'form' | 'confirm' | 'stories' | 'restart' | 'story';

/** A story world's line: "Story · Test story: flags" (Kit 1a). */
export const STORY_UPDATED_TEXT: UiText = {
  en: 'Story updated – restart needed',
  de: 'Geschichte geändert – Neustart nötig',
};

/**
 * Whether a stored story world was made with a version of its story below the story's
 * `resetBelow` (Kit 1a): it cannot be opened, only restarted.
 */
export function needsRestart(meta: WorldMeta): boolean {
  if (!meta.story) return false;
  const story = storyById(meta.story.id);
  return story?.resetBelow !== undefined && meta.story.version < story.resetBelow;
}

/** The modes in the order of the form; the first one is preselected. */
const FORM_MODES: readonly GameMode[] = ['gathering', 'creative'];
const MODE_HINTS: Record<GameMode, UiText> = {
  gathering: {
    en: 'Adventure: gather, craft and follow the task book.',
    de: 'Abenteuer: sammeln, herstellen, dem Aufgabenbuch folgen.',
  },
  creative: {
    en: 'All blocks, instant breaking, flying.',
    de: 'Alle Blöcke, sofort abbauen, fliegen.',
  },
};
/** Shown under the Trees row while Gathering rules out "None" (Phase 7 part A). */
export const NO_TREES_HINT: UiText = {
  en: 'No trees only in Creative: Adventure needs wood.',
  de: '„Keine“ nur in Kreativ: Abenteuer braucht Holz.',
};
const LOCATION_LABELS: Record<WorldLocation, UiText> = {
  device: { en: 'This device', de: 'Dieses Gerät' },
  pi: { en: 'Pi', de: 'Pi' },
};
/** The "Saved on" choices in the order of the rows; the Pi is preselected when it is offered. */
const LOCATIONS: readonly WorldLocation[] = ['device', 'pi'];

/** A listed world and, when the Pi is offered, where it is stored. */
export type ListedWorld = WorldListEntry & { location?: WorldLocation };
export const STORAGE_NOTE: UiText = {
  en: 'Worlds are saved in this browser, on this device only.',
  de: 'Welten werden in diesem Browser gespeichert, nur auf diesem Gerät.',
};

/** The name a new world is offered with; it is only a proposal in the field. */
const MY_WORLD: UiText = { en: DEFAULT_WORLD_NAME, de: 'Meine Welt' };
/** A story world's line: "Story · Test story: flags" (Kit 1a). */
const STORY_LINE: UiFn<[name: string]> = {
  en: (name) => `Story · ${name}`,
  de: (name) => `Geschichte · ${name}`,
};

function entryName(entry: WorldListEntry): Shown {
  const name = entry.status === 'ok' ? entry.meta.name : entry.name;
  // A story world is saved under its story's English name and shown in the page's language.
  const story = entry.status === 'ok' && entry.meta.story ? storyById(entry.meta.story.id) : null;
  if (story && name === english(story.name)) return t(story.name);
  return name === null ? t({ en: 'Unnamed world', de: 'Welt ohne Namen' }) : raw(name);
}

function playedDate(ms: number): Shown {
  return raw(
    new Date(ms).toLocaleDateString(currentLanguage(), {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    }),
  );
}

export class WorldMenu {
  readonly element: HTMLElement;
  private readonly list: HTMLElement;
  private readonly listView: HTMLElement;
  private readonly formView: HTMLElement;
  private readonly confirmView: HTMLElement;
  private readonly storiesView: HTMLElement;
  /** Story 1b: the public "Story" view, one card per listed story. */
  private readonly storyView: HTMLElement;
  /** Story 1b: "Story" beside "New world" (or in the form's row while no world is stored). */
  private readonly publicStoryButton: HTMLButtonElement | null;
  private readonly restartView: HTMLElement;
  private readonly restartText: HTMLElement;
  /** "New story world" (Kit 1a): next to "Test lab", only while "Developer tools" is on. */
  private readonly storyButton: HTMLButtonElement;
  private readonly playButton: HTMLButtonElement;
  private readonly deleteButton: HTMLButtonElement;
  private readonly backButton: HTMLButtonElement;
  private readonly nameInput: HTMLInputElement;
  private readonly seedInput: HTMLInputElement;
  private readonly message: HTMLElement;
  private readonly panel: HTMLElement;
  private readonly confirmText: HTMLElement;
  /**
   * The button rows of the list and the form, and the "Test lab" button: in the list's row
   * while "Developer tools" is on, or in the form's while no world is stored (then the form
   * is the only view).
   */
  private readonly listRow: HTMLElement;
  private readonly formRow: HTMLElement;
  private readonly labButton: HTMLButtonElement;
  private readonly settingsButton: HTMLButtonElement;
  /** Menu 1b: "Performance test", "New story world" and "Test lab"; in the DOM only with devTools. */
  private readonly devBlock: HTMLElement;
  /** The footer note; absent when the build offers the Pi. */
  private readonly note: HTMLElement | null;
  private devTools = false;
  private entries: ListedWorld[] = [];
  private readonly piOffered: boolean;
  /** Where a new world is saved (Storage 1b); always 'device' without the Pi option. */
  private location: WorldLocation;
  private readonly locationRows: Map<WorldLocation, HTMLButtonElement>[] = [];
  private selectedId: string | null = null;
  private readonly modeButtons = new Map<GameMode, HTMLButtonElement>();
  private readonly modeHint: HTMLElement;
  /** Game mode chosen in the form. */
  private gameMode: GameMode = FORM_MODES[0];
  private readonly terrainButtons = new Map<TerrainShape, HTMLButtonElement>();
  private readonly treeButtons = new Map<TreeDensity, HTMLButtonElement>();
  private readonly treesHint: HTMLElement;
  /** World options chosen in the form. */
  private terrain: TerrainShape = DEFAULT_WORLD_OPTIONS.terrain;
  private trees: TreeDensity = DEFAULT_WORLD_OPTIONS.trees;
  private mode: InputMode;
  private padActive = false;
  private view: View = 'form';
  private busy = false;

  constructor(parent: HTMLElement, options: WorldMenuOptions) {
    this.mode = options.mode;
    this.piOffered = options.piOffered ?? false;
    this.location = this.piOffered ? 'pi' : 'device';
    this.element = element('div', 'world-menu');
    const panel = element('div', 'world-panel');
    this.panel = panel;
    this.element.appendChild(panel);
    panel.appendChild(element('h1', 'pause-title', raw('MarkusCraft')));

    // --- list of worlds ---
    this.listView = element('div', 'world-view world-list-view');
    this.list = element('div', 'world-list');
    this.list.setAttribute('role', 'listbox');
    setLabel(this.list, t({ en: 'Worlds', de: 'Welten' }));
    this.listView.appendChild(this.list);
    this.playButton = button('play-button world-play-button', '');
    // The controller's focus starts here and on the default of each view (plan 5.6).
    this.playButton.dataset.padDefault = '';
    onActivate(this.playButton, (via) => {
      const entry = this.selected();
      if (entry?.status !== 'ok' || this.busy) return;
      // A story world below its story's `resetBelow` asks before it is restarted.
      if (needsRestart(entry.meta)) this.setView('restart');
      else options.onPlay(entry.id, via);
    });
    const playRow = element('div', 'world-play-row');
    playRow.appendChild(this.playButton);
    this.listView.appendChild(playRow);
    const row = element('div', 'world-buttons');
    const newButton = button(
      'menu-button world-new-button',
      t({ en: 'New world', de: 'Neue Welt' }),
    );
    newButton.addEventListener('click', () => this.showForm());
    this.deleteButton = button(
      'menu-button danger world-delete-button',
      t({ en: 'Delete', de: 'Löschen' }),
    );
    this.deleteButton.addEventListener('click', () => this.setView('confirm'));
    playRow.appendChild(this.deleteButton);
    const settings = button('menu-button world-settings-button', t(SETTINGS));
    settings.addEventListener('click', () => options.onSettings());
    row.append(newButton, settings);
    this.listRow = row;
    this.settingsButton = settings;
    this.devBlock = element('div', 'world-dev');
    this.devBlock.appendChild(element('div', 'world-dev-label', enOnly('Developer tools')));
    this.labButton = button('menu-button world-lab-button', enOnly('Test lab'));
    this.labButton.addEventListener('click', () => {
      if (!this.busy) options.onLab();
    });
    this.storyButton = button('menu-button world-story-button', enOnly('New story world'));
    this.storyButton.addEventListener('click', () => {
      if (!this.busy) this.setView('stories');
    });
    this.listView.appendChild(row);
    panel.appendChild(this.listView);
    this.devBlock.append(this.benchButton(options), this.storyButton, this.labButton);

    // --- the public "Story" view (Story 1b): listed stories only ---
    const listed = listedStories();
    this.publicStoryButton = listed.length
      ? button('menu-button world-tales-button', t({ en: 'Story', de: 'Geschichte' }))
      : null;
    this.publicStoryButton?.addEventListener('click', () => {
      if (!this.busy) this.setView('story');
    });
    this.storyView = element('div', 'world-view world-tales');
    this.storyView.appendChild(
      element('h2', 'pause-heading', t({ en: 'Story', de: 'Geschichte' })),
    );
    this.addLocationRow(this.storyView);
    const cards = element('div', 'world-tale-list');
    listed.forEach((story, i) => {
      const card = element('div', 'world-tale');
      card.dataset.story = story.id;
      card.appendChild(element('div', 'world-tale-name', t(story.name)));
      card.appendChild(
        element('div', 'world-tale-blurb', story.blurb === undefined ? '' : t(story.blurb)),
      );
      const start = button('play-button world-tale-start', t({ en: 'Start', de: 'Starten' }));
      start.dataset.story = story.id;
      if (i === 0) start.dataset.padDefault = '';
      onActivate(start, (via) => {
        if (!this.busy) options.onCreateStory(story.id, via, this.location);
      });
      card.appendChild(start);
      cards.appendChild(card);
    });
    this.storyView.appendChild(cards);
    const talesRow = element('div', 'world-buttons');
    const talesBack = button('menu-button world-tales-back', t(BACK));
    talesBack.dataset.padBack = '';
    talesBack.addEventListener('click', () => this.setView(this.entries.length ? 'list' : 'form'));
    talesRow.appendChild(talesBack);
    this.storyView.appendChild(talesRow);
    panel.appendChild(this.storyView);

    // --- new story world (Kit 1a) ---
    this.storiesView = element('div', 'world-view world-stories');
    this.storiesView.appendChild(element('h2', 'pause-heading', enOnly('New story world')));
    this.addLocationRow(this.storiesView);
    const storyList = element('div', 'world-buttons world-story-list');
    STORIES.forEach((story, i) => {
      const choice = button('menu-button world-story-choice', t(story.name));
      choice.dataset.story = story.id;
      if (i === 0) choice.dataset.padDefault = '';
      onActivate(choice, (via) => {
        if (!this.busy) options.onCreateStory(story.id, via, this.location);
      });
      storyList.appendChild(choice);
    });
    this.storiesView.appendChild(storyList);
    const storiesRow = element('div', 'world-buttons');
    const storiesBack = button('menu-button world-stories-back', t(BACK));
    storiesBack.dataset.padBack = '';
    storiesBack.addEventListener('click', () =>
      this.setView(this.entries.length ? 'list' : 'form'),
    );
    storiesRow.appendChild(storiesBack);
    this.storiesView.appendChild(storiesRow);
    panel.appendChild(this.storiesView);

    // --- new world ---
    this.formView = element('form', 'world-view world-form');
    this.formView.appendChild(
      element('h2', 'pause-heading', t({ en: 'New world', de: 'Neue Welt' })),
    );
    this.nameInput = this.field('world-name', t(NAME), WORLD_NAME_MAX * 2);
    this.seedInput = this.field('world-seed', t({ en: 'Seed', de: 'Startwert' }), 40);
    setPlaceholder(this.seedInput, t({ en: 'Random', de: 'Zufall' }));
    // The game mode: fixed once the world exists.
    this.choiceRow(
      'world-mode-field',
      t({ en: 'Mode', de: 'Modus' }),
      t({ en: 'Game mode', de: 'Spielmodus' }),
      FORM_MODES,
      MODE_LABELS,
      'mode',
      (m) => this.setGameMode(m),
    ).forEach((b, m) => this.modeButtons.set(m, b));
    this.modeHint = element('div', 'world-mode-hint');
    this.formView.appendChild(this.modeHint);
    this.addLocationRow(this.formView);
    // The world options (Phase 7 part A): fixed once the world exists, like the mode.
    this.choiceRow(
      'world-terrain-field',
      t({ en: 'Terrain', de: 'Gelände' }),
      t({ en: 'Terrain', de: 'Gelände' }),
      TERRAIN_SHAPES,
      TERRAIN_LABELS,
      'terrain',
      (t) => this.setTerrain(t),
    ).forEach((b, t) => this.terrainButtons.set(t, b));
    this.choiceRow(
      'world-trees-field',
      t({ en: 'Trees', de: 'Bäume' }),
      t({ en: 'Trees', de: 'Bäume' }),
      TREE_DENSITIES,
      TREE_BUTTON_LABELS,
      'trees',
      (t) => this.setTrees(t),
    ).forEach((b, t) => this.treeButtons.set(t, b));
    this.treesHint = element('div', 'world-mode-hint world-trees-hint');
    this.formView.appendChild(this.treesHint);
    this.setGameMode(this.gameMode);
    this.setTerrain(this.terrain);
    const formRow = element('div', 'world-buttons');
    const create = button(
      'play-button world-create-button',
      t({ en: 'Create and play', de: 'Erstellen und spielen' }),
    );
    create.dataset.padDefault = '';
    onActivate(create, (via) => {
      if (this.busy) return;
      options.onCreate(
        this.nameInput.value,
        this.seedInput.value,
        this.gameMode,
        this.chosenOptions(),
        via,
        this.location,
      );
    });
    this.backButton = button('menu-button world-back-button', t(BACK));
    this.backButton.dataset.padBack = '';
    this.backButton.addEventListener('click', () => this.setView('list'));
    const formSettings = button('menu-button world-form-settings-button', t(SETTINGS));
    formSettings.addEventListener('click', () => options.onSettings());
    formRow.append(create, this.backButton, formSettings);
    this.formRow = formRow;
    this.formView.appendChild(formRow);
    // Enter in a text field creates the world; the input mode stays as it is.
    this.formView.addEventListener('submit', (e) => {
      e.preventDefault();
      if (this.busy) return;
      options.onCreate(
        this.nameInput.value,
        this.seedInput.value,
        this.gameMode,
        this.chosenOptions(),
        null,
        this.location,
      );
    });
    panel.appendChild(this.formView);

    // --- delete? ---
    this.confirmView = element('div', 'world-view world-confirm');
    this.confirmText = element('div', 'world-confirm-name');
    this.confirmView.appendChild(this.confirmText);
    this.confirmView.appendChild(
      element(
        'div',
        'world-confirm-question',
        t({ en: 'Delete this world for ever?', de: 'Diese Welt für immer löschen?' }),
      ),
    );
    const confirmRow = element('div', 'world-buttons');
    const confirmDelete = button(
      'menu-button danger world-confirm-delete',
      t({ en: 'Delete', de: 'Löschen' }),
    );
    confirmDelete.addEventListener('click', () => {
      const entry = this.selected();
      this.setView('list');
      if (entry && !this.busy) options.onDelete(entry.id);
    });
    const keep = button('menu-button world-confirm-keep', t(KEEP));
    keep.dataset.padDefault = '';
    keep.dataset.padBack = '';
    keep.addEventListener('click', () => this.setView('list'));
    confirmRow.append(confirmDelete, keep);
    this.confirmView.appendChild(confirmRow);
    panel.appendChild(this.confirmView);

    // --- restart a story world? (Kit 1a) ---
    this.restartView = element('div', 'world-view world-restart');
    this.restartText = element('div', 'world-restart-name');
    this.restartView.appendChild(this.restartText);
    this.restartView.appendChild(
      element(
        'div',
        'world-restart-question',
        t({
          en: 'The story was updated. Restart this world from the beginning?',
          de: 'Die Geschichte wurde geändert. Diese Welt von vorn beginnen?',
        }),
      ),
    );
    const restartRow = element('div', 'world-buttons');
    const restart = button(
      'menu-button danger world-restart-confirm',
      t({ en: 'Restart', de: 'Neu starten' }),
    );
    onActivate(restart, (via) => {
      const entry = this.selected();
      this.setView('list');
      if (entry && !this.busy) options.onRestart(entry.id, via);
    });
    const keepWorld = button('menu-button world-restart-keep', t(KEEP));
    keepWorld.dataset.padDefault = '';
    keepWorld.dataset.padBack = '';
    keepWorld.addEventListener('click', () => this.setView('list'));
    restartRow.append(restart, keepWorld);
    this.restartView.appendChild(restartRow);
    panel.appendChild(this.restartView);

    this.message = element('div', 'world-message');
    this.message.setAttribute('role', 'status');
    panel.appendChild(this.message);
    this.note = this.piOffered ? null : element('div', 'world-note', t(STORAGE_NOTE));
    if (this.note) panel.appendChild(this.note);

    parent.appendChild(this.element);
    this.setMode(options.mode);
    this.setView('form');
  }

  private benchButton(options: WorldMenuOptions): HTMLButtonElement {
    const bench = button('menu-button world-bench-button', enOnly('Performance test'));
    bench.addEventListener('click', () => options.onBench());
    return bench;
  }

  private field(id: string, label: Shown, maxLength: number): HTMLInputElement {
    const row = element('label', 'world-field');
    row.htmlFor = id;
    row.appendChild(element('span', 'world-field-label', label));
    const input = element('input', 'world-input');
    input.type = 'text';
    input.id = id;
    input.maxLength = maxLength;
    input.autocomplete = 'off';
    input.spellcheck = false;
    input.setAttribute('autocapitalize', 'sentences');
    row.appendChild(input);
    this.formView.appendChild(row);
    return input;
  }

  /**
   * A row of choice buttons like the Mode row: a radio group with one button per value
   * (`data-<key>` names the value). Returns the buttons by value.
   */
  private choiceRow<T extends string>(
    className: string,
    label: Shown,
    groupLabel: Shown,
    values: readonly T[],
    labels: Record<T, UiText>,
    key: string,
    choose: (value: T) => void,
    parent: HTMLElement = this.formView,
  ): Map<T, HTMLButtonElement> {
    const row = element('div', `world-field ${className}`);
    row.appendChild(element('span', 'world-field-label', label));
    const group = element('div', 'world-mode-choice');
    group.setAttribute('role', 'radiogroup');
    setLabel(group, groupLabel);
    const buttons = new Map<T, HTMLButtonElement>();
    for (const value of values) {
      const choice = button('menu-button world-mode-button', t(labels[value]));
      choice.dataset[key] = value;
      choice.setAttribute('role', 'radio');
      choice.addEventListener('click', () => choose(value));
      buttons.set(value, choice);
      group.appendChild(choice);
    }
    row.appendChild(group);
    parent.appendChild(row);
    return buttons;
  }

  /** "Saved on: This device | Pi", only while the build offers the Pi (Storage 1b). */
  private addLocationRow(parent: HTMLElement): void {
    if (!this.piOffered) return;
    const buttons = this.choiceRow(
      'world-location-field',
      t({ en: 'Saved on', de: 'Gespeichert auf' }),
      t({ en: 'Saved on', de: 'Gespeichert auf' }),
      LOCATIONS,
      LOCATION_LABELS,
      'location',
      (where) => this.setLocation(where),
      parent,
    );
    this.locationRows.push(buttons);
    WorldMenu.markChoice(buttons, this.location);
  }

  private setLocation(location: WorldLocation): void {
    this.location = location;
    for (const buttons of this.locationRows) WorldMenu.markChoice(buttons, location);
  }

  private static markChoice<T>(buttons: Map<T, HTMLButtonElement>, chosen: T): void {
    for (const [value, choice] of buttons) {
      choice.classList.toggle('selected', value === chosen);
      choice.setAttribute('aria-checked', String(value === chosen));
    }
  }

  private setGameMode(gameMode: GameMode): void {
    this.gameMode = gameMode;
    WorldMenu.markChoice(this.modeButtons, gameMode);
    setText(this.modeHint, t(MODE_HINTS[gameMode]));
    // Every tool of Gathering starts with a log: a world without trees is Creative only.
    const gathering = gameMode === 'gathering';
    const none = this.treeButtons.get('none');
    if (none) none.disabled = gathering;
    setText(this.treesHint, gathering ? t(NO_TREES_HINT) : '');
    this.treesHint.hidden = !gathering;
    this.setTrees(gathering && this.trees === 'none' ? 'few' : this.trees);
  }

  private setTerrain(terrain: TerrainShape): void {
    this.terrain = terrain;
    WorldMenu.markChoice(this.terrainButtons, terrain);
  }

  private setTrees(trees: TreeDensity): void {
    if (trees === 'none' && this.gameMode === 'gathering') return;
    this.trees = trees;
    WorldMenu.markChoice(this.treeButtons, trees);
  }

  /** The world options chosen in the form. */
  private chosenOptions(): WorldOptions {
    return { terrain: this.terrain, trees: this.trees };
  }

  private selected(): ListedWorld | undefined {
    return this.entries.find((entry) => entry.id === this.selectedId);
  }

  /**
   * Shows the stored worlds, most recently played first; the first one is preselected.
   * With no world the "New world" form is shown instead.
   */
  setWorlds(entries: ListedWorld[]): void {
    this.entries = entries;
    // Tests wait for this before they type: the form is reset when the list arrives.
    this.element.dataset.ready = '1';
    this.selectedId = entries[0]?.id ?? null;
    this.renderList();
    if (entries.length === 0) this.showForm();
    else this.setView('list');
    this.backButton.hidden = entries.length === 0;
    this.placeLabButton();
  }

  private renderList(): void {
    this.list.replaceChildren();
    for (const entry of this.entries) {
      const row = button('world-row', '');
      row.dataset.world = entry.id;
      row.dataset.status = entry.status;
      row.setAttribute('role', 'option');
      const ok = entry.status === 'ok';
      row.appendChild(element('span', 'world-row-name', entryName(entry)));
      const info = element('span', 'world-row-info', '');
      if (this.piOffered && entry.location) {
        info.appendChild(element('span', 'world-location', t(LOCATION_LABELS[entry.location])));
      }
      if (ok && entry.meta.story) {
        // A story world (Kit 1a): "Story · Test story: flags".
        const story = storyById(entry.meta.story.id);
        const name = story ? t(story.name) : entry.meta.story.id;
        info.appendChild(element('span', 'world-row-mode', t(STORY_LINE, name)));
        if (needsRestart(entry.meta)) {
          info.appendChild(element('span', 'world-row-problem', t(STORY_UPDATED_TEXT)));
        } else {
          info.appendChild(element('span', 'world-row-date', playedDate(entry.meta.playedMs)));
        }
      } else if (ok) {
        // "Gathering · Balanced · Few trees", or "Creative · Classic" for generator 1.
        const what = raw(
          `${t(MODE_LABELS[entry.meta.mode])} · ${describeWorldGen(metaGen(entry.meta))}`,
        );
        info.appendChild(element('span', 'world-row-mode', what));
        info.appendChild(element('span', 'world-row-date', playedDate(entry.meta.playedMs)));
      } else {
        const text =
          entry.status === 'newer'
            ? t({ en: 'Saved by a newer version', de: 'Von einer neueren Version gespeichert' })
            : t({ en: 'Damaged', de: 'Beschädigt' });
        info.appendChild(element('span', 'world-row-problem', text));
      }
      row.appendChild(info);
      row.addEventListener('click', () => {
        this.selectedId = entry.id;
        this.updateSelection();
      });
      this.list.appendChild(row);
    }
    this.updateSelection();
  }

  private updateSelection(): void {
    for (const row of this.list.children) {
      const selected = (row as HTMLElement).dataset.world === this.selectedId;
      row.classList.toggle('selected', selected);
      row.setAttribute('aria-selected', String(selected));
    }
    const entry = this.selected();
    // A world that cannot be opened can only be deleted.
    this.playButton.disabled = entry?.status !== 'ok';
    this.deleteButton.disabled = !entry;
    if (entry) {
      setText(this.confirmText, entryName(entry));
      setText(this.restartText, entryName(entry));
    }
    this.updatePlayLabel();
  }

  /** Opens the "New world" form with the next free default name and the given seed text. */
  showForm(seedText = ''): void {
    const names = this.entries.map((e) => (e.status === 'ok' ? e.meta.name : (e.name ?? '')));
    this.nameInput.value = nextWorldName(names, t(MY_WORLD));
    this.seedInput.value = seedText;
    this.terrain = DEFAULT_WORLD_OPTIONS.terrain;
    this.trees = DEFAULT_WORLD_OPTIONS.trees;
    this.setTerrain(this.terrain);
    this.setGameMode(FORM_MODES[0]);
    this.setView('form');
  }

  /** Which part of the menu shows: the list, the "New world" form or the confirmation. */
  get currentView(): View {
    return this.view;
  }

  /** Goes back to the list from the form or the confirmation; false if there is none. */
  backToList(): boolean {
    if ((this.view === 'stories' || this.view === 'story') && this.entries.length === 0) {
      this.setView('form');
      return true;
    }
    if (this.view === 'list' || this.entries.length === 0) return false;
    this.setView('list');
    return true;
  }

  private setView(view: View): void {
    // A view starts at the top: the form, taller since Phase 7 part A, scrolls on a phone,
    // and the list must not inherit its scroll position.
    if (view !== this.view) this.element.scrollTop = 0;
    this.view = view;
    this.listView.hidden = view !== 'list';
    this.formView.hidden = view !== 'form';
    this.confirmView.hidden = view !== 'confirm';
    this.storiesView.hidden = view !== 'stories';
    this.storyView.hidden = view !== 'story';
    this.restartView.hidden = view !== 'restart';
    this.devBlock.hidden = view !== 'list' && view !== 'form';
  }

  setMode(mode: InputMode): void {
    this.mode = mode;
    this.updatePlayLabel();
  }

  /** While the controller is the active source the play button names its button. */
  setPadActive(active: boolean): void {
    this.padActive = active;
    this.updatePlayLabel();
  }

  private updatePlayLabel(): void {
    const entry = this.selected();
    // A story world that must restart offers "Restart" instead (Kit 1a).
    const restart = entry?.status === 'ok' && needsRestart(entry.meta);
    setText(
      this.playButton,
      restart
        ? t({ en: 'Restart', de: 'Neu starten' })
        : t(PLAY_LABELS[this.padActive ? 'pad' : this.mode]),
    );
  }

  /** "Developer tools": the list view's "Test lab" button is in the document only while on. */
  setDevTools(on: boolean): void {
    this.devTools = on;
    this.placeLabButton();
  }

  private placeLabButton(): void {
    // Story 1b: the public "Story" button follows "New world" (or the form's row).
    if (this.publicStoryButton) {
      if (this.entries.length === 0) this.formRow.append(this.publicStoryButton);
      else this.listRow.insertBefore(this.publicStoryButton, this.settingsButton);
    }
    // Menu 1b: the developer block sits before the note, after the message line.
    if (!this.devTools) {
      this.devBlock.remove();
      return;
    }
    if (this.note) this.panel.insertBefore(this.devBlock, this.note);
    else this.panel.appendChild(this.devBlock);
  }

  /** Adds a section (joining a world) under the views, above the message line. */
  addSection(section: HTMLElement): void {
    this.panel.insertBefore(section, this.message);
  }

  /** A line under the buttons, e.g. why a world could not be opened. Empty clears it. */
  setMessage(text: Shown): void {
    setText(this.message, text);
  }

  get messageText(): string {
    return this.message.textContent ?? '';
  }

  /** While a world is being opened, created or deleted the buttons do nothing. */
  setBusy(busy: boolean): void {
    this.busy = busy;
    this.element.classList.toggle('busy', busy);
  }

  setVisible(visible: boolean): void {
    const shown = visible && this.element.classList.contains('hidden');
    this.element.classList.toggle('hidden', !visible);
    // A hidden menu keeps the scroll position of the form it left (taller since Phase 7
    // part A); it comes back at the top. Set after showing: a hidden element cannot scroll.
    if (shown) this.element.scrollTop = 0;
  }
}
