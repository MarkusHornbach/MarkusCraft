// The amount picker (Language 1a): how many items of the picked stack move. A small dialog
// over the inventory or the chest screen: −, +, "1", "Half", "All", then "Choose slot".
import { CRAFT_HOLD_DELAY_MS, CRAFT_REPEAT_MS } from '../game/config';
import { button, element, onActivate, setLabel, setText, type InputMode } from './activate';
import { BACK } from '../text/common';
import { type Shown, type TextFn, raw, t } from '../text/text';

export interface SplitPickerOptions {
  /** "Choose slot", with the amount shown. */
  onChoose: (amount: number) => void;
  /** "Back", a click outside the dialog (Esc and the pad's B do the same). */
  onBack: (via: InputMode | null) => void;
}

type Sign = 1 | -1;

const AMOUNT: TextFn<[chosen: number, all: number]> = {
  en: (chosen, all) => `${chosen} of ${all}`,
  de: (chosen, all) => `${chosen} von ${all}`,
};

export class SplitPicker {
  readonly element: HTMLElement;
  private readonly title: HTMLElement;
  private readonly count: HTMLElement;
  private readonly choose: HTMLButtonElement;
  private total = 2;
  private value = 1;
  /** − or + held down: like a held "Craft" button, measured in simulation time. */
  private hold: { sign: Sign; seconds: number; repeats: number } | null = null;
  /** The click that ends a hold changes nothing more. */
  private suppressClick = false;
  private visible = false;
  /** Whether a click may act: false from opening until the next press on the dialog. */
  private armed = true;

  constructor(parent: HTMLElement, options: SplitPickerOptions) {
    this.element = element('div', 'split-screen hidden');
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
        if (e.target === this.element) options.onBack(null);
      },
      true,
    );
    const panel = element('div', 'split-panel');
    panel.setAttribute('role', 'dialog');
    this.title = element('h2', 'split-title', '');

    const row = element('div', 'split-row');
    this.count = element('span', 'split-count', '');
    this.count.setAttribute('aria-live', 'polite');
    row.append(this.stepButton(-1), this.count, this.stepButton(1));

    const presets = element('div', 'split-row');
    const preset = (name: string, text: Shown, amount: () => number): HTMLButtonElement => {
      const node = button(`menu-button split-${name}`, text);
      onActivate(node, () => this.set(amount()));
      return node;
    };
    presets.append(
      preset('one', raw('1'), () => 1),
      preset('half', t({ en: 'Half', de: 'Hälfte' }), () => Math.ceil(this.total / 2)),
      preset('all', t({ en: 'All', de: 'Alle' }), () => this.total),
    );

    const actions = element('div', 'split-actions');
    const back = button('menu-button split-back', t(BACK));
    back.dataset.padBack = '';
    onActivate(back, (via) => options.onBack(via));
    this.choose = button('menu-button split-choose', t({ en: 'Choose slot', de: 'Platz wählen' }));
    this.choose.dataset.padDefault = '';
    onActivate(this.choose, () => options.onChoose(this.value));
    actions.append(back, this.choose);

    panel.append(this.title, row, presets, actions);
    this.element.appendChild(panel);
    // The press may end anywhere.
    const release = (): void => this.release();
    window.addEventListener('pointerup', release);
    window.addEventListener('pointercancel', release);
    window.addEventListener('blur', release);
    parent.appendChild(this.element);
  }

  /** − or +: a press changes the amount by one when it ends, a hold goes on by itself. */
  private stepButton(sign: Sign): HTMLButtonElement {
    const node = button(
      `menu-button split-step split-${sign < 0 ? 'less' : 'more'}`,
      raw(sign < 0 ? '−' : '+'),
    );
    setLabel(node, sign < 0 ? t({ en: 'Less', de: 'Weniger' }) : t({ en: 'More', de: 'Mehr' }));
    const press = (): void => {
      this.suppressClick = false;
      this.hold = { sign, seconds: 0, repeats: 0 };
    };
    node.addEventListener('pointerdown', (e) => {
      if (e.button === 0) press();
    });
    node.addEventListener('padpress', press);
    node.addEventListener('padrelease', () => this.release());
    node.addEventListener('click', () => {
      const suppressed = this.suppressClick;
      this.suppressClick = false;
      if (!suppressed) this.set(this.value + sign);
    });
    // A long press on a button must not open the browser's menu.
    node.addEventListener('contextmenu', (e) => e.preventDefault());
    return node;
  }

  private release(): void {
    if (this.hold) this.suppressClick = this.hold.repeats > 0;
    this.hold = null;
  }

  /** One step of simulation time: a held − or + repeats. */
  step(seconds: number): void {
    const hold = this.hold;
    if (!this.visible || !hold) return;
    hold.seconds += seconds;
    const wait = hold.repeats === 0 ? CRAFT_HOLD_DELAY_MS : CRAFT_REPEAT_MS;
    // The small tolerance keeps 15 steps of 1/60 s from falling just short of 250 ms.
    if (hold.seconds < wait / 1000 - 1e-9) return;
    hold.seconds = 0;
    hold.repeats++;
    this.set(this.value + hold.sign);
  }

  private set(amount: number): void {
    this.value = Math.max(1, Math.min(this.total, amount));
    setText(this.count, t(AMOUNT, this.value, this.total));
  }

  /** Asks about a stack; the amount starts at half of it, rounded up. */
  show(label: Shown, total: number): void {
    setText(this.title, label);
    this.total = total;
    this.set(Math.ceil(total / 2));
  }

  get amount(): number {
    return this.value;
  }

  get isVisible(): boolean {
    return this.visible;
  }

  setVisible(visible: boolean): void {
    if (visible && !this.visible) this.armed = false;
    this.visible = visible;
    this.hold = null;
    this.suppressClick = false;
    this.element.classList.toggle('hidden', !visible);
    if (visible) this.choose.focus();
  }
}
