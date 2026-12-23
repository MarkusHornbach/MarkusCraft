// Recipe list: the "Crafting" tab of the inventory screen. One row per recipe; it only
// reports what was pressed, the game turns that into `craft` actions.
import { getItemDef, itemLabel } from '../items/items';
import { RECIPES, type Recipe, type RecipeStatus, type Station } from '../items/recipes';
import { button, element, setLabel, setText, setTitle } from './activate';
import { createItemIcon } from './itemIcon';
import { INVENTORY_FULL, CRAFT } from '../text/common';
import { type HelpText, type Shown, type UiFn, raw, t, tHelp } from '../text/text';

export interface RecipeListOptions {
  /** The painted tile images, for the block icons. */
  tiles: Uint8ClampedArray[];
  /** A "Craft" button is pressed down (by mouse or finger); holding repeats. */
  onCraftDown: (recipe: number) => void;
  /** The press ended: released, or taken over by the browser for scrolling. */
  onCraftUp: () => void;
  /** A "Craft" button was activated: a click, a tap or the keyboard. */
  onCraftClick: (recipe: number) => void;
}

const STATION_TEXT: Record<Station, HelpText> = {
  workbench: { en: 'Needs a workbench nearby', de: 'Werkbank in der Nähe nötig' },
  furnace: { en: 'Needs a furnace nearby', de: 'Ofen in der Nähe nötig' },
};
const CRAFT_ITEM: UiFn<[item: string]> = {
  en: (item) => `Craft ${item}`,
  de: (item) => `Herstellen: ${item}`,
};
/** From this many ingredients a row's ingredient boxes are compact (`.many`). */
const COMPACT_INGREDIENTS = 3;

interface Row {
  recipe: Recipe;
  root: HTMLElement;
  /** Per ingredient: its box and the "have / need" text in it. */
  ingredients: { box: HTMLElement; text: HTMLElement }[];
  craft: HTMLButtonElement;
  note: HTMLElement;
  progress: HTMLElement;
  fill: HTMLElement;
  /** The small "Task" tag of the tracked craft target (Polish 4b). */
  tag: HTMLElement;
  /** What the row shows now, so that only changes touch the document. */
  shown: string;
}

export class RecipeList {
  readonly element: HTMLElement;
  private readonly rows = new Map<number, Row>();
  private smelting: number | null = null;
  private pressed = false;
  /** Where the list was scrolled to while it was last on screen. */
  private scrollPos = 0;
  private readonly options: RecipeListOptions;

  constructor(parent: HTMLElement, options: RecipeListOptions) {
    this.options = options;
    this.element = element('div', 'recipe-list');
    this.element.setAttribute('role', 'list');
    for (const recipe of RECIPES) {
      const row = this.createRow(recipe, options);
      this.rows.set(recipe.id, row);
      this.element.appendChild(row.root);
    }
    // The press may end anywhere: the finger may have started to scroll the list.
    const release = (): void => this.release();
    // A hidden list has no scroll box, and a browser may forget its position: keep it here.
    this.element.addEventListener('scroll', () => {
      if (this.element.clientHeight > 0) this.scrollPos = this.element.scrollTop;
    });
    window.addEventListener('pointerup', release);
    window.addEventListener('pointercancel', release);
    window.addEventListener('blur', release);
    parent.appendChild(this.element);
  }

  /** Marks the rows that make `item` (the tracked craft task's target) with a "Task" tag. */
  setTaskTarget(item: number | null): void {
    for (const row of this.rows.values()) {
      const target = item !== null && row.recipe.result.item === item;
      row.root.classList.toggle('task-target', target);
      row.tag.hidden = !target;
    }
  }

  /** The press on a "Craft" button ended. */
  private release(): void {
    if (!this.pressed) return;
    this.pressed = false;
    this.options.onCraftUp();
  }

