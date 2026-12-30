// The invented aircraft: none of them exists, neither the shapes nor the names. Same conventions as
// aircraft.js: units are metres, -Z forward, +Y up, the origin near the centre of gravity; each GEAR
// is how far that lies above the ground when the aircraft stands on it.
import * as THREE from 'three';
import { DEG, DS, bake, baseMats, decal, flameMat, gearLeg, glow, hull, kit, lambert, lettering, lights, metal, paint, propeller, radialEngine, rod, stand, turned, wheel, wing } from './parts.js';

export const GEAR = {
  pipkin: 1.15, longshanks: 2.3, bumbletub: 2.2, marlow: 2.7, cloudwhale: 5.2, zipwing: 1.7, silverquill: 4.2,
  thistledown: 0.72, cloudberry: 7.7, twinwhisk: 1.5, splashbeak: 2.4, clara: 0.95,
};
const SIDES = [-1, 1], TOPS = [true, false];
const box = (x, y, z) => new THREE.BoxGeometry(x, y, z);
const ball = (r) => new THREE.SphereGeometry(r, 18, 12);
/** A round window in a ring. */
const porthole = () => decal(64, 64, (c) => {
  c.fillStyle = '#d8dde2'; c.beginPath(); c.arc(32, 32, 31, 0, 7); c.fill(); c.fillStyle = '#1b2a36'; c.beginPath(); c.arc(32, 32, 24, 0, 7); c.fill();
  c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 4; c.beginPath(); c.arc(32, 32, 17, 3.4, 4.6); c.stroke();
});
/** The tail wheel of a tail-dragger, where it touches the ground in the three-point attitude, on a fork up to the body. */
function tailWheel(add, m, gear, mainZ, tailDown, tailZ, r, body) {
  const y = -gear + Math.tan(tailDown) * (tailZ - mainZ);
  add(wheel(m, r, r * 0.6), null, 0, y + r, tailZ); for (const s of SIDES) add(rod([s * r * 0.45, y + r, tailZ], [s * r * 0.3, body, tailZ - 0.4], r * 0.16, m.steel));
}
/** A turbofan about Z: its lip, cowling, fan and nozzle. */
function turbofan(add, m, cowl, lip, r, len, x, y, z) {
  add(turned([[r * 0.8, 0.3], [r * 0.84, 0], [r * 0.93, -0.1], [r, 0.06]], 32), lip, x, y, z);
  add(turned([[r, 0.06], [r * 1.07, len * 0.3], [r * 0.98, len * 0.65], [r * 0.72, len]], 32), cowl, x, y, z);
  add(turned([[0.02, 0.3], [r * 0.82, 0.3]], 32), m.dark, x, y, z); add(turned([[0.02, -0.08], [r * 0.16, 0.08], [r * 0.24, 0.32]], 18), m.steel, x, y, z);
  for (let i = 0; i < 16; i++) { const b = add(box(r * 0.07, r * 0.56, 0.05), m.engine, x, y, z + 0.24), a = i / 16 * Math.PI * 2; b.position.x += Math.sin(a) * r * 0.5; b.position.y += Math.cos(a) * r * 0.5; b.rotation.set(0, 0.5, -a, 'ZYX'); }
  add(turned([[r * 0.7, len * 0.92], [r * 0.5, len * 1.18], [r * 0.4, len * 1.1]], 28), m.engine, x, y, z); add(turned([[0.02, len * 1.4], [r * 0.3, len * 1.05]], 20), m.steel, x, y, z);
}

// ---------------------------------------------------------------- Pipkin: the trainer
// An egg to sit in, the propeller behind it, and two thin booms that carry the tail.
export function buildPipkin() {
  const m = baseMats(0xfff4dc, { line: 0.6 }), { g, add } = kit(), G = GEAR.pipkin, teal = paint(0x14808a), name = lettering('Pipkin', '#14808a', 'italic 700');
  const H = hull([{ z: -2.15, w: 0.08, h: 0.08, y: -0.12 }, { z: -2.0, w: 0.62, h: 0.62, y: -0.1 }, { z: -1.45, w: 1.18, h: 1.26, y: 0 }, { z: -0.5, w: 1.46, h: 1.62, y: 0.08 }, { z: 0.5, w: 1.24, h: 1.36, y: 0.12 }, { z: 1.25, w: 0.72, h: 0.8, y: 0.15 }, { z: 1.62, w: 0.46, h: 0.48, y: 0.15 }], 2.1);
  add(H.geo(), m.skin); add(H.over(-2.06, 1.55, 118, 242, { off: 0.01 }), teal);
  add(H.over(-1.86, -0.5, -84, 84, { off: 0.014, rake: 0.18 }), m.glass); for (const a of [-34, 34]) add(H.over(-1.86, -0.45, a - 1.6, a + 1.6, { off: 0.022 }), m.skin);
  for (const z of [0.72, 1.3]) add(H.ring(z, 0.02), m.line);
  const props = [];
  for (const s of SIDES) {
    add(H.side(s, -0.32, 0.42, 0.2, 0.72, { off: 0.016 }), m.glass); add(H.side(s, 0.62, 1.12, 0.22, 0.38, { off: 0.016 }), m.dark);
    const W = wing(s * 0.3, s * 5.1, -0.75, 0.72, -0.4, 0.5, 0.7, 0.98, 0.2, 0.12, { tip: 0.6 });
    add(W.geo(), m.skin); add(W.flap(0.32, 0.58, 0.72, 0.018), m.line); add(W.flap(0.62, 0.95, 0.74, 0.018), m.line); for (const t of TOPS) add(W.patch(0.84, 0.95, 0.03, 0.97, t), teal);
    add(W.patch(0.4, 0.76, 0.2, 0.62, s < 0), name);
    // the boom with its fin
    add(turned([[0.02, -0.75], [0.1, -0.6], [0.13, 0.2], [0.075, 4.3], [0.02, 4.42]], 16), teal, s * 1.35, 0.72, 0);
    const F = wing(0, 1.15, 3.35, 4.42, 3.8, 4.5, 0, 0, 0.12, 0.08, { tip: 0.7 }), low = wing(0, -0.42, 3.5, 4.3, 3.8, 4.3, 0, 0, 0.1, 0.07, { tip: 0.6 });
    add(stand(F.geo(), 0.72, s * 1.35), m.skin); add(stand(low.geo(), 0.72, s * 1.35), teal); add(stand(F.flap(0.08, 0.92, 0.62, 0.018), 0.72, s * 1.35), m.line); for (const t of TOPS) add(stand(F.patch(0.62, 0.86, 0.06, 0.94, t), 0.72, s * 1.35), teal);
    // sprung legs with round spats
    add(wheel(m, 0.24, 0.14), null, s * 1.0, -G + 0.24, 0.35); add(rod([s * 1.0, -G + 0.3, 0.35], [s * 0.42, -0.42, 0.2], 0.035, teal, 2));
    add(hull([{ z: -0.32, w: 0.05, h: 0.05, y: 0 }, { z: -0.12, w: 0.24, h: 0.3, y: 0 }, { z: 0.12, w: 0.23, h: 0.28, y: 0.01 }, { z: 0.46, w: 0.03, h: 0.04, y: 0.05 }], 2.2, 18).geo(), teal, s * 1.0, -G + 0.32, 0.35);
  }
  const T = wing(-1.35, 1.35, 3.75, 4.5, 3.75, 4.5, 1.72, 1.72, 0.1, 0.1, { tip: 0 }); add(T.geo(), m.skin); add(T.flap(0.06, 0.94, 0.6, 0.018), m.line);
  add(wheel(m, 0.2, 0.12), null, 0, -G + 0.2, -1.5); add(rod([0, -G + 0.2, -1.5], [0, -0.45, -1.35], 0.035, m.steel));
  const p = add(propeller(m, 3, 0.86, 0.16, { spinner: 0.2, spinnerMat: teal }), null, 0, 0.15, 1.66); p.rotation.y = Math.PI; props.push(p);
  add(ball(0.05), glow(0xff3b30), 0, 0.95, 0.1); lights(g, 5.02, 0.98, -0.1, 1.74, 4.52, 0.035);
  g.userData.props = props; return bake(g);
}

