// The bin's question (Guide 1a): "Throw away 12 Stone?" with "Throw away" and "Keep".
import { button, element, onActivate, setText, type InputMode } from './activate';
import { KEEP } from '../text/common';
import { type Shown, type TextFn, t } from '../text/text';

export interface TrashConfirmOptions {
  /** "Throw away". */
  onConfirm: () => void;
  /** "Keep", a click outside the dialog (Esc and the pad's B click "Keep"). */
  onKeep: (via: InputMode | null) => void;
}

const QUESTION: TextFn<[what: string]> = {
  en: (what) => `Throw away ${what}?`,
  de: (what) => `${what} wegwerfen?`,
};

export class TrashConfirm {
  readonly element: HTMLElement;
  private readonly question: HTMLElement;
  private readonly keep: HTMLButtonElement;
  private visible = false;
  /** Whether a click may act: false from opening until the next press on the screen. */
  private armed = true;

  constructor(parent: HTMLElement, options: TrashConfirmOptions) {
    this.element = element('div', 'trash-screen hidden');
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
        if (e.target === this.element) options.onKeep(null);
      },
      true,
    );
    const panel = element('div', 'trash-panel');
    panel.setAttribute('role', 'alertdialog');
    this.question = element('h2', 'trash-question', '');
    const row = element('div', 'trash-buttons');
    const confirm = button('menu-button trash-confirm', t({ en: 'Throw away', de: 'Wegwerfen' }));
    this.keep = button('menu-button trash-keep', t(KEEP));
    // "Keep" has the focus; the controller's B clicks it too.
    this.keep.dataset.padDefault = '';
    this.keep.dataset.padBack = '';
    onActivate(confirm, () => options.onConfirm());
    onActivate(this.keep, (via) => options.onKeep(via));
    row.append(this.keep, confirm);
    panel.append(this.question, row);
    this.element.appendChild(panel);
    parent.appendChild(this.element);
  }

  /**
   * "Throw away 12 Stone?" (the count only above one, or when it was chosen: a part of a
   * stack, Language 1a).
   */
  show(label: Shown, count: number, chosen = false): void {
    const number = count > 1 || chosen ? `${count} ` : '';
    setText(this.question, t(QUESTION, `${number}${label}`));
  }

  get text(): string {
    return this.question.textContent ?? '';
  }

  get isVisible(): boolean {
    return this.visible;
  }

  setVisible(visible: boolean): void {
    if (visible && !this.visible) this.armed = false;
    this.visible = visible;
    this.element.classList.toggle('hidden', !visible);
    if (visible) this.keep.focus();
  }
}
