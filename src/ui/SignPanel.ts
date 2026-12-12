// Sign panel (Kit 1c): a sign's title and lines over the running game, with "Close".
import { type InputMode, button, element, onActivate } from './activate';

export interface SignPanelOptions {
  /** "Close", or a tap or click outside the panel. */
  onClose: (via: InputMode | null) => void;
}

export class SignPanel {
  readonly element: HTMLElement;
  private readonly title: HTMLElement;
  private readonly lines: HTMLElement;
  private visible = false;
  /** Whether a click may act: false from opening until the next press on the screen. */
  private armed = true;
  private shownTitle = '';
  private shownLines: readonly string[] = [];

  constructor(parent: HTMLElement, options: SignPanelOptions) {
    this.element = element('div', 'sign-screen hidden');
    // As on the chest screen: the press that opened the panel must not click what lies
    // under the finger now (or close it at once by "tapping outside").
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
        if (!this.armed) {
          e.stopPropagation();
          e.preventDefault();
          return;
        }
        // A click on the backdrop, outside the panel, closes it.
        if (e.target === this.element) options.onClose(null);
      },
      true,
    );
    const panel = element('div', 'sign-panel');
    panel.setAttribute('role', 'dialog');
    this.title = element('h2', 'sign-title', '');
    this.lines = element('div', 'sign-lines');
    const close = button('menu-button sign-close', 'Close');
    // The controller's focus starts on it, and B clicks it.
    close.dataset.padDefault = '';
    close.dataset.padBack = '';
    onActivate(close, (via) => options.onClose(via));
    panel.append(this.title, this.lines, close);
    this.element.appendChild(panel);
    parent.appendChild(this.element);
  }

  /** The sign's text: its title (or the block's name) and lines. */
  show(title: string, lines: readonly string[]): void {
    this.shownTitle = title;
    this.shownLines = [...lines];
    this.title.textContent = title;
    this.lines.replaceChildren(...lines.map((line) => element('p', 'sign-line', line)));
  }

  /** What the panel shows (test API). */
  get text(): { title: string; lines: string[] } {
    return { title: this.shownTitle, lines: [...this.shownLines] };
  }

  get isVisible(): boolean {
    return this.visible;
  }

  setVisible(visible: boolean): void {
    if (visible && !this.visible) this.armed = false;
    this.visible = visible;
    this.element.classList.toggle('hidden', !visible);
  }
}
