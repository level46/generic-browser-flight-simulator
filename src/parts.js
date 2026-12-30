// The parts the aircraft are built from: smooth hulls, airfoil wings, propellers, radial engines,
// wheels, windows and lettering that follow the skin. Units are metres; -Z is forward, +Y up.
import * as THREE from 'three';

export const DEG = Math.PI / 180;
export const DS = { side: THREE.DoubleSide };
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

// ---------------------------------------------------------------- materials
export const lambert = (color, extra = {}) => new THREE.MeshLambertMaterial({ color, ...extra });
export const paint = (color, extra = {}) => new THREE.MeshPhongMaterial({ color, specular: 0x3a3a3a, shininess: 38, ...DS, ...extra });
export const metal = (color, extra = {}) => new THREE.MeshPhongMaterial({ color, specular: 0x8a8f96, shininess: 45, ...DS, ...extra });
export const glow = (color) => new THREE.MeshBasicMaterial({ color });
export const flameMat = (color, extra = {}) => new THREE.MeshBasicMaterial({
  color, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, ...extra });

/** The usual set, from the colour of the skin. */
export function baseMats(skin, { shiny = false, line = 0.5 } = {}) {
  const s = (shiny ? metal : paint)(skin);
  return {
    skin: s, skinDS: s,
    line: lambert(new THREE.Color(skin).multiplyScalar(line), DS),   // panel lines and hinges
    cowl: paint(0x55595e), engine: metal(0x4a4d52), steel: metal(0x9aa1a8), dark: lambert(0x1d1f22, DS),
    glass: new THREE.MeshPhongMaterial({ color: 0x1b2a36, specular: 0xffffff, shininess: 110, ...DS }),
    prop: paint(0x17181a), tip: lambert(0xe8c22a, DS), hub: metal(0xa9aeb4), tyre: lambert(0x141414),
    white: paint(0xf2f2f0), red: paint(0xc0272d), black: paint(0x1a1b1d),
    disc: new THREE.MeshBasicMaterial({ color: 0x222222, transparent: true, opacity: 0.18, ...DS, depthWrite: false }),
  };
}

/** A picture to put on the skin: draw(ctx, w, h) on a transparent canvas. */
export function decal(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const m = lambert(0xffffff, { map: t, transparent: true, depthWrite: false, ...DS });
  m.userData.aspect = w / h;
  return m;
}
export const lettering = (text, color = '#17191c', font = '700') => {
  const F = `${font} 104px "Arial Narrow", Arial, sans-serif`;
  const g = document.createElement('canvas').getContext('2d'); g.font = F;
  return decal(Math.ceil(g.measureText(text).width) + 12, 96, (c, w, h) => {
    c.font = F; c.fillStyle = color; c.textBaseline = 'alphabetic'; c.fillText(text, 6, h - 10);
  });
};

// ---------------------------------------------------------------- geometry helpers
/** A curved patch: at(u, v) → [x, y, z] for u, v in 0..1. */
export function grid(at, nu, nv, uvAt = (u, v) => [u, v]) {
  const pos = [], uv = [], idx = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { pos.push(...at(i / nu, j / nv)); uv.push(...uvAt(i / nu, j / nv)); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1;
    idx.push(a, b, c, b, d, c);
  }
  return geometry(pos, uv, idx);
}
function geometry(pos, uv, idx) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
/** A body of revolution along Z from [radius, z] points. */
export function turned(points, around = 24) {
  const g = new THREE.LatheGeometry(points.map(([r, z]) => new THREE.Vector2(Math.max(r, 0.0001), z)), around);
  g.rotateX(Math.PI / 2);
  return g;
}

export function rod(a, b, r, mat, flat = 1) {      // flat > 1: a streamlined strut, longer along the flight direction
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, A.distanceTo(B), r < 0.02 ? 5 : 10), mat);
  m.position.copy(A).add(B).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize());
  m.scale.z = flat;
  return m;
}

