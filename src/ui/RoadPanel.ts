// Fire road panel (Story 3 A4): the bowls a player may travel to, over the running game, with "Sleep" by night and "Close".
import type { FireStop, RoadList } from '../story/fireRoad';
import { CLOSE } from '../text/common';
import { type HelpText, type UiText, t, tHelp } from '../text/text';
import { button, element, onActivate } from './activate';

const TITLE: UiText = { en: 'Where to?', de: 'Wohin?' };
const HERE: UiText = { en: 'You are here', de: 'Du bist hier' };
const SLEEP: UiText = { en: 'Sleep', de: 'Schlafen' };

/** Why a journey does not begin, by the reason of the refused `travel`. */
export const ROAD_REFUSALS: Readonly<Record<string, HelpText>> = {
  reach: { en: 'You are too far from the fire.', de: 'Du bist zu weit vom Feuer weg.' },
  noRoad: { en: 'This fire leads nowhere.', de: 'Dieses Feuer führt nirgendwohin.' },
  noStop: { en: 'That fire is not burning.', de: 'Das andere Feuer brennt nicht.' },
  danger: {
    en: 'Too dangerous right now. Get to safety first.',
    de: 'Gerade zu gefährlich. Bring dich erst in Sicherheit.',
  },
  noRoom: {
    en: 'There is no room beside that fire.',
    de: 'Neben dem anderen Feuer ist kein Platz.',
  },
};

export interface RoadPanelOptions {
  onTravel: (stop: string) => void;
  onSleep: () => void;
  /** "Close", or a tap or click outside the panel. */
  onClose: () => void;
}

export class RoadPanel {
  readonly element: HTMLElement;
  private readonly list: HTMLElement;
  private readonly sleep: HTMLButtonElement;
  /** One row per stop, kept while the panel is open: a new stop must not take the focus. */
  private readonly rows = new Map<string, HTMLButtonElement>();
  /** Whether a click may act: false from opening until the next press on the screen. */
  private armed = true;
  private visible = false;

  constructor(
    parent: HTMLElement,
    private readonly options: RoadPanelOptions,
  ) {
    this.element = element('div', 'sign-screen road-screen hidden');
    // As on the sign panel: the press that opened it must not choose what lies under the finger.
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
        if (e.target === this.element) options.onClose();
      },
      true,
    );
    const panel = element('div', 'sign-panel road-panel');
    panel.setAttribute('role', 'dialog');
    this.list = element('div', 'road-stops');
    this.sleep = button('menu-button road-sleep', t(SLEEP));
    onActivate(this.sleep, () => options.onSleep());
    const close = button('menu-button sign-close road-close', t(CLOSE));
    close.dataset.padBack = '';
    onActivate(close, () => options.onClose());
    const buttons = element('div', 'sign-buttons');
    buttons.append(this.sleep, close);
    panel.append(element('h2', 'road-title', t(TITLE)), this.list, buttons);
    this.element.appendChild(panel);
    parent.appendChild(this.element);
  }

  /** The stops in the story's order, the one here marked; "Sleep" only by night. */
  show({ here, stops }: RoadList, night: boolean): void {
    if (!this.visible) this.rows.clear();
    this.list.replaceChildren(...stops.map((stop) => this.row(stop, stop.id === here.id)));
    this.sleep.hidden = !night;
  }

  private row(stop: FireStop, here: boolean): HTMLButtonElement {
    const known = this.rows.get(stop.id);
    if (known) return known;
    const row = element('button', 'menu-button road-stop');
    row.type = 'button';
    row.dataset.stop = stop.id;
    row.append(element('span', 'road-name', tHelp(stop.name)));
    if (here) {
      row.disabled = true;
      row.append(element('span', 'road-here', t(HERE)));
    } else {
      // The controller's focus starts on the first bowl one can go to.
      if (![...this.rows.values()].some((r) => 'padDefault' in r.dataset))
        row.dataset.padDefault = '';
      onActivate(row, () => this.options.onTravel(stop.id));
    }
    this.rows.set(stop.id, row);
    return row;
  }

  setVisible(visible: boolean): void {
    if (visible && !this.visible) this.armed = false;
    this.visible = visible;
    this.element.classList.toggle('hidden', !visible);
  }
}
