// The dev tools panel of lab worlds (Lab 1b): give, heal, invulnerable, camps, time, jumps.
import { ITEMS, itemLabel } from '../items/items';
import { DEV_CAMPS, DEV_JUMPS, DEV_TIMES, NONE_NEARBY } from '../scenarios/devTools';
import { button, element } from './activate';
import { createItemIcon } from './itemIcon';

export interface DevPanelOptions {
  onGive: (item: number) => void;
  onHeal: () => void;
  onInvulnerable: (on: boolean) => void;
  /** A camp button by its index in `DEV_CAMPS`. */
  onCamp: (index: number) => void;
  onTime: (time: number) => void;
  /** A jump button: its index in `DEV_JUMPS`. */
  onJump: (index: number) => void;
  onClose: () => void;
}

export class DevPanel {
  readonly element: HTMLElement;
  private readonly message: HTMLElement;
  private readonly invulnerable: HTMLButtonElement;
  private readonly jumps: { button: HTMLButtonElement; line: HTMLElement }[] = [];
  private invulnerableOn = false;

  constructor(
    parent: HTMLElement,
    before: Node | null,
    tiles: Uint8ClampedArray[],
    options: DevPanelOptions,
  ) {
    // Lies over the running game like the inventory: lighter than the menus.
    this.element = element('div', 'dev-panel hidden');
    const panel = element('div', 'dev-panel-body');
    this.element.appendChild(panel);

    const header = element('div', 'dev-header');
    header.appendChild(element('h1', 'dev-title', 'Dev tools'));
    const close = button('menu-button dev-close', 'Close');
    close.dataset.padBack = '';
    close.addEventListener('click', () => options.onClose());
    header.appendChild(close);
    panel.appendChild(header);
    this.message = element('div', 'dev-message');
    this.message.setAttribute('role', 'status');
    panel.appendChild(this.message);

    const give = this.section(panel, 'Give', 'dev-give');
    ITEMS.forEach((item, i) => {
      const b = button('dev-button dev-item', '');
      b.dataset.item = String(item.id);
      b.setAttribute('aria-label', `Give ${item.label}`);
      // A long name may be cut in its grid cell: the full one shows on hover.
      b.title = item.label;
      const icon = createItemIcon(item.id, tiles);
      icon.className = 'dev-item-icon';
      b.append(icon, element('span', 'dev-item-name', itemLabel(item.id)));
      // The controller's focus starts on the first "Give" button.
      if (i === 0) b.dataset.padDefault = '';
      b.addEventListener('click', () => options.onGive(item.id));
      give.appendChild(b);
    });

    const health = this.section(panel, 'Health', 'dev-health');
    const heal = button('dev-button dev-heal', 'Heal');
    heal.addEventListener('click', () => options.onHeal());
    this.invulnerable = button('dev-button dev-invulnerable', 'Invulnerable');
    this.invulnerable.setAttribute('role', 'switch');
    this.invulnerable.addEventListener('click', () => options.onInvulnerable(!this.invulnerableOn));
    this.setInvulnerable(false);
    health.append(heal, this.invulnerable);

    const camps = this.section(panel, 'Camp', 'dev-camps');
    DEV_CAMPS.forEach((camp, i) => {
      const b = button('dev-button dev-camp', camp.label);
      b.dataset.species = String(camp.species);
      b.dataset.tier = String(camp.tier);
      b.addEventListener('click', () => options.onCamp(i));
      camps.appendChild(b);
    });

    const times = this.section(panel, 'Time', 'dev-times');
    for (const t of DEV_TIMES) {
      const b = button('dev-button dev-time', t.label);
      b.addEventListener('click', () => options.onTime(t.time));
      times.appendChild(b);
    }

    const jumps = this.section(panel, 'Jump', 'dev-jumps');
    DEV_JUMPS.forEach((jump, i) => {
      const b = button('dev-button dev-jump', '');
      b.setAttribute('aria-label', `Jump: ${jump.label}`);
      const line = element('span', 'dev-jump-line');
      b.append(element('span', 'dev-jump-name', jump.label), line);
      b.addEventListener('click', () => options.onJump(i));
      jumps.appendChild(b);
      this.jumps.push({ button: b, line });
    });

    // Under the progress notice, which lies above the screens over the game.
    parent.insertBefore(this.element, before);
  }

  private section(panel: HTMLElement, title: string, className: string): HTMLElement {
    const section = element('section', `dev-section ${className}`);
    section.appendChild(element('h2', 'dev-heading', title));
    const row = element('div', 'dev-row');
    section.appendChild(row);
    panel.appendChild(section);
    return row;
  }

  get visible(): boolean {
    return !this.element.classList.contains('hidden');
  }

  setVisible(visible: boolean): void {
    const shown = visible && !this.visible;
    this.element.classList.toggle('hidden', !visible);
    if (shown) {
      this.element.scrollTop = 0;
      this.setMessage('');
    }
  }

  setInvulnerable(on: boolean): void {
    this.invulnerableOn = on;
    this.invulnerable.setAttribute('aria-checked', String(on));
    this.invulnerable.classList.toggle('on', on);
    this.invulnerable.textContent = on ? 'Invulnerable: on' : 'Invulnerable: off';
  }

  /** Which jumps this world has now; one entry per `DEV_JUMPS` button. */
  setJumps(available: readonly boolean[]): void {
    this.jumps.forEach(({ button: b, line }, i) => {
      const on = available[i] ?? false;
      b.disabled = !on;
      line.textContent = on ? '' : NONE_NEARBY;
    });
  }

  /** The panel's line ("Inventory full", "No land ahead"); empty hides it. */
  setMessage(text: string): void {
    this.message.textContent = text;
    this.message.hidden = text === '';
  }

  get messageText(): string {
    return this.message.textContent ?? '';
  }
}
