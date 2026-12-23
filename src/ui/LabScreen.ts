// The "Test lab" screen (Lab 1a): one card per lab scenario, built from the registry alone.
import type { Scenario } from '../scenarios/types';
import { onActivate, type InputMode } from './activate';
import { button, element, setLabel } from './devElements';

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
    // The world menu's look, with its own classes for backdrop, title and note (older specs
    // locate the world menu's).
    this.element = element('div', 'lab-screen hidden');
    const panel = element('div', 'world-panel lab-panel');
    this.element.appendChild(panel);
    panel.appendChild(element('h1', 'lab-heading', 'Test lab'));
    panel.appendChild(element('div', 'lab-note', LAB_NOTE));
    const cards = element('div', 'lab-cards');
    cards.setAttribute('role', 'list');
    scenarios.forEach((scenario, i) => {
      const card = button('lab-card', '');
      card.dataset.scenario = scenario.id;
      setLabel(card, scenario.name);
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
