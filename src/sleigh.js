// Santa's sleigh: a red sleigh on curled golden runners, Santa with his sack, and five reindeer in
// front (two pairs and a leader with a glowing nose). The reindeer gallop through the air: each leg
// hangs on a pivot that animateAircraft() in aircraft.js swings. Also the present it drops.
// Same axes as the other aircraft: -Z forward, +Y up, the origin near the sleigh's centre.
import * as THREE from 'three';
import { rod } from './parts.js';

export const SLEIGH_GEAR = 1.0;          // the origin above the bottom of the runners

const lambert = (color, extra = {}) => new THREE.MeshLambertMaterial({ color, ...extra });

// the side profile of the sleigh: [forward, up] in metres, extruded across its width
const PROFILE = [[-1.5, -0.55], [1.25, -0.55], [1.7, -0.32], [1.88, 0.08], [1.72, 0.38], [1.45, 0.22],
  [0.35, 0.05], [-0.95, 0.22], [-1.35, 0.92], [-1.62, 0.86]];

function sleighBody(mat, width) {
  const s = new THREE.Shape(PROFILE.map(([f, y]) => new THREE.Vector2(f, y)));
  const g = new THREE.ExtrudeGeometry(s, { depth: width, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.06, bevelSegments: 2, curveSegments: 6 });
  g.translate(0, 0, -width / 2);
  g.rotateY(Math.PI / 2);            // profile forward → -Z, extrusion → across (X)
  return new THREE.Mesh(g, mat);
}

function runner(mat, x) {
  const pts = [[-1.75, -1.0], [1.35, -1.0], [1.95, -0.85], [2.18, -0.45], [2.02, -0.12], [1.78, -0.28]]
    .map(([f, y]) => new THREE.Vector3(x, y, -f));
  return new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.045, 6), mat);
}

function santa(m) {
  const g = new THREE.Group();
  const coat = lambert(0xc4161c), fur = lambert(0xf4f1ea), skin = lambert(0xf0c2a0), black = lambert(0x1a1a1a);
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.46, 16, 12), coat);
  body.scale.set(1, 1.05, 0.9); body.position.y = 0.5; g.add(body);
  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.43, 0.05, 6, 20), black);
  belt.rotation.x = Math.PI / 2; belt.position.y = 0.42; g.add(belt);
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.04), m.gold);
  buckle.position.set(0, 0.42, -0.42); g.add(buckle);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.21, 14, 10), skin);
  head.position.y = 1.08; g.add(head);
  const beard = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10, 0, Math.PI * 2, Math.PI * 0.35, Math.PI * 0.65), fur);
  beard.scale.set(1, 1.35, 0.8); beard.position.set(0, 1.02, -0.07); g.add(beard);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), lambert(0xe08a7a));
  nose.position.set(0, 1.1, -0.21); g.add(nose);
  const brim = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.055, 6, 18), fur);
  brim.rotation.x = Math.PI / 2; brim.position.y = 1.22; g.add(brim);
  const hat = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.5, 14), coat);
  hat.position.set(0, 1.45, 0.08); hat.rotation.x = 0.45; g.add(hat);
  const pom = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), fur);
  pom.position.set(0, 1.62, 0.28); g.add(pom);
  // arms forward, holding the reins
  for (const s of [-1, 1]) {
    g.add(rod([s * 0.4, 0.75, 0], [s * 0.3, 0.6, -0.5], 0.09, coat));
    const mitten = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), black);
    mitten.position.set(s * 0.3, 0.6, -0.55); g.add(mitten);
  }
  return g;
}

export function buildPresent(color = 0xd42a2a, size = 0.55) {
  const g = new THREE.Group();
  const ribbon = lambert(0xf2c23a);
  g.add(new THREE.Mesh(new THREE.BoxGeometry(size, size * 0.8, size), lambert(color)));
  g.add(new THREE.Mesh(new THREE.BoxGeometry(size * 1.02, size * 0.82, size * 0.16), ribbon));
  g.add(new THREE.Mesh(new THREE.BoxGeometry(size * 0.16, size * 0.82, size * 1.02), ribbon));
  for (const s of [-1, 1]) {
    const bow = new THREE.Mesh(new THREE.TorusGeometry(size * 0.13, size * 0.04, 6, 12), ribbon);
    bow.position.set(s * size * 0.12, size * 0.5, 0); bow.rotation.y = Math.PI / 2; bow.rotation.z = s * 0.5;
    g.add(bow);
  }
  return g;
}
export const PRESENT_COLORS = [0xd42a2a, 0x1f8a4c, 0x2457c5, 0xf4f1ea, 0x8a2bb5, 0xe07a16];

