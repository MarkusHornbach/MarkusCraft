// Guards the single pipeline: blocks are only set by the action layer (plan 5.2).
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Files that may call `setBlock`, with the number of calls each may contain.
 * - `src/actions/Session.ts`: the local session applies the result of `applyAction`.
 * - `src/game/Game.ts`: the test API's direct `setBlock` tool, nothing else.
 * - `src/net/HostSession.ts`: the host applies the result of `applyAction` (Phase 6).
 * - `src/net/ClientSession.ts`: a guest applies the blocks the host reports.
 * - `src/net/sideWorld.ts`: the host's lit copy of far chunks follows its world (Story 3 H2).
 * The world loader needs no call: `World.loadEdits` writes its own edit log.
 * Do not extend this list for game or UI code; build an action and submit it instead.
 */
const ALLOWED: Record<string, number> = {
  'src/actions/Session.ts': 1,
  'src/game/Game.ts': 1,
  'src/net/HostSession.ts': 1,
  'src/net/ClientSession.ts': 1,
  'src/net/sideWorld.ts': 1,
};

/** Calls of a method named `setBlock`; definitions (`setBlock(x: number, …`) do not count. */
export function countSetBlockCalls(source: string): number {
  const calls = source.match(/\.setBlock\s*\(/g) ?? [];
  return calls.length;
}

function sourceFiles(dir: string): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) files.push(...sourceFiles(path));
    else if (entry.name.endsWith('.ts') && !entry.name.endsWith('.test.ts')) files.push(path);
  }
  return files;
}

/**
 * The player's items change the same way: only `applyAction` uses the functions that
 * build changed slots, and only the session stores a new record. The two exceptions are
 * the test API tools `give` and `clearInventory` in `Game.ts`, and the lab's dev tools
 * ("Give", "Heal") in `src/game/lab.ts` (Lab 1b), reachable from lab worlds only.
 */
