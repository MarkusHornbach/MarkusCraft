// Guidance texts of a book (Guide 1a): the limits every intro, description, hint and ending obeys.

// eslint-disable-next-line no-control-regex
const CONTROL = /[\u0000-\u001f\u007f-\u009f\u2028\u2029]/;

/** Why a guidance text is refused (blank, a control character, too long), or null if it is fine. */
export function guideTextProblem(text: unknown, max: number): string | null {
  if (typeof text !== 'string') return 'is not a text';
  if (text.trim().length === 0) return 'is blank';
  if (CONTROL.test(text)) return 'has a control character or line break';
  if (text.length > max) return `is ${text.length} characters (at most ${max})`;
  return null;
}

/** The text up to and including the first `.`, `!` or `?` (the whole text if there is none). */
export function firstSentence(text: string): string {
  const m = /^.*?[.!?](?=\s|$)/.exec(text);
  return m ? m[0] : text;
}