// ---------------------------------------------------------------- hulls
/**
 * A smooth fuselage through super-elliptic cross sections { z, w, h, y }, front to back. exp 2 is an
 * ellipse, 5 almost a box. The other functions make patches that lie `off` metres on its skin:
 *   side(s, z0, z1, y0, y1)   on the left (s = -1) or right side; y0 / y1 may be [front, back]
 *   over(z0, z1, a0, a1)      across the top: angles in degrees from the top, + to the right;
 *                             `rake` moves the outer ends back (a windscreen)
 *   ring(z, w)                a thin line around
 */
export function hull(sections, exp = 2.4, around = 40) {
  const n = sections.length, slopes = {};
  for (const k of ['w', 'h', 'y']) {                // monotone cubic: smooth, without overshooting
    const d = [], m = [];
    for (let i = 0; i < n - 1; i++) d.push((sections[i + 1][k] - sections[i][k]) / (sections[i + 1].z - sections[i].z));
    m[0] = d[0]; m[n - 1] = d[n - 2];
    for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]);
    slopes[k] = m;
  }
  const at = (z) => {
    z = clamp(z, sections[0].z, sections[n - 1].z);
    let i = 0;
    while (i < n - 2 && z > sections[i + 1].z) i++;
    const a = sections[i], b = sections[i + 1], L = b.z - a.z, t = (z - a.z) / L, t2 = t * t, t3 = t2 * t, o = { z };
    for (const k of ['w', 'h', 'y']) o[k] = (2 * t3 - 3 * t2 + 1) * a[k] + (t3 - 2 * t2 + t) * L * slopes[k][i] + (3 * t2 - 2 * t3) * b[k] + (t3 - t2) * L * slopes[k][i + 1];
    return o;
  };
  const lift = (s, x, y, off) => {                  // off the skin, along its normal
    const a = s.w / 2, b = s.h / 2, nx = Math.sign(x) * (Math.abs(x) / a) ** (exp - 1) / a, ny = Math.sign(y) * (Math.abs(y) / b) ** (exp - 1) / b;
    const l = Math.hypot(nx, ny) || 1;
    return [x + nx / l * off, y + ny / l * off + s.y, s.z];
  };
  const point = (z, a, off = 0) => {
    const s = at(z), c = Math.cos(a), i = Math.sin(a);
    return lift(s, Math.sign(c) * Math.abs(c) ** (2 / exp) * s.w / 2, Math.sign(i) * Math.abs(i) ** (2 / exp) * s.h / 2, off);
  };
  const x = (z, y) => { const s = at(z), t = Math.min(1, Math.abs(y - s.y) / (s.h / 2)); return s.w / 2 * (1 - t ** exp) ** (1 / exp); };
  const y2 = (v) => (Array.isArray(v) ? v : [v, v]);
  const over = (z0, z1, a0, a1, { off = 0.012, rake = 0 } = {}) => grid((u, v) => {
    const d = lerp(a0, a1, u);
    return point(lerp(z0, z1, v) + rake * (Math.abs(d) / 90) ** 1.5, (90 - d) * DEG, off);
  }, Math.max(4, Math.ceil(Math.abs(a1 - a0) / 8)), Math.max(1, Math.min(48, Math.ceil(Math.abs(z1 - z0) / 0.2))));
  return {
    at, x, over,
    side: (s, z0, z1, y0, y1, { off = 0.012, lean = 0 } = {}) => {
      const a = y2(y0), b = y2(y1);
      return grid((u, v) => {
        const z = lerp(z0, z1, u) + lean * v, y = lerp(lerp(a[0], a[1], u), lerp(b[0], b[1], u), v), c = at(z);
        const yy = clamp(y - c.y, -c.h / 2, c.h / 2);
        return lift(c, s * x(z, yy + c.y), yy, off);
      }, clamp(Math.ceil(Math.abs(z1 - z0) / 0.2), 2, 60), 4, (u, v) => [s < 0 ? u : 1 - u, v]);
    },
    ring: (z, w = 0.025, off = 0.006) => over(z - w / 2, z + w / 2, -180, 180, { off }),
    geo: () => {
      const zs = [];
      for (let i = 0; i < n - 1; i++) for (let k = 0; k < 5; k++) zs.push(lerp(sections[i].z, sections[i + 1].z, k / 5));
      zs.push(sections[n - 1].z);
      const pos = [], uv = [], idx = [], R = around + 1;
      zs.forEach((z, j) => { for (let k = 0; k <= around; k++) { pos.push(...point(z, k / around * Math.PI * 2)); uv.push(k / around * 24, j); } });
      for (let j = 0; j < zs.length - 1; j++) for (let k = 0; k < around; k++) { const a = j * R + k, c = a + R; idx.push(a, a + 1, c, a + 1, c + 1, c); }
      for (const [j, z] of [[0, zs[0]], [zs.length - 1, zs.at(-1)]]) {             // the two ends closed
        const c = pos.length / 3; pos.push(0, at(z).y, z); uv.push(0, 0);
        const r0 = pos.length / 3;
        for (let k = 0; k <= around; k++) { pos.push(...point(z, k / around * Math.PI * 2)); uv.push(0, 0); }
        for (let k = 0; k < around; k++) j ? idx.push(c, r0 + k, r0 + k + 1) : idx.push(c, r0 + k + 1, r0 + k);
      }
      const g = geometry(pos, uv, idx), nm = g.getAttribute('normal');
      for (let j = 0; j < zs.length; j++) {         // no crease where the skin closes
        const a = j * R, b = a + around, v = new THREE.Vector3(nm.getX(a) + nm.getX(b), nm.getY(a) + nm.getY(b), nm.getZ(a) + nm.getZ(b)).normalize();
        nm.setXYZ(a, v.x, v.y, v.z); nm.setXYZ(b, v.x, v.y, v.z);
      }
      return g;
    },
  };
}

