// The writing rule for guidance texts (Guide 1a): short sentences and common words, as a check.
import { PLAIN_SENTENCE_WORDS, PLAIN_WORD_LETTERS } from '../game/config';

/** A sentence is the text between `.`, `!` or `?` (a following space or the end). */
function sentencesOf(text: string): string[] {
  return text.split(/(?<=[.!?])\s+/).filter((s) => s.trim().length > 0);
}

/**
 * The problems of a text under the writing rule, one line each: a sentence of more than
 * `PLAIN_SENTENCE_WORDS` words, and a lower-case word of more than `PLAIN_WORD_LETTERS`
 * letters. Capitalized words are names and pass. An empty list: the text follows the rule.
 */
export function plainTextIssues(text: string): string[] {
  const issues: string[] = [];
  for (const sentence of sentencesOf(text)) {
    const words = sentence.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w));
    if (words.length > PLAIN_SENTENCE_WORDS) {
      issues.push(`sentence of ${words.length} words: "${sentence}"`);
    }
  }
  for (const raw of text.split(/\s+/)) {
    const word = raw.replace(/^[^\p{L}]+|[^\p{L}]+$/gu, '');
    if (word.length > PLAIN_WORD_LETTERS && word === word.toLowerCase()) {
      issues.push(`long word: "${word}"`);
    }
  }
  return issues;
}
