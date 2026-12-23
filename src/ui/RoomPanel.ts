// The pause menu's part about playing together (Phase 6): "Open to others" in a world of
// one's own; while hosting the room code, "Copy join link", the players and "Close to
// others"; as a guest the room code and the players.
import { PLAYER_COLORS } from '../render/figureModel';
import { button, element, setLabel } from './activate';
import { headIconCanvas } from './figureIcons';
import { type Shown, type UiText, raw, t } from '../text/text';

export const TEXT_PHONE_HOST: UiText = {
  en: 'The world closes for everyone if this screen locks or you switch apps. A computer is the more reliable host.',
  de: 'Die Welt schließt sich für alle, wenn dieser Bildschirm sperrt oder du die App wechselst. Ein Computer ist der bessere Gastgeber.',
};

export interface RoomPanelPlayer {
  id: number;
  name: string;
  slot: number;
  /** The figure's look (1–8): its head icon is shown next to the swatch. */
  look: number;
  host: boolean;
  self: boolean;
  /** Camp 1b: the player rests at a campfire (waiting for the others). */
  resting: boolean;
}

export interface RoomPanelView {
  role: 'off' | 'host' | 'guest';
  code: string | null;
  players: RoomPanelPlayer[];
  /** Why "Open to others" is disabled, or null if it can be pressed. */
  disabledReason: Shown | null;
  /** Touch mode: the host sees the hint about locking the screen. */
  touch: boolean;
  /** A line under the buttons: "Opening…", an error, "Link copied". */
  message: Shown;
}

export interface RoomPanelOptions {
  onOpen: () => void;
  onClose: () => void;
  onCopyLink: () => void;
}

export class RoomPanel {
  readonly element: HTMLElement;
  private readonly options: RoomPanelOptions;
  private shown = '';

  constructor(options: RoomPanelOptions) {
    this.options = options;
    this.element = element('section', 'pause-section room-panel');
  }

  /** Shows the view; nothing is rebuilt while it stays the same (the focus stays put). */
  set(view: RoomPanelView): void {
    const key = JSON.stringify(view);
    if (key === this.shown) return;
    this.shown = key;
    const parts: HTMLElement[] = [
      element('h2', 'pause-heading', t({ en: 'Playing together', de: 'Zusammen spielen' })),
    ];
    if (view.role === 'off') {
      const open = button(
        'menu-button room-open-button',
        t({ en: 'Open to others', de: 'Für andere öffnen' }),
      );
      open.disabled = view.disabledReason !== null;
      open.addEventListener('click', () => this.options.onOpen());
      parts.push(open);
      if (view.disabledReason) parts.push(element('div', 'room-note', view.disabledReason));
    } else {
      const code = element('div', 'room-code-line');
      code.appendChild(element('span', 'room-code-label', t({ en: 'Room code', de: 'Raumcode' })));
      code.appendChild(element('span', 'room-code', raw(view.code ?? '')));
      parts.push(code);
      const list = element('ul', 'room-players');
      setLabel(list, t({ en: 'Players', de: 'Spieler' }));
      for (const p of view.players) {
        const item = element('li', 'room-player');
        item.dataset.id = String(p.id);
        const swatch = element('span', 'room-swatch');
        swatch.style.background = `#${PLAYER_COLORS[p.slot % PLAYER_COLORS.length].toString(16).padStart(6, '0')}`;
        item.appendChild(swatch);
        item.appendChild(headIconCanvas(p.look, 3));
        const marks = [
          p.host ? t({ en: '(host)', de: '(Gastgeber)' }) : '',
          p.self ? t({ en: '(you)', de: '(du)' }) : '',
          p.resting ? t({ en: '(resting)', de: '(ruht)' }) : '',
        ].filter((m) => m !== '');
        item.appendChild(element('span', 'room-player-name', raw([p.name, ...marks].join(' '))));
        list.appendChild(item);
      }
      parts.push(list);
      if (view.role === 'host') {
        const row = element('div', 'room-buttons');
        const copy = button(
          'menu-button room-copy-button',
          t({ en: 'Copy join link', de: 'Link zum Mitspielen kopieren' }),
        );
        copy.addEventListener('click', () => this.options.onCopyLink());
        const close = button(
          'menu-button room-close-button',
          t({ en: 'Close to others', de: 'Für andere schließen' }),
        );
        close.addEventListener('click', () => this.options.onClose());
        row.append(copy, close);
        parts.push(row);
        if (view.touch) parts.push(element('div', 'room-note room-touch-hint', t(TEXT_PHONE_HOST)));
      }
    }
    if (view.message) parts.push(element('div', 'room-message', view.message));
    this.element.replaceChildren(...parts);
  }
}
