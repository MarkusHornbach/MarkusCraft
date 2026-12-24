import { describe, expect, it } from 'vitest';
import { CREATURE_CAP } from './config';
import { animalsParam, healthParam, parseParams } from './urlParams';

describe('parseParams', () => {
  const random = () => 123456;
  it('uses defaults without parameters', () => {
    expect(parseParams('', random)).toEqual({
      seed: 123456,
      seedFromUrl: false,
      time: 0.1,
      freeze: false,
      test: false,
      roomClock: 'wall',
      touch: false,
      timeFromUrl: false,
      save: false,
      world: 'Test',
      mode: 'creative',
      testGen: { version: 1 },
      progress: 'all',
      bench: 'off',
      join: null,
      name: null,
      look: null,
      previewGl: true,
      animals: 32,
      radar: false,
      health: true,
      lab: null,
      story: null,
      view: null,
    });
  });
  it('reads the render distance of a test page within its limits', () => {
    const view = (text: string) => parseParams(`?test=1&view=${text}`, random).view;
    expect([view('8'), view('99'), view('0'), view('far')]).toEqual([8, 16, 2, null]);
  });
  it('reads all parameters', () => {
    expect(
      parseParams(
        '?seed=42&time=0.75&freeze=1&test=1&touch=1&save=1&world=%20Second%20&join=ab-cd%20ef&name=Ann&look=3&previewgl=0&radar=1&roomclock=step&view=6',
        random,
      ),
    ).toEqual({
      seed: 42,
      seedFromUrl: true,
      time: 0.75,
      freeze: true,
      test: true,
      roomClock: 'step',
      touch: true,
      timeFromUrl: true,
      save: true,
      world: 'Second',
      mode: 'creative',
      testGen: { version: 1 },
      progress: 'all',
      bench: 'off',
      join: 'ABCDEF',
      name: 'Ann',
      look: 3,
      previewGl: false,
      animals: 0,
      radar: true,
      health: false,
      lab: null,
      story: null,
      view: 6,
    });
  });
  it('radar=1 alone shows the circle in a Creative test world', () => {
    expect(parseParams('?test=1&radar=1', random).radar).toBe(true);
    expect(parseParams('?test=1&radar=yes', random).radar).toBe(false);
  });
  it('Phase 7 5.8: terrain and trees choose generator 2 for the test world', () => {
    expect(parseParams('?test=1', random).testGen).toEqual({ version: 1 });
    // Phase 8: the book of an Adventure test world.
    expect(parseParams('?test=1&progress=fresh', random).progress).toBe('fresh');
    expect(parseParams('?test=1&progress=other', random).progress).toBe('all');
    expect(parseParams('?test=1&terrain=flat&trees=many', random).testGen).toEqual({
      version: 2,
      options: { terrain: 'flat', trees: 'many' },
    });
    // A missing one takes its default.
    expect(parseParams('?terrain=hilly', random).testGen).toEqual({
      version: 2,
      options: { terrain: 'hilly', trees: 'few' },
    });
    expect(parseParams('?trees=none', random).testGen).toEqual({
      version: 2,
      options: { terrain: 'balanced', trees: 'none' },
    });
    // An invalid value is ignored.
    expect(parseParams('?terrain=islands&trees=many', random).testGen).toEqual({
      version: 2,
      options: { terrain: 'balanced', trees: 'many' },
    });
    expect(parseParams('?terrain=Flat&trees=', random).testGen).toEqual({ version: 1 });
  });
  it('Phase 8B2a AC4.2: gen=3 gives generator 3, gen=2 generator 2, nothing generator 1', () => {
    expect(parseParams('?test=1&gen=3&seed=1337', random).testGen).toEqual({
      version: 3,
      options: { terrain: 'balanced', trees: 'few' },
    });
    expect(parseParams('?test=1&gen=3&terrain=hilly&trees=none', random).testGen).toEqual({
      version: 3,
      options: { terrain: 'hilly', trees: 'none' },
    });
    expect(parseParams('?test=1&gen=2', random).testGen).toEqual({
      version: 2,
      options: { terrain: 'balanced', trees: 'few' },
    });
    // Phase 8B3b AC1.1: gen=4 gives generator 4; an unknown version is ignored.
    expect(parseParams('?test=1&gen=4', random).testGen).toEqual({
      version: 4,
      options: { terrain: 'balanced', trees: 'few' },
    });
    expect(parseParams('?test=1&gen=5', random).testGen).toEqual({ version: 1 });
    expect(parseParams('?test=1&gen=1&terrain=flat', random).testGen).toEqual({
      version: 2,
      options: { terrain: 'flat', trees: 'few' },
    });
  });
  it('Phase 6 AC7.3: an invalid join code counts as none', () => {
    expect(parseParams('?join=ABC', random).join).toBeNull();
    expect(parseParams('?join=abcdef', random).join).toBe('ABCDEF');
  });
  it('normalises seeds to unsigned 32-bit and ignores invalid input', () => {
    expect(parseParams('?seed=-1', random).seed).toBe(4294967295);
    expect(parseParams('?seed=4294967297', random).seed).toBe(1);
    expect(parseParams('?seed=abc', random)).toMatchObject({ seed: 123456, seedFromUrl: false });
    expect(parseParams('?seed=1.5', random).seedFromUrl).toBe(false);
    expect(parseParams('?seed=', random).seedFromUrl).toBe(false);
  });
  it('wraps the time into [0, 1) and ignores invalid input', () => {
    expect(parseParams('?time=1.25', random).time).toBeCloseTo(0.25);
    expect(parseParams('?time=-0.25', random).time).toBeCloseTo(0.75);
    expect(parseParams('?time=noon', random).time).toBe(0.1);
    expect(parseParams('?time=', random).time).toBe(0.1);
    expect(parseParams('?freeze=0&test=yes&touch=true', random)).toMatchObject({
      freeze: false,
      test: false,
      roomClock: 'wall',
      touch: false,
    });
  });

  it('Phase 4P: bench opens the performance test, but never in test mode', () => {
    const bench = (search: string): string => parseParams(search, () => 1).bench;
    expect(bench('')).toBe('off');
    expect(bench('?bench=1')).toBe('full');
    expect(bench('?bench=quick')).toBe('quick');
    expect(bench('?bench=sample')).toBe('sample');
    expect(bench('?bench=0')).toBe('off');
    expect(bench('?bench=yes')).toBe('off');
    expect(bench('?bench=1&test=1')).toBe('off');
    expect(bench('?test=1&bench=quick')).toBe('off');
  });

  it('look= is a choice 0–8 or nothing (Phase 6 part D)', () => {
    const look = (v: string): number | null => parseParams(`?look=${v}`, () => 1).look;
    expect(look('0')).toBe(0);
    expect(look('8')).toBe(8);
    for (const v of ['9', '-1', '2.5', 'x', '', '12']) expect(look(v)).toBeNull();
  });
  it('Phase 9B1 AC7.2: health is on without test=1, off with it, and takes on and off', () => {
    expect(parseParams('', random).health).toBe(true);
    expect(parseParams('?test=1', random).health).toBe(false);
    expect(parseParams('?test=1&health=on', random).health).toBe(true);
    expect(parseParams('?health=off', random).health).toBe(false);
    expect(parseParams('?health=%20on%20', random).health).toBe(true);
    for (const junk of ['1', 'yes', 'ON', '']) {
      expect(parseParams(`?health=${junk}`, random).health).toBe(true);
      expect(parseParams(`?test=1&health=${junk}`, random).health).toBe(false);
    }
    expect(healthParam(null, false)).toBe(true);
  });

  it('Phase 9A1 AC6.1: animals is on without test=1, off with it, and takes on, off and 1–64', () => {
    expect(parseParams('', random).animals).toBe(CREATURE_CAP);
    expect(parseParams('?test=1', random).animals).toBe(0);
    expect(parseParams('?test=1&animals=on', random).animals).toBe(CREATURE_CAP);
    expect(parseParams('?animals=off', random).animals).toBe(0);
    expect(parseParams('?test=1&animals=1', random).animals).toBe(1);
    expect(parseParams('?test=1&animals=64', random).animals).toBe(64);
    expect(parseParams('?bench=1', random).animals).toBe(CREATURE_CAP);
    for (const junk of ['0', '65', '-3', '1.5', 'yes', '', ' 7x', '100']) {
      expect(animalsParam(junk, true), junk).toBe(0);
      expect(animalsParam(junk, false), junk).toBe(CREATURE_CAP);
    }
    expect(animalsParam(' 12 ', true)).toBe(12);
    expect(animalsParam(null, false)).toBe(CREATURE_CAP);
  });
});