// ---------------------------------------------------------------- Longshanks: starts and lands almost on the spot
// A wader: grey and white, a yellow bill, bent wings and stilts for legs.
export function buildLongshanks() {
  const m = baseMats(0x9db4c6, { line: 0.6 }), { g, add } = kit(), G = GEAR.longshanks, white = m.white, bill = paint(0xf0a92b), ink = paint(0x22303f), down = 11 * DEG, mz = -1.2;
  const H = hull([{ z: -2.9, w: 0.9, h: 0.92, y: 0 }, { z: -2.1, w: 0.98, h: 1.12, y: 0.04 }, { z: -0.8, w: 1.0, h: 1.4, y: 0.16 }, { z: 0.8, w: 0.86, h: 1.12, y: 0.12 }, { z: 2.8, w: 0.46, h: 0.62, y: 0.18 }, { z: 5.0, w: 0.12, h: 0.24, y: 0.3 }], 2.5);
  add(H.geo(), m.skin); add(H.over(-2.85, 4.6, 112, 248, { off: 0.01 }), white); for (const z of [-2.3, 1.2, 2.6, 3.8]) add(H.ring(z, 0.018), m.line);
  // the tall glasshouse, bulging at the sides to look straight down
  const C = hull([{ z: -2.0, w: 0.7, h: 0.2, y: 0.62 }, { z: -1.35, w: 1.14, h: 0.96, y: 0.66 }, { z: 0.3, w: 1.16, h: 0.96, y: 0.66 }, { z: 1.4, w: 0.5, h: 0.26, y: 0.6 }], 3);
  add(C.geo(), m.glass); for (const z of [-1.4, -0.55, 0.3]) add(C.ring(z, 0.06, 0.014), m.skin); for (const a of [-52, 0, 52]) add(C.over(-1.95, 1.35, a - 1.6, a + 1.6, { off: 0.012 }), m.skin);
  const e = radialEngine(m, 0.5, 2, 1.25, { width: 0.2, spinner: 0.17 }); e.position.set(0, 0, -3.0); add(e);
  add(turned([[0.015, -4.35], [0.075, -3.95], [0.16, -3.62]], 18), bill);
  for (const s of SIDES) {
    // gull wings: steeply up from the body, then long and level; slats in front, flaps behind
    const A = wing(s * 0.42, s * 2.1, -1.25, 0.6, -1.15, 0.6, 0.78, 1.75, 0.24, 0.24, { tip: 0 }), B = wing(s * 2.1, s * 6.7, -1.15, 0.6, -0.7, 0.45, 1.75, 1.6, 0.24, 0.13, { tip: 0.35 });
    for (const W of [A, B]) add(W.geo(), m.skin); add(B.flap(0.02, 0.46, 0.68, 0.02), m.line); add(B.flap(0.5, 0.96, 0.7, 0.02), m.line); add(B.line(0, 0.1, 0.95, 0.1, 0.025), m.line); add(B.line(0, 0, 0, 0.98, 0.03), m.line);
    for (const t of TOPS) { add(B.patch(0.72, 0.975, 0.04, 0.96, t), ink); add(B.patch(0.66, 0.7, 0.03, 0.97, t), white); }
    add(rod([s * 0.42, -0.4, -0.6], [s * 2.6, 1.66, -0.45], 0.035, white, 2.4));
    add(H.side(s, -2.75, -0.6, [-0.1, 0.18], [0.04, 0.3], { off: 0.014 }), ink); add(H.side(s, 1.5, 3.0, [-0.02, 0.1], [0.32, 0.38], { off: 0.014 }), lettering('Longshanks', '#22303f', 'italic 700'));
    // the stilts
    const x = s * 1.35; add(wheel(m, 0.36, 0.2), null, x, -G + 0.36, mz); add(rod([x, -G + 0.36, mz], [s * 0.95, -1.05, mz + 0.1], 0.05, bill, 1.8)); add(rod([s * 0.95, -1.05, mz + 0.1], [s * 0.4, -0.3, mz - 0.5], 0.05, bill, 1.8)); add(rod([s * 0.95, -1.05, mz + 0.1], [s * 0.35, -0.4, 0.2], 0.032, bill)); add(ball(0.085), bill, s * 0.95, -1.05, mz + 0.1);
    const T = wing(s * 0.05, s * 1.75, 4.0, 4.95, 4.3, 4.95, 0.42, 0.42, 0.12, 0.07, { tip: 0.5 }); add(T.geo(), m.skin); add(T.flap(0.06, 0.94, 0.55, 0.018), m.line); add(rod([s * 1.0, 0.42, 4.5], [s * 0.1, 0.12, 4.4], 0.02, white));
  }
  const F = wing(0, 1.75, 3.5, 5.0, 4.6, 5.35, 0, 0, 0.14, 0.08, { tip: 0.5 }); add(stand(F.geo(), 0.32), m.skin); add(stand(F.flap(0.05, 0.94, 0.55, 0.018), 0.32), m.line);
  for (const t of TOPS) add(stand(F.patch(0.72, 0.93, 0.05, 0.95, t), 0.32), ink);
  for (let i = 0; i < 3; i++) add(rod([0, 1.12, -0.9 + i * 0.12], [0, 1.32 + i * 0.05, 0.4 + i * 0.28], 0.018, ink));          // the crest: aerials
  tailWheel(add, m, G, mz, down, 4.6, 0.15, 0.16); lights(g, 6.62, 1.6, -0.4, 0.32, 5.02, 0.04);
  g.userData.props = [e.userData.prop]; return bake(g);
}

// ---------------------------------------------------------------- Bumbletub: the biplane the jumpers love
// As round as a barrel, striped, with feelers.
export function buildBumbletub() {
  const m = baseMats(0xf6c01e, { line: 0.62 }), { g, add } = kit(), G = GEAR.bumbletub, black = paint(0x25211c), veil = paint(0xf7f1e0), down = 11 * DEG, mz = -1.7;
  const H = hull([{ z: -3.0, w: 1.6, h: 1.6, y: 0 }, { z: -2.2, w: 2.12, h: 2.14, y: 0 }, { z: -0.6, w: 2.46, h: 2.5, y: 0.02 }, { z: 1.2, w: 2.1, h: 2.14, y: 0.08 }, { z: 3.2, w: 1.0, h: 1.1, y: 0.26 }, { z: 4.9, w: 0.16, h: 0.24, y: 0.4 }], 2.05, 44);
  add(H.geo(), m.skin); for (const [z, w] of [[-1.05, 0.55], [0.35, 0.6], [1.75, 0.55], [3.0, 0.45], [4.1, 0.35]]) add(H.ring(z, w, 0.012), black);
  const C = hull([{ z: -2.55, w: 0.9, h: 0.24, y: 0.92 }, { z: -2.05, w: 1.45, h: 0.95, y: 0.98 }, { z: -1.2, w: 1.5, h: 1.05, y: 0.95 }, { z: -0.3, w: 1.0, h: 0.4, y: 0.95 }], 2.6);
  add(C.geo(), m.glass); for (const a of [-58, -20, 20, 58]) add(C.over(-2.5, -1.3, a - 2, a + 2, { off: 0.014 }), m.skin); add(C.over(-1.35, -0.32, -100, 100, { off: 0.014 }), m.skin);
  const e = radialEngine(m, 0.8, 4, 1.55, { width: 0.26, spinner: 0.2 }); e.position.set(0, 0, -3.1); add(e);
  const hole = porthole();
  for (const s of SIDES) {
    const U = wing(s * 0.02, s * 7.2, -2.35, -0.35, -2.0, -0.35, 1.95, 2.1, 0.24, 0.16, { tip: 0.75 }), L = wing(s * 0.7, s * 5.6, -1.75, 0.05, -1.45, 0.05, -0.72, -0.5, 0.22, 0.15, { tip: 0.75 });
    for (const W of [U, L]) { add(W.geo(), veil); add(W.flap(0.5, 0.93, 0.74, 0.03), m.line); for (let i = 1; i < 8; i++) add(W.line(i / 8, 0.02, i / 8, 0.72, 0.014), m.line); for (const t of TOPS) add(W.patch(0.86, 0.95, 0.06, 0.92, t), black); }
    for (const z of [-1.75, -0.55]) { add(rod([s * 4.4, 2.02, z], [s * 4.15, -0.55, z + 0.3], 0.045, black, 2.4)); add(rod([s * 0.55, 1.95, z], [s * 0.7, 0.85, z], 0.04, black, 2)); }
    add(rod([s * 4.35, 1.95, -1.5], [s * 0.85, -0.62, -1.1], 0.012, m.steel)); add(rod([s * 4.15, -0.5, -1.2], [s * 0.6, 1.9, -1.2], 0.012, m.steel));
    for (const z of [-0.28, 0.95]) add(H.side(s, z - 0.21, z + 0.21, 0.24, 0.66, { off: 0.026 }), hole);
    if (s < 0) { add(H.side(s, -0.12, 0.8, -0.86, 0.95, { off: 0.018 }), m.line); add(H.side(s, -0.07, 0.75, -0.8, 0.9, { off: 0.024 }), m.skin); add(H.side(s, 0.13, 0.55, 0.24, 0.66, { off: 0.032 }), hole); }
    // feelers, stout legs, the tail
    add(rod([s * 0.35, 1.42, -2.05], [s * 0.72, 2.0, -2.95], 0.028, black)); add(ball(0.1), m.red, s * 0.74, 2.03, -3.0);
    const x = s * 1.45; add(wheel(m, 0.5, 0.34), null, x, -G + 0.5, mz); add(rod([x, -G + 0.5, mz], [s * 0.75, -0.75, mz - 0.15], 0.075, black, 1.6)); add(rod([x, -G + 0.55, mz], [s * 0.6, -0.95, -0.4], 0.05, black));
    const T = wing(s * 0.05, s * 2.35, 3.75, 5.0, 4.0, 5.0, 0.5, 0.5, 0.15, 0.09, { tip: 0.8 }); add(T.geo(), veil); add(T.flap(0.05, 0.9, 0.55, 0.025), m.line); add(rod([s * 1.4, 0.5, 4.4], [s * 0.14, 1.5, 4.5], 0.018, m.steel));
  }
  const F = wing(0, 1.9, 3.6, 5.1, 4.4, 5.35, 0, 0, 0.18, 0.1, { tip: 0.9 }); add(stand(F.geo(), 0.4), m.skin); add(stand(F.flap(0.05, 0.88, 0.58, 0.025), 0.4), m.line); for (const t of TOPS) add(stand(F.patch(0.34, 0.56, 0.05, 0.95, t), 0.4), black);
  tailWheel(add, m, G, mz, down, 4.4, 0.2, 0.15); lights(g, 7.1, 2.1, -1.2, 0.75, 5.4, 0.05);
  g.userData.props = [e.userData.prop]; return bake(g);
}

