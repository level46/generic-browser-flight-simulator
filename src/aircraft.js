// The aircraft you can fly: a low-poly model, the flight values and the engine sound of each.
// Units are metres, m/s and m/s²; the model's -Z is forward and +Y up, its origin near the centre of
// gravity. `gear` is how far the origin sits above the ground contact (wheels, skids, basket),
// `mainWheelZ` where the main wheels are (the pivot when a tail-dragger's tail sits down),
// `retract` the seconds a retractable landing gear takes to fold in (none: it is fixed) and
// `tailDown` the three-point attitude on the ground (0 for nose-wheel aircraft and skids).
//
// kind: 'plane'   — wings, thrust and the arcade flight model in main.js
//       'glider'  — a plane without engine: thermals and ridge lift, winch launch, airbrakes
//       'balloon' — burner and vent only; it drifts with the wind
//       'airship' — slow, neutral buoyancy, turns and climbs without banking
//       'heli'    — collective, cyclic and pedals; hovers and lands on roofs
import { L, dec, getLang } from './i18n.js';
import * as THREE from 'three';
import { GEAR, buildBumbletub, buildClara, buildCloudberry, buildCloudwhale, buildLongshanks, buildMarlow, buildPipkin, buildSilverquill, buildSplashbeak, buildThistledown, buildTwinwhisk, buildZipwing } from './models.js';
import { PARA_GEAR, buildParaglider } from './paraglider.js';
import { buildSleigh, animateSleigh, SLEIGH_GEAR } from './sleigh.js';
import { DEG, DS, bake, baseMats, grid, lambert, poseGear, rod } from './parts.js';

const spin = (list, dt, rate) => { for (const p of list) p.rotation.z += dt * rate * (p.userData.dir ?? 1); };

// ---------------------------------------------------------------- hot-air balloon
function buildBalloon() {
  const g = new THREE.Group();
  // envelope: a lathe profile (throat at the bottom, widest at two thirds, round top)
  const prof = [];
  for (let i = 0; i <= 24; i++) {
    const t = i / 24;
    const y = 6 + t * 21;
    const r = t < 0.62 ? 1.6 + 7.6 * Math.sin(t / 0.62 * Math.PI / 2) ** 0.9 : 9.2 * Math.cos((t - 0.62) / 0.38 * Math.PI / 2) ** 0.6;
    prof.push(new THREE.Vector2(Math.max(0.01, r), y));
  }
  let env = new THREE.LatheGeometry(prof, 48);
  env = env.toNonIndexed();                          // every facet its own colour: sharp edges between the gores
  const colors = [];
  const gores = [new THREE.Color(0xd7263d), new THREE.Color(0xf4b400), new THREE.Color(0x1b6ca8), new THREE.Color(0xf6f1e7)];
  const pa = env.getAttribute('position');
  for (let i = 0; i < pa.count; i++) {
    const f = i - i % 3;                             // by the middle of its triangle
    const a = Math.atan2(pa.getZ(f) + pa.getZ(f + 1) + pa.getZ(f + 2), pa.getX(f) + pa.getX(f + 1) + pa.getX(f + 2)) + Math.PI;
    const c = gores[Math.floor(a / (Math.PI * 2) * 12 + 0.001) % 4];
    colors.push(c.r, c.g, c.b);
  }
  env.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  g.add(new THREE.Mesh(env, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })));
  // basket, cables, burner
  const tape = lambert(0x6d6a63, DS), wicker = lambert(0x8a6438), dark = lambert(0x222222);
  const basket = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.1, 1.4), wicker);
  basket.position.y = 0.55; g.add(basket);
  const pad = lambert(0x5b2f1a), band = lambert(0x6f4c28), suit = lambert(0x27405f), face = lambert(0xe0b090);
  for (const y of [0.18, 0.4, 0.62, 0.84]) { const b = new THREE.Mesh(new THREE.BoxGeometry(1.43, 0.035, 1.43), band); b.position.y = y; g.add(b); }
  for (const s of [-1, 1]) { g.add(rod([s * 0.7, 1.12, -0.74], [s * 0.7, 1.12, 0.74], 0.06, pad), rod([-0.74, 1.12, s * 0.7], [0.74, 1.12, s * 0.7], 0.06, pad)); for (const q of [-1, 1]) g.add(rod([s * 0.62, 1.1, q * 0.62], [s * 0.3, 2.3, q * 0.3], 0.03, dark)); }
  const inside = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.02, 1.26), dark); inside.position.y = 1.105; g.add(inside);
  for (const [x, z] of [[-0.3, 0.1], [0.32, -0.15]]) { const t = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.4, 5, 12), suit); t.position.set(x, 1.3, z); const h = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 10), face); h.position.set(x, 1.76, z); g.add(t, h); }
  for (let i = 0; i < 24; i++) {                     // the load tapes over the envelope's seams
    const a = i / 24 * Math.PI * 2; g.add(new THREE.Mesh(grid((u, v) => { const k = Math.min(23, Math.floor(v * 24)), f = v * 24 - k, r = prof[k].x + (prof[k + 1].x - prof[k].x) * f + 0.02, b = a + (u - 0.5) * 0.05 / Math.max(0.3, r); return [Math.cos(b) * r, prof[k].y + (prof[k + 1].y - prof[k].y) * f, Math.sin(b) * r]; }, 1, 24), tape));
  }
  for (const [x, z] of [[-0.7, -0.7], [0.7, -0.7], [-0.7, 0.7], [0.7, 0.7]]) g.add(rod([x, 1.1, z], [x * 2.1, 6.1, z * 2.1], 0.02, dark));
  const burner = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.3, 0.4, 10), lambert(0x9aa0a6));
  burner.position.y = 2.4; g.add(burner);
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.4, 2.6, 12, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xffa340, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  flame.position.y = 3.9; g.add(flame);
  g.userData.flame = flame;
  return bake(g);
}

