// The text helpers of `activate.ts` for the developer tools, which are English only (Language 1).
import * as shown from './activate';
import { enOnly } from '../text/text';

export function element<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  return shown.element(tag, className, text === undefined ? undefined : enOnly(text));
}

export function button(className: string, text: string): HTMLButtonElement {
  return shown.button(className, enOnly(text));
}

export function setText(node: Node, text: string): void {
  shown.setText(node, enOnly(text));
}

export function setTitle(node: HTMLElement, text: string): void {
  shown.setTitle(node, enOnly(text));
}

export function setLabel(node: Element, text: string): void {
  shown.setLabel(node, enOnly(text));
}