// ---------------------------------------------------------------- wings
const foil = (c) => 5 * (0.2969 * Math.sqrt(c) - 0.126 * c - 0.3516 * c * c + 0.2843 * c ** 3 - 0.1036 * c ** 4);
const CHORD = [0, 0.012, 0.05, 0.12, 0.25, 0.42, 0.62, 0.82, 1];
/**
 * A wing or tail panel with a real airfoil between two spanwise stations: leading and trailing edge,
 * height and thickness at x0 and x1. `tip` rounds the outer end (0: it goes on in the next panel).
 * Patches on its skin take the span s and the chord c as 0..1, `top` the upper side.
 */
export function wing(x0, x1, le0, te0, le1, te1, y0, y1, t0, t1, { tip = 0.3, repeat = 1 } = {}) {
  const at = (s, c, top, off = 0) => {
    const z = lerp(lerp(le0, le1, s), lerp(te0, te1, s), c);
    return [lerp(x0, x1, s), lerp(y0, y1, s) + (top ? 1 : -1) * (lerp(t0, t1, s) * foil(clamp(c, 0, 1)) + off), z];
  };
  const span = Math.abs(x1 - x0), sg = Math.sign(x1 - x0) || 1;
  const w = {
    at,
    geo: () => {
      const r = Math.min(0.4, tip * Math.abs(te1 - le1) / span), st = [[0, 1, 0]];
      if (tip) for (const f of [0, 25, 50, 70, 90]) st.push([1 - r + r * Math.sin(f * DEG), Math.cos(f * DEG), 1 - Math.cos(f * DEG)]);
      else st.push([1, 1, 0]);
      const pos = [], uv = [], idx = [], N = CHORD.length, R = 2 * N - 1;
      const ringAt = ([s, k, e]) => {
        const mid = lerp(y0, y1, s), pts = [];
        const sh = (c) => 0.5 + (c - 0.5) * (1 - e * Math.min(0.75, tip * 1.4));
        for (let i = N - 1; i >= 0; i--) { const p = at(s, sh(CHORD[i]), true); pts.push([p[0], mid + (at(s, CHORD[i], true)[1] - mid) * k, p[2]]); }
        for (let i = 1; i < N; i++) { const p = at(s, sh(CHORD[i]), false); pts.push([p[0], mid + (at(s, CHORD[i], false)[1] - mid) * k, p[2]]); }
        return pts;
      };
      const rings = st.map(ringAt);
      rings.forEach((pts, j) => pts.forEach((p) => { pos.push(...p); uv.push(st[j][0] * repeat, 0); }));
      const tri = (a, b, c) => (sg > 0 ? idx.push(a, b, c) : idx.push(a, c, b));
      for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < R - 1; i++) { const a = j * R + i, c = a + R; tri(a, c, a + 1); tri(a + 1, c, c + 1); }
      for (const j of tip ? [0] : [0, rings.length - 1]) {
        const b = pos.length / 3; rings[j].forEach((p) => { pos.push(...p); uv.push(0, 0); });
        for (let i = 0; i < N - 1; i++) { const q = R - 1 - i; tri(b + i, b + i + 1, b + q); tri(b + i + 1, b + q - 1, b + q); }
      }
      return geometry(pos, uv, idx);
    },
    /** For pictures and coloured areas. `fin`: the panel stands upright, letters run along the chord. */
    patch: (s0, s1, c0, c1, top = true, { off = 0.012, fin = false } = {}) => grid((u, v) => at(lerp(s0, s1, u), lerp(c0, c1, v), top, off), 6, 10,
      (u, v) => (fin ? [top ? v : 1 - v, u] : [(sg > 0) === top ? u : 1 - u, 1 - v])),
    /** A thin line (hinge, panel joint), on both sides. */
    line: (s0, c0, s1, c1, width = 0.025) => [true, false].map((top) => {
      const a = at(s0, c0, top), b = at(s1, c1, top), l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1;
      const px = -(b[2] - a[2]) / l * width / 2, pz = (b[0] - a[0]) / l * width / 2;
      return grid((u, v) => { const p = at(lerp(s0, s1, u), lerp(c0, c1, u), top, 0.008), k = v * 2 - 1; return [p[0] + px * k, p[1], p[2] + pz * k]; }, 8, 1);
    }),
    /** The outline of a control surface at the trailing edge. */
    flap: (s0, s1, c, width) => [...w.line(s0, c, s1, c, width), ...w.line(s0, c, s0, 0.995, width), ...w.line(s1, c, s1, 0.995, width)],
  };
  return w;
}
/** Stands wing geometry upright, as a fin: the span becomes the height above y. The upper side looks left. */
export const stand = (geo, y = 0, x = 0) => { for (const g of [geo].flat()) { g.rotateZ(Math.PI / 2); g.translate(x, y, 0); } return geo; };

