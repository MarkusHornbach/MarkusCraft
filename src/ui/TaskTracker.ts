// The task tracker (Polish 2): one line in the HUD's top-left corner, "Mine 32 logs  12 / 32".
// Part of the HUD, so it hides with it. It takes no pointer and no focus.
import { setText } from './activate';
import { type Shown, raw } from '../text/text';
export class TaskTracker {
  readonly element: HTMLElement;
  private readonly label: HTMLElement;
  private readonly count: HTMLElement;

  constructor(parent: HTMLElement) {
    this.element = document.createElement('div');
    this.element.className = 'task-tracker';
    this.element.hidden = true;
    this.label = document.createElement('span');
    this.label.className = 'tracker-label';
    // The two spaces of the line keep their width (`white-space: pre`); only the label
    // is cut with an ellipsis, the count always shows.
    this.count = document.createElement('span');
    this.count.className = 'tracker-count';
    this.element.append(this.label, this.count);
    parent.appendChild(this.element);
  }

  /** The task to show (its id, label and count text); null hides the tracker. */
  show(task: { id: number; label: Shown; count: Shown } | null): void {
    if (task === null) {
      if (!this.element.hidden) this.element.hidden = true;
      return;
    }
    const id = String(task.id);
    if (this.element.dataset.task !== id) this.element.dataset.task = id;
    if (this.label.textContent !== task.label) setText(this.label, task.label);
    const count = raw(`  ${task.count}`);
    if (this.count.textContent !== count) setText(this.count, count);
    if (this.element.hidden) this.element.hidden = false;
  }

  get visible(): boolean {
    return !this.element.hidden;
  }
}

/**
 * The tracked quest on the inventory and chest screens (Polish 4b): one line of fixed height,
 * "Make 8 planks  3 / 8". In Adventure its height is reserved (empty when nothing is tracked),
 * in Creative it is not there at all. No pointer, no focus; only the label is cut.
 */
export class QuestLine {
  readonly element: HTMLElement;
  private readonly label: HTMLElement;
  private readonly count: HTMLElement;

  constructor(className = 'quest-line') {
    this.element = document.createElement('div');
    this.element.className = className;
    this.label = document.createElement('span');
    this.label.className = 'quest-label';
    this.count = document.createElement('span');
    this.count.className = 'quest-count';
    this.element.append(this.label, this.count);
    this.element.setAttribute('aria-hidden', 'true');
    this.element.hidden = true;
  }

  /** Adventure reserves the line's height; Creative removes it. */
  setReserved(reserved: boolean): void {
    this.element.hidden = !reserved;
  }

  /** The task to show; null leaves the line empty (the height stays). */
  show(task: { id: number; label: Shown; count: Shown } | null): void {
    if (task === null) {
      if (this.element.dataset.task !== undefined) delete this.element.dataset.task;
      if (this.label.textContent !== '') setText(this.label, '');
      if (this.count.textContent !== '') setText(this.count, '');
      return;
    }
    const id = String(task.id);
    if (this.element.dataset.task !== id) this.element.dataset.task = id;
    if (this.label.textContent !== task.label) setText(this.label, task.label);
    const count = raw(`  ${task.count}`);
    if (this.count.textContent !== count) setText(this.count, count);
  }
}