// ---------------------------------------------------------------- the helicopter's cockpit
// Seen from the right-hand seat: panel with live instruments (drawHeliPanel), glare shield, window frames,
// the doors' frames and the cyclic stick.
function buildCockpit() {
  const g = new THREE.Group();
  const frame = lambert(0x2a2d31), panelBody = lambert(0x1b1d20), seat = lambert(0x3b4148);
  const canvas = document.createElement('canvas');
  canvas.width = 1024; canvas.height = 256;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  // panel, tilted back towards the pilot
  const panel = new THREE.Group();
  panel.position.set(0.12, 0.06, -2.15);
  panel.rotation.x = -0.45;
  panel.scale.setScalar(0.82);
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.36, 0.1), panelBody);
  panel.add(body);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.325), new THREE.MeshBasicMaterial({ map: tex }));
  face.position.z = 0.051;
  panel.add(face);
  g.add(panel);
  const shield = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.04, 0.3), frame);
  shield.position.set(0.1, 0.24, -2.18); shield.rotation.x = 0.15; shield.scale.set(0.85, 1, 0.8);
  g.add(shield);
  // centre console down to the floor
  const consoleBox = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.45, 0.5), panelBody);
  consoleBox.position.set(0, -0.32, -1.8); g.add(consoleBox);
  // window frames: centre post, side posts, roof edge, door frames
  g.add(rod([0, 0.18, -2.2], [0, 1.2, -1.3], 0.016, frame));
  for (const s of [-1, 1]) {
    g.add(rod([s * 0.8, 0.15, -2.0], [s * 0.78, 1.18, -1.25], 0.018, frame));
    g.add(rod([s * 0.82, -0.35, -0.95], [s * 0.82, 1.25, -0.95], 0.025, frame));
    g.add(rod([s * 0.78, 1.18, -1.25], [s * 0.8, 1.25, -0.2], 0.02, frame));
    g.add(rod([s * 0.8, 0.15, -2.0], [s * 0.82, -0.3, -1.45], 0.018, frame));
  }
  g.add(rod([-0.78, 1.18, -1.25], [0.78, 1.18, -1.25], 0.02, frame));
  // roof and the overhead panel, the seats behind
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.05, 1.1), frame);
  roof.position.set(0, 1.27, -0.7); g.add(roof);
  const overhead = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.06, 0.5), panelBody);
  overhead.position.set(0, 1.22, -0.85); g.add(overhead);
  for (const s of [-1, 1]) {
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.8, 0.08), seat);
    back.position.set(s * 0.38, 0.35, -0.55); g.add(back);
  }
  // cyclic stick in front of the right seat, collective lever beside it
  g.add(rod([0.35, -0.4, -1.45], [0.36, 0.05, -1.5], 0.018, frame));
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.1, 8), seat);
  grip.position.set(0.36, 0.1, -1.5); g.add(grip);
  g.add(rod([0.12, -0.3, -1.1], [0.2, -0.05, -1.4], 0.015, frame));
  g.userData.panel = { canvas, tex, ctx: canvas.getContext('2d'), last: 0 };
  return g;
}

