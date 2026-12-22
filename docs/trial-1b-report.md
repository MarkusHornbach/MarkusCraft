# Trial 1b report: the closed fighting ground

Plan: `docs/trial-1-plan.md`, part 1b. Branch `claude/relaxed-wozniak-mvb26k`.

## What was built

- **Closed ground** (`StoryCamp.ground`): the camp's creatures keep to an area, are whole again when no
  player is inside, and are gone for good once all are dead at the same time (`camp.<id>.beaten`,
  `{ campBeaten }`). The yard's plates, stones and door wait for it.
- **A camp's own height** (`StoryCamp.height: 'marker'`).
- **Fight rules:** `rules.toolDamage` (1) and `rules.stuckMs` (4 s), Story 3 only.
- **Duels on the real yard** (`site: 'yard'`, health and rules as parameters), `scripts/duelRun.ts --yard`.
- **The bot** makes a sword, beats the camp, then presses the plates.
- **Lab:** `closed-ground` (new), `trial-yard` (now a pickaxe, stone and wood).
- How it works: `docs/trial-details.md`; how to write it: `docs/story-kit.md`.

## Acceptance criteria

| AC    | Result | Where                                                                                                    |
| ----- | ------ | -------------------------------------------------------------------------------------------------------- |
| AC2.1 | met    | `src/actions/closedGround.test.ts` (200 seeds, 12 s each), `src/creatures/ground.test.ts`                |
| AC2.2 | met    | `closedGround.test.ts`, `e2e/closedGround.spec.ts`                                                       |
| AC2.3 | met    | the same two; the reload in the browser                                                                  |
| AC2.4 | met    | `src/combat/yard.slow.test.ts`, table below                                                              |
| AC2.5 | met    | `closedGround.test.ts` (sword and spear, 20 places each)                                                 |
| AC2.6 | met    | `bands.slow.test.ts` and the tests of `src/enemies`, `src/combat`, `src/hunting` are unchanged and green |

### The yard (seed 1337, 200 fights a row, 22 health, two stumps, careful, no food)

| Weapon       | Deaths | Health lost (median) | Time (median) |
| ------------ | -----: | -------------------: | ------------: |
| Pickaxe      |   98 % |                100 % |        34.4 s |
| Stone sword  |    0 % |                 27 % |         6.3 s |
| Antler spear |    0 % |                 45 % |         8.1 s |

The walls make fights dearer than the plan's open-ground figures (sword 18 %, spear 27 %). With the
adventure's tool damage the pickaxe dies in 34 % here: the story rule makes the difference.

## What is still rough in the yard

1. Death is mild: nothing is lost and the waking place is near (1c).
2. No texts: the well's stone, the hints and the notice for a felled pair are missing (1f).
3. Nothing tells a player that stepping out makes both stumps whole; only the target frame shows it.
4. Tufthops of the natural camp at the start hop about in the yard and on its walls.
5. The health bar still ends at 20; the 22 of the duels come with the levels of 1c.

## Decisions and deviations

- **"Inside"** counts only players who are targets: a dead or Creative player does not hold the ground.
- **Drops come once, with the kill that beats the camp,** for both stumps together (2 heartwood). Else
  a player could fell one, step out and in, and collect heartwood without end.
- **A hit from outside is refused** with the existing reason `reach`, besides the stump's backing off:
  the criterion then holds for every weapon and in a room with delay.
- **`toolDamage` counts for hostile species only;** a pickaxe still hits an animal for 2.
- **`stuckMs` also changes what "cannot reach" means** where it is set: too high for a slam counts, and a
  hit does not restart the clock. Else a player on two blocks could strike for ever.
- **The duel's player avoids walls.** The first version ran its dodges into them and died in every pickaxe fight,
  which said more about the simulator than about the yard.
- **The bot always makes a stone sword**, the first weapon of its recipes, and brings no food.
- **The story's version is 2:** a world begun with 1a opens with the usual "updated" notice. An opened
  door stays open; its stumps stand again until they are beaten.
- **`trial-yard` has no weapon and no food**, as the plan says: the player has to find out that the pickaxe loses.
- **The tufthops stay:** natural camps are on by the plan (section 2); no part names the yard as free of them.

## Changed expectations of existing tests

- Trial 1a's own: `works.test.ts` (the list of rules), `plates.test.ts` and `e2e/plates.spec.ts` (the yard's
  camp is beaten first), `story.slow.test.ts` (one check more: the camp).
- Lists that pin a content: `story.test.ts` (the trial's version), `pipeline.test.ts` (one more file that names a health).
- Nothing of the Adventure, Story 1 or Story 2.

## The nightly at the start

The issue was for an older commit, so `nightly.yml` was dispatched on `main` (`913fa06`, run 51062087471): suite,
coverage, brakes and perf green. In quarantine `e2e/mpMenus.spec.ts` AC7.14 failed once more (a wait of
120 s ran out); it stays there, 1c looks for its cause.

## Feel values chosen as constants

`STORY3_TOOL_DAMAGE` 1, `STORY3_STUCK_MS` 4000 (both from the plan), `GROUND_BACK_OFF` 5.

## What a room will need

- The ground, the flag and the rules already run on the host for every member (`storyNet.test.ts`): one
  player inside is enough to keep the ground closed, and the flag reaches everyone.
- The two heartwood go to whoever strikes last; a room may want to share them.
- The host still sets no appearing blocks (`docs/trial-1a-report.md`), so the stones stay dark there.

## Known issues

- A stump that gave up on a player on a pillar notices them again after its walk back: a cycle of coming
  and healing. A strong weapon can still kill within the 4 s.

## Suggestions for 1c

- Run `scripts/duelRun.ts --yard` again once health grows with the level and death costs something.
- Decide whether named places should be free of natural animal camps (the tufthops above).

## For the Pi side

Nothing: no change of the storage protocol, the save format or the build variables.
