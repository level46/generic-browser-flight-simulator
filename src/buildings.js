// Streams building chunks and places every building on the game's terrain: OpenStreetMap buildings (© OpenStreetMap
// contributors, ODbL), loaded and converted by osm-worker.js while flying.
import * as THREE from 'three';

const CHUNK_Z = 14;
const BOX = 7;   // per building: minX, minZ, maxX, maxZ, top, first triangle, triangle count
const EARTH = 40075016.686;
const ROOFS = [0xa0442c, 0x8e3b28, 0x6b3b2a, 0x50535a, 0xb4562f, 0x7a2f22, 0x9a5a3a];
const WALLS = [0xebe3d3, 0xdccfb8, 0xf2eee6, 0xcdbda3, 0xe4d6c0, 0xd2c6b4, 0xc8c2b8];

export class Buildings {
  constructor({ scene, world, groundHeight, range = 2 }) {
    this.scene = scene;
    this.world = world;
    this.groundHeight = groundHeight;
    this.range = range;           // in chunks (~1.5 km each)
    this.loaded = new Map();      // "x/y" -> { parts: [{ mesh, boxes, pos, buf, meta }], x, y, n, osm }
    this.loading = new Set();
    this.material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    this.osmEnabled = localStorage.getItem('gbfs.osm') !== 'off';
    this.osmBusy = 0;
    this.osmFailed = new Map();   // key -> time to try again
  }

  get count() { let n = 0; for (const c of this.loaded.values()) n += c.n; return n; }

  setOsm(on) {
    this.osmEnabled = on;
    try { localStorage.setItem('gbfs.osm', on ? 'on' : 'off'); } catch { /* private mode */ }
    if (!on) for (const [key, c] of this.loaded) { this.disposeChunk(c); this.loaded.delete(key); }
  }

  reset() {
    for (const c of this.loaded.values()) this.disposeChunk(c);
    this.loaded.clear();
    this.loading.clear();
    this.gen = (this.gen || 0) + 1;
  }

  disposeChunk(c) {
    for (const p of c.parts) if (p.mesh) { this.scene.remove(p.mesh); p.mesh.geometry.dispose(); }
  }

  // world position -> chunk tile coords
  chunkCoords(x, z) {
    const s = 2 ** (CHUNK_Z - 12);
    return { x: (this.world.ox + x / this.world.M) * s, y: (this.world.oy + z / this.world.M) * s };
  }

  // the terrain must be there before buildings can stand on it
  terrainReady(x, y) {
    const s = 2 ** (CHUNK_Z - 12);
    const wx = ((x + 0.5) / s - this.world.ox) * this.world.M, wz = ((y + 0.5) / s - this.world.oy) * this.world.M;
    return this.groundHeight(wx, wz) !== null;
  }

  // agl: height above the ground; OpenStreetMap buildings only load below 2,500 m
  update(px, pz, agl = 0) {
    const p = this.chunkCoords(px, pz);
    const cx = Math.floor(p.x), cy = Math.floor(p.y);
    for (const [key, c] of this.loaded) {
      const far = Math.max(Math.abs(c.x - cx), Math.abs(c.y - cy));
      if (far > this.range + 1) { this.disposeChunk(c); this.loaded.delete(key); }
    }
    const want = [];
    for (let dy = -this.range; dy <= this.range; dy++) for (let dx = -this.range; dx <= this.range; dx++) {
      const x = cx + dx, y = cy + dy, key = `${x}/${y}`;
      if (this.loaded.has(key) || this.loading.has(key)) continue;
      if (!this.osmEnabled || agl > 2500) continue;
      if ((this.osmFailed.get(key) || 0) > performance.now()) continue;
      if (this.terrainReady(x, y)) want.push({ key, x, y, d: Math.hypot(dx, dy) });
    }
    // OpenStreetMap: nearest first, two at a time (the public servers ask for that)
    want.sort((a, b) => a.d - b.d);
    for (const w of want) { if (this.osmBusy >= 2) break; this.loadOsm(w.key, w.x, w.y); }
  }

