// The target frame at the top centre (Polish 3): a creature's name, health bar and "120 / 170"; writes the page only on a change.
import type { FrameView, HealthTone } from '../combat/targetFrame';
import { TARGET_FRAME_NOTICE_GAP } from '../game/config';
import { setText } from './activate';
import { raw, tHelp } from '../text/text';

export class TargetFrameUi {
  readonly element: HTMLElement;
  private readonly name: HTMLElement;
  private readonly fill: HTMLElement;
  private readonly count: HTMLElement;
  private shownVisible = false;
  private shownId = -1;
  private shownName = '';
  private shownHealth = -1;
  private shownMax = -1;
  private shownDefeated = false;
  private shownTone: HealthTone | null = null;
  /** The last view shown, copied (test API). */
  private last: FrameView | null = null;

  constructor(parent: HTMLElement) {
    this.element = document.createElement('div');
    this.element.className = 'target-frame';
    this.element.setAttribute('aria-hidden', 'true');
    this.name = document.createElement('div');
    this.name.className = 'target-name';
    const bar = document.createElement('div');
    bar.className = 'target-bar';
    this.fill = document.createElement('div');
    this.fill.className = 'target-fill';
    bar.appendChild(this.fill);
    this.count = document.createElement('div');
    this.count.className = 'target-count';
    this.element.append(this.name, bar, this.count);
    parent.appendChild(this.element);
  }

  /** Shows a view, or hides the frame for null. */
  show(view: FrameView | null): void {
    const visible = view !== null;
    if (visible !== this.shownVisible) {
      this.shownVisible = visible;
      this.element.classList.toggle('visible', visible);
    }
    if (!view) {
      this.last = null;
      return;
    }
    this.last = { ...view };
    if (view.name !== this.shownName || view.id !== this.shownId) {
      this.shownId = view.id;
      if (view.name !== this.shownName) {
        this.shownName = raw(view.name);
        setText(this.name, raw(view.name));
      }
    }
    if (
      view.health !== this.shownHealth ||
      view.max !== this.shownMax ||
      view.defeated !== this.shownDefeated
    ) {
      this.shownHealth = view.health;
      this.shownMax = view.max;
      this.shownDefeated = view.defeated;
      const share = view.max > 0 ? view.health / view.max : 0;
      this.fill.style.width = `${Math.round(share * 1000) / 10}%`;
      setText(
        this.count,
        view.defeated
          ? tHelp({ en: 'Defeated', de: 'Besiegt' })
          : raw(`${view.health} / ${view.max}`),
      );
    }
    if (view.tone !== this.shownTone) {
      this.shownTone = view.tone;
      this.element.dataset.tone = view.tone;
    }
  }

  /**
   * Keeps the frame below a shown progress notice: its CSS place sits one notice line
   * lower, so only a wrapped notice moves it (`TARGET_FRAME_NOTICE_GAP` below its edge).
   */
  clearBelow(edge: number | null): void {
    let top = '';
    if (edge !== null) {
      const parent = this.element.parentElement?.getBoundingClientRect().top ?? 0;
      const wanted = Math.ceil(edge - parent + TARGET_FRAME_NOTICE_GAP);
      // The CSS place (52 px, 48 on low screens); computed style holds it while hidden too.
      if (this.element.style.top !== '') this.element.style.top = '';
      const place = parseFloat(getComputedStyle(this.element).top) || 0;
      if (wanted > place) top = `${wanted}px`;
    }
    if (this.element.style.top !== top) this.element.style.top = top;
  }

  /** What the frame shows now (test API). */
  get shown(): FrameView | null {
    return this.last ? { ...this.last } : null;
  }
}
