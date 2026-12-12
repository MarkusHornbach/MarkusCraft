// The dev tools' "Zone outlines" (Kit 1b): every story area's boxes as lines, protected ones red.
import * as THREE from 'three';
import type { CellBox } from '../story/areas';

const PROTECTED = new THREE.Color(0xff3020);
const PLAIN = new THREE.Color(0xffffff);

/** A box to outline and whether its area is protected now. */
export interface OutlinedBox {
  readonly box: CellBox;
  readonly protected: boolean;
}

/** The 12 edges of a box as corner index pairs (corner bits: x 1, y 2, z 4). */
const EDGES = [0, 1, 2, 3, 4, 5, 6, 7, 0, 2, 1, 3, 4, 6, 5, 7, 0, 4, 1, 5, 2, 6, 3, 7];

/** One draw call for all boxes; rebuilt only when the list changes. */
export class ZoneOutlines {
  private readonly lines: THREE.LineSegments;
  private key = '';

  constructor(scene: THREE.Scene) {
    this.lines = new THREE.LineSegments(
      new THREE.BufferGeometry(),
      // Drawn through blocks, so a buried box shows too.
      new THREE.LineBasicMaterial({ vertexColors: true, depthTest: false, transparent: true }),
    );
    this.lines.visible = false;
    this.lines.renderOrder = 3;
    this.lines.frustumCulled = false;
    scene.add(this.lines);
  }

  /** The boxes to draw; empty hides the outlines. */
  set(boxes: readonly OutlinedBox[]): void {
    const key = JSON.stringify(boxes);
    if (key === this.key) return;
    this.key = key;
    this.lines.visible = boxes.length > 0;
    const positions = new Float32Array(boxes.length * EDGES.length * 3);
    const colours = new Float32Array(positions.length);
    let i = 0;
    for (const { box, protected: shut } of boxes) {
      const lo = box.from.map((v, a) => Math.min(v, box.to[a]));
      const hi = box.from.map((v, a) => Math.max(v, box.to[a]) + 1);
      const colour = shut ? PROTECTED : PLAIN;
      for (const corner of EDGES) {
        positions[i] = corner & 1 ? hi[0] : lo[0];
        positions[i + 1] = corner & 2 ? hi[1] : lo[1];
        positions[i + 2] = corner & 4 ? hi[2] : lo[2];
        colours[i] = colour.r;
        colours[i + 1] = colour.g;
        colours[i + 2] = colour.b;
        i += 3;
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colours, 3));
    this.lines.geometry.dispose();
    this.lines.geometry = geometry;
  }

  /** Boxes drawn now (the test API). */
  get count(): number {
    return this.lines.visible ? this.lines.geometry.getAttribute('position').count / 24 : 0;
  }
}
