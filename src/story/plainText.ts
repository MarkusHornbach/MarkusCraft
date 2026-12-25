// The writing rule for guidance texts (Guide 1a): short sentences and common words, as a check.
import {
  PLAIN_COMMAS_DE,
  PLAIN_NOUN_LETTERS_DE,
  PLAIN_SENTENCE_WORDS,
  PLAIN_SENTENCE_WORDS_DE,
  PLAIN_WORD_LETTERS,
  PLAIN_WORD_LETTERS_DE,
} from '../game/config';
import type { Language } from '../text/text';

/** A sentence is the text between `.`, `!` or `?` (a following space or the end). */
function sentencesOf(text: string): string[] {
  return text.split(/(?<=[.!?])\s+/).filter((s) => s.trim().length > 0);
}

/**
 * The problems of a text under the writing rule, one line each: a sentence of more than
 * `PLAIN_SENTENCE_WORDS` words, and a lower-case word of more than `PLAIN_WORD_LETTERS`
 * letters. Capitalized words are names and pass. An empty list: the text follows the rule.
 *
 * German has its own, wider limits (German 1: at fifteen words and one comma good German fell to
 * pieces): `PLAIN_SENTENCE_WORDS_DE` words and `PLAIN_COMMAS_DE` commas a sentence, lower-case
 * words up to `PLAIN_WORD_LETTERS_DE` letters. Its nouns are capitalized, so capitalized words have
 * a limit too (`PLAIN_NOUN_LETTERS_DE`, unless a hyphen divides them). The player is "du".
 */
export function plainTextIssues(text: string, language: Language = 'en'): string[] {
  const issues: string[] = [];
  const german = language === 'de';
  const most = german ? PLAIN_SENTENCE_WORDS_DE : PLAIN_SENTENCE_WORDS;
  const letters = german ? PLAIN_WORD_LETTERS_DE : PLAIN_WORD_LETTERS;
  for (const sentence of sentencesOf(text)) {
    const words = sentence.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w));
    if (words.length > most) {
      issues.push(`sentence of ${words.length} words: "${sentence}"`);
    }
    if (!german) continue;
    if (sentence.split(',').length - 1 > PLAIN_COMMAS_DE) {
      issues.push(`more than ${PLAIN_COMMAS_DE} commas: "${sentence}"`);
    }
    // At a sentence's start, also after a colon, "Sie" and "Ihr" may be "they", "she" and "her".
    if (
      words.some(
        (w, i) =>
          i > 0 &&
          !words[i - 1].endsWith(':') &&
          /^[„"(]?(Sie|Ihnen|Ihr(e[mnrs]?)?)(?!\p{L})/u.test(w),
      )
    ) {
      issues.push(`formal address: "${sentence}"`);
    }
  }
  for (const raw of text.split(/\s+/)) {
    const word = raw.replace(/^[^\p{L}]+|[^\p{L}]+$/gu, '');
    const lower = word === word.toLowerCase();
    const longNoun = german && !lower && !word.includes('-') && word.length > PLAIN_NOUN_LETTERS_DE;
    if (longNoun || (lower && word.length > letters)) issues.push(`long word: "${word}"`);
  }
  return issues;
}
