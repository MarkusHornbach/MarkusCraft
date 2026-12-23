// Inventory screen: the 27 slots (Gathering) or the block palette (Creative), the bar
// and a bin, then the tabs Crafting, Tasks and Map. It only reports what was activated;
// the game turns that into actions.
import type { GameMode, ItemStack } from '../actions/playerRecord';
import { HOTBAR_SLOTS, INVENTORY_SLOTS } from '../game/config';
import { PALETTE_ITEMS, getItemDef, itemLabel } from '../items/items';
import type { RecipeStatus } from '../items/recipes';
import {
  button,
  element,
  onActivate,
  setLabel,
  setText,
  setTitle,
  type InputMode,
} from './activate';
import { InfoLine } from './InfoLine';
import { SplitChoice } from './SplitChoice';
import { createItemIcon } from './itemIcon';
import type { BookView } from '../progress/view';
import { RecipeList } from './RecipeList';
import { MapTab } from './MapTab';
import type { GuideBookView, GuideTarget } from '../progress/guide';
import { TasksTab } from './TasksTab';
import { QuestLine } from './TaskTracker';
import { CLOSE, INVENTORY, MAP, TASKS } from '../text/common';
import { type HelpText, type Shown, type UiFn, type UiText, raw, t, tHelp } from '../text/text';

/** The pages of the screen. Creative has them all; Crafting and Tasks only say why not. */
export type InventoryTab = 'items' | 'crafting' | 'tasks' | 'map';
const TABS: readonly { tab: InventoryTab; label: UiText }[] = [
  { tab: 'items', label: { en: 'Items', de: 'Gegenstände' } },
  { tab: 'crafting', label: { en: 'Crafting', de: 'Herstellen' } },
  { tab: 'tasks', label: TASKS },
  { tab: 'map', label: MAP },
];

export interface InventoryScreenOptions {
  /** The painted tile images, for the block icons. */
  tiles: Uint8ClampedArray[];
  /** Move, merge or swap: the picked slot onto another slot (both 0-based). */
  onMove: (from: number, to: number) => void;
  /** The chosen part of the picked stack onto another slot (Language 1a). */
  onMoveSome: (from: number, to: number, item: number, count: number) => void;
  /** "Split" was pressed; and: its picked slot is gone while the picker is open. */
  onSplit: (choice: SplitChoice) => void;
  onSplitDrop: () => void;
  /** The clock of the info line's sentences (simulation time, ms). */
  nowMs: () => number;
  /** The picked slot was dropped on the bin: the chosen part of it, or all (null). */
  onDiscard: (slot: number, amount: number | null) => void;
  /** Creative: a block of the palette for a bar slot; null means the selected slot. */
  onPalette: (item: number, barSlot: number | null) => void;
  onClose: (via: InputMode | null) => void;
  /** The recipe list: a "Craft" button went down, came up, or was activated. */
  onCraftDown: (recipe: number) => void;
  onCraftUp: () => void;
  onCraftClick: (recipe: number) => void;
  /** Another tab was chosen. */
  onTab: (tab: InventoryTab) => void;
  /** The Tasks tab: the row of an open task was activated (Polish 2). */
  onTrack: (task: number) => void;
  /** Guide 1a: the Tasks tab's hint button, and a chapter page or the ending. */
  onHint: (task: number) => void;
  onPage: (target: GuideTarget) => void;
}

const SLOT: UiFn<[slot: number]> = { en: (n) => `Slot ${n}`, de: (n) => `Platz ${n}` };
const HINTS: Record<GameMode, HelpText> = {
  gathering: {
    en: 'Choose a slot, then another slot to move its items there. The bin throws them away.',
    de: 'Wähle einen Platz, dann einen zweiten, um den Inhalt dorthin zu legen. Der Mülleimer wirft ihn weg.',
  },
  creative: {
    en: 'Choose a block to put it into the selected slot of the bar.',
    de: 'Wähle einen Block, um ihn auf den gewählten Platz der Leiste zu legen.',
  },
};
const TITLES: Record<GameMode, UiText> = {
  gathering: INVENTORY,
  creative: { en: 'Blocks', de: 'Blöcke' },
};
/** The first tab's label: Creative's first page is its palette. */
const ITEMS_LABELS: Record<GameMode, UiText> = {
  gathering: { en: 'Items', de: 'Gegenstände' },
  creative: { en: 'Blocks', de: 'Blöcke' },
};
/** What Creative's Crafting and Tasks tabs show instead of the list. */
const CREATIVE_NOTES: Partial<Record<InventoryTab, HelpText>> = {
  crafting: {
    en: 'No crafting in Creative: every block is in the palette.',
    de: 'In Kreativ gibt es kein Herstellen: Alle Blöcke sind in der Auswahl.',
  },
  tasks: {
    en: 'Tasks belong to Adventure worlds.',
    de: 'Aufgaben gibt es nur in Abenteuer-Welten.',
  },
};

