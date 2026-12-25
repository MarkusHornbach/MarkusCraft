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

## The shipped layers

Shipped: coal and
iron (priority 3, limits 4 / 8, range 96, revealed by the radar's feature, focus
`mineTarget`), shaft and cave (priority 2, limits 2 / 6, range the zoom, radar and
generator 3), chest and camp (as the places, generator 4). Map 1b: `animal<id>` per
non-hostile species ("Tufthop camp", priority 2, limits 2 / 8, radar and (chapter 6 or, Polish
5, `huntReached` of its species: any book, story books too), focus `huntSpecies`), `players` (priority 1, limits 3 / 3, `inRoom`), `spawn` (map only, radar),
`borders` (an overlay, no symbols, radar), `target` (priority 0, limits 1 / 1, revealed and
forced by `hasTarget`), `self` (forced always, no legend row). Kit 1b, revealed by
`storyWorld`: `zones` ("Protected areas", map only, an overlay: the boxes protected now as
translucent red rectangles, legend "· 2 boxes") and `marks` ("Story marks", a violet
swallow-tailed banner, limits 2 / 8, rim arrows); both come from the shell (`RadarStep.marks`,
`.zones`; `src/story/templates/CLAUDE.md`).

## Story targets and marks

**Guide 1b:** two target kinds for story worlds (`implicitTarget`): `huntCamp` (the nearest camp of
the task's species, natural or a story camp that holds, `TargetExtras.storyCamps`) and `buildSite`
(the nearest empty socket of the task's site, `TargetExtras.sockets`, never cached). A tracked hunt
without `mapTarget` gets the first; a tracked build task without a task-bound mark the second; the
Adventure has none. `StoryMark.tasks` / `show` (`src/story/mapItems.ts`, `markShown`): a mark shows
while its task is tracked (or open). Details: `docs/story-kit.md`, "Guiding the map and the sites".
