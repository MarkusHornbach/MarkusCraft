# Map layers: details moved out of `src/radar/layers/CLAUDE.md`

## Dev tools and the lab

The dev tools' "Map" section (lab worlds, F4; `src/scenarios/devTools.ts`: `DEV_MAP_RINGS`,
`DEV_MAP_FOCUS`, `cycleDevLayer`): "Reveal all", one button per layer cycling Auto, Force,
Hide, "Ring" (Auto, 0–3: overrides the context's ring, the borders and the warning edge),
"Focus" (Auto, None, every layer with a focus rule: coal, iron, the animal camps).
In memory only (`Game.mapDev`), reset with every world load, never used outside lab
worlds. The bench's `radarWide` reveals every layer the same way. The lab scenario `map`
stands at the anchor `mapView` (spawn + `MAP_VIEW_OFFSET` (12, −147), the ground's y,
generator 4), found by `scripts/mapAnchor.ts`: coal and iron within 48, a shaft, a cave
and a chest within 96, a Snarlstump camp, both animal species, the ring-1 border and the
spawn within 192.