// ---------------------------------------------------------------- Grand Marlow: the airliner of the great days
// Polished metal and burgundy, four engines, portholes, and a lounge in the nose with a window all the way round.
export function buildMarlow() {
  const m = baseMats(0xc9d0d6, { shiny: true, line: 0.6 }), { g, add } = kit(), G = GEAR.marlow, wine = paint(0x7c1f36), gold = metal(0xd0a548), down = 9 * DEG, mz = -1.9, hole = porthole();
  const H = hull([{ z: -9.3, w: 0.5, h: 0.5, y: -0.1 }, { z: -8.9, w: 1.5, h: 1.6, y: -0.05 }, { z: -7.7, w: 2.25, h: 2.5, y: 0.05 }, { z: -5.5, w: 2.45, h: 2.8, y: 0.12 }, { z: 2.5, w: 2.45, h: 2.75, y: 0.14 }, { z: 6.5, w: 1.6, h: 1.9, y: 0.4 }, { z: 10.4, w: 0.2, h: 0.4, y: 0.8 }], 2.2, 44);
  add(H.geo(), m.skin);
  add(H.over(-9.29, -8.86, -180, 180, { off: 0.014 }), wine);
  for (const s of SIDES) { add(H.side(s, -8.98, -6.2, -0.16, 0.62, { off: 0.02 }), gold); add(H.side(s, -8.95, -6.26, -0.1, 0.56, { off: 0.03 }), m.glass); for (const z of [-8.2, -7.55, -6.9]) add(H.side(s, z - 0.03, z + 0.03, -0.1, 0.56, { off: 0.038 }), gold); }
  // the flight deck sits on top like a bridge
  const C = hull([{ z: -7.3, w: 1.1, h: 0.2, y: 1.28 }, { z: -6.7, w: 1.6, h: 0.9, y: 1.32 }, { z: -5.6, w: 1.6, h: 1.0, y: 1.3 }, { z: -3.4, w: 0.8, h: 0.3, y: 1.35 }], 2.8);
  add(C.geo(), m.skin); add(C.over(-7.1, -6.55, -78, 78, { off: 0.014, rake: 0.2 }), m.glass); for (const s of SIDES) add(C.side(s, -6.3, -5.6, 1.36, 1.66, { off: 0.014 }), m.glass);
  for (const z of [-5.2, -2.6, 0, 2.6, 5.2, 7.6]) add(H.ring(z, 0.025), m.line);
  const props = [];
  for (const s of SIDES) {
    add(H.side(s, -7.2, 9.6, [-0.42, 0.55], [-0.02, 0.74], { off: 0.014 }), wine); add(H.side(s, -7.2, 9.4, [0.04, 0.77], [0.09, 0.8], { off: 0.016 }), gold);
    for (let i = 0; i < 9; i++) add(H.side(s, -5.0 + i * 0.95, -4.5 + i * 0.95, 0.32, 0.82, { off: 0.022 }), hole);
    add(H.side(s, -4.6, 0.2, 0.98, 1.24, { off: 0.02 }), lettering('Generic Air', '#7c1f36', 'italic 700'));
    if (s < 0) { add(H.side(s, 3.75, 4.75, -0.75, 1.05, { off: 0.024 }), m.line); add(H.side(s, 3.8, 4.7, -0.7, 1.0, { off: 0.03 }), m.skin); }
    // the wing in two panels with rounded ends
    const A = wing(s * 0.7, s * 6.8, -3.3, 1.3, -2.7, 1.1, -0.72, -0.3, 0.72, 0.5, { tip: 0 }), B = wing(s * 6.8, s * 13.8, -2.7, 1.1, -1.3, 0.55, -0.3, 0.3, 0.5, 0.2, { tip: 0.9 });
    for (const W of [A, B]) add(W.geo(), m.skin); add(A.flap(0.08, 0.96, 0.76, 0.035), m.line); add(B.flap(0.06, 0.9, 0.74, 0.03), m.line); for (const W of [A, B]) for (const c of [0.18, 0.5]) add(W.line(0, c, 0.92, c, 0.02), m.line);
    for (const t of TOPS) add(B.patch(0.78, 0.9, 0.05, 0.95, t), wine);
    for (const [x, y, z] of [[3.3, -0.52, -3.5], [7.0, -0.26, -3.05]]) {
      const N = hull([{ z: 0.1, w: 1.16, h: 1.16, y: 0 }, { z: 1.4, w: 1.1, h: 1.12, y: 0 }, { z: 3.2, w: 0.7, h: 0.7, y: 0.02 }, { z: 4.6, w: 0.08, h: 0.1, y: 0.05 }], 2, 28); add(N.geo(), wine, s * x, y, z); add(N.ring(0.35, 0.05, 0.01), gold, s * x, y, z);
      const e = radialEngine(m, 0.6, 3, 1.5, { width: 0.22, spinner: 0.2 }); e.position.set(s * x, y, z); add(e); props.push(e.userData.prop);
    }
    // trousered legs under the inner engines
    const x = s * 3.3; add(wheel(m, 0.55, 0.32), null, x, -G + 0.55, mz); add(rod([x, -G + 0.7, mz], [x, -0.7, mz], 0.1, m.steel));
    add(hull([{ z: -0.75, w: 0.08, h: 1.0, y: 0.3 }, { z: -0.35, w: 0.5, h: 1.5, y: 0.35 }, { z: 0.35, w: 0.48, h: 1.5, y: 0.35 }, { z: 1.3, w: 0.05, h: 0.8, y: 0.6 }], 2.6, 22).geo(), wine, x, -G + 1.0, mz);
    const T = wing(s * 0.1, s * 4.3, 7.4, 9.7, 8.4, 9.7, 0.85, 1.0, 0.28, 0.13, { tip: 0.9 }); add(T.geo(), m.skin); add(T.flap(0.06, 0.88, 0.6, 0.03), m.line);
  }
  const F = wing(0, 3.9, 6.2, 10.3, 8.4, 10.9, 0, 0, 0.36, 0.18, { tip: 0.95 }), D = wing(0, 1.3, 1.6, 8.5, 6.4, 8.5, 0, 0, 0.16, 0.12, { tip: 0 }); add(stand(F.geo(), 0.9), wine); add(stand(D.geo(), 0.95), wine); add(stand(F.flap(0.06, 0.8, 0.62, 0.035), 0.9), m.line);
  for (const t of TOPS) for (const [a, b] of [[0.5, 0.53], [0.57, 0.6]]) add(stand(F.patch(a, b, 0.03, 0.97, t), 0.9), gold);
  tailWheel(add, m, G, mz, down, 8.6, 0.24, 0.35); add(ball(0.08), glow(0xff3b30), 0, 1.72, -1.0); lights(g, 13.65, 0.3, -0.6, 0.9, 10.5, 0.08);
  g.userData.props = props; return bake(g);
}

