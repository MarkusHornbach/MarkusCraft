// The dev tools panel of lab worlds (Lab 1b): give, heal, invulnerable, camps, time, jumps,
// the map's overrides (Map 1a) and a story's flags and triggers (Kit 1a).
import { ITEMS, itemLabel } from '../items/items';
import { MAP_LAYERS } from '../radar/layers/catalogue';
import type { MapDev } from '../radar/layers/states';
import {
  DEV_CAMPS,
  DEV_CLEAR_CREATURES,
  DEV_JUMPS,
  DEV_MAP_FOCUS,
  DEV_MAP_RINGS,
  DEV_TIMES,
  NONE_NEARBY,
  devLayerMode,
  devLayerModeLabel,
} from '../scenarios/devTools';
import type { StoryDevView } from '../story/devView';
import { formatFight, type FightSummary } from '../combat/readout';
import { button, element } from './activate';
import { createItemIcon } from './itemIcon';

export interface DevPanelOptions {
  onGive: (item: number) => void;
  onHeal: () => void;
  onInvulnerable: (on: boolean) => void;
  /** A camp button by its index in `DEV_CAMPS`. */
  onCamp: (index: number) => void;
  /** "Clear creatures" (Balance 1a): every test camp goes. */
  onClearCreatures: () => void;
  onTime: (time: number) => void;
  /** A jump button: its index in `DEV_JUMPS`. */
  onJump: (index: number) => void;
  /** "Map": reveal all switched. */
  onRevealAll: (on: boolean) => void;
  /** "Map": a layer's button (cycles Auto, Force, Hide). */
  onLayer: (key: string) => void;
  /** "Map": a ring button by its index in `DEV_MAP_RINGS`. */
  onRing: (index: number) => void;
  /** "Map": a focus button by its index in `DEV_MAP_FOCUS`. */
  onFocus: (index: number) => void;
  /** "Story" (Kit 1a): a flag row's button sets or clears the flag. */
  onFlag: (flag: string, on: boolean) => void;
  /** "Story" (Kit 1b): the "Zone outlines" switch. */
  onZoneOutlines: (on: boolean) => void;
  onClose: () => void;
}