/** Draws a bin with plain shapes: a lid with a handle and a ribbed body. */
function binSymbol(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.className = 'inv-bin-symbol';
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(12, 18);
  ctx.lineTo(52, 18);
  ctx.moveTo(26, 18);
  ctx.lineTo(26, 10);
  ctx.lineTo(38, 10);
  ctx.lineTo(38, 18);
  ctx.moveTo(17, 18);
  ctx.lineTo(20, 54);
  ctx.lineTo(44, 54);
  ctx.lineTo(47, 18);
  ctx.moveTo(27, 27);
  ctx.lineTo(28, 45);
  ctx.moveTo(37, 27);
  ctx.lineTo(36, 45);
  ctx.stroke();
  return canvas;
}

export class InventoryScreen {
  readonly element: HTMLElement;
  private readonly title: HTMLElement;
  private readonly hint: HTMLElement;
  /** The pointed-at slot's item with its facts (Phase 9 part E1). */
  private readonly info: InfoLine;
  private readonly grid: HTMLElement;
  /** The 27 slots with the "Split" button in the column above the bin (Adventure). */
  private readonly gridRow: HTMLElement;
  private readonly split: SplitChoice;
  private readonly palette: HTMLElement;
  private readonly bin: HTMLButtonElement;
  /** The buttons of the 36 slots by slot index. */
  private readonly slots: HTMLButtonElement[] = [];
  private readonly shown: (ItemStack | null)[] = [];
  private readonly tiles: Uint8ClampedArray[];
  private readonly options: InventoryScreenOptions;
  private readonly tabBar: HTMLElement;
  private readonly tabButtons = new Map<InventoryTab, HTMLButtonElement>();
  private readonly craftCount: HTMLElement;
  /** Everything of the items page: slots or palette, bar, bin and hint. */
  private readonly itemsPage: HTMLElement;
  private readonly recipes: RecipeList;
  /** The tracked quest above the header (Polish 4b). */
  private readonly quest = new QuestLine();
  private readonly tasks: TasksTab;
  /** Creative's Crafting and Tasks page: one line of text, nothing focusable. */
  private readonly creativeNote: HTMLElement;
  /** The Map tab (Phase 8 part B1); `Game` hands it to the radar while it is open. */
  readonly map: MapTab;
  private tab: InventoryTab = 'items';
  private gameMode: GameMode = 'creative';
  /** The slot chosen first; the next activation says where its items go. */
  private picked: number | null = null;
  private visible = false;
  /** Whether a click may act: false from opening until the next press on the screen. */
  private armed = true;

