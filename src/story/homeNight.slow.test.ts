// Story 3 H3, AC3.7: ten whole nights outdoors (about 12 s; two of them run in `homeNight.test.ts`).
import { expect, it } from 'vitest';
import { MURKLING_AWAKE_MAX } from '../game/config';
import { nightsOutside } from '../testing/homeNights';

it('AC3.7: ten nights: never on a roof, a tree or in a closed room', () => {
  expect(nightsOutside(10)).toEqual({ wrong: [], creatures: MURKLING_AWAKE_MAX });
}, 120_000);
