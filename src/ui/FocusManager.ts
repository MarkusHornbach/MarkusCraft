// FocusManager: the controller's focus on the topmost open screen. The focus is virtual (a
// class and a frame drawn over the element, never DOM focus); moving it is generic over the
// elements of a screen, which takes part with at most `data-pad-default`, `data-pad-back`
// and `padpress` / `padrelease` listeners.
import { PAD_SCROLL_PX_PER_S } from '../game/config';
import { type Direction, type FocusRect, nearestFocus, nextFocus } from '../input/focusMove';
import { PadButton, type PadFrame } from '../input/padMapping';
import { type PadHint, PadHints } from './PadHints';
import { BACK } from '../text/common';
import { t } from '../text/text';

/** What the controller can focus. Text fields never: one could open the on-screen keyboard. */
const FOCUSABLE = 'button, input[type=range], input[type=checkbox], [data-pad-focus]';

/** Space between the element and the frame drawn around it, in pixels. */
const FRAME_GAP = 3;

export interface FocusManagerOptions {
  /** The element that holds the frame and the hint bar (positioned). */
  host: HTMLElement;
  /** The topmost open screen, or null while the game is played. */
  screen: () => HTMLElement | null;
  /** Start was pressed on a screen. */
  onStart: () => void;
  /**
   * The hints of a screen that has more buttons than A and B (the inventory); null for the
   * generic ones.
   */
  hintsFor?: (root: HTMLElement, element: HTMLElement) => PadHint[] | null;
}

function isRange(element: Element | null): element is HTMLInputElement {
  return element instanceof HTMLInputElement && element.type === 'range';
}

/** Whether an element can take the focus now: enabled, shown, with a size. */
export function isFocusable(element: Element): element is HTMLElement {
  if (!(element instanceof HTMLElement) || !element.isConnected) return false;
  if ('disabled' in element && element.disabled === true) return false;
  if (element.closest('[hidden], [data-pad-skip]')) return false;
  const rect = element.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
}

function canScroll(node: HTMLElement): boolean {
  // The sizes first: most elements have nothing to scroll, and that check needs no style.
  if (node.scrollHeight <= node.clientHeight) return false;
  const overflow = getComputedStyle(node).overflowY;
  return overflow === 'auto' || overflow === 'scroll';
}

/** The scroll container of an element below `root`, or `root` itself. */
function scrollerOf(element: HTMLElement, root: HTMLElement): HTMLElement {
  for (let node = element.parentElement; node && node !== root; node = node.parentElement) {
    if (canScroll(node)) return node;
  }
  return root;
}

/**
 * What the right stick scrolls: the scroll container of the focus; if the focus lies in
 * none and the screen itself cannot scroll, the first visible one on the screen (a list
 * whose rows have no button the focus could be on).
 */
function scrollTarget(focused: HTMLElement | null, root: HTMLElement): HTMLElement {
  const own = focused ? scrollerOf(focused, root) : root;
  if (own !== root || canScroll(root)) return own;
  for (const node of root.querySelectorAll<HTMLElement>('*')) {
    if (canScroll(node) && !node.closest('[hidden]') && node.clientHeight > 0) return node;
  }
  return root;
}

function inside(rect: DOMRect, box: DOMRect): boolean {
  return rect.top >= box.top - 1 && rect.bottom <= box.bottom + 1;
}

export class FocusManager {
  private readonly options: FocusManagerOptions;
  private readonly frameElement: HTMLElement;
  private readonly hints: PadHints;
  private active = false;
  /** The screen the focus is on, null while none is open or the controller is inactive. */
  private root: HTMLElement | null = null;
  private focused: HTMLElement | null = null;
  /** Where the focused element was last seen, to find its nearest neighbour if it goes. */
  private lastRect: FocusRect | null = null;
  /** The marked default of the view shown at the last update: a new one means a new view. */
  private lastDefault: HTMLElement | null = null;
  /**
   * Each screen's last focus, with the default of the view it was on: coming back to
   * another view of the same screen (the pause menu is also the settings page) starts on
   * that view's default instead.
   */
  private readonly memory = new WeakMap<
    HTMLElement,
    { element: HTMLElement; view: HTMLElement | null }
  >();
  /** The element A went down on; it is clicked when A comes up. */
  private pressed: HTMLElement | null = null;

  constructor(options: FocusManagerOptions) {
    this.options = options;
    this.frameElement = document.createElement('div');
    this.frameElement.className = 'pad-focus-frame';
    this.frameElement.setAttribute('aria-hidden', 'true');
    this.hints = new PadHints(options.host);
  }

  /** The frame and the hints show only while the controller is the active source. */
  setActive(active: boolean): void {
    if (active === this.active) return;
    this.active = active;
    // On the way back the screen is looked at afresh: memory first, then its default.
    this.root = null;
    if (!active) {
      this.dropPress();
      this.update();
    }
  }

