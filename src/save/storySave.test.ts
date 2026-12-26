// Kit 1a AC1.5: save format 8, the world's story and flags.
import { describe, expect, it } from 'vitest';
import { SAVE_FORMAT_VERSION } from '../game/config';
import { sampleMeta } from '../testing/sampleWorld';
import { KIT_FLAGS } from '../story/testStories';
import { decodeMeta, encodeMeta, metaGen, type WorldMeta } from './saveFormat';

const throughJson = (v: unknown): unknown => JSON.parse(JSON.stringify(v));

function storyMeta(patch: Partial<WorldMeta> = {}): WorldMeta {
  return sampleMeta({
    mode: 'gathering',
    seed: KIT_FLAGS.seed,
    generatorVersion: 5,
    options: null,
    book: 1,
    story: { id: KIT_FLAGS.id, version: KIT_FLAGS.version, base: KIT_FLAGS.base },
    flags: ['a.entered', 'once.got-log'],
    ...patch,
  });
}

describe('format 8 (Kit 1a AC1.5)', () => {
  it('Kit 1a AC1.5 round trip of story and flags', () => {
    expect(SAVE_FORMAT_VERSION).toBe(10);
    const meta = storyMeta();
    const record = throughJson(encodeMeta(meta)) as Record<string, unknown>;
    expect(record.story).toEqual({ id: 'kit-flags', version: 1, base: KIT_FLAGS.base });
    expect(record.flags).toEqual(['a.entered', 'once.got-log']);
    expect('options' in record).toBe(false);
    expect(decodeMeta(record)).toEqual({ ok: true, value: meta });
    expect(metaGen(meta)).toEqual({ version: 5, story: 'kit-flags', base: KIT_FLAGS.base });
    // A plain world stores story null and its flags (lab worlds and later uses).
    const plain = sampleMeta({ flags: ['x'] });
    expect(decodeMeta(throughJson(encodeMeta(plain)))).toEqual({ ok: true, value: plain });
  });

  it('Kit 1a AC1.5 formats 1–7 load with story null and no flags, written back as 8', () => {
    const current = throughJson(encodeMeta(sampleMeta({ mode: 'gathering' }))) as Record<
      string,
      unknown
    >;
    const { story: _s, flags: _f, ...old } = current;
    const decoded = decodeMeta({ ...old, formatVersion: 7 });
    expect(decoded.ok).toBe(true);
    if (!decoded.ok) return;
    expect(decoded.value.story).toBeNull();
    expect(decoded.value.flags).toEqual([]);
    expect(encodeMeta(decoded.value).formatVersion).toBe(10);
  });

  it('Kit 1a AC1.5 invalid flags make the record damaged', () => {
    const record = throughJson(encodeMeta(storyMeta())) as Record<string, unknown>;
    const bad: unknown[] = [
      undefined,
      null,
      'a',
      ['B'],
      ['b', 'a'],
      ['a', 'a'],
      ['a..b'],
      ['x'.repeat(41)],
      Array.from({ length: 513 }, (_, i) => `f${String(i).padStart(4, '0')}`),
      [1],
    ];
    for (const flags of bad) {
      expect(decodeMeta({ ...record, flags }), JSON.stringify(flags)?.slice(0, 40)).toEqual({
        ok: false,
        error: 'damaged',
      });
    }
    const max = Array.from({ length: 512 }, (_, i) => `f${String(i).padStart(4, '0')}`);
    expect(decodeMeta({ ...record, flags: max }).ok).toBe(true);
  });

  it('Kit 1a AC1.5 an unknown story id is newer; Story 3 A5: a higher story version opens', () => {
    const record = throughJson(encodeMeta(storyMeta())) as Record<string, unknown>;
    const story = record.story as Record<string, unknown>;
    expect(decodeMeta({ ...record, story: { ...story, id: 'later-story' } })).toEqual({
      ok: false,
      error: 'newer',
    });
    const later = decodeMeta({ ...record, story: { ...story, version: 2 } });
    expect(later.ok && later.value.story?.version).toBe(2);
    expect(decodeMeta({ ...record, story: { ...story, id: 'Bad Id' } })).toEqual({
      ok: false,
      error: 'damaged',
    });
    expect(decodeMeta({ ...record, story: { ...story, base: { version: 1 } } })).toEqual({
      ok: false,
      error: 'damaged',
    });
  });

  it('Kit 1a AC1.5 generator 5 without a story, and a story without generator 5, are damaged', () => {
    const record = throughJson(encodeMeta(storyMeta())) as Record<string, unknown>;
    expect(decodeMeta({ ...record, story: null })).toEqual({ ok: false, error: 'damaged' });
    const plain = throughJson(encodeMeta(sampleMeta())) as Record<string, unknown>;
    expect(decodeMeta({ ...plain, story: record.story })).toEqual({ ok: false, error: 'damaged' });
    // An older format never had generator 5; generator 5 never stores options.
    expect(decodeMeta({ ...record, formatVersion: 7 })).toEqual({ ok: false, error: 'damaged' });
    expect(decodeMeta({ ...record, options: KIT_FLAGS.base.options })).toEqual({
      ok: false,
      error: 'damaged',
    });
  });

  it('Kit 1a AC1.5 a story world keeps its book as stored: book 1, never upgraded', () => {
    const meta = storyMeta({ progress: { done: [1000], counts: [] } });
    const decoded = decodeMeta(throughJson(encodeMeta(meta)));
    expect(decoded.ok && decoded.value.book).toBe(1);
    expect(decoded.ok && decoded.value.progress).toEqual({ done: [1000], counts: [] });
  });
});