export function drawHeliPanel(p, v) {
  const c = p.ctx, W = 1024, H = 256;
  c.fillStyle = '#16181b'; c.fillRect(0, 0, W, H);
  const dial = (cx, label, value, unit, frac, ticks, warn) => {
    const r = 100, cy = 128;
    c.fillStyle = '#060708'; c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#5a6068'; c.lineWidth = 4; c.stroke();
    c.strokeStyle = '#d9dde2'; c.lineWidth = 3;
    for (let i = 0; i <= ticks; i++) {
      const a = -Math.PI * 1.25 + i / ticks * Math.PI * 1.5;
      c.beginPath(); c.moveTo(cx + Math.cos(a) * (r - 6), cy + Math.sin(a) * (r - 6)); c.lineTo(cx + Math.cos(a) * (r - 20), cy + Math.sin(a) * (r - 20)); c.stroke();
    }
    const a = -Math.PI * 1.25 + Math.max(0, Math.min(1, frac)) * Math.PI * 1.5;
    c.strokeStyle = warn ? '#ff5a4a' : '#ffb347'; c.lineWidth = 6;
    c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(a) * (r - 14), cy + Math.sin(a) * (r - 14)); c.stroke();
    c.fillStyle = '#9aa3ad'; c.font = '600 22px sans-serif'; c.textAlign = 'center';
    c.fillText(label, cx, cy - 38);
    c.fillStyle = '#ffffff'; c.font = '700 34px sans-serif';
    c.fillText(value, cx, cy + 52);
    c.fillStyle = '#9aa3ad'; c.font = '600 18px sans-serif';
    c.fillText(unit, cx, cy + 76);
  };
  dial(118, L('SPEED'), Math.round(v.kmh), 'km/h', v.kmh / 250, 10, v.kmh > 240);
  dial(330, L('ALT'), Math.round(v.alt), 'm', (v.alt % 1000) / 1000, 10, false);
  dial(542, L('CLIMB'), `${v.vs >= 0 ? '+' : ''}${dec(v.vs)}`, 'm/s', 0.5 + v.vs / 20, 10, v.vs < -3.5 && v.agl < 30);
  // heading: a compass card
  const cx = 754, cy = 128, r = 100;
  c.fillStyle = '#060708'; c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); c.fill();
  c.strokeStyle = '#5a6068'; c.lineWidth = 4; c.stroke();
  c.save(); c.translate(cx, cy); c.rotate(-v.hdg * Math.PI / 180);
  c.fillStyle = '#d9dde2'; c.font = '700 26px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
  for (const [d, t] of [[0, 'N'], [90, getLang() === 'de' ? 'O' : 'E'], [180, 'S'], [270, 'W']]) {
    c.save(); c.rotate(d * Math.PI / 180); c.fillStyle = d === 0 ? '#ffb347' : '#d9dde2'; c.fillText(t, 0, -r + 26); c.restore();
  }
  c.restore();
  c.strokeStyle = '#ffb347'; c.lineWidth = 5; c.beginPath(); c.moveTo(cx, cy - 30); c.lineTo(cx, cy + 30); c.moveTo(cx - 26, cy); c.lineTo(cx + 26, cy); c.stroke();
  c.fillStyle = '#ffffff'; c.font = '700 26px sans-serif'; c.textBaseline = 'alphabetic';
  c.fillText(`${Math.round((v.hdg + 360) % 360).toString().padStart(3, '0')}°`, cx, cy + 70);
  // collective bar
  c.fillStyle = '#060708'; c.fillRect(902, 28, 70, 200);
  c.fillStyle = '#ffb347'; c.fillRect(908, 28 + 194 * (1 - v.collective), 58, 194 * v.collective);
  c.fillStyle = '#9aa3ad'; c.font = '600 18px sans-serif'; c.textAlign = 'center';
  c.fillText(L('COLL'), 937, 22 + 230);
  p.tex.needsUpdate = true;
}