  constructor(parent: HTMLElement, options: InventoryScreenOptions) {
    this.options = options;
    this.tiles = options.tiles;
    this.element = element('div', 'inventory-screen hidden');
    // The screen opens on the press of a button (a finger on the bag); the click that ends
    // the same tap must not reach whatever lies under the finger now ("Close" on a phone).
    // A click counts only after a press (or a key, or the controller's A) that began on the
    // open screen. `padpress` does not bubble; a capture listener still sees it.
    for (const type of ['pointerdown', 'keydown', 'padpress']) {
      this.element.addEventListener(
        type,
        () => {
          this.armed = true;
        },
        true,
      );
    }
    this.element.addEventListener(
      'click',
      (e) => {
        if (this.armed) return;
        e.stopPropagation();
        e.preventDefault();
      },
      true,
    );
    const panel = element('div', 'inventory-panel');
    this.element.appendChild(panel);
    panel.appendChild(this.quest.element);

    const header = element('div', 'inventory-header');
    this.title = element('h2', 'inventory-title', '');
    this.tabBar = element('div', 'inventory-tabs');
    this.tabBar.setAttribute('role', 'tablist');
    for (const { tab, label: text } of TABS) {
      const label = t(text);
      const choice = button('menu-button inventory-tab', label);
      choice.dataset.tab = tab;
      choice.setAttribute('role', 'tab');
      // The name stays the label when a count follows it ("Crafting 3").
      setLabel(choice, label);
      choice.addEventListener('click', () => {
        if (this.tab === tab) return;
        this.setTab(tab);
        options.onTab(tab);
      });
      this.tabButtons.set(tab, choice);
      this.tabBar.appendChild(choice);
    }
    // How many recipes can be made now: the list keeps its order, so a craftable row may
    // lie below the visible part. Hidden at 0.
    this.craftCount = element('span', 'tab-count', '');
    this.craftCount.hidden = true;
    this.tabButtons.get('crafting')?.appendChild(this.craftCount);
    const close = button('menu-button inventory-close', t(CLOSE));
    // The controller's B clicks it when no slot is picked (`back`).
    close.dataset.padBack = '';
    onActivate(close, (via) => options.onClose(via));
    header.append(this.title, this.tabBar, close);
    panel.appendChild(header);
    this.itemsPage = element('div', 'inventory-items');
    this.info = new InfoLine(this.itemsPage);
    this.split = new SplitChoice('menu-button inv-split', {
      info: this.info,
      nowMs: options.nowMs,
      onAsk: options.onSplit,
      onDrop: options.onSplitDrop,
    });

    for (let index = 0; index < INVENTORY_SLOTS; index++) {
      const slot = button('inv-slot', '');
      slot.dataset.index = String(index);
      slot.dataset.item = '';
      slot.dataset.itemId = '';
      setLabel(slot, t(SLOT, index + 1));
      slot.addEventListener('click', () => {
        if (this.picked === null) {
          // Only a slot with something in it can be picked up.
          if (this.shown[index]) this.setPicked(index);
        } else if (this.picked === index) {
          this.setPicked(null);
        } else {
          const from = this.picked;
          const amount = this.split.amount;
          const item = this.shown[from]?.item ?? 0;
          // A slot that cannot take the chosen part says why; the amount stays chosen.
          if (this.split.refuses(this.shown[index] ?? null)) return;
          this.setPicked(null);
          if (amount === null) options.onMove(from, index);
          else options.onMoveSome(from, index, item, amount);
        }
      });
      this.slots.push(slot);
      this.shown.push(null);
    }

    // The 27 slots behind the bar, three rows of nine.
    this.grid = element('div', 'inventory-grid');
    this.grid.append(...this.slots.slice(HOTBAR_SLOTS));
    this.gridRow = element('div', 'inventory-grid-row');
    this.gridRow.append(this.grid, this.split.button);
    this.itemsPage.appendChild(this.gridRow);

    // Creative: every block that can be placed, once.
    this.palette = element('div', 'inventory-palette');
    for (const item of PALETTE_ITEMS) {
      const choice = button('inv-slot palette-slot', '');
      choice.dataset.item = getItemDef(item)?.name ?? '';
      choice.dataset.itemId = String(item);
      setTitle(choice, itemLabel(item));
      setLabel(choice, itemLabel(item));
      choice.appendChild(createItemIcon(item, this.tiles));
      choice.addEventListener('click', () => {
        const target = this.picked !== null && this.picked < HOTBAR_SLOTS ? this.picked : null;
        this.setPicked(null);
        options.onPalette(item, target);
      });
      this.palette.appendChild(choice);
    }
    this.itemsPage.appendChild(this.palette);

    const barRow = element('div', 'inventory-bar-row');
    const bar = element('div', 'inventory-bar');
    bar.append(...this.slots.slice(0, HOTBAR_SLOTS));
    this.bin = button('inv-slot inv-bin', '');
    setLabel(this.bin, t({ en: 'Bin', de: 'Mülleimer' }));
    setTitle(this.bin, t({ en: 'Bin', de: 'Mülleimer' }));
    this.bin.appendChild(binSymbol());
    this.bin.addEventListener('click', () => {
      if (this.picked === null) return;
      const slot = this.picked;
      const amount = this.split.amount;
      this.setPicked(null);
      options.onDiscard(slot, amount);
    });
    barRow.append(bar, this.bin);
    this.itemsPage.appendChild(barRow);
    this.itemsPage.appendChild(this.info.element);

    this.hint = element('div', 'inventory-hint', '');
    this.itemsPage.appendChild(this.hint);
    panel.appendChild(this.itemsPage);

    this.recipes = new RecipeList(panel, {
      tiles: this.tiles,
      onCraftDown: options.onCraftDown,
      onCraftUp: options.onCraftUp,
      onCraftClick: options.onCraftClick,
    });
    this.tasks = new TasksTab(panel, options.onTrack, {
      onHint: options.onHint,
      onPage: options.onPage,
    });
    this.creativeNote = element('div', 'creative-note', '');
    panel.appendChild(this.creativeNote);
    this.map = new MapTab(panel);
    parent.appendChild(this.element);
    this.setGameMode(this.gameMode);
  }

