// The progress notice ("Task done: Mine 4 logs · +10 XP"): one line in the top centre,
// above the HUD and the open inventory screen. It takes no pointer and no focus.
import { setText } from './activate';
import type { Shown } from '../text/text';
export class ProgressNotice {
  readonly element: HTMLElement;
  /** Polish 3: the shown notice's lower edge in the viewport (measured per change), or null. */
  lowEdge: number | null = null;

  constructor(parent: HTMLElement) {
    this.element = document.createElement('div');
    this.element.className = 'progress-notice';
    this.element.setAttribute('role', 'status');
    this.element.hidden = true;
    parent.appendChild(this.element);
  }

  /**
   * The line to show; null hides the notice. Over the open inventory a short screen has no
   * room above the panel: the notice moves to the bottom edge there (CSS), off the tabs.
   */
  show(text: Shown | null, overInventory = false): boolean {
    let changed = this.element.classList.contains('over-inventory') !== overInventory;
    if (changed) this.element.classList.toggle('over-inventory', overInventory);
    if (text === null) {
      if (!this.element.hidden) {
        this.element.hidden = true;
        changed = true;
      }
    } else {
      if (this.element.textContent !== text) {
        setText(this.element, text);
        changed = true;
      }
      if (this.element.hidden) {
        this.element.hidden = false;
        changed = true;
      }
    }
    // A wrapped notice is two lines high: whatever sits below it reads this (one layout
    // read per change, never per frame).
    if (changed) {
      this.lowEdge = this.element.hidden ? null : this.element.getBoundingClientRect().bottom;
    }
    return changed;
  }
}
