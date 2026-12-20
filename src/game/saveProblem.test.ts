import { describe, expect, it } from 'vitest';
import { PiStoreError } from './piStore';
import { TEXT_SAVE_ELSEWHERE, TEXT_SAVE_PI_UNREACHABLE, saveProblem } from './saveProblem';

describe('saveProblem', () => {
  it('is null without a failure', () => {
    expect(saveProblem(null, 'held', 'other')).toBeNull();
    expect(saveProblem(null, null, 'other')).toBeNull();
  });
  it('names a lost lock first', () => {
    const lost = new PiStoreError('elsewhere', 'x');
    expect(saveProblem(lost, 'unreachable', 'other')).toBe(TEXT_SAVE_ELSEWHERE);
    expect(saveProblem(null, 'elsewhere', 'other')).toBe(TEXT_SAVE_ELSEWHERE);
  });
  it('names an unreachable Pi', () => {
    expect(saveProblem(new PiStoreError('unreachable', 'x'), 'held', 'o')).toBe(
      TEXT_SAVE_PI_UNREACHABLE,
    );
    expect(saveProblem(new PiStoreError('server', 'x'), null, 'o')).toBe(TEXT_SAVE_PI_UNREACHABLE);
    expect(saveProblem(null, 'unreachable', 'o')).toBe(TEXT_SAVE_PI_UNREACHABLE);
  });
  it('any other failure gives the other text', () => {
    expect(saveProblem(new Error('quota'), 'held', 'other')).toBe('other');
  });
});
