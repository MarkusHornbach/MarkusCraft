// HUD: crosshair and the item bar, as DOM elements over the canvas.
import type { ItemStack } from '../actions/playerRecord';
import { HOTBAR_SLOTS } from '../game/config';
import { itemLine } from '../items/itemFacts';
import { getItemDef, itemLabel } from '../items/items';
import { createItemIcon } from './itemIcon';
import { drawGlyph } from './padGlyphs';
import { HealthBar } from './HealthBar';
import { TaskTracker } from './TaskTracker';
import { setText, setTitle } from './activate';
import { type HelpFn, type HelpText, type Shown, raw, tHelp } from '../text/text';

/** How the crosshair hint on a chest says "open" (Phase 8 part B3b): by the input in use. */
export type ChestHintInput = 'mouse' | 'touch' | 'pad';

/**
 * Kit 1c: what the use input does to the aimed block, by the input in use: open (a chest)
 * or read (a sign), or rest (a campfire, Camp 1b), or put a log into a cold bowl (Story 3 H4),
 * or pull a lever (H5), or open a lock with its key (A1).
 */
export type UseVerb = 'open' | 'read' | 'rest' | 'feed' | 'log' | 'pull' | 'unlock';

const VERBS: Record<UseVerb, HelpText> = {
  open: { en: 'Open', de: 'Öffnen' },
  read: { en: 'Read', de: 'Lesen' },
  rest: { en: 'Rest', de: 'Ruhen' },
  feed: { en: 'Burn heartwood', de: 'Herzholz verbrennen' },
  log: { en: 'Put in a log', de: 'Stamm hineinlegen' },
  pull: { en: 'Pull', de: 'Ziehen' },
  unlock: { en: 'Unlock', de: 'Aufschließen' },
};
/** Mouse and touch name the input; the controller shows its glyph beside the verb. */
const USE_HINT: Record<ChestHintInput, HelpFn<[verb: HelpText]>> = {
  mouse: { en: (verb) => `Right click: ${verb.en}`, de: (verb) => `Rechtsklick: ${verb.de}` },
  touch: { en: (verb) => `Place: ${verb.en}`, de: (verb) => `Setzen: ${verb.de}` },
  pad: { en: (verb) => verb.en, de: (verb) => verb.de },
};

/** The crosshair hint's text for an input and a verb ("Right click: Read"). */
export function useHintText(input: ChestHintInput, verb: UseVerb): Shown {
  return tHelp(USE_HINT[input], VERBS[verb]);
}

/** How long the selected block's name stays visible after a change. */
const LABEL_VISIBLE_MS = 1600;

export class Hud {
  readonly element: HTMLElement;
  private readonly slots: HTMLElement[] = [];
  private readonly label: HTMLElement;
  private labelTimer: number | undefined;
  private readonly waterTint: HTMLElement;
  private readonly breakBar: HTMLElement;
  private readonly breakFill: HTMLElement;
  private readonly eatBar: HTMLElement;
  private readonly eatFill: HTMLElement;
  private readonly crosshair: HTMLElement;
  /** The cooldown arc under the crosshair (Balance 1). */
  private readonly attackArc: HTMLElement;
  private attackArcStep = -1;
  private readonly notice: HTMLElement;
  private readonly message: HTMLElement;
  /** Storage 1b: what is wrong with saving the world, at the top centre. */
  private readonly saveWarning: HTMLElement;
  private readonly chestHint: HTMLElement;
  private readonly chestHintText: HTMLElement;
  private chestHintGlyph: HTMLCanvasElement | null = null;
  private chestHintShown: ChestHintInput | null = null;
  private chestHintVerb: UseVerb = 'open';
  /** Multiplayer notices ("Anna joined"), stacked at the top left. */
  private readonly netNotices: HTMLElement;
  /** The top-left column: the task tracker, then the multiplayer notices below it. */
  private readonly corner: HTMLElement;
  private readonly tracker: TaskTracker;
  /** The hearts and the breath bar (Phase 9 part B1), beside the item bar. */
  readonly health: HealthBar;
  private shownVisible = true;
  private netShown = '';
  /** What each bar slot shows now, so that only changed slots are redrawn. */
  private readonly shown: (ItemStack | null)[] = [];
  private selected = 1;