// ---------------------------------------------------------------- the list
// sound: what sound-worklet.js makes. piston: cylinders and firings per crankshaft turn, propeller
// blades and gearing; idle/max rpm. jet, heli and burner are their own sounds; glider has none.
export const AIRCRAFT = [
  {
    id: 'marlow', name: 'Grand Marlow', kind: 'plane', build: buildMarlow,
    gear: GEAR.marlow, mainWheelZ: -1.9, tailDown: 9 * DEG, maxBank: 9, hitDrop: 1.6,
    stall: 28, rotate: 31, thrust: 6.2, drag: 0.00094, maxLand: 50, cruise: 70,
    rates: { pitch: 0.7, roll: 1.0, yaw: 0.3 }, turnMax: 120,
    cam: { dist: 54, height: 12, cockpitUp: 1.75, cockpitFwd: 7.0 },
    sound: { type: 'piston', engines: 4, cylinders: 9, blades: 3, gear: 1, idle: 600, max: 2100, thump: 70 },
    about: 'An airliner from the great days that never were: four engines, portholes and a lounge in the nose. Steady and forgiving.',
  },
  {
    id: 'pipkin', name: 'Pipkin', kind: 'plane', build: buildPipkin,
    gear: GEAR.pipkin, mainWheelZ: 0.35, tailDown: 0, maxBank: 10, hitDrop: 1.0, nosewheel: true,
    stall: 22, rotate: 27, thrust: 3.3, drag: 0.0009, maxLand: 40, cruise: 53,
    rates: { pitch: 0.9, roll: 1.5, yaw: 0.4 }, turnMax: 80,
    cam: { dist: 22, height: 6, cockpitUp: 0.5, cockpitFwd: 1.25, cockpitRight: -0.25 },
    sound: { type: 'piston', engines: 1, cylinders: 4, blades: 3, gear: 1, idle: 800, max: 2700, thump: 110, smooth: 0.7 },
    about: 'The trainer: an egg with wings and the propeller at the back, so nothing blocks the view. Easy, takes off at about 100 km/h.',
  },
  {
    id: 'longshanks', name: 'Longshanks', kind: 'plane', build: buildLongshanks,
    gear: GEAR.longshanks, mainWheelZ: -1.2, tailDown: 11 * DEG, maxBank: 12, hitDrop: 1.4,
    stall: 13, rotate: 15, thrust: 4.6, drag: 0.0019, maxLand: 30, cruise: 38,
    rates: { pitch: 0.9, roll: 1.4, yaw: 0.45 }, turnMax: 60,
    cam: { dist: 27, height: 7, cockpitUp: 0.9, cockpitFwd: 1.3 },
    sound: { type: 'piston', engines: 1, cylinders: 9, blades: 2, gear: 1, idle: 700, max: 2000, thump: 90 },
    about: 'A wading bird with an engine. Takes off in about 50 m and lands almost on the spot. Flies from 55 km/h.',
  },
  {
    id: 'bumbletub', name: 'Bumbletub', kind: 'plane', build: buildBumbletub,
    gear: GEAR.bumbletub, mainWheelZ: -1.7, tailDown: 11 * DEG, maxBank: 10, hitDrop: 1.5,
    stall: 17, rotate: 20, thrust: 4.9, drag: 0.00095, maxLand: 38, cruise: 50,
    rates: { pitch: 0.7, roll: 0.9, yaw: 0.35 }, turnMax: 80,
    cam: { dist: 36, height: 10, cockpitUp: 1.25, cockpitFwd: 2.1 },
    sound: { type: 'piston', engines: 1, cylinders: 9, blades: 4, gear: 0.637, idle: 600, max: 2200, thump: 65 },
    special: { label: 'JUMP', key: 'J', help: 'drop a parachutist' },
    about: 'A stout, striped biplane that hums and carries parachutists. Very slow and stable. J drops a jumper.',
  },
  {
    id: 'cloudwhale', name: 'Cloudwhale', kind: 'plane', build: buildCloudwhale,
    gear: GEAR.cloudwhale, mainWheelZ: 2, tailDown: 0, maxBank: 6, hitDrop: 4.6, nosewheel: true, retract: 8, big: true,
    stall: 62, rotate: 80, thrust: 2.5, drag: 0.000038, maxLand: 85, cruise: 120,
    rates: { pitch: 0.42, roll: 0.6, yaw: 0.15 }, turnMax: 260,
    cam: { dist: 98, height: 22, cockpitUp: 1.4, cockpitFwd: 32.5, cockpitRight: -0.6 },
    sound: { type: 'jet', fan: true, engines: 4 },
    about: 'The jumbo: 75 m long and wider than it is high, with four engines on top of its wings and flukes for a tail. Slow to answer. Takes off at about 290 km/h after nearly 2 km: use a long runway, such as San Francisco.',
  },
  {
    id: 'zipwing', name: 'Zipwing', kind: 'plane', build: buildZipwing,
    gear: GEAR.zipwing, mainWheelZ: 1, tailDown: 0, maxBank: 8, hitDrop: 1.2, nosewheel: true, retract: 4,
    stall: 68, rotate: 86, thrust: 5.2, afterburner: 1.8, drag: 0.00006, maxLand: 100, cruise: 170,
    rates: { pitch: 1.3, roll: 3.4, yaw: 0.3 }, turnMax: 260,
    cam: { dist: 34, height: 8, cockpitUp: 0.85, cockpitFwd: 4.2 },
    sound: { type: 'jet', idle: 0.25, max: 1 },
    about: 'A fast jet for fun, with wings that sweep forwards. Above 85 % thrust the afterburner lights. Takes off at 310 km/h: use a long runway, such as Zürich.',
  },
  {
    id: 'silverquill', name: 'Silverquill', kind: 'plane', build: buildSilverquill,
    gear: GEAR.silverquill, mainWheelZ: 4, tailDown: 0, maxBank: 7, hitDrop: 3.6, nosewheel: true, retract: 7,
    stall: 72, rotate: 100, thrust: 5, afterburner: 1.7, drag: 0.000026, maxLand: 95, cruise: 230,
    rates: { pitch: 0.45, roll: 0.9, yaw: 0.15 }, turnMax: 320, mach: true,
    cam: { dist: 105, height: 20, cockpitUp: 0.4, cockpitFwd: 31, cockpitRight: -0.3 },
    sound: { type: 'jet', engines: 3 },
    about: 'Faster than sound: above 85 % thrust the afterburners light, and at Mach 1 comes the sonic boom. The pilots sit in a nose of glass. Lifts off at 360 km/h: use a very long runway, such as New York JFK.',
  },
  {
    id: 'thistledown', name: 'Thistledown (glider)', kind: 'glider', build: buildThistledown,
    gear: GEAR.thistledown, mainWheelZ: -0.35, tailDown: 5 * DEG, maxBank: 14, hitDrop: 0.6,
    stall: 15, rotate: 17, thrust: 0, drag: 0.00016, maxLand: 33, cruise: 22,
    rates: { pitch: 0.9, roll: 1.1, yaw: 0.4 }, turnMax: 45,
    cam: { dist: 25, height: 5.5, cockpitUp: 0.5, cockpitFwd: 1.7 },
    sound: { type: 'none' },
    special: { label: 'WINCH', key: 'J', help: 'winch launch / release the cable' },
    about: 'No engine. On the ground J (or WINCH) starts a winch launch to about 400 m. Climb in thermals under the clouds and on hills in the wind. Throttle opens the airbrakes.',
  },
  {
    id: 'balloon', name: 'Hot-air balloon', kind: 'balloon', build: buildBalloon,
    gear: 0.02, mainWheelZ: 0, tailDown: 0, maxBank: 90, hitDrop: 0.2,
    cam: { dist: 55, height: 10, cockpitUp: 1.6, cockpitFwd: 0 },
    sound: { type: 'burner' },
    about: 'Throttle is the burner, Ctrl / − opens the vent. The wind takes you along; it turns with height. A / D (or tilting) turn the basket.',
  },
  {
    id: 'cloudberry', name: 'Cloudberry (airship)', kind: 'airship', build: buildCloudberry,
    gear: GEAR.cloudberry, mainWheelZ: 0, tailDown: 0, maxBank: 90, hitDrop: 7.2,
    cruise: 20, maxSpeed: 35,
    cam: { dist: 135, height: 30, cockpitUp: -5.0, cockpitFwd: 14.8 },
    sound: { type: 'piston', engines: 3, cylinders: 4, blades: 4, gear: 0.5, idle: 900, max: 2700, thump: 95, quiet: 0.45 },
    about: 'Two hulls side by side, 62 m long and almost silent. Throttle for speed, W / S to climb and sink, A / D to turn.',
  },
  {
    id: 'twinwhisk', name: 'Twinwhisk (helicopter)', kind: 'heli', build: () => buildTwinwhisk(buildCockpit()),
    gear: GEAR.twinwhisk, mainWheelZ: 0, tailDown: 0, maxBank: 90, hitDrop: 1.3,
    cruise: 0, maxSpeed: 68,
    cam: { dist: 26, height: 6.5, cockpitUp: 0.6, cockpitFwd: 1.15, cockpitRight: 0.36, cockpitPitch: -0.16 },
    sound: { type: 'heli', blades: 3, tail: 0.25 },
    about: 'Two rotors that turn against each other. Easy mode: the middle of the throttle holds the height, tilting flies, level stops. Realistic mode (menu): collective and cyclic. Lands on fields, squares and flat roofs.',
  },
  {
    id: 'paraglider', name: 'Paraglider', kind: 'glider', build: buildParaglider,
    gear: PARA_GEAR, mainWheelZ: 0, tailDown: 0, maxBank: 40, hitDrop: 0.8, nosewheel: true,
    stall: 6.5, rotate: 7, thrust: 0, drag: 0.004, maxLand: 14, cruise: 10, vmax: 15,
    polar: { min: 1.1, best: 9.5, k: 0.05 }, footLaunch: true,
    rates: { pitch: 0.4, roll: 0.9, yaw: 0.3 }, turnMax: 14,
    throttleLabel: ['Big ears', 'EARS'],
    cam: { dist: 16, height: 5, cockpitUp: 0.85, cockpitFwd: 0.1 },
    sound: { type: 'none' },
    special: { label: 'LAUNCH', key: 'J', help: 'run down the slope and take off' },
    about: 'Silent. Start on a hilltop (Lake Annecy or Babadağ under Start at): J (or LAUNCH) turns you down the slope and you run off. Climb in thermals under the clouds and on slopes facing the wind. Throttle pulls in the wing tips (big ears) to sink.',
  },
  {
    id: 'splashbeak', name: 'Splashbeak (water bomber)', kind: 'plane', build: buildSplashbeak,
    gear: GEAR.splashbeak, mainWheelZ: 0.3, tailDown: 0, maxBank: 8, hitDrop: 2.0, nosewheel: true, retract: 5,
    stall: 33, rotate: 38, thrust: 3.8, drag: 0.00045, maxLand: 48, cruise: 75,
    rates: { pitch: 0.7, roll: 1.0, yaw: 0.35 }, turnMax: 120, scoop: 6100,
    cam: { dist: 45, height: 11, cockpitUp: 1.85, cockpitFwd: 6.5, cockpitRight: -0.4 },
    sound: { type: 'piston', engines: 2, cylinders: 14, blades: 4, gear: 0.5, idle: 900, max: 1800, thump: 40, smooth: 0.85 },
    special: { label: 'DROP', key: 'J', help: 'drop the water' },
    about: 'The water bomber. Skim a lake or a river (under 4 m, faster than 100 km/h) to fill 6,100 litres in about 12 seconds, then J (or DROP) over a fire. Fires burn beside the Lac de Sainte-Croix (or near you elsewhere); the ring shows where the water lands, red over a fire. Or let the autopilot do it all: Firefighting round under Autopilot to.',
  },
  {
    id: 'sleigh', name: "Santa's sleigh", kind: 'plane', build: buildSleigh,
    gear: SLEIGH_GEAR, mainWheelZ: 0, tailDown: 0, maxBank: 12, hitDrop: 0.9, nosewheel: true,
    stall: 9, rotate: 11, thrust: 4.5, drag: 0.0016, maxLand: 28, cruise: 30,
    rates: { pitch: 1.0, roll: 1.6, yaw: 0.5 }, turnMax: 60,
    cam: { dist: 30, height: 7, cockpitUp: 1.25, cockpitFwd: -0.3, cockpitPitch: -0.12 },
    sound: { type: 'bells' },
    special: { label: 'GIFT', key: 'J', help: 'drop a present' },
    about: 'Five reindeer and a sack full of presents. Takes off at 40 km/h. J (or GIFT) drops a present: the ring on the ground shows where it lands, green over a roof.',
  },
  {
    id: 'clara', name: 'Aunt Clara (1905)', kind: 'plane', build: buildClara,
    gear: GEAR.clara, mainWheelZ: 0.35, tailDown: 0, maxBank: 7, hitDrop: 0.8, nosewheel: true,
    stall: 9.5, rotate: 10.5, thrust: 1.6, drag: 0.0072, maxLand: 16, cruise: 13,
    rates: { pitch: 1.5, roll: 0.7, yaw: 0.4 }, turnMax: 16, ceiling: 30, unstable: 0.7,
    cam: { dist: 19, height: 4.5, cockpitUp: 1.2, cockpitFwd: 0.6 },
    sound: { type: 'piston', engines: 1, cylinders: 2, blades: 2, gear: 0.35, idle: 500, max: 1100, thump: 130, smooth: 0.25 },
    about: 'Three box kites and a bicycle: 48 km/h, a few metres up, and it wants to pitch up or down all the time — keep correcting. The pilot sits on the saddle and holds on to her hat.',
  },
];