  worker() {
    if (!this._worker) {
      this._worker = new Worker(new URL('./osm-worker.js', import.meta.url), { type: 'module' });
      this._jobs = new Map();
      this._worker.onmessage = (e) => { const j = this._jobs.get(e.data.key); this._jobs.delete(e.data.key); if (j) j(e.data); };
    }
    return this._worker;
  }

  loadOsm(key, x, y) {
    this.loading.add(key);
    this.osmBusy++;
    const gen = this.gen;
    const w = this.worker();
    this._jobs.set(key, (res) => {
      this.osmBusy--;
      this.loading.delete(key);
      if (res.error) { this.osmFailed.set(key, performance.now() + (res.retry || 60) * 1000); return; }
      if (gen !== this.gen || !this.osmEnabled) return;
      const meta = { x, y };
      const part = this.build(meta, res.buf);
      this.loaded.set(key, { parts: [part], x, y, n: part.n });
    });
    w.postMessage({ key, x, y, z: CHUNK_Z });
  }

  rebuildAll() {
    for (const c of this.loaded.values()) {
      this.disposeChunk(c);
      c.parts = c.parts.map((p) => this.build(p.meta, p.buf));
    }
  }

  build(meta, buf) {
    const { world } = this;
    const dv = new DataView(buf);
    const nB = dv.getUint32(0, true), nT = dv.getUint32(4, true);
    const info = new Float32Array(buf, 8, nB * 5);
    const counts = new Uint32Array(buf, 8 + nB * 20, nB);
    const q = new Int16Array(buf, 8 + nB * 24, nT * 9);

    const s = 2 ** (CHUNK_Z - 12);
    const n = 2 ** CHUNK_Z;
    const clat = Math.atan(Math.sinh(Math.PI * (1 - 2 * (meta.y + 0.5) / n)));
    const scale = Math.cos(world.lat0 * Math.PI / 180) / Math.cos(clat); // ground metres -> world units
    const ox = (meta.x / s - world.ox) * world.M, oz = (meta.y / s - world.oy) * world.M;

    const pos = new Float32Array(nT * 9);
    const col = new Float32Array(nT * 9);
    const boxes = [];
    const roof = new THREE.Color(), wall = new THREE.Color();
    let t = 0, out = 0;
    for (let b = 0; b < nB; b++) {
      const x0 = ox + info[b * 5] * scale, z0 = oz + info[b * 5 + 1] * scale;
      const x1 = ox + info[b * 5 + 2] * scale, z1 = oz + info[b * 5 + 3] * scale;
      let base = Infinity;
      for (const [x, z] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1], [(x0 + x1) / 2, (z0 + z1) / 2]]) {
        const g = this.groundHeight(x, z);
        if (g !== null && g < base) base = g;
      }
      const cnt = counts[b];
      if (base === Infinity) { t += cnt; continue; }
      base -= 0.4;
      const h = (Math.imul(b + 1, 2654435761) ^ (meta.x * 73856093) ^ (meta.y * 19349663)) >>> 0;
      roof.setHex(ROOFS[h % ROOFS.length]);
      wall.setHex(WALLS[(h >>> 8) % WALLS.length]);
      let top = base;
      const first = out;
      for (let k = 0; k < cnt; k++, t++) {
        const o = t * 9;
        // triangle vertices
        const ax = q[o] / 10, ay = q[o + 1] / 10, az = q[o + 2] / 10;
        const bx = q[o + 3] / 10, by = q[o + 4] / 10, bz = q[o + 5] / 10;
        const cx = q[o + 6] / 10, cy = q[o + 7] / 10, cz = q[o + 8] / 10;
        // face normal (y component) decides roof vs wall
        const ux = bx - ax, uy = by - ay, uz = bz - az, vx = cx - ax, vy = cy - ay, vz = cz - az;
        const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
        const isRoof = Math.abs(ny) / (Math.hypot(nx, ny, nz) || 1) > 0.3;
        const c = isRoof ? roof : wall;
        const shade = isRoof ? 1 : 0.92 + 0.08 * Math.sign(nx + nz);
        const p = out * 9;
        pos[p] = ox + ax * scale; pos[p + 1] = base + ay; pos[p + 2] = oz + az * scale;
        pos[p + 3] = ox + bx * scale; pos[p + 4] = base + by; pos[p + 5] = oz + bz * scale;
        pos[p + 6] = ox + cx * scale; pos[p + 7] = base + cy; pos[p + 8] = oz + cz * scale;
        for (let v = 0; v < 3; v++) { col[p + v * 3] = c.r * shade; col[p + v * 3 + 1] = c.g * shade; col[p + v * 3 + 2] = c.b * shade; }
        top = Math.max(top, base + ay, base + by, base + cy);
        out++;
      }
      boxes.push(x0, z0, x1, z1, top, first, out - first);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos.subarray(0, out * 9), 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col.subarray(0, out * 9), 3));
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
    const mesh = new THREE.Mesh(geo, this.material);
    this.scene.add(mesh);
    return { mesh, boxes: new Float64Array(boxes), pos: pos.subarray(0, out * 9), buf, meta, x: meta.x, y: meta.y, n: boxes.length / BOX };
  }

  // Height of a building's roof (or tower) right above x/z: the highest of its non-vertical
  // triangles that lie over the point; null where the point is outside the building (for example
  // beside a church tower, inside the box around the whole church).
  roofOf(c, i, x, z) {
    const P = c.pos, end = c.boxes[i + 5] + c.boxes[i + 6];
    let best = null;
    for (let t = c.boxes[i + 5]; t < end; t++) {
      const o = t * 9;
      const ax = P[o], ay = P[o + 1], az = P[o + 2], bx = P[o + 3], by = P[o + 4], bz = P[o + 5], cx = P[o + 6], cy = P[o + 7], cz = P[o + 8];
      const d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
      if (Math.abs(d) < 1e-6) continue;              // a wall, seen from above it is a line
      const l1 = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d;
      const l2 = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d;
      const l3 = 1 - l1 - l2;
      if (l1 < -1e-4 || l2 < -1e-4 || l3 < -1e-4) continue;
      const y = l1 * ay + l2 * by + l3 * cy;
      if (best === null || y > best) best = y;
    }
    return best;
  }

  // Highest roof right above x/z (for landing a helicopter and for parachutists); null if none.
  roofAt(x, z) {
    const p = this.chunkCoords(x, z);
    const cx = Math.floor(p.x), cy = Math.floor(p.y);
    let best = null;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const ch = this.loaded.get(`${cx + dx}/${cy + dy}`);
      if (!ch) continue;
      for (const c of ch.parts) {
        const B = c.boxes;
        for (let i = 0; i < B.length; i += BOX) {
          if (!(x > B[i] && x < B[i + 2] && z > B[i + 1] && z < B[i + 3])) continue;
          const r = this.roofOf(c, i, x, z);
          if (r !== null && (best === null || r > best)) best = r;
        }
      }
    }
    return best;
  }

  // true if the point is inside a building: below its roof right there. The box around each
  // building only picks the few to look at closely.
  hit(x, y, z, margin = 0.5) {
    const p = this.chunkCoords(x, z);
    const cx = Math.floor(p.x), cy = Math.floor(p.y);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const ch = this.loaded.get(`${cx + dx}/${cy + dy}`);
      if (!ch) continue;
      for (const c of ch.parts) {
        const B = c.boxes;
        for (let i = 0; i < B.length; i += BOX) {
          if (!(x > B[i] - margin && x < B[i + 2] + margin && z > B[i + 1] - margin && z < B[i + 3] + margin && y < B[i + 4])) continue;
          const roof = this.roofOf(c, i, x, z);
          if (roof !== null && y < roof) return true;
        }
      }
    }
    return false;
  }
}