function reindeer(m, red = false) {
  const g = new THREE.Group();
  const fur = lambert(0x7a4b2a), light = lambert(0xd9c3a0), hoof = lambert(0x2a1d14), antler = lambert(0xc9b48a);
  // feet at y = 0 (the group sits at the runners' height); the shoulder about 1.1 m up
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.4, 14, 10), fur);
  body.scale.set(0.85, 0.8, 1.6); body.position.y = 1.05; g.add(body);
  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8), light);
  belly.scale.set(0.9, 0.5, 1.5); belly.position.y = 0.9; g.add(belly);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.19, 0.6, 8), fur);
  neck.position.set(0, 1.42, -0.55); neck.rotation.x = -0.6; g.add(neck);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), fur);
  head.scale.set(0.85, 0.85, 1.5); head.position.set(0, 1.68, -0.78); g.add(head);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(red ? 0.085 : 0.06, 10, 8),
    red ? new THREE.MeshBasicMaterial({ color: 0xff2a1a }) : lambert(0x1a1a1a));
  nose.position.set(0, 1.64, -1.02); g.add(nose);
  if (red) {
    // the glow around Rudolph's nose: a soft sprite that is always bright
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const x = c.getContext('2d'), grd = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    grd.addColorStop(0, 'rgba(255,80,50,1)'); grd.addColorStop(0.35, 'rgba(255,40,20,0.45)'); grd.addColorStop(1, 'rgba(255,0,0,0)');
    x.fillStyle = grd; x.fillRect(0, 0, 64, 64);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), blending: THREE.AdditiveBlending, depthWrite: false }));
    glow.scale.set(1.1, 1.1, 1); glow.position.copy(nose.position); g.add(glow);
    g.userData.glow = glow;
  }
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.16, 6), fur);
    ear.position.set(s * 0.13, 1.78, -0.68); ear.rotation.z = -s * 1.1; g.add(ear);
    // antlers: a beam that sweeps back and up, with three tines
    const a0 = [s * 0.07, 1.82, -0.72], a1 = [s * 0.3, 2.1, -0.6], a2 = [s * 0.38, 2.35, -0.42];
    g.add(rod(a0, a1, 0.025, antler)); g.add(rod(a1, a2, 0.022, antler));
    g.add(rod(a1, [s * 0.25, 2.28, -0.78], 0.018, antler));
    g.add(rod([s * 0.35, 2.24, -0.5], [s * 0.5, 2.38, -0.6], 0.016, antler));
    g.add(rod(a2, [s * 0.3, 2.48, -0.3], 0.016, antler));
  }
  const tail = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 5), light);
  tail.position.set(0, 1.18, 0.66); g.add(tail);
  // legs: a pivot at the hip, the leg and its hoof below it
  const legs = [];
  for (const [x, z, front] of [[-0.17, -0.42, 1], [0.17, -0.42, 1], [-0.17, 0.42, 0], [0.17, 0.42, 0]]) {
    const pivot = new THREE.Group(); pivot.position.set(x, 0.95, z);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.035, 0.92, 6), fur);
    leg.position.y = -0.46; pivot.add(leg);
    const h = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.06, 6), hoof);
    h.position.y = -0.93; pivot.add(h);
    g.add(pivot);
    legs.push({ pivot, phase: (front ? 0 : 2.4) + (x > 0 ? 0.5 : 0) });
  }
  // the red harness with a little golden bell
  const strap = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.03, 6, 18), lambert(0xa3121b));
  strap.position.set(0, 1.05, -0.3); strap.scale.set(0.9, 1.05, 1); strap.rotation.y = Math.PI / 2;
  strap.rotation.order = 'YXZ'; g.add(strap);
  const bell = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), m.gold);
  bell.position.set(0, 0.72, -0.4); g.add(bell);
  g.userData.legs = legs;
  return g;
}

