# Lab 1a report – Test lab: scenarios

Plan: `docs/lab-1-plan.md` (part Lab 1a). Branch `claude/funny-pascal-eh5p15` (the
session's branch), started from `main` with the plan merged.

## What was built

- **`src/scenarios/`** (pure core, lint and coverage scope): `Scenario` and its anchors
  (`types.ts`), the registry of five scenarios (`registry.ts`), `resolveScenario`
  (`resolve.ts`: pose, record, book, edit map, camps), the book of a scenario (`book.ts`)
  and `ScenarioBlocks` (`blocks.ts`: generated terrain plus placements, used to resolve and
  to check without a `World`). Rules and how to add a scenario: `src/scenarios/CLAUDE.md`.
- **The setting** `Settings.devTools` ("Developer tools"), stored only once it is on, and
  the **"Test lab"** button on the world menu.
- **The lab screen** `src/ui/LabScreen.ts`: title, "Lab worlds are never saved.", one card
  per registry entry (name, line), "Back"; mouse, touch, controller (first card is the
  default focus; B, Esc and the browser's Back return).
- **Lab worlds** (`src/game/lab.ts`, `Game.loadScenario` / `startScenario` /
  `restartScenario`): an Adventure world in memory from `resolveScenario`, its camps
  placed with `spawnCamp`; never stored (the autosave skips while `Game.lab` is set, no
  world lock). Pause menu: "Test lab: <name>", "Restart scenario", "Back to test lab"; no
  room panel, seed or link.
- **`lab=<id>`** with and without `test=1`; `getState().lab`, `__mc.labScenarios()`.
- **Specs:** `e2e/lab.spec.ts` (AC1.2–AC1.4, AC3.1–AC3.5, AC3.7, AC4.1–AC4.5) and
  `e2e/labTouch.spec.ts` (AC1.3 by controller, AC1.4 touch reference, AC3.6). References
  `lab-screen` (960 × 540) and `lab-screen-touch` (640 × 360), both looked at.

## The five scenarios (feel values chosen within the plan's lines)

All Adventure, seed 1337, generator 4, Balanced, Few trees; offsets relative to the anchor.

| id        | Anchor, stand                         | Placed blocks                                                      | Other choices                                                                    |
| --------- | ------------------------------------- | ------------------------------------------------------------------ | -------------------------------------------------------------------------------- |
| `hunting` | spawn (0, 56, 0), on the surface      | workbench (0, 0, 2), furnace (1, 0, 2)                             | facing +x; Tufthop camp ×4 at +10 x, Bramblebuck ×2 at +16 x (both on grass)     |
| `fall`    | spawn, stand (0, 12, 0)               | stone pillar (0, 0, 0)–(0, 11, 0)                                  | facing +x, where the ground beside the pillar is at the spawn's height (12 drop) |
| `drown`   | spawn, stand (0, −3, 0)               | stone basin (−2, −4, −2)–(2, −1, 2), water (−1, −3, −1)–(1, −1, 1) | feet and head in water on the stone floor                                        |
| `loot`    | lootChest (13, 10, −17)               | none                                                               | facing the chest                                                                 |
| `caves`   | caveMouth, on the surface (37, 62, 9) | none                                                               | facing (+4, −3, +1), down into the entrance; time 0.46                           |

## Acceptance criteria

| AC                 | Where                                                      | Result    |
| ------------------ | ---------------------------------------------------------- | --------- |
| AC1.1              | `src/ui/settings.test.ts`                                  | passes    |
| AC1.2              | `e2e/lab.spec.ts`                                          | passes    |
| AC1.3              | `e2e/lab.spec.ts` (mouse, Esc), `e2e/labTouch.spec.ts` (B) | passes    |
| AC1.4              | references `lab-screen`, `lab-screen-touch`                | looked at |
| AC2.1–AC2.5        | `src/scenarios/registry.test.ts`                           | passes    |
| AC3.1–AC3.5, AC3.7 | `e2e/lab.spec.ts`                                          | passes    |
| AC3.6              | `e2e/labTouch.spec.ts`                                     | passes    |
| AC4.1–AC4.5        | `e2e/lab.spec.ts`                                          | passes    |
| AC5.1–AC5.3        | `npm run check`, `npm run build`, the specs below, docs    | passes    |

## Measured

- `npm test` grows by the registry test (19 tests, about 0.7 s; resolving all five
  scenarios generates the chunks around their anchors).
- Locally (this container, 3 workers, software WebGL) `e2e/lab.spec.ts` with
  `e2e/labTouch.spec.ts` took about 40 s; opening one scenario takes 1–3 s. Within the
  plan's budget (3 minutes for the spec in CI).

## Decisions and deviations

- **"Developer tools" is on the settings page only**, not in a world's pause menu (the
  pause screen shares its settings section). Plan 6.1 says "the last switch of the settings
  page"; in the pause menu of a world the extra row pushed the world section of a
  640 × 360 phone below the screen (`touchLayout.spec.ts` AC3.1), and the switch changes
  only the world menu. So no older layout or the `pause-screen` reference changes, and
  plan 6.1's "switching it off while in a lab world" cannot happen in this build.
- **"Test lab" is also in the form's button row while no world is stored.** The world menu
  shows only the form then (no list view), so the list's row could not be reached on a
  device without worlds. With stored worlds it is in the list's row only, as the plan says.
- **Health and animals in `test=1&lab=`:** done in `urlParams.ts`: their default is on
  when `lab` is given (an explicit `health=off` / `animals=off` still wins). Without
  `test=1` both are on by default anyway, so `Game` needs no lab rule for them.
- **The cave mouth anchor** is `caveSites().entrance.mouth` (the plan wrote
  `caveSites().mouth`). That cell lies two above the carved floor, so `caves` stands on the
  surface there (`onSurface`) and faces into the entrance.
- **`Scenario` got `stand.y` with `onSurface`** (added to the surface height) and `gen`
  allows 2–4 (the plan's type said `4`), so later scenarios can use older generators; the
  test checks the anchor exists for each.
- **The lab world's id** is `lab-<id>` (stored worlds' ids start with digits) and its
  `createdMs`/`playedMs` are 0 (nothing reads them; the meta is never stored).
- **The lab pause menu hides the whole world section** (seed line, link, copy button), as
  for a guest; on touch this also hides its fullscreen button. A card's tap already asks for
  fullscreen.
- **The lab screen has its own classes** (`.lab-screen`, `.lab-heading`, `.lab-note`) with
  the world menu's styles: older specs locate `.world-menu`, `.pause-title` and `.world-note`
  and would have found two.
- **`pipeline.test.ts`** lists `src/scenarios/book.ts`, `resolve.ts` (XP, health) and
  `registry.ts` (health) as places that give a starting record its values, like the test
  world of `progress=all`.
- **AC3.1 without `test=1`** checks the camps after pressing the play button: a paused
  single-player world does not tick its creatures, so the camps wake once it is played.
- **AC4.1** puts the player one block past the pillar's edge (`setPlayer`; a teleport is
  never a fall, the drop from there is) instead of scripting the walk.
- **AC4.3** checks the furnace's cooked-meat recipe before hunting, while the player still
  stands by the furnace.

## Browser specs run in this container

With `MC_CONTAINER_GPU_STALL=1`: `e2e/lab.spec.ts`, `e2e/labTouch.spec.ts`,
`e2e/worldMenu.spec.ts`, `e2e/ui.spec.ts`, `e2e/touchLayout.spec.ts`,
`e2e/gamepadMenus.spec.ts`, `e2e/save.spec.ts`, `e2e/mpMenus.spec.ts`. The new specs are not
in `e2e/shards.json`; the last shard picks them up (`scripts/ci/timings.mjs`).

## Known issues

- None found. A paused lab world opened by `lab=` shows no creatures until it is played
  (single-player pauses the simulation), as any world.

## Hard rule 1

No assets were added; the two new references are screenshots of the game's own menu. The
scenario names and texts are original.

## Suggestions for the next part (Lab 1b)

- The jump targets can reuse `anchorCell` and `lookAt` (`src/scenarios/resolve.ts`).
- The "Developer tools" switch could join the pause menu once the phone layout has room
  (for example in a collapsed section).

## For the Pi side

Nothing to do: no build variables, packages, lazy chunks, save format or protocol change.