// ---------------------------------------------------------------- Cloudwhale: the jumbo
// A body wider than it is high, engines on top of the wings, and flukes for a tail.
export function buildCloudwhale() {
  const m = baseMats(0x4f83a8, { line: 0.72 }), { g, add } = kit(), G = GEAR.cloudwhale, belly = paint(0xf3f1e8), navy = paint(0x1f3f5c), cowl = paint(0xf3f1e8);
  const H = hull([{ z: -34.4, w: 0.5, h: 0.3, y: -0.5 }, { z: -34.1, w: 3.4, h: 2.1, y: -0.48 }, { z: -33, w: 7.0, h: 4.2, y: -0.35 }, { z: -29, w: 10.4, h: 6.4, y: 0 }, { z: -20, w: 11.6, h: 7.2, y: 0.1 }, { z: 8, w: 11.4, h: 7.0, y: 0.1 }, { z: 22, w: 7.2, h: 4.4, y: 0.9 }, { z: 33, w: 2.4, h: 1.5, y: 1.9 }, { z: 36, w: 0.9, h: 0.5, y: 2.1 }], 2.5, 56);
  add(H.geo(), m.skin); add(H.over(-33.6, 24, 104, 256, { off: 0.02 }), belly);
  for (let i = 0; i < 9; i++) add(H.over(-32 + Math.abs(i - 4) * 0.5, -13 - Math.abs(i - 4) * 1.2, 180 + (i - 4) * 9 - 0.5, 180 + (i - 4) * 9 + 0.5, { off: 0.04 }), m.line);         // the pleats of the throat
  for (const z of [-22, -10, 2, 12]) add(H.ring(z, 0.05, 0.024), m.line);
  for (const [a, b] of [[-30, -16], [-14, -1], [1, 14], [16, 30]]) add(H.over(-32.1, -30.6, a, b, { off: 0.035, rake: 2.6 }), m.glass);
  for (const s of SIDES) {
    add(H.side(s, -33.0, -25.5, [-1.35, -0.2], [-1.12, 0.03], { off: 0.05 }), navy);                                                                                                  // the smile
    for (const [y, z0, n] of [[0.35, -24.5, 62], [2.0, -23, 50]]) for (let i = 0; i < n; i++) { const z = z0 + i * 0.66; if (Math.abs(z + 17) > 0.8 && Math.abs(z - 3) > 0.8) add(H.side(s, z, z + 0.32, y, y + 0.44, { off: 0.03 }), m.glass); }
    for (const z of [-17, 3]) { add(H.side(s, z - 0.6, z + 0.6, -0.95, 1.25, { off: 0.03 }), m.line); add(H.side(s, z - 0.53, z + 0.53, -0.88, 1.18, { off: 0.04 }), m.skin); }
    add(H.side(s, -29.2, -18.4, 0.98, 1.86, { off: 0.045 }), lettering('Generic Air', '#ffffff', 'italic 700'));
    // the wing, and two engines standing on it
    const A = wing(s * 3.5, s * 13, -9.5, 7.5, 0.5, 9.0, -1.9, -1.0, 2.0, 1.0, { tip: 0 }), B = wing(s * 13, s * 31, 0.5, 9.0, 13.2, 16.4, -1.0, 1.4, 1.0, 0.35, { tip: 0.4 });
    for (const W of [A, B]) add(W.geo(), m.skin); add(A.flap(0.24, 0.98, 0.76, 0.07), m.line); add(B.flap(0.02, 0.48, 0.74, 0.07), m.line); add(B.flap(0.54, 0.95, 0.72, 0.06), m.line); for (const W of [A, B]) add(W.line(0, 0.13, 0.97, 0.13, 0.05), m.line);
    for (const t of TOPS) add(B.patch(0.86, 0.985, 0.04, 0.96, t, { off: 0.03 }), belly);
    for (const [x, y, z] of [[10, 2.0, -7.6], [18.5, 2.3, 0.0]]) { turbofan(add, m, cowl, m.steel, 1.55, 5.6, s * x, y, z); add(hull([{ z: 0.8, w: 0.1, h: 1.4, y: 0 }, { z: 2.0, w: 0.5, h: 2.2, y: 0 }, { z: 6.6, w: 0.3, h: 1.6, y: -0.2 }, { z: 8.0, w: 0.05, h: 0.6, y: -0.6 }], 3, 20).geo(), m.skin, s * x, y - 1.8, z); }
    // the flukes, and two leaning fins
    const T = wing(s * 0.2, s * 10.5, 28.5, 36.2, 36.6, 39.4, 2.0, 2.6, 0.8, 0.25, { tip: 0.8 }); add(T.geo(), m.skin); add(T.flap(0.14, 0.88, 0.7, 0.06), m.line);
    const F = wing(s * 1.2, s * 4.4, 23.5, 31.5, 30.8, 33.6, 1.8, 8.2, 0.7, 0.3, { tip: 0.5 }); add(F.geo(), navy); add(F.flap(0.1, 0.92, 0.7, 0.05), m.line);
    // the body gear and the wing gear, four wheels each
    for (const [x, z] of [[2.2, 0.2], [4.6, 3.8]]) {
      const w = []; for (const dz of [-0.75, 0.75]) for (const dx of [-0.42, 0.42]) w.push(add(wheel(m, 0.62, 0.42), null, s * x + dx, -G + 0.62, z + dz));
      gearLeg(g, [s * x, -2.6, z], w, [add(rod([s * x, -G + 0.62, z], [s * x, -2.6, z], 0.19, m.steel)), add(rod([s * x, -G + 0.62, z - 0.95], [s * x, -G + 0.62, z + 0.95], 0.13, m.steel)), add(rod([s * x, -4.1, z], [s * x, -2.7, z + 1.2], 0.09, m.steel))], { rx: 105 * DEG });
    }
  }
  gearLeg(g, [0, -2.7, -25], SIDES.map((s) => add(wheel(m, 0.58, 0.36), null, s * 0.36, -G + 0.58, -25)), [add(rod([0, -G + 0.58, -25], [0, -2.7, -25], 0.16, m.steel)), add(rod([0, -3.9, -25], [0, -2.8, -23.6], 0.08, m.steel))], { rx: 105 * DEG });
  add(ball(0.16), glow(0xff3b30), 0, 3.8, -8); lights(g, 30.8, 1.4, 14.2, 2.1, 36.3, 0.18);
  return bake(g);
}

// ---------------------------------------------------------------- Zipwing: the fast jet
// Wings that point the wrong way, the air inlet on its back, a tail like a V. Nothing hangs under it.
export function buildZipwing() {
  const m = baseMats(0xf4f4f1, { line: 0.62 }), { g, add } = kit(), G = GEAR.zipwing, hot = paint(0xf0562b), ink = paint(0x26324a), burnt = metal(0x6a625c);
  const H = hull([{ z: -8.0, w: 0.04, h: 0.04, y: -0.1 }, { z: -6.8, w: 0.55, h: 0.5, y: -0.06 }, { z: -4.6, w: 1.15, h: 1.05, y: 0.02 }, { z: -1.5, w: 1.55, h: 1.25, y: 0.05 }, { z: 3.5, w: 1.5, h: 1.25, y: 0.05 }, { z: 6.4, w: 1.1, h: 1.08, y: 0.05 }], 2.3);
  add(H.geo(), m.skin); add(H.over(-7.95, -6.5, -180, 180, { off: 0.008 }), hot); for (const z of [-6.45, -5.0, -2.0, 0.6, 2.8, 5.0]) add(H.ring(z, 0.025), m.line);
  add(rod([0, -0.1, -7.9], [0, -0.1, -9.0], 0.02, m.steel));
  const C = hull([{ z: -5.7, w: 0.3, h: 0.08, y: 0.4 }, { z: -4.9, w: 0.78, h: 0.72, y: 0.5 }, { z: -3.8, w: 0.86, h: 0.98, y: 0.55 }, { z: -2.3, w: 0.6, h: 0.5, y: 0.6 }], 2.1, 30);
  add(C.geo(), m.glass); add(C.ring(-4.7, 0.06, 0.012), ink); add(C.over(-2.9, -2.32, -180, 180, { off: 0.012 }), m.skin);
  // the inlet on the back, open in front, running out into the tail
  const I = hull([{ z: -1.9, w: 0.92, h: 0.62, y: 1.02 }, { z: -1.0, w: 1.0, h: 0.78, y: 0.94 }, { z: 2.0, w: 0.9, h: 0.75, y: 0.72 }, { z: 5.2, w: 0.4, h: 0.3, y: 0.55 }], 2.6, 30);
  add(I.geo(), hot); add(hull([{ z: -1.96, w: 0.78, h: 0.48, y: 1.02 }, { z: -1.88, w: 0.8, h: 0.5, y: 1.02 }], 2.6, 28).geo(), m.dark); add(I.ring(-1.86, 0.07, 0.01), m.steel);
  for (const s of SIDES) {
    const R = wing(s * 0.55, s * 1.5, -1.9, 3.9, -0.1, 3.5, 0, 0.02, 0.32, 0.26, { tip: 0 }), W = wing(s * 1.5, s * 4.7, -0.1, 3.5, -2.3, -0.8, 0.02, 0.12, 0.26, 0.1, { tip: 0.25 });
    for (const w of [R, W]) add(w.geo(), m.skin); add(W.flap(0.06, 0.52, 0.74, 0.022), m.line); add(W.flap(0.56, 0.95, 0.72, 0.022), m.line); add(W.line(0, 0.12, 0.96, 0.12, 0.018), m.line);
    for (const t of TOPS) { add(W.patch(0.7, 0.97, 0.03, 0.97, t), hot); add(W.patch(0.62, 0.67, 0.03, 0.97, t), ink); }
    const T = wing(s * 0.35, s * 1.95, 4.0, 6.5, 6.1, 7.2, 0.35, 2.25, 0.24, 0.1, { tip: 0.3 }); add(T.geo(), m.skin); add(T.flap(0.1, 0.94, 0.68, 0.022), m.line); for (const t of TOPS) add(T.patch(0.62, 0.95, 0.04, 0.96, t, { off: 0.016 }), hot);
    add(H.side(s, -6.3, 5.8, [-0.1, -0.12], [0.02, 0.06], { off: 0.012 }), ink); add(H.side(s, -4.4, -2.3, -0.42, -0.1, { off: 0.014 }), lettering('Zipwing', '#f0562b', 'italic 700'));
    const x = s * 1.25; gearLeg(g, [s * 0.95, -0.3, 1.0], [add(wheel(m, 0.36, 0.2), null, x, -G + 0.36, 1.0)],
      [add(rod([x - s * 0.1, -G + 0.36, 1.0], [s * 0.95, -0.3, 1.0], 0.06, m.steel)), add(rod([s * 1.1, -G + 0.7, 1.0], [s * 0.96, -0.35, 1.5], 0.03, m.steel)), add(box(0.02, 0.7, 0.42), m.skin, s * 1.28, -0.72, 1.0)], { rz: -s * 100 * DEG });
  }
  gearLeg(g, [0, -0.4, -4.4], [add(wheel(m, 0.28, 0.15), null, 0, -G + 0.28, -4.6)], [add(rod([0, -G + 0.28, -4.6], [0, -0.4, -4.4], 0.05, m.steel))], { rx: 95 * DEG });
  add(turned([[0.52, 6.3], [0.5, 7.0], [0.45, 7.1], [0.41, 6.5]], 28), burnt, 0, 0.05, 0); add(turned([[0.02, 6.45], [0.43, 6.45]], 24), m.dark, 0, 0.05, 0);
  const flame = add(new THREE.ConeGeometry(0.42, 4, 16, 1, true), flameMat(0xff9a3c, DS), 0, 0.05, 8.9); flame.rotation.x = Math.PI / 2;
  lights(g, 4.62, 0.12, -1.5, 0.75, 6.2, 0.05); g.userData.flame = flame; return bake(g);
}

