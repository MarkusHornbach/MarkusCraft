// The "Tasks" tab of the inventory screen (Adventure, Phase 8): level, XP bar, next unlocks
// and the task book. The open tasks are buttons that choose the tracked task (Polish 2).
import type { GuideBookView, GuideTarget } from '../progress/guide';
import type { BookView, TaskRowView } from '../progress/view';
import { button, element, setLabel, setText } from './activate';
import { TASKS, LEVEL } from '../text/common';
import { raw, t, tHelp } from '../text/text';

/** One row of the open chapter, kept while its task and its done state stay the same. */
interface Row {
  element: HTMLElement;
  done: boolean;
  guided: boolean;
  label: HTMLElement;
  mark: HTMLElement;
  status: HTMLElement;
}

/** Guide 1a: what the quest book can ask for (a hint, a chapter page or the ending). */
export interface TasksTabGuide {
  onHint: (task: number) => void;
  onPage: (target: GuideTarget) => void;
}

export class TasksTab {
  readonly element: HTMLElement;
  private readonly level: HTMLElement;
  private readonly xpFill: HTMLElement;
  private readonly xpText: HTMLElement;
  private readonly next: HTMLElement;
  private readonly finished: HTMLElement;
  private readonly chapter: HTMLElement;
  private readonly rows: HTMLElement;
  private readonly footer: HTMLElement;
  private readonly chapterButton: HTMLButtonElement;
  private readonly detail: HTMLElement;
  private readonly endingButton: HTMLButtonElement;
  private shown = '';
  /** The task whose detail shows (a pressed row); null: the tracked task. */
  private selected: number | null = null;
  private view: BookView | null = null;
  private tracked: number | null = null;
  private guideView: GuideBookView | null = null;
  /** Rows by task id: a row that only changes its count or mark keeps its element, so
   * the controller's focus and the pointer stay on it. */
  private rowsById = new Map<number, Row>();

  /** `onChoose`: an open task's row was activated (click, tap, the controller's A). */
  constructor(
    parent: HTMLElement,
    private readonly onChoose: (task: number) => void,
    private readonly guide?: TasksTabGuide,
  ) {
    this.element = element('div', 'tasks-tab');
    this.element.setAttribute('role', 'region');
    setLabel(this.element, t(TASKS));
    const head = element('div', 'tasks-level-row');
    this.level = element('span', 'tasks-level', '');
    const bar = element('span', 'tasks-xp-bar');
    this.xpFill = element('span', 'tasks-xp-fill');
    bar.appendChild(this.xpFill);
    this.xpText = element('span', 'tasks-xp-text', '');
    head.append(this.level, bar, this.xpText);
    this.next = element('div', 'tasks-next', '');
    this.finished = element('div', 'tasks-finished');
    this.chapter = element('div', 'tasks-chapter', '');
    this.rows = element('div', 'tasks-rows');
    this.footer = element('div', 'tasks-footer', '');
    // Guide 1a: the open chapter's page button, the detail area and the ending line.
    this.chapterButton = button('tasks-chapter-page tasks-page', '');
    this.chapterButton.hidden = true;
    this.chapterButton.addEventListener('click', () => {
      const open = this.guideView?.open;
      if (open) this.guide?.onPage({ kind: 'chapter', chapter: open.id });
    });
    this.detail = element('div', 'tasks-detail');
    this.detail.hidden = true;
    this.endingButton = button('tasks-ending tasks-page', tHelp({ en: 'Ending', de: 'Das Ende' }));
    this.endingButton.hidden = true;
    this.endingButton.addEventListener('click', () => this.guide?.onPage({ kind: 'ending' }));
    this.element.append(
      head,
      this.next,
      this.finished,
      this.chapter,
      this.rows,
      this.detail,
      this.footer,
    );
    parent.appendChild(this.element);
  }