  /** Gathering shows the 27 slots, Creative the palette of all blocks. */
  setGameMode(mode: GameMode): void {
    this.gameMode = mode;
    this.element.dataset.mode = mode;
    this.quest.setReserved(mode === 'gathering');
    setText(this.title, t(TITLES[mode]));
    setText(this.hint, tHelp(HINTS[mode]));
    this.grid.hidden = mode !== 'gathering';
    // Creative counts mean nothing: there is no part of a stack to split off.
    this.gridRow.hidden = mode !== 'gathering';
    this.palette.hidden = mode !== 'creative';
    const items = this.tabButtons.get('items');
    if (items) {
      setText(items, t(ITEMS_LABELS[mode]));
      setLabel(items, t(ITEMS_LABELS[mode]));
    }
    // Creative never crafts: no count on its tab.
    if (mode !== 'gathering') this.craftCount.hidden = true;
    // In Creative the controller's focus starts on the first block of the palette.
    this.palette.firstElementChild?.toggleAttribute('data-pad-default', mode === 'creative');
    this.setTab('items');
    this.info.reset();
    // A world was loaded: its list starts at the top.
    this.recipes.scrollToTop();
    this.tasks.scrollToTop();
  }

  /** Shows the items page, the recipe list, the task book or the map. */
  setTab(tab: InventoryTab): void {
    this.tab = tab;
    this.element.dataset.tab = this.tab;
    for (const [name, choice] of this.tabButtons) {
      choice.classList.toggle('active', name === this.tab);
      choice.setAttribute('aria-selected', String(name === this.tab));
    }
    // On the recipe list the controller's focus starts on its tab: a "Craft" button comes and
    // goes, and a default that changes would count as a new view and move the focus.
    this.tabButtons.get('crafting')?.toggleAttribute('data-pad-default', this.tab === 'crafting');
    // The focus starts on the Tasks tab itself, as on Crafting; D-pad down reaches the rows.
    this.tabButtons.get('tasks')?.toggleAttribute('data-pad-default', this.tab === 'tasks');
    // The Map tab too: nothing inside it takes the focus.
    this.tabButtons.get('map')?.toggleAttribute('data-pad-default', this.tab === 'map');
    this.itemsPage.hidden = this.tab !== 'items';
    const note = this.gameMode === 'creative' ? CREATIVE_NOTES[this.tab] : undefined;
    this.recipes.element.hidden = this.tab !== 'crafting' || note !== undefined;
    this.tasks.element.hidden = this.tab !== 'tasks' || note !== undefined;
    this.creativeNote.hidden = note === undefined;
    setText(this.creativeNote, note ? tHelp(note) : '');
    this.map.element.hidden = this.tab !== 'map';
    // The list keeps its scroll position while a world is open.
    if (this.tab === 'crafting' && this.visible && !note) this.recipes.restoreScroll();
    this.setPicked(null);
  }

  /**
   * The controller's LB / RB: the tab to the left or right, if there is one (no
   * wrap-around). Returns whether the tab changed.
   */
  cycleTab(direction: -1 | 1): boolean {
    const index = TABS.findIndex((entry) => entry.tab === this.tab) + direction;
    const next = TABS[index];
    if (!next) return false;
    this.setTab(next.tab);
    this.options.onTab(next.tab);
    return true;
  }