describe('Lab 1a: the lab parameter', () => {
  const random = () => 123456;
  it('reads the scenario id and leaves it out without the parameter', () => {
    expect(parseParams('', random).lab).toBeNull();
    expect(parseParams('?lab=hunting', random).lab).toBe('hunting');
    expect(parseParams('?lab=%20fall%20', random).lab).toBe('fall');
    expect(parseParams(`?lab=${'x'.repeat(100)}`, random).lab).toHaveLength(64);
  });

  it('turns health and animals on in test mode unless the URL says otherwise', () => {
    const lab = parseParams('?test=1&lab=fall', random);
    expect(lab.health).toBe(true);
    expect(lab.animals).toBe(CREATURE_CAP);
    const off = parseParams('?test=1&lab=fall&health=off&animals=off', random);
    expect(off.health).toBe(false);
    expect(off.animals).toBe(0);
    expect(parseParams('?test=1', random).health).toBe(false);
  });
});

describe('Kit 1a: the story parameter', () => {
  const random = () => 123456;
  it('reads the story id and leaves it out without the parameter', () => {
    expect(parseParams('', random).story).toBeNull();
    expect(parseParams('?test=1&story=kit-flags', random).story).toBe('kit-flags');
    expect(parseParams('?story=%20kit-flags%20', random).story).toBe('kit-flags');
    expect(parseParams(`?story=${'x'.repeat(100)}`, random).story).toHaveLength(64);
  });
});