export function buildSleigh() {
  const g = new THREE.Group();
  const m = { red: lambert(0xb3121c), gold: lambert(0xe0b23a), wood: lambert(0x5a3820), dark: lambert(0x2a1a12) };
  const add = (o, x = 0, y = 0, z = 0) => { o.position.set(x, y, z); g.add(o); return o; };
  const W = 1.5;
  add(sleighBody(m.red, W));
  // golden trim along the sides and the seat cushion
  for (const s of [-1, 1]) {
    add(new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.08, 2.6), m.gold), s * (W / 2 + 0.07), -0.3, -0.05);
    add(runner(m.gold, s * 0.62));
    for (const f of [-1.2, 0, 1.15]) g.add(rod([s * 0.62, -1.0, -f], [s * 0.55, -0.56, -f], 0.035, m.gold));
  }
  add(new THREE.Mesh(new THREE.BoxGeometry(W - 0.1, 0.14, 1.0), lambert(0x1f6b3a)), 0, 0.12, 0.5);
  const sa = santa(m);
  sa.position.set(0, 0.1, 0.45); g.add(sa);
  // the sack, with a few presents peeking out
  const sack = add(new THREE.Mesh(new THREE.SphereGeometry(0.55, 14, 10), lambert(0x6b4a2c)), 0, 0.62, 1.15);
  sack.scale.set(1.1, 1.0, 0.85);
  const tie = add(new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 0.3, 10), lambert(0x6b4a2c)), 0, 1.15, 1.2);
  tie.rotation.x = 0.3;
  [[-0.3, 1.25, 1.05, 0], [0.25, 1.3, 1.3, 1], [0.05, 1.42, 0.95, 2]].forEach(([x, y, z, i]) => {
    const p = buildPresent(PRESENT_COLORS[i], 0.32); p.position.set(x, y, z); p.rotation.set(0.3 * i, 0.5 + i, 0.2); g.add(p);
  });
  // the team: two pairs and Rudolph in front, the feet level with the runners
  const legs = [], team = [];
  for (const [x, z, red] of [[-0.6, -3.4, false], [0.6, -3.4, false], [-0.6, -5.6, false], [0.6, -5.6, false], [0, -7.8, true]]) {
    const r = reindeer(m, red);
    r.position.set(x, -SLEIGH_GEAR, z);
    g.add(r); team.push(r);
    legs.push(...r.userData.legs);
    if (red) g.userData.glow = r.userData.glow;
  }
  // traces from the sleigh's front to each pair, and the reins to Santa's hands
  const trace = lambert(0x3a2414);
  for (const s of [-1, 1]) {
    g.add(rod([s * 0.5, -0.2, -1.75], [s * 0.6, 0.05, -2.95], 0.025, trace));
    g.add(rod([s * 0.6, 0.05, -3.9], [s * 0.6, 0.05, -5.15], 0.025, trace));
    g.add(rod([s * 0.6, 0.05, -6.1], [s * 0.15, 0.05, -7.35], 0.025, trace));
    g.add(rod([s * 0.3, 0.7, -0.1], [s * 0.6, 0.6, -2.9], 0.012, trace));
  }
  // from Santa's seat: the sleigh and the team stay in view, only Santa himself is hidden
  // (an empty "cockpit" whose panel is never drawn)
  const seat = new THREE.Group(); seat.userData.panel = { last: Infinity };
  g.add(seat);
  g.userData.cockpit = seat; g.userData.exterior = [sa];
  g.userData.legs = legs;
  g.userData.team = team;
  return g;
}

// gallop: legs swing and the team bobs, faster with the throttle or the speed (the autopilot glides
// down with the throttle almost closed); still only when it stands
export function animateSleigh(obj, dt, power, speed = 0) {
  const u = obj.userData;
  const effort = Math.max(power, Math.min(1, speed / 45));
  u.t = (u.t || 0) + dt * (5 + effort * 7);
  const amp = power > 0.02 || speed > 1 ? 0.35 + 0.4 * effort : 0;
  for (const l of u.legs) l.pivot.rotation.x = Math.sin(u.t + l.phase) * amp;
  u.team.forEach((r, i) => { r.position.y = -SLEIGH_GEAR + (amp ? Math.max(0, Math.sin(u.t * 2 + i)) * 0.12 * amp : 0); });
  if (u.glow) { const s = 1 + 0.15 * Math.sin(u.t * 0.7); u.glow.scale.set(1.1 * s, 1.1 * s, 1); }
}
