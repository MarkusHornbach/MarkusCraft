// Sign panel (Kit 1c): a sign's title and lines over the running game, with "Close"; a slate's two pages (Trial 1f).
import { button, element, onActivate, setText, type InputMode } from './activate';
import { CLOSE } from '../text/common';
import { type HelpText, type Shown, type UiText, t, tHelp } from '../text/text';

/** Trial 1f: the title of a slate's second page. */
export const NEWEST_TITLE: HelpText = { en: 'The newest word', de: 'Das neueste Wort' };
/** Trial 1f: the button between a slate's two pages. */
const TURN_LABEL: UiText = { en: 'Turn the page', de: 'Umblättern' };

/** What the panel shows; `page` only for a slate (Trial 1f). */
export interface SignPanelText {
  title: string;
  lines: string[];
  page?: 1 | 2;
}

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
  private shownTitle: Shown = '';
  private shownLines: readonly Shown[] = [];
  private readonly turn: HTMLButtonElement;
  /** Trial 1f: the text of the sign's place and a slate's second page (null: one page). */
  private place: { title: Shown; lines: readonly Shown[] } = { title: '', lines: [] };
  private newest: readonly Shown[] | null = null;
  private page: 1 | 2 = 1;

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
    const close = button('menu-button sign-close', t(CLOSE));
    // The controller's focus starts on it, and B clicks it.
    close.dataset.padDefault = '';
    close.dataset.padBack = '';
    onActivate(close, (via) => options.onClose(via));
    this.turn = button('menu-button sign-turn', t(TURN_LABEL));
    onActivate(this.turn, () => this.turnPage());
    const buttons = element('div', 'sign-buttons');
    buttons.append(this.turn, close);
    panel.append(this.title, this.lines, buttons);
    this.element.appendChild(panel);
    parent.appendChild(this.element);
  }

  /**
   * The sign's text: its title (or the block's name) and lines. Trial 1f: a slate also has
   * `newest`, its second page, on which it opens with `page` 2.
   */
  show(
    title: Shown,
    lines: readonly Shown[],
    newest: readonly Shown[] | null = null,
    page: 1 | 2 = 1,
  ): void {
    this.place = { title, lines };
    this.newest = newest;
    this.element.classList.toggle('slate', newest !== null);
    this.turn.classList.toggle('hidden', newest === null);
    this.showPage(newest === null ? 1 : page);
  }

  private turnPage(): void {
    if (this.newest) this.showPage(this.page === 1 ? 2 : 1);
  }

  private showPage(page: 1 | 2): void {
    this.page = page;
    const second = page === 2 && this.newest !== null;
    this.shownTitle = second ? tHelp(NEWEST_TITLE) : this.place.title;
    this.shownLines = [...(second && this.newest ? this.newest : this.place.lines)];
    setText(this.title, this.shownTitle);
    this.lines.replaceChildren(...this.shownLines.map((line) => element('p', 'sign-line', line)));
  }

  /** What the panel shows (test API). */
  get text(): SignPanelText {
    const page = this.newest === null ? {} : { page: this.page };
    return { title: this.shownTitle, lines: [...this.shownLines], ...page };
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
