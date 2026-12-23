// The info line under a screen's slots (Phase 9 part E1): the pointed-at item's line.
import { itemLine } from '../items/itemFacts';
import { element, setText } from './activate';
import type { Shown } from '../text/text';

/** Slot buttons carry `data-item-id`: the item id, or '' when the slot is empty. */
const SLOT = '[data-item-id]';

/**
 * One line of fixed height that names the item of a slot with its facts: the slot under
 * the mouse pointer, else the slot the controller's focus is on, else the slot last
 * touched. A sentence of the screen (`say`) stands there instead for a while, or until the
 * next press. Empty, but keeping its height, when that slot is empty or none is pointed at.
 */
export class InfoLine {
  readonly element: HTMLElement;
  private hovered: HTMLElement | null = null;
  private focused: HTMLElement | null = null;
  private touched: HTMLElement | null = null;
  private said: { text: Shown; untilMs: number } | null = null;

  /** `root` holds the slots; its events decide which slot the line names. */
  constructor(root: HTMLElement) {
    this.element = element('div', 'info-line', '');
    this.element.setAttribute('aria-live', 'polite');
    root.addEventListener('pointerover', (e) => {
      if (e.pointerType !== 'mouse') return;
      this.hovered = slotOf(e.target);
      this.refresh();
    });
    root.addEventListener('pointerout', (e) => {
      if (e.pointerType !== 'mouse') return;
      // Moving from one slot to the next sends `pointerover` for the new one after this.
      if (slotOf(e.relatedTarget) === null) this.hovered = null;
      this.refresh();
    });
    root.addEventListener('pointerdown', (e) => {
      const slot = slotOf(e.target);
      if (slot) this.touched = slot;
      this.said = null;
      this.refresh();
    });
    // `padpress` does not bubble; a capture listener still sees it.
    root.addEventListener(
      'padpress',
      () => {
        this.said = null;
        this.refresh();
      },
      true,
    );
    root.addEventListener('padfocus', (e) => {
      this.focused = slotOf(e.target);
      if (this.focused) this.touched = this.focused;
      this.refresh();
    });
  }

  /** Says something else until `untilMs` (simulation time) or the next press (Language 1a). */
  say(text: Shown, untilMs: number): void {
    this.said = { text, untilMs };
    this.refresh();
  }

  /** Each step: what was said goes when its time is over. */
  tick(nowMs: number): void {
    if (!this.said || nowMs < this.said.untilMs) return;
    this.said = null;
    this.refresh();
  }

  /** Forgets every slot (the screen was closed or shows other slots now). */
  reset(): void {
    this.hovered = null;
    this.focused = null;
    this.touched = null;
    this.said = null;
    this.refresh();
  }

  /** Writes the line again: call it when a slot's item changes. */
  refresh(): void {
    const slot = [this.hovered, this.focused, this.touched].find(
      (s) => s !== null && s.isConnected && !s.closest('[hidden]'),
    );
    const id = slot?.dataset.itemId ?? '';
    const text = this.said?.text ?? (id === '' ? '' : itemLine(Number(id)));
    if (this.element.textContent !== text) setText(this.element, text);
  }
}

function slotOf(target: EventTarget | null): HTMLElement | null {
  return target instanceof Element ? (target.closest<HTMLElement>(SLOT) ?? null) : null;
}