export const aircraftById = (id) => AIRCRAFT.find((a) => a.id === id) || AIRCRAFT[0];

// Spin propellers and rotors, show flames. `power` is 0..1.
export function animateAircraft(ac, obj, dt, power, extra = {}) {
  const u = obj.userData;
  if (u.legs) animateSleigh(obj, dt, power, extra.speed ?? 0);
  if (u.props) {
    spin(u.props, dt, ac.kind === 'airship' ? 8 + power * 40 : 12 + power * 70);
    for (const p of u.props) if (p.userData.disc) p.userData.disc.material.opacity = power > 0.02 ? 0.06 + power * 0.22 : 0;
  }
  if (u.rotors) {                     // they turn against each other
    const r = extra.rotor ?? 1;
    u.rotors.forEach((o, i) => { o.rotation.y += dt * (i ? -40 : 40) * r; });
    u.rotorDisc.opacity = 0.05 + 0.15 * r;
  }
  if (u.gear) poseGear(obj, extra.gear ?? 1);
  if (u.flames) {
    const f = extra.flame ?? 0;
    u.flames[0].material.opacity = f * (0.6 + 0.15 * Math.random());
    for (const m of u.flames) m.scale.set(1, 0.7 + 0.5 * f + Math.random() * 0.15 * f, 1);
  }
  if (u.flame) {
    const f = extra.flame ?? 0;
    u.flame.material.opacity = f * (0.55 + 0.15 * Math.random());
    u.flame.scale.set(1, 0.7 + 0.5 * f + Math.random() * 0.15 * f, 1);
  }
}

// A parachutist for the Bumbletub: a little figure under a round canopy.
export function buildJumper() {
  const g = new THREE.Group();
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(3.2, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2.4),
    lambert(0xe8e1cf, { side: THREE.DoubleSide }));
  canopy.scale.set(1, 0.6, 1); canopy.position.y = 6;
  canopy.visible = false;
  g.add(canopy);
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.7, 0.35), lambert(0x4a5a3a));
  body.position.y = 0.85; g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), lambert(0x2b2b2b));
  head.position.y = 1.85; g.add(head);
  const lines = [];
  for (const a of [0, 1, 2, 3]) {
    const x = Math.cos(a * Math.PI / 2) * 2.6, z = Math.sin(a * Math.PI / 2) * 2.6;
    const l = rod([0, 1.6, 0], [x, 6.1, z], 0.02, lambert(0x777777));
    l.visible = false; g.add(l); lines.push(l);
  }
  g.userData.canopy = canopy; g.userData.lines = lines;
  return g;
}
