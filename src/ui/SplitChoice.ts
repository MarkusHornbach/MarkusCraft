// The part of a stack a player moves (Language 1a): the "Split" button of a screen with slots,
// the chosen amount on the picked slot, and why a slot cannot take it. The inventory and the
// chest screen each own one; `Game` opens the picker for it.
import type { ItemStack } from '../actions/playerRecord';
import { SPLIT_NOTICE_MS } from '../game/config';
import { type SomeProblem, roomForSome } from '../items/inventory';
import { button, element, onActivate, setText } from './activate';
import type { InfoLine } from './InfoLine';
import { type HelpText, raw, t, tHelp } from '../text/text';

const TEXT_CHANGED: HelpText = { en: 'The stack has changed', de: 'Der Stapel hat sich geändert' };
const PROBLEMS: Record<SomeProblem, HelpText> = {
  occupied: { en: 'Another item is in that slot', de: 'Auf diesem Platz liegt etwas anderes' },
  full: { en: 'That stack is full', de: 'Dieser Stapel ist voll' },
};

export interface SplitChoiceOptions {
  /** The screen's info line, which says why. */
  info: InfoLine;
  /** Simulation time, ms. */
  nowMs: () => number;
  /** "Split" was pressed: `Game` opens the picker for this choice. */
  onAsk: (choice: SplitChoice) => void;
  /** The picked slot is gone while the picker is open: `Game` closes it. */
  onDrop: () => void;
}

export class SplitChoice {
  readonly button: HTMLButtonElement;
  private readonly options: SplitChoiceOptions;
  private readonly badge = element('span', 'slot-amount', '');
  private node: HTMLElement | null = null;
  private held: ItemStack | null = null;
  private chosen: number | null = null;
  private asking = false;

  constructor(className: string, options: SplitChoiceOptions) {
    this.options = options;
    this.button = button(className, t({ en: 'Split', de: 'Teilen' }));
    this.button.disabled = true;
    onActivate(this.button, () => {
      if (this.held && this.held.count >= 2) options.onAsk(this);
    });
  }

  /** The screen's picked slot and what it holds; null when nothing is picked any more. */
  follow(node: HTMLElement | null, stack: ItemStack | null): void {
    // First, while the picked slot is still known: the focus goes back to it.
    if (this.asking) this.options.onDrop();
    this.node = stack ? node : null;
    this.held = node ? stack : null;
    this.setAmount(null);
    this.button.disabled = this.held === null || this.held.count < 2;
  }

  /** The picked slot's stack changed: says so if a part of it was being chosen or placed. */
  noteChange(): void {
    if (!this.active) return;
    this.options.info.say(tHelp(TEXT_CHANGED), this.options.nowMs() + SPLIT_NOTICE_MS);
  }

  /** A part of the stack is being chosen, or is chosen and waits for its target. */
  get active(): boolean {
    return this.asking || this.chosen !== null;
  }

  /** The stack the picker asks about. */
  get stack(): ItemStack | null {
    return this.held;
  }

  /** The picked slot's element: the controller's focus goes back to it. */
  get source(): HTMLElement | null {
    return this.node;
  }

  /** The chosen amount, or null: the whole stack moves. */
  get amount(): number | null {
    return this.chosen;
  }

  /** The picker opened for this choice, or closed. */
  setAsking(asking: boolean): void {
    this.asking = asking;
  }

  /** "Choose slot" in the picker: the amount shows on the picked slot. */
  setAmount(amount: number | null): void {
    this.chosen = amount;
    if (amount === null || !this.node) this.badge.remove();
    else {
      setText(this.badge, raw(amount));
      this.node.appendChild(this.badge);
    }
  }

  /** Whether the target cannot take the amount; the info line then says why. */
  refuses(there: ItemStack | null): boolean {
    if (this.chosen === null || !this.held) return false;
    const room = roomForSome(there, this.held.item, this.chosen);
    if (typeof room === 'number') return false;
    this.options.info.say(tHelp(PROBLEMS[room]), this.options.nowMs() + SPLIT_NOTICE_MS);
    return true;
  }
}