const INVENTORY_CALL =
  /\b(addItems|addItemsInOrder|removeItems|takeItems|takeIngredients|moveSome|moveStack|transferStack|emptySlot|setSlot)\s*\(/g;
const INVENTORY_ALLOWED: Record<string, number> = {
  // `give` adds items for tests.
  'src/game/Game.ts': 1,
  // Lab 1b: "Give" of the dev tools panel, in lab worlds only.
  'src/game/lab.ts': 1,
  // Story 3, second half, B6b: the stores fetched from home before the Hall.
  'src/testing/wholeRun.ts': 1,
};
const REPLACE_RECORD_ALLOWED: Record<string, number> = {
  // `give`, `clearInventory` and `setHealth` (Phase 9 part B1).
  'src/game/Game.ts': 3,
  // Lab 1b: "Give" and "Heal" of the dev tools panel, in lab worlds only.
  'src/game/lab.ts': 2,
  // Story 3 H4: the players of the midnight's measuring.
  'src/testing/homeRun.ts': 1,
  // Story 3, second half, B1: stones for the walk down the Delve.
  'src/testing/delveRun.ts': 1,
  // Story 3 A6: the iron sword forged behind the gallery.
  'src/testing/hallRun.ts': 1,
  // Story 3, second half, B2: who comes for the iron, as the first half left it.
  'src/testing/ironRun.ts': 1,
  // Story 3, second half, B3: who comes home with the sword.
  'src/testing/roadRun.ts': 1,
  // Story 3, second half, B4: who comes to the Tor Gate.
  'src/testing/courtRun.ts': 1,
  // Story 3, second half, B5a: who stands before the Quiet Hall.
  'src/testing/quietHallRun.ts': 1,
  // Story 3, second half, B6a: who stands before the two levers.
  'src/testing/openRun.ts': 1,
  // Story 3, second half, B10: the builder of a saved world, whose stacks never run out.
  'src/testing/builtWorlds.ts': 1,
};

/** Calls of the test tool that replaces the world's task book (`setProgress`). */
const REPLACE_PROGRESS_ALLOWED: Record<string, number> = {
  'src/game/Game.ts': 1,
  // Story 3, second half, B2: the test player who comes for the iron after the first half.
  'src/testing/ironRun.ts': 1,
  // Story 3, second half, B3: who comes home with the sword.
  'src/testing/roadRun.ts': 1,
  // Story 3, second half, B4: who comes to the Tor Gate.
  'src/testing/courtRun.ts': 1,
  // Story 3, second half, B5a: who stands before the Quiet Hall.
  'src/testing/quietHallRun.ts': 1,
  // Story 3, second half, B6a: who stands before the two levers.
  'src/testing/openRun.ts': 1,
};

/** A value given to a record's progress field (`xp: …`), not a type (`xp: number`). */
const RECORD_PROGRESS_FIELD =
  /\b(?:xp|found|crafted)\s*:(?!\s*(?:number|readonly|string|boolean)\b)\s*[^\s]/g;
const RECORD_PROGRESS_ALLOWED: Record<string, number> = {
  // The encoder writes and the decoder reads the fields of stored and received records.
  'src/save/saveFormat.ts': 7,
  // The test world of `progress=all`: the maximum level (`withTestProgress`).
  'src/game/Game.ts': 1,
  // Lab 1a: a scenario's starting record gets the XP of the chapters before its open one.
  'src/scenarios/book.ts': 1,
  'src/scenarios/resolve.ts': 1,
  // Map 1a: the layer tests' context at a given XP (the `level` rule).
  'src/testing/mapContext.ts': 1,
  // Story 3 H4: the players of the midnight's measuring.
  'src/testing/homeStage.ts': 1,
  // Story 3 A6: the points of the measuring hall's one task (task table data).
  'src/testing/plainHall.ts': 1,
  // Story 3, second half, B2: the points and first crafts of the first half's end.
  'src/testing/ironRun.ts': 2,
  // Story 3, second half, B3: who comes home with the sword.
  'src/testing/roadRun.ts': 2,
  // Story 3, second half, B10: what the guests of the saved worlds have found and made.
  'src/testing/savedWorlds.ts': 2,
  // Story 3, second half, B4: who comes to the Tor Gate.
  'src/testing/courtRun.ts': 1,
  // Story 3, second half, B5a: who stands before the Quiet Hall.
  'src/testing/quietHallRun.ts': 1,
  // Story 3, second half, B6a: who stands before the two levers.
  'src/testing/openRun.ts': 1,
};

/** A value given to a record's tracked task (`track: …`), not a type (`track: number`). */
const RECORD_TRACK_FIELD = /\btrack\s*:(?!\s*(?:number|readonly|string|boolean)\b)\s*[^\s]/g;
/** Files outside `src/actions/` that may give `track` a value, with their counts. */
const RECORD_TRACK_ALLOWED: Record<string, number> = {
  // The encoder writes and the decoder reads the field (formats 1–4 and 5).
  'src/save/saveFormat.ts': 4,
  // `getState().progress.track` reads the field for the test API.
  'src/game/Game.ts': 1,
};

/** A value given to a record's health (`health: …`), not a type (`health: number`, `Bar`). */
const RECORD_HEALTH_FIELD =
  /\bhealth\s*:(?!\s*(?:number|readonly|string|boolean|[A-Z][A-Za-z]*)\b)\s*[^\s]/g;
/** Files outside `src/health/` and `src/actions/` that may give `health` a value. */
const RECORD_HEALTH_ALLOWED: Record<string, number> = {
  // The encoder writes the field of stored and sent records.
  'src/save/saveFormat.ts': 1,
  // The test tool `setHealth`, `getState().health` (read) and the F3 row's text (no record);
  // Balance 1a: the fight readout's sample (read).
  'src/game/Game.ts': 4,
  // The URL switch, the F3 row's label and the bot's report (no records).
  'src/game/urlParams.ts': 1,
  'src/ui/DebugOverlay.ts': 1,
  'src/bot/Bot.ts': 1,
  // Phase 9 part C: the species table's creature health (no records); 9D: the tiers';
  // 9E: the Cragkeeper's entry and its tiers; Trial 1d: the Murkling's.
  'src/creatures/species.ts': 5,
  'src/enemies/tiers.ts': 2,
  'src/guards/stats.ts': 3,
  // The test API's creature rows (Phase 9 part C), not a record.
  'src/game/CreatureShell.ts': 2,
  // The action layer's view of a creature's health (no records).
  'src/hunting/simReader.ts': 1,
  // Balance 1a: the fight readout's running fight (its own health, no record).
  'src/combat/readout.ts': 1,
  // Trial 1b: the health the duels on the yard start at, 1g: after a defeat (a dev tool, no game).
  'src/combat/yardRows.ts': 4,
  // Story 3 H12: a test player's readout (its health at midnight), never a record.
  'src/bot/halfPlayer.ts': 2,
  // What the players bring to the Hall, a readout (Story 3 B4b).
  'src/bot/torReport.ts': 1,
  // Polish 3: the target frame's view of a creature (its source and view, no record) and a
  // guest's creature health as told (no record).
  'src/combat/targetFrame.ts': 2,
  'src/net/creatureBuffer.ts': 1,
  // Polish 3: the decoder's health fields of a creature row and of a hit (wire, no record).
  'src/net/protocol.ts': 2,
  // Lab 1a: a scenario's starting health (the registry's data, the resolved record);
  // 9D1's `snarlstumps` is the second entry with one, Balance 1a's `arena` the third,
  // Polish 3's `readout` the fourth; Trial 1c's `fed-fire` and `story-death`.
  'src/scenarios/registry.ts': 10,
  'src/scenarios/resolve.ts': 1,
  // Story 3 H4: the players of the midnight's measuring.
  'src/testing/homeStage.ts': 1,
  // Story 3 A6: the health its players start with; their stock and its means (readouts, no records).
  'src/testing/hallRun.ts': 2,
  // What the pair's guest has in the fire room (Story 3 B4b): a readout.
  'src/testing/halfPair.ts': 1,
  'src/testing/hallBody.ts': 1,
  'src/testing/hallPair.ts': 1,
  'src/testing/hallTables.ts': 1,
  // Story 3, second half, B2: … and those of who comes for the iron.
  'src/testing/ironRun.ts': 1,
  // Story 3, second half, B3: who comes home with the sword.
  'src/testing/roadRun.ts': 2,
  // Story 3, second half, B5a: who stands before the Quiet Hall.
  'src/testing/quietHallRun.ts': 1,
};

function countCalls(pattern: RegExp, skip: (file: string) => boolean): Record<string, number> {
  const found: Record<string, number> = {};
  for (const path of sourceFiles('src')) {
    const file = path.split('\\').join('/');
    if (skip(file)) continue;
    const count = (readFileSync(path, 'utf8').match(pattern) ?? []).length;
    if (count > 0) found[file] = count;
  }
  return found;
}

describe('single pipeline for items (Phase 3 plan 5.2)', () => {
  it('the inventory functions that change slots are called only by the action layer', () => {
    const found = countCalls(
      INVENTORY_CALL,
      (file) =>
        file.startsWith('src/actions/') ||
        file === 'src/items/inventory.ts' ||
        // The recipe table asks what would be left; it stores nothing.
        file === 'src/items/recipes.ts',
    );
    expect(found).toEqual(INVENTORY_ALLOWED);
  });

  it('Lab 1b AC6.9: a record is replaced past the session only by the test API and the dev tools', () => {
    const found = countCalls(/\.replaceRecord\s*\(/g, () => false);
    expect(found).toEqual(REPLACE_RECORD_ALLOWED);
  });

  it('the pattern finds calls and ignores definitions of other names', () => {
    expect('x = addItems(slots, 1, 2); moveStack (a, b, c)'.match(INVENTORY_CALL)?.length).toBe(2);
    expect('function countItems(slots) {} fits(slots, 1, 1)'.match(INVENTORY_CALL)).toBeNull();
  });
});

describe('single pipeline for progress (Phase 8 plan 5.5)', () => {
  it('stepProgress is called only by the sessions', () => {
    const found = countCalls(/\bstepProgress\s*\(/g, (file) => file.startsWith('src/progress/'));
    for (const file of Object.keys(found)) {
      expect(['src/actions/Session.ts', 'src/net/HostSession.ts']).toContain(file);
    }
    expect(found['src/actions/Session.ts']).toBe(1);
  });

  it('the task book is replaced past the session only by the test API', () => {
    expect(countCalls(/\.replaceProgress\s*\(/g, () => false)).toEqual(REPLACE_PROGRESS_ALLOWED);
  });

  it("a record's xp, found and crafted are built only by progress, actions and the test tool", () => {
    const found = countCalls(
      RECORD_PROGRESS_FIELD,
      // Kit 1a: a story's book is task table data like `src/progress/tables.ts`.
      (file) =>
        file.startsWith('src/progress/') ||
        file.startsWith('src/actions/') ||
        file.startsWith('src/story/'),
    );
    expect(found).toEqual(RECORD_PROGRESS_ALLOWED);
  });

  it('the field pattern finds values and ignores types', () => {
    expect('{ ...r, xp: 5, found: [], crafted }'.match(RECORD_PROGRESS_FIELD)?.length).toBe(2);
    expect('readonly xp: number; found: readonly number[]'.match(RECORD_PROGRESS_FIELD)).toBeNull();
  });
});

describe('single pipeline for the tracked task (Polish 2)', () => {
  it("Polish 2 AC1.3: a record's track is built only by actions and the save format", () => {
    const found = countCalls(RECORD_TRACK_FIELD, (file) => file.startsWith('src/actions/'));
    expect(found).toEqual(RECORD_TRACK_ALLOWED);
  });

  it('Polish 2 AC1.3: the pattern finds values and ignores types', () => {
    expect('{ ...r, track: action.task }'.match(RECORD_TRACK_FIELD)?.length).toBe(1);
    expect('{ ...r, track: -1 }'.match(RECORD_TRACK_FIELD)?.length).toBe(1);
    expect('readonly track: number;'.match(RECORD_TRACK_FIELD)).toBeNull();
  });
});

/** A value given to a record's respawn point (`respawn: …`), not a type (`respawn: readonly …`). */
const RECORD_RESPAWN_FIELD = /\brespawn\s*:(?!\s*(?:readonly|number|string|boolean)\b)\s*[^\s]/g;
/** Files outside `src/actions/` that may give `respawn` a value, with their counts. */
const RECORD_RESPAWN_ALLOWED: Record<string, number> = {
  // The encoder writes and the decoder reads the field (the network records too).
  'src/save/saveFormat.ts': 2,
  // Read-only: the radar feed and the test API's state; the lab scenario's start record.
  'src/game/Game.ts': 2,
  'src/game/testApi.ts': 1,
  'src/scenarios/registry.ts': 3,
  'src/scenarios/resolve.ts': 1,
  // Test helper: a player who has rested at its home already.
  'src/testing/homeStage.ts': 1,
  // Story 3, second half, B10: everybody of a saved world bound to a fire on ground that goes.
  'src/testing/savedWorlds.ts': 2,
  // Story 3 A6: the hall's players have rested at its fire.
  'src/testing/hallRun.ts': 1,
};

describe('single pipeline for the respawn point (Camp 1b)', () => {
  it("Camp 1b AC2.2: a record's respawn is built only by actions and the save format", () => {
    const found = countCalls(RECORD_RESPAWN_FIELD, (file) => file.startsWith('src/actions/'));
    expect(found).toEqual(RECORD_RESPAWN_ALLOWED);
  });

  it('Camp 1b AC2.2: the pattern finds values and ignores types', () => {
    expect('{ ...r, respawn: null }'.match(RECORD_RESPAWN_FIELD)?.length).toBe(1);
    expect('{ ...r, respawn: [x, y, z] }'.match(RECORD_RESPAWN_FIELD)?.length).toBe(1);
    expect('readonly respawn: readonly [number]'.match(RECORD_RESPAWN_FIELD)).toBeNull();
  });
});

describe('single pipeline for hits (Phase 9 part C)', () => {
  it('Phase 9C1 AC1.2: the sim applies a hit only when a session accepted it', () => {
    const found = countCalls(/\.applyHit\(/g, (file) => file === 'src/creatures/CreatureSim.ts');
    // Alone `LocalSession`, in a room the host (Phase 9 part C2).
    expect(found).toEqual({ 'src/actions/Session.ts': 1, 'src/net/HostSession.ts': 1 });
  });

  it('Phase 9C1 AC3.2: health is healed only by `heal` in `src/health/`, from `src/actions/`', () => {
    const found = countCalls(/\bheal\(/g, (file) => file.startsWith('src/health/'));
    expect(found).toEqual({ 'src/actions/apply.ts': 1, 'src/actions/storyRunner.ts': 1 });
  });
});

describe('single pipeline for creature damage (Phase 9 part D)', () => {
  it("Phase 9D1 AC3.1: damage with cause 'creature' comes only from the sims' owners", () => {
    const found = countCalls(/cause:\s*'creature'/g, (file) => file.startsWith('src/health/'));
    // The screen alone (`Game.creatureStrike`, which `CreatureShell` calls per strike) and
    // the bot; in rooms 9D2's `HostCreatures` (strikes on every member).
    // Balance 1: the duel simulator (`src/combat/duel.ts`) owns its sim like the bot;
    // Story 3 H4: so does the midnight's (`src/testing/homeStage.ts`); A6: the hall's.
    const allowed = new Set([
      'src/game/Game.ts',
      'src/bot/Bot.ts',
      'src/net/hostCreatures.ts',
      'src/combat/duel.ts',
      'src/testing/homeStage.ts',
      'src/testing/hallRun.ts',
    ]);
    expect(Object.keys(found).filter((file) => !allowed.has(file))).toEqual([]);
    expect(found['src/game/Game.ts']).toBe(1);
    expect(found['src/net/hostCreatures.ts']).toBe(1);
  });
});

describe('single pipeline for health (Phase 9 part B)', () => {
  it("Phase 9B1 AC1.2: a record's health is given a value only in health, actions, the save and setHealth", () => {
    const found = countCalls(
      RECORD_HEALTH_FIELD,
      (file) => file.startsWith('src/health/') || file.startsWith('src/actions/'),
    );
    expect(found).toEqual(RECORD_HEALTH_ALLOWED);
  });

  it('Phase 9B1 AC1.2: the pattern finds values and ignores types', () => {
    expect('{ ...r, health: 5 }'.match(RECORD_HEALTH_FIELD)?.length).toBe(1);
    expect('{ ...r, health: n }'.match(RECORD_HEALTH_FIELD)?.length).toBe(1);
    expect('readonly health: number;'.match(RECORD_HEALTH_FIELD)).toBeNull();
    expect('readonly health: HealthBar;'.match(RECORD_HEALTH_FIELD)).toBeNull();
  });
});

/**
 * Files that may call `setState` (Phase 8 part B3a), with their counts: the same doors as
 * `setBlock`. The local session and the host apply an action's states, a guest the host's.
 */
const SET_STATE_ALLOWED: Record<string, number> = {
  'src/actions/Session.ts': 1,
  'src/net/HostSession.ts': 1,
  'src/net/ClientSession.ts': 1,
};

/** A chest state built from slots: only actions, the state module, the save and a guest. */
const CHEST_BUILT = /kind:\s*'chest',\s*slots\b/g;
const CHEST_BUILT_ALLOWED: Record<string, number> = {
  // The empty chest.
  'src/world/blockState.ts': 1,
  // A guest applies the slots the host reports.
  'src/net/ClientSession.ts': 1,
  // Generator 4's derived loot (Phase 8 part B3b).
  'src/world/loot.ts': 1,
  // Story chests' derived contents (Story 1a), like generator 4's loot.
  'src/story/chests.ts': 1,
  // The filled chests of lab scenarios (Language 1a).
  'src/scenarios/resolve.ts': 1,
};

describe('single pipeline for block state (Phase 8B3a 6.2, 6.3)', () => {
  it('Phase 8B3a AC1.3: setState is called only by the sessions', () => {
    const found = countCalls(
      /\.setState\??\.?\s*\(/g,
      (file) =>
        file.startsWith('src/testing/') ||
        // The signaling's own connection state, not a block's.
        file === 'src/game/peerTransport.ts',
    );
    expect(found).toEqual(SET_STATE_ALLOWED);
  });

  it('Phase 8B3a AC1.3: chest slots change only in src/actions/ (and where states are read)', () => {
    const found = countCalls(CHEST_BUILT, (file) => file.startsWith('src/actions/'));
    expect(found).toEqual(CHEST_BUILT_ALLOWED);
  });

  it('Phase 8B3a AC1.3: the patterns find calls and built chests', () => {
    expect(
      'world.setState(1, 2, 3, s); w.setState?.(1, 2, 3, null)'.match(/\.setState\??\.?\s*\(/g)
        ?.length,
    ).toBe(2);
    expect('  setState(x: number): boolean {'.match(/\.setState\??\.?\s*\(/g)).toBeNull();
    expect("{ kind: 'chest', slots: next }".match(CHEST_BUILT)?.length).toBe(1);
    expect('x = transferStack(a, 1, b, 2)'.match(INVENTORY_CALL)?.length).toBe(1);
  });
});

describe('single pipeline (Phase 3 AC2.6)', () => {
  it('counts calls, not definitions', () => {
    expect(countSetBlockCalls('world.setBlock(1, 2, 3, 4);')).toBe(1);
    expect(countSetBlockCalls('this.host.world.setBlock (x, y, z, id)')).toBe(1);
    expect(countSetBlockCalls('  setBlock(x: number): boolean {')).toBe(0);
    expect(countSetBlockCalls('setBlock: (x, y, z, id) => this.testSetBlock(x, y, z, id),')).toBe(
      0,
    );
  });

  it('World.setBlock is called only by the sessions and the test API', () => {
    const found: Record<string, number> = {};
    for (const path of sourceFiles('src')) {
      const file = path.split('\\').join('/');
      // Helpers of unit tests build their scenes directly, as the tests themselves do.
      if (file.startsWith('src/testing/')) continue;
      const count = countSetBlockCalls(readFileSync(path, 'utf8'));
      if (count > 0) found[file] = count;
    }
    expect(found).toEqual(ALLOWED);
  });

  it('Phase 4 AC2.9: stored light is written only by the world and its light functions', () => {
    // An assignment to a chunk's `light`, or a call of the functions that change it.
    const writes = /\.light\s*=[^=]|\b(updateLight|lightChunk)\s*\(/g;
    const found = countCalls(writes, (file) => file.startsWith('src/testing/'));
    expect(Object.keys(found).sort()).toEqual([
      'src/world/World.ts',
      'src/world/light/lightChunk.ts',
      'src/world/light/lightUpdate.ts',
    ]);
  });
});

describe('single pipeline for flags (Kit 1a AC1.8)', () => {
  it('Kit 1a AC1.8 flags change only through stepStory in the story runner and the flag door', () => {
    // `stepStory` and `applyFlags` build changed flag sets: only the story runner calls them
    // (Story rooms a: one runner for the local session and the host). `applyFlags` serves a
    // sign read's `sets` and the flag door.
    const story = countCalls(/\b(stepStory|applyFlags)\s*\(/g, (f) => f.startsWith('src/story/'));
    expect(story).toEqual({ 'src/actions/storyRunner.ts': 2 });
    // The session's flag door is opened only by the lab's dev tools (and by the test player of
    // Story 3's fire road, who begins after the first half).
    const doors = [
      'src/game/lab.ts',
      ...['courtRun', 'openRun', 'quietHallRun', 'roadRun'].map((f) => `src/testing/${f}.ts`),
    ];
    const door = countCalls(/\.changeFlags\s*\(/g, () => false);
    for (const file of Object.keys(door)) expect(doors).toContain(file);
    // Flag sets are not built by hand from stored lists outside the story code, the save
    // format and the session.
    const loads = countCalls(/\bloadedState\s*\(/g, (f) => f.startsWith('src/story/'));
    expect(loads).toEqual({ 'src/actions/storyRunner.ts': 1 });
  });

  it('Story rooms a 6.1: the story runner is built only by the sessions', () => {
    const built = countCalls(/\bnew StoryRunner\s*\(/g, () => false);
    for (const file of Object.keys(built)) {
      expect(['src/actions/Session.ts', 'src/net/HostSession.ts']).toContain(file);
    }
    expect(built['src/actions/Session.ts']).toBe(1);
  });
});

describe('single pipeline for signs (Kit 1c)', () => {
  it('Kit 1c: the text and flags of a sign come only from the local session', () => {
    // `signVariant` (and `signText` over it) choose a sign's variant: the story runner alone,
    // after an accepted `read` (Story rooms a: for the local session and the host).
    const texts = countCalls(/\b(signText|signVariant)\s*\(/g, (f) => f.startsWith('src/story/'));
    expect(texts).toEqual({ 'src/actions/storyRunner.ts': 1 });
    // `read` is submitted as an action, never applied by hand: `readSign` (its definition
    // and its one call) lives in the session alone.
    const reads = countCalls(/\breadSign\s*\(/g, () => false);
    expect(reads).toEqual({ 'src/actions/Session.ts': 2 });
  });
});

describe('single pipeline for protection (Kit 1b)', () => {
  it('Kit 1b: an action context gets protectedAt only from the local session', () => {
    // `protectedAt:` builds the context's protection; `applyAction` only reads it.
    const built = countCalls(/\bprotectedAt\s*:/g, () => false);
    for (const file of Object.keys(built)) {
      expect(['src/actions/Session.ts', 'src/net/HostSession.ts']).toContain(file);
    }
    expect(built['src/actions/Session.ts']).toBe(1);
    // The protection's evaluation over areas lives in the story runner (Story rooms a), asked
    // for by the sessions alone (the bot and the HUD ask a session).
    const asked = countCalls(/\bzones\.protectedAt\s*\(/g, () => false);
    expect(asked).toEqual({ 'src/actions/storyRunner.ts': 1 });
  });
});

describe('single pipeline for hints (Guide 1a)', () => {
  it('Guide 1a: guide. flags are named only by the hint helpers and written only by the story runner', () => {
    const literal = countCalls(/guide\.hint/g, () => false);
    expect(literal).toEqual({ 'src/progress/guide.ts': 1 });
    // The flag of a level is built by `hintFlag`; the runner's `openHint` is its one writer.
    // (Story 2's start-sign chain has a `hintFlag` of its own; Guide 1c removes it.)
    const flagNames = countCalls(/\bhintFlag\s*\(/g, (f) => f.startsWith('src/story/story2/'));
    expect(Object.keys(flagNames).sort()).toEqual([
      'src/actions/storyRunner.ts',
      'src/progress/guide.ts',
    ]);
    const opened = countCalls(/\.openHint\s*\(/g, () => false);
    expect(opened).toEqual({ 'src/actions/Session.ts': 2, 'src/net/HostSession.ts': 1 });
  });
});
