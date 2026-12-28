// Signs of a story (Kit 1c, plan 6.14): texts by cell, the first variant whose condition holds.
import { SIGN_LINE_CHARS, SIGN_LINES_MAX } from '../game/config';
import { Block } from '../world/blocks';
import type { Condition } from './conditions';
import { type StartAt, type StoryLayout, overlayBlockAt, refCell } from './layout';
import type { HelpLines, HelpText } from '../text/text';

/** One text of a sign: shown when `if` holds (absent: always). */
export interface SignVariant {
  readonly if?: Condition;
  readonly lines: HelpLines;
}

/**
 * A story's sign: the sign block at `at` (a cell, or a marker whose lowest cell it is) shows
 * the first variant whose condition holds; reading it sets `sets`.
 */
export interface StorySign {
  readonly id: string;
  readonly at: StartAt;
  readonly title?: HelpText;
  readonly texts: readonly SignVariant[];
  readonly sets?: readonly string[];
}

/** What the sign panel shows: a title (null: the block's name) and the lines. */
export interface SignView {
  readonly id: string;
  readonly title: HelpText | null;
  readonly lines: HelpLines;
  /** Trial 1f: a slate's second page, "The newest word"; absent: the sign has one page. */
  readonly newest?: HelpLines;
}

/** A text broken into a sign's lines, at spaces. */
export function linesOf(text: string): readonly string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(' ')) {
    const longer = line === '' ? word : `${line} ${word}`;
    if (longer.length > SIGN_LINE_CHARS) {
      lines.push(line);
      line = word;
    } else line = longer;
  }
  lines.push(line);
  if (lines.length > SIGN_LINES_MAX) throw new Error(`too long for a sign: "${text}"`);
  return lines;
}

/** The text of a sign block without a story entry. */
export const SIGN_NOTHING: HelpLines = {
  en: ['Nothing is written here.'],
  de: ['Hier steht nichts.'],
};

/** A sign's cell, or null for an unknown marker (`checkStory` refuses it). */
export function signCell(
  sign: StorySign,
  layout: StoryLayout,
): readonly [number, number, number] | null {
  return refCell(sign.at, layout);
}

/** The signs of a story by cell (`x,y,z`); a later sign on the same cell is ignored. */
export class SignIndex {
  private readonly byCell = new Map<string, StorySign>();
  /** Trial 1f: the signs that are slates (their block says so). */
  private readonly slates = new Set<StorySign>();

  constructor(
    /** Every sign of the story, in story order (Story rooms a: the host's `blockAt` cells). */
    readonly list: readonly StorySign[],
    layout: StoryLayout,
    /** Trial 1f: the second page of every slate (`Story.newest`); empty: slates have one page. */
    private readonly newest: readonly SignVariant[] = [],
  ) {
    const signs = list;
    for (const sign of signs) {
      const cell = signCell(sign, layout);
      if (!cell) continue;
      const key = `${cell[0]},${cell[1]},${cell[2]}`;
      if (!this.byCell.has(key)) this.byCell.set(key, sign);
      if (overlayBlockAt(layout, ...cell) === Block.SLATE) this.slates.add(sign);
    }
  }

  /** The sign whose cell is (x, y, z), or null. */
  signAt(x: number, y: number, z: number): StorySign | null {
    return this.byCell.get(`${x},${y},${z}`) ?? null;
  }

  /**
   * Trial 1f: the second page of a slate: the index of the first newest word that holds (a
   * room's `result.newest`, Story 3 H1); null for any other sign.
   */
  newestIndex(sign: StorySign, holds: (rule: Condition) => boolean): number | null {
    if (!this.slates.has(sign)) return null;
    const index = this.newest.findIndex((t) => t.if === undefined || holds(t.if));
    return index < 0 ? null : index;
  }

  /**
   * A sign's view with the newest word of that index as its second page; null: as it is. A slate whose own
   * text is that word (the same lines, not a copy) has one page.
   */
  withNewest(view: SignView, index: number | null): SignView {
    const word = index === null ? undefined : this.newest[index];
    return word && word.lines !== view.lines ? { ...view, newest: word.lines } : view;
  }
}

/**
 * Story rooms a: the index of the first variant whose condition holds (evaluated by
 * `holds`), −1 when none does.
 */
export function signVariant(sign: StorySign, holds: (rule: Condition) => boolean): number {
  return sign.texts.findIndex((t) => t.if === undefined || holds(t.if));
}

/**
 * Story rooms a: what the panel shows for a variant index (the room's `result.sign`); −1 or
 * an index the sign does not have shows `SIGN_NOTHING`.
 */
export function signView(sign: StorySign, index: number): SignView {
  const variant = index >= 0 ? sign.texts[index] : undefined;
  return {
    id: sign.id,
    title: sign.title ?? null,
    lines: variant ? variant.lines : SIGN_NOTHING,
  };
}

/**
 * The sign's text now: the first variant whose condition holds, evaluated by `holds`; a
 * sign none of whose variants holds shows `SIGN_NOTHING`.
 */
export function signText(sign: StorySign, holds: (rule: Condition) => boolean): SignView {
  return signView(sign, signVariant(sign, holds));
}
