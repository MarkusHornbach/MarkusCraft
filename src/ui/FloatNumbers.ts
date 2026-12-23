// The floating hit numbers on screen (Polish 3): a fixed pool of labels, written at their start and their end only.
import type { FloatKind } from '../combat/floatNumbers';
import { FLOAT_NUMBERS_MAX } from '../game/config';
import { setText } from './activate';
import type { Shown } from '../text/text';

export class FloatNumbersUi {
  readonly element: HTMLElement;
  private readonly labels: HTMLElement[] = [];

  constructor(parent: HTMLElement, size = FLOAT_NUMBERS_MAX) {
    this.element = document.createElement('div');
    this.element.className = 'float-numbers';
    this.element.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < size; i++) {
      const label = document.createElement('div');
      label.className = 'float-number';
      this.element.appendChild(label);
      this.labels.push(label);
    }
    parent.appendChild(this.element);
  }

  /** Starts label `slot` at a screen point (CSS pixels); the CSS animation rises and fades it. */
  start(slot: number, text: Shown, kind: FloatKind, x: number, y: number): void {
    const label = this.labels[slot];
    label.className = 'float-number';
    setText(label, text);
    label.style.left = `${Math.round(x)}px`;
    label.style.top = `${Math.round(y)}px`;
    // Reading the layout restarts the animation when a slot is reused at once.
    void label.offsetWidth;
    label.className = `float-number visible ${kind}`;
  }

  /** Hides label `slot` (its time is over). */
  end(slot: number): void {
    this.labels[slot].className = 'float-number';
  }
}