// ---------------------------------------------------------------- Silverquill: faster than sound
// A feather for a wing, small wings in front, a nose of glass and three engines in a row at the back.
export function buildSilverquill() {
  const m = baseMats(0xdfe3e8, { shiny: true, line: 0.7 }), { g, add } = kit(), G = GEAR.silverquill, plum = paint(0x5b2a86), rose = paint(0xe0528f), burnt = metal(0x6d655f);
  const H = hull([{ z: -27, w: 2.0, h: 2.0, y: 0 }, { z: -22, w: 2.7, h: 2.9, y: 0.05 }, { z: 12, w: 2.8, h: 2.9, y: 0.05 }, { z: 22, w: 3.6, h: 2.2, y: 0.1 }, { z: 27, w: 5.0, h: 1.7, y: 0.1 }], 2.3, 44);
  add(H.geo(), m.skin); for (const z of [-20, -11, -2, 7, 16]) add(H.ring(z, 0.035, 0.015), m.line);
  // the glass nose with its frames and a long needle
  const N = hull([{ z: -34.5, w: 0.05, h: 0.05, y: -0.25 }, { z: -32.5, w: 0.7, h: 0.7, y: -0.2 }, { z: -29.8, w: 1.5, h: 1.5, y: -0.08 }, { z: -26.95, w: 2.0, h: 2.0, y: 0 }], 2.3, 36);
  add(N.geo(), m.glass); add(N.over(-34.5, -32.6, -180, 180, { off: 0.012 }), plum); add(N.over(-32.7, -27, 108, 252, { off: 0.012 }), m.skin); for (const z of [-31.4, -30, -28.5, -27.05]) add(N.ring(z, 0.09, 0.02), m.skin); for (const a of [-54, 0, 54]) add(N.over(-32.7, -27, a - 1.6, a + 1.6, { off: 0.02 }), m.skin);
  add(rod([0, -0.25, -34.4], [0, -0.25, -36.4], 0.03, m.steel));
  for (const s of SIDES) {
    for (let i = 0; i < 66; i++) { const z = -20.5 + i * 0.52; if (Math.abs(z + 14) > 0.7 && Math.abs(z - 5) > 0.7) add(H.side(s, z, z + 0.2, 0.42, 0.66, { off: 0.02 }), m.glass); }
    for (const z of [-14, 5]) { add(H.side(s, z - 0.42, z + 0.42, -0.6, 1.0, { off: 0.024 }), m.line); add(H.side(s, z - 0.38, z + 0.38, -0.56, 0.96, { off: 0.03 }), m.skin); }
    add(H.side(s, -26.5, 24, [0.02, 0.05], [0.2, 0.25], { off: 0.018 }), plum); add(H.side(s, -26.5, 24, [-0.1, -0.06], [-0.04, 0], { off: 0.018 }), rose); add(H.side(s, -22.2, -16.2, 0.74, 1.16, { off: 0.02 }), lettering('Generic Air', '#5b2a86', 'italic 700'));
    // the arrow: two panels swept hard, the trailing edge notched; barbs like a feather's
    const A = wing(s * 1.0, s * 5.6, -8, 23, 9, 24.2, -0.7, -0.75, 0.9, 0.6, { tip: 0 }), B = wing(s * 5.6, s * 12.4, 9, 24.2, 24.5, 28.6, -0.75, -0.5, 0.6, 0.16, { tip: 0.2 });
    for (const W of [A, B]) add(W.geo(), m.skin); add(A.flap(0.1, 0.96, 0.9, 0.05), m.line); add(B.flap(0.04, 0.9, 0.78, 0.05), m.line);
    for (let i = 0; i < 6; i++) { add(A.line(0, 0.18 + i * 0.12, 1, 0.12 + i * 0.13 + 0.1, 0.05), m.line); add(B.line(0, 0.22 + i * 0.1, 0.86, 0.36 + i * 0.09, 0.05), m.line); }
    for (const t of TOPS) add(B.patch(0.8, 0.97, 0.05, 0.95, t, { off: 0.02 }), plum);
    const K = wing(s * 0.9, s * 4.3, -22.5, -19.6, -19.8, -18.5, 0.75, 0.95, 0.24, 0.1, { tip: 0.3 }); add(K.geo(), plum);
    const F = wing(0, 5.0, 18.5, 25.4, 25.2, 28.2, 0, 0, 0.45, 0.16, { tip: 0.2 }); add(stand(F.geo(), -0.5, s * 6.4), m.skin); add(stand(F.flap(0.06, 0.94, 0.74, 0.05), -0.5, s * 6.4), m.line); for (const t of TOPS) { add(stand(F.patch(0.5, 0.94, 0.04, 0.97, t, { off: 0.02 }), -0.5, s * 6.4), plum); add(stand(F.patch(0.42, 0.47, 0.04, 0.97, t, { off: 0.02 }), -0.5, s * 6.4), rose); }
    add(hull([{ z: 11.6, w: 1.1, h: 1.2, y: 0 }, { z: 14, w: 1.2, h: 1.3, y: 0 }, { z: 22, w: 1.4, h: 1.2, y: 0.4 }], 5, 28).geo(), plum, s * 2.2, -1.2, 0); add(box(0.9, 1.0, 0.05), m.dark, s * 2.2, -1.2, 11.58);           // the inlets
    const w = []; for (const dz of [-0.7, 0.7]) for (const dx of [-0.34, 0.34]) w.push(add(wheel(m, 0.55, 0.3), null, s * 3.7 + dx, -G + 0.55, 4 + dz));
    gearLeg(g, [s * 3.3, -0.9, 4], w, [add(rod([s * 3.7, -G + 0.55, 4], [s * 3.3, -0.9, 4], 0.17, m.steel)), add(rod([s * 3.7, -G + 0.55, 3.2], [s * 3.7, -G + 0.55, 4.8], 0.12, m.steel)), add(rod([s * 3.6, -2.9, 4], [s * 3.35, -0.95, 5.4], 0.07, m.steel)), add(box(0.05, 1.5, 1.3), m.skin, s * 3.8, -1.8, 4)], { rz: -s * 112 * DEG });
  }
  gearLeg(g, [0, -1.2, -17.5], SIDES.map((s) => add(wheel(m, 0.4, 0.22), null, s * 0.24, -G + 0.4, -17.5)), [add(rod([0, -G + 0.4, -17.5], [0, -1.2, -17.5], 0.12, m.steel)), add(rod([0, -2.7, -17.5], [0, -1.25, -16.1], 0.06, m.steel))], { rx: 100 * DEG });
  const fm = flameMat(0xffa860), flames = [];
  for (const x of [-1.55, 0, 1.55]) {
    add(turned([[0.74, 26.2], [0.72, 27.6], [0.6, 28.2], [0.54, 27.1]], 26), burnt, x, 0.1, 0); add(turned([[0.02, 27.05], [0.6, 27.05]], 22), m.dark, x, 0.1, 0);
    const f = add(new THREE.ConeGeometry(0.55, 5.4, 14, 1, true), fm, x, 0.1, 30.8); f.rotation.x = Math.PI / 2; flames.push(f);
  }
  lights(g, 12.3, -0.5, 26, 0.95, 26.9, 0.1); g.userData.flames = flames; return bake(g);
}

