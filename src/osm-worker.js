// Web worker: loads the OpenStreetMap buildings of one map chunk (web-mercator tile, zoom 14) from
// OpenFreeMap's vector tiles (OpenMapTiles schema, layer "building" with render_height) and turns them
// into the binary layout that buildings.js reads.
// Walls go from render_min_height to render_height; small low houses get a pyramid roof, the rest a
// flat one. Converted chunks are kept in IndexedDB for 30 days. OpenFreeMap is free and needs no
// key; its tiles come from a CDN. Map data © OpenMapTiles, © OpenStreetMap contributors (ODbL).

const EARTH = 40075016.686;
const TILEJSON = 'https://tiles.openfreemap.org/planet';
const FALLBACK = 'https://tiles.openfreemap.org/planet/20261214_190122_pt/{z}/{x}/{y}.pbf';
const KEEP_DAYS = 30;
let tilesUrl = null;

// ---------------------------------------------------------------- IndexedDB cache
let dbp = null;
function db() {
  dbp ??= new Promise((res, rej) => {
    const r = indexedDB.open('gbfs-osm', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('tiles');
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
  return dbp;
}
async function cacheGet(key) {
  try {
    const d = await db();
    return await new Promise((res) => { const r = d.transaction('tiles').objectStore('tiles').get(key); r.onsuccess = () => res(r.result); r.onerror = () => res(null); });
  } catch { return null; }
}
async function cachePut(key, buf) {
  try {
    const d = await db();
    d.transaction('tiles', 'readwrite').objectStore('tiles').put({ t: Date.now(), buf }, key);
  } catch { /* private mode: just no cache */ }
}

// ---------------------------------------------------------------- vector tile (protobuf) reading
class Pbf {
  constructor(buf) { this.b = new Uint8Array(buf); this.p = 0; }
  varint() { let v = 0, s = 1, b; do { b = this.b[this.p++]; v += (b & 0x7f) * s; s *= 128; } while (b & 0x80); return v; }
  bytes() { const n = this.varint(), a = this.b.subarray(this.p, this.p + n); this.p += n; return a; }
  skip(t) { if (t === 0) this.varint(); else if (t === 1) this.p += 8; else if (t === 2) this.p += this.varint(); else if (t === 5) this.p += 4; }
}
const zz = (n) => (n % 2 ? -(n + 1) / 2 : n / 2);
const utf8 = new TextDecoder();
function readValue(bytes) {
  const r = new Pbf(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
  let v = null;
  while (r.p < r.b.length) {
    const tag = r.varint(), f = tag >> 3, t = tag & 7;
    if (f === 1) v = utf8.decode(r.bytes());
    else if (f === 2) { v = new DataView(r.b.buffer, r.p, 4).getFloat32(0, true); r.p += 4; }
    else if (f === 3) { v = new DataView(r.b.buffer, r.p, 8).getFloat64(0, true); r.p += 8; }
    else if (f === 4 || f === 5) v = r.varint();
    else if (f === 6) v = zz(r.varint());
    else if (f === 7) v = !!r.varint();
    else r.skip(t);
  }
  return v;
}
// the "building" layer: [{ props, rings: [[[x, y], ...], ...] }], coordinates 0..extent
function buildingLayer(buf) {
  const r = new Pbf(buf);
  while (r.p < r.b.length) {
    const tag = r.varint();
    if ((tag >> 3) !== 3) { r.skip(tag & 7); continue; }
    const lb = r.bytes();
    const l = new Pbf(lb.buffer.slice(lb.byteOffset, lb.byteOffset + lb.byteLength));
    let name = '', extent = 4096; const keys = [], vals = [], feats = [];
    while (l.p < l.b.length) {
      const t2 = l.varint(), f2 = t2 >> 3;
      if (f2 === 1) name = utf8.decode(l.bytes());
      else if (f2 === 2) feats.push(l.bytes());
      else if (f2 === 3) keys.push(utf8.decode(l.bytes()));
      else if (f2 === 4) vals.push(readValue(l.bytes()));
      else if (f2 === 5) extent = l.varint();
      else l.skip(t2 & 7);
    }
    if (name !== 'building') continue;
    const out = [];
    for (const fb of feats) {
      const f = new Pbf(fb.buffer.slice(fb.byteOffset, fb.byteOffset + fb.byteLength));
      let type = 0, tags = [], geom = [];
      while (f.p < f.b.length) {
        const t3 = f.varint(), f3 = t3 >> 3;
        if (f3 === 2 || f3 === 4) {
          const end = f.varint() + f.p, arr = [];
          while (f.p < end) arr.push(f.varint());
          if (f3 === 2) tags = arr; else geom = arr;
        } else if (f3 === 3) type = f.varint();
        else f.skip(t3 & 7);
      }
      if (type !== 3) continue;
      const props = {};
      for (let i = 0; i < tags.length; i += 2) props[keys[tags[i]]] = vals[tags[i + 1]];
      const rings = []; let ring = null, x = 0, y = 0;
      for (let i = 0; i < geom.length;) {
        const cmd = geom[i] & 7, cnt = geom[i] >> 3; i++;
        if (cmd === 7) { if (ring) rings.push(ring); ring = null; continue; }
        for (let k = 0; k < cnt; k++) {
          x += zz(geom[i++]); y += zz(geom[i++]);
          if (cmd === 1) { if (ring) rings.push(ring); ring = [[x, y]]; } else ring.push([x, y]);
        }
      }
      out.push({ props, rings, extent });
    }
    return out;
  }
  return [];
}

// ---------------------------------------------------------------- geometry helpers
// signed area in x-east / z-south coordinates: > 0 for clockwise on screen
function area2(P) { let a = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; }
function convex(P) {
  let sign = 0;
  for (let i = 0; i < P.length; i++) {
    const a = P[i], b = P[(i + 1) % P.length], c = P[(i + 2) % P.length];
    const cr = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);
    if (Math.abs(cr) < 1e-6) continue;
    if (sign === 0) sign = Math.sign(cr); else if (Math.sign(cr) !== sign) return false;
  }
  return true;
}
// cut a ring at the tile's edges, so buildings across two tiles show once, in two halves
function clip(P, max) {
  const edges = [[(p) => p[0] >= 0, (a, b) => { const t = (0 - a[0]) / (b[0] - a[0]); return [0, a[1] + t * (b[1] - a[1])]; }],
    [(p) => p[0] <= max, (a, b) => { const t = (max - a[0]) / (b[0] - a[0]); return [max, a[1] + t * (b[1] - a[1])]; }],
    [(p) => p[1] >= 0, (a, b) => { const t = (0 - a[1]) / (b[1] - a[1]); return [a[0] + t * (b[0] - a[0]), 0]; }],
    [(p) => p[1] <= max, (a, b) => { const t = (max - a[1]) / (b[1] - a[1]); return [a[0] + t * (b[0] - a[0]), max]; }]];
  let out = P;
  for (const [inside, cut] of edges) {
    const inp = out; out = [];
    for (let i = 0; i < inp.length; i++) {
      const a = inp[i], b = inp[(i + 1) % inp.length];
      if (inside(a)) { out.push(a); if (!inside(b)) out.push(cut(a, b)); } else if (inside(b)) out.push(cut(a, b));
    }
    if (out.length < 3) return [];
  }
  return out;
}
// ear clipping on a polygon with positive area2; returns index triples
function earcut(P) {
  const n = P.length, idx = [...Array(n).keys()], out = [];
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  let guard = 0;
  while (idx.length > 3 && guard++ < n * n) {
    let cut = false;
    for (let k = 0; k < idx.length; k++) {
      const i0 = idx[(k + idx.length - 1) % idx.length], i1 = idx[k], i2 = idx[(k + 1) % idx.length];
      const a = P[i0], b = P[i1], c = P[i2];
      if (cross(a, b, c) <= 1e-9) continue;
      let inside = false;
      for (const j of idx) {
        if (j === i0 || j === i1 || j === i2) continue;
        if (cross(a, b, P[j]) >= 0 && cross(b, c, P[j]) >= 0 && cross(c, a, P[j]) >= 0) { inside = true; break; }
      }
      if (inside) continue;
      out.push([i0, i1, i2]); idx.splice(k, 1); cut = true; break;
    }
    if (!cut) break;
  }
  if (idx.length === 3) out.push(idx.slice());
  else for (let k = 1; k < idx.length - 1; k++) out.push([idx[0], idx[k], idx[k + 1]]);
  return out;
}
const latOf = (y, z) => Math.atan(Math.sinh(Math.PI * (1 - 2 * y / 2 ** z))) * 180 / Math.PI;

// ---------------------------------------------------------------- one chunk
async function tileUrl() {
  if (tilesUrl) return tilesUrl;
  try { tilesUrl = (await (await fetch(TILEJSON)).json()).tiles[0]; } catch { tilesUrl = FALLBACK; }
  return tilesUrl;
}

async function build(x, y, z) {
  const url = (await tileUrl()).replace('{z}', z).replace('{x}', x).replace('{y}', y);
  const res = await fetch(url);
  if (res.status === 404 || res.status === 204) return { buf: emptyChunk() };
  if (!res.ok) return { error: `tiles ${res.status}`, retry: 60 };
  const feats = buildingLayer(await res.arrayBuffer());

  const clat = latOf(y + 0.5, z) * Math.PI / 180;
  const tm = EARTH * Math.cos(clat) / 2 ** z;            // ground metres across the tile
  const infos = [], counts = [], tris = [];
  for (const f of feats) {
    if (f.props.hide_3d) continue;
    const k = tm / f.extent;
    const H = Math.max(2.5, Number(f.props.render_height) || 6);
    const H0 = Math.min(H - 1, Math.max(0, Number(f.props.render_min_height) || 0));
    // exterior rings have positive area here; the holes (courtyards) that follow them get walls only
    let ext = null;
    const done = [];
    for (const r0 of f.rings) {
      let P = r0.map(([px, py]) => [px * k, py * k]);
      if (P.length > 1 && P[0][0] === P.at(-1)[0] && P[0][1] === P.at(-1)[1]) P.pop();
      if (area2(P) > 0) { ext = { P, holes: [] }; done.push(ext); } else if (ext) ext.holes.push(P);
    }
    for (const b of done) {
      const P = clip(b.P, tm);
      if (P.length < 3) continue;
      const A = area2(P);
      if (A < 6) continue;
      const out = [];
      const tri = (a, bb, c) => out.push(a[0], a[1], a[2], bb[0], bb[1], bb[2], c[0], c[1], c[2]);
      const walls = (R) => {
        for (let i = 0; i < R.length; i++) {
          const p = R[i], q = R[(i + 1) % R.length];
          // no wall along the tile edge where the building was cut
          if ((p[0] === q[0] && (p[0] <= 0 || p[0] >= tm)) || (p[1] === q[1] && (p[1] <= 0 || p[1] >= tm))) continue;
          tri([p[0], H0, p[1]], [q[0], H0, q[1]], [q[0], H, q[1]]);
          tri([p[0], H0, p[1]], [q[0], H, q[1]], [p[0], H, p[1]]);
        }
      };
      walls(P);
      for (const h of b.holes) { const hc = clip(h, tm); if (hc.length >= 3) walls(hc); }
      const pitched = !b.holes.length && A < 320 && H <= 9 && H0 === 0 && convex(P) && P.length <= 12;
      if (pitched) {
        const cx = P.reduce((a, p) => a + p[0], 0) / P.length, cz = P.reduce((a, p) => a + p[1], 0) / P.length;
        const apex = [cx, H + Math.min(4.5, Math.max(1.8, Math.sqrt(A) / 3.4)), cz];
        for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; tri([p[0], H, p[1]], [q[0], H, q[1]], apex); }
      } else {
        for (const [i, j, kk] of earcut(P)) tri([P[i][0], H, P[i][1]], [P[j][0], H, P[j][1]], [P[kk][0], H, P[kk][1]]);
      }
      let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
      for (const p of P) { x0 = Math.min(x0, p[0]); z0 = Math.min(z0, p[1]); x1 = Math.max(x1, p[0]); z1 = Math.max(z1, p[1]); }
      if (H > 3000) continue;
      infos.push(x0, z0, x1, z1, 0);
      counts.push(out.length / 9);
      tris.push(out);
    }
  }
  return { buf: pack(infos, counts, tris) };
}

function pack(infos, counts, tris) {
  const nB = infos.length / 5, nT = counts.reduce((a, b) => a + b, 0);
  const buf = new ArrayBuffer(8 + nB * 24 + nT * 18 + 2);
  const dv = new DataView(buf);
  dv.setUint32(0, nB, true); dv.setUint32(4, nT, true);
  new Float32Array(buf, 8, nB * 5).set(infos);
  new Uint32Array(buf, 8 + nB * 20, nB).set(counts);
  const Q = new Int16Array(buf, 8 + nB * 24, nT * 9);
  let o = 0;
  for (const t of tris) for (const v of t) Q[o++] = Math.round(v * 10);
  return buf;
}
const emptyChunk = () => pack([], [], []);

self.onmessage = async (e) => {
  const { key, x, y, z } = e.data;
  try {
    const hit = await cacheGet(key);
    if (hit && Date.now() - hit.t < KEEP_DAYS * 86400e3) { self.postMessage({ key, buf: hit.buf }); return; }
    const r = await build(x, y, z);
    if (r.error) { self.postMessage({ key, ...r }); return; }
    cachePut(key, r.buf);
    self.postMessage({ key, buf: r.buf });
  } catch (err) {
    self.postMessage({ key, error: String(err && err.message || err), retry: 90 });
  }
};
