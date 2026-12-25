# Radar: details moved out of `src/radar/CLAUDE.md`

How some things in `src/radar/` work inside.

## Camps and guarded chests

**Camps and guarded chests** (Phase 9 part E1, generator 4, with chests): `PlaceIndex`
adds to a region, after the generator's places, the Snarlstump camps whose centre lies in
it (`CampPlanner.hostile`, never guard camps), kind `camp` ("Camp", a dark disc with a red
claw), at one above the surface of the centre; permanent, no probe. A chest is `guarded`
where `GuardGrid.campAt` finds a guard camp for its column: the chest symbol with a red
frame, and the legend's Chest row reads "Guarded chest" when the nearest is one. The flag
travels in the scan's `TopList` without allocations (`RadarEntry.guarded`).

## Selection and hints

Per layer the N nearest veins by 3D distance from the feet cell to the vein's nearest
counting cell, whose horizontal distance is at most the ore radius (Map 1a: the larger
zoom shown, at most `MAP_ORE_RANGE` 96); order: d², then `dy`, `dx`, `dz`. N is 8 for the
scan; each view then takes its own limit within the layer's range at its zoom
(`viewScan`). A layer with none in range gets `beyond`: the direction and 3D distance of
its nearest counting cell up to `RADAR_FAR_RADIUS` (96), else nothing. The scan walks ore cell columns and place regions in square rings outward and
skips one that cannot change the layer's result (exact: `scan.test.ts` compares a walk
over everything in reach). Places follow the
same rule with their own numbers: `RADAR_MAP_PLACES` (6) per kind, reach the larger zoom,
`beyond` up to `RADAR_PLACE_FAR_RADIUS` (192) or the zoom. Hints relative to the feet: 3D
distance over 24 none; 12–24 coarse (`up`, `level` within ±3, `down`; "↑", "=", "↓"); up
to 12 the exact difference ("5↓", "2↑", "=" at 0). The Map tab's legend says "Coal · 7
blocks · 2 below", "Iron · 70 blocks · far", "Iron · none within 96".