export class DevPanel {
  readonly element: HTMLElement;
  private readonly message: HTMLElement;
  private readonly fightLine: HTMLElement;
  private fightText = '';
  private readonly invulnerable: HTMLButtonElement;
  private readonly jumps: { button: HTMLButtonElement; line: HTMLElement }[] = [];
  private invulnerableOn = false;
  private readonly revealAll: HTMLButtonElement;
  private readonly layerButtons: HTMLButtonElement[] = [];
  private readonly ringButtons: HTMLButtonElement[] = [];
  private readonly focusButtons: HTMLButtonElement[] = [];
  private mapDev: MapDev | null = null;
  /** "Story" (Kit 1a): shown only in lab worlds of a story. */
  private readonly storySection: HTMLElement;
  private readonly flagRow: HTMLElement;
  private readonly triggerList: HTMLElement;
  private readonly zoneOutlines: HTMLButtonElement;
  private zoneOutlinesOn = false;
  private flagNames = '';
  private readonly onFlag: (flag: string, on: boolean) => void;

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
      if (camp.count !== undefined) b.dataset.count = String(camp.count);
      b.addEventListener('click', () => options.onCamp(i));
      camps.appendChild(b);
    });
    const clear = button('dev-button dev-clear-creatures', DEV_CLEAR_CREATURES);
    clear.addEventListener('click', () => options.onClearCreatures());
    camps.appendChild(clear);
    // Balance 1a: the last fight against the creatures (the arena's readout).
    this.fightLine = element('div', 'dev-fight', formatFight(null));
    this.fightLine.setAttribute('role', 'status');
    camps.appendChild(this.fightLine);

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

    const map = this.section(panel, 'Map', 'dev-map');
    this.revealAll = button('dev-button dev-map-reveal', 'Reveal all: off');
    this.revealAll.setAttribute('role', 'switch');
    this.revealAll.addEventListener('click', () => options.onRevealAll(!this.mapDev?.revealAll));
    map.appendChild(this.revealAll);
    for (const layer of MAP_LAYERS) {
      const b = button('dev-button dev-map-layer', '');
      b.dataset.layer = layer.key;
      b.addEventListener('click', () => options.onLayer(layer.key));
      map.appendChild(b);
      this.layerButtons.push(b);
    }
    const rings = this.section(panel, 'Ring', 'dev-map-rings');
    DEV_MAP_RINGS.forEach((r, i) => {
      const b = button('dev-button dev-map-ring', r.label);
      b.setAttribute('aria-label', `Ring: ${r.label}`);
      b.addEventListener('click', () => options.onRing(i));
      rings.appendChild(b);
      this.ringButtons.push(b);
    });
    const focus = this.section(panel, 'Focus', 'dev-map-focus');
    DEV_MAP_FOCUS.forEach((f, i) => {
      const b = button('dev-button dev-map-focus-button', f.label);
      b.setAttribute('aria-label', `Focus: ${f.label}`);
      b.addEventListener('click', () => options.onFocus(i));
      focus.appendChild(b);
      this.focusButtons.push(b);
    });

    this.onFlag = options.onFlag;
    this.flagRow = this.section(panel, 'Story', 'dev-story');
    this.storySection = this.flagRow.parentElement ?? this.flagRow;
    this.triggerList = element('div', 'dev-story-triggers');
    this.zoneOutlines = button('dev-button dev-zone-outlines', '');
    this.zoneOutlines.setAttribute('role', 'switch');
    this.zoneOutlines.addEventListener('click', () => options.onZoneOutlines(!this.zoneOutlinesOn));
    this.setZoneOutlines(false);
    const outlines = element('div', 'dev-story-outlines');
    outlines.appendChild(this.zoneOutlines);
    this.storySection.append(outlines, this.triggerList);
    this.storySection.hidden = true;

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

  /** The fight readout's line (Balance 1a); written only when it changes. */
  setFight(fight: FightSummary | null): void {
    const text = formatFight(fight);
    if (text === this.fightText) return;
    this.fightText = text;
    this.fightLine.textContent = text;
  }

  setInvulnerable(on: boolean): void {
    this.invulnerableOn = on;
    this.invulnerable.setAttribute('aria-checked', String(on));
    this.invulnerable.classList.toggle('on', on);
    this.invulnerable.textContent = on ? 'Invulnerable: on' : 'Invulnerable: off';
  }

  /** The "Zone outlines" switch (Kit 1b). */
  setZoneOutlines(on: boolean): void {
    this.zoneOutlinesOn = on;
    this.zoneOutlines.setAttribute('aria-checked', String(on));
    this.zoneOutlines.classList.toggle('on', on);
    this.zoneOutlines.textContent = on ? 'Zone outlines: on' : 'Zone outlines: off';
  }

  /** Shows the map overrides (the buttons' texts and which one is chosen). */
  setMapDev(dev: MapDev): void {
    this.mapDev = dev;
    this.revealAll.setAttribute('aria-checked', String(dev.revealAll));
    this.revealAll.classList.toggle('on', dev.revealAll);
    this.revealAll.textContent = dev.revealAll ? 'Reveal all: on' : 'Reveal all: off';
    MAP_LAYERS.forEach((layer, i) => {
      const mode = devLayerMode(dev, layer.key);
      const b = this.layerButtons[i];
      b.textContent = `${layer.label}: ${devLayerModeLabel(mode)}`;
      b.classList.toggle('on', mode !== 'auto');
    });
    DEV_MAP_RINGS.forEach((r, i) => {
      const chosen = r.ring === dev.ring;
      this.ringButtons[i].setAttribute('aria-pressed', String(chosen));
      this.ringButtons[i].classList.toggle('on', chosen);
    });
    DEV_MAP_FOCUS.forEach((f, i) => {
      const chosen = f.focus === dev.focus;
      this.focusButtons[i].setAttribute('aria-pressed', String(chosen));
      this.focusButtons[i].classList.toggle('on', chosen);
    });
  }

  /**
   * The "Story" section (Kit 1a): one button per flag ("a.entered: set"), one line per
   * trigger; null hides it. Rows are rebuilt only when the story's flags change names.
   */
  setStory(view: StoryDevView | null): void {
    this.storySection.hidden = view === null;
    if (!view) return;
    const names = view.flags.map((f) => f.name).join(' ');
    if (names !== this.flagNames) {
      this.flagNames = names;
      this.flagRow.replaceChildren(
        ...view.flags.map((f) => {
          const b = button('dev-button dev-flag', '');
          b.dataset.flag = f.name;
          b.setAttribute('role', 'switch');
          b.addEventListener('click', () =>
            this.onFlag(f.name, b.getAttribute('aria-checked') !== 'true'),
          );
          return b;
        }),
      );
      this.triggerList.replaceChildren(
        ...view.triggers.map((t) => {
          const line = element('div', 'dev-story-trigger');
          line.dataset.trigger = t.id;
          return line;
        }),
      );
    }
    view.flags.forEach((f, i) => {
      const b = this.flagRow.children[i] as HTMLButtonElement;
      const text = `${f.name}: ${f.set ? 'set' : 'clear'}`;
      if (b.textContent !== text) b.textContent = text;
      b.setAttribute('aria-checked', String(f.set));
      b.classList.toggle('on', f.set);
    });
    view.triggers.forEach((t, i) => {
      const line = this.triggerList.children[i] as HTMLElement;
      if (line.textContent !== t.text) line.textContent = t.text;
      line.classList.toggle('on', t.now);
    });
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