  /** The controller's B: puts a picked slot down. Returns whether one was picked. */
  cancelPick(): boolean {
    if (this.picked === null) return false;
    this.setPicked(null);
    return true;
  }

  get currentTab(): InventoryTab {
    return this.tab;
  }

  /**
   * The recipes in table order, with what the player has for each; the count on the tab.
   * `locks` names what unlocks each locked recipe ("Level 3"); locked rows are never
   * craftable.
   */
  setRecipes(statuses: readonly RecipeStatus[], locks: ReadonlyMap<number, Shown>): void {
    this.recipes.update(statuses, locks);
    const count = statuses.filter((status) => status.craftable).length;
    const text = count > 0 ? raw(count) : '';
    if (this.craftCount.textContent !== text) setText(this.craftCount, text);
    this.craftCount.hidden = count === 0;
  }

  /** The tracked quest's line on top, and the recipe row of its craft target (Polish 4b). */
  setQuest(
    task: { id: number; label: Shown; count: Shown } | null,
    craftTarget: number | null,
  ): void {
    this.quest.show(task);
    this.recipes.setTaskTarget(craftTarget);
  }

  /** The task book on the Tasks tab (Adventure), with the row the tracker shows marked. */
  setBook(view: BookView, tracked: number | null, guide: GuideBookView | null = null): void {
    this.tasks.update(view, tracked, guide);
  }

  /** The furnace's progress bar in the row of a recipe; null hides it. */
  setSmelting(recipe: number | null, progress: number): void {
    this.recipes.setSmelting(recipe, progress);
  }

  /** Shows the player's confirmed slots; `selected` is the selected bar slot (0-based). */
  setSlots(slots: readonly (ItemStack | null)[], selected: number): void {
    this.slots.forEach((node, index) => {
      node.classList.toggle('selected', index === selected);
      // In Gathering the controller's focus starts on the selected bar slot.
      node.toggleAttribute('data-pad-default', this.gameMode === 'gathering' && index === selected);
      const stack = slots[index] ?? null;
      const before = this.shown[index];
      if (before?.item === stack?.item && before?.count === stack?.count) return;
      if (this.picked === index) this.split.noteChange();
      this.shown[index] = stack ? { ...stack } : null;
      node.replaceChildren();
      node.dataset.item = stack ? (getItemDef(stack.item)?.name ?? 'unknown') : '';
      node.dataset.itemId = stack ? String(stack.item) : '';
      setTitle(node, stack ? itemLabel(stack.item) : '');
      setLabel(
        node,
        stack ? raw(`${t(SLOT, index + 1)}: ${itemLabel(stack.item)}`) : t(SLOT, index + 1),
      );
      if (!stack) return;
      node.appendChild(createItemIcon(stack.item, this.tiles));
      // Creative blocks are never used up: no numbers there.
      if (stack.count > 1) node.appendChild(element('span', 'slot-count', raw(stack.count)));
    });
    this.info.refresh();
    if (this.picked === null) return;
    const now = this.shown[this.picked];
    const was = this.split.stack;
    // Emptied by something else, or a part of it was chosen: put down. Else it stays picked.
    const changed = was?.item !== now?.item || was?.count !== now?.count;
    if (!now || (changed && this.split.active)) this.setPicked(null);
    else if (changed) this.setPicked(this.picked);
  }

  private setPicked(index: number | null): void {
    this.picked = index;
    this.slots.forEach((node, i) => node.classList.toggle('picked', i === index));
    this.bin.classList.toggle('ready', index !== null);
    this.split.follow(
      index === null ? null : this.slots[index],
      index === null ? null : this.shown[index],
    );
  }

  /** Each step of the open screen. */
  tick(): void {
    this.info.tick(this.options.nowMs());
  }

  /** The info line's text (test API `infoLine()`). */
  get infoText(): string {
    return this.info.element.textContent ?? '';
  }

  get isVisible(): boolean {
    return this.visible;
  }

  setVisible(visible: boolean): void {
    if (visible && !this.visible) this.armed = false;
    this.visible = visible;
    this.element.classList.toggle('hidden', !visible);
    if (!visible) this.info.reset();
    if (visible && this.tab === 'crafting' && this.gameMode === 'gathering') {
      this.recipes.restoreScroll();
    }
    this.setPicked(null);
  }
}
