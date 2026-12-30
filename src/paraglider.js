// The paraglider and its pilot. Same conventions as aircraft.js: -Z forward, +Y up, the origin near the
// centre of gravity, `gear` metres above the ground.
import * as THREE from 'three';
import { DS, bake, grid, lambert, rod } from './parts.js';

export const PARA_GEAR = 0.95;
export function buildParaglider() {
  const g = new THREE.Group();
  const colors = [0xf26b1d, 0xf4f1ea, 0x1f5fbf, 0xf4f1ea];
  const R = 6.2, cells = 21, chord = 2.6;
  // the canopy: a curved row of cells, the middle on top; the leading edge a little higher
  for (let i = 0; i < cells; i++) {
    const a = (i / (cells - 1) - 0.5) * 2 * 0.98, half = 0.98 / (cells - 1), c = chord * (1 - 0.3 * a * a), h = 0.34 * (1 - 0.4 * Math.abs(a));
    // one cell: an airfoil whose fabric bulges between the ribs, open at the front
    const cell = new THREE.Mesh(grid((u, v) => {
      const b = a + (u * 2 - 1) * half, t = Math.abs(v * 2 - 1), up = v < 0.5 ? 1 : -1;
      const y = 2.6 * h * (Math.sqrt(1 - t) * 0.0 + (t ** 0.5) * (1 - t)) * (up > 0 ? 0.9 : 0.35) * up + (up > 0 ? 0.05 : 0.02) * Math.sin(Math.PI * u) * (1 - t) * up;
      const r = R + y; return [r * Math.sin(b), 1.4 + r * Math.cos(b), 0.25 + (t - 0.5) * c];
    }, 5, 24), lambert(colors[i % colors.length], DS));
    g.add(cell);
  }
  // lines from the canopy to the two carabiners
  const line = lambert(0x333333);
  for (let i = 0; i < cells; i += 2) {
    const a = (i / (cells - 1) - 0.5) * 2 * 0.98, x = R * Math.sin(a), y = 1.4 + R * Math.cos(a) - 0.15;
    for (const z of [-0.6, 0.7]) g.add(rod([x, y, z], [Math.sign(x || 1) * 0.22, 0.85, 0], 0.008, line));
  }
  // the pilot in the harness: sitting, legs forward
  const suit = lambert(0x2a3a55), skin = lambert(0xe0b090);
  const seat = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.4, 6, 12).rotateX(Math.PI / 2), lambert(0x222222)); seat.position.set(0, 0, 0.1); g.add(seat);
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.36, 6, 14), suit); torso.position.set(0, 0.42, 0.2); torso.rotation.x = 0.2; g.add(torso);
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.15, 18, 14), lambert(0xd8262a)); helmet.position.set(0, 0.88, 0.12); g.add(helmet);
  const face = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), skin); face.position.set(0, 0.84, 0.02); g.add(face);
  for (const s of [-1, 1]) {
    g.add(rod([s * 0.13, 0, -0.1], [s * 0.13, -0.15, -0.65], 0.07, suit));
    g.add(rod([s * 0.13, -0.15, -0.65], [s * 0.13, -0.85, -0.7], 0.06, suit));
    g.add(rod([s * 0.24, 0.65, 0.15], [s * 0.22, 0.95, 0.0], 0.05, suit));      // arms up to the brakes
  }
  return bake(g);
}