  /** The focused element of the open screen, or null (the chest screen's X reads it). */
  get focusedElement(): HTMLElement | null {
    return this.root ? this.focused : null;
  }

  /** A short description of the focused element (test API), or null. */
  get description(): string | null {
    const element = this.root ? this.focused : null;
    if (!element) return null;
    const aria = element.getAttribute('aria-label');
    if (aria) return aria;
    const text = (element.textContent ?? '').replace(/\s+/g, ' ').trim();
    if (text) return text;
    return element.id || null;
  }

  /** Clicks the screen's back element (B, and the browser's Back). Returns whether one was. */
  back(): boolean {
    const root = this.options.screen();
    if (!root) return false;
    for (const element of root.querySelectorAll('[data-pad-back]')) {
      if (isFocusable(element)) {
        element.click();
        return true;
      }
    }
    return false;
  }

  /** The focus of `root` when it is on top again: this element, not the one it was left on. */
  returnTo(root: HTMLElement, element: HTMLElement): void {
    this.memory.set(root, { element, view: this.markedDefault(root) });
  }

  /** One frame of the controller on a screen. */
  handle(frame: PadFrame, elapsedMs: number): void {
    this.update();
    const root = this.root;
    if (!root) return;
    const focused = this.focused;
    if (frame.nav) {
      if (focused && isRange(focused) && (frame.nav === 'left' || frame.nav === 'right')) {
        this.stepSlider(focused, frame.nav === 'right' ? 1 : -1);
      } else {
        this.move(frame.nav);
      }
    }
    if (frame.pressed.includes(PadButton.A) && this.focused) {
      this.pressed = this.focused;
      this.pressed.dispatchEvent(new CustomEvent('padpress'));
    }
    if (frame.released.includes(PadButton.A) && this.pressed) {
      const element = this.pressed;
      this.pressed = null;
      element.dispatchEvent(new CustomEvent('padrelease'));
      if (isFocusable(element)) element.click();
    }
    if (frame.pressed.includes(PadButton.B)) this.back();
    if (frame.pressed.includes(PadButton.START)) this.options.onStart();
    if (frame.scroll !== 0) {
      const scroller = scrollTarget(this.focused, root);
      scroller.scrollTop += frame.scroll * PAD_SCROLL_PX_PER_S * (Math.min(elapsedMs, 250) / 1000);
      this.keepInView(scroller);
    }
    this.update();
  }

  /**
   * After the right stick scrolled a list: a focus in that list that went out of view moves
   * to the nearest element in view (in the list, or else outside it), so A never acts on a
   * hidden row.
   */
  private keepInView(scroller: HTMLElement): void {
    const focused = this.focused;
    const root = this.root;
    if (!focused || !root || !scroller.contains(focused) || scroller === root) return;
    const box = scroller.getBoundingClientRect();
    if (inside(focused.getBoundingClientRect(), box)) return;
    const shown = this.focusables(root).filter(
      (element) => !scroller.contains(element) || inside(element.getBoundingClientRect(), box),
    );
    const from = focused.getBoundingClientRect();
    const index = nearestFocus(
      shown.map((element) => element.getBoundingClientRect()),
      { x: (from.left + from.right) / 2, y: (from.top + from.bottom) / 2 },
    );
    if (index >= 0) {
      this.setFocused(shown[index]);
      this.memory.set(root, { element: shown[index], view: this.lastDefault });
    }
  }

  /**
   * Once per rendered frame: follows the open screen and its views, keeps the focus on a
   * usable element and the frame over it.
   */
  update(): void {
    const root = this.active ? this.options.screen() : null;
    if (root !== this.root) this.dropPress();
    if (!root) {
      this.root = null;
      this.setFocused(null);
      this.frameElement.remove();
      this.hints.show(null);
      return;
    }
    const marked = this.markedDefault(root);
    if (root !== this.root) {
      this.root = root;
      this.lastDefault = marked;
      const remembered = this.memory.get(root);
      const usable = remembered && remembered.view === marked && isFocusable(remembered.element);
      this.focus(usable ? remembered.element : this.defaultOf(root, marked));
    } else if (marked !== this.lastDefault) {
      // Another view of the screen (the "New world" form, the confirmation): its default.
      this.lastDefault = marked;
      this.focus(this.defaultOf(root, marked));
    } else if (!this.focused || !isFocusable(this.focused)) {
      this.focus(this.nearest(root) ?? this.defaultOf(root, marked));
    }
    this.place();
  }

  /**
   * A held while its screen went away (Y closed the inventory over a held "Craft"): the
   * element hears that the press ended, but is not clicked.
   */
  private dropPress(): void {
    const element = this.pressed;
    if (!element) return;
    this.pressed = null;
    element.dispatchEvent(new CustomEvent('padrelease'));
  }