  /** Shows the book and marks the task the tracker shows; only a change touches the document. */
  update(view: BookView, tracked: number | null, guideView: GuideBookView | null = null): void {
    const key = JSON.stringify([view, tracked, guideView, this.selected]);
    if (key === this.shown) return;
    this.shown = key;
    this.view = view;
    this.tracked = tracked;
    this.guideView = guideView?.enabled ? guideView : null;
    const guided = this.guideView;
    setText(this.level, tHelp(LEVEL, view.level));
    this.xpFill.style.width = `${Math.round(view.xpFraction * 100)}%`;
    setText(this.xpText, view.xpText);
    setText(this.next, view.nextText ?? '');
    this.next.hidden = view.nextText === null;
    this.finished.replaceChildren(
      ...view.finished.map((title, i) => {
        const page = guided?.finished[i];
        if (!page?.page) return element('div', 'tasks-finished-chapter', raw(`✓ ${title}`));
        const line = button('tasks-finished-chapter tasks-page', raw(`✓ ${title}`));
        line.dataset.chapter = String(page.id);
        line.addEventListener('click', () =>
          this.guide?.onPage({ kind: 'chapter', chapter: page.id, finished: true }),
        );
        return line;
      }),
    );
    const asButton = guided?.open != null && view.chapterTitle !== null;
    setText(this.chapter, asButton ? '' : (view.chapterTitle ?? ''));
    this.chapter.hidden = view.chapterTitle === null || asButton;
    setText(this.chapterButton, asButton ? (view.chapterTitle ?? '') : '');
    // The buttons exist in the document only while they are used (the Adventure has none).
    if (asButton) this.chapter.after(this.chapterButton);
    else this.chapterButton.remove();
    this.chapterButton.hidden = false;
    if (guided?.ending) this.footer.after(this.endingButton);
    else this.endingButton.remove();
    this.endingButton.hidden = false;
    const rows = new Map<number, Row>();
    for (const task of view.tasks) {
      const known = this.rowsById.get(task.id);
      const row =
        known && known.done === task.done && known.guided === (guided !== null)
          ? known
          : this.makeRow(task, guided !== null);
      if (row.label.textContent !== task.label) setText(row.label, task.label);
      if (row.status.textContent !== task.status) setText(row.status, task.status);
      const isTracked = task.id === tracked;
      row.element.classList.toggle('tracked', isTracked);
      row.element.classList.toggle('selected', guided !== null && task.id === this.selected);
      setText(row.mark, isTracked ? tHelp({ en: 'Tracked', de: 'Verfolgt' }) : '');
      if (!task.done || guided) row.element.setAttribute('aria-pressed', String(isTracked));
      rows.set(task.id, row);
    }
    const elements = [...rows.values()].map((row) => row.element);
    const same =
      elements.length === this.rows.children.length &&
      elements.every((node, index) => this.rows.children[index] === node);
    if (!same) this.rows.replaceChildren(...elements);
    this.rowsById = rows;
    setText(this.footer, view.footer ?? '');
    this.footer.hidden = view.footer === null;
    this.showDetail();
  }

  /** The detail area: the selected (else the tracked) task's title, description and hints. */
  private showDetail(): void {
    const guided = this.guideView;
    const shown = guided?.tasks.find((t) => t.id === (this.selected ?? this.tracked)) ?? null;
    const task =
      shown ?? guided?.tasks.find((t) => t.id === this.tracked) ?? guided?.tasks[0] ?? null;
    this.detail.hidden = !guided || guided.tasks.length === 0;
    if (!guided || !task) return;
    const parts: HTMLElement[] = [
      element(
        'div',
        'tasks-detail-title',
        task.count ? raw(`${task.title} · ${task.count}`) : task.title,
      ),
    ];
    if (task.about !== null) parts.push(element('div', 'tasks-detail-about', task.about));
    if (task.button !== null) {
      const hint = button('tasks-hint-button', task.button);
      hint.dataset.task = String(task.id);
      hint.addEventListener('click', () => this.guide?.onHint(task.id));
      parts.push(hint);
    }
    task.hints.forEach((text, i) => {
      parts.push(element('div', 'tasks-hint', raw(`${i + 1}. ${text}`)));
    });
    this.detail.dataset.task = String(task.id);
    this.detail.replaceChildren(...parts);
  }

  /** A done row is plain text; an open one is a button that chooses its task. */
  private makeRow(task: TaskRowView, guided: boolean): Row {
    // Guide 1a: with a quest book a done row is a button too (it only selects).
    const plain = task.done && !guided;
    const node = plain
      ? element('div', 'task-row done')
      : button(task.done ? 'task-row done' : 'task-row', '');
    node.dataset.task = String(task.id);
    if (!plain) {
      setLabel(node, task.label);
      node.addEventListener('click', () => {
        if (guided) {
          this.selected = task.id;
          this.shown = '';
          if (this.view) this.update(this.view, this.tracked, this.guideView);
        }
        if (!task.done) this.onChoose(task.id);
      });
    }
    const label = element('span', 'task-label', task.label);
    const mark = element('span', 'task-mark', '');
    const status = element('span', 'task-status', task.status);
    node.append(label, mark, status);
    return { element: node, done: task.done, guided, label, mark, status };
  }

  /** Back to the top, as when a world is loaded. */
  scrollToTop(): void {
    this.element.scrollTop = 0;
  }
}