// ---------------------------------------------------------------- Thistledown: the glider
export function buildThistledown() {
  const m = baseMats(0xfbfaf6, { line: 0.75 }), { g, add } = kit(), G = GEAR.thistledown, thistle = paint(0x8a4fb0), leaf = paint(0x4f8a5b);
  const H = hull([{ z: -2.95, w: 0.05, h: 0.05, y: -0.06 }, { z: -2.75, w: 0.34, h: 0.34, y: -0.05 }, { z: -1.9, w: 0.64, h: 0.78, y: 0 }, { z: -0.8, w: 0.68, h: 0.92, y: 0.04 }, { z: 0.6, w: 0.4, h: 0.52, y: 0.12 }, { z: 2.0, w: 0.2, h: 0.24, y: 0.17 }, { z: 4.6, w: 0.11, h: 0.13, y: 0.22 }], 2.1, 32);
  add(H.geo(), m.skin); add(H.over(-2.93, -2.68, -180, 180, { off: 0.006 }), thistle); add(H.over(-2.45, -0.95, -72, 72, { off: 0.012, rake: 0.12 }), m.glass); add(H.over(-1.7, -1.66, -72, 72, { off: 0.018 }), m.skin);
  for (const z of [-0.8, 0.9]) add(H.ring(z, 0.014), m.line);
  for (const s of SIDES) {
    add(H.side(s, -2.4, 1.9, [-0.12, 0.12], [-0.05, 0.16], { off: 0.01 }), leaf); add(H.side(s, -0.6, 0.85, [-0.02, 0.1], [0.16, 0.24], { off: 0.014 }), lettering('Thistledown', '#8a4fb0', 'italic 700'));
    const A = wing(s * 0.16, s * 5.4, -0.95, 0.02, -0.88, -0.06, 0.42, 0.62, 0.15, 0.11, { tip: 0 }), B = wing(s * 5.4, s * 10.2, -0.88, -0.06, -0.5, -0.12, 0.62, 1.0, 0.11, 0.04, { tip: 0 });
    for (const W of [A, B]) add(W.geo(), m.skin); add(B.flap(0.04, 0.96, 0.75, 0.014), m.line); add(A.flap(0.55, 0.98, 0.78, 0.014), m.line); add(A.patch(0.42, 0.62, 0.44, 0.5, true), m.line);
    const L = wing(s * 10.2, s * 10.55, -0.5, -0.12, -0.05, 0.12, 1.0, 1.75, 0.05, 0.03, { tip: 0.4 }); add(L.geo(), thistle); for (const t of TOPS) add(B.patch(0.86, 1, 0.02, 0.98, t, { off: 0.008 }), thistle);
    const T = wing(s * 0.02, s * 1.35, 3.9, 4.6, 4.25, 4.68, 0.24, 1.42, 0.08, 0.05, { tip: 0.4 }); add(T.geo(), m.skin); add(T.flap(0.08, 0.92, 0.62, 0.014), m.line); for (const t of TOPS) add(T.patch(0.7, 0.94, 0.05, 0.95, t, { off: 0.01 }), thistle);
  }
  add(wheel(m, 0.24, 0.12), null, 0, -G + 0.24, -0.35); add(rod([0, 0.18, 4.35], [0, 0.02, 4.45], 0.025, m.dark));
  return bake(g);
}

// ---------------------------------------------------------------- Cloudberry: the airship with two hulls
export function buildCloudberry() {
  const m = baseMats(0xfaf3df, { line: 0.8 }), { g, add } = kit(), G = GEAR.cloudberry, berry = paint(0xf0902a), leaf = paint(0x4c8a4a), X = 5.6, props = [];
  const E = hull([{ z: -31, w: 0.6, h: 0.6, y: 0 }, { z: -29, w: 4.6, h: 4.6, y: 0 }, { z: -22, w: 8.8, h: 8.8, y: 0 }, { z: -10, w: 10.6, h: 10.6, y: 0 }, { z: 6, w: 9.8, h: 9.8, y: 0 }, { z: 22, w: 5.6, h: 5.6, y: 0 }, { z: 31, w: 1.0, h: 1.0, y: 0 }], 2, 52);
  for (const s of SIDES) {
    add(E.geo(), m.skin, s * X, 0, 0); add(E.over(-30.9, -24.5, -180, 180, { off: 0.03 }), berry, s * X, 0, 0);
    for (let i = 0; i < 12; i++) add(E.over(-24.5, 30, i * 30 - 0.35, i * 30 + 0.35, { off: 0.03 }), m.line, s * X, 0, 0); for (const z of [-16, -4, 8, 19]) add(E.ring(z, 0.12, 0.03), m.line, s * X, 0, 0);
    add(E.side(s, -20, 4, -0.4, 2.6, { off: 0.05 }), lettering('Cloudberry', '#4c8a4a', 'italic 700'), s * X, 0, 0); add(E.side(s, -24, 26, -1.5, -0.9, { off: 0.04 }), berry, s * X, 0, 0);
    // leaves for fins
    const F = wing(0, 7.4, 17, 28, 25.5, 29, 0, 0, 0.6, 0.2, { tip: 0.9 }), O = wing(s * X, s * (X + 8.4), 17, 28, 25.5, 29, 0, 0, 0.6, 0.2, { tip: 0.9 }); add(stand(F.geo(), 0, s * X), leaf); add(O.geo(), leaf);
    for (let i = 1; i < 6; i++) { add(stand(F.line(0.25 + i * 0.1, 0.5, 0.36 + i * 0.1, 0.96, 0.08), 0, s * X), m.line); add(O.line(0.25 + i * 0.1, 0.5, 0.36 + i * 0.1, 0.96, 0.08), m.line); }
    const p = add(propeller(m, 4, 1.7, 0.28, { spinner: 0.35 }), null, s * X, 0, 31.6); p.rotation.y = Math.PI; p.userData.dir = s; props.push(p);
    for (const z of [-12, -5]) add(rod([s * 0.9, -4.4, z], [s * 3.2, -3.6, z], 0.12, m.line));
  }
  // a wing joins the two, with the third propeller in front of it
  const W = wing(-X, X, -13, -2, -13, -2, 0.4, 0.4, 1.1, 1.1, { tip: 0 }); add(W.geo(), berry);
  add(hull([{ z: -15, w: 0.8, h: 0.8, y: 0 }, { z: -13.4, w: 1.3, h: 1.3, y: 0 }, { z: -10, w: 0.4, h: 0.5, y: 0 }], 2, 24).geo(), leaf, 0, 0.5, 0); props.push(add(propeller(m, 4, 1.7, 0.28, { spinner: 0.35 }), null, 0, 0.5, -15.2)); add(wing(-X, X, 23, 26, 23, 26, 0, 0, 0.4, 0.4, { tip: 0 }).geo(), leaf);
  // the gondola
  const K = hull([{ z: -16, w: 0.9, h: 0.8, y: -0.1 }, { z: -15, w: 2.2, h: 1.8, y: 0 }, { z: -12.5, w: 2.6, h: 2.3, y: 0 }, { z: -5, w: 2.5, h: 2.2, y: 0 }, { z: -2, w: 0.8, h: 0.8, y: 0.4 }], 3); const y = -5.4;
  add(K.geo(), m.skin, 0, y, 0); add(K.over(-15.7, -14, -76, 76, { off: 0.02, rake: 0.5 }), m.glass, 0, y, 0); add(K.over(-15.5, -2.5, 120, 240, { off: 0.02 }), berry, 0, y, 0);
  for (const s of SIDES) for (let i = 0; i < 6; i++) add(K.side(s, -13.2 + i * 1.4, -12 + i * 1.4, -0.05, 0.75, { off: 0.02 }), m.glass, 0, y, 0);
  add(wheel(m, 0.5, 0.3), null, 0, -G + 0.5, -8); for (const s of SIDES) add(rod([s * 0.25, -G + 0.5, -8], [s * 0.25, y - 0.9, -8], 0.08, m.steel));
  lights(g, X + 8.2, 0, 26, 0, 31.2, 0.16); add(ball(0.18), glow(0xff3b30), 0, y - 1.18, -11);
  g.userData.props = props; return bake(g);
}

