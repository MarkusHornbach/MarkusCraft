// The strikes of one creature tick: a pooled out-list the sim's owner hands to the session.

/** A slam that hit: the owner passes it to the session's `damage` (cause `creature`). */
export interface Strike {
  /** Creature id. */
  creature: number;
  /** Player id (`PlayerPoint.id`). */
  player: number;
  damage: number;
}

/** Strikes kept per tick at most; more slams in one tick than this are not possible. */
const STRIKE_POOL = 32;

/**
 * The strikes of the sim's last tick. The sim clears it at the start of each tick and
 * fills it; its owner (`CreatureShell`, the bot, 9D2's `HostCreatures`) reads `items[0 ..
 * count − 1]` after the tick. Never allocates after construction.
 */
export class StrikeList {
  readonly items: Strike[] = [];
  count = 0;

  constructor() {
    for (let i = 0; i < STRIKE_POOL; i++) this.items.push({ creature: 0, player: 0, damage: 0 });
  }

  clear(): void {
    this.count = 0;
  }

  push(creature: number, player: number, damage: number): void {
    if (this.count >= this.items.length) return;
    const s = this.items[this.count++];
    s.creature = creature;
    s.player = player;
    s.damage = damage;
  }
}