  private markedDefault(root: HTMLElement): HTMLElement | null {
    for (const element of root.querySelectorAll<HTMLElement>('[data-pad-default]')) {
      if (isFocusable(element)) return element;
    }
    return null;
  }

  private defaultOf(root: HTMLElement, marked: HTMLElement | null): HTMLElement | null {
    return marked ?? this.focusables(root)[0] ?? null;
  }

  private focusables(root: HTMLElement): HTMLElement[] {
    return [...root.querySelectorAll(FOCUSABLE)].filter(isFocusable);
  }

  private nearest(root: HTMLElement): HTMLElement | null {
    const rect = this.lastRect;
    if (!rect) return null;
    const elements = this.focusables(root);
    const index = nearestFocus(
      elements.map((e) => e.getBoundingClientRect()),
      { x: (rect.left + rect.right) / 2, y: (rect.top + rect.bottom) / 2 },
    );
    return index >= 0 ? elements[index] : null;
  }

  private move(direction: Direction): void {
    const root = this.root;
    if (!root) return;
    const elements = this.focusables(root);
    const from = this.focused ? elements.indexOf(this.focused) : -1;
    if (from < 0) {
      this.focus(this.defaultOf(root, this.markedDefault(root)));
      return;
    }
    const to = nextFocus(
      elements.map((e) => e.getBoundingClientRect()),
      from,
      direction,
    );
    if (to >= 0) this.focus(elements[to]);
  }

  private stepSlider(input: HTMLInputElement, sign: 1 | -1): void {
    const step = Number(input.step) || 1;
    const min = Number(input.min);
    const max = Number(input.max);
    const value = Number(input.value);
    // Rounded to the step, so that ten steps of 0.1 give 1, not 0.9999999.
    const next = Math.round((value + sign * step) / step) * step;
    const clamped = Math.min(max, Math.max(min, Number(next.toFixed(6))));
    if (clamped === value) return;
    input.value = String(clamped);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }

  private focus(element: HTMLElement | null): void {
    this.setFocused(element);
    if (!element || !this.root) return;
    this.memory.set(this.root, { element, view: this.lastDefault });
    this.scrollToShow(element);
  }

  private setFocused(element: HTMLElement | null): void {
    if (element === this.focused) return;
    this.focused?.classList.remove('pad-focused');
    this.focused = element;
    element?.classList.add('pad-focused');
    // The inventory's info line follows the controller's focus (Phase 9 part E1).
    element?.dispatchEvent(new CustomEvent('padfocus', { bubbles: true }));
  }

  /** Scrolls the element's scroll container just far enough to show it. */
  private scrollToShow(element: HTMLElement): void {
    const root = this.root;
    if (!root) return;
    const scroller = scrollerOf(element, root);
    const box = scroller.getBoundingClientRect();
    const rect = element.getBoundingClientRect();
    const margin = FRAME_GAP + 4;
    // On a short screen the hint bar lies over the end of a list: show the element above it.
    const hints = this.hints.top;
    const bottom =
      hints !== null && hints > box.top + rect.height ? Math.min(box.bottom, hints) : box.bottom;
    if (rect.top - margin < box.top) scroller.scrollTop -= box.top - rect.top + margin;
    else if (rect.bottom + margin > bottom) {
      scroller.scrollTop += rect.bottom + margin - bottom;
    }
  }

  /** Puts the frame over the focused element and the hint bar under the screen. */
  private place(): void {
    const element = this.focused;
    if (!element) {
      this.frameElement.remove();
      this.hints.show(null);
      return;
    }
    const host = this.options.host.getBoundingClientRect();
    const rect = element.getBoundingClientRect();
    this.lastRect = { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom };
    const style = this.frameElement.style;
    const left = `${rect.left - host.left - FRAME_GAP}px`;
    const top = `${rect.top - host.top - FRAME_GAP}px`;
    const width = `${rect.width + 2 * FRAME_GAP}px`;
    const height = `${rect.height + 2 * FRAME_GAP}px`;
    if (style.left !== left) style.left = left;
    if (style.top !== top) style.top = top;
    if (style.width !== width) style.width = width;
    if (style.height !== height) style.height = height;
    if (!this.frameElement.isConnected) this.options.host.appendChild(this.frameElement);
    this.hints.show(this.hintsFor(element));
  }

  private hintsFor(element: HTMLElement): PadHint[] {
    const root = this.root;
    const own = root && this.options.hintsFor?.(root, element);
    if (own) return own;
    const hints: PadHint[] = [{ glyphs: ['A'], text: t({ en: 'Select', de: 'Wählen' }) }];
    const back = root && [...root.querySelectorAll('[data-pad-back]')].some(isFocusable);
    if (back) hints.push({ glyphs: ['B'], text: t(BACK) });
    if (isRange(element))
      hints.push({ glyphs: ['dpad-horizontal'], text: t({ en: 'Change', de: 'Ändern' }) });
    return hints;
  }
}