// ---------------------------------------------------------------- Twinwhisk: the helicopter
// Two rotors, one behind the other; they turn against each other, so it needs none at the tail.
export function buildTwinwhisk(cockpit) {
  const m = baseMats(0x5fc2a3, { line: 0.6 }), { g, add } = kit(), G = GEAR.twinwhisk, cream = paint(0xfff1d2), ink = paint(0x24483f);
  const H = hull([{ z: -2.65, w: 0.5, h: 0.45, y: -0.25 }, { z: -2.42, w: 1.0, h: 1.0, y: -0.15 }, { z: -1.8, w: 1.5, h: 1.52, y: 0.02 }, { z: -0.6, w: 1.66, h: 1.75, y: 0.1 }, { z: 2.6, w: 1.6, h: 1.65, y: 0.1 }, { z: 4.2, w: 1.0, h: 1.1, y: 0.32 }, { z: 5.0, w: 0.4, h: 0.5, y: 0.5 }], 2.5);
  add(H.geo(), m.skin); add(H.over(-2.6, 4.9, 116, 244, { off: 0.01 }), cream); for (const z of [-0.45, 1.2, 2.9]) add(H.ring(z, 0.02), m.line);
  const hole = porthole();
  for (const s of SIDES) {
    add(H.over(-2.5, -1.25, s * 4, s * 68, { off: 0.014, rake: 0.25 }), m.glass); add(H.over(-2.5, -1.85, s * 112, s * 158, { off: 0.018 }), m.glass);
    add(H.side(s, -1.4, -0.52, -0.6, 0.78, { off: 0.016 }), m.line); add(H.side(s, -1.36, -0.56, -0.56, 0.74, { off: 0.022 }), m.skin); add(H.side(s, -1.28, -0.64, 0.05, 0.68, { off: 0.03 }), m.glass);
    for (let i = 0; i < 4; i++) add(H.side(s, -0.15 + i * 0.75, 0.3 + i * 0.75, 0.2, 0.65, { off: 0.02 }), hole); add(H.side(s, 0.1, 2.5, -0.32, 0.06, { off: 0.018 }), lettering('Twinwhisk', '#24483f', 'italic 700'));
    // four wheels on short legs
    for (const [x, z] of [[0.95, -1.35], [1.15, 2.6]]) { add(wheel(m, 0.24, 0.16), null, s * x, -G + 0.24, z); add(rod([s * x, -G + 0.24, z], [s * 0.55, -0.55, z], 0.045, m.steel)); add(rod([s * x, -G + 0.28, z], [s * 0.5, -0.55, z + 0.5], 0.03, m.steel)); }
    const T = wing(s * 0.3, s * 1.7, 4.0, 4.9, 4.4, 4.95, 0.55, 0.75, 0.12, 0.07, { tip: 0.6 }); add(T.geo(), cream);
  }
  // the front mast in its hump, and the tall pylon behind with the engine
  add(hull([{ z: -1.9, w: 0.2, h: 0.1, y: 0.9 }, { z: -1.1, w: 0.75, h: 0.7, y: 0.95 }, { z: 0.6, w: 0.6, h: 0.5, y: 0.9 }, { z: 1.6, w: 0.2, h: 0.1, y: 0.88 }], 2.5, 26).geo(), cream); add(new THREE.CylinderGeometry(0.08, 0.11, 0.5, 14), m.steel, 0, 1.42, -0.9);
  const P = wing(0, 1.95, 2.6, 5.0, 3.4, 5.1, 0, 0, 0.85, 0.6, { tip: 0.1 }); add(stand(P.geo(), 0.6), cream); for (const t of TOPS) { add(stand(P.patch(0.35, 0.6, 0.22, 0.5, t, { off: 0.016 }), 0.6), m.dark); add(stand(P.patch(0.72, 0.9, 0.05, 0.95, t), 0.6), ink); }
  add(new THREE.CylinderGeometry(0.09, 0.13, 0.5, 14), m.steel, 0, 2.7, 4.2); add(rod([0, 1.3, 4.9], [0, 1.42, 5.35], 0.13, m.steel));
  lights(g, 1.66, 0.75, 4.6, 1.0, 5.2, 0.035); bake(g);
  const exterior = [...g.children];                   // hidden in the cockpit view
  cockpit.visible = false; g.add(cockpit); g.userData.cockpit = cockpit; g.userData.exterior = exterior;
  const rotors = [[1.68, -0.9, 0], [2.95, 4.2, Math.PI / 3]].map(([y, z, a]) => {
    const r = new THREE.Group(), put = (geo, mat) => { const o = new THREE.Mesh(geo, mat); r.add(o); return o; };
    for (let i = 0; i < 3; i++) {
      const q = i / 3 * Math.PI * 2; for (const [from, to, mat] of [[0.35, 3.5, m.prop], [3.5, 3.8, m.tip]]) { const b = put(box(0.24, 0.035, to - from), mat); b.geometry.translate(0, 0, (from + to) / 2); b.rotation.y = q; }
      r.add(rod([0, 0, 0], [Math.sin(q) * 0.5, 0, Math.cos(q) * 0.5], 0.045, m.steel));
    }
    put(new THREE.CylinderGeometry(0.13, 0.17, 0.16, 16), m.steel); put(ball(0.1), m.red).position.y = 0.1;
    const d = put(new THREE.CircleGeometry(3.85, 32), m.disc); d.rotation.x = -Math.PI / 2;
    r.position.set(0, y, z); r.rotation.y = a; g.add(r); return bake(r);
  });
  g.userData.rotors = rotors; g.userData.rotorDisc = m.disc; return g;
}

// ---------------------------------------------------------------- Splashbeak: the water bomber
// A flying boat with a bill, and a pouch under it for the water; one propeller pulls, one pushes.
export function buildSplashbeak() {
  const m = baseMats(0xf7f5ee, { line: 0.68 }), { g, add } = kit(), G = GEAR.splashbeak, bill = paint(0xf2942c), pouch = paint(0xf6c35a), sea = paint(0x1f6f9c);
  const H = hull([{ z: -7.6, w: 1.6, h: 1.7, y: 0.75 }, { z: -6.6, w: 2.3, h: 2.6, y: 0.6 }, { z: -4.5, w: 2.6, h: 3.1, y: 0.4 }, { z: 1.5, w: 2.55, h: 3.1, y: 0.4 }, { z: 2.3, w: 2.4, h: 2.7, y: 0.6 }, { z: 7, w: 1.3, h: 1.7, y: 1.15 }, { z: 10.4, w: 0.3, h: 0.6, y: 1.6 }], 2.6);
  add(H.geo(), m.skin); for (const z of [-5.6, -2.8, 0, 3.4, 5.6, 7.8]) add(H.ring(z, 0.03), m.line);
  // the bill, the pouch and the keel with its step
  add(hull([{ z: -12.6, w: 0.24, h: 0.2, y: 0.05 }, { z: -11.6, w: 0.85, h: 0.42, y: 0.2 }, { z: -9, w: 1.35, h: 0.8, y: 0.55 }, { z: -7.2, w: 1.7, h: 1.3, y: 0.75 }], 2.8, 30).geo(), bill); add(ball(0.16), m.red, 0, 0.02, -12.6);
  const B = hull([{ z: -12.3, w: 0.2, h: 0.1, y: -0.05 }, { z: -11, w: 0.95, h: 0.8, y: -0.25 }, { z: -8.8, w: 1.75, h: 1.9, y: -0.35 }, { z: -6.8, w: 2.1, h: 2.0, y: -0.3 }, { z: -5.0, w: 1.6, h: 1.2, y: -0.4 }], 2.1, 34); add(B.geo(), pouch); for (const z of [-10.6, -9.4, -8.2, -7.0]) add(B.over(z, z + 0.05, 95, 265, { off: 0.012 }), bill);
  add(hull([{ z: -6.4, w: 1.2, h: 0.5, y: -0.75 }, { z: -4.6, w: 2.6, h: 1.0, y: -0.8 }, { z: 1.7, w: 2.62, h: 1.0, y: -0.82 }, { z: 2.1, w: 1.8, h: 0.4, y: -0.7 }], 2).geo(), sea); add(rod([0, -1.26, -4.6], [0, -1.33, 1.7], 0.05, m.steel));
  const C = hull([{ z: -7.4, w: 1.1, h: 0.2, y: 1.55 }, { z: -6.7, w: 1.75, h: 1.15, y: 1.65 }, { z: -5.6, w: 1.85, h: 1.25, y: 1.65 }, { z: -4.2, w: 1.2, h: 0.4, y: 1.75 }], 2.8);
  add(C.geo(), m.glass); add(C.over(-5.6, -4.22, -180, 180, { off: 0.016 }), m.skin); add(C.over(-6.6, -5.5, -40, 40, { off: 0.018 }), m.skin); for (const a of [-60, -20, 20, 60]) add(C.over(-7.35, -6.5, a - 2, a + 2, { off: 0.016 }), m.skin);
  const hole = porthole(), props = [];
  for (const s of SIDES) {
    for (const z of [-3.9, -2.3, -0.7, 0.9]) add(H.side(s, z - 0.32, z + 0.32, 0.65, 1.29, { off: 0.02 }), hole); add(H.side(s, -6.2, 9.2, [0.1, 1.2], [0.4, 1.4], { off: 0.014 }), sea); add(H.side(s, 3.0, 6.6, [1.02, 1.32], [1.5, 1.62], { off: 0.022 }), lettering('Splashbeak', '#1f6f9c', 'italic 700'));
    const A = wing(s * 0.5, s * 4.6, -2.6, 1.3, -2.3, 1.2, 1.75, 2.9, 0.55, 0.5, { tip: 0 }), W = wing(s * 4.6, s * 14, -2.3, 1.2, -1.2, 0.7, 2.9, 2.2, 0.5, 0.2, { tip: 0.6 });
    for (const w of [A, W]) add(w.geo(), m.skin); add(W.flap(0.02, 0.46, 0.72, 0.035), m.line); add(W.flap(0.5, 0.94, 0.74, 0.035), m.line); add(W.line(0, 0.13, 0.95, 0.13, 0.025), m.line); for (const t of TOPS) add(W.patch(0.74, 0.955, 0.04, 0.96, t), sea);
    const f = hull([{ z: -2.1, w: 0.1, h: 0.14, y: 0.16 }, { z: -1.4, w: 0.52, h: 0.6, y: 0.04 }, { z: 0.1, w: 0.6, h: 0.66, y: 0 }, { z: 1.5, w: 0.06, h: 0.1, y: 0.16 }], 2.2, 24); add(f.geo(), bill, s * 11.6, 0.15, 0); for (const z of [-0.9, 0.1]) add(rod([s * 11.6, 0.35, z], [s * 11.6, 2.3, z], 0.05, m.skin, 2));
    gearLeg(g, [s * 1.15, -0.8, 0.3], [add(wheel(m, 0.5, 0.35), null, s * 1.65, -G + 0.5, 0.3)], [add(rod([s * 1.65, -G + 0.5, 0.3], [s * 1.15, -0.8, 0.3], 0.1, m.steel)), add(rod([s * 1.55, -G + 0.65, 0.3], [s * 1.18, -0.82, 0.8], 0.05, m.steel))], { rz: s * 137 * DEG, upright: true, shown: true });
    const T = wing(s * 0.05, s * 4.2, 8.2, 10.2, 8.8, 10.2, 1.8, 2.4, 0.3, 0.15, { tip: 0.4 }); add(T.geo(), m.skin); add(T.flap(0.08, 0.95, 0.62, 0.03), m.line);
    const F = wing(-0.8, 2.6, 8.4, 10.4, 9.4, 10.7, 0, 0, 0.22, 0.12, { tip: 0.6 }); add(stand(F.geo(), 2.4, s * 4.1), sea); add(stand(F.flap(0.1, 0.92, 0.62, 0.03), 2.4, s * 4.1), m.line);
  }
  // both engines in one pod above the wing
  const E = hull([{ z: -3.6, w: 0.75, h: 0.8, y: 0 }, { z: -2.6, w: 1.15, h: 1.25, y: 0 }, { z: 0.8, w: 1.15, h: 1.25, y: 0 }, { z: 2.0, w: 0.7, h: 0.75, y: 0 }], 2.3, 30), y = 4.1;
  add(E.geo(), bill, 0, y, 0); for (const z of [-2.4, -0.8, 0.8]) add(E.ring(z, 0.03), m.line, 0, y, 0); for (const s of SIDES) { add(E.side(s, -2.1, -1.2, -0.1, 0.25), m.dark, 0, y, 0); add(rod([s * 0.4, y - 0.4, -1.6], [s * 1.2, 2.0, -1.5], 0.09, m.skin, 2.4)); add(rod([s * 0.4, y - 0.4, 0.2], [s * 1.2, 2.0, 0.4], 0.09, m.skin, 2.4)); }
  props.push(add(propeller(m, 4, 1.75, 0.3, { spinner: 0.34, spinnerMat: m.white }), null, 0, y, -3.65)); const q = add(propeller(m, 4, 1.7, 0.3, { spinner: 0.32, spinnerMat: m.white }), null, 0, y, 2.05); q.rotation.y = Math.PI; props.push(q);
  gearLeg(g, [0, -0.7, -6.0], SIDES.map((s) => add(wheel(m, 0.36, 0.18), null, s * 0.17, -G + 0.36, -6.0)), [add(rod([0, -G + 0.36, -6.0], [0, -0.7, -6.0], 0.08, m.steel))], { rx: -100 * DEG });
  add(ball(0.09), glow(0xff3b30), 0, y + 0.7, -0.8); lights(g, 13.85, 2.2, -0.4, 1.65, 10.5, 0.08); g.userData.props = props; return bake(g);
}

