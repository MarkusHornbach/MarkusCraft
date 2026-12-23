// "Join a world" on the world menu (Phase 6): the player's name, the open worlds at home
// from the room list, a room code field and the line that tells how joining goes.
import type { GameMode } from '../actions/playerRecord';
import { NET_MAX_PLAYERS } from '../game/config';
import {
  button,
  element,
  onActivate,
  setLabel,
  setPlaceholder,
  setText,
  type InputMode,
} from './activate';
import { NAME, YOUR_NAME, NO_MULTIPLAYER, MODE_LABELS } from '../text/common';
import { type Shown, type UiFn, type UiText, raw, t } from '../text/text';

/** One open world as the room list shows it. */
export interface RoomRowView {
  code: string;
  hostName: string;
  worldName: string;
  mode: GameMode;
  players: number;
  max: number;
}

/** What the list shows: rooms, or why there are none. */
export type RoomListView =
  | { kind: 'rooms'; rooms: RoomRowView[] }
  | { kind: 'loading' }
  | { kind: 'off' }
  | { kind: 'unreachable' }
  | { kind: 'unavailable' };

export const TEXT_NO_ROOMS: UiText = {
  en: 'No open worlds right now.',
  de: 'Gerade keine offenen Welten.',
};
export const TEXT_DISCOVERY_OFF: UiText = {
  en: 'No room list on this server. Use a room code.',
  de: 'Dieser Server hat keine Raumliste. Nimm einen Raumcode.',
};
export const TEXT_LIST_UNREACHABLE: UiText = {
  en: 'Could not reach the connection service. Is this device on the home network?',
  de: 'Der Verbindungsdienst ist nicht erreichbar. Ist dieses Gerät im Heimnetz?',
};
const JOIN: UiText = { en: 'Join', de: 'Mitspielen' };
const JOIN_WORLD: UiFn<[name: string]> = {
  en: (name) => `Join ${name}`,
  de: (name) => `Mitspielen: ${name}`,
};
const JOIN_LINK: UiFn<[code: string]> = {
  en: (code) => `Join world ${code}`,
  de: (code) => `Mitspielen in Welt ${code}`,
};

export interface JoinSectionOptions {
  name: string;
  /** Multiplayer exists in this build. */
  available: boolean;
  onName: (name: string) => void;
  /** "Join" on a row, on the code field or on the join link: the code as typed. */
  onJoin: (code: string, via: InputMode | null) => void;
}

export class JoinSection {
  readonly element: HTMLElement;
  /** "Join world CODE" from a join link; hidden without one. */
  readonly linkButton: HTMLButtonElement;
  private readonly list: HTMLElement;
  private readonly nameInput: HTMLInputElement;
  private readonly codeInput: HTMLInputElement;
  private readonly status: HTMLElement;
  private readonly toggle: HTMLButtonElement;
  private readonly body: HTMLElement;
  private userToggled = false;
  private shown = '';
  private linkCode: string | null = null;

  get open(): boolean {
    return !this.body.hidden;
  }

  setOpen(open: boolean): void {
    this.body.hidden = !open;
    this.toggle.setAttribute('aria-expanded', String(open));
    this.element.classList.toggle('open', open);
  }

  /** The name changed elsewhere ("Your player"). */
  setName(name: string): void {
    if (this.nameInput.value !== name) this.nameInput.value = name;
  }