  /**
   * `keepLabel`: the block name stays until the next change instead of hiding after a
   * while. Test mode uses it, so that no test depends on real time.
   */
  constructor(
    parent: HTMLElement,
    private readonly tiles: Uint8ClampedArray[],
    private readonly keepLabel = false,
  ) {
    this.element = document.createElement('div');
    this.element.className = 'hud';

    // Full-screen blue tint while the camera is under water; below the other HUD parts.
    this.waterTint = document.createElement('div');
    this.waterTint.className = 'water-tint';
    parent.appendChild(this.waterTint);

    this.crosshair = document.createElement('div');
    this.crosshair.className = 'crosshair';
    this.element.appendChild(this.crosshair);

    // Balance 1: the attack's cooldown, a lower half-ring outside the creature ring.
    this.attackArc = document.createElement('div');
    this.attackArc.className = 'attack-arc';
    this.element.appendChild(this.attackArc);

    // Progress of a timed break, right under the crosshair.
    this.breakBar = document.createElement('div');
    this.breakBar.className = 'break-bar';
    this.breakFill = document.createElement('div');
    this.breakFill.className = 'break-fill';
    this.breakBar.appendChild(this.breakFill);
    this.element.appendChild(this.breakBar);

    // Eating (Phase 9 part C): the bar of the furnace's look, where the break bar shows.
    this.eatBar = document.createElement('div');
    this.eatBar.className = 'eat-bar';
    this.eatFill = document.createElement('div');
    this.eatFill.className = 'eat-fill';
    this.eatBar.appendChild(this.eatFill);
    this.element.appendChild(this.eatBar);

    // A short hint under the crosshair ("Inventory full").
    this.message = document.createElement('div');
    this.message.className = 'hud-message';
    this.message.setAttribute('role', 'status');
    this.element.appendChild(this.message);

    // How to open the chest under the crosshair (Phase 8 part B3b); never while breaking.
    this.chestHint = document.createElement('div');
    this.chestHint.className = 'crosshair-hint';
    this.chestHintText = document.createElement('span');
    this.chestHint.appendChild(this.chestHintText);
    this.element.appendChild(this.chestHint);

    // What was just picked up ("+1 Stone"), above the bar.
    this.notice = document.createElement('div');
    this.notice.className = 'pickup-notice';
    this.element.appendChild(this.notice);

    this.saveWarning = document.createElement('div');
    this.saveWarning.className = 'save-warning';
    this.saveWarning.setAttribute('role', 'status');
    this.element.appendChild(this.saveWarning);

    this.corner = document.createElement('div');
    this.corner.className = 'hud-corner';
    this.tracker = new TaskTracker(this.corner);
    this.netNotices = document.createElement('div');
    this.netNotices.className = 'net-notices';
    this.netNotices.setAttribute('role', 'status');
    this.corner.appendChild(this.netNotices);
    this.element.appendChild(this.corner);

    this.label = document.createElement('div');
    this.label.className = 'hotbar-label';
    this.element.appendChild(this.label);

    const bar = document.createElement('div');
    bar.className = 'hotbar';
    for (let index = 0; index < HOTBAR_SLOTS; index++) {
      const slot = document.createElement('div');
      slot.className = 'hotbar-slot';
      slot.dataset.slot = String(index + 1);
      slot.dataset.item = '';
      const key = document.createElement('span');
      key.className = 'hotbar-key';
      setText(key, raw(index + 1));
      slot.appendChild(key);
      bar.appendChild(slot);
      this.slots.push(slot);
      this.shown.push(null);
    }
    this.element.appendChild(bar);
    this.health = new HealthBar(this.element);
    parent.appendChild(this.element);
  }

  /**
   * Shows the items of the bar (the first nine slots of the player's record): an icon and,
   * for more than one item, the count. An empty slot is empty.
   */
  setSlots(slots: readonly (ItemStack | null)[]): void {
    this.slots.forEach((element, index) => {
      const stack = slots[index] ?? null;
      const before = this.shown[index];
      if (before?.item === stack?.item && before?.count === stack?.count) return;
      this.shown[index] = stack ? { ...stack } : null;
      element.querySelector('canvas')?.remove();
      element.querySelector('.slot-count')?.remove();
      element.dataset.item = stack ? (getItemDef(stack.item)?.name ?? 'unknown') : '';
      setTitle(element, stack ? itemLabel(stack.item) : '');
      if (!stack) return;
      element.insertBefore(createItemIcon(stack.item, this.tiles), element.firstChild);
      if (stack.count > 1) {
        const count = document.createElement('span');
        count.className = 'slot-count';
        setText(count, raw(stack.count));
        element.appendChild(count);
      }
    });
  }

  /** The hotbar label's text while it shows, else '' (test API). */
  get labelText(): string {
    return this.label.classList.contains('visible') ? (this.label.textContent ?? '') : '';
  }