// ---------------------------------------------------------------- Aunt Clara (1905)
// Three box kites, a bicycle and a good deal of confidence.
export function buildClara() {
  const m = baseMats(0xefe2bf, { line: 0.7 }), { g, add } = kit(), G = GEAR.clara, wood = paint(0x9a6b3a), cloth = lambert(0xf3e8ca, DS), rib = lambert(0xcdb98a, DS), wire = lambert(0x6d6a63), stripe = lambert(0xc6463f, DS);
  const cell = (z0, z1, half, y0, y1, posts, red) => {                                    // two wings one above the other, with cloth walls at the ends
    for (const y of [y0, y1]) for (const s of SIDES) {
      const W = wing(0, s * half, z0, z1, z0, z1, y, y, 0.07, 0.07, { tip: 0 }); add(W.geo(), cloth); for (let i = 0; i <= 8; i++) add(W.line(i / 8, 0.01, i / 8, 0.99, 0.022), rib); if (red) for (const t of TOPS) add(W.patch(0.72, 0.86, 0.03, 0.97, t, { off: 0.006 }), stripe);
      for (const z of [z0 + 0.03, z1 - 0.03]) add(rod([0, y, z], [s * half, y, z], 0.022, wood));
    }
    for (const s of SIDES) { add(box(0.012, y1 - y0, z1 - z0), cloth, s * half, (y0 + y1) / 2, (z0 + z1) / 2); for (const p of posts) { for (const z of [z0 + 0.05, z1 - 0.05]) add(rod([s * p, y0, z], [s * p, y1, z], 0.018, wood)); }
      const ps = [0, ...posts, half]; for (let i = 0; i < ps.length - 1; i++) { add(rod([s * ps[i], y0, z0 + 0.05], [s * ps[i + 1], y1, z0 + 0.05], 0.005, wire)); add(rod([s * ps[i], y1, z0 + 0.05], [s * ps[i + 1], y0, z0 + 0.05], 0.005, wire)); } }
  };
  cell(-0.55, 0.95, 5.2, 0.05, 1.75, [1.3, 2.6, 3.9], true); cell(-3.6, -2.95, 1.5, 0.45, 1.15, [0.75], false); cell(3.3, 4.2, 1.7, 0.35, 1.35, [0.85], true);
  for (const s of SIDES) { add(rod([s * 0.55, 0.05, -0.5], [s * 0.4, 0.5, -3.3], 0.025, wood)); add(rod([s * 0.55, 1.75, -0.5], [s * 0.4, 1.1, -3.3], 0.025, wood)); add(rod([s * 0.95, 0.05, 0.9], [s * 0.6, 0.4, 3.5], 0.025, wood)); add(rod([s * 0.95, 1.75, 0.9], [s * 0.6, 1.3, 3.5], 0.025, wood)); }
  // the bicycle: frame, saddle, handlebar, basket; two wheels in line and two small ones at the sides
  const hub = metal(0xb08a4a), spoke = (y, z, r) => { add(new THREE.TorusGeometry(r - 0.03, 0.03, 8, 30).rotateY(Math.PI / 2), m.tyre, 0, y, z); for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI; add(rod([0, y - Math.sin(a) * (r - 0.03), z - Math.cos(a) * (r - 0.03)], [0, y + Math.sin(a) * (r - 0.03), z + Math.cos(a) * (r - 0.03)], 0.005, m.steel)); } };
  spoke(-G + 0.36, -1.35, 0.36); spoke(-G + 0.36, 0.35, 0.36);
  for (const [a, b] of [[[0, -G + 0.36, -1.35], [0, 0.32, -1.1]], [[0, 0.22, -1.12], [0, -0.45, -0.45]], [[0, -0.45, -0.45], [0, 0.35, -0.25]], [[0, 0.22, -1.1], [0, 0.22, -0.28]], [[0, -G + 0.36, 0.35], [0, -0.45, -0.45]], [[0, -G + 0.36, 0.35], [0, 0.22, -0.26]]]) add(rod(a, b, 0.022, m.red));
  add(rod([-0.28, 0.42, -0.98], [0.28, 0.42, -0.98], 0.016, hub)); add(rod([0, 0.3, -1.1], [0, 0.42, -0.98], 0.016, hub)); add(hull([{ z: -0.42, w: 0.05, h: 0.05, y: 0 }, { z: -0.25, w: 0.12, h: 0.07, y: 0 }, { z: -0.06, w: 0.24, h: 0.09, y: 0.01 }], 2, 14).geo(), lambert(0x5b3420), 0, 0.4, 0); add(box(0.34, 0.22, 0.24), lambert(0xa57a43), 0, 0.3, -1.38);
  for (const s of SIDES) { add(wheel(m, 0.16, 0.05), null, s * 1.3, -G + 0.16, 0.35); add(rod([s * 1.3, -G + 0.16, 0.35], [s * 1.3, 0.05, 0.35], 0.018, wood)); add(rod([s * 1.3, -G + 0.16, 0.35], [s * 0.6, 0.05, 0.35], 0.012, wood)); }
  // Aunt Clara herself, in her hat
  const coat = lambert(0x3d5a80), skin = lambert(0xe6b795), hat = lambert(0x6b2d4d), body = add(new THREE.CapsuleGeometry(0.16, 0.36, 6, 14), coat, 0, 0.78, -0.28); body.rotation.x = 0.16; add(ball(0.12), skin, 0, 1.18, -0.38); add(turned([[0.02, 0.13], [0.11, 0.12], [0.125, 0.02], [0.24, 0.0], [0.23, -0.015]], 20).rotateX(-Math.PI / 2), hat, 0, 1.24, -0.38); add(ball(0.045), m.red, 0.1, 1.31, -0.44);
  for (const s of SIDES) { add(rod([s * 0.17, 0.95, -0.36], [s * 0.26, 0.44, -0.96], 0.042, coat)); add(rod([s * 0.08, 0.5, -0.3], [s * 0.1, 0.1, -0.7], 0.065, coat)); add(rod([s * 0.1, 0.1, -0.7], [s * 0.1, -0.4 - s * 0.12, -0.5], 0.05, coat)); }
  add(rod([0, 1.12, -0.26], [0.03, 1.02, 0.35], 0.03, stripe));                             // her scarf
  // the little engine and the propeller behind the wings
  add(box(0.34, 0.3, 0.42), m.engine, 0, 0.36, 0.42); for (const z of [0.3, 0.52]) { add(new THREE.CylinderGeometry(0.07, 0.07, 0.24, 12), m.steel, 0, 0.62, z); for (let k = 0; k < 4; k++) add(new THREE.CylinderGeometry(0.1, 0.1, 0.012, 12), m.engine, 0, 0.54 + k * 0.05, z); } add(new THREE.CapsuleGeometry(0.09, 0.3, 6, 12).rotateX(Math.PI / 2), hub, 0.0, 1.55, 0.35); add(rod([0, 0.4, 0.6], [0, 0.72, 1.25], 0.02, m.steel)); add(rod([0, 0.8, 0.4], [0, 0.8, 1.3], 0.025, m.steel));
  const p = add(propeller(m, 2, 0.72, 0.17, { blade: wood, tips: false, spinner: 0.06 }), null, 0, 0.8, 1.35); p.rotation.y = Math.PI; g.userData.props = [p]; return bake(g);
}