  constructor(options: JoinSectionOptions) {
    this.element = element('section', 'join-section');
    this.linkButton = button('play-button join-link-button', '');
    this.linkButton.hidden = true;
    onActivate(this.linkButton, (via) => {
      if (this.linkCode) options.onJoin(this.linkCode, via);
    });
    this.element.appendChild(this.linkButton);

    // Menu 1b: everything but the join link and the status line folds away.
    this.toggle = button('menu-button join-toggle', t({ en: 'Join a world', de: 'Mitspielen' }));
    this.toggle.setAttribute('aria-expanded', 'false');
    this.toggle.setAttribute('aria-controls', 'join-body');
    this.toggle.addEventListener('click', () => {
      this.userToggled = true;
      this.setOpen(!this.open);
    });
    this.element.appendChild(this.toggle);
    this.body = element('div', 'join-body');
    this.body.id = 'join-body';
    this.body.hidden = true;
    this.element.appendChild(this.body);

    const nameRow = element('label', 'world-field join-name-field');
    nameRow.htmlFor = 'player-name';
    nameRow.appendChild(element('span', 'world-field-label', t(NAME)));
    this.nameInput = element('input', 'world-input');
    this.nameInput.type = 'text';
    this.nameInput.id = 'player-name';
    this.nameInput.maxLength = 32;
    this.nameInput.autocomplete = 'off';
    this.nameInput.spellcheck = false;
    setPlaceholder(this.nameInput, t(YOUR_NAME));
    this.nameInput.value = options.name;
    this.nameInput.addEventListener('input', () => options.onName(this.nameInput.value));
    nameRow.appendChild(this.nameInput);
    this.body.appendChild(nameRow);

    this.body.appendChild(
      element(
        'h3',
        'join-subheading',
        t({ en: 'Open worlds at home', de: 'Offene Welten im Heimnetz' }),
      ),
    );
    this.list = element('div', 'room-list');
    setLabel(this.list, t({ en: 'Open worlds at home', de: 'Offene Welten im Heimnetz' }));
    this.body.appendChild(this.list);

    const codeRow = element('form', 'world-field join-code-field');
    const codeLabel = element('label', 'world-field-label', t({ en: 'Code', de: 'Code' }));
    codeLabel.htmlFor = 'room-code';
    codeRow.appendChild(codeLabel);
    this.codeInput = element('input', 'world-input');
    this.codeInput.type = 'text';
    this.codeInput.id = 'room-code';
    this.codeInput.maxLength = 12;
    this.codeInput.autocomplete = 'off';
    this.codeInput.spellcheck = false;
    this.codeInput.setAttribute('autocapitalize', 'characters');
    setPlaceholder(this.codeInput, raw('ABC123'));
    codeRow.appendChild(this.codeInput);
    const join = button('menu-button join-code-button', t(JOIN));
    onActivate(join, (via) => options.onJoin(this.codeInput.value, via));
    codeRow.appendChild(join);
    codeRow.addEventListener('submit', (e) => {
      e.preventDefault();
      options.onJoin(this.codeInput.value, null);
    });
    this.body.appendChild(codeRow);

    this.status = element('div', 'join-status');
    this.status.setAttribute('role', 'status');
    this.element.appendChild(this.status);
    this.onJoin = options.onJoin;
    this.setRooms(options.available ? { kind: 'loading' } : { kind: 'unavailable' });
  }

  private readonly onJoin: (code: string, via: InputMode | null) => void;

  /** The room list; rows are rebuilt only when what they show changed. */
  setRooms(view: RoomListView): void {
    const key = JSON.stringify(view);
    if (key === this.shown) return;
    this.shown = key;
    const rows: HTMLElement[] = [];
    if (view.kind === 'rooms') {
      for (const room of view.rooms) rows.push(this.row(room));
      if (view.rooms.length === 0) rows.push(element('div', 'room-list-empty', t(TEXT_NO_ROOMS)));
    } else if (view.kind === 'off') {
      rows.push(element('div', 'room-list-empty', t(TEXT_DISCOVERY_OFF)));
    } else if (view.kind === 'unreachable') {
      rows.push(element('div', 'room-list-empty', t(TEXT_LIST_UNREACHABLE)));
    } else if (view.kind === 'unavailable') {
      rows.push(element('div', 'room-list-empty', t(NO_MULTIPLAYER)));
    } else {
      rows.push(
        element(
          'div',
          'room-list-empty',
          t({ en: 'Looking for open worlds…', de: 'Suche offene Welten …' }),
        ),
      );
    }
    this.list.replaceChildren(...rows);
    // Open worlds at home open the section once, unless the user has touched it.
    if (view.kind === 'rooms' && view.rooms.length > 0 && !this.open && !this.userToggled) {
      this.setOpen(true);
    }
  }

  private row(room: RoomRowView): HTMLElement {
    const row = element('div', 'room-row');
    row.dataset.code = room.code;
    const text = element('div', 'room-row-text');
    text.appendChild(element('span', 'room-row-world', raw(room.worldName)));
    text.appendChild(
      element(
        'span',
        'room-row-details',
        raw(
          `${room.hostName} · ${t(MODE_LABELS[room.mode])} · ${room.players}/${Math.min(room.max, NET_MAX_PLAYERS)}`,
        ),
      ),
    );
    row.appendChild(text);
    if (room.players < room.max) {
      const join = button('menu-button room-join-button', t(JOIN));
      setLabel(join, t(JOIN_WORLD, room.worldName));
      onActivate(join, (via) => this.onJoin(room.code, via));
      row.appendChild(join);
    }
    return row;
  }

  /** The line under the code field: progress or why joining failed. */
  setStatus(text: Shown): void {
    setText(this.status, text);
  }

  get statusText(): string {
    return this.status.textContent ?? '';
  }

  /** A page opened with `?join=CODE` offers that room as its main button. */
  setLink(code: string | null): void {
    this.linkCode = code;
    this.linkButton.hidden = code === null;
    setText(this.linkButton, code ? t(JOIN_LINK, code) : '');
  }
}