  /** Highlights a slot (1-based). `announce` briefly shows the name of the item in it. */
  setSelected(slot: number, announce: boolean): void {
    this.selected = slot;
    this.slots.forEach((element, index) => {
      element.classList.toggle('selected', index === slot - 1);
    });
    if (!announce) return;
    const stack = this.shown[this.selected - 1];
    window.clearTimeout(this.labelTimer);
    if (!stack) {
      // An empty slot has no name to show.
      setText(this.label, '');
      this.label.classList.remove('visible');
      return;
    }
    setText(this.label, itemLine(stack.item));
    this.label.classList.add('visible');
    if (this.keepLabel) return;
    this.labelTimer = window.setTimeout(
      () => this.label.classList.remove('visible'),
      LABEL_VISIBLE_MS,
    );
  }

  /** Shows how far a timed break has come (0..1), or hides the bar with null. */
  setBreakProgress(progress: number | null): void {
    this.breakBar.classList.toggle('visible', progress !== null);
    if (progress === null) return;
    const percent = `${Math.round(Math.max(0, Math.min(1, progress)) * 100)}%`;
    if (this.breakFill.style.width !== percent) this.breakFill.style.width = percent;
  }

  /** How far eating has come (0..1), or hides its bar with null (Phase 9 part C). */
  setEatProgress(progress: number | null): void {
    this.eatBar.classList.toggle('visible', progress !== null);
    if (progress === null) return;
    const percent = `${Math.round(Math.max(0, Math.min(1, progress)) * 100)}%`;
    if (this.eatFill.style.width !== percent) this.eatFill.style.width = percent;
  }

  /**
   * The attack's cooldown arc (Balance 1): how far the cooldown after a hit has filled
   * (0..1), or hidden with null. Written in 2 % steps, only on a change.
   */
  setAttackCooldown(fraction: number | null): void {
    const step = fraction === null ? -1 : Math.round(Math.max(0, Math.min(1, fraction)) * 50);
    if (step === this.attackArcStep) return;
    this.attackArcStep = step;
    this.attackArc.classList.toggle('visible', step >= 0);
    if (step >= 0) this.attackArc.style.setProperty('--fill', `${step * 2}%`);
  }

  /** The crosshair's ring while a creature is under it (Phase 9 part C). */
  setOnCreature(on: boolean): void {
    if (this.crosshair.classList.contains('on-creature') !== on) {
      this.crosshair.classList.toggle('on-creature', on);
    }
  }

  /** The pickup notice above the bar; null hides it. */
  setNotice(text: Shown | null): void {
    this.setText(this.notice, text);
  }

  /** The multiplayer notices, oldest first; an empty list shows none. */
  setNetNotices(texts: readonly Shown[]): void {
    const key = texts.join('\n');
    if (key === this.netShown) return;
    this.netShown = key;
    this.netNotices.replaceChildren(
      ...texts.map((text) => {
        const line = document.createElement('div');
        line.className = 'net-notice';
        setText(line, text);
        return line;
      }),
    );
  }

  /**
   * The task tracker (Polish 2); null hides it. While it shows, the multiplayer notices
   * lie below it, and on touch the column starts below the menu button (CSS).
   */
  setTracker(task: { id: number; label: Shown; count: Shown } | null): void {
    this.tracker.show(task);
    this.corner.classList.toggle('tracking', task !== null);
  }

  /** The chest hint under the crosshair for an input; null hides it. */
  setChestHint(input: ChestHintInput | null, verb: UseVerb = 'open'): void {
    if (input === this.chestHintShown && verb === this.chestHintVerb) return;
    this.chestHintShown = input;
    this.chestHintVerb = verb;
    this.chestHint.classList.toggle('visible', input !== null);
    if (input === null) return;
    this.chestHint.dataset.input = input;
    setText(this.chestHintText, useHintText(input, verb));
    if (input === 'pad') {
      this.chestHintGlyph ??= drawGlyph('LT', 16);
      this.chestHint.insertBefore(this.chestHintGlyph, this.chestHintText);
    } else {
      this.chestHintGlyph?.remove();
    }
  }

  /** The hint under the crosshair; null hides it. */
  setMessage(text: Shown | null): void {
    this.setText(this.message, text);
  }

  /** The save problem line; null hides it. */
  setSaveWarning(text: Shown | null): void {
    this.setText(this.saveWarning, text);
  }

  private setText(node: HTMLElement, text: Shown | null): void {
    node.classList.toggle('visible', text !== null);
    if (text !== null && node.textContent !== text) setText(node, text);
  }

  setUnderwater(underwater: boolean): void {
    this.waterTint.classList.toggle('visible', underwater);
  }

  setVisible(visible: boolean): void {
    this.shownVisible = visible;
    this.element.classList.toggle('hidden', !visible);
  }

  /** Whether the HUD shows (Polish 3: the readout shows only with it). */
  get visible(): boolean {
    return this.shownVisible;
  }
}