// ---------------------------------------------------------------- engines, propellers, wheels
/** Twisted blades with coloured tips about Z, a spinner and the blur disc. The blades are children 0 and 1. */
export function propeller(m, n, len, width = 0.2, { spinner = 0, spinnerMat = m.steel, blade = m.prop, tips = true } = {}) {
  const p = new THREE.Group();
  const chord = (t) => width * (t < 0.45 ? lerp(0.5, 1, t / 0.45) : t < 0.85 ? lerp(1, 0.85, (t - 0.45) / 0.4) : lerp(0.85, 0.35, ((t - 0.85) / 0.15) ** 2));
  const part = (r0, r1) => {
    const gs = [];
    for (let i = 0; i < n; i++) {
      const g = grid((u, v) => {
        const t = lerp(r0, r1, v), b = Math.min(1.05, Math.atan(0.32 / Math.max(t, 0.1))), a = u * Math.PI * 2, c = chord(t) / 2;
        const x = Math.cos(a) * c, z = Math.sin(a) * Math.max(0.012, width * 0.16 * (1 - t * 0.75));
        return [x * Math.cos(b) - z * Math.sin(b), t * len + 0.05, x * Math.sin(b) + z * Math.cos(b)];
      }, 8, v2(r0, r1));
      g.rotateZ(i / n * Math.PI * 2);
      gs.push(g);
    }
    return merge(gs);
  };
  const v2 = (a, b) => Math.max(2, Math.ceil((b - a) * 10));
  p.add(new THREE.Mesh(part(0.02, tips ? 0.92 : 1), blade));
  if (tips) p.add(new THREE.Mesh(part(0.92, 1), m.tip));
  const R = spinner || Math.max(0.05, len * 0.07), L = spinner ? spinner * 1.7 : R * 1.4;
  p.add(new THREE.Mesh(turned([0, 0.25, 0.5, 0.7, 0.87, 0.97, 1].map((r, i) => [r * R, -L + (L * 1.25) * (i / 6) ** 1.6]), 18), spinnerMat));
  const disc = new THREE.Mesh(new THREE.CircleGeometry(len + 0.1, 32), m.disc);
  disc.rotation.y = Math.PI; p.add(disc);
  p.userData.disc = disc;
  return p;
}

