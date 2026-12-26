// Every text of a story that a player reads, with its place and limits, and the check of the German side (Language 1c).
import {
  GUIDE_ABOUT_MAX,
  GUIDE_HINT_MAX,
  GUIDE_LONG_MAX,
  GUIDE_NOTICE_MAX,
  SIGN_LINE_CHARS,
  SIGN_LINES_MAX,
  SIGN_TEXT_MAX,
  SIGN_TITLE_MAX,
  STORY_BLURB_MAX,
  STORY_SAY_MAX,
  STORY_STOP_NAME_MAX,
  STORY_TITLE_MAX_DE,
  WORLD_NAME_MAX,
  germanMax,
} from '../game/config';
import { SIDES, farSpots } from '../health/rest';
import { firstSentence, guideTextProblem } from '../progress/guideText';
import { type HelpLines, type HelpText, type Text } from '../text/text';
import type { SignVariant } from './signs';
import type { Story } from './story';

export interface StoryText {
  /** "sign gate-slate text 0", "task 1000 hint 2", … */
  readonly where: string;
  readonly text: Text;
  /** A sign's text (its `text` is the lines joined). */
  readonly lines?: HelpLines;
  /** At most this many characters in German. */
  readonly maxDe: number;
  /** A description: its first sentence is also a notice. */
  readonly notice?: true;
}

/** A sign's text as one string per language. */
function joined(lines: HelpLines): HelpText {
  const text: HelpText = { en: lines.en.join(' '), de: lines.de.join(' ') };
  return lines.enOnly ? { ...text, enOnly: true } : text;
}

/** Name, blurb, signs, the newest words, notices, the body rules' words and the whole book. */
export function storyTexts(story: Story): StoryText[] {
  const out: StoryText[] = [];
  const add = (where: string, text: Text | undefined, maxDe: number): void => {
    if (text !== undefined) out.push({ where, text, maxDe });
  };
  const addLines = (where: string, { lines }: SignVariant): void => {
    out.push({ where, text: joined(lines), lines, maxDe: germanMax(SIGN_TEXT_MAX) });
  };
  // A story world is named after its story, so the name may not grow.
  add('name', story.name, WORLD_NAME_MAX);
  add('blurb', story.blurb, germanMax(STORY_BLURB_MAX));
  for (const sign of story.signs ?? []) {
    add(`sign ${sign.id} title`, sign.title, SIGN_TITLE_MAX);
    sign.texts.forEach((v, i) => addLines(`sign ${sign.id} text ${i}`, v));
  }
  (story.newest ?? []).forEach((v, i) => addLines(`newest word ${i}`, v));
  const say = germanMax(STORY_SAY_MAX);
  for (const trigger of story.triggers) add(`trigger ${trigger.id} say`, trigger.say, say);
  for (const lock of story.locks ?? [])
    lock.answers.forEach((a, i) => add(`lock ${lock.id} answer ${i}`, a.say, say));
  for (const stop of story.fireRoad?.stops ?? [])
    add(`fire road stop ${stop.id}`, stop.name, STORY_STOP_NAME_MAX);
  add('fire road ended', story.fireRoad?.ended?.say, say);
  const { fire, death } = story.rules ?? {};
  add('rules fire hint', fire?.hint, say);
  add('rules fire first piece', fire?.firstPiece, say);
  add('rules fire wake', fire?.wake, say);
  add('rules fire near', fire?.near?.say, say);
  add('rules death food', death?.says.food, say);
  add('rules death plain', death?.says.plain, say);
  add('rules death foodFirst', death?.says.foodFirst, say);
  add('rules death atFire', death?.says.atFire, say);
  for (const row of story.rules?.lessons ?? []) {
    for (const line of row.lines) add(`rules lesson ${line.id}`, line.text, say);
  }
  const sleep = story.rules?.sleep;
  add('rules sleep part', sleep?.says.part, say);
  add('rules sleep full', sleep?.says.full, say);
  add('rules sleep dark', sleep?.says.dark, say);
  add('rules sleep midnight', sleep?.says.midnight, say);
  add('rules sleep cold', sleep?.says.cold, say);
  add('rules sleep danger', sleep?.says.danger, say);
  add('rules sleep day', sleep?.says.day, say);
  const at = sleep?.says.darkAt;
  for (const side of at ? SIDES : [])
    for (const spot of farSpots(side))
      add(
        `rules sleep darkAt ${side} ${spot.level ?? 'level'}`,
        at && { en: at.en(spot), de: at.de(spot) },
        say,
      );
  for (const chapter of story.book.chapters) {
    add(`chapter ${chapter.id} title`, chapter.title, STORY_TITLE_MAX_DE);
    add(`chapter ${chapter.id} intro`, chapter.intro, germanMax(GUIDE_LONG_MAX));
  }
  for (const task of story.book.tasks) {
    add(`task ${task.id} label`, task.label, STORY_TITLE_MAX_DE);
    if (task.about) {
      const maxDe = germanMax(GUIDE_ABOUT_MAX);
      out.push({ where: `task ${task.id} about`, text: task.about, maxDe, notice: true });
    }
    (task.hints ?? []).forEach((hint, i) =>
      add(`task ${task.id} hint ${i + 1}`, hint, germanMax(GUIDE_HINT_MAX)),
    );
  }
  add('ending', story.book.ending, germanMax(GUIDE_LONG_MAX));
  return out;
}

/** What is wrong with a story's German texts: missing, blank, too long. A listed story has none. */
export function germanProblems(story: Story): string[] {
  const errors: string[] = [];
  for (const { where, text, lines, maxDe, notice } of storyTexts(story)) {
    const bad = (problem: string): number => errors.push(`${where}: German ${problem}`);
    if (text.enOnly) {
      bad('is missing (English only)');
      continue;
    }
    const problem = guideTextProblem(text.de, maxDe);
    if (problem) bad(problem);
    else if (notice && firstSentence(text.de).length > germanMax(GUIDE_NOTICE_MAX)) {
      bad(`has a first sentence over ${germanMax(GUIDE_NOTICE_MAX)} characters`);
    }
    if (!lines) continue;
    if (lines.de.length > SIGN_LINES_MAX) bad(`has more than ${SIGN_LINES_MAX} lines`);
    if (lines.de.some((line) => line.length > SIGN_LINE_CHARS)) {
      bad(`has a line longer than ${SIGN_LINE_CHARS}`);
    }
  }
  return errors;
}
