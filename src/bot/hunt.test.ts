// The bot's hunting helpers (Phase 9C1 AC6.3): which species drops what, eating when low,
// and the report's "Hunting" section.
import { describe, expect, it } from 'vitest';
import { BOT_MIN_HEALTH } from '../game/config';
import { SpeciesId } from '../creatures/species';
import { Item } from '../items/items';
import { Block } from '../world/blocks';
import { Bot, type BotRun } from './Bot';
import { BOT_EAT_BELOW, eatIfLow, emptyHunting, speciesDropping } from './hunt';
import { formatHunting } from './report';

describe('the bot hunts (Phase 9C1)', () => {
  it('knows which species drops an item', () => {
    expect(speciesDropping(Item.RAW_MEAT)).toBe(SpeciesId.TUFTHOP);
    expect(speciesDropping(Item.TUFT)).toBe(SpeciesId.TUFTHOP);
    expect(speciesDropping(Item.ANTLER)).toBe(SpeciesId.BRAMBLEBUCK);
    expect(speciesDropping(Block.DIRT)).toBeNull();
  });

  it('eats cooked meat below BOT_MIN_HEALTH + 6, not above, not without meat', () => {
    expect(BOT_EAT_BELOW).toBe(BOT_MIN_HEALTH + 6);
    const bot = new Bot(1337, { version: 4, options: { terrain: 'flat', trees: 'few' } });
    const record = bot.session.record;
    const slots = record.slots.slice();
    slots[4] = { item: Item.COOKED_MEAT, count: 2 };
    bot.session.replaceRecord({ ...record, slots, health: BOT_EAT_BELOW });
    eatIfLow(bot);
    expect(bot.hunting.eats).toBe(0);
    bot.session.replaceRecord({ ...bot.session.record, health: BOT_EAT_BELOW - 1 });
    const before = bot.clockMs;
    eatIfLow(bot);
    expect(bot.hunting.eats).toBe(1);
    expect(bot.session.record.health).toBe(BOT_EAT_BELOW - 1 + 6);
    expect(bot.count(Item.COOKED_MEAT)).toBe(1);
    expect(bot.clockMs).toBeGreaterThan(before);
    bot.session.replaceRecord({ ...bot.session.record, health: 5, slots: record.slots });
    eatIfLow(bot);
    expect(bot.hunting.eats).toBe(1);
  });

  it('the Hunting section: kills, hits per kill, give-ups and eats', () => {
    const run = (kills: number, hits: number): Pick<BotRun, 'hunting'> => ({
      hunting: {
        ...emptyHunting(),
        kills,
        hits,
        giveUps: 1,
        eats: 2,
        tasks: [{ task: 22, kills, hits, giveUps: 1 }],
      },
    });
    const text = formatHunting([run(4, 8), run(4, 12), run(0, 0)] as BotRun[]);
    expect(text).toContain(
      'Runs that hunted: 2 of 3; give-ups over all runs: 3; cooked meat eaten: 6.',
    );
    expect(text).toContain('| 22 | 4 | 2.5 | 1 |');
  });
});
