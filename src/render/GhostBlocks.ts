// Ghost blocks (Guide 1b): see-through cubes of a building site's empty sockets, drawn only.
import * as THREE from 'three';
import { GHOST_ALPHA, GHOST_MAX } from '../game/config';
import { BLOCKS } from '../world/blocks';
import { tileUv } from '../world/meshing/atlasLayout';
import { createAtlasTexture } from './materials';
import type { Atlas } from './textures/atlas';

export interface GhostCell {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly block: number;
}

/** Slightly larger than the cell: the ghost never z-fights with a neighbour's face. */
const GROW = 0.003;
// Face corner offsets (x, y, z) and the side each face looks at: +x, -x, +y, -y, +z, -z.
const FACES: {
  n: [number, number, number];
  c: [number, number, number][];
  tile: 'side' | 'top' | 'bottom';
}[] = [
  {
    n: [1, 0, 0],
    tile: 'side',
    c: [
      [1, 0, 1],
      [1, 0, 0],
      [1, 1, 0],
      [1, 1, 1],
    ],
  },
  {
    n: [-1, 0, 0],
    tile: 'side',
    c: [
      [0, 0, 0],
      [0, 0, 1],
      [0, 1, 1],
      [0, 1, 0],
    ],
  },
  {
    n: [0, 1, 0],
    tile: 'top',
    c: [
      [0, 1, 1],
      [1, 1, 1],
      [1, 1, 0],
      [0, 1, 0],
    ],
  },
  {
    n: [0, -1, 0],
    tile: 'bottom',
    c: [
      [0, 0, 0],
      [1, 0, 0],
      [1, 0, 1],
      [0, 0, 1],
    ],
  },
  {
    n: [0, 0, 1],
    tile: 'side',
    c: [
      [0, 0, 1],
      [1, 0, 1],
      [1, 1, 1],
      [0, 1, 1],
    ],
  },
  {
    n: [0, 0, -1],
    tile: 'side',
    c: [
      [1, 0, 0],
      [0, 0, 0],
      [0, 1, 0],
      [1, 1, 0],
    ],
  },
];
const EDGES = [0, 1, 2, 3, 4, 5, 6, 7, 0, 2, 1, 3, 4, 6, 5, 7, 0, 4, 1, 5, 2, 6, 3, 7];

/** One draw call of up to `GHOST_MAX` textured cubes and one of their outlines; no world block. */
export class GhostBlocks {
  private readonly mesh: THREE.Mesh;
  private readonly lines: THREE.LineSegments;
  private key = '';
  private shown: readonly GhostCell[] = [];

  constructor(scene: THREE.Scene, atlas: Atlas) {
    // Fixed brightness (unlit), so a ghost shows at night too; no depth write, so it never hides anything.
    this.mesh = new THREE.Mesh(
      new THREE.BufferGeometry(),
      new THREE.MeshBasicMaterial({
        map: createAtlasTexture(atlas),
        transparent: true,
        opacity: GHOST_ALPHA,
        depthWrite: false,
      }),
    );
    this.mesh.renderOrder = 1;
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.lines = new THREE.LineSegments(
      new THREE.BufferGeometry(),
      new THREE.LineBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.7,
        depthWrite: false,
      }),
    );
    this.lines.renderOrder = 1;
    this.lines.frustumCulled = false;
    this.lines.visible = false;
    scene.add(this.mesh, this.lines);
  }

  /** The cells to draw (at most `GHOST_MAX`); an unchanged list costs nothing. */
  set(cells: readonly GhostCell[]): void {
    const list = cells.slice(0, GHOST_MAX);
    const key = list.map((c) => `${c.x},${c.y},${c.z},${c.block}`).join(';');
    if (key === this.key) return;
    this.key = key;
    this.shown = list;
    this.mesh.visible = this.lines.visible = list.length > 0;
    const positions = new Float32Array(list.length * 24 * 3);
    const uvs = new Float32Array(list.length * 24 * 2);
    const index = new Uint16Array(list.length * 36);
    const edges = new Float32Array(list.length * 24 * 3);
    let p = 0;
    let u = 0;
    let i = 0;
    let e = 0;
    let vertex = 0;
    for (const cell of list) {
      const tiles = BLOCKS[cell.block]?.tiles ?? null;
      for (const face of FACES) {
        const rect = tiles ? tileUv(tiles[face.tile]) : { u0: 0, v0: 0, u1: 0, v1: 0 };
        const uv = [
          [rect.u0, rect.v0],
          [rect.u1, rect.v0],
          [rect.u1, rect.v1],
          [rect.u0, rect.v1],
        ];
        face.c.forEach((corner, k) => {
          positions[p++] = cell.x - GROW + corner[0] * (1 + 2 * GROW);
          positions[p++] = cell.y - GROW + corner[1] * (1 + 2 * GROW);
          positions[p++] = cell.z - GROW + corner[2] * (1 + 2 * GROW);
          uvs[u++] = uv[k][0];
          uvs[u++] = uv[k][1];
        });
        index.set([vertex, vertex + 1, vertex + 2, vertex, vertex + 2, vertex + 3], i);
        i += 6;
        vertex += 4;
      }
      for (const corner of EDGES) {
        edges[e++] = cell.x - GROW + (corner & 1 ? 1 + 2 * GROW : 0);
        edges[e++] = cell.y - GROW + (corner & 2 ? 1 + 2 * GROW : 0);
        edges[e++] = cell.z - GROW + (corner & 4 ? 1 + 2 * GROW : 0);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geometry.setIndex(new THREE.BufferAttribute(index, 1));
    this.mesh.geometry.dispose();
    this.mesh.geometry = geometry;
    const lineGeometry = new THREE.BufferGeometry();
    lineGeometry.setAttribute('position', new THREE.BufferAttribute(edges, 3));
    this.lines.geometry.dispose();
    this.lines.geometry = lineGeometry;
  }

  /** The cells drawn now (the test API). */
  get cells(): readonly GhostCell[] {
    return this.shown;
  }
}
