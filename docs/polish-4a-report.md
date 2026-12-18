# Polish 4a – the night (report)

Plan: `docs/polish-4-plan.md`, part 4a (items 6, 1, 5). Branch `claude/adoring-mayer-sv31ge`.

## What was built

- **Notices on time (item 6).** `src/game/timedNotice.ts` (`TimedNotice`) replaces the raw
  `padNotice` record in `Game`; the notice is reset when a world loads.
- **Held light (item 1).** `src/items/heldLight.ts` (`heldLightLevel`), `src/render/heldLight.ts`
  (uniforms and the shared GLSL), the chunk, creature and figure shaders, `Game.updateHeldLights`,
  the `held` field of `pose` / `poses` (`src/net/`), lab scenario `held-torch`, bench scenario
  `heldTorches`.
- **The asymmetric day (item 5).** `DAY_SECONDS` 720, `NIGHT_SECONDS` 360 in `config.ts`
  (`DAY_LENGTH_SECONDS` is gone); `timeAfter` / `secondsUntil` in `src/world/dayNight.ts`, used by
  `advanceTime`, `HostSession`, `ClientSession`, `Bot` (the story bot's wait bound only needed its
  comment).

## Decisions and deviations

- **Root cause of item 6 (AC1.1).** `Game.nowMs()` is `simSteps × 1000 / 60` and `simSteps` restarts at
  0 when a world loads; `padNotice` (a story `say`, "Protected area", pad hints) kept its old
  `untilMs` across that load, so after a long session the next world showed a notice stamped by the
  earlier clock for as long as that session had run. `e2e/notices.spec.ts` ("a world opened in the
  same page starts without the earlier notice") fails before the fix and passes after it. The other
  candidates were ruled out: a trigger fires once per rising edge (`stepStory`), so a `say` is never
  repeated; an ordinary notice ends on time (first spec of the file). `TimedNotice` stores start and
  duration, so a clock that went back ends a notice even where a reset is forgotten. **Not done:** a
  separate guest spec (`mpStory.spec.ts`); the guest uses the same `Game` code path and clock, and
  no guest-only cause was found.
- **Held light, shader.** `max(vLight, heldLight(world))` in the fragment shader equals taking the
  brighter light before the curve (the curve is monotone), so the vertex shader and the stored
  light are untouched. The normal comes from `dFdx` / `dFdy` of the world position (flat faces).
  The own light sits at the camera, so for it the "faces the light" test never excludes a visible
  face; it matters for other players' lights.
- **AC2.3 not met as written (accepted risk of the plan, section 8).** The shader has no
  occlusion: a floor behind a 1-block wall is lit by the light in front of it. Only surfaces that
  turn away from the light are skipped. No pixel test for it; recorded in `src/render/CLAUDE.md`.
- **AC2.6 (creatures and figures) not measured by pixels.** They use the same GLSL and uniforms as
  the chunks; `e2e/mpHeldTorch.spec.ts` checks the chunks' light from another player's torch.
- **The `held` field is a delta**: `pose` and `poses` carry it only when the level changed (an absent
  field means unchanged; the host keeps a version per member and recipient). Always sending it cost
  4.75 % of the host's traffic, the delta 0.98 %.
- **`heldTorches` sits before `radarWide`, not at the very end:** `radarWide` and `caves` load other
  worlds and must stay last. The suite version is 10; `bench.spec.ts`, `scenarios.test.ts` and
  `BenchRunner.test.ts` pins were updated (27 entries, 13 per block).
- **Pins changed by the new day model:** `e2e/sky.spec.ts` (720 steps now move the clock by 0.5 / 60,
  not 0.01) and `src/net/sessions.test.ts` (60 s = 60 / 1 440). No story data changed; the unit
  suites (ordinary, solo, slow: story bot, goal bot, `check.test.ts`) pass unchanged.
- **AC3.3 (a saved world opens at its stored time):** the load path is unchanged (`this.time =
meta.time`); no new test.

## Feel values (constants in `src/game/config.ts`)

`HELD_LIGHT_DROP` 2 (a torch in hand: 12), `HELD_LIGHTS_MAX` 4, `HELD_LIGHT_HAND_HEIGHT` 1.1,
`DAY_SECONDS` 720, `NIGHT_SECONDS` 360. No device test.

## Measured

- Traffic (`src/net/heldNet.test.ts`, four players, 30 s, 32 creatures, switching torch and stone every
  second): host 8.92 kB/s without, 9.01 kB/s with: +0.088 kB/s (0.98 %). The pinned limits of the 9C2
  measurement (≤ 20 kB/s) hold.
- Pixels (`e2e/heldTorch.spec.ts`): the floor 3 blocks away is more than twice as bright with the torch;
  at 13 blocks the difference is under a tenth of that; at noon none. `verifyLight()` is 0.
- `npm run test:perf` once locally: all green (no hot path of the pure core changed; e.g. `mesh.lit-vs-plain`
  5.08 ms against 5.93, `light.hall` 0.47 ms).
- Frame times on the phone: not measured here (`perf-run` of `heldTorches` is the owner's step; no
  software-WebGL numbers are evidence).

## References

New: `held-torch-night.png` (looked at). `night`, `sky`, `torch`, `light`, `lab`, `labOpen`, `bench`
specs pass against the existing references. The full browser suite runs in CI.

## For the Pi side

The room protocol gains the optional `held` field on `pose` and `poses`, and the day model changes;
host and guests must run the same build (`hello` enforces it). Only the usual deploy is needed. No
new build variable, no save format change.

## Suggestions

Occlusion for the held light (a cheap sample of the stored sky/block light of the cell between
light and fragment) if the wall case matters in play.