/** A nine-cylinder radial with its cowling ring, crankcase, exhaust and propeller. */
export function radialEngine(m, R, blades = 3, bladeLen = 1.35, { width = 0.2, back = 0.42, spinner = 0 } = {}) {
  const g = new THREE.Group(), add = (geo, mat) => { const o = new THREE.Mesh(geo, mat); g.add(o); return o; };
  add(turned([[R * 0.84, 0.15], [R * 0.84, -0.28], [R * 0.87, -0.37], [R * 0.93, -0.4], [R * 0.98, -0.35], [R, -0.24], [R, 0.1], [R * 0.96, back]], 32), m.cowl);
  add(turned([[0, -0.02], [R * 0.9, -0.02]], 32), m.dark);
  for (let i = 0; i < 9; i++) {
    const a = i / 9 * Math.PI * 2 + Math.PI / 2, put = (geo, mat, r, z) => { const o = add(geo, mat); o.position.set(Math.cos(a) * r, Math.sin(a) * r, z); o.rotation.z = a - Math.PI / 2; return o; };
    put(new THREE.CylinderGeometry(R * 0.11, R * 0.11, R * 0.4, 10), m.engine, R * 0.52, -0.16);
    for (let k = 0; k < 5; k++) put(new THREE.CylinderGeometry(R * 0.145, R * 0.145, 0.014, 12), m.steel, R * (0.42 + k * 0.065), -0.16);   // cooling fins
    put(new THREE.BoxGeometry(R * 0.2, R * 0.1, R * 0.26), m.engine, R * 0.75, -0.17);
    for (const dx of [-0.05, 0.05]) { const p = put(new THREE.CylinderGeometry(R * 0.012, R * 0.012, R * 0.42, 5), m.steel, R * 0.52, -0.3); p.position.x += Math.cos(a - Math.PI / 2) * dx * R; p.position.y += Math.sin(a - Math.PI / 2) * dx * R; }
  }
  add(turned([[0, -0.52], [R * 0.1, -0.5], [R * 0.17, -0.42], [R * 0.29, -0.34], [R * 0.33, -0.2], [R * 0.33, 0]], 20), m.steel);
  const prop = propeller(m, blades, bladeLen, width, { spinner });
  prop.position.z = -0.6; g.add(prop);
  g.userData.prop = prop; g.userData.disc = prop.userData.disc;
  return g;
}

/** A tyre with a rounded tread and a metal hub, axle along X. */
export function wheel(m, r, w = 0.18) {
  const g = new THREE.Group(), side = (pts) => { const q = turned(pts, 24); q.rotateY(Math.PI / 2); return q; };
  g.add(new THREE.Mesh(side([[r * 0.55, -w * 0.42], [r * 0.8, -w * 0.5], [r * 0.93, -w * 0.4], [r, -w * 0.18], [r, w * 0.18], [r * 0.93, w * 0.4], [r * 0.8, w * 0.5], [r * 0.55, w * 0.42]]), m.tyre));
  for (const s of [-1, 1]) g.add(new THREE.Mesh(side([[0, s * w * 0.46], [r * 0.16, s * w * 0.46], [r * 0.2, s * w * 0.3], [r * 0.48, s * w * 0.3], [r * 0.57, s * w * 0.42]]), m.hub));
  return g;
}

