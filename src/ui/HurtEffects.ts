// The hurt flash at the screen's edges and the death overlay (Phase 9 part B1).

export class HurtEffects {
  private readonly flashElement: HTMLElement;
  private readonly overlay: HTMLElement;
  private readonly text: HTMLElement;
  private flashTimer: number | undefined;
  private shownText: string | null = null;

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
    parent.append(this.flashElement, this.overlay);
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

  get flashing(): boolean {
    return this.flashElement.classList.contains('visible');
  }

  /** The death overlay with its cause, or null to hide it. */
  setDeath(text: string | null): void {
    if (text === this.shownText) return;
    this.shownText = text;
    this.overlay.classList.toggle('visible', text !== null);
    this.text.textContent = text ?? '';
  }

  get deathText(): string | null {
    return this.shownText;
  }
}
