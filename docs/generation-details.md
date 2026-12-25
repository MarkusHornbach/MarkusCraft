# Terrain generators: details moved out of `src/world/generation/CLAUDE.md`

The rules on versions and checksums stay in that file.

## Version 3: carving, ravines and shafts

- **Carve mask** (`CaveCarver`): a cave region (`CAVE_REGION` 64) hashes 0–4 tunnels
  (`CAVE_TUNNELS_MAX`), 70 % entrances; each is a chain of capsules (3-block segments,
  radius 1.8–2.4, floor 0.75 × radius below the axis) rasterized once per region into
  column spans and cached; a chunk's mask (16 × 16 × 128 bits, 512 cached) is the union of
  the spans of every shape whose box touches it, so borders agree in any order. Tunnels
  stay within `CAVE_REACH` (32) of their region (they turn back gradually).
- **Entrances** start on dry land (above the beach, surface ≤ 84) one above the surface
  and descend 0.4–0.55 per block to a hashed 16–30, then run level 3–8 segments; **deep
  tunnels** wander at 10–36 and stay 2 below the stone top. Chambers (3–5 wide ellipsoids,
  floor at the tunnel's floor) at the end and at 1 in 8 joints of the level part.
- **Rules** (a tunnel that breaks one is dropped as a whole, from heights only): no carved
  cell within 2 columns of a column at or below sea level unless 2 or more below its
  bed; y ≤ 2 never carved; no tunnel touches a ravine. **Crossing rule**: a deep tunnel
  touching an entrance's candidate shape is dropped, of two touching entrances the earlier
  (region z, x, index) stays, so an entrance's floor is never cut (the walk check needs
  it). The water rule skips columns whose continent noise is ≥ 0.34 (`continentAt`: c ≥ 0
  means height ≥ 50 for every shape; c changes ≤ `CONTINENT_SLOPE` 0.12 per block).
- **Ravines**: one per 256 × 256 region at 50 %, on dry land: a 64–80 long line, 3–7 wide,
  V-shaped, floor 14–24 where its ends (rising 0.9 per block to the highest ground of the
  line) allow it; dropped near water.
- **Shafts** (`ShaftPlanner`, 7 × 7 footprint): a 3 × 3 well, a log column in its centre,
  a spiral of plank steps (1 down per step, torches every 4) from a collar of planks at the
  footprint's lowest height (a log frame, plank lintel 4 above) to a stone-brick chamber
  (7 × 7 × 3, floor stood on at 10–14, two torches). Sites need dry land, heights within 4
  and no carved cell within one column. Grid: one candidate per 160 × 160 at 70 %; the
  spawn shaft: first fitting site on rings 24–128 (step 4) from the spawn, a hashed angle;
  grid shafts within 48 of it are left out.
