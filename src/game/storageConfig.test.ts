import { describe, expect, it } from 'vitest';
import { piStorageFrom } from './storageConfig';

describe('piStorageFrom', () => {
  it('is off without the build variable and the parameter', () => {
    expect(piStorageFrom({}, '')).toBeNull();
    expect(piStorageFrom({ piStorage: '0' }, '')).toBeNull();
  });
  it('is on with the build variable 1', () => {
    expect(piStorageFrom({ piStorage: '1' }, '')).toEqual({ site: null });
  });
  it('pistore=1 turns it on and pistore=0 off, winning over the build variable', () => {
    expect(piStorageFrom({}, '?pistore=1')).toEqual({ site: null });
    expect(piStorageFrom({ piStorage: '1' }, '?pistore=0')).toBeNull();
  });
  it('takes pisite only when it matches the site pattern', () => {
    expect(piStorageFrom({}, '?pistore=1&pisite=t-abc1')).toEqual({ site: 't-abc1' });
    expect(piStorageFrom({}, '?pistore=1&pisite=..')).toEqual({ site: null });
    expect(piStorageFrom({}, '?pistore=1&pisite=Big')).toEqual({ site: null });
  });
  it('an invalid pistore value falls back to the build variable', () => {
    expect(piStorageFrom({ piStorage: '1' }, '?pistore=x')).toEqual({ site: null });
    expect(piStorageFrom({}, '?pistore=x')).toBeNull();
  });
});
