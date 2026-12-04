// The "Test lab" screen (Lab 1a): one card per lab scenario, built from the registry alone.
import type { Scenario } from '../scenarios/types';
import { type InputMode, button, element, onActivate } from './activate';

export interface LabScreenOptions {
  /** A card was activated: open its scenario, inside the click or tap (pointer lock). */
  onOpen: (scenario: Scenario, via: InputMode | null) => void;
  /** "Back": the world menu. */
  onBack: () => void;
}

export const LAB_NOTE = 'Lab worlds are never saved.';

export class LabScreen {
  readonly element: HTMLElement;
  private busy = false;

  constructor(parent: HTMLElement, scenarios: readonly Scenario[], options: LabScreenOptions) {
    // The world menu's look: the same backdrop, panel and buttons.
    this.element = element('div', 'world-menu lab-screen hidden');
    const panel = element('div', 'world-panel lab-panel');
    this.element.appendChild(panel);
    panel.appendChild(element('h1', 'pause-title', 'Test lab'));
    panel.appendChild(element('div', 'world-note lab-note', LAB_NOTE));
    const cards = element('div', 'lab-cards');
    cards.setAttribute('role', 'list');
    scenarios.forEach((scenario, i) => {
      const card = button('lab-card', '');
      card.dataset.scenario = scenario.id;
      card.setAttribute('aria-label', scenario.name);
      card.append(
        element('span', 'lab-card-name', scenario.name),
        element('span', 'lab-card-line', scenario.line),
      );
      // The controller's focus starts on the first card.
      if (i === 0) card.dataset.padDefault = '';
      onActivate(card, (via) => {
        if (!this.busy) options.onOpen(scenario, via);
      });
      cards.appendChild(card);
    });
    panel.appendChild(cards);
    const row = element('div', 'world-buttons');
    const back = button('menu-button lab-back-button', 'Back');
    back.dataset.padBack = '';
    back.addEventListener('click', () => options.onBack());
    row.appendChild(back);
    panel.appendChild(row);
    parent.appendChild(this.element);
  }

  setVisible(visible: boolean): void {
    const shown = visible && this.element.classList.contains('hidden');
    this.element.classList.toggle('hidden', !visible);
    if (shown) this.element.scrollTop = 0;
  }

  /** While a scenario is being opened the cards do nothing. */
  setBusy(busy: boolean): void {
    this.busy = busy;
    this.element.classList.toggle('busy', busy);
  }
}