// A leg of a retractable landing gear: the parts, placed as on the ground, hang on the pivot and swing
// about it by rx / rz (radians) until they are stowed. Stowed they are inside the aircraft and hidden,
// unless `shown`; `upright` keeps the wheels standing while the leg swings.
export function gearLeg(g, pivot, wheels, struts, { rx = 0, rz = 0, upright = false, shown = false }) {
  const leg = new THREE.Group(), P = new THREE.Vector3(...pivot);
  leg.position.copy(P);
  for (const o of [...wheels, ...struts]) { o.position.sub(P); leg.add(o); }
  leg.userData.wheels = upright ? wheels : [];
  g.add(leg);
  (g.userData.gear ??= []).push({ leg, rx, rz, wheels: upright ? wheels : [], shown });
}
/** k = 1 down, 0 stowed */
export function poseGear(g, k) {
  const up = 1 - k * k * (3 - 2 * k);
  for (const l of g.userData.gear ?? []) {
    l.leg.rotation.set(l.rx * up, 0, l.rz * up);
    for (const w of l.wheels) w.rotation.z = -l.rz * up;
    l.leg.visible = l.shown || k > 0;
  }
}

/** Red, green and white position lights: the wing tip's x, y, z and the tail's y, z. */
export function lights(g, x, y, z, ty, tz, r = 0.06) {
  for (const [c, X, Y, Z] of [[0xff3b30, -x, y, z], [0x35e06a, x, y, z], [0xffffff, 0, ty, tz]]) {
    const o = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 6), glow(c)); o.position.set(X, Y, Z); o.scale.z = 1.8; g.add(o);
  }
}

// ---------------------------------------------------------------- fewer draw calls
function merge(list) {
  const pos = [], nor = [], uv = [], idx = [];
  for (const g of list) {
    const base = pos.length / 3, p = g.getAttribute('position'), n = g.getAttribute('normal'), t = g.getAttribute('uv');
    for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); uv.push(t ? t.getX(i) : 0, t ? t.getY(i) : 0); }
    if (g.index) for (let i = 0; i < g.index.count; i++) idx.push(base + g.index.getX(i));
    else for (let i = 0; i < p.count; i++) idx.push(base + i);
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  out.setIndex(idx);
  return out;
}
/**
 * Merges everything that does not move into one mesh per material, so hundreds of little parts cost
 * a few draw calls. What userData names (propellers, flames, gear legs …) stays its own object and
 * is merged inside. Call it last.
 */
export function bake(root) {
  const keep = new Set();
  const collect = (v) => { if (v?.isObject3D) keep.add(v); else if (Array.isArray(v)) v.forEach(collect); else if (v?.leg) keep.add(v.leg); };
  Object.values(root.userData).forEach(collect);
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert(), by = new Map(), gone = [], M = new THREE.Matrix4();
  const walk = (o) => {
    for (const c of [...o.children]) {
      if (keep.has(c)) { if (c.parent !== root) root.attach(c); bake(c); continue; }
      if (c.isMesh && c.geometry.getAttribute('color')) continue;                      // vertex colours stay as they are
      if (c.isMesh) { (by.get(c.material) ?? by.set(c.material, []).get(c.material)).push(c.geometry.clone().applyMatrix4(M.multiplyMatrices(inv, c.matrixWorld))); gone.push(c); }
      walk(c);
      if (c.isGroup) gone.push(c);
    }
  };
  walk(root);
  for (const c of gone) c.parent?.remove(c);
  for (const [mat, geos] of by) root.add(new THREE.Mesh(merge(geos), mat));
  return root;
}

/** The start of every builder: the group and add(geometry | object | list, material, x, y, z). */
export function kit() {
  const g = new THREE.Group();
  const add = (o, mat, x = 0, y = 0, z = 0) => {
    if (Array.isArray(o)) return o.map((q) => add(q, mat, x, y, z));
    const m = o.isBufferGeometry ? new THREE.Mesh(o, mat) : o;
    if (o.isBufferGeometry || x || y || z) m.position.set(x, y, z);
    g.add(m);
    return m;
  };
  return { g, add };
}
