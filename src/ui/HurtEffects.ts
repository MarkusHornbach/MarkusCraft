// The hurt flash at the screen's edges, the death overlay (Phase 9 part B1) and the rest fade (Camp 1b).
import { setText } from './activate';
import type { Shown } from '../text/text';

export class HurtEffects {
  private readonly flashElement: HTMLElement;
  private readonly overlay: HTMLElement;
  private readonly text: HTMLElement;
  private readonly restFade: HTMLElement;
  private flashTimer: number | undefined;
  private fadeTimer: number | undefined;
  private shownText: Shown | null = null;

  /** Both lie over the game and the HUD; the menus that come later in the document lie above. */
  constructor(parent: HTMLElement) {
    this.flashElement = document.createElement('div');
    this.flashElement.className = 'hurt-flash';
    this.flashElement.setAttribute('aria-hidden', 'true');
    this.overlay = document.createElement('div');
    this.overlay.className = 'death-overlay';
    this.overlay.setAttribute('role', 'status');
    this.text = document.createElement('div');
    this.text.className = 'death-text';
    this.overlay.appendChild(this.text);
    this.restFade = document.createElement('div');
    this.restFade.className = 'rest-fade';
    this.restFade.setAttribute('aria-hidden', 'true');
    parent.append(this.flashElement, this.overlay, this.restFade);
  }

  /**
   * The red edge flash for `ms`. Wall-clock time: the flash is decoration, and a test that
   * holds the simulation still sees it with the class `visible` until it ends.
   */
  flash(ms: number): void {
    this.flashElement.classList.add('visible');
    window.clearTimeout(this.flashTimer);
    this.flashTimer = window.setTimeout(() => this.flashElement.classList.remove('visible'), ms);
  }

  /**
   * Camp 1b: the screen fades to dark and back over `ms` (a third each way and a third dark).
   * Wall-clock time, like the flash; it takes no input.
   */
  fade(ms: number): void {
    this.restFade.style.setProperty('--rest-fade-ms', `${Math.round(ms / 3)}ms`);
    this.restFade.classList.add('dark');
    window.clearTimeout(this.fadeTimer);
    this.fadeTimer = window.setTimeout(() => this.restFade.classList.remove('dark'), (ms * 2) / 3);
  }

  /** Story 3 A4: the screen darkens over `ms` and stays dark until `brighten`. */
  darken(ms: number): void {
    window.clearTimeout(this.fadeTimer);
    this.restFade.style.setProperty('--rest-fade-ms', `${ms}ms`);
    this.restFade.classList.add('dark');
  }

  brighten(): void {
    window.clearTimeout(this.fadeTimer);
    this.restFade.classList.remove('dark');
  }

  /** Test tool: holds the fade at a fixed, half-dark level (a steady picture); `false` lets go. */
  hold(on: boolean): void {
    this.restFade.classList.toggle('held', on);
  }

  get fading(): boolean {
    return this.restFade.classList.contains('dark');
  }

  get flashing(): boolean {
    return this.flashElement.classList.contains('visible');
  }

  /** The death overlay with its cause, or null to hide it. */
  setDeath(text: Shown | null): void {
    if (text === this.shownText) return;
    this.shownText = text;
    this.overlay.classList.toggle('visible', text !== null);
    setText(this.text, text ?? '');
  }

  get deathText(): string | null {
    return this.shownText;
  }
}