  private createRow(recipe: Recipe, options: RecipeListOptions): Row {
    const root = element('div', 'recipe-row');
    root.setAttribute('role', 'listitem');
    root.dataset.recipe = recipe.name;

    const result = element('span', 'recipe-result');
    result.appendChild(createItemIcon(recipe.result.item, options.tiles));
    if (recipe.result.count > 1) {
      result.appendChild(element('span', 'recipe-result-count', raw(recipe.result.count)));
    }
    const name = element('span', 'recipe-name', itemLabel(recipe.result.item));

    const list = element('span', 'recipe-ingredients');
    // Story 2a: three ingredients (Emberglass) only fit the fixed column in a compact form.
    if (recipe.ingredients.length >= COMPACT_INGREDIENTS) list.classList.add('many');
    const ingredients = recipe.ingredients.map((ingredient) => {
      const box = element('span', 'recipe-ingredient');
      box.dataset.item = getItemDef(ingredient.item)?.name ?? '';
      setTitle(box, itemLabel(ingredient.item));
      box.appendChild(createItemIcon(ingredient.item, options.tiles));
      const text = element('span', 'recipe-count', '');
      box.appendChild(text);
      list.appendChild(box);
      return { box, text };
    });

    const action = element('span', 'recipe-action');
    const craft = button('menu-button recipe-craft', t(CRAFT));
    setLabel(craft, t(CRAFT_ITEM, itemLabel(recipe.result.item)));
    craft.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      this.pressed = true;
      options.onCraftDown(recipe.id);
    });
    // The controller's A goes down and up exactly like a mouse button: holding repeats.
    craft.addEventListener('padpress', () => {
      this.pressed = true;
      options.onCraftDown(recipe.id);
    });
    craft.addEventListener('padrelease', () => this.release());
    craft.addEventListener('click', () => options.onCraftClick(recipe.id));
    // A long press on a button must not open the browser's menu.
    craft.addEventListener('contextmenu', (e) => e.preventDefault());
    const note = element('span', 'recipe-note', '');
    // The furnace's bar lies inside the button, behind its label: the button stays where
    // it is while its row smelts, so the controller's focus stays on it (Fix Adventure 1).
    const progress = element('span', 'recipe-progress');
    const fill = element('span', 'recipe-progress-fill');
    progress.appendChild(fill);
    progress.hidden = true;
    craft.prepend(progress);
    action.append(craft, note);

    // Out of the grid flow: the row's height, columns and order do not change.
    const tag = element('span', 'recipe-task-tag', tHelp({ en: 'Task', de: 'Aufgabe' }));
    tag.hidden = true;
    root.append(result, name, list, action, tag);
    return { recipe, root, ingredients, craft, note, progress, fill, tag, shown: '' };
  }

  /**
   * Shows what the player has of every ingredient and which recipes can be made. The rows
   * never move: they stay in table order whatever the statuses say.
   */
  update(statuses: readonly RecipeStatus[], locks: ReadonlyMap<number, Shown>): void {
    for (const status of statuses) {
      const row = this.rows.get(status.id);
      if (!row) continue;
      const lock = locks.get(status.id) ?? null;
      const shown = JSON.stringify(status) + (lock ?? '');
      if (row.shown !== shown) {
        row.shown = shown;
        this.showStatus(row, status, lock);
      }
    }
  }

  private showStatus(row: Row, status: RecipeStatus, lock: Shown | null): void {
    // A locked row (Adventure, Phase 8) is dimmed and says what unlocks it instead of
    // offering "Craft"; the ingredients show as on any other row.
    row.root.classList.toggle('locked', lock !== null);
    row.root.dataset.locked = String(lock !== null);
    row.root.classList.toggle('craftable', status.craftable);
    row.root.dataset.craftable = String(status.craftable);
    status.ingredients.forEach((ingredient, index) => {
      const { box, text } = row.ingredients[index];
      box.classList.toggle('short', ingredient.have < ingredient.need);
      const slash = row.recipe.ingredients.length >= COMPACT_INGREDIENTS ? '\u2009/\u2009' : ' / ';
      setText(text, raw(`${ingredient.have}${slash}${ingredient.need}`));
    });
    const station = row.recipe.station;
    const note =
      lock !== null
        ? lock
        : status.stationMissing && station
          ? tHelp(STATION_TEXT[station])
          : status.full
            ? tHelp(INVENTORY_FULL)
            : '';
    setText(row.note, note);
    row.note.hidden = note === '';
    row.note.classList.toggle('recipe-lock', lock !== null);
    row.craft.dataset.ready = String(status.craftable && lock === null);
    this.showAction(row);
  }

  /** The button, with the furnace's bar inside it while this row's item smelts. */
  private showAction(row: Row): void {
    const smelting = this.smelting === row.recipe.id;
    row.progress.hidden = !smelting;
    row.craft.hidden = !smelting && row.craft.dataset.ready !== 'true';
    row.root.classList.toggle('smelting', smelting);
  }

  /** Shows the furnace's progress (0..1) in the row of a recipe; null hides it. */
  setSmelting(recipe: number | null, progress: number): void {
    if (recipe !== this.smelting) {
      const before = this.smelting;
      this.smelting = recipe;
      for (const id of [before, recipe]) {
        const row = id === null ? undefined : this.rows.get(id);
        if (row) this.showAction(row);
      }
    }
    const row = recipe === null ? undefined : this.rows.get(recipe);
    if (!row) return;
    const percent = `${Math.round(Math.max(0, Math.min(1, progress)) * 100)}%`;
    if (row.fill.style.width !== percent) row.fill.style.width = percent;
  }

  /** Back to the top, as when a world is loaded. */
  scrollToTop(): void {
    this.scrollPos = 0;
    this.element.scrollTop = 0;
  }

  /** Scrolls to where the list was when it was last on screen; call it once it is shown. */
  restoreScroll(): void {
    if (this.element.scrollTop !== this.scrollPos) this.element.scrollTop = this.scrollPos;
  }
}
