// Forest fires for the water bomber: a few fires a few kilometres apart, each a patch of flames under a
// column of smoke that leans with the wind. They slowly grow. Water that lands on a fire (douse())
// weakens it; at zero it goes out and only steam rises for a while. When all are out, new ones start.
import * as THREE from 'three';
import { plain } from './comic.js';

function glowTexture(stops) {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  for (const [o, col] of stops) grd.addColorStop(o, col);
  g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}
let tex = null;
const textures = () => tex ??= {
  flame: glowTexture([[0, 'rgba(255,190,70,1)'], [0.3, 'rgba(255,110,20,0.9)'], [0.65, 'rgba(200,40,5,0.5)'], [1, 'rgba(120,20,0,0)']]),
  smoke: glowTexture([[0, 'rgba(255,255,255,0.85)'], [0.5, 'rgba(255,255,255,0.45)'], [1, 'rgba(255,255,255,0)']]),
};

const SMOKE_H = 320, DRIFT = [0.92, -0.39];     // the smoke drifts east-north-east, with the wind

export class Fires {
  constructor({ scene, groundHeight, onAllOut }) {
    this.scene = scene; this.groundHeight = groundHeight; this.onAllOut = onAllOut;
    this.list = []; this.total = 0; this.out = 0; this.center = null; this.restartAt = 0;
  }

  clear() {
    for (const f of this.list) this.scene.remove(f.group);
    this.list = []; this.total = 0; this.out = 0; this.center = null; this.restartAt = 0;
  }

  // n fires 1.5–5 km around (cx, cz), spread out
  start(cx, cz, n = 4) {
    this.clear();
    this.center = { x: cx, z: cz };
    const a0 = Math.random() * Math.PI * 2;
    for (let i = 0; i < n; i++) {
      const a = a0 + i / n * Math.PI * 2 + (Math.random() - 0.5) * 0.8, d = 1500 + Math.random() * 3500;
      this.add(cx + Math.sin(a) * d, cz - Math.cos(a) * d);
    }
  }

  add(x, z) {
    const t = textures(), group = new THREE.Group();
    const flameMat = plain(new THREE.SpriteMaterial({ map: t.flame, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    // the burnt ground under the fire
    const burnt = new THREE.Mesh(new THREE.CircleGeometry(1, 28).rotateX(-Math.PI / 2),
      plain(new THREE.MeshBasicMaterial({ color: 0x1a120c, transparent: true, opacity: 0.75, depthWrite: false })));
    burnt.position.y = 0.6; group.add(burnt);
    const flames = [];
    for (let i = 0; i < 22; i++) {
      const s = new THREE.Sprite(flameMat);
      const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random());
      s.userData = { a, r, ph: Math.random() * 10 };
      group.add(s); flames.push(s);
    }
    const smoke = [];
    for (let i = 0; i < 22; i++) {
      const m = plain(new THREE.SpriteMaterial({ map: t.smoke, color: 0x4a4644, transparent: true, depthWrite: false, opacity: 0 }));
      const s = new THREE.Sprite(m);
      s.userData = { ph: i / 22, dx: (Math.random() - 0.5) * 30, dz: (Math.random() - 0.5) * 30 };
      group.add(s); smoke.push(s);
    }
    group.position.set(x, 0, z);
    this.scene.add(group);
    this.list.push({ group, flames, smoke, burnt, x, z, r: 22 + Math.random() * 12, s: 0.7 + Math.random() * 0.3, outAt: 0 });
    this.total++;
  }

  get burning() { return this.list.filter((f) => f.s > 0).length; }

  // the nearest burning fire: { fire, dist, x, z }
  nearest(x, z) {
    let best = null;
    for (const f of this.list) {
      if (f.s <= 0) continue;
      const d = Math.hypot(f.x - x, f.z - z);
      if (!best || d < best.dist) best = { fire: f, dist: d, x: f.x, z: f.z };
    }
    return best;
  }
  /** is (x, z) on a burning fire? */
  hits(x, z, extra = 15) { return this.list.some((f) => f.s > 0 && Math.hypot(f.x - x, f.z - z) < f.r + extra); }

  // litres of water landing at (x, z): returns how many fires it reached and how many it put out
  douse(x, z, litres) {
    let hit = 0, put = 0;
    for (const f of this.list) {
      if (f.s <= 0) continue;
      const d = Math.hypot(f.x - x, f.z - z);
      if (d > f.r + 25) continue;
      hit++;
      f.s -= litres / (900 * f.r / 30) * (d < f.r ? 1 : 0.5);
      if (f.s <= 0) { f.s = 0; f.outAt = performance.now(); this.out++; put++; }
    }
    if (put && this.burning === 0) { this.restartAt = performance.now() + 30000; this.onAllOut?.(); }
    return { hit, put };
  }

  step(dt, now) {
    if (this.restartAt && now > this.restartAt && this.center) { const c = this.center; this.start(c.x, c.z); }
    for (const f of this.list) {
      const g = this.groundHeight(f.x, f.z);
      f.group.visible = g !== null;
      if (g === null) continue;
      f.group.position.y = g;
      if (f.s > 0) { f.s = Math.min(1.6, f.s + 0.004 * dt); f.r = Math.min(75, f.r + 0.08 * dt); }
      const steam = f.s <= 0, age = steam ? (now - f.outAt) / 1000 : 0;
      f.burnt.scale.setScalar(f.r * 1.15);
      for (const s of f.flames) {
        const u = s.userData, flick = 0.75 + 0.25 * Math.sin(now * 0.008 + u.ph) + 0.1 * Math.random();
        s.visible = !steam;
        const h = (10 + 16 * f.s) * flick;
        s.position.set(Math.sin(u.a) * u.r * f.r, h * 0.42, Math.cos(u.a) * u.r * f.r);
        s.scale.set(h * 0.8, h, 1);
      }
      for (const s of f.smoke) {
        const u = s.userData;
        u.ph = (u.ph + dt / (steam ? 14 : 22)) % 1;
        const p = u.ph, rise = p * SMOKE_H * (steam ? 0.5 : 1);
        s.position.set(u.dx + DRIFT[0] * p * 140, 10 + rise, u.dz + DRIFT[1] * p * 140);
        const size = (steam ? 20 : 35) + p * (steam ? 70 : 190) * Math.max(0.5, f.s);
        s.scale.set(size, size, 1);
        const fade = steam ? Math.max(0, 1 - age / 25) : 1;
        s.material.opacity = Math.sin(p * Math.PI) * (steam ? 0.5 : 0.75) * fade;
        s.material.color.set(steam ? 0xe8eef0 : 0x4a4644);
      }
      if (steam && age > 26) f.group.visible = false;
    }
  }
}
