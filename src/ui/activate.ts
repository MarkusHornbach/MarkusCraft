// Button activation that reports how the button was pressed: by mouse, by finger or by key.
import type { Shown } from '../text/text';

/** How the game is controlled: mouse and keyboard, or the on-screen touch controls. */
export type InputMode = 'mouse' | 'touch';

/**
 * Calls `handler` when the button is activated. `via` tells whether a mouse or a finger
 * did it; null if that is unknown (keyboard). The handler runs inside the user gesture.
 */
export function onActivate(button: HTMLElement, handler: (via: InputMode | null) => void): void {
  // Not every browser reports the pointer type on `click`; remember it from the press.
  let pressedWith = '';
  button.addEventListener('pointerdown', (e) => {
    pressedWith = e.pointerType;
  });
  button.addEventListener('click', (e) => {
    const type = (e as PointerEvent).pointerType || pressedWith;
    pressedWith = '';
    handler(type === 'touch' ? 'touch' : type === 'mouse' ? 'mouse' : null);
  });
}

/**
 * Text reaches the document only through these helpers, and only as `Shown`: a text in the
 * page's language, or one that says it needs none (`raw`, `enOnly`). ESLint forbids the
 * direct ways in `src/ui/` and `src/game/` (Language 1b).
 */
export function setText(node: Node, text: Shown): void {
  node.textContent = text;
}

/** The tooltip. */
export function setTitle(node: HTMLElement, text: Shown): void {
  node.title = text;
}

/** The name a screen reader says. */
export function setLabel(node: Element, text: Shown): void {
  node.setAttribute('aria-label', text);
}

export function setPlaceholder(node: HTMLInputElement, text: Shown): void {
  node.placeholder = text;
}

export function element<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  text?: Shown,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.className = className;
  if (text !== undefined) setText(node, text);
  return node;
}

export function button(className: string, text: Shown): HTMLButtonElement {
  const node = element('button', className, text);
  node.type = 'button';
  return node;
}
