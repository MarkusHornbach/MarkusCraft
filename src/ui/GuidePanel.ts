// Guide panel (Guide 1a): a chapter's introduction or a book's ending over the running game.
import type { GuideContent } from '../progress/guide';
import { button, element, onActivate, setText, type InputMode } from './activate';
import { CLOSE } from '../text/common';
import { t } from '../text/text';

export interface GuidePanelOptions {
  /** "Close", or a tap or click outside the panel. */
  onClose: (via: InputMode | null) => void;
}

export class GuidePanel {
  readonly element: HTMLElement;
  private readonly title: HTMLElement;
  private readonly text: HTMLElement;
  private readonly list: HTMLElement;
  private visible = false;
  /** Whether a click may act: false from opening until the next press on the screen. */
  private armed = true;
  private shown: GuideContent = { title: '', text: '', tasks: [] };

  constructor(parent: HTMLElement, options: GuidePanelOptions) {
    this.element = element('div', 'guide-screen hidden');
    // As on the sign panel: the press that opened it must not close it at once.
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
        if (e.target === this.element) options.onClose(null);
      },
      true,
    );
    const panel = element('div', 'guide-panel');
    panel.setAttribute('role', 'dialog');
    this.title = element('h2', 'guide-title', '');
    this.text = element('p', 'guide-text', '');
    this.list = element('ul', 'guide-tasks');
    const close = button('menu-button guide-close', t(CLOSE));
    close.dataset.padDefault = '';
    close.dataset.padBack = '';
    onActivate(close, (via) => options.onClose(via));
    panel.append(this.title, this.text, this.list, close);
    this.element.appendChild(panel);
    parent.appendChild(this.element);
  }

  show(content: GuideContent): void {
    this.shown = content;
    setText(this.title, content.title);
    setText(this.text, content.text);
    this.list.replaceChildren(
      ...content.tasks.map((task) => {
        const item = element('li', 'guide-task');
        item.append(element('span', 'guide-task-label', task.label));
        if (task.about !== undefined) item.append(element('span', 'guide-task-about', task.about));
        return item;
      }),
    );
    this.list.hidden = content.tasks.length === 0;
  }

  /** What the panel shows (test API). */
  get content(): { title: string; text: string; tasks: { label: string; about?: string }[] } {
    return { ...this.shown, tasks: this.shown.tasks.map((task) => ({ ...task })) };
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
