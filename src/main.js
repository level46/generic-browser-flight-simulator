import * as THREE from 'three';
import { AIRCRAFT, aircraftById, animateAircraft, buildJumper, drawHeliPanel } from './aircraft.js';
import { buildPresent, PRESENT_COLORS } from './sleigh.js';
import { waterAt } from './water.js';
import { Fires } from './fires.js';
import { Targets } from './targets.js';
import { searchPlaces, showMatches, kmText } from './places.js';
import { km, course as gcCourse, route as gcRoute, wrapLon } from './globe.js';
import { L, ed, dec, whole, destName, placeName, translate, getLang, setLang } from './i18n.js';
import { setupMinimap } from './minimap.js';
import { Buildings } from './buildings.js';
import { Airfields, AIRFIELDS } from './airfield.js';
import { setupMobile } from './mobile.js';
import { setupSound } from './sound.js';
import { setupGamepad } from './gamepad.js';
import { Weather, WEATHER, WEATHER_NAME, randomWeather, roughTemp, snowy } from './weather.js';
import { Comic, LOOKS, Words, drift, plain } from './comic.js';

// ---------------------------------------------------------------------------
// Config
// ---------------------------------------------------------------------------
const Z = 12;              // zoom level of the elevation / terrain tiles
const SEG = 128;           // grid segments per terrain tile
const RADIUS = 3;          // tiles loaded around the plane (=> 7x7 grid)
const EARTH = 40075016.686;
const MAX_ACTIVE = 8;      // parallel downloads

const ELEV_URL = (z, x, y) => `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`;
const STYLES = {
  topo: {
    url: (z, x, y) => `https://tile.opentopomap.org/${z}/${x}/${y}.png`,
    maxZoom: 17,
    attrib: 'Map © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors, SRTM | Style © <a href="https://opentopomap.org">OpenTopoMap</a> (CC-BY-SA)',
  },
  osm: {
    url: (z, x, y) => `https://tile.openstreetmap.org/${z}/${x}/${y}.png`,
    maxZoom: 19,
    attrib: 'Map © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  },
};
const ELEV_ATTRIB = 'Elevation: <a href="https://registry.opendata.aws/terrain-tiles/">Terrain Tiles</a> (Mapzen / AWS)';

const PRESETS = [
  { name: 'Castle Meadow airfield (on the runway)', airfield: 'castle' },
  { name: 'Neuschwanstein castle and the Alps', lat: 47.6050, lon: 10.7400, hdg: 172 },
  { name: 'Forest fires in Provence (Splashbeak, over the Lac de Sainte-Croix)', lat: 43.7600, lon: 6.1750, hdg: 40, agl: 120, aircraft: 'splashbeak' },
  { name: 'Lake Annecy, France (paraglider, on the launch)', lat: 45.8143, lon: 6.2469, hdg: 270, ground: true, aircraft: 'paraglider' },
  { name: 'Babadağ, Türkiye (paraglider, above the beach of Ölüdeniz)', lat: 36.5285, lon: 29.1790, hdg: 250, ground: true, aircraft: 'paraglider' },
  { name: "Santa Claus' home, Rovaniemi, Finland (sleigh, on the ground)", lat: 66.5443, lon: 25.8467, hdg: 30, ground: true, aircraft: 'sleigh' },
  { name: 'Matterhorn, Swiss Alps', lat: 45.9763, lon: 7.6586, hdg: 200 },
  { name: 'Grand Canyon, USA', lat: 36.0544, lon: -112.1401, hdg: 90 },
  { name: 'Mount Everest, Himalaya', lat: 27.94, lon: 86.86, hdg: 60 },
  { name: 'Yosemite Valley, USA', lat: 37.7180, lon: -119.6800, hdg: 75 },
  { name: 'Mount Fuji, Japan', lat: 35.30, lon: 138.65, hdg: 45 },
  { name: 'Dolomites, Italy', lat: 46.50, lon: 11.75, hdg: 120 },
  { name: 'Geirangerfjord, Norway', lat: 62.10, lon: 7.00, hdg: 90 },
  { name: 'Zugspitze, Germany', lat: 47.45, lon: 10.90, hdg: 160 },
  { name: 'Torres del Paine, Chile', lat: -50.97, lon: -73.05, hdg: 0 },
  { name: 'Kilimanjaro, Tanzania', lat: -3.0674, lon: 37.3556, hdg: 0 },
  // the real airfields (airfield.js), on the runway
  ...AIRFIELDS.filter((a) => a.id !== 'castle').map((a) => ({ name: `${a.name} airfield (on the runway)`, airfield: a.id })),
];

// ---------------------------------------------------------------------------
// Renderer, scene, lights, sky
// ---------------------------------------------------------------------------
// an opaque canvas: the alpha of the picture is only a mark for the manga style (plain() in comic.js) and must not reach the page
const canvas3d = document.createElement('canvas'), gl3d = canvas3d.getContext('webgl2', { alpha: false, depth: true, stencil: false, antialias: true, powerPreference: 'default' });
const renderer = new THREE.WebGLRenderer({ canvas: canvas3d, context: gl3d ?? undefined, antialias: true, logarithmicDepthBuffer: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.body.prepend(renderer.domElement);
const maxAniso = renderer.capabilities.getMaxAnisotropy();

const scene = new THREE.Scene();
const HORIZON = new THREE.Color(0xc9dcef);
scene.fog = new THREE.Fog(HORIZON, 8000, 20000);
scene.background = scene.fog.color;

const camera = new THREE.PerspectiveCamera(65, window.innerWidth / window.innerHeight, 0.5, 60000);

const hemi = new THREE.HemisphereLight(0xdfeeff, 0x6b5a45, 1.1);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff3dd, 2.0);
sun.position.set(-0.6, 0.9, -0.4).normalize();
scene.add(sun);
scene.add(sun.target);

const sky = new THREE.Mesh(
  new THREE.SphereGeometry(1, 32, 16),
  plain(new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false,
    uniforms: { top: { value: new THREE.Color(0x3d7cc9) }, bottom: { value: new THREE.Color() } },         // the colours come from weather.js
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position);
      vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position = p; }`,
    fragmentShader: `uniform vec3 top; uniform vec3 bottom; varying vec3 vDir;
      void main(){ float h = clamp(vDir.y*2.2, 0.0, 1.0); gl_FragColor = vec4(mix(bottom, top, pow(h,0.7)),1.0); }`,
  }))
);
sky.renderOrder = -1;
sky.frustumCulled = false;
scene.add(sky);
const weather = new Weather(scene, { sky, sun, hemi, thunder: (d) => sound.thunder(d), calm: matchMedia('(prefers-reduced-motion: reduce)').matches });

// ---------------------------------------------------------------------------
// World origin & coordinate helpers (Web Mercator, scaled to true metres)
// ---------------------------------------------------------------------------
const world = { ox: 0, oy: 0, M: 1, lat0: 0 };

const mapLat = (lat) => Math.max(-85, Math.min(85, lat));      // the web map ends there: the poles themselves are not on it
function lonLatToTile(lon, lat, z) {
  lat = mapLat(lat);
  const n = 2 ** z;
  const x = (lon + 180) / 360 * n;
  const r = lat * Math.PI / 180;
  const y = (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * n;
  return { x, y };
}
function tileToLonLat(x, y, z) {
  const n = 2 ** z;
  const lon = x / n * 360 - 180;
  const lat = Math.atan(Math.sinh(Math.PI * (1 - 2 * y / n))) * 180 / Math.PI;
  return { lon, lat };
}
// tiles from a to b the short way round the globe (across the date line, if that is shorter)
const wrapTiles = (d, n = 2 ** Z) => ((d + n / 2) % n + n) % n - n / 2;
const worldToTile = (x, z) => ({ x: world.ox + x / world.M, y: world.oy + z / world.M });

// ---------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------
const settings = { style: 'topo', detail: 2, exag: 1, invert: false, heliEasy: localStorage.getItem('gbfs.heliEasy') !== 'false',
  steer: localStorage.getItem('gbfs.steer') || 'bank', weather: localStorage.getItem('gbfs.weather') || 'fair',
  look: localStorage.getItem('gbfs.look') || 'real' };
if (!LOOKS.includes(settings.look)) settings.look = 'real';
const comic = new Comic(), words = new Words();
drift.value = settings.look === 'drift' ? 1 : 0;
if (settings.weather !== 'random') {
  if (!WEATHER[settings.weather]) settings.weather = 'fair';
  if (!new URLSearchParams(location.search).has('watch')) weather.set(settings.weather, true);      // who watches gets the pilot's weather
}

// ---------------------------------------------------------------------------
// Download queue (prioritised by distance to the plane)
// ---------------------------------------------------------------------------
const queue = [];
let active = 0;
function enqueue(task) { queue.push(task); }
function pump() {
  if (!queue.length || active >= MAX_ACTIVE) return;
  for (const t of queue) t.p = t.priority();
  queue.sort((a, b) => a.p - b.p);
  while (active < MAX_ACTIVE && queue.length) {
    const t = queue.shift();
    if (t.cancelled()) continue;
    active++;
    t.run().catch(() => {}).finally(() => { active--; });
  }
}
function loadImage(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = url;
  });
}

// ---------------------------------------------------------------------------
// Terrain tiles
// ---------------------------------------------------------------------------
const tiles = new Map();
const scratch = document.createElement('canvas');
scratch.width = scratch.height = 256;
const scratchCtx = scratch.getContext('2d', { willReadFrequently: true });
let planeTile = { x: 0, y: 0 };

function sampleHeights(h, px, py) {
  const x0 = Math.min(Math.floor(px), 254), y0 = Math.min(Math.floor(py), 254);
  const fx = px - x0, fy = py - y0;
  const i = y0 * 256 + x0;
  const a = h[i], b = h[i + 1], c = h[i + 256], d = h[i + 257];
  return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy;
}

function buildGeometry(heights, M, exag) {
  const N = SEG, V = N + 1, grid = V * V, skirt = 4 * V, total = grid + skirt;
  const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), uv = new Float32Array(total * 2);
  const step = M / N, s = 255 / N;
  const hs = new Float32Array(grid);
  for (let j = 0; j < V; j++) for (let i = 0; i < V; i++) hs[j * V + i] = sampleHeights(heights, i * s, j * s) * exag;
  for (let j = 0; j < V; j++) {
    for (let i = 0; i < V; i++) {
      const k = j * V + i;
      pos[k * 3] = i * step; pos[k * 3 + 1] = hs[k]; pos[k * 3 + 2] = j * step;
      uv[k * 2] = i / N; uv[k * 2 + 1] = 1 - j / N;
      const il = Math.max(i - 1, 0), ir = Math.min(i + 1, N), ju = Math.max(j - 1, 0), jd = Math.min(j + 1, N);
      const dx = (hs[j * V + ir] - hs[j * V + il]) / ((ir - il) * step);
      const dz = (hs[jd * V + i] - hs[ju * V + i]) / ((jd - ju) * step);
      const len = Math.hypot(dx, 1, dz);
      nor[k * 3] = -dx / len; nor[k * 3 + 1] = 1 / len; nor[k * 3 + 2] = -dz / len;
    }
  }
  // skirts hide the tiny cracks between neighbouring tiles
  const edges = [];
  for (let i = 0; i < V; i++) edges.push(i);                 // north
  for (let i = 0; i < V; i++) edges.push(N * V + i);         // south
  for (let j = 0; j < V; j++) edges.push(j * V);             // west
  for (let j = 0; j < V; j++) edges.push(j * V + N);         // east
  edges.forEach((src, e) => {
    const k = grid + e;
    pos[k * 3] = pos[src * 3]; pos[k * 3 + 1] = pos[src * 3 + 1] - 400; pos[k * 3 + 2] = pos[src * 3 + 2];
    nor[k * 3] = nor[src * 3]; nor[k * 3 + 1] = nor[src * 3 + 1]; nor[k * 3 + 2] = nor[src * 3 + 2];
    uv[k * 2] = uv[src * 2]; uv[k * 2 + 1] = uv[src * 2 + 1];
  });
  const idx = [];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const a = j * V + i, b = a + 1, c = a + V, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  for (let e = 0; e < 4; e++) for (let k = 0; k < N; k++) {
    const a = edges[e * V + k], b = edges[e * V + k + 1], sa = grid + e * V + k, sb = sa + 1;
    idx.push(a, sa, b, b, sa, sb, a, b, sa, b, sb, sa); // both windings
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
}

const tileDist = (t) => Math.max(Math.abs(wrapTiles(t.tx - Math.floor(planeTile.x))), Math.abs(t.ty - Math.floor(planeTile.y)));

function placeTile(t) { t.mesh.position.set(wrapTiles(t.tx - world.ox) * world.M, 0, (t.ty - world.oy) * world.M); }
function createTile(tx, ty) {
  const t = { tx, ty, key: `${tx}/${ty}`, heights: null, mesh: null, texLevel: 0, texGen: 0, dead: false, canvas: null, texture: null };
  tiles.set(t.key, t);
  enqueue({
    priority: () => tileDist(t) + Math.hypot(wrapTiles(tx + 0.5 - planeTile.x), ty + 0.5 - planeTile.y) * 0.01,
    cancelled: () => t.dead,
    run: async () => {
      let heights;
      try {
        const img = await loadImage(ELEV_URL(Z, tx, ty));
        scratchCtx.clearRect(0, 0, 256, 256);
        scratchCtx.drawImage(img, 0, 0);
        const d = scratchCtx.getImageData(0, 0, 256, 256).data;
        heights = new Float32Array(65536);
        for (let i = 0; i < 65536; i++) {
          const h = d[i * 4] * 256 + d[i * 4 + 1] + d[i * 4 + 2] / 256 - 32768;
          heights[i] = h < 0 ? 0 : h; // flatten the sea
        }
      } catch { heights = new Float32Array(65536); }
      if (t.dead) return;
      t.heights = heights;
      t.canvas = document.createElement('canvas');
      t.canvas.width = t.canvas.height = 256;
      const ctx = t.canvas.getContext('2d');
      ctx.fillStyle = '#d9e2c8'; ctx.fillRect(0, 0, 256, 256);
      t.texture = makeTexture(t.canvas);
      const mat = snowy(new THREE.MeshLambertMaterial({ map: t.texture }), weather.snowCover);
      t.mesh = new THREE.Mesh(buildGeometry(heights, world.M, settings.exag), mat);
      placeTile(t);
      scene.add(t.mesh);
      requestTexture(t, wantedLevel(t));
    },
  });
}

function makeTexture(canvas) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  return tex;
}

const wantedLevel = (t) => (tileDist(t) <= 1 ? settings.detail : 1);

function requestTexture(t, level) {
  const style = STYLES[settings.style];
  level = Math.min(level, style.maxZoom - Z);
  const gen = ++t.texGen;
  t.texLevel = level;
  const n = 2 ** level, size = 256 * n;
  // new canvas, pre-filled with the old (blurrier) image so nothing flashes
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  if (t.canvas) ctx.drawImage(t.canvas, 0, 0, size, size);
  const oldTex = t.texture;
  t.canvas = canvas;
  t.texture = makeTexture(canvas);
  t.mesh.material.map = t.texture;
  t.mesh.material.needsUpdate = true;
  if (oldTex) oldTex.dispose();
  for (let sy = 0; sy < n; sy++) for (let sx = 0; sx < n; sx++) {
    enqueue({
      priority: () => tileDist(t) + 0.5 + level * 0.1,
      cancelled: () => t.dead || t.texGen !== gen,
      run: async () => {
        const img = await loadImage(style.url(Z + level, t.tx * n + sx, t.ty * n + sy));
        if (t.dead || t.texGen !== gen) return;
        ctx.drawImage(img, sx * 256, sy * 256, 256, 256);
        t.texture.needsUpdate = true;
      },
    });
  }
}

function disposeTile(t) {
  t.dead = true;
  if (t.mesh) {
    scene.remove(t.mesh);
    t.mesh.geometry.dispose();
    t.mesh.material.dispose();
  }
  if (t.texture) t.texture.dispose();
  tiles.delete(t.key);
}

function updateTiles() {
  const cx = Math.floor(planeTile.x), cy = Math.floor(planeTile.y), n = 2 ** Z;
  for (let dy = -RADIUS; dy <= RADIUS; dy++) for (let dx = -RADIUS; dx <= RADIUS; dx++) {
    const tx = ((cx + dx) % n + n) % n, ty = cy + dy;
    if (ty < 0 || ty >= n) continue;
    if (!tiles.has(`${tx}/${ty}`)) createTile(tx, ty);
  }
  for (const t of [...tiles.values()]) {
    const d = tileDist(t);
    if (d > RADIUS + 1) disposeTile(t);
    else if (t.mesh && wantedLevel(t) > t.texLevel) requestTexture(t, wantedLevel(t));
  }
}

function groundHeight(x, z) {
  const p = worldToTile(x, z);
  const tx = Math.floor(p.x), ty = Math.floor(p.y);
  const t = tiles.get(`${((tx % 2 ** Z) + 2 ** Z) % 2 ** Z}/${ty}`);
  if (!t || !t.heights) return null;
  // interpolate on the same triangles the mesh is drawn with
  const s = 255 / SEG, u = (p.x - tx) * SEG, v = (p.y - ty) * SEG;
  const i = Math.min(Math.floor(u), SEG - 1), j = Math.min(Math.floor(v), SEG - 1);
  const fu = u - i, fv = v - j;
  const H = (ii, jj) => sampleHeights(t.heights, ii * s, jj * s);
  const a = H(i, j), b = H(i + 1, j), c = H(i, j + 1), d = H(i + 1, j + 1);
  const h = fu + fv <= 1 ? a + (b - a) * fu + (c - a) * fv : d + (c - d) * (1 - fu) + (b - d) * (1 - fv);
  return h * settings.exag;
}

// terrain gradient (dh/ds) along a horizontal direction
function terrainSlope(x, z, dx, dz) {
  const a = groundHeight(x + dx * 4, z + dz * 4), b = groundHeight(x - dx * 4, z - dz * 4);
  return a === null || b === null ? 0 : (a - b) / 8;
}

const buildings = new Buildings({ scene, world, groundHeight: (x, z) => groundHeight(x, z),
  range: matchMedia('(pointer: coarse)').matches ? 1 : 2 });
const airfields = new Airfields({ scene, world, groundHeight: (x, z) => groundHeight(x, z), lonLatToWorld: (lon, lat) => lonLatToWorld(lon, lat) });

function setOrigin(lat, lon) {
  lat = mapLat(lat);
  for (const t of [...tiles.values()]) disposeTile(t);
  queue.length = 0;
  scaleWorld(lat, lon);
}
function setWorld(lat, lon) {
  const p = lonLatToTile(lon, lat, Z);
  world.ox = p.x; world.oy = p.y; world.lat0 = lat;
  world.M = EARTH * Math.cos(lat * Math.PI / 180) / 2 ** Z;
  return p;
}
function scaleWorld(lat, lon) {
  const p = setWorld(lat, lon);
  scene.fog.near = world.M * 0.9;
  scene.fog.far = world.M * RADIUS * 0.97;
  camera.far = world.M * RADIUS * 1.6;
  camera.updateProjectionMatrix();
  planeTile = { x: p.x, y: p.y };
}

// ---------------------------------------------------------------------------
// The aircraft (aircraft.js): the Grand Marlow and the others from the menu
let ac = aircraftById(localStorage.getItem('gbfs.aircraft') || 'marlow');
let plane = ac.build();
scene.add(plane);

// ---------------------------------------------------------------------------
// Flight model (arcade-ish, but with energy, stall & coordinated turns). The values come from the
// aircraft; balloon, airship and helicopter have their own models further down.
// ---------------------------------------------------------------------------
const state = {
  pos: new THREE.Vector3(), q: new THREE.Quaternion(), speed: 80, throttle: 0.6,
  turbo: false, crashed: false, paused: false, waiting: true, sink: 0, vs: 0,
  camMode: 0, spawnHdg: 0, ctrl: { pitch: 0, roll: 0, yaw: 0 },
  onGround: false, rot: 0, crashReason: '', flash: null,
  vel: new THREE.Vector3(),          // balloon, airship, helicopter: velocity over the ground
  att: { hdg: 0, pitch: 0, roll: 0 }, // their attitude
  heat: 60,                          // balloon: envelope temperature above the air (°C)
  gearDown: true, gearPos: 1, burner: 0, ab: false, lift: 0, winch: null, heliTarget: 0, heliTurn: 0, heliKeyF: 0,
};
const keys = new Set();
const V = THREE.Vector3;
const tmpQ = new THREE.Quaternion();
const AX = new V(1, 0, 0), AY = new V(0, 1, 0), AZ = new V(0, 0, 1);
const G = 9.81;
const kmh = (ms) => Math.round(ms * 3.6);

function headingQuat(hdgDeg) {
  return new THREE.Quaternion().setFromAxisAngle(AY, -hdgDeg * Math.PI / 180);
}
const headingOf = (q) => { const f = new V(0, 0, -1).applyQuaternion(q); return Math.atan2(f.x, -f.z) * 180 / Math.PI; };

// attitude (heading, pitch up, roll right) -> quaternion, as the plane code builds it
function attitudeQuat(hdg, pitch, roll) {
  const q = headingQuat(hdg);
  tmpQ.setFromAxisAngle(AX, pitch); q.multiply(tmpQ);
  tmpQ.setFromAxisAngle(AZ, -roll); q.multiply(tmpQ);
  return q;
}

// ---------------------------------------------------------------- weather: wind, thermals, ridge lift
// Wind from the west-southwest, stronger and veering to the right with height (as in Central Europe);
// how strong depends on the weather, and gusts make it swell and fade.
function windAt(agl) {
  const h = THREE.MathUtils.clamp(agl / 1200, 0, 1);
  const from = (245 + 25 * h) * Math.PI / 180, speed = (3 + 6 * Math.sqrt(h)) * weather.v.wind * (1 + 0.25 * weather.v.gust * Math.sin(weather.t * 0.7));
  return new V(-Math.sin(from) * speed, 0, Math.cos(from) * speed);     // the direction the air moves
}
// Thermals: one cell every ~2 km, fixed to the map, most of them with a rising column of warm air
// under a cumulus cloud at about 1,400 m above the ground.
const CLOUD_BASE = 1400;
function hash2(a, b) {
  let h = Math.imul(a, 374761393) + Math.imul(b, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
const THERMAL_CELL = 1 / 3;          // in terrain tiles (~2 km)
function thermalOf(cx, cy) {
  if (hash2(cx, cy) > 0.62) return null;
  const tx = (cx + 0.2 + 0.6 * hash2(cx + 17, cy)) * THERMAL_CELL, ty = (cy + 0.2 + 0.6 * hash2(cx, cy + 31)) * THERMAL_CELL;
  return {
    x: (tx - world.ox) * world.M, z: (ty - world.oy) * world.M,
    r: 170 + 170 * hash2(cx + 5, cy + 9), w: 1.4 + 2.6 * hash2(cx + 3, cy + 7), key: `${cx}/${cy}`,
  };
}
function thermalLift(x, z, y) {
  const p = worldToTile(x, z);
  const cx = Math.floor(p.x / THERMAL_CELL), cy = Math.floor(p.y / THERMAL_CELL);
  let lift = 0;
  if (weather.v.thermal < 0.02) return 0;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    const t = thermalOf(cx + dx, cy + dy);
    if (!t) continue;
    const d = Math.hypot(x - t.x, z - t.z);
    if (d > t.r * 2.2) continue;
    const g = groundHeight(t.x, t.z) ?? 0, agl = y - g;
    const height = THREE.MathUtils.clamp(agl / 150, 0, 1) * THREE.MathUtils.clamp((CLOUD_BASE - agl) / 250, 0, 1);
    lift += d < t.r ? t.w * (1 - (d / t.r) ** 2) * height : -0.6 * height * (1 - (d - t.r) / (t.r * 1.2));
  }
  return lift * weather.v.thermal;
}
// Ridge lift: the wind is pushed up where it blows against a slope.
function ridgeLift(x, z, agl) {
  const w = windAt(agl), sp = Math.hypot(w.x, w.z);
  const slope = terrainSlope(x, z, w.x / sp, w.z / sp);
  return Math.max(0, slope) * sp * 1.6 * THREE.MathUtils.clamp(1 - agl / 500, 0, 1);
}

// cumulus clouds above the thermals
const clouds = new Map();
const cloudMat = plain(new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x9aa4ad }));
const cloudGeo = new THREE.SphereGeometry(1, 10, 7);
function updateClouds() {
  const p = worldToTile(state.pos.x, state.pos.z);
  const cx = Math.floor(p.x / THERMAL_CELL), cy = Math.floor(p.y / THERMAL_CELL);
  const want = new Set();
  for (let dy = -6; dy <= 6; dy++) for (let dx = -6; dx <= 6; dx++) {
    const t = thermalOf(cx + dx, cy + dy);
    if (!t) continue;
    want.add(t.key);
    if (clouds.has(t.key)) continue;
    const g = groundHeight(t.x, t.z);
    if (g === null) continue;
    const c = new THREE.Group();
    const n = 5 + Math.floor(hash2(cx + dx + 1, cy + dy + 2) * 4);
    for (let i = 0; i < n; i++) {
      const s = new THREE.Mesh(cloudGeo, cloudMat);
      const a = i / n * Math.PI * 2, rr = t.r * 0.7 * hash2(i, cx + dx);
      const size = t.r * (0.55 + 0.4 * hash2(cy + dy, i));
      s.position.set(Math.cos(a) * rr, size * 0.45 + hash2(i + 3, cy) * t.r * 0.4, Math.sin(a) * rr);
      s.scale.set(size, size * 0.62, size);
      c.add(s);
    }
    c.position.set(t.x, g + CLOUD_BASE + 40, t.z);
    c.userData.when = hash2(cx + dx + 11, cy + dy + 23);        // the first clouds to come and the last to go
    cloudSize(c);
    scene.add(c);
    clouds.set(t.key, c);
  }
  for (const [k, c] of clouds) if (!want.has(k)) { scene.remove(c); clouds.delete(k); }
}
// clouds grow and shrink with the weather
function cloudSize(c) {
  const s = THREE.MathUtils.clamp((weather.v.cumulus * 1.25 - c.userData.when) * 4, 0, 1);
  c.visible = s > 0.02; c.scale.setScalar(Math.max(s, 0.02));
}
let cloudsFor = -1;
// Once a frame, after the camera: the weather around it.
function stepWeather(dt) {
  if (settings.weather === 'random' && !state.paused && !state.waiting && weather.t > weatherNext) nextWeather();
  if (Math.abs(weather.v.cumulus - cloudsFor) > 0.004) { cloudsFor = weather.v.cumulus; for (const c of clouds.values()) cloudSize(c); }
  weather.step(state.paused ? 0 : dt, camera, { base: { near: world.M * 0.9, far: world.M * RADIUS * 0.97 }, ground: groundHeight, wind: windAt(300),
    shift: { x: world.ox * world.M, z: world.oy * world.M } });
  const s = 0.35 + 0.65 * Math.min(1, scene.fog.color.g / 0.7);          // dull clouds in dull light
  cloudMat.emissive.setHex(0x9aa4ad).multiplyScalar(s);
  sound.sky = { rain: weather.wet, wind: Math.max(0, weather.v.wind - 1) * (1 - weather.above) };
}
// Random weather: another one at every start and every four to seven minutes.
let weatherNext = 0;
function nextWeather(now = false) {
  const ll = posLonLat(), id = randomWeather(roughTemp(ll.lat, (groundHeight(state.pos.x, state.pos.z) ?? 0) / settings.exag), weather.id);
  weatherNext = weather.t + (4 + Math.random() * 3) * 60;
  weather.rate = 0.07; weather.set(id, now);
  if (!now) flash(`${L('The weather is changing')}<small>${L(WEATHER_NAME[id])}</small>`, 4);
}
function resetClouds() { for (const c of clouds.values()) scene.remove(c); clouds.clear(); }

// ---------------------------------------------------------------- choosing an aircraft
function setAircraft(id, remember = true) {
  const next = aircraftById(id);
  const was = { pos: state.pos.clone(), q: state.q.clone(), onGround: state.onGround };
  scene.remove(plane);
  plane.traverse((o) => { o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose(); });
  ac = next;
  plane = ac.build();
  scene.add(plane);
  if (remember) try { localStorage.setItem('gbfs.aircraft', ac.id); } catch { /* private mode */ }
  sound.setAircraft(ac.sound);
  showAircraftUI();
  resetSystems(was.onGround);
  if (state.waiting || !remember) return;
  // keep the place: on the ground stays on the ground, in the air starts at a good speed
  state.q.copy(headingQuat(headingOf(was.q)));
  state.crashed = false; state.winch = null; state.ab = false; state.burner = 0;
  if (was.onGround) placeOnGround(true);
  else airborneStart();
  flash(`${L(ac.name)}<small>${L(ac.about)}</small>`, 6);
}

function airborneStart() {
  if (ap.on) { ap.on = false; apShow(); }
  ap.land = null; ap.takeoff = null; ap.round = null; ap.fire = null; state.apBrake = false; state.flaps = 0;
  const hdg = headingOf(state.q);
  state.q.copy(headingQuat(hdg));
  state.att = { hdg, pitch: 0, roll: 0 };
  state.onGround = false; state.rot = 0; state.sink = 0;
  state.speed = ac.cruise ?? 0;
  state.throttle = ac.kind === 'heli' ? 0.5 : ac.kind === 'balloon' ? 0 : ac.kind === 'glider' ? 0 : 0.6;
  state.heat = 60; state.heliTarget = 0; state.heliTurn = 0;
  resetSystems(false);
  const fwd = new V(0, 0, -1).applyQuaternion(state.q);
  state.vel.copy(fwd).multiplyScalar(ac.kind === 'airship' ? state.speed : 0);
  if (ac.kind === 'balloon') state.vel.copy(windAt(600));
}

// The world is a flat map in true metres for the place it was started at. Further north or south the
// map's scale is another one, so in flight the origin comes along: whenever the scale is more than
// 1.5 % off (or the origin 150 km away, for the precision), it moves to the aircraft and everything
// around it is placed again. Heights, headings and speeds stay the same, nothing loads again.
function followOrigin() {
  if (state.waiting || state.crashed || state.onGround || state.winch || ap.fire) return;
  if (ap.land && !ap.land.far && ap.land.phase !== 'heli') return;               // on the approach: leave it
  const ll = posLonLat(), k = Math.cos(ll.lat * Math.PI / 180) / Math.cos(world.lat0 * Math.PI / 180);
  const near = ap.land?.far && km(ll, ap.land.af) * 1000 < LAND_FAR;             // time to plan the approach
  if (!near && Math.abs(k - 1) < 0.015 && Math.hypot(state.pos.x, state.pos.z) < 150000) return;
  const x0 = state.pos.x, z0 = state.pos.z, move = (p) => { p.x = (p.x - x0) * k; p.z = (p.z - z0) * k; };
  scaleWorld(ll.lat, ll.lon);
  for (const t of tiles.values()) if (t.mesh) { t.mesh.scale.x *= k; t.mesh.scale.z *= k; placeTile(t); }
  camPos.x -= x0; camPos.z -= z0; state.pos.x = 0; state.pos.z = 0;
  for (const list of [jumpers, gifts.list, drops.list]) for (const o of list) { move(o.pos); o.obj.position.x = o.pos.x; o.obj.position.z = o.pos.z; }
  for (const f of fires.list) { move(f); f.group.position.x = f.x; f.group.position.z = f.z; }
  if (fires.center) move(fires.center);
  targets.rebuild();
  buildings.rebuildAll();
  airfields.reset(); airfields.update();
  resetClouds(); updateClouds();
  if (ap.land) { ap.land = apLandSetup(); if (near) ap.land.far = false; }
}

function spawn(lat, lon, hdg = 0, opts = {}) {
  setOrigin(lat, lon);
  minimap.clear();
  weather.deckY = null;
  if (settings.weather === 'random') nextWeather(true);
  buildings.reset();
  airfields.reset();
  resetClouds();
  clearJumpers();
  state.pos.set(0, 0, 0);
  if (opts.back) {                   // start at the runway threshold
    const a = hdg * Math.PI / 180;
    state.pos.set(-Math.sin(a) * opts.back, 0, Math.cos(a) * opts.back);
  }
  camPos.copy(state.pos);
  state.q.copy(headingQuat(hdg));
  state.spawnHdg = hdg;
  airborneStart();
  state.crashed = false; state.waiting = true; state.winch = null;
  state.spawnOnGround = !!opts.ground;
  state.spawnAgl = opts.agl || 600; state.spawnTop = 0;
  updateTiles();
}

function spawnPreset(p) {
  if (p.airfield) {
    if (p.aircraft && ac.id !== p.aircraft) setAircraft(p.aircraft);
    const af = AIRFIELDS.find((a) => a.id === p.airfield);
    const hdg = af.takeoff ?? (af.hdg + 180) % 360;
    spawn(af.lat, af.lon, hdg, { ground: true, back: af.length / 2 - 40 });
  } else {
    if (p.aircraft && ac.id !== p.aircraft) setAircraft(p.aircraft);
    spawn(p.lat, p.lon, p.hdg, { ground: !!p.ground, agl: p.agl });
  }
}

// world position of a lon/lat
function lonLatToWorld(lon, lat) {
  const t = lonLatToTile(lon, lat, Z);
  return { x: wrapTiles(t.x - world.ox) * world.M, z: (t.y - world.oy) * world.M };
}

function respawnHere() {
  const hdg = headingOf(state.q);
  state.q.copy(headingQuat(hdg));
  const g = groundHeight(state.pos.x, state.pos.z) ?? 0;
  state.pos.y = g + (ac.kind === 'balloon' || ac.kind === 'airship' || ac.kind === 'heli' ? 300 : 600);
  airborneStart();
  state.crashed = false; state.winch = null;
}

// the flight's own clock in ms: with fast forward it runs ahead of the real one
const flightNow = () => state.clock || 0;
function flash(text, seconds = 3) { state.flash = { text: L(text), until: performance.now() + seconds * 1000 }; }

// put the aircraft on the ground right here (for take-off practice)
function placeOnGround(force = false) {
  const g = groundHeight(state.pos.x, state.pos.z);
  if (g === null) return;
  const sx = terrainSlope(state.pos.x, state.pos.z, 1, 0), sz = terrainSlope(state.pos.x, state.pos.z, 0, 1);
  if (!force && Math.hypot(sx, sz) > 0.15) { flash('Too steep here to park<small>find a flat valley or field</small>'); return; }
  if ((ac.kind === 'plane' || ac.kind === 'glider') && buildings.hit(state.pos.x, g + 1, state.pos.z)) {
    flash('A building is in the way<small>park on an open field or a runway</small>'); return;
  }
  const hdg = headingOf(state.q);
  state.q.copy(headingQuat(hdg));
  state.att = { hdg, pitch: 0, roll: 0 };
  state.speed = 0; state.throttle = 0; state.sink = 0; state.vs = 0; state.rot = 0;
  state.vel.set(0, 0, 0); state.heat = 50; state.winch = null;
  state.onGround = true; state.crashed = false;
  resetSystems(true);
  if (ac.kind === 'plane' || ac.kind === 'glider') {
    stepGround(0.0001);
  } else state.pos.y = (surfaceAt(state.pos.x, state.pos.z)?.h ?? g) + ac.gear;   // on a roof if there is one
  const fwd2 = new V(0, 0, -1).applyQuaternion(state.q);
  camPos.copy(state.pos).addScaledVector(fwd2, -ac.cam.dist).add(new V(0, ac.cam.height, 0));
}

function crash(reason) {
  gamepad.rumble(1, 700);
  state.crashed = true; state.crashReason = L(reason); state.speed = 0; state.onGround = false;
  state.vel.set(0, 0, 0); state.winch = null; state.ab = false; state.burner = 0;
}

const throttleKeys = (dt) => {
  const up = keys.has('ShiftLeft') || keys.has('ShiftRight') || keys.has('Equal') || keys.has('NumpadAdd');
  const down = keys.has('ControlLeft') || keys.has('ControlRight') || keys.has('Minus') || keys.has('NumpadSubtract');
  if (ac.kind === 'heli' && settings.heliEasy) {
    const down = keys.has('ControlLeft') || keys.has('ControlRight') || keys.has('KeyX') || keys.has('Minus') || keys.has('NumpadSubtract');   // X: Ctrl + arrows belongs to macOS
    // easy helicopter: held, the keys climb and sink (faster the longer you hold, up to full in about
    // a second); let go and it holds the height again
    if (up !== down) {
      // from the hold band at once (also from 0 on the ground), then further while held
      if (up ? state.throttle < 0.5 : state.throttle > 0.5) state.throttle = 0.5;
      state.heliKeyThr = true; state.throttle = THREE.MathUtils.clamp(state.throttle + (up ? 1 : -1) * dt * 0.9, 0, 1);
    }
    else if (state.heliKeyThr) { state.heliKeyThr = false; state.throttle = 0.5; }
    return;
  }
  if (keys.has('ShiftLeft') || keys.has('ShiftRight') || keys.has('Equal') || keys.has('NumpadAdd')) state.throttle = Math.min(1, state.throttle + dt * 0.5);
  if (keys.has('ControlLeft') || keys.has('ControlRight') || keys.has('Minus') || keys.has('NumpadSubtract')) state.throttle = Math.max(0, state.throttle - dt * 0.5);
};

// thrust along the flight path: engine (with afterburner), or the glider's winch
function thrustNow() {
  if (ac.kind === 'glider') return state.winch ? state.winch.pull : 0;
  state.ab = !!ac.afterburner && state.throttle > 0.85 && !state.turbo;
  const base = state.turbo ? 120 : ac.thrust;
  return state.throttle * base * (state.ab && ac.afterburner ? ac.afterburner : 1);
}

function stepGround(dt) {
  const c = state.ctrl;
  const fwd0 = new V(0, 0, -1).applyQuaternion(state.q);
  let hdg = Math.atan2(fwd0.x, -fwd0.z);
  // nose-wheel steering with rudder or roll keys
  hdg += (c.yaw + c.roll) * 0.7 * THREE.MathUtils.clamp(state.speed / 12, 0, 1) * dt;
  const dx = Math.sin(hdg), dz = -Math.cos(hdg);
  const slope = terrainSlope(state.pos.x, state.pos.z, dx, dz);
  const braking = keys.has('KeyB') || keys.has('Space') || keys.has('PadBrake') || state.apBrake;
  const v = state.speed;
  if (state.winch?.launch) state.winch.pull = THREE.MathUtils.clamp((ac.rotate + 1.5 - v) * 1.5, 0, 3.5);   // running
  let acc = thrustNow() - ac.drag * v * v - G * Math.sin(Math.atan(slope));
  if (ac.footLaunch && !state.winch?.launch) acc = v > 0 ? -3 : 0;        // on foot: stands on the slope until the launch
  else if (v > 0) acc -= 0.5 + (braking ? 7 : 0) + (ac.kind === 'glider' ? state.throttle * 2 : 0);
  state.speed = Math.max(0, v + acc * dt);
  if (state.speed < 0.05 && acc < 0) state.speed = 0;

  const y0 = state.pos.y;
  state.pos.x += dx * state.speed * dt;
  state.pos.z += dz * state.speed * dt;
  const side = Math.abs(terrainSlope(state.pos.x, state.pos.z, -dz, dx));
  if (side > (ac.footLaunch ? 0.7 : 0.35) || Math.abs(slope) > (ac.footLaunch ? 0.9 : 0.45)) { crash(ac.footLaunch ? 'Tripped on terrain that was too steep' : 'Rolled into terrain that was too steep'); return; }

  // tail wheel: the tail sits down when slow and lifts as the speed builds up
  const tailUp = THREE.MathUtils.clamp((state.speed - ac.stall * 0.35) / (ac.stall * 0.65), 0, 1);
  if (c.pitch > 0.3 && state.speed > ac.rotate - 5 * ac.rotate / 31) state.rot = Math.min(ac.nosewheel ? 0.16 : 0.2, state.rot + dt * 0.25);
  else state.rot = Math.max(0, state.rot - dt * 0.4);
  const pitch = Math.atan(slope) + ac.tailDown * (1 - tailUp) + state.rot;
  state.q.copy(headingQuat(hdg * 180 / Math.PI));
  tmpQ.setFromAxisAngle(AX, pitch); state.q.multiply(tmpQ);
  // keep the main wheels on the ground while pitching about the fuselage centre
  const g = groundHeight(state.pos.x, state.pos.z);
  const tilt = pitch - Math.atan(slope);
  if (g !== null) state.pos.y = g + ac.gear * Math.cos(tilt) + ac.mainWheelZ * Math.sin(tilt);
  state.vs = (state.pos.y - y0) / Math.max(dt, 1e-4);
  if (buildings.hit(state.pos.x, state.pos.y - Math.min(1, ac.hitDrop), state.pos.z)) { crash('Taxied into a building'); return; }

  if (state.speed > ac.rotate && (state.rot > 0.08 || (ac.footLaunch && state.winch))) {
    state.onGround = false;
    state.pos.y += 0.3;
    state.sink = 0;
    if (ac.footLaunch) { state.winch = null; state.q.copy(headingQuat(hdg * 180 / Math.PI)); state.pos.y += 0.5; flash('Airborne!<small>fly along the slope that faces the wind, or circle in a thermal under a cloud</small>', 4); } else
    flash(ac.kind === 'glider' ? 'Airborne — pull up gently, the winch climbs you' : 'Liftoff!', 2);
  }
}

function touchdown(fwd, right, up) {
  const pitch = Math.asin(THREE.MathUtils.clamp(fwd.y, -1, 1)) * 180 / Math.PI;
  const roll = Math.asin(THREE.MathUtils.clamp(right.y, -1, 1)) * 180 / Math.PI;
  const vs = state.vs, x = state.pos.x, z = state.pos.z;
  const steep = Math.hypot(terrainSlope(x, z, 1, 0), terrainSlope(x, z, 0, 1));
  let reason = '';
  if (up.y < 0.5) reason = 'Landed upside down';
  else if (vs < -6) reason = ed(`Hit the ground too hard (${vs.toFixed(1)} m/s)`,
      `Zu hart aufgeschlagen (${dec(vs)} m/s)`);
  else if (Math.abs(roll) > ac.maxBank) reason = 'A wing tip hit the ground — level the wings';
  else if (pitch < (ac.footLaunch ? -30 : -5)) reason = 'Nose first into the ground';
  else if (pitch > 18 && !ac.footLaunch) reason = 'Tail strike — nose too high';
  else if (state.speed > ac.maxLand) reason = ed(`Too fast to land (${kmh(state.speed)} km/h)`,
      `Zu schnell zum Landen (${kmh(state.speed)} km/h)`);
  else if (steep > (ac.footLaunch ? 0.6 : 0.25)) reason = 'Terrain too steep to land on';
  else if (ac.retract && state.gearHand && state.gearPos < 0.9 && !overWater()) reason = 'The landing gear was still up';
  if (reason) { crash(reason); return; }
  state.onGround = true; state.rot = Math.max(0, pitch * Math.PI / 180);
  state.sink = 0; state.winch = null;
  const rating = vs > -1.5 ? 'Butter! Perfect landing' : vs > -3.5 ? 'Nice landing' : 'Firm landing';
  if (vs < -3.5) gamepad.rumble(0.5, 250);
  const rw = airfields.runwayAt(state.pos.x, state.pos.z);
  flash(ed(`${rating}${rw ? ` at ${rw.name}` : ''}<small>${vs.toFixed(1)} m/s sink, ${kmh(state.speed)} km/h — brake with B / Space</small>`,
      `${L(rating)}${rw ? ` in ${placeName(rw.name)}` : ''}<small>${dec(vs)} m/s Sinken, ${kmh(state.speed)} km/h – bremsen mit B / Leertaste</small>`), 4);
}

// ---------------------------------------------------------------- autopilot
// Z (or AP, or the left stick click) switches it on. It flies to the place chosen in the menu, or
// holds the heading, at a set height above the ground (looking 3 km ahead, so it climbs over hills in
// time) and at the aircraft's cruise speed. It banks at most 25°. At the destination a plane circles
// over it, a helicopter slows down and hovers; at an airfield both land (see below). Any steering
// input switches it off: you take over.
const AP_PLACES = [
  { name: 'Castle Meadow airfield — lands', lat: 47.57489, lon: 10.74472, airfield: 'castle' },
  { name: 'Neuschwanstein castle', lat: 47.5576, lon: 10.7498 },
  { name: 'Zugspitze', lat: 47.4211, lon: 10.9853 },
  { name: 'Matterhorn', lat: 45.9763, lon: 7.6586 },
  { name: 'Munich', lat: 48.1374, lon: 11.5755 },
  { name: 'Berlin', lat: 52.5200, lon: 13.4050 },
  { name: 'Paris', lat: 48.8584, lon: 2.2945 },
  { name: 'London', lat: 51.5007, lon: -0.1246 },
  { name: 'Rome', lat: 41.8902, lon: 12.4922 },
  { name: 'New York', lat: 40.6892, lon: -74.0445 },
  { name: 'Tokyo', lat: 35.6586, lon: 139.7454 },
  // the real airfields (airfield.js); added at the end, so a remembered choice stays the same
  ...AIRFIELDS.filter((a) => a.id !== 'castle').map((a) => ({ name: `${a.name} airfield — lands`, lat: a.lat, lon: a.lon, airfield: a.id })),
];
const ap = { on: false, dest: null, hdg: 0, agl: 600, arrived: false, lastSearch: null, found: null, land: null, takeoff: null };
const wrap180 = (d) => ((d % 360) + 540) % 360 - 180;
const speedNow = () => Math.hypot(state.vel.x, state.vel.z);
function apNav() {
  // where to go: { brg, dist } to the destination, or the held heading
  const hdg = (headingOf(state.q) + 360) % 360;
  if (!ap.dest) return { hdg, want: ap.hdg, dist: Infinity };
  // far away: along the great circle, the shortest way over the globe
  const here = posLonLat(), far = km(here, ap.dest) * 1000;
  if (far > 20000) { const brg = gcCourse(here, ap.dest); return { hdg, brg, dist: far, want: brg }; }
  const w = lonLatToWorld(ap.dest.lon, ap.dest.lat);
  const dx = w.x - state.pos.x, dz = w.z - state.pos.z;
  const dist = Math.hypot(dx, dz), brg = (Math.atan2(dx, -dz) * 180 / Math.PI + 360) % 360;
  return { hdg, brg, dist, want: brg };
}
function apHeightTarget(agl = ap.agl) {
  // the highest ground under and ahead of the aircraft, plus the chosen height
  const fwd = new V(0, 0, -1).applyQuaternion(headingQuat(headingOf(state.q)));
  let top = -Infinity;
  for (const d of [0, 500, 1000, 2000, 3000]) {
    const g = groundHeight(state.pos.x + fwd.x * d, state.pos.z + fwd.z * d);
    if (g !== null) top = Math.max(top, g);
  }
  return (top === -Infinity ? state.pos.y : top) + agl * settings.exag;
}

// ---- landing: the destination is an airfield
// It picks the runway direction it can fly straight in to, flies a circuit if it has to (a point out
// to the side, then the start of the final approach), slows to the approach speed, follows the
// centre line and a 3° glide path down, flares, touches down in the first part of the runway and
// brakes to a stop. If the approach goes wrong (too far off, too high) it goes around and tries again.
const GLIDE = Math.tan(3 * Math.PI / 180);
const AP_PHASE = { approach: 'approach', final: 'final', flare: 'flare', rollout: 'braking', goaround: 'go-around', heli: 'approach', down: 'landing' };
const LAND_FAR = 60000;            // further away than this it only flies towards the airfield
function apLandSetup() {
  const af = AIRFIELDS.find((a) => a.id === ap.dest.airfield);
  const c = lonLatToWorld(af.lon, af.lat);
  const heli = ac.kind === 'heli';
  const vapp = heli ? 0 : Math.min(ac.maxLand * 0.85, ac.stall * 1.3);
  const R = Math.max(600, vapp * vapp / (G * Math.tan(25 * Math.PI / 180)));
  const dFinal = Math.max(3000, vapp * 75);
  // of the two directions, the one whose final approach starts nearest to us
  let best = null;
  for (const hdg of [af.hdg, (af.hdg + 180) % 360]) {
    const a = hdg * Math.PI / 180, ux = Math.sin(a), uz = -Math.cos(a);
    const tdz = Math.min(300, af.length * 0.15);                 // aim this far past the threshold
    const ax = c.x - ux * (af.length / 2 - tdz), az = c.z - uz * (af.length / 2 - tdz);
    const d = Math.hypot(state.pos.x - (ax - ux * dFinal), state.pos.z - (az - uz * dFinal));
    if (!best || d < best.d) best = { d, hdg, ux, uz, ax, az };
  }
  const gA = groundHeight(best.ax, best.az);
  const L = { af, ...best, vapp, R, dFinal, elev: gA ?? af.elev * settings.exag, elevOk: gA !== null,
    stopAt: af.length - Math.min(300, af.length * 0.15), phase: heli ? 'heli' : 'approach', wps: [],
    far: km(posLonLat(), af) * 1000 > LAND_FAR };
  if (!heli) apLandRoute(L);
  return L;
}
// along (s, positive towards the runway's far end) and across (e, positive right) from the aim point
function apLocal(L, x = state.pos.x, z = state.pos.z) {
  const rx = x - L.ax, rz = z - L.az;
  return { s: rx * L.ux + rz * L.uz, e: rx * -L.uz + rz * L.ux };
}
function apWorld(L, s, e) { return { x: L.ax + L.ux * s - L.uz * e, z: L.az + L.uz * s + L.ux * e }; }
function apLandRoute(L) {
  const { s, e } = apLocal(L);
  const behind = -s - L.dFinal;                          // how far behind the start of the final
  L.wps = [];
  if (behind < 1.5 * L.R || Math.abs(e) > behind) {
    // not lined up behind the runway: first a point out to the side and back, then the final
    const side = Math.abs(e) > 200 ? Math.sign(e) : 1;
    L.wps.push(apWorld(L, -L.dFinal - 2.5 * L.R, side * 2.5 * L.R));
  }
  L.wps.push(apWorld(L, -L.dFinal, 0));
  L.phase = 'approach';
}
function apGoAround(land, why) {
  flash(ed(`Go-around<small>${why} — the autopilot climbs away and tries again</small>`,
      `Durchstarten<small>${L(why)} – der Autopilot steigt weg und versucht es noch einmal</small>`), 4);
  land.phase = 'goaround'; land.goUntil = land.elev + 300 * settings.exag;
}
// plane: returns { want, hT, spdT, maxBank, flare } for the landing, or null when not landing
function apLandPlane(n) {
  if (ap.land.far) return null;            // the normal autopilot flies there (followOrigin() plans the approach)
  const L = ap.land;
  const spd = state.speed;
  if (!L.elevOk) {
    // set up far away, before the terrain there had loaded: take the real height when it is there
    const gA = groundHeight(L.ax, L.az);
    if (gA !== null) { L.elev = gA; L.elevOk = true; }
  }
  const { s, e } = apLocal(L);
  const g = groundHeight(state.pos.x, state.pos.z) ?? L.elev;
  const h = state.pos.y - ac.gear - g;
  const cruiseH = apHeightTarget();
  if (L.phase === 'goaround') {
    if (state.pos.y > L.goUntil - 20) { apLandRoute(L); flash('Autopilot: new approach<small>around and back to the final</small>', 3); }
    return { want: L.hdg, hT: Math.max(L.goUntil, apHeightTarget(150)) + 40, spdT: L.vapp * 1.3, maxBank: 15, climb: true };
  }
  if (L.phase === 'approach') {
    const wp = L.wps[0];
    const dx = wp.x - state.pos.x, dz = wp.z - state.pos.z, dist = Math.hypot(dx, dz);
    const Rnow = Math.max(L.R * 0.7, spd * spd / (G * Math.tan(25 * Math.PI / 180)));
    // the path still to fly: to this point, the rest of the points, the final
    let path = dist;
    for (let i = 1; i < L.wps.length; i++) path += Math.hypot(L.wps[i].x - L.wps[i - 1].x, L.wps[i].z - L.wps[i - 1].z);
    if (L.wps.length === 1 && (dist < Rnow * 1.2 || s > -L.dFinal + Rnow)) L.phase = 'final';
    else if (L.wps.length > 1 && dist < Rnow) L.wps.shift();
    // down a 3° slope towards the final, not below 150 m over the ground, not above the cruise height
    const hT = THREE.MathUtils.clamp(L.elev + ac.gear + (path + L.dFinal) * GLIDE, apHeightTarget(150), Math.max(cruiseH, apHeightTarget(150)));
    const want = (Math.atan2(dx, -dz) * 180 / Math.PI + 360) % 360;
    return { want, hT, spdT: path < 8000 ? Math.min(L.vapp * 1.15, apSpeed()) : apSpeed(), maxBank: 25 };
  }
  if (L.phase === 'final' || L.phase === 'flare') {
    // the centre line: aim at a point ahead on it, closer the nearer the runway
    const look = THREE.MathUtils.clamp(-s * 0.35, 300, 1500) + spd * 4;
    const c = apWorld(L, Math.max(s, -L.dFinal) + look, 0);
    const want = (Math.atan2(c.x - state.pos.x, -(c.z - state.pos.z)) * 180 / Math.PI + 360) % 360;
    const hT = L.elev + ac.gear + Math.max(0, -s) * GLIDE;
    // unstable: too far to the side or too high close in, or still flying over the runway's far half
    if (s > -1500 && s < 0 && Math.abs(e) > 40 + -s * 0.06) { apGoAround(L, 'not lined up with the runway'); return apLandPlane(n); }
    if (s > -1500 && s < 0 && state.pos.y - hT > 25 + -s * 0.03) { apGoAround(L, 'too high on the approach'); return apLandPlane(n); }
    if (s > L.stopAt * 0.45 && h > 2) { apGoAround(L, 'too long, not enough runway left'); return apLandPlane(n); }
    const flareH = 3 + spd * 0.08;
    if (h < flareH) L.phase = 'flare';
    return { want, hT, spdT: L.vapp, maxBank: h < 60 ? 10 : 20, final: true, flare: L.phase === 'flare', h };
  }
  return null;
}
// Take-off: full power along the heading it stands on, lift off at the rotation speed, climb
// straight ahead at about 7° with wings level, and at 150 m (the Cloudwhale: 300 m) and a safe speed it
// hands over to the normal autopilot (and plans the landing, if the destination is an airfield).
function apTakeoff(target) {
  const T = ap.takeoff;
  const hdg = (headingOf(state.q) + 360) % 360;
  state.throttle = 1; state.apBrake = false; state.flaps = 0;
  if (state.onGround) {
    target.yaw = THREE.MathUtils.clamp(wrap180(T.hdg - hdg) / 8, -1, 1);
    target.roll = 0;
    target.pitch = state.speed > ac.rotate * 0.97 ? 0.6 : 0;     // pull at the rotation speed
    T.rolled = true;
    return true;
  }
  const g = groundHeight(state.pos.x, state.pos.z);
  const agl = g === null ? 999 : state.pos.y - ac.gear - g;
  const spd = state.speed;
  // a little bank to hold the heading, none close to the ground
  target.roll = THREE.MathUtils.clamp(wrap180(T.hdg - hdg) * 1.2, agl < 30 ? 0 : -10, agl < 30 ? 0 : 10) / 60;
  target.yaw = 0;
  const climbDeg = spd < ac.stall * 1.15 ? 1 : spd < ac.stall * 1.3 ? 4 : 7;
  const fwd = new V(0, 0, -1).applyQuaternion(state.q);
  const gamma = Math.asin(THREE.MathUtils.clamp(fwd.y, -1, 1));
  target.pitch = THREE.MathUtils.clamp((climbDeg * Math.PI / 180 - gamma) * 2.5 / ac.rates.pitch, -0.7, 0.7);
  if (agl > (ac.big ? 300 : 150) * settings.exag && spd > ac.stall * 1.3) {
    ap.takeoff = null;
    ap.land = ap.dest?.airfield ? apLandSetup() : null;
    flash(ed(`Autopilot: climbing away<small>${ap.dest ? `on to ${ap.dest.name.replace(' — lands', '')}` : `holding ${Math.round(ap.hdg)}°`}</small>`,
      `Autopilot: steigt weg<small>${ap.dest ? `weiter nach: ${destName(ap.dest.name)}` : `hält Kurs ${Math.round(ap.hdg)}°`}</small>`), 3);
  }
  return true;
}
// on the runway after touching down: throttle closed, brakes, hold the centre line, stop
function apRollout(target) {
  const L = ap.land;
  const { e } = apLocal(L);
  const hdg = (headingOf(state.q) + 360) % 360;
  const want = L.hdg - THREE.MathUtils.clamp(e * 2, -10, 10);
  target.yaw = THREE.MathUtils.clamp(wrap180(want - hdg) / 8, -1, 1);
  target.roll = 0; target.pitch = 0;
  state.ctrl.pitch = Math.min(state.ctrl.pitch, 0);       // no pull: it must not lift off again
  state.throttle = 0;
  state.flaps = 1;
  state.apBrake = state.speed > 0.3;
  if (L.phase !== 'rollout') { L.phase = 'rollout'; }
  if (state.speed <= 0.3) {
    ap.on = false; ap.land = null; state.apBrake = false; state.flaps = 0; apShow();
    flash(ed(`Landed at ${L.af.name}<small>stopped on the runway, autopilot off — you have control</small>`,
      `Gelandet: ${L.af.name}<small>steht auf der Piste, Autopilot aus – du steuerst</small>`), 6);
  }
}
function apEngage(on = !ap.on) {
  if (on) {
    if (ac.kind === 'glider' || ac.kind === 'balloon') { flash(ed(`No autopilot in the ${ac.kind}<small>it has no engine to hold height and speed</small>`,
      `Kein Autopilot im ${ac.kind === 'glider' ? 'Segelflugzeug' : 'Ballon'}<small>ohne Motor kann er Höhe und Tempo nicht halten</small>`)); return; }
    if (state.crashed || state.waiting) return;
    if (state.onGround && ac.kind === 'airship') { flash('Autopilot: take off first<small>the airship lifts off by hand</small>'); return; }
    const v = apSel.value;
    ap.round = null; ap.fire = null;
    if (v === 'fire') {
      if (!ac.scoop) { flash('Firefighting round: only with the water bomber<small>choose the Splashbeak, or another destination</small>', 4); return; }
      if (!fires.center) startFires();
      ap.fire = { phase: state.water >= ac.scoop * 0.5 ? 'fire' : 'find', bad: new Set(), tries: 0, at: 0 };
    }
    if (v === 'gifts') {
      if (ac.id !== 'sleigh') { flash("Present round: only with Santa's sleigh<small>choose the sleigh, or another destination</small>", 4); return; }
      if (!targets.left) { flash(ed(`No presents to deliver<small>${targets.list.length ? 'all targets have theirs — "Deliver again" on the map starts over' : `set targets first: menu, ${L('Present targets…')}`}</small>`,
      `Keine Geschenke zu verteilen<small>${targets.list.length ? 'alle Ziele haben ihres – „Nochmal verteilen“ auf der Karte beginnt von vorn' : 'setze zuerst Ziele: Menü, Geschenkziele…'}</small>`), 5); return; }
      ap.round = { i: -1, gift: null, retreat: false, at: 0 };
    }
    ap.dest = v === 'hold' || v === 'gifts' || v === 'fire' ? null : v === 'search' ? ap.lastSearch : v === 'found' ? ap.found : AP_PLACES[Number(v)];
    usedDest();
    if (ap.round) apRound();
    ap.hdg = (headingOf(state.q) + 360) % 360;
    ap.arrived = false;
    // on the ground it takes off first (straight ahead), and only then plans the landing
    ap.takeoff = state.onGround ? { hdg: ap.hdg } : null;
    ap.land = !ap.takeoff && ap.dest?.airfield && ac.kind !== 'airship' ? apLandSetup() : null;
    ap.on = true;
    const n = apNav();
    if (ap.takeoff) {
      flash(ed(`Autopilot: take-off<small>${ac.kind === 'heli' ? 'lifting off' : 'full power straight ahead, it lifts off by itself'}, then ${ap.dest ? `on to ${ap.dest.name.replace(' — lands', '')}` : `holding ${Math.round(ap.hdg)}°`}. Steer to take over.</small>`,
      `Autopilot: Start<small>${ac.kind === 'heli' ? 'hebt ab' : 'voller Schub geradeaus, er hebt von selbst ab'}, dann ${ap.dest ? `weiter nach: ${destName(ap.dest.name)}` : `Kurs ${Math.round(ap.hdg)}° halten`}. Wer lenkt, übernimmt.</small>`), 5);
    } else if (ap.fire) flash(ed(`Autopilot: firefighting<small>${ap.fire.phase === 'fire' ? 'to the nearest fire' : 'it looks for a lake near the fires'}: it skims the water by itself, flies to the fire and drops it, until all are out. Steer to take over.</small>`,
      `Autopilot: Löschrunde<small>${ap.fire.phase === 'fire' ? 'zum nächsten Feuer' : 'er sucht einen See in der Nähe der Feuer'}: Er nimmt selbst Wasser auf, fliegt zum Feuer und wirft es ab, bis alle aus sind. Wer lenkt, übernimmt.</small>`), 5);
    else if (ap.round) flash(ed(`Autopilot: present round<small>${targets.left} target${targets.left > 1 ? 's' : ''}, ${targets.order === 'near' ? 'nearest first' : 'in the order of your list'}: it comes down to about 65 m over the roofs and drops each present by itself. Steer to take over.</small>`,
      `Autopilot: Geschenkrunde<small>${targets.left} ${targets.left > 1 ? 'Ziele' : 'Ziel'}, ${targets.order === 'near' ? 'das nächste zuerst' : 'in der Reihenfolge deiner Liste'}: Er sinkt auf etwa 65 m über den Dächern und wirft jedes Geschenk selbst ab. Wer lenkt, übernimmt.</small>`), 5);
    else flash(ed(`Autopilot on<small>${ap.dest ? `to ${ap.dest.name.replace(' — lands', '')}: ${(n.dist / 1000).toFixed(1)} km, ${Math.round(n.brg)}°` : `holding ${Math.round(ap.hdg)}°`}, ${ap.land ? 'it lands there' : `${ap.agl} m above the ground`}. Steer to take over.</small>`,
      `Autopilot an<small>${ap.dest ? `nach: ${destName(ap.dest.name)}, ${dec(n.dist / 1000)} km, ${Math.round(n.brg)}°` : `hält Kurs ${Math.round(ap.hdg)}°`}, ${ap.land ? 'er landet dort' : `${whole(ap.agl)} m über Grund`}. Wer lenkt, übernimmt.</small>`), 4);
  } else if (ap.on) {
    ap.on = false; ap.land = null; ap.takeoff = null; ap.round = null; ap.fire = null; state.apBrake = false; state.flaps = 0;
    flash('Autopilot off<small>you have control</small>', 2);
  }
  apShow();
}
// The speed it flies at: set in the menu (Autopilot speed), per aircraft, from a safe minimum
// (1.3 × the stall speed) to about the top speed; at first the aircraft's cruise speed.
function apSpeedRange() {
  const r10 = (v) => Math.round(v * 3.6 / 10) * 10;
  if (ac.kind === 'heli') return { min: 30, max: r10(61), def: r10(50) };
  if (ac.kind === 'airship') return { min: 20, max: r10(ac.maxSpeed), def: r10(ac.cruise ?? 20) };
  const min = Math.ceil(ac.stall * 1.3 * 3.6 / 10) * 10;
  const top = Math.sqrt(ac.thrust / ac.drag) * 0.95;                 // where full thrust equals the drag
  const max = Math.max(min + 20, Math.floor(Math.min(top, ac.turnMax ?? top) * 3.6 / 10) * 10);
  return { min, max, def: THREE.MathUtils.clamp(r10(ac.cruise ?? 50), min, max) };
}
const apSpeed = () => Number($('apSpd').value) / 3.6;
function apSpeedShow() {
  const el = $('apSpd'), r = apSpeedRange();
  el.min = r.min; el.max = r.max; el.step = r.max - r.min > 200 ? 10 : 5;
  const saved = Number(localStorage.getItem(`gbfs.apSpd.${ac.id}`));
  el.value = saved >= r.min && saved <= r.max ? saved : r.def;
  $('apSpdVal').textContent = `${el.value} km/h${Number(el.value) === r.def ? ` ${L('(cruise)')}` : ''}`;
}
function apShow() {
  $('apBtn').textContent = L(ap.on ? 'Switch off (Z)' : 'Switch on (Z)');
  $('giftFly').textContent = L(ap.on && ap.round ? 'Stop' : 'Deliver');
  const t = document.querySelector('#tBtns [data-a="autopilot"]');
  if (t) t.classList.toggle('on', ap.on);
  if (!ap.on) ap.ff = 1;
  const ff = `▶▶ ${ap.ff || 1}×`, b = $('ffBtn'), tb = $('tFast');
  b.hidden = !ap.on; b.textContent = `${L('Fast forward (K)')}: ${ap.ff || 1}×`;
  if (tb) { tb.hidden = !ap.on; tb.textContent = ff; tb.classList.toggle('on', ap.ff > 1); document.querySelector('#tBtns [data-a="turbo"]').hidden = ap.on; }      // in the turbo's place
}
// ---- fast forward, while the autopilot flies: the flight is worked out 2, 4 or 8 times per picture, in the usual
// small steps, so that it flies and drops exactly as it does at normal speed. Fast aircraft get less of it, and it
// waits where the map has not loaded yet: the ground there is still unknown.
const FF_STEPS = [1, 2, 4, 8], FF_TOP = 900;       // m/s over the ground
function fastForward() {
  if (!ap.on || state.crashed || state.waiting) { flash('Fast forward: only with the autopilot<small>switch it on first (Z)</small>', 2.5); return; }
  ap.ff = FF_STEPS[(FF_STEPS.indexOf(ap.ff || 1) + 1) % FF_STEPS.length];
  apShow(); flash(ap.ff > 1 ? `▶▶ ${ap.ff}×` : 'Normal speed', 1.2);
}
function flightSteps() {
  if (!ap.on || !(ap.ff > 1)) return 1;
  const v = state.speed, h = headingOf(state.q) * Math.PI / 180, x = Math.sin(h), z = -Math.cos(h);
  for (const d of [0, 400, 1200]) if (groundHeight(state.pos.x + x * d, state.pos.z + z * d) === null) return 1;
  return Math.max(1, Math.min(ap.ff, Math.floor(FF_TOP / Math.max(1, v))));
}
// Called from readControls (planes, airship) instead of the pilot's stick. Returns false when it is off.
// The circle over the destination: the radius chosen in the menu, but never tighter than the aircraft
// can fly it at this speed
const apTightest = () => (ac.kind === 'airship' ? 400 : state.speed ** 2 / (G * Math.tan((ac.big ? 18 : 22) * Math.PI / 180)));
const apCircle = () => Math.max(ap.radius || (ac.kind === 'airship' ? 400 : 800), apTightest());
function apControls(target) {
  if (!ap.on) return false;
  if (ap.takeoff && !state.crashed) return apTakeoff(target);
  if (state.onGround && ap.land && !state.crashed) { apRollout(target); return true; }
  // skimming, it may touch the water: that is fine, it flies on
  if (state.onGround && ap.fire && !state.crashed && state.speed > 25 && ['final', 'skim', 'climb'].includes(ap.fire.phase)) return apFlyFire(target, apNav(), apFire(apNav()));
  if (state.onGround || state.crashed) { ap.on = false; ap.land = null; ap.fire = null; state.apBrake = false; state.flaps = 0; apShow(); return false; }
  if (ap.round) apRound();
  const n = apNav();
  if (ap.fire) return apFlyFire(target, n, apFire(n));
  let want = n.want;
  const spd = state.speed;
  const land = ap.land && ac.kind !== 'airship' ? apLandPlane(n) : null;
  if (land) return apFlyLanding(target, n, land);
  if (ap.dest && !ap.round && !ap.land?.far) {
    const R = apCircle(), tight = apTightest();
    if (!ap.arrived && n.dist < R + Math.max(240, tight)) {
      ap.arrived = true;
      flash(ed(`Over ${ap.dest.name}<small>the autopilot circles here, ${(R / 1000).toFixed(1)} km around it${ap.radius && R > ap.radius * 1.05 ? ' (as tight as it can turn at this speed)' : ''} — steer to take over</small>`,
      `Über: ${destName(ap.dest.name)}<small>der Autopilot kreist hier mit ${dec(R / 1000)} km Radius${ap.radius && R > ap.radius * 1.05 ? ' (enger geht es bei diesem Tempo nicht)' : ''} – wer lenkt, übernimmt</small>`), 5);
    }
    // circling: keep the destination on the right, pulled in or pushed out to the circle
    // (the last part is the bank that keeps it on the circle: without it, it would fly a wider one)
    if (ap.arrived) {
      const hold = ac.kind === 'airship' ? 25 * spd / (R * 0.14 * THREE.MathUtils.clamp(spd / 8, 0.25, 1)) : Math.atan(spd * spd / (G * R)) * 180 / Math.PI / 1.2;
      want = n.brg - 90 + hold + THREE.MathUtils.clamp((n.dist - R) / Math.min(R, Math.max(2000, spd * 40)) * 60, -40, 40);
    }
  }
  const err = wrap180(want - n.hdg);
  const hT = ap.round ? apRoundHeight(n) : apHeightTarget();
  if (ac.kind === 'airship') {
    target.roll = THREE.MathUtils.clamp(err / 25, -1, 1);
    target.pitch = THREE.MathUtils.clamp((hT - state.pos.y) * 0.03, -1, 1);
    state.throttle = THREE.MathUtils.clamp(apSpeed() / ac.maxSpeed, 0, 1);
    return true;
  }
  const maxBank = ac.big ? 20 : 25;
  target.roll = THREE.MathUtils.clamp(err * 1.2, -maxBank, maxBank) / 60;    // bank-angle steering, 60° = 1
  // pitch: fly the climb or descent that gets to the height, gently
  const vsT = THREE.MathUtils.clamp((hT - state.pos.y) * 0.08, -6, ac.big ? 10 : 7);
  const fwd = new V(0, 0, -1).applyQuaternion(state.q);
  const gamma = Math.asin(THREE.MathUtils.clamp(fwd.y, -1, 1));
  const gammaT = Math.asin(THREE.MathUtils.clamp(vsT / Math.max(spd, 10), -0.3, 0.3));
  target.pitch = THREE.MathUtils.clamp((gammaT - gamma) * 2.5 / ac.rates.pitch, -0.7, 0.7);
  // speed: the cruise speed, more throttle in a climb
  // the throttle that holds this speed (drag and climb against thrust), plus a little for the difference
  const spdT = ap.round && n.dist < 2500 ? Math.max(ac.stall * 2.2, 20) : apSpeed();     // slow over the roofs
  const need = (ac.drag * spdT * spdT + G * fwd.y) / ac.thrust + (spdT - spd) * 0.06;
  state.throttle = THREE.MathUtils.clamp(state.throttle + (need - state.throttle) * (1 - Math.exp(-state.dt * 1.5)), 0.02, 1);
  return true;
}
function apFlyLanding(target, n, land) {
  const spd = state.speed;
  const err = wrap180(land.want - n.hdg);
  target.roll = THREE.MathUtils.clamp(err * 1.2, -land.maxBank, land.maxBank) / 60;
  let vsT;
  if (land.flare) vsT = -THREE.MathUtils.clamp(land.h * 0.3, 0.8, spd * GLIDE);      // round out
  else if (land.final) vsT = THREE.MathUtils.clamp(-spd * GLIDE + (land.hT - state.pos.y) * 0.15, -spd * GLIDE * 2.2, 3);
  else vsT = THREE.MathUtils.clamp((land.hT - state.pos.y) * 0.08, -6, ac.big ? 10 : 7);
  const fwd = new V(0, 0, -1).applyQuaternion(state.q);
  const gamma = Math.asin(THREE.MathUtils.clamp(fwd.y, -1, 1));
  const gammaT = Math.asin(THREE.MathUtils.clamp(vsT / Math.max(spd, 10), -0.3, 0.3));
  target.pitch = THREE.MathUtils.clamp((gammaT - gamma) * (land.flare ? 4 : 2.5) / ac.rates.pitch, -0.7, 0.7);
  // speed: throttle, and flaps (more drag) when it is still too fast
  if (land.flare) state.throttle = 0;
  else state.throttle = THREE.MathUtils.clamp(state.throttle + (land.spdT - spd) * 0.12 * state.dt, 0, 1);
  state.flaps = land.climb ? 0.3 : THREE.MathUtils.clamp(state.flaps + ((land.final ? 0.6 : 0) + (spd - land.spdT) * 0.15 - state.flaps) * state.dt, 0, 1);
  return true;
}
// ---- the present round (Santa's sleigh): every target in turn, nearest first or in
// the order of the list. Near one it comes down
// to about 65 m over the roofs and slows down; it drops the present when it would land on the target
// (the same fall the ring shows). A miss, or a target it is not lined up for: it flies on 700 m,
// turns and comes in again.
function apRound() {
  const r = ap.round, now = flightNow();
  if (r.gift) {                          // the present is falling: wait for it
    if (!r.gift.landed && gifts.list.includes(r.gift)) return;
    r.gift = null;
    if (!targets.list[r.i]?.done) apRetreat('Missed — coming round again');
  }
  let t = targets.list[r.i];
  if (!t || t.done) {
    const nx = targets.next(state.pos.x, state.pos.z);
    if (!nx) {
      const last = targets.list[r.i] || targets.list[0];
      ap.round = null;
      ap.dest = last ? { name: 'the last target', lat: last.lat, lon: last.lon } : null;
      ap.arrived = true;            // it circles there, without another message
      apShow();
      flash('All presents delivered! 🎅<small>the autopilot climbs and circles here — steer to take over</small>', 6);
      return;
    }
    r.i = nx.i; t = targets.list[r.i]; r.retreat = false;
  }
  const d = Math.hypot(t.x - state.pos.x, t.z - state.pos.z);
  if (r.retreat) {
    if (d > 700) r.retreat = false;
    else { ap.dest = null; return; }    // straight on (ap.hdg) until far enough to turn and line up
  }
  ap.dest = { name: `present target ${r.i + 1}`, lat: t.lat, lon: t.lon };
  if (d > 400 || now - r.at < 100) return;
  r.at = now;
  const p = giftImpact();
  if (!p) return;
  const e = Math.hypot(p.x - t.x, p.z - t.z);
  if (e < 7) { dropPresent(); r.gift = gifts.list.at(-1); return; }
  const fwd = new V(0, 0, -1).applyQuaternion(state.q);
  const along = (t.x - p.x) * fwd.x + (t.z - p.z) * fwd.z;
  if (along < -5 && e < 250) apRetreat('Not lined up — coming round again');
}
function apRetreat(text) {
  ap.round.retreat = true;
  ap.hdg = (headingOf(state.q) + 360) % 360;
  ap.dest = null;
  flash(`${L(text)}<small>${destName(`present target ${ap.round.i + 1}`)}</small>`, 2.5);
}
// height on the round: about 65 m over the ground just ahead near a target, else the usual height (at most 300 m)
function apRoundHeight(n) {
  if (n.dist > 2500) return apHeightTarget(Math.min(ap.agl, 300));
  const fwd = new V(0, 0, -1).applyQuaternion(headingQuat(headingOf(state.q)));
  let top = -Infinity;
  for (let d = 0; d <= 600; d += 100) {
    const g = groundHeight(state.pos.x + fwd.x * d, state.pos.z + fwd.z * d);
    if (g !== null) top = Math.max(top, g);
  }
  return (top === -Infinity ? state.pos.y : top) + 65 * settings.exag;
}
// where a present dropped now would land
function giftImpact() {
  const { pos, vel } = giftStart();
  for (let i = 0; i < 1200; i++) {
    giftStep(pos, vel, 0.05);
    const f = giftFloor(pos.x, pos.z);
    if (!f.known) return null;
    if (pos.y <= f.y + 0.22) return pos;
  }
  return null;
}

// ---- the firefighting round (Splashbeak): it looks for water near the fires that it can skim — a
// straight run of 500 m (about 12 seconds of scooping), with room to come down to it and to climb away after — flies the approach,
// skims just over the water until the tank is full, climbs away, flies to the nearest fire and opens the
// doors when the water will land on it. Then the next run on the water, until every fire is out.
const FIRE_RUN = 500, FIRE_APP = 2500, FIRE_SPD = 42;
const SLOPE_DN = Math.tan(5 * Math.PI / 180), SLOPE_UP = Math.tan(7 * Math.PI / 180);
const FIRE_PHASE = { find: 'looking for water', lake: 'to the water', final: 'approach to the water', skim: 'scooping',
  climb: 'climbing away', fire: 'to the fire', after: 'water away', wait: 'all fires out', none: 'no water found' };
// points every 200 m up to 12 km around the fires, nearest first
const FIRE_GRID = (() => {
  const a = [];
  for (let i = -12000; i <= 12000; i += 200) for (let j = -12000; j <= 12000; j += 200) if (i * i + j * j <= 144e6) a.push([i, j]);
  return a.sort((p, q) => p[0] * p[0] + p[1] * p[1] - q[0] * q[0] - q[1] * q[1]);
})();
const lakes = { key: '', runs: [], search: null };     // the runs found around these fires, kept for the next rounds
function wll(x, z) { const p = worldToTile(x, z), ll = tileToLonLat(p.x, p.y, Z); ll.lon = wrapLon(ll.lon); return ll; }
const wet13 = (x, z) => { const ll = wll(x, z); return waterAt(ll.lon, ll.lat, 13); };
const wet15 = (x, z) => { const ll = wll(x, z); return waterAt(ll.lon, ll.lat, 15); };
// a bit more each frame: which points are water (the map tiles load as it goes), then the runs from them
function lakeSearch() {
  const c = fires.center, now = performance.now();
  const key = `${Math.round(c.x)}/${Math.round(c.z)}`;
  if (lakes.key !== key) { lakes.key = key; lakes.runs = []; lakes.search = { i: 0, k: 0, retry: [], wet: [], later: [], t0: now, rt: 0, done: false }; }
  const S = lakes.search;
  if (S.done) return true;
  let budget = 1500;
  while (S.i < FIRE_GRID.length && budget-- > 0) {
    const x = c.x + FIRE_GRID[S.i][0], z = c.z + FIRE_GRID[S.i][1]; S.i++;
    const w = wet13(x, z);
    if (w === null) S.retry.push([x, z]); else if (w) S.wet.push([x, z]);
  }
  if (S.i < FIRE_GRID.length) return false;
  if (S.retry.length) {                       // tiles still loading: ask again, for up to 20 seconds
    if (now - S.rt < 300) return false;
    S.rt = now;
    const r = S.retry; S.retry = [];
    for (const [x, z] of r) { const w = wet13(x, z); if (w === null) S.retry.push([x, z]); else if (w) S.wet.push([x, z]); }
    if (S.retry.length && now - S.t0 < 20000) return false;
  }
  // the runs, on the finer map (z 15): a point whose tiles are still loading is tried again later
  for (budget = 30; S.k < S.wet.length && budget-- > 0; S.k++) {
    const [x, z] = S.wet[S.k];
    let wait = false;
    for (let h = 0; h < 360; h += 15) {
      const r = fireRun(x, z, h);
      if (r === 'wait') wait = true; else if (r) lakes.runs.push(r);
    }
    if (wait) S.later.push([x, z]);
  }
  if (S.k < S.wet.length) return false;
  if (S.later.length && now - S.t0 < 40000) {
    if (now - S.rt < 500) return false;
    S.rt = now; S.wet = S.later; S.later = []; S.k = 0;
    return false;
  }
  S.done = true;
  return true;
}
// a run starting at (x, z) heading h: water all the way, a flat surface, and clear ground under a 5°
// slope down to it and a 7° slope up after it
function fireRun(x, z, h, why = null) {
  const no = (r) => { if (why) why.r = r; return null; };
  const a = h * Math.PI / 180, ux = Math.sin(a), uz = -Math.cos(a);
  // water along it: a label or a line drawn over the lake may leave a short gap
  let dry = 0, gap = 0;
  for (let s = 0; s <= FIRE_RUN; s += 25) {
    const w = wet15(x + ux * s, z + uz * s);
    if (w === null) return 'wait';
    if (w) { gap = 0; continue; }
    dry++; gap++;
    if (gap > 2 || dry > 3 || s === 0) return no('water ' + s);
  }
  let lo = Infinity, hi = -Infinity;
  for (let s = 0; s <= FIRE_RUN; s += 100) {
    const g = groundHeight(x + ux * s, z + uz * s);
    if (g === null) return no('no height');
    lo = Math.min(lo, g); hi = Math.max(hi, g);
  }
  if (hi - lo > 8 * settings.exag) return no('not flat ' + Math.round(hi - lo));
  for (let d = 250; d <= FIRE_APP; d += 100) {
    const g = groundHeight(x - ux * d, z - uz * d);
    if (g === null || g > lo + (3 + d * SLOPE_DN - 8) * settings.exag) return no(`approach ${d} m: ${Math.round(g - lo)} m`);
  }
  for (let d = 0; d <= 3000; d += 100) {
    const g = groundHeight(x + ux * (FIRE_RUN + d), z + uz * (FIRE_RUN + d));
    if (g === null || g > lo + (25 + d * SLOPE_UP) * settings.exag) return no(`climb ${d} m: ${Math.round(g - lo)} m`);
  }
  return { x, z, ux, uz, hdg: h, elev: lo };
}
// the run to fly: the shortest way there and from it to the nearest fire
function pickRun(F) {
  const f = fires.nearest(state.pos.x, state.pos.z);
  let best = null, bs = Infinity;
  for (const r of lakes.runs) {
    if (F.bad.has(r)) continue;
    const ax = r.x - r.ux * FIRE_APP, az = r.z - r.uz * FIRE_APP;
    const ex = r.x + r.ux * FIRE_RUN, ez = r.z + r.uz * FIRE_RUN;
    const sc = Math.hypot(ax - state.pos.x, az - state.pos.z) + (f ? Math.hypot(f.x - ex, f.z - ez) : 0);
    if (sc < bs) { bs = sc; best = r; }
  }
  return best;
}
function fireLakeSetup(F, r) {
  F.run = r; F.tries = 0;
  F.L = { ax: r.x, az: r.z, ux: r.ux, uz: r.uz, hdg: r.hdg, elev: r.elev, dFinal: FIRE_APP,
    R: Math.max(600, 45 * 45 / (G * Math.tan(25 * Math.PI / 180))), wps: [] };
  apLandRoute(F.L);
  F.phase = 'lake';
}
// where water dropped now would land (the first of the 14 parcels)
function waterImpact() {
  const { pos, vel } = giftStart();
  pos.y -= 1.5;
  for (let i = 0; i < 1500; i++) {
    waterStep(pos, vel, 0.05);
    const f = giftFloor(pos.x, pos.z);
    if (!f.known) return null;
    if (pos.y <= f.y + 1) return pos;
  }
  return null;
}
const bearingTo = (x, z) => (Math.atan2(x - state.pos.x, -(z - state.pos.z)) * 180 / Math.PI + 360) % 360;
function groundAhead(from, to) {
  const fwd = new V(0, 0, -1).applyQuaternion(headingQuat(headingOf(state.q)));
  let top = -Infinity;
  for (let d = from; d <= to; d += 100) {
    const g = groundHeight(state.pos.x + fwd.x * d, state.pos.z + fwd.z * d);
    if (g !== null) top = Math.max(top, g);
  }
  return top === -Infinity ? state.pos.y - 100 : top;
}
// returns what to fly: { want, hT, spdT, maxBank, vs (optional, m/s) }
function apFire(n) {
  const F = ap.fire, now = flightNow(), spd = state.speed;
  const cruiseH = apHeightTarget(Math.min(ap.agl, 300));
  const g0 = groundHeight(state.pos.x, state.pos.z);
  const agl = g0 === null ? 999 : state.pos.y - ac.gear - g0;
  const fx = (k) => { F.phase = k; F.at = now; };
  if (!fires.burning && ['find', 'lake', 'final', 'fire', 'none'].includes(F.phase)) {
    fx('wait');
    flash('All fires are out! 🚒<small>the autopilot circles here — new fires start in 30 seconds, and it goes on</small>', 6);
  }
  if (F.phase === 'wait') {
    if (fires.burning) fx(state.water > 2000 ? 'fire' : 'find');
    else {
      const c = fires.center, d = Math.hypot(c.x - state.pos.x, c.z - state.pos.z);
      return { want: bearingTo(c.x, c.z) - 90 + THREE.MathUtils.clamp((d - 1500) / 1500 * 60, -40, 40), hT: cruiseH, spdT: apSpeed(), maxBank: 25 };
    }
  }
  const nf = fires.nearest(state.pos.x, state.pos.z);
  const toCenter = { want: bearingTo(fires.center.x, fires.center.z), hT: cruiseH, spdT: apSpeed(), maxBank: 25 };
  if (F.phase === 'find') {
    if (state.water >= ac.scoop * 0.5) { fx('fire'); return apFire(n); }
    if (!lakeSearch()) return toCenter;
    const r = pickRun(F);
    if (!r) {
      fx('none');
      flash('No water to scoop from<small>no lake or river near the fires has 500 m of straight water with room to fly down to it — skim one by hand</small>', 6);
      return toCenter;
    }
    fireLakeSetup(F, r);
    const d = Math.hypot(r.x - state.pos.x, r.z - state.pos.z);
    flash(ed(`Autopilot: to the water<small>${(d / 1000).toFixed(1)} km — it comes down to the water heading ${String(r.hdg).padStart(3, '0')}° and skims it</small>`,
      `Autopilot: zum Wasser<small>${dec(d / 1000)} km – er sinkt mit Kurs ${String(r.hdg).padStart(3, '0')}° zum Wasser und streift es</small>`), 4);
  }
  if (F.phase === 'none') { if (now - F.at > 30000) fx('find'); return toCenter; }
  const L = F.L;
  if (F.phase === 'lake') {
    const wp = L.wps[0], { s } = apLocal(L);
    const dist = Math.hypot(wp.x - state.pos.x, wp.z - state.pos.z);
    const Rnow = Math.max(L.R * 0.7, spd * spd / (G * Math.tan(25 * Math.PI / 180)));
    let path = dist;
    for (let i = 1; i < L.wps.length; i++) path += Math.hypot(L.wps[i].x - L.wps[i - 1].x, L.wps[i].z - L.wps[i - 1].z);
    if (L.wps.length === 1 && (dist < Rnow * 1.2 || s > -L.dFinal + Rnow)) fx('final');
    else {
      if (L.wps.length > 1 && dist < Rnow) L.wps.shift();
      const safe = apHeightTarget(150);
      const hT = THREE.MathUtils.clamp(L.elev + ac.gear + 3 + (path + L.dFinal) * SLOPE_DN, safe, Math.max(cruiseH, safe));
      return { want: bearingTo(wp.x, wp.z), hT, spdT: path < 6000 ? Math.min(45, apSpeed()) : apSpeed(), maxBank: 25, flaps: path < 6000 };
    }
  }
  if (F.phase === 'final') {
    const { s, e } = apLocal(L);
    const look = THREE.MathUtils.clamp(-s * 0.35, 200, 1200) + spd * 3;
    const c = apWorld(L, Math.max(s, -L.dFinal) + look, 0);
    let hT = L.elev + ac.gear + 3 + Math.max(0, -s) * SLOPE_DN * settings.exag;
    if (s < -150) hT = Math.max(hT, groundAhead(0, 300) + ac.gear + 8);
    const off = s > -1200 && s < 0 && Math.abs(e) > 40 + -s * 0.06;
    const high = s > -1000 && s < 0 && state.pos.y - hT > 30 + -s * 0.03;
    if (off || high) {
      F.tries++;
      if (F.tries >= 3) { F.bad.add(F.run); F.next = 'find'; flash('Giving up on this water<small>three approaches did not work — it looks for another stretch</small>', 4); }
      else { F.next = 'lake'; flash(ed(`Going round again<small>${off ? 'not lined up with the water' : 'too high on the approach'}</small>`,
      `Noch eine Runde<small>${off ? 'nicht auf das Wasser ausgerichtet' : 'zu hoch im Anflug'}</small>`), 3); }
      F.climbHdg = L.hdg; fx('climb');
      return apFire(n);
    }
    if (s >= -30) { fx('skim'); F.skim0 = state.water; }
    else return { want: bearingTo(c.x, c.z), hT, spdT: FIRE_SPD, maxBank: s > -800 ? 12 : 22, flaps: true,
      vs: THREE.MathUtils.clamp(-spd * SLOPE_DN + (hT - state.pos.y) * 0.15, -8, 3) };
  }
  if (F.phase === 'skim') {
    const { s } = apLocal(L);
    const c = apWorld(L, s + 150 + spd * 2, 0);
    const full = state.water >= ac.scoop - 1;
    if (full || s > FIRE_RUN + 100) {
      F.next = state.water > 2500 ? 'fire' : 'find';
      if (F.next === 'find' && state.water - F.skim0 < 500) F.bad.add(F.run);       // nothing came in: not this one again
      F.climbHdg = L.hdg; fx('climb');
      if (!full) flash(ed(`Out of water to skim<small>${Math.round(state.water).toLocaleString()} litres — ${F.next === 'fire' ? 'off to the fire' : 'it comes round for more'}</small>`,
      `Das Wasser ist zu Ende<small>${whole(state.water)} Liter – ${F.next === 'fire' ? 'auf zum Feuer' : 'er dreht um und holt mehr'}</small>`), 3);
    } else {
      const hT = (g0 ?? L.elev) + ac.gear + 1.2;
      return { want: bearingTo(c.x, c.z), hT, spdT: FIRE_SPD, maxBank: 6, vs: THREE.MathUtils.clamp((hT - state.pos.y) * 0.5, -1.5, 2) };
    }
  }
  if (F.phase === 'climb') {
    if (agl > 120 * settings.exag && spd > ac.stall * 1.25) {
      if (F.next === 'lake') { apLandRoute(L); fx('lake'); } else fx(F.next);
      return apFire(n);
    }
    return { want: F.climbHdg, hT: state.pos.y + 200, spdT: 45, maxBank: agl < 40 ? 3 : 15, vs: spd < ac.stall * 1.2 ? 1 : 11 };
  }
  if (F.phase === 'after') {
    if (now - F.at > 4000) fx(state.water > 2000 ? 'fire' : 'find');
    return { want: F.climbHdg, hT: groundAhead(0, 1500) + 120 * settings.exag, spdT: 48, maxBank: 10, vs: 6 };
  }
  if (F.phase === 'fire') {
    if (state.water < 200) { fx('find'); return apFire(n); }
    if (!nf) return toCenter;
    const d = nf.dist;
    if (F.retreat) {
      if (d > 1200) F.retreat = false;
      else return { want: F.climbHdg, hT: groundAhead(0, 1500) + 80 * settings.exag, spdT: 48, maxBank: 15 };
    }
    const near = d < 2500;
    const hT = near ? groundAhead(0, 600) + 55 * settings.exag : cruiseH;
    const out = { want: bearingTo(nf.x, nf.z), hT, spdT: near ? 45 : apSpeed(), maxBank: 25 };
    if (d < 800 && now - (F.chk || 0) > 100) {
      F.chk = now;
      const p = waterImpact();
      if (p) {
        // the middle of the stream lands about 0.65 s of flight further on
        const fw = new V(0, 0, -1).applyQuaternion(state.q); fw.y = 0; fw.normalize();
        const cx = p.x + fw.x * spd * 0.65, cz = p.z + fw.z * spd * 0.65;
        const along = (nf.x - cx) * fw.x + (nf.z - cz) * fw.z, across = Math.abs((nf.x - cx) * -fw.z + (nf.z - cz) * fw.x);
        if (along < 6 && along > -25 && across < nf.fire.r * 0.6 + 6) {
          dropWater(); F.climbHdg = (headingOf(state.q) + 360) % 360; fx('after');
        } else if (along < -25 && d < 400) {
          F.retreat = true; F.climbHdg = (headingOf(state.q) + 360) % 360;
          flash('Not lined up — coming round again<small>to the fire</small>', 2.5);
        }
      }
    }
    return out;
  }
  return toCenter;
}
function apFlyFire(target, n, g) {
  const spd = state.speed;
  const err = wrap180(g.want - n.hdg);
  target.roll = THREE.MathUtils.clamp(err * 1.2, -g.maxBank, g.maxBank) / 60;
  const vsT = g.vs ?? THREE.MathUtils.clamp((g.hT - state.pos.y) * 0.08, -6, 8);
  const fwd = new V(0, 0, -1).applyQuaternion(state.q);
  const gamma = Math.asin(THREE.MathUtils.clamp(fwd.y, -1, 1));
  const gammaT = Math.asin(THREE.MathUtils.clamp(vsT / Math.max(spd, 10), -0.3, 0.3));
  target.pitch = THREE.MathUtils.clamp((gammaT - gamma) * 2.5 / ac.rates.pitch, -0.7, 0.7);
  const need = (ac.drag * g.spdT * g.spdT + G * fwd.y) / ac.thrust + (g.spdT - spd) * 0.08 + (state.scooping ? 1.5 / ac.thrust : 0);
  state.throttle = THREE.MathUtils.clamp(state.throttle + (need - state.throttle) * (1 - Math.exp(-state.dt * 2)), 0.02, 1);
  // coming down to the water too fast: flaps for drag (as on a landing approach)
  state.flaps = g.flaps ? THREE.MathUtils.clamp(state.flaps + ((spd - g.spdT) * 0.15 - state.flaps) * state.dt, 0, 1) : 0;
  return true;
}

// The helicopter: like easy mode, with the speed, turn and climb set by the autopilot.
function apHeli() {
  if (!ap.on) return null;
  if (state.crashed) { ap.on = false; apShow(); return null; }
  const n = apNav();
  const cruise = apSpeed();
  let speed = cruise, want = n.want;
  if (ap.takeoff) {
    // straight up to 25 m, then on its way
    const g = groundHeight(state.pos.x, state.pos.z);
    if (g !== null && state.pos.y - ac.gear - g < 25 * settings.exag) return { speed: 0, turn: 0, climb: 3 };
    ap.takeoff = null;
    ap.land = ap.dest?.airfield ? apLandSetup() : null;
  }
  if (ap.land && !ap.land.far) {
    // to the middle of the runway, stop over it and let down onto it
    const L = ap.land;
    if (state.onGround) {
      ap.on = false; ap.land = null; state.heliTarget = 0; state.throttle = 0.5; apShow();
      flash(ed(`Landed at ${L.af.name}<small>autopilot off — raise the collective to lift off</small>`,
      `Gelandet: ${L.af.name}<small>Autopilot aus – zum Abheben den Pitch erhöhen</small>`), 6);
      return null;
    }
    const cx = L.ax + L.ux * (L.af.length / 2 - Math.min(300, L.af.length * 0.15)), cz = L.az + L.uz * (L.af.length / 2 - Math.min(300, L.af.length * 0.15));
    const dx = cx - state.pos.x, dz = cz - state.pos.z, dist = Math.hypot(dx, dz);
    if (L.phase === 'heli' && dist < 25 && speedNow() < 3) { L.phase = 'down'; flash('Over the runway<small>the autopilot lets down onto it</small>', 3); }
    const brg = (Math.atan2(dx, -dz) * 180 / Math.PI + 360) % 360;
    if (L.phase === 'down') return { speed: 0, turn: THREE.MathUtils.clamp(wrap180(L.hdg - n.hdg) / 30, -1, 1), climb: state.pos.y - L.elev > 60 * settings.exag ? -6 : -3 };
    speed = Math.min(cruise, Math.sqrt(2 * 1.2 * Math.max(0, dist - 8)));
    // down to 60 m on the way in, on a gentle slope
    const hT = Math.max(apHeightTarget(60), Math.min(apHeightTarget(), L.elev + 60 * settings.exag + dist * 0.12));
    const climb = THREE.MathUtils.clamp((hT - state.pos.y) * 0.15, -6, 5);
    return { speed, turn: THREE.MathUtils.clamp(wrap180((dist < 20 ? L.hdg : brg) - n.hdg) / 30, -1, 1), climb };
  }
  if (ap.dest) {
    // slow down like braking at 1.2 m/s², to stop right over it
    speed = Math.min(cruise, Math.sqrt(2 * 1.2 * Math.max(0, n.dist - 30)));
    if (n.dist < 60 && speedNow() < 4) {
      // there: it hovers and gives you back the controls
      ap.on = false; ap.arrived = true; state.heliTarget = 0; state.throttle = 0.5; apShow();
      flash(ed(`Over ${ap.dest.name}<small>hovering, autopilot off — lower the collective to land</small>`,
      `Über: ${destName(ap.dest.name)}<small>er schwebt, Autopilot aus – zum Landen den Pitch senken</small>`), 6);
      return null;
    }
  }
  const err = wrap180(want - n.hdg);
  const climb = THREE.MathUtils.clamp((apHeightTarget() - state.pos.y) * 0.15, -4, 5);
  return { speed, turn: THREE.MathUtils.clamp(err / 30, -1, 1), climb };
}

let keysSteer = false;          // the arrow keys steered last: an idle controller must not roll the plane level again
function readControls(dt) {
  const c = state.ctrl;
  const target = {
    pitch: (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) - (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0),
    roll: (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0),
    yaw: (keys.has('KeyE') ? 1 : 0) - (keys.has('KeyQ') ? 1 : 0),
  };
  // analog inputs: the phone's tilt and a game controller (gamepad.js)
  const keyRoll = target.roll !== 0;
  let analogRoll = null;
  if (mobile.tilt.enabled) {
    target.pitch = THREE.MathUtils.clamp(target.pitch + mobile.tilt.pitch, -1, 1);
    analogRoll = mobile.tilt.roll;
  }
  if (mobile.stick.active) {                // the on-screen joystick
    target.pitch = THREE.MathUtils.clamp(target.pitch + mobile.stick.pitch, -1, 1);
    analogRoll = analogRoll === null || Math.abs(mobile.stick.roll) > Math.abs(analogRoll) ? mobile.stick.roll : analogRoll;
  }
  const pad = padInput;
  if (pad) {
    target.pitch = THREE.MathUtils.clamp(target.pitch + pad.pitch, -1, 1);
    target.yaw = THREE.MathUtils.clamp(target.yaw + pad.yaw, -1, 1);
    // a controller steers (also back to level) until the keys do, and again once its stick is moved; the larger of stick and tilt wins
    if (Math.abs(pad.roll) > 0.08) keysSteer = false;
    if (keyRoll) keysSteer = true;
    if (!keysSteer) analogRoll = analogRoll === null || Math.abs(pad.roll) > Math.abs(analogRoll) ? pad.roll : analogRoll;
    // the helicopter in easy mode: the triggers are climb and sink, released it holds the height
    if (ac.kind === 'heli' && settings.heliEasy) {
      if (Math.abs(pad.throttle) > 0.03) { state.throttle = 0.5 + 0.5 * pad.throttle; state.heliPadThr = true; }
      else if (state.heliPadThr) { state.throttle = 0.5; state.heliPadThr = false; }     // released; an idle controller leaves keys and touch alone
    }
    else state.throttle = THREE.MathUtils.clamp(state.throttle + pad.throttle * dt * 0.6, 0, 1);
  }
  if (analogRoll !== null && !keyRoll) target.roll = analogRoll;
  if (settings.invert) target.pitch = -target.pitch;
  // the autopilot flies unless you steer: then it switches off and you have control
  if (ap.on && (Math.abs(target.pitch) > 0.35 || Math.abs(target.roll) > 0.35 || Math.abs(target.yaw) > 0.35)) apEngage(false);
  const auto = ac.kind !== 'heli' && apControls(target);
  if (auto) analogRoll = target.roll;
  const k = 1 - Math.exp(-dt * 6);
  c.pitch += (target.pitch - c.pitch) * k;
  c.roll += (target.roll - c.roll) * k;
  c.yaw += (target.yaw - c.yaw) * k;
  // In "bank angle" steering the tilt (or stick) says how far to bank, not how fast to roll.
  c.bank = auto || (analogRoll !== null && !keyRoll && settings.steer === 'bank');
  if (!auto) throttleKeys(dt);
  return c;
}

function stepFlight(dt) {
  state.dt = dt; state.clock = (state.clock || 0) + dt * 1000;
  const c = readControls(dt);
  stepJumpers(dt);
  stepPresents(dt);
  stepWater(dt);
  stepSystems(dt);
  if (ac.kind === 'balloon') return stepBalloon(dt, c);
  if (ac.kind === 'airship') return stepAirship(dt, c);
  if (ac.kind === 'heli') return stepHeli(dt, c);
  if (state.onGround) { stepGround(dt); return; }

  const eff = THREE.MathUtils.clamp(state.speed / (ac.stall * 2.15), 0.25, 1.1);
  let roll = c.roll;
  if (c.bank) {
    // bank angle steering: up to 60° of bank, the plane rolls towards it and holds it
    const r0 = new V(1, 0, 0).applyQuaternion(state.q);
    const bank = -Math.asin(THREE.MathUtils.clamp(r0.y, -1, 1));
    roll = THREE.MathUtils.clamp((c.roll * 60 * Math.PI / 180 - bank) / (16 * Math.PI / 180), -1, 1);
  }
  // local rotations: pitch about X, roll about Z, yaw about Y
  tmpQ.setFromAxisAngle(AX, c.pitch * ac.rates.pitch * eff * dt); state.q.multiply(tmpQ);
  tmpQ.setFromAxisAngle(AZ, -roll * ac.rates.roll * eff * dt); state.q.multiply(tmpQ);
  tmpQ.setFromAxisAngle(AY, -c.yaw * ac.rates.yaw * eff * dt); state.q.multiply(tmpQ);
  if (ac.unstable) {
    // Aunt Clara's front wing: a pitch that grows by itself unless you correct it, and gusts
    const f0 = new V(0, 0, -1).applyQuaternion(state.q), t = performance.now() / 1000;
    const gust = Math.sin(t * 0.7) * 0.6 + Math.sin(t * 1.9 + 1) * 0.4, gustR = Math.sin(t * 0.5 + 2) * 0.5 + Math.sin(t * 1.3) * 0.5;
    tmpQ.setFromAxisAngle(AX, (Math.asin(THREE.MathUtils.clamp(f0.y, -1, 1)) * ac.unstable + gust * 0.1) * dt); state.q.multiply(tmpQ);
    tmpQ.setFromAxisAngle(AZ, gustR * 0.12 * dt); state.q.multiply(tmpQ);
  }

  const fwd = new V(0, 0, -1).applyQuaternion(state.q);
  const right = new V(1, 0, 0).applyQuaternion(state.q);
  const up = new V(0, 1, 0).applyQuaternion(state.q);

  // coordinated turn from bank angle
  const lift = THREE.MathUtils.clamp(state.speed / ac.stall, 0, 1);
  const turnSpeed = THREE.MathUtils.clamp(state.speed, ac.stall * 1.07, ac.turnMax);
  const turnRate = G * right.y / turnSpeed * 1.4 * lift * Math.sign(up.y || 1);
  tmpQ.setFromAxisAngle(AY, turnRate * dt); state.q.premultiply(tmpQ);

  // stall: nose drops, plane sinks
  if (lift < 1) {
    tmpQ.setFromAxisAngle(AX, -(1 - lift) * 0.9 * dt); state.q.multiply(tmpQ);
  }
  state.q.normalize();

  // the glider's winch pulls until about 400 m, then lets go
  const g0 = groundHeight(state.pos.x, state.pos.z);
  const agl = g0 === null ? 999 : state.pos.y - g0;
  if (state.winch?.launch) state.winch = null;
  if (state.winch) {
    // the winch driver holds about 100 km/h on the cable, whatever the climb angle
    state.winch.pull = THREE.MathUtils.clamp(5 + G * Math.max(0, fwd.y) + (28 - state.speed) * 1.5, 0, 24);
    if (agl > 380 || fwd.y < -0.2) releaseWinch(agl);
  }

  // gusts shake the aircraft: a light one more than an airliner, and less close to the ground
  const gust = weather.gusts(agl), light = THREE.MathUtils.clamp(24 / ac.stall, 0.3, 1.1);
  if (gust) {
    tmpQ.setFromAxisAngle(AZ, gust.roll * light * 0.2 * dt); state.q.multiply(tmpQ);
    tmpQ.setFromAxisAngle(AX, gust.pitch * light * 0.06 * dt); state.q.multiply(tmpQ);
  }

  // energy: thrust, drag, gravity along the flight path
  const airbrake = ac.kind === 'glider' ? state.throttle : 0;
  const drag = state.turbo ? 0.0006 : ac.drag * (1 + airbrake * 6 + (state.flaps || 0) * 3);
  // Aunt Clara has power only for a few metres up: its thrust fades with the height
  const lim = ac.ceiling ? THREE.MathUtils.clamp(1 - (agl - ac.ceiling * 0.3) / (ac.ceiling * 0.7), 0, 1) : 1;
  state.speed += (thrustNow() * lim - drag * state.speed * state.speed - G * fwd.y) * dt;
  state.speed = Math.max(0, ac.vmax ? Math.min(ac.vmax, state.speed) : state.speed);

  // sink: stall; for the glider also its polar, the airbrakes, and rising air
  let sinkTarget = (1 - lift) * 30 - (gust ? gust.up * light * 2.5 : 0);
  if (ac.kind === 'glider') {
    state.lift = thermalLift(state.pos.x, state.pos.z, state.pos.y) + (g0 === null ? 0 : ridgeLift(state.pos.x, state.pos.z, agl));
    const P = ac.polar || { min: 0.65, best: 18, k: 0.005 };
    sinkTarget += P.min + P.k * (state.speed - P.best) ** 2 + airbrake * 3 - state.lift;
  }
  state.sink += (sinkTarget - state.sink) * (1 - Math.exp(-dt * 1.5));

  const y0 = state.pos.y;
  state.pos.addScaledVector(fwd, state.speed * dt);
  state.pos.y -= state.sink * dt;
  state.vs = (state.pos.y - y0) / dt;

  const g = groundHeight(state.pos.x, state.pos.z);
  if (g !== null && state.pos.y < g + ac.gear) {
    state.pos.y = g + ac.gear;
    touchdown(fwd, right, up);
  } else if (g !== null && state.pos.y - g < 250 && buildings.hit(state.pos.x, state.pos.y - ac.hitDrop, state.pos.z)) {
    crash('Flew into a building');
  }
}

// ---------------------------------------------------------------- glider: winch launch
function startWinch() {
  if (!state.onGround || state.crashed) return;
  state.winch = { pull: 11 };
  state.throttle = 0;
  flash('Winch launch<small>the cable pulls — at about 60 km/h pull back (S / tilt) and climb steeply</small>', 4);
}
function releaseWinch(agl) {
  state.winch = null;
  flash(ed(`Cable released${agl !== undefined ? ` at ${Math.round(agl)} m` : ''}<small>look for clouds: thermals rise under them. The beeps say you are climbing.</small>`,
      `Seil ausgeklinkt${agl !== undefined ? ` in ${Math.round(agl)} m` : ''}<small>such dir Wolken: Darunter steigt die Thermik. Das Piepen heißt, du steigst.</small>`), 5);
}

// ---------------------------------------------------------------- hot-air balloon
function stepBalloon(dt, c) {
  // throttle above 10 % is the burner, at the bottom the vent opens
  const burner = Math.max(0, (state.throttle - 0.1) / 0.9);
  const vent = state.throttle < 0.04 ? 1 : 0;
  state.burner = burner > 0.02 ? 0.5 + 0.5 * burner : 0;
  state.heat += (burner * 7 - (state.heat - 0) * 0.011 - vent * 1.6) * dt;
  state.heat = THREE.MathUtils.clamp(state.heat, 0, 120);
  const g = groundHeight(state.pos.x, state.pos.z);
  const agl = g === null ? 500 : state.pos.y - g;
  // buoyancy: about neutral at 60 °C above the air; drag limits the climb and sink to ~5 m/s
  const vy = state.vel.y + ((state.heat - 60) * 0.03 - 0.04 * state.vel.y * Math.abs(state.vel.y)) * dt;
  const w = windAt(agl);
  const k = 1 - Math.exp(-dt * (state.onGround ? 3 : 0.35));
  const vx = state.onGround ? state.vel.x * (1 - k) : state.vel.x + (w.x - state.vel.x) * k;
  const vz = state.onGround ? state.vel.z * (1 - k) : state.vel.z + (w.z - state.vel.z) * k;
  state.vel.set(vx, vy, vz);
  // the rotation vents turn the basket slowly
  state.att.hdg += (c.roll + c.yaw) * 14 * dt;
  state.q.copy(headingQuat(state.att.hdg));
  state.pos.addScaledVector(state.vel, dt);
  state.speed = Math.hypot(vx, vz); state.vs = vy;
  if (g !== null && state.pos.y < g + ac.gear) {
    state.pos.y = g + ac.gear;
    if (!state.onGround) {
      if (vy < -4.5) { crash(ed(`The basket hit the ground too hard (${vy.toFixed(1)} m/s)`,
      `Der Korb ist zu hart aufgeschlagen (${dec(vy)} m/s)`)); return; }
      flash(ed(`${vy > -1.5 ? 'Soft landing' : 'Landed'}<small>${vy.toFixed(1)} m/s — heat up again to take off</small>`,
      `${vy > -1.5 ? 'Weiche Landung' : 'Gelandet'}<small>${dec(vy)} m/s – zum Abheben wieder heizen</small>`), 4);
    }
    state.onGround = true;
    state.vel.y = Math.max(0, state.vel.y);
  } else if (state.onGround && state.pos.y > (g ?? 0) + ac.gear + 0.3) state.onGround = false;
  if (g !== null && buildings.hit(state.pos.x, state.pos.y - ac.hitDrop, state.pos.z)) crash('The basket hit a building');
}

// ---------------------------------------------------------------- airship
function stepAirship(dt, c) {
  const target = state.onGround ? Math.min(5, state.throttle * ac.maxSpeed) : state.throttle * (state.turbo ? 80 : ac.maxSpeed);
  state.speed += THREE.MathUtils.clamp(target - state.speed, -0.8 * dt, 0.6 * dt);
  // it swivels its propellers: climb and sink even when slow, more with speed
  const climbTarget = c.pitch * (3 + 3 * Math.min(1, state.speed / 20));
  const vy = state.vel.y + (climbTarget - state.vel.y) * (1 - Math.exp(-dt * 0.6));
  const turn = (c.roll + c.yaw * 0.6) * 0.14 * THREE.MathUtils.clamp(state.speed / 8, 0.25, 1);
  state.att.hdg += turn * 180 / Math.PI * dt;
  state.att.pitch += (Math.atan2(vy, Math.max(state.speed, 6)) * 0.8 - state.att.pitch) * (1 - Math.exp(-dt * 1.2));
  state.att.roll += (turn * state.speed * 0.02 - state.att.roll) * (1 - Math.exp(-dt));
  state.q.copy(attitudeQuat(state.att.hdg, state.att.pitch, state.att.roll));
  const g = groundHeight(state.pos.x, state.pos.z);
  const agl = g === null ? 500 : state.pos.y - g;
  const fwd = new V(0, 0, -1).applyQuaternion(headingQuat(state.att.hdg));
  const w = state.onGround ? new V() : windAt(agl).multiplyScalar(0.8).clampLength(0, 9);        // in more wind it holds against it
  state.vel.set(fwd.x * state.speed + w.x, vy, fwd.z * state.speed + w.z);
  state.pos.addScaledVector(state.vel, dt);
  state.vs = vy;
  if (g !== null && state.pos.y < g + ac.gear) {
    state.pos.y = g + ac.gear;
    if (!state.onGround) {
      if (vy < -2.5) { crash(ed(`Came down too hard (${vy.toFixed(1)} m/s)`,
      `Zu hart aufgesetzt (${dec(vy)} m/s)`)); return; }
      if (state.speed > 9) { crash(ed(`Too fast on the ground (${kmh(state.speed)} km/h)`,
      `Zu schnell am Boden (${kmh(state.speed)} km/h)`)); return; }
      flash('Landed<small>an airship that big lands slowly — well done</small>', 4);
    }
    state.onGround = true; state.vel.y = Math.max(0, state.vel.y); state.att.pitch = 0;
  } else if (state.onGround && state.pos.y > (g ?? 0) + ac.gear + 0.3) state.onGround = false;
  if (g !== null && agl < 300 && buildings.hit(state.pos.x, state.pos.y - ac.hitDrop, state.pos.z)) crash('The gondola hit a building');
}

// ---------------------------------------------------------------- helicopter
function surfaceAt(x, z) {
  const g = groundHeight(x, z);
  if (g === null) return null;
  const roof = buildings.roofAt(x, z);
  return roof !== null && roof > g ? { h: roof, roof: true } : { h: g, roof: false };
}
function stepHeli(dt, c) {
  const a = state.att;
  const speedH = Math.hypot(state.vel.x, state.vel.z);
  let T;
  const auto = apHeli();
  if (settings.heliEasy || auto) {
    // Easy: you say which speed you want and it flies it. Keyboard: ↑ / ↓ speed up and slow down while
    // held and it keeps the speed you let go at; ↓ stops at a hover, pressed again there it backs up;
    // Space stops and hovers. Stick and phone tilt:
    // the deflection is the speed (half = half), centred = hover. The middle of the throttle holds the
    // height, above it climbs and below it sinks. It leans by itself to get there.
    const hr = -a.hdg * Math.PI / 180;
    let fx = -Math.sin(hr), fz = -Math.cos(hr), rx = Math.cos(hr), rz = -Math.sin(hr);   // forward, right
    const keyF = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
    const keyTurn = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
    const keySide = (keys.has('KeyE') ? 1 : 0) - (keys.has('KeyQ') ? 1 : 0);
    const analog = mobile.tilt.enabled ? mobile.tilt : mobile.stick.active ? mobile.stick : padInput;
    const MAX = 61;                                           // ~220 km/h
    // The keys and the touch buttons (FASTER / SLOWER) set a speed it keeps. Tilt and sticks set it
    // by their deflection; after a button, the tilt takes over again only once you tilt clearly.
    const fwdIn = analog ? -(analog.pitch || 0) : 0;             // forward is negative pitch
    const flown = state.vel.x * fx + state.vel.z * fz;           // the forward speed right now
    if (keyF && !state.heliKeyF) state.heliBack = keyF < 0 && flown < 1.5;     // ↓ pressed in the hover: backwards
    if (keys.has('Space') || keys.has('KeyB') || keys.has('PadBrake')) { state.heliTarget = 0; state.heliKeyed = false; }
    else if (keyF) {
      state.heliTarget = THREE.MathUtils.clamp(flown + keyF * 6, keyF < 0 && !state.heliBack ? 0 : -8, MAX); state.heliKeyed = true;
    } else if (state.heliKeyF && state.heliKeyed) {              // let go: it stays at about this speed
      state.heliTarget = Math.abs(flown) < 1 && state.heliKeyF < 0 ? 0 : THREE.MathUtils.clamp(flown + state.heliKeyF, state.heliBack ? -8 : 0, MAX);
    }
    if (!keyF && analog && (!state.heliKeyed || Math.abs(fwdIn) > 0.15) && !keys.has('Space') && !keys.has('KeyB') && !keys.has('PadBrake')) {
      state.heliKeyed = false;
      state.heliTarget = fwdIn >= 0 ? fwdIn ** 1.3 * MAX : fwdIn * 8;
    }
    state.heliKeyF = keyF;
    if (auto) {
      if (keyF || keyTurn || keySide || (analog && (Math.abs(analog.pitch || 0) > 0.35 || Math.abs(analog.roll || 0) > 0.35))) apEngage(false);
      else state.heliTarget = auto.speed;
    }
    if (state.onGround) state.heliTarget = 0;
    const analogRoll = !keyTurn && analog ? (analog.roll || 0) : 0;
    const want = { f: state.heliTarget, r: keySide * 8 };
    const dead = (v, d) => (Math.abs(v) < d ? 0 : (v - Math.sign(v) * d) / (1 - d));
    const col = dead(state.throttle * 2 - 1, 0.1);           // −1 … +1, ±10 % around the middle holds
    // up to about 9 m/s climb and 7 m/s sink (about what a real light helicopter climbs); gentle near the middle
    let climb = auto && ap.on ? auto.climb : Math.sign(col) * Math.abs(col) ** 1.4 * (col > 0 ? 9 : 7);
    // near the ground it slows the descent by itself, for a gentle touchdown
    const below = surfaceAt(state.pos.x, state.pos.z);
    if (below && climb < 0) climb = Math.max(climb, -0.6 - (state.pos.y - ac.gear - below.h) * 0.35);
    // still flying fast it stays 4 m above the ground, also over the rise ahead: it lands once you are slow
    if (!auto && !state.onGround && speedH > 6) {
      const ahead = groundHeight(state.pos.x + state.vel.x * 1.5, state.pos.z + state.vel.z * 1.5);
      const h = state.pos.y - ac.gear - Math.max(below ? below.h : -Infinity, ahead ?? -Infinity);
      if (h < 12) climb = Math.max(climb, Math.min(9, (4 - h) * 1.2));
    }
    // turning takes the flight path along with the nose, instead of skidding on in the old direction
    const maxTurn = Math.min(0.8, 9 / Math.max(speedH, 1));     // rad/s; about 40° of bank at speed
    const turnIn = auto && ap.on ? auto.turn : THREE.MathUtils.clamp((keyTurn || analogRoll) + (padInput ? padInput.yaw : 0), -1, 1);
    const turnWant = state.onGround ? 0 : turnIn * (auto && ap.on ? (speedH > 8 ? 0.55 * Math.min(1, 15 / speedH) : 0.25) : maxTurn);
    state.heliTurn += (turnWant - state.heliTurn) * (1 - Math.exp(-dt * 5));
    if (state.onGround) state.heliTurn = 0;
    const turn = state.heliTurn;
    if (!state.onGround) {
      const t = turn * dt, vx = state.vel.x, vz = state.vel.z;
      state.vel.x = vx * Math.cos(t) - vz * Math.sin(t); state.vel.z = vx * Math.sin(t) + vz * Math.cos(t);
      a.hdg += t * 180 / Math.PI;
      const h2 = -a.hdg * Math.PI / 180; fx = -Math.sin(h2); fz = -Math.cos(h2); rx = Math.cos(h2); rz = -Math.sin(h2);
    }
    const kv = 1 - Math.exp(-dt * 1.4), ky = 1 - Math.exp(-dt * 2.6);
    const curF = state.vel.x * fx + state.vel.z * fz, curR = state.vel.x * rx + state.vel.z * rz;
    // at most about 0.55 g of acceleration, so big changes come smoothly
    const dF = THREE.MathUtils.clamp((want.f - curF) * kv, -5.5 * dt, 5 * dt), dR = THREE.MathUtils.clamp((want.r - curR) * kv, -4 * dt, 4 * dt);
    const accF = dF / Math.max(dt, 1e-4), accR = dR / Math.max(dt, 1e-4);
    const newF = state.onGround ? 0 : curF + dF, newR = state.onGround ? 0 : curR + dR;
    state.vel.x = fx * newF + rx * newR; state.vel.z = fz * newF + rz * newR;
    state.vel.y += (climb - state.vel.y) * ky;
    // lean into the acceleration like a real one, and turn: tilt sideways turns, faster when slow
    const kA = 1 - Math.exp(-dt * 3);
    a.pitch += (THREE.MathUtils.clamp(-accF / G - newF * 0.005, -0.38, 0.38) - a.pitch) * kA;   // and it leans into the airflow
    a.roll += (THREE.MathUtils.clamp(accR / G + Math.atan(turn * speedH / G), -0.75, 0.75) - a.roll) * kA;
    if (state.onGround) { a.pitch = 0; a.roll = 0; }
    state.q.copy(attitudeQuat(a.hdg, a.pitch, a.roll));
    T = climb > 0.3 ? G * 1.05 : G * 0.9;
    if (auto && ap.on) state.throttle = 0.5;
  } else {
    // cyclic: tilt the rotor; pedals: turn. Slow, tilting sideways also turns it a little (no pedals
    // on a phone); fast, it turns with the bank like a plane.
    const tPitch = c.pitch * 22 * Math.PI / 180, tRoll = c.roll * 25 * Math.PI / 180;
    const k = 1 - Math.exp(-dt * 2.6);
    if (!state.onGround) { a.pitch += (tPitch - a.pitch) * k; a.roll += (tRoll - a.roll) * k; }
    else { a.pitch *= 1 - k; a.roll *= 1 - k; }
    const blend = THREE.MathUtils.clamp((speedH - 10) / 15, 0, 1);
    const yawRate = c.yaw * 1.1 + (state.onGround ? 0 : c.roll * 0.45 * (1 - blend) + G * Math.tan(a.roll) / Math.max(speedH, 15) * blend);
    a.hdg += yawRate * 180 / Math.PI * dt;
    state.q.copy(attitudeQuat(a.hdg, a.pitch, a.roll));
    // the rotor's thrust along its axis: about hover with half collective
    const up = new V(0, 1, 0).applyQuaternion(state.q);
    T = G * (0.35 + 1.3 * state.throttle);
    const acc = up.multiplyScalar(T);
    acc.y -= G;
    acc.x -= 0.00087 * state.vel.x * Math.abs(state.vel.x) + 0.02 * state.vel.x;
    acc.z -= 0.00087 * state.vel.z * Math.abs(state.vel.z) + 0.02 * state.vel.z;
    acc.y -= 0.064 * state.vel.y * Math.abs(state.vel.y) + 0.1 * state.vel.y;
    state.vel.addScaledVector(acc, dt);
  }
  if (state.onGround) {
    state.vel.x = 0; state.vel.z = 0;
    if (state.vel.y < 0) state.vel.y = 0;
  }
  const next = state.pos.clone().addScaledVector(state.vel, dt);
  // gusts push the helicopter about and rock it
  const gust = state.onGround ? null : weather.gusts(state.pos.y - (groundHeight(state.pos.x, state.pos.z) ?? 0));
  if (gust) {
    next.x += gust.roll * 1.6 * dt; next.z += gust.pitch * 1.6 * dt; next.y += gust.up * 1.1 * dt;
    state.q.multiply(tmpQ.setFromAxisAngle(AZ, gust.roll * 0.06)).multiply(tmpQ.setFromAxisAngle(AX, gust.pitch * 0.035));
  }
  const surf = surfaceAt(next.x, next.z);
  state.speed = Math.hypot(state.vel.x, state.vel.z); state.vs = state.vel.y;
  if (surf !== null) {
    const skids = next.y - ac.gear;
    if (surf.roof && surf.h - skids > 1.5) { crash('Flew into a building'); return; }
    if (skids <= surf.h) {
      next.y = surf.h + ac.gear;
      if (!state.onGround) {
        const tilt = Math.max(Math.abs(a.pitch), Math.abs(a.roll)) * 180 / Math.PI;
        const steep = surf.roof
          ? Math.abs((buildings.roofAt(next.x + 1.5, next.z) ?? surf.h) - (buildings.roofAt(next.x - 1.5, next.z) ?? surf.h)) / 3
          : Math.hypot(terrainSlope(next.x, next.z, 1, 0), terrainSlope(next.x, next.z, 0, 1));
        if (state.vel.y < -3.5) { crash(ed(`Landed too hard (${state.vel.y.toFixed(1)} m/s)`,
      `Zu hart gelandet (${dec(state.vel.y)} m/s)`)); return; }
        if (tilt > 14) { crash('Tipped over — level the helicopter before touching down'); return; }
        if (state.speed > 10) { crash(ed(`The skids caught at ${kmh(state.speed)} km/h`,
      `Die Kufen sind bei ${kmh(state.speed)} km/h hängen geblieben`)); return; }
        if (steep > 0.3) { crash(surf.roof ? 'The roof is too steep to land on' : 'Too steep to land here'); return; }
        flash(ed(`${state.vel.y > -1 ? 'Gentle landing' : 'Landed'}${surf.roof ? ' on a roof' : ''}<small>${state.vel.y.toFixed(1)} m/s — raise the collective to lift off</small>`,
      `${state.vel.y > -1 ? 'Sanfte Landung' : 'Gelandet'}${surf.roof ? ' auf einem Dach' : ''}<small>${dec(state.vel.y)} m/s – zum Abheben den Pitch erhöhen</small>`), 4);
      }
      state.onGround = true;
      state.vel.set(0, Math.max(0, state.vel.y), 0);
      if (T > G * 1.02) { state.onGround = false; next.y += 0.05; }
    } else state.onGround = false;
  }
  state.pos.copy(next);
}

// ---------------------------------------------------------------- Bumbletub: parachutists
const jumpers = [];
function clearJumpers() { for (const j of jumpers) scene.remove(j.obj); jumpers.length = 0; clearPresents(); }
function dropJumper() {
  if (state.onGround || state.crashed) return;
  const g = groundHeight(state.pos.x, state.pos.z);
  if (g === null || state.pos.y - g < 250) { flash('Too low to jump<small>climb above 250 m (better 1,000 m)</small>'); return; }
  if (jumpers.length >= 8) scene.remove(jumpers.shift().obj);
  const obj = buildJumper();
  const fwd = new V(0, 0, -1).applyQuaternion(state.q);
  const right = new V(1, 0, 0).applyQuaternion(state.q);
  const pos = state.pos.clone().addScaledVector(fwd, 2).addScaledVector(right, -1.2).add(new V(0, -1.2, 0));
  obj.position.copy(pos);
  scene.add(obj);
  jumpers.push({ obj, pos, vel: fwd.multiplyScalar(state.speed), t: 0, open: false, landed: false });
  flash('Jumper away!<small>the canopy opens after a few seconds of free fall</small>', 2.5);
}
function stepJumpers(dt) {
  for (const j of jumpers) {
    if (j.landed) continue;
    j.t += dt;
    const g = groundHeight(j.pos.x, j.pos.z);
    const agl = g === null ? 999 : j.pos.y - g;
    if (!j.open && (j.t > 4 || agl < 600)) {
      j.open = true;
      j.obj.userData.canopy.visible = true;
      for (const l of j.obj.userData.lines) l.visible = true;
    }
    const w = windAt(agl);
    const k = 1 - Math.exp(-dt * (j.open ? 1.2 : 0.25));
    j.vel.x += (w.x - j.vel.x) * k; j.vel.z += (w.z - j.vel.z) * k;
    j.vel.y = j.open ? j.vel.y + (-5 - j.vel.y) * (1 - Math.exp(-dt * 2)) : Math.max(-52, j.vel.y - G * dt);
    j.pos.addScaledVector(j.vel, dt);
    const roof = buildings.roofAt(j.pos.x, j.pos.z);
    const floor = Math.max(g ?? -1e9, roof ?? -1e9);
    if (j.pos.y <= floor) {
      j.pos.y = floor; j.landed = true;
      j.obj.userData.canopy.visible = false;
      for (const l of j.obj.userData.lines) l.visible = false;
      const d = j.pos.distanceTo(state.pos);
      flash(ed(`${roof !== null && roof >= (g ?? 0) ? 'The jumper landed on a roof!' : 'The jumper landed safely'}<small>${(d / 1000).toFixed(1)} km from the plane</small>`,
      `${roof !== null && roof >= (g ?? 0) ? 'Der Springer ist auf einem Dach gelandet!' : 'Der Springer ist sicher gelandet'}<small>${dec(d / 1000)} km vom Flugzeug</small>`), 3);
    }
    j.obj.position.copy(j.pos);
  }
}


// ---------------------------------------------------------------- Santa's sleigh: presents
// A present falls with the sleigh's speed and some air drag (about 30 m/s at most), tumbling. One
// that comes down on a roof is delivered. The ring under the sleigh shows where the next one lands.
const gifts = { list: [], dropped: 0, roofs: 0, ring: null, aimAt: 0 };
const GIFT_DRAG = G / (30 * 30);
function clearPresents() {
  for (const p of gifts.list) scene.remove(p.obj); gifts.list.length = 0; gifts.dropped = 0; gifts.roofs = 0;
  for (const d of drops.list) scene.remove(d.obj); drops.list.length = 0;
  fires.clear(); targets.rebuild();
}
function giftStep(pos, vel, dt) {
  const v = vel.length();
  vel.y -= G * dt;
  vel.addScaledVector(vel, -GIFT_DRAG * v * dt);
  pos.addScaledVector(vel, dt);
}
function giftFloor(x, z) {
  const g = groundHeight(x, z), roof = buildings.roofAt(x, z);
  const onRoof = roof !== null && g !== null && roof > g + 1.5;
  return { y: Math.max(g ?? -1e9, roof ?? -1e9), onRoof, known: g !== null };
}
function giftStart() {
  const fwd = new V(0, 0, -1).applyQuaternion(state.q);
  const pos = state.pos.clone().addScaledVector(fwd, 1.3).add(new V(0, -0.2, 0));
  const vel = fwd.multiplyScalar(state.speed).add(new V(0, -1.5, 0));
  return { pos, vel };
}
function dropPresent() {
  if (state.crashed) return;
  const g = groundHeight(state.pos.x, state.pos.z);
  if (state.onGround || g === null || state.pos.y - g < 15) { flash('Too low for presents<small>fly at least 15 m above the roofs</small>'); return; }
  if (gifts.list.length >= 60) scene.remove(gifts.list.shift().obj);
  const obj = buildPresent(PRESENT_COLORS[gifts.dropped % PRESENT_COLORS.length]);
  const { pos, vel } = giftStart();
  obj.position.copy(pos);
  scene.add(obj);
  gifts.list.push({ obj, pos, vel, spin: new V(Math.random() * 4 - 2, Math.random() * 4 - 2, Math.random() * 4 - 2), landed: false });
  gifts.dropped++;
}
function stepPresents(dt) {
  for (const p of gifts.list) {
    if (p.landed) continue;
    giftStep(p.pos, p.vel, dt);
    p.obj.rotation.x += p.spin.x * dt; p.obj.rotation.y += p.spin.y * dt; p.obj.rotation.z += p.spin.z * dt;
    const f = giftFloor(p.pos.x, p.pos.z);
    if (f.known && p.pos.y <= f.y + 0.22) {
      p.pos.y = f.y + 0.22; p.landed = true;
      p.obj.rotation.set(0, p.obj.rotation.y, 0);
      const tn = targets.deliver(p.pos.x, p.pos.z);
      if (tn) {
        gifts.roofs += f.onRoof ? 1 : 0;
        flash(ed(`Delivered to target ${tn}! 🎁<small>${targets.left ? `${targets.left} target${targets.left > 1 ? 's' : ''} left` : 'all targets have their presents!'}</small>`,
      `Ziel ${tn} beschenkt! 🎁<small>${targets.left ? `noch ${targets.left} ${targets.left > 1 ? 'Ziele' : 'Ziel'}` : 'alle Ziele haben ihre Geschenke!'}</small>`), 3);
        hoHoHo();
      } else if (f.onRoof) {
        gifts.roofs++;
        flash(ed(`Delivered! 🎁<small>${gifts.roofs} of ${gifts.dropped} presents on a roof</small>`,
      `Zugestellt! 🎁<small>${gifts.roofs} von ${gifts.dropped} Geschenken auf einem Dach</small>`), 2.5);
        hoHoHo();
      } else flash(ed(`The present landed in the snow<small>${gifts.roofs} of ${gifts.dropped} on a roof — aim for the green ring</small>`,
      `Das Geschenk ist im Schnee gelandet<small>${gifts.roofs} von ${gifts.dropped} auf einem Dach – ziele, wenn der Ring grün ist</small>`), 2.5);
    }
    p.obj.position.copy(p.pos);
  }
}
// where a present (or the Splashbeak's water) dropped now would land: the same fall, worked out ahead 5
// times a second. The ring is green over a roof or a target, red when the water would hit a fire.
function aimPresent(now) {
  const mode = ac.id === 'sleigh' ? 'gift' : ac.scoop ? 'water' : null;
  const show = mode && !state.onGround && !state.crashed && (mode === 'gift' || state.water > 0);
  if (!gifts.ring) {
    const geo = new THREE.RingGeometry(0.75, 1, 40); geo.rotateX(-Math.PI / 2);
    gifts.ring = new THREE.Mesh(geo, plain(new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, depthTest: false })));
    gifts.ring.renderOrder = 10;
    scene.add(gifts.ring);
  }
  if (!show) { gifts.ring.visible = false; return; }
  if (now - gifts.aimAt < 200) return;
  gifts.aimAt = now;
  const { pos, vel } = giftStart();
  const step = mode === 'gift' ? giftStep : waterStep;
  for (let i = 0; i < 1200; i++) {
    step(pos, vel, 0.05);
    const f = giftFloor(pos.x, pos.z);
    if (!f.known) break;
    if (pos.y <= f.y + 0.22) {
      gifts.ring.visible = true;
      gifts.ring.position.set(pos.x, f.y + 0.3, pos.z);
      const r = THREE.MathUtils.clamp(pos.distanceTo(state.pos) * 0.02, 2.5, 12) * (mode === 'water' ? 2.5 : 1);
      gifts.ring.scale.set(r, 1, r);
      gifts.ring.material.color.set(mode === 'water' ? (fires.hits(pos.x, pos.z) ? 0xff4a2a : 0x7fd4ff)
        : f.onRoof || targets.on(pos.x, pos.z) ? 0x3cff6a : 0xffffff);
      return;
    }
  }
  gifts.ring.visible = false;
}

// ---------------------------------------------------------------- Mach, scooping
function resetSystems(ground) {
  state.water = ac.scoop && !ground ? ac.scoop : 0;
  state.mach = 0; state.machWas = 0; state.dropping = null; state.scooping = false;
  gearReset(ground);
}
function posLonLat() { return wll(state.pos.x, state.pos.z); }

// ---------------------------------------------------------------- retractable landing gear
// It works by itself: up after two seconds of climbing above 30 m, down when you sink below 300 m at
// landing speed (the Splashbeak keeps it up over water). F moves it by hand; that holds until the
// automatic would do the same. Put up by hand and forgotten, the landing goes wrong.
function gearReset(down) { Object.assign(state, { gearDown: !!down, gearPos: down ? 1 : 0, gearHand: false, gearClimb: 0, gearWarned: false, gearLook: 0, gearWet: false }); }
const overWater = () => { const ll = posLonLat(); return !!ac.scoop && waterAt(ll.lon, ll.lat) === true; };
function waterAhead() {                      // on the next 1.5 km
  const h = headingOf(state.q) * Math.PI / 180;
  for (let d = 0; d <= 1500; d += 150) if (wet15(state.pos.x + Math.sin(h) * d, state.pos.z - Math.cos(h) * d) === true) return true;
  return false;
}
function gearMove(dt) { state.gearPos = THREE.MathUtils.clamp(state.gearPos + (state.gearDown ? dt : -dt) / (ac.retract || 1), 0, 1); }
function stepGear(dt) {
  if (!ac.retract) return;
  if (state.onGround) {
    state.gearHand = false; state.gearClimb = 0; state.gearWarned = false;
    if (state.gearPos < 1 && !overWater()) { state.gearDown = true; state.gearPos = 1; }
    return;
  }
  const g = groundHeight(state.pos.x, state.pos.z), agl = g === null ? 999 : state.pos.y - ac.gear - g;
  state.gearClimb = state.vs > 1 && agl > 30 ? state.gearClimb + dt : 0;
  let want = null;                           // null: leave it as it is
  if (state.gearClimb > 2) want = false;
  else if (agl < 300 && state.vs < -0.5 && state.speed < ac.maxLand * 1.3 && !ap.fire) {
    if (ac.scoop && (state.gearLook -= dt) <= 0) { state.gearLook = 0.5; state.gearWet = waterAhead(); }
    if (!state.gearWet) want = true;
  }
  if (ap.on && ap.land && !ap.land.far) state.gearHand = false;      // the autopilot lands: it sees to the gear
  if (want !== null) {
    if (!state.gearHand) state.gearDown = want;
    else if (want === state.gearDown) state.gearHand = false;
    else if (want && !state.gearWarned) {
      state.gearWarned = true;
      flash(mobile.isTouch ? 'The landing gear is still up<small>tap GEAR</small>' : 'The landing gear is still up<small>press F</small>', 4);
    }
  }
  gearMove(dt);
}

function stepSystems(dt) {
  const g = groundHeight(state.pos.x, state.pos.z), agl = g === null ? 999 : state.pos.y - g;
  if (ac.scoop) scoop(dt, agl);
  stepGear(dt);
  if (ac.mach) {
    const a = Math.max(295, 340 - 0.004 * state.pos.y / settings.exag);    // the speed of sound falls with height
    state.mach = state.speed / a;
    if (state.mach >= 1 && state.machWas < 1 && !state.onGround) {
      sound.boom(); vaporCone();
      flash('Mach 1 — sonic boom!<small>faster than sound: below you the boom rolls over the land</small>', 3);
    }
    state.machWas = state.mach;
  }
}

// the white cone of condensed air that shows for a moment at the speed of sound
let vapor = null;
function vaporCone() {
  if (vapor) plane.remove(vapor.obj);
  const r = ac.cam.dist / 105;
  const geo = new THREE.ConeGeometry(15 * r, 34 * r, 28, 1, true); geo.rotateX(-Math.PI / 2);
  const obj = new THREE.Mesh(geo, plain(new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide })));
  obj.position.z = 6 * r;
  plane.add(obj);
  vapor = { obj, t: 0 };
}
function stepVapor(dt) {
  if (!vapor) return;
  vapor.t += dt;
  vapor.obj.material.opacity = 0.55 * Math.max(0, 1 - vapor.t / 1.4);
  if (vapor.t > 1.4) { vapor.obj.parent?.remove(vapor.obj); vapor = null; }
}

// ---------------------------------------------------------------- Splashbeak: scooping and dropping water
function scoop(dt, agl) {
  const ll = posLonLat();
  const wet = (state.onGround || agl < 6) ? waterAt(ll.lon, ll.lat) : false;
  state.scooping = (state.onGround || agl < 4) && wet === true && state.speed > 28 && state.water < ac.scoop;
  if (!state.scooping) return;
  const was = state.water;
  state.water = Math.min(ac.scoop, state.water + 600 * dt);
  state.speed = Math.max(0, state.speed - 1.5 * dt);           // the probes drag in the water
  if (Math.random() < dt * 12) spray();
  if (state.water >= ac.scoop && was < ac.scoop) flash(ap.fire ? 'Tank full — 6,100 litres<small>the autopilot climbs away to the fire</small>' : 'Tank full — 6,100 litres<small>climb away, fly to the smoke and press J (or DROP) when the ring turns red</small>', 5);
}
const drops = { list: [], mat: null, geo: null };
const WATER_DRAG = G / (14 * 14);                 // a falling sheet of water slows to about 14 m/s
function waterStep(pos, vel, dt) {
  const v = vel.length();
  vel.y -= G * dt;
  vel.addScaledVector(vel, -WATER_DRAG * v * dt);
  pos.addScaledVector(vel, dt);
}
function waterCloud(n = 70) {
  if (!drops.mat) drops.mat = plain(new THREE.PointsMaterial({ color: 0xe4f4ff, size: 1.8, transparent: true, opacity: 0.75, depthWrite: false }));
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const u = Math.random() * 2 - 1, t = Math.random() * Math.PI * 2, r = Math.cbrt(Math.random());
    a[i * 3] = Math.sqrt(1 - u * u) * Math.cos(t) * r; a[i * 3 + 1] = u * r * 0.6; a[i * 3 + 2] = Math.sqrt(1 - u * u) * Math.sin(t) * r * 1.6;
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(a, 3));
  const p = new THREE.Points(geo, drops.mat.clone());
  p.frustumCulled = false;
  return p;
}
function addParcel(litres, spray = false) {
  const { pos, vel } = giftStart();
  if (spray) { pos.addScaledVector(new V(0, 0, 1).applyQuaternion(state.q), 3).y -= ac.gear; vel.multiplyScalar(0.5).y += 2; }
  else pos.y -= 1.5;
  const obj = waterCloud(spray ? 30 : 70);
  obj.position.copy(pos); scene.add(obj);
  drops.list.push({ obj, pos, vel, litres, spread: spray ? 1.5 : 3, landed: false, t: 0, spray });
}
function spray() { addParcel(0, true); }
function dropWater() {
  if (state.onGround) return;
  if (state.dropping) return;
  if (state.water < 200) { flash('The tank is empty<small>skim a lake or a river: lower than 4 m and faster than 100 km/h</small>', 4); return; }
  state.dropping = { t: 0, per: state.water / 14 };
  flash('Water away!', 1.5);
}
function stepWater(dt) {
  if (state.dropping) {
    // the doors open: 14 parcels of water over 1.4 seconds
    state.dropping.t += dt;
    while (state.dropping && state.water > 0 && state.dropping.t > 0.1) {
      state.dropping.t -= 0.1;
      const l = Math.min(state.water, state.dropping.per);
      state.water -= l; addParcel(l);
      if (state.water <= 1) { state.water = 0; state.dropping = null; }
    }
  }
  let put = 0, hit = 0;
  for (const d of drops.list) {
    d.t += dt;
    if (!d.landed) {
      waterStep(d.pos, d.vel, dt);
      d.spread = Math.min(d.spray ? 4 : 28, d.spread + dt * (d.spray ? 3 : 7));
      const f = giftFloor(d.pos.x, d.pos.z);
      if (f.known && d.pos.y <= f.y + 1) {
        d.pos.y = f.y + 1; d.landed = true; d.t = 0;
        if (d.litres) { const r = fires.douse(d.pos.x, d.pos.z, d.litres); hit += r.hit; put += r.put; }
      }
      d.obj.scale.set(d.spread, d.spread * 0.6, d.spread);
    } else {
      // the splash spreads out flat and fades
      d.obj.scale.set(d.spread * (1 + d.t), Math.max(0.2, d.spread * 0.3 * (1 - d.t)), d.spread * (1 + d.t));
      d.obj.material.opacity = 0.7 * Math.max(0, 1 - d.t / 2);
    }
    d.obj.position.copy(d.pos);
  }
  for (let i = drops.list.length - 1; i >= 0; i--) {
    const d = drops.list[i];
    if (d.landed && d.t > 2) { scene.remove(d.obj); d.obj.geometry.dispose(); drops.list.splice(i, 1); }
  }
  if (put) flash(ed(`Fire out! 🚒<small>${fires.out} of ${fires.total} fires put out${fires.burning ? ` — ${fires.burning} still burning` : ''}</small>`,
      `Feuer aus! 🚒<small>${fires.out} von ${fires.total} Feuern gelöscht${fires.burning ? ` – ${fires.burning} ${fires.burning > 1 ? 'brennen' : 'brennt'} noch` : ''}</small>`), 4);
  else if (hit && !/^(Fire out|Feuer aus)/.test(state.flash?.text)) flash('On target!<small>the fire is weaker — one more drop may put it out</small>', 2.5);
}

// fires in the hills east of the Lac de Sainte-Croix (within 40 km of it), elsewhere around where you fly
const PROVENCE = { lat: 43.7750, lon: 6.2700 };
const fires = new Fires({ scene, groundHeight, onAllOut: () => flash('All fires are out! 🚒<small>well done — new fires start in 30 seconds</small>', 6) });
function startFires() {
  const b = lonLatToWorld(PROVENCE.lon, PROVENCE.lat);
  const near = Math.hypot(b.x - state.pos.x, b.z - state.pos.z) < 40000;
  fires.start(near ? b.x : state.pos.x, near ? b.z : state.pos.z);
  flash(ed(`Forest fires ${near ? 'beside the lake' : 'nearby'}!<small>follow the smoke. Scoop water from a lake or a river, then drop it on the flames</small>`,
      `Waldbrände ${near ? 'neben dem See' : 'in der Nähe'}!<small>folge dem Rauch. Nimm Wasser aus einem See oder Fluss auf und wirf es auf die Flammen</small>`), 6);
}
function fireText() {
  const n = fires.nearest(state.pos.x, state.pos.z);
  const brg = n ? Math.round((Math.atan2(n.x - state.pos.x, -(n.z - state.pos.z)) * 180 / Math.PI + 360) % 360) : 0;
  return ` · ${L('water')} ${whole(state.water)} L${state.scooping ? ` ${L('(scooping)')}` : ''}`
    + (n ? ` · ${L('fire')} ${dec(n.dist / 1000)} km ${String(brg).padStart(3, '0')}°` : '') + ` · ${L('out')} ${fires.out}/${fires.total}`;
}

// present targets (picked on a map in the menu)
const targets = new Targets({ scene, groundHeight, lonLatToWorld });
function targetText() {
  if (!targets.list.length) return '';
  const n = targets.next(state.pos.x, state.pos.z);
  return ` · ${L('targets')} ${targets.list.length - targets.left}/${targets.list.length}`
    + (n ? ` · ${L('next')} ${dec(n.dist / 1000)} km ${String(Math.round(n.brg)).padStart(3, '0')}°` : ` · ${L('all delivered!')}`);
}

// paraglider: turn down the steepest slope (into the wind if it can) and run
function footLaunch() {
  if (state.crashed) return;
  if (!state.onGround) { flash('Already flying'); return; }
  const w = windAt(0), into = Math.atan2(-w.x, w.z);
  const g0 = groundHeight(state.pos.x, state.pos.z);
  let best = null;
  for (let i = 0; i < 36; i++) {
    const h = i / 36 * Math.PI * 2;
    const g1 = groundHeight(state.pos.x + Math.sin(h) * 80, state.pos.z - Math.cos(h) * 80);
    if (g0 === null || g1 === null) continue;
    const drop = g0 - g1, score = drop * (1 + 0.35 * Math.cos(h - into));
    if (!best || score > best.score) best = { h, drop, score };
  }
  if (!best || best.drop < 5) { flash(ed('Not steep enough to launch here<small>start on a hilltop: Lake Annecy or Babadağ (menu: ' + L('Start at') + ')</small>',
      'Hier ist es zum Starten nicht steil genug<small>starte auf einem Berg: Lac d’Annecy oder Babadağ (Menü: Startort)</small>'), 5); return; }
  state.q.copy(headingQuat(best.h * 180 / Math.PI));
  state.winch = { pull: 2, launch: true };
  flash('Run!<small>the wing fills above you — you take off at about 25 km/h</small>', 3);
}

// once a frame: what lives in the world besides the aircraft
function stepWorld(dt, now) {
  stepVapor(dt);
  if (ac.scoop && !state.waiting) {
    if (!fires.center) startFires();
    fires.step(dt, now);
  } else for (const f of fires.list) f.group.visible = false;
  targets.step(dt, ac.id === 'sleigh');
}

function hoHoHo() {
  if (!sound.on || !('speechSynthesis' in window) || speechSynthesis.speaking) return;
  const u = new SpeechSynthesisUtterance('Ho ho ho!');
  u.lang = 'en-GB'; u.pitch = 0.4; u.rate = 0.8; u.volume = Math.min(1, sound.volume * 1.2);
  speechSynthesis.speak(u);
}

// snow falling around the camera: in snowy weather, and always when the sleigh flies (but not in the rain)
const snow = { pts: null };
function flakeTexture() {                // round and soft
  const c = document.createElement('canvas'); c.width = c.height = 32;
  const x = c.getContext('2d'), g = x.createRadialGradient(16, 16, 2, 16, 16, 16);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.45, 'rgba(255,255,255,.8)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 32, 32);
  return new THREE.CanvasTexture(c);
}
function stepSnow(dt) {
  const much = Math.max(weather.flakes, ac.id === 'sleigh' ? 0.6 * Math.max(0, 1 - weather.wet * 5) : 0), on = much > 0.02;
  if (!snow.pts) {
    if (!on) return;
    const N = 6500, R = 85, a = new Float32Array(N * 3);
    for (let i = 0; i < N * 3; i++) a[i] = (Math.random() * 2 - 1) * R;
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(a, 3));
    snow.pts = new THREE.Points(geo, plain(new THREE.PointsMaterial({ color: 0xffffff, map: flakeTexture(), size: 0.4, transparent: true, opacity: 0.9, depthWrite: false })));
    snow.pts.frustumCulled = false; snow.R = R;
    scene.add(snow.pts);
  }
  snow.pts.visible = on;
  if (!on) return;
  snow.pts.geometry.setDrawRange(0, Math.round(6500 * much));
  // the flakes keep their place in the world; the ones that fall out of the box around the camera come back on the other side
  const a = snow.pts.geometry.attributes.position.array, R = snow.R, c = camera.position, w = windAt(300);
  for (let i = 0; i < a.length; i += 3) {
    a[i] += (w.x * 0.5 + Math.sin(i + a[i + 1] * 0.05) * 0.4) * dt; a[i + 1] -= 1.2 * dt; a[i + 2] += w.z * 0.5 * dt;
    for (let k = 0; k < 3; k++) {
      const d = a[i + k] - c.getComponent(k);
      if (d > R) a[i + k] -= 2 * R; else if (d < -R) a[i + k] += 2 * R;
    }
  }
  snow.pts.geometry.attributes.position.needsUpdate = true;
}

// ---------------------------------------------------------------------------
// Camera
// ---------------------------------------------------------------------------
const camPos = new V();
const camUp = new V(0, 1, 0);
// your own view: drag to swing the camera around the aircraft (or to look around in the cockpit), wheel / pinch to zoom
const view = { yaw: 0, pitch: 0, zoom: 1 };
const VIEW_ZOOM = [0.35, 6];
function viewReset() { view.yaw = 0; view.pitch = 0; view.zoom = 1; }
function viewTurn(dyaw, dpitch) {
  view.yaw = ((view.yaw + dyaw + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
  view.pitch = Math.max(-1.2, Math.min(1.2, view.pitch + dpitch));
}
function viewZoom(f) { view.zoom = Math.max(VIEW_ZOOM[0], Math.min(VIEW_ZOOM[1], view.zoom * f)); }
const viewOff = new V();
function updateCamera(dt, snap = false) {
  const fwd = new V(0, 0, -1).applyQuaternion(state.q);
  const up = new V(0, 1, 0).applyQuaternion(state.q);
  const cam = ac.cam, u = plane.userData;
  const inside = state.camMode === 1;
  // aircraft with a modelled cockpit stay visible from inside, without their outside hull
  plane.visible = !inside || !!u.cockpit;
  if (u.cockpit) {
    u.cockpit.visible = inside;
    for (const o of u.exterior) o.visible = !inside;
  }
  const near = inside && u.cockpit ? 0.1 : 0.5;
  if (camera.near !== near) { camera.near = near; camera.updateProjectionMatrix(); }
  if (inside) {                        // cockpit
    camera.position.copy(state.pos).addScaledVector(up, cam.cockpitUp).addScaledVector(fwd, cam.cockpitFwd)
      .addScaledVector(new V(1, 0, 0).applyQuaternion(state.q), cam.cockpitRight || 0);
    camera.quaternion.copy(state.q);
    if (view.yaw) camera.quaternion.multiply(tmpQ.setFromAxisAngle(AY, Math.max(-2.6, Math.min(2.6, -view.yaw))));   // turning the head
    if (cam.cockpitPitch || view.pitch) camera.quaternion.multiply(tmpQ.setFromAxisAngle(AX, (cam.cockpitPitch || 0) - view.pitch * 0.8));
    if (u.cockpit && performance.now() - u.cockpit.userData.panel.last > 100) {
      u.cockpit.userData.panel.last = performance.now();
      const g = groundHeight(state.pos.x, state.pos.z);
      drawHeliPanel(u.cockpit.userData.panel, { kmh: state.speed * 3.6, alt: state.pos.y / settings.exag, vs: state.vs,
        hdg: (headingOf(state.q) + 360) % 360, collective: state.throttle, agl: g === null ? 999 : state.pos.y - g });
    }
  } else {
    const dist = state.camMode === 0 ? cam.dist : cam.dist * 2.5, height = state.camMode === 0 ? cam.height : cam.height * 3.3;
    const desired = state.camMode === 3
      ? state.pos.clone().addScaledVector(new V(1, 0, 0).applyQuaternion(state.q), cam.dist * 0.73).addScaledVector(fwd, -cam.dist * 0.27).add(new V(0, cam.height * 0.33, 0))
      : state.pos.clone().addScaledVector(fwd, -dist).add(new V(0, height, 0));
    const k = snap ? 1 : 1 - Math.exp(-dt * 4);
    camPos.lerp(desired, k);
    // the chase position (which lags behind the aircraft) swung around it by your own angle and zoom
    viewOff.copy(camPos).sub(state.pos);
    const own = view.yaw || view.pitch || view.zoom !== 1;
    if (own) {
      const r = viewOff.length() * view.zoom, h = Math.hypot(viewOff.x, viewOff.z);
      const az = Math.atan2(viewOff.x, viewOff.z) + view.yaw;
      const el = Math.max(-0.45, Math.min(1.5, Math.atan2(viewOff.y, h) + view.pitch));
      viewOff.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(r);
    }
    camera.position.copy(state.pos).add(viewOff);
    const g = groundHeight(camera.position.x, camera.position.z);
    if (g !== null && camera.position.y < g + 3) camera.position.y = g + 3;
    // the horizon leans with the aircraft only when seen from behind: from the side or the front its pitch would look like a roll
    const lean = 0.35 * Math.max(0, Math.cos(view.yaw)) * Math.cos(view.pitch);
    camUp.lerp(up.clone().lerp(AY, 1 - lean).normalize(), k).normalize();
    camera.up.copy(camUp);
    // looking a little ahead of the aircraft from behind, straight at it from the side, the front or close up
    const ahead = state.camMode === 3 ? 0 : cam.dist * 0.58 * Math.max(0, Math.cos(view.yaw)) * Math.max(0, Math.cos(view.pitch)) * Math.min(1, view.zoom);
    camera.lookAt(state.pos.clone().addScaledVector(fwd, ahead));
  }
  sky.position.copy(camera.position);
  sky.scale.setScalar(1000);
  sun.target.position.copy(state.pos);
  sun.position.copy(state.pos).add(new V(-0.6, 0.9, -0.4).multiplyScalar(1000));
}

// ---------------------------------------------------------------------------
// HUD & UI
// ---------------------------------------------------------------------------
const $ = (id) => document.getElementById(id);
const msg = $('msg');
const tape = $('compassTape');
function buildCompass() {
  const E = getLang() === 'de' ? 'O' : 'E';       // Osten
  const labels = { 0: 'N', 45: `N${E}`, 90: E, 135: `S${E}`, 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
  let html = '';
  for (let d = -360; d <= 720; d += 15) {
    const n = ((d % 360) + 360) % 360;
    const lab = labels[n] ?? (n % 30 === 0 ? n : '·');
    html += `<div class="tick${labels[n] ? ' card' : ''}" style="left:${d * 4}px">${lab}</div>`;
  }
  tape.innerHTML = html;
}
buildCompass();

function updateHUD() {
  const fwd = new V(0, 0, -1).applyQuaternion(state.q);
  let hdg = Math.atan2(fwd.x, -fwd.z) * 180 / Math.PI;
  hdg = (hdg + 360) % 360;
  const g = groundHeight(state.pos.x, state.pos.z);
  $('hSpeed').textContent = `${kmh(state.speed)} km/h`;
  $('hAlt').textContent = `${Math.round(state.pos.y / settings.exag)} m`;
  $('hAgl').textContent = g === null ? '–' : `${Math.round(state.pos.y - g)} m`;
  $('hVs').textContent = `${state.vs >= 0 ? '+' : ''}${dec(state.vs)} m/s`;
  $('hHdg').textContent = `${Math.round(hdg).toString().padStart(3, '0')}°`;
  $('hThr').textContent = `${Math.round(state.throttle * 100)}%`;
  $('throttleFill').style.width = `${state.throttle * 100}%`;
  const ll = posLonLat();
  $('hPos').textContent = `${ll.lat.toFixed(3)}, ${ll.lon.toFixed(3)}`;
  const more = (text) => ` · ${L(text)}`;
  $('hMode').textContent = L(state.onGround ? 'On ground' : 'Airborne') + (state.turbo ? ' · TURBO' : '') + (ap.on && ap.ff > 1 ? ` · ▶▶ ${ap.ff}×` : '')
    + (state.ab ? more('AFTERBURNER') : '') + (state.winch ? more('WINCH') : '')
    + (ac.id === 'sleigh' && gifts.dropped ? `${more('presents:')} ${gifts.roofs} ${L('on roofs')}, ${gifts.dropped} ${L('dropped')}` : '')
    + (ac.id === 'sleigh' ? targetText() : '')
    + (ac.mach && state.mach > 0.5 ? ` · Mach ${dec(state.mach, 2)}` : '')
    + (ac.scoop ? fireText() : '')
    + (ac.retract && !state.onGround ? more(state.gearPos === 1 ? 'gear down' : state.gearPos === 0 ? 'gear up' : 'gear moving') : '')
    + (ac.kind === 'balloon' ? ` · ${Math.round(state.heat + 15)} °C` : '')
    + (ac.kind === 'heli' && settings.heliEasy ? `${more('EASY')}${state.onGround ? '' : ` → ${kmh(state.heliTarget)} km/h`}` : '')
    + (ac.kind === 'glider' && !state.onGround ? `${more('air')} ${state.lift >= 0 ? '+' : ''}${dec(state.lift)} m/s` : '')
    + (ap.on ? ` · AP ${ap.dest ? `→ ${destName(ap.dest.name)} ${dec(apNav().dist / 1000)} km` : ap.fire ? L('firefighting') : `${Math.round(ap.hdg)}°`}${ap.takeoff ? more('take-off') : ap.fire ? more(FIRE_PHASE[ap.fire.phase]) : ap.land ? more(ap.land.far ? 'on the way' : AP_PHASE[ap.land.phase] ?? '') : ''}` : '');
  tape.style.left = `calc(50% - ${hdg * 4}px)`;
  const near = airfields.nearest(state.pos.x, state.pos.z);
  $('hApt').textContent = near && near.dist < 60000
    ? `${placeName(near.af.name)}: ${dec(near.dist / 1000)} km, ${Math.round(near.bearing).toString().padStart(3, '0')}°` : '–';
  const wind = kmh(Math.hypot(...windAt(g === null ? 300 : Math.max(0, state.pos.y - g)).toArray()));
  $('hWx').textContent = `${L(WEATHER_NAME[weather.id])}, ${wind} km/h`;
  $('hBld').textContent = whole(buildings.count);

  let m = '';
  if (state.waiting) m = L('Loading terrain…');
  else if (state.crashed) m = ed(`Crashed!<small>${state.crashReason}<br>${mobile.isTouch ? 'Tap RESET' : 'Press R'} to respawn</small>`,
      `Abgestürzt!<small>${state.crashReason}<br>${mobile.isTouch ? 'Tippe auf NEU' : 'Drücke R'} für einen neuen Versuch</small>`);
  else if (state.paused) m = L('Paused<small>Press P to continue</small>');
  else if (state.flash && performance.now() < state.flash.until) m = state.flash.text;
  else if (state.onGround) m = state.speed < 1 && !state.winch ? `${L('On the ground')}<small>${L(groundHint())}</small>` : '';
  else if ((ac.kind === 'plane' || ac.kind === 'glider') && state.speed < ac.stall) m = `<span style="color:#ff4d55">${L('STALL')}</span><small>${L('push the nose down')}${ac.kind === 'plane' ? L(' & add throttle') : ''}</small>`;
  else if (g !== null && state.pos.y - g < 80 && state.vs < -8) m = `<span style="color:#ff4d55">${L('PULL UP')}</span>`;
  if (msg.innerHTML !== m) msg.innerHTML = m;

  const pending = queue.length + active;
  $('loading').textContent = pending ? `${L('Loading tiles…')} ${pending}` : '';
}

function groundHint() {
  const t = mobile.isTouch;
  switch (ac.kind) {
    case 'glider': return ac.footLaunch ? (t ? 'Tap LAUNCH: you turn down the slope and run off' : 'Press J: you turn down the slope and run off')
      : t ? 'Tap WINCH for a winch launch' : 'Press J for a winch launch';
    case 'balloon': return t ? 'Push the throttle up for the burner and wait until the envelope is hot' : 'Burner on (Shift) and wait until the envelope is hot';
    case 'airship': return t ? ed(`A little throttle, then ${mobile.stick.active ? 'joystick down' : 'tilt back'} to climb`,
      `Etwas Schub, dann zum Steigen ${mobile.stick.active ? 'den Joystick nach unten' : 'nach hinten neigen'}`) : 'A little throttle (Shift), then S to climb';
    case 'heli': return settings.heliEasy
      ? (t ? ed(`Push the throttle up to lift off and climb, down to sink — let go and it holds the height; ${mobile.stick.active ? 'the joystick up' : 'tilting forward'} sets the speed`,
      `Schubregler hoch zum Abheben und Steigen, runter zum Sinken – loslassen hält die Höhe; ${mobile.stick.active ? 'der Joystick nach oben' : 'Neigen nach vorn'} bestimmt das Tempo`)
        : 'Hold Shift to lift off and climb, X (or Ctrl) to sink — let go and it holds the height.<br>Then ↑ / ↓ faster / slower — it keeps the speed — ← / → turn, Space stop and hover')
      : (t ? 'Raise the throttle (collective) to about 55 % to lift off' : 'Raise the collective (Shift) to about 55 % to lift off');
    default: return t ? ed(`Throttle up, ${mobile.stick.active ? 'pull the joystick down' : 'tilt back'} above ${kmh(ac.rotate)} km/h to take off`,
      `Schub geben, zum Abheben ab ${kmh(ac.rotate)} km/h ${mobile.stick.active ? 'den Joystick nach unten ziehen' : 'nach hinten neigen'}`)
      : ed(`Full throttle (Shift), then hold S above ${kmh(ac.rotate)} km/h to take off`,
      `Voller Schub (Shift), dann zum Abheben ab ${kmh(ac.rotate)} km/h S halten`);
  }
}

function updateAttribution() {
  const text = `${STYLES[settings.style].attrib} | ${ELEV_ATTRIB} | Buildings: <a href="https://openfreemap.org">OpenFreeMap</a> © OpenMapTiles © OpenStreetMap contributors`;
  $('attrib').innerHTML = getLang() !== 'de' ? text : text.replace('Map ©', 'Karte ©').replace('Style ©', 'Kartenstil ©').replace('Elevation:', 'Höhen:')
    .replace('Buildings:', 'Gebäude:').replaceAll(' contributors', '-Mitwirkende');
}

const presetSel = $('preset');
// the start places can be sorted: as listed above, by name, by distance from here, or the last used first
const presetSort = $('presetSort');
try { presetSort.value = localStorage.getItem('gbfs.startSort') || 'list'; } catch { /* private mode */ }
if (presetSort.selectedIndex < 0) presetSort.value = 'list';
let usedStarts = [];
try { usedStarts = JSON.parse(localStorage.getItem('gbfs.startUsed')) || []; } catch { /* none yet */ }
const presetOpts = PRESETS.map((p, i) => { const o = document.createElement('option'); o.value = i; return o; });
function sortStarts() {
  const by = presetSort.value, here = by === 'near' ? posLonLat() : null, chosen = presetSel.value || '0';
  const all = PRESETS.map((p, i) => {
    const at = p.airfield ? AIRFIELDS.find((a) => a.id === p.airfield) : p, u = usedStarts.indexOf(p.name);
    return { p, i, name: placeName(p.name), d: here ? km(at, here) : 0, u: u < 0 ? Infinity : u };
  });
  if (by === 'name') all.sort((a, b) => a.name.localeCompare(b.name));
  else if (by === 'near') all.sort((a, b) => a.d - b.d);
  else if (by === 'used') all.sort((a, b) => (a.u === b.u ? a.i - b.i : a.u - b.u));
  for (const { name, i, d } of all) presetOpts[i].textContent = here ? `${kmText(d)} · ${name}` : name;
  presetSel.replaceChildren(...all.map(({ i }) => presetOpts[i]));
  presetSel.value = chosen;
}
presetSort.addEventListener('change', () => {
  try { localStorage.setItem('gbfs.startSort', presetSort.value); } catch { /* private mode */ }
  sortStarts(); presetSort.blur();
});
// (the aircraft has moved since: sorted again just before the list opens)
for (const e of ['pointerdown', 'focus']) presetSel.addEventListener(e, () => { if (presetSort.value === 'near') sortStarts(); });
presetSel.addEventListener('change', () => {
  const p = PRESETS[presetSel.value];
  usedStarts = [p.name, ...usedStarts.filter((n) => n !== p.name)].slice(0, 20);
  try { localStorage.setItem('gbfs.startUsed', JSON.stringify(usedStarts)); } catch { /* private mode */ }
  spawnPreset(p); sortStarts(); presetSel.blur();
});
$('targetsBtn').addEventListener('click', () => {
  const ll = posLonLat(), was = state.paused;
  state.paused = true;
  const r = ap.round, falling = r?.gift && targets.list[r.i];
  targets.edit(ll.lat, ll.lon, () => {
    state.paused = was;
    if (r && ap.round === r) { r.i = falling ? targets.list.indexOf(falling) : -1; r.retreat = false; }      // the list may be in another order now
  });
});
// the present round at one press (the same as choosing it under "Autopilot to" and switching it on)
$('giftFly').addEventListener('click', () => {
  $('giftFly').blur();
  if (ap.on && ap.round) { apEngage(false); return; }
  apSel.value = 'gifts';
  try { localStorage.setItem('gbfs.apDest', 'gifts'); } catch { /* private mode */ }
  apEngage(true);
});
const apSel = $('apDest');
{ const o = document.createElement('option'); o.value = 'fire'; o.textContent = 'Firefighting round (Splashbeak): scoop and drop'; apSel.append(o); }
{ const o = document.createElement('option'); o.value = 'gifts'; o.textContent = "Present round (Santa's sleigh): all targets"; apSel.append(o); }
const apOpts = AP_PLACES.map((p, i) => { const o = document.createElement('option'); o.value = i; o.textContent = p.name; apSel.append(o); return o; });
// the destinations can be sorted like the start places; heading hold and the rounds stay at the top
const apSort = $('apSort');
try { apSort.value = localStorage.getItem('gbfs.apSort') || 'list'; } catch { /* private mode */ }
if (apSort.selectedIndex < 0) apSort.value = 'list';
let usedDests = [];
try { usedDests = JSON.parse(localStorage.getItem('gbfs.apUsed')) || []; } catch { /* none yet */ }
function sortDests() {
  const by = apSort.value, here = by === 'near' ? posLonLat() : null, chosen = apSel.value;
  const all = AP_PLACES.map((p, i) => ({ p, i, o: apOpts[i], name: placeName(p.name) }));
  const found = apSel.querySelector('option[value="search"]');
  if (found) all.unshift({ p: ap.lastSearch, i: -1, o: found, name: `${ap.lastSearch.name} ${L('(last search)')}` });
  const own = apSel.querySelector('option[value="found"]');
  if (own) all.unshift({ p: ap.found, i: -2, o: own, name: `${ap.found.name} ${L('(searched)')}` });
  for (const e of all) {
    const u = usedDests.indexOf(e.p.name);
    e.u = u < 0 ? Infinity : u; e.d = here ? km(e.p, here) : 0;
    e.o.textContent = here ? `${kmText(e.d)} · ${e.name}` : e.name;
  }
  if (by === 'name') all.sort((a, b) => a.name.localeCompare(b.name));
  else if (by === 'near') all.sort((a, b) => a.d - b.d);
  else if (by === 'used') all.sort((a, b) => (a.u === b.u ? a.i - b.i : a.u - b.u));
  apSel.append(...all.map((e) => e.o));            // moves them, in this order, below the fixed ones
  apSel.value = chosen;
}
function usedDest() {
  if (!ap.dest) return;
  usedDests = [ap.dest.name, ...usedDests.filter((n) => n !== ap.dest.name)].slice(0, 20);
  try { localStorage.setItem('gbfs.apUsed', JSON.stringify(usedDests)); } catch { /* private mode */ }
  if (apSort.value === 'used') sortDests();
}
apSort.addEventListener('change', () => {
  try { localStorage.setItem('gbfs.apSort', apSort.value); } catch { /* private mode */ }
  sortDests(); apSort.blur();
});
for (const e of ['pointerdown', 'focus']) apSel.addEventListener(e, () => { if (apSort.value === 'near') sortDests(); });
// the last destination that was searched for (kept on this device)
function foundOption() {
  if (apSel.querySelector('option[value="found"]')) return;
  const o = document.createElement('option'); o.value = 'found'; o.textContent = ap.found.name; apSel.append(o);
}
try { ap.found = JSON.parse(localStorage.getItem('gbfs.apFound')); } catch { /* none yet */ }
if (ap.found) foundOption();
apSel.value = localStorage.getItem('gbfs.apDest') ?? '0';
if (apSel.value === 'search' || apSel.selectedIndex < 0) apSel.value = '0';
apSel.addEventListener('change', () => {
  try { localStorage.setItem('gbfs.apDest', apSel.value); } catch { /* private mode */ }
  if (ap.on) apEngage(true); else apShow();
  apSel.blur();
});
const apAgl = $('apAgl');
apAgl.value = localStorage.getItem('gbfs.apAgl') || '600';
ap.agl = Number(apAgl.value);
apAgl.addEventListener('change', () => { ap.agl = Number(apAgl.value); try { localStorage.setItem('gbfs.apAgl', apAgl.value); } catch { /* private mode */ } apAgl.blur(); });
const apRad = $('apRad');
apRad.value = localStorage.getItem('gbfs.apRad') || '0';
if (apRad.selectedIndex < 0) apRad.value = '0';
ap.radius = Number(apRad.value);
apRad.addEventListener('change', () => { ap.radius = Number(apRad.value); try { localStorage.setItem('gbfs.apRad', apRad.value); } catch { /* private mode */ } apRad.blur(); });
$('apSpd').addEventListener('input', (e) => {
  try { localStorage.setItem(`gbfs.apSpd.${ac.id}`, e.target.value); } catch { /* private mode */ }
  const r = apSpeedRange();
  $('apSpdVal').textContent = `${e.target.value} km/h${Number(e.target.value) === r.def ? ` ${L('(cruise)')}` : ''}`;
});
$('apBtn').addEventListener('click', () => { apEngage(); $('apBtn').blur(); });

// a search field: Enter or its button asks for the best matches; one match is taken at once, of several you pick
function searchField(field, button, hintId, listId, pick) {
  const input = $(field), hint = $(hintId), list = $(listId);
  let no = 0;
  const choose = (p) => { list.hidden = true; hint.textContent = ''; pick({ ...p, name: p.name.replace(/[<>]/g, '') }); input.blur(); };
  const go = async () => {
    const q = input.value.trim(), mine = ++no;
    list.hidden = true;
    if (!q) { hint.textContent = ''; return; }
    hint.textContent = L('Searching…');
    try {
      const found = await searchPlaces(q);
      if (mine !== no) return;            // a newer search is on its way
      if (!found.length) { hint.textContent = L('Nothing found.'); return; }
      if (found.length === 1) { choose(found[0]); return; }
      hint.textContent = '';
      showMatches(list, found, posLonLat(), choose);
    } catch { if (mine === no) hint.textContent = L('Search failed.'); }
  };
  $(button).addEventListener('click', go);
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); e.stopPropagation(); });
}
function goToPlace(p) {
  $('searchHint').textContent = [p.name, ...p.where.split(', ').slice(0, 2)].join(', ');
  ap.lastSearch = { name: p.name, lat: p.lat, lon: p.lon };
  let o = apSel.querySelector('option[value="search"]');
  if (!o) { o = document.createElement('option'); o.value = 'search'; apSel.prepend(o); }
  spawn(p.lat, p.lon, 0);
  sortDests();
}
searchField('search', 'searchBtn', 'searchHint', 'searchList', goToPlace);
// a destination for the autopilot: it is added to the list and chosen; already flying, it turns there
searchField('apSearch', 'apSearchBtn', 'apSearchHint', 'apSearchList', (p) => {
  ap.found = { name: p.name, lat: p.lat, lon: p.lon };
  try { localStorage.setItem('gbfs.apFound', JSON.stringify(ap.found)); } catch { /* private mode */ }
  foundOption();
  sortDests();
  apSel.value = 'found';
  $('apSearch').value = '';
  apSel.dispatchEvent(new Event('change'));
});

$('style').addEventListener('change', (e) => {
  settings.style = e.target.value;
  updateAttribution();
  for (const t of tiles.values()) if (t.mesh) { t.canvas = null; requestTexture(t, wantedLevel(t)); }
  e.target.blur();
});
$('detail').addEventListener('change', (e) => {
  settings.detail = parseInt(e.target.value, 10);
  for (const t of tiles.values()) if (t.mesh && tileDist(t) <= 1 && t.texLevel !== settings.detail) requestTexture(t, wantedLevel(t));
  e.target.blur();
});
let exagTimer;
$('exag').addEventListener('input', (e) => {
  const v = parseFloat(e.target.value);
  $('exagVal').textContent = `${dec(v)}×`;
  clearTimeout(exagTimer);
  exagTimer = setTimeout(() => {
    const ratio = v / settings.exag;
    settings.exag = v;
    state.pos.y *= ratio;
    camPos.y *= ratio;
    for (const t of tiles.values()) if (t.mesh) {
      t.mesh.geometry.dispose();
      t.mesh.geometry = buildGeometry(t.heights, world.M, v);
      t.mesh.scale.set(1, 1, 1);
    }
    buildings.rebuildAll();
    airfields.reset();
  }, 150);
});
$('toggleSettings').addEventListener('click', () => {
  const s = $('settings'); s.classList.toggle('collapsed');
  $('toggleSettings').textContent = s.classList.contains('collapsed') ? '▸' : '▾';
});

const actions = {
  cam: () => { state.camMode = (state.camMode + 1) % 4; viewReset(); updateCamera(0, true); },
  viewReset: () => { viewReset(); flash('View reset', 1); },
  reset: () => { if (!state.waiting) respawnHere(); },
  pause: () => { state.paused = !state.paused; },
  park: () => { if (!state.waiting) placeOnGround(); },
  turbo: () => { state.turbo = !state.turbo; },
  gear: () => {
    if (!ac.retract || state.crashed || state.waiting) return;
    if (state.onGround) { flash('The landing gear stays down on the ground', 2); return; }
    state.gearDown = !state.gearDown; state.gearHand = true; state.gearWarned = false;
    flash(state.gearDown ? 'Landing gear down' : 'Landing gear up', 1.5);
  },
  special: () => {
    if (ac.id === 'bumbletub') dropJumper();
    else if (ac.id === 'sleigh') dropPresent();
    else if (ac.scoop) dropWater();
    else if (ac.footLaunch) footLaunch();
    else if (ac.kind === 'glider') { if (state.winch) releaseWinch(); else if (state.onGround) startWinch(); else flash('No winch in the air<small>land, then J starts a new launch</small>'); }
  },
};
actions.autopilot = () => apEngage();
actions.fast = fastForward;
actions.padRight = () => (ap.on ? fastForward() : actions.turbo());       // the turbo is of no use to the autopilot
$('ffBtn').addEventListener('click', () => { $('ffBtn').blur(); fastForward(); });
actions.throttleStep = (d) => { state.throttle = THREE.MathUtils.clamp(Math.round((state.throttle + d) * 10) / 10, 0, 1); };
const mobile = setupMobile({ state, keys, actions });
const gamepad = setupGamepad({ actions, keys, flash });
const steerSel = $('steerMode');
steerSel.value = settings.steer;
steerSel.addEventListener('change', () => {
  settings.steer = steerSel.value;
  try { localStorage.setItem('gbfs.steer', settings.steer); } catch { /* private mode */ }
  steerSel.blur();
});
const ctlSel = $('controls');
ctlSel.value = mobile.pref;
ctlSel.addEventListener('change', () => { mobile.setPref(ctlSel.value); ctlSel.blur(); });
const sensIn = $('tiltSens');
const showSens = () => { $('tiltSensVal').textContent = `${dec(mobile.tilt.sens)}×`; };
sensIn.value = mobile.tilt.sens;
showSens();
sensIn.addEventListener('input', () => { mobile.setSens(parseFloat(sensIn.value)); showSens(); });
const sound = setupSound({ state });
const soundSel = $('sound'), volume = $('volume');
const showSound = () => {
  soundSel.value = sound.on ? 'on' : 'off'; volume.value = Math.round(sound.volume * 100);
  const b = document.getElementById('tSound');   // the touch button
  if (b) { b.textContent = L(sound.on ? 'SOUND' : 'MUTED'); b.classList.toggle('off', !sound.on); }
};
showSound();
soundSel.addEventListener('change', () => { sound.set(soundSel.value === 'on'); showSound(); soundSel.blur(); });
volume.addEventListener('input', () => sound.set(true, volume.value / 100));
actions.sound = () => { sound.set(!sound.on); showSound(); flash(sound.on ? 'Sound on' : 'Sound off', 1.2); };
// the aircraft picker and what changes with the aircraft (throttle label, special button)
const acSel = $('aircraft');
for (const a of AIRCRAFT) { const o = document.createElement('option'); o.value = a.id; o.textContent = a.name; acSel.append(o); }
acSel.addEventListener('change', () => { setAircraft(acSel.value); acSel.blur(); });
// how the picture is drawn: as it is, as manga or as drift comic (comic.js)
const lookSel = $('look');
lookSel.value = settings.look;
lookSel.addEventListener('change', () => {
  settings.look = lookSel.value; drift.value = settings.look === 'drift' ? 1 : 0; words.was = null;
  if (settings.look === 'real') comic.dispose();
  try { localStorage.setItem('gbfs.look', settings.look); } catch { /* private mode */ }
  lookSel.blur();
});

const wxSel = $('weather');
for (const id in WEATHER) { const o = document.createElement('option'); o.value = id; o.textContent = L(WEATHER_NAME[id]); wxSel.append(o); }
wxSel.value = settings.weather;
function setWeather(id) {
  settings.weather = wxSel.value = id;
  try { localStorage.setItem('gbfs.weather', id); } catch { /* private mode */ }
  if (id === 'random') nextWeather();
  weather.rate = 0.6;                            // chosen by hand it comes quickly
  if (id !== 'random') weather.set(id);
}
wxSel.addEventListener('change', () => { setWeather(wxSel.value); wxSel.blur(); });
const osmSel = $('osmBuildings');
osmSel.value = buildings.osmEnabled ? 'on' : 'off';
osmSel.addEventListener('change', () => { buildings.setOsm(osmSel.value === 'on'); osmSel.blur(); });
const heliSel = $('heliMode');
heliSel.value = settings.heliEasy ? 'easy' : 'real';
function setHeliMode(easy) {
  settings.heliEasy = easy;
  heliSel.value = easy ? 'easy' : 'real';
  try { localStorage.setItem('gbfs.heliEasy', String(easy)); } catch { /* private mode */ }
  if (ac.kind === 'heli' && !state.onGround) { state.throttle = 0.5; state.heliTarget = 0; }   // both modes hover at the middle
  showAircraftUI();
}
heliSel.addEventListener('change', () => { setHeliMode(heliSel.value === 'easy'); heliSel.blur(); });
// the controller's right stick click switches it
actions.heliMode = () => {
  if (ac.kind !== 'heli') return;
  setHeliMode(!settings.heliEasy);
  flash(settings.heliEasy ? 'Easy mode<small>holds the height and stops by itself — RT climbs, LT sinks</small>'
    : 'Realistic mode<small>RT / LT collective (about half hovers), the stick tilts the rotor, LB / RB pedals</small>', 3);
};
function showAircraftUI() {
  acSel.value = ac.id;
  apSpeedShow();
  $('heliModeRow').hidden = ac.kind !== 'heli';
  $('aircraftAbout').textContent = L(ac.about);
  const label = ac.throttleLabel?.[0] || { glider: 'Airbrake', balloon: 'Burner', heli: 'Collective' }[ac.kind] || 'Throttle';
  $('giftRow').hidden = ac.id !== 'sleigh';
  $('hThr').previousElementSibling.textContent = L(label);
  const tb = document.querySelector('#thrBox span');
  if (tb) tb.textContent = L(ac.throttleLabel?.[1] || { glider: 'BRK', balloon: 'BURN', heli: 'COLL' }[ac.kind] || 'THR');
  const sp = $('tSpecial');
  if (sp) { sp.hidden = !ac.special; sp.textContent = L(ac.special?.label || ''); sp.classList.toggle('wide', !ac.retract); }
  const gb = $('tGear');               // beside the special button, or a row of its own
  if (gb) { gb.hidden = !ac.retract; gb.classList.toggle('wide', !ac.special); }
  const easy = ac.kind === 'heli' && settings.heliEasy;
  document.body.classList.toggle('heliEasy', easy);
  const br = document.querySelector('#tBtns [data-a="brake"]');
  if (br) br.textContent = L(easy ? 'HOVER' : 'BRAKE');
}
sound.setAircraft(ac.sound);
showAircraftUI();
window.__sim = { weather, setWeather, camera, state, world, followOrigin, buildings, airfields, actions, spawn, mobile, sound, gamepad, setAircraft, ap, apNav, apHeli, gifts, fires, targets, lakes, get minimap() { return minimap; }, apCourse, wll, fireRun, groundHeight, scene, renderer, get plane() { return plane; }, get ac() { return ac; } };   // handy for debugging in the console

// Keep the phone's screen on while flying (Screen Wake Lock). The browser drops the lock when the page
// is hidden, so it is asked for again when you come back; it needs a tap or key press first.
let wakeLock = null;
async function keepAwake() {
  if (!('wakeLock' in navigator) || document.visibilityState !== 'visible' || (wakeLock && !wakeLock.released)) return;
  try { wakeLock = await navigator.wakeLock.request('screen'); } catch { /* not allowed (yet), e.g. before a tap or on battery saver */ }
}
for (const ev of ['pointerdown', 'keydown']) window.addEventListener(ev, keepAwake, { passive: true });
document.addEventListener('visibilitychange', keepAwake);
keepAwake();

window.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT') return;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  keys.add(e.code);
  if (e.repeat) return;
  if (e.code === 'KeyC') actions.cam();
  if (e.code === 'KeyV' || e.code === 'Numpad5') actions.viewReset();
  if (e.code === 'KeyZ' || e.code === 'KeyY') actions.autopilot();
  if (e.code === 'KeyR') actions.reset();
  if (e.code === 'KeyP') actions.pause();
  if (e.code === 'KeyG') actions.park();
  if (e.code === 'KeyT') actions.turbo();
  if (e.code === 'KeyM') actions.sound();
  if (e.code === 'KeyN') actions.map();
  if (e.code === 'KeyL') minimap.enlarge();
  if (e.code === 'KeyK' && !e.repeat) actions.fast();
  if (e.code === 'KeyJ') actions.special();
  if (e.code === 'KeyF') actions.gear();
  if (e.code === 'KeyI') settings.invert = !settings.invert;
  if (e.code === 'KeyH') $('help').style.display = $('help').style.display === 'none' ? '' : 'none';
});
window.addEventListener('keyup', (e) => keys.delete(e.code));
window.addEventListener('blur', () => keys.clear());

// ---------------------------------------------------------------- your own view: mouse, touch, keys
{
  const cv = renderer.domElement, pts = new Map();
  let pinch = 0;
  cv.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    try { cv.setPointerCapture(e.pointerId); } catch { /* fine without */ }
    if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); }
  });
  cv.addEventListener('pointermove', (e) => {
    const p = pts.get(e.pointerId);
    if (!p) return;
    if (pts.size === 1) viewTurn(-(e.clientX - p.x) * 0.006, (e.clientY - p.y) * 0.005);
    p.x = e.clientX; p.y = e.clientY;
    if (pts.size === 2) {
      const [a, b] = [...pts.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinch > 0 && d > 0) viewZoom(pinch / d);
      pinch = d;
    }
  });
  const up = (e) => { pts.delete(e.pointerId); pinch = 0; };
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) cv.addEventListener(ev, up);
  cv.addEventListener('wheel', (e) => { e.preventDefault(); viewZoom(Math.exp(e.deltaY * (e.deltaMode ? 0.05 : 0.0015))); }, { passive: false });
  cv.addEventListener('dblclick', () => actions.viewReset());
}
function viewKeys(dt) {
  const t = dt * 1.6;
  if (keys.has('Numpad4')) viewTurn(t, 0);
  if (keys.has('Numpad6')) viewTurn(-t, 0);
  if (keys.has('Numpad8')) viewTurn(0, t * 0.6);
  if (keys.has('Numpad2')) viewTurn(0, -t * 0.6);
  if (keys.has('PageUp') || keys.has('Numpad9')) viewZoom(Math.exp(-dt * 1.2));
  if (keys.has('PageDown') || keys.has('Numpad3')) viewZoom(Math.exp(dt * 1.2));
}
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ---------------------------------------------------------------------------
// The overview map (minimap.js)
// ---------------------------------------------------------------------------
// The way the autopilot is going to fly from here, as it stands now: { name, pts, circle, ray, turn }
// in world metres. pts: the points still to come; circle: it circles there; ray: it holds this heading.
const tr = L;            // (in here L is the landing)
function apCourse() {
  if (!ap.on) return null;
  const F = ap.fire, L = F ? F.L : ap.land;
  const place = ap.dest ? destName(ap.dest.name) : '';
  if (F) {
    const f = fires.nearest(state.pos.x, state.pos.z), name = `${tr('Fire:')} ${tr(FIRE_PHASE[F.phase] ?? '')}`;
    if (F.run && L && ['lake', 'final', 'skim'].includes(F.phase)) {
      const end = apWorld(L, FIRE_RUN, 0), next = fires.nearest(end.x, end.z);
      return { name, turn: L.R, pts: [...(F.phase === 'lake' ? L.wps : []), ...(F.phase === 'skim' ? [] : [apWorld(L, 0, 0)]), end, ...(next ? [next] : [])] };
    }
    if (f && ['climb', 'fire', 'after'].includes(F.phase)) return { name, pts: [f] };
    return { name, pts: [], circle: fires.center ? { ...fires.center, r: 1500 } : null };
  }
  if (ap.round) {
    // the target it is on, then the others: always the nearest next, or as the list is sorted
    const cur = targets.list[ap.round.i], rest = targets.list.filter((t) => !t.done && t !== cur && t.x !== undefined), pts = cur && !cur.done ? [cur] : [];
    let at = pts[0] ?? state.pos;
    while (rest.length) {
      let k = 0;
      if (targets.order === 'near') rest.forEach((t, i) => { if (Math.hypot(t.x - at.x, t.z - at.z) < Math.hypot(rest[k].x - at.x, rest[k].z - at.z)) k = i; });
      [at] = rest.splice(k, 1); pts.push(at);
    }
    return { name: `${tr('Presents:')} ${targets.left} ${tr('to go')}`, pts };
  }
  if (L) {
    const mid = L.af.length / 2 - Math.min(300, L.af.length * 0.15);        // the runway's middle, from the aim point
    if (ac.kind === 'heli') return { name: L.af.name, pts: [apWorld(L, mid, 0)] };
    const { s } = apLocal(L);
    const name = `${L.af.name}${L.phase === 'approach' ? '' : ` · ${tr(AP_PHASE[L.phase])}`}`;
    if (L.phase === 'goaround') return { name, pts: [], ray: L.hdg };
    return { name, turn: L.R, pts: [...(L.phase === 'approach' ? L.wps : []), ...(s < -50 ? [apWorld(L, 0, 0)] : []), apWorld(L, Math.max(s, mid), 0)] };
  }
  if (!ap.dest) return { name: `${tr('Heading')} ${Math.round(ap.hdg)}°`, pts: [], ray: ap.hdg };
  const w = lonLatToWorld(ap.dest.lon, ap.dest.lat);
  if (ap.arrived) return { name: `${tr('Over')} ${place}`, pts: [], circle: { ...w, r: apCircle() } };
  return { name: place, pts: [w] };
}
const mapUnits = (p) => { const t = worldToTile(p.x, p.z); return { x: t.x / 2 ** Z, y: t.y / 2 ** Z }; };
const runwayMarks = AIRFIELDS.map((a) => { const t = lonLatToTile(a.lon, a.lat, 0); return { x: t.x, y: t.y, kind: 'runway', hdg: a.hdg, len: a.length }; });
// Skip ahead to a point of the autopilot's route, chosen on the overview map: { x, y } in map units, leg: which of the
// course's points it is on the way to. The aircraft starts again there, in the air, and the autopilot flies on. The
// targets it passes on the way get their presents. It never starts right on top of the next target or on the final:
// there is always some way left to come down and line up.
function skipTo(p) {
  if (!ap.on || state.crashed || state.waiting) return;
  if (ap.fire) { flash('The firefighting round cannot skip ahead<small>use fast forward (K)</small>'); return; }
  const c = apCourse(), pts = c.pts, from = posLonLat();
  const ll = (q) => { const r = tileToLonLat(q.x * 2 ** Z, q.y * 2 ** Z, Z); r.lon = wrapLon(r.lon); return r; };
  const ends = pts.map((q) => wll(q.x, q.z)), end = ends[p.leg], start = p.leg ? ends[p.leg - 1] : from;
  const round = ap.round, dest = ap.dest, af = !round && dest?.airfield ? AIRFIELDS.find((a) => a.id === dest.airfield) : null;
  let to = ll(p), agl = ap.agl, hdg = end ? gcCourse(to, end) : ap.hdg;
  if (af && ac.kind !== 'heli') {
    // far enough out it simply flies on; closer, it starts behind the final approach, lined up with the runway
    const pos = state.pos.clone(), { ox, oy, lat0, M } = world;
    setWorld(af.lat, af.lon);
    const w = lonLatToWorld(to.lon, to.lat); state.pos.set(w.x, pos.y, w.z);
    const L = apLandSetup(), out = L.dFinal + 2 * L.R;
    if (Math.hypot(w.x - L.ax, w.z - L.az) < out + 2 * L.R) { const q = apWorld(L, -out, 0); to = wll(q.x, q.z); hdg = L.hdg; agl = Math.max(150, out * GLIDE); }
    state.pos.copy(pos); Object.assign(world, { ox, oy, lat0, M });
  } else if (end) {
    const min = Math.max(1500, state.speed * 20) / 1000, leg = km(start, end), d = km(to, end);
    if (leg <= min) to = start;
    else if (d < min) { const q = gcRoute(end, start)[0], f = min / km(end, q); to = { lat: end.lat + (q.lat - end.lat) * f, lon: end.lon + wrapLon(q.lon - end.lon) * f }; }
    hdg = gcCourse(to, end);
    if (round) agl = km(to, end) < 2.5 ? 120 : Math.min(agl, 300);
  }
  const way = km(from, to);
  if (way < 0.3 || p.leg === 0 && end && km(to, end) >= km(from, end)) { flash('Almost there already', 1.5); return; }
  let gave = 0;
  if (round) for (const t of pts.slice(0, p.leg)) if (!t.done) { t.done = true; gave++; }
  const keep = { ff: ap.ff, arrived: false, hdg: (hdg + 360) % 360 }, { dropped, roofs } = gifts;
  spawn(to.lat, to.lon, hdg, { agl: agl * settings.exag });
  state.spawnTop = agl;
  Object.assign(gifts, { dropped, roofs });
  Object.assign(ap, keep, { on: true, dest, takeoff: null, fire: null, round: round && { i: targets.list.indexOf(pts[p.leg]), gift: null, retreat: false, at: 0 } });
  ap.land = af && ac.kind !== 'airship' ? apLandSetup() : null;
  apShow();
  const far = way < 10 ? dec(way) : whole(way);
  flash(ed(`▶▶ ${far} km skipped${gave ? `<small>${gave} present${gave > 1 ? 's' : ''} delivered on the way</small>` : ''}`,
    `▶▶ ${far} km vorgespult${gave ? `<small>${gave} ${gave > 1 ? 'Geschenke' : 'Geschenk'} unterwegs verteilt</small>` : ''}`), 3);
}
const minimap = setupMinimap({
  get: () => {
    if (state.waiting) return null;
    const metre = 1 / (world.M * 2 ** Z), c = apCourse();
    let course = null;
    if (c) {
      // long legs along the great circle, as the autopilot flies them
      let left = 0, at = posLonLat(), x = mapUnits(state.pos).x;
      const pts = [];
      for (const [leg, p] of c.pts.entries()) {
        const to = wll(p.x, p.z), d = km(at, to);
        for (const q of d > 50 ? gcRoute(at, to) : [to]) {
          const u = lonLatToTile(q.lon, q.lat, 0);
          x = u.x + Math.round(x - u.x);            // the short way across the date line
          pts.push({ x, y: u.y, leg });
        }
        left += d * 1000; at = to;
      }
      course = { name: c.name, ray: c.ray, left, turn: (c.turn || 0) * metre, pts, circle: c.circle && { ...mapUnits(c.circle), r: c.circle.r * metre } };
    }
    return { ...mapUnits(state.pos), hdg: headingOf(state.q), speed: state.speed, metre, course };
  },
  onPick: skipTo,
  marks: () => [...runwayMarks,
    ...(ac.scoop ? fires.list.filter((f) => f.s > 0).map((f) => ({ ...mapUnits(f), kind: 'fire' })) : []),
    ...(ac.id === 'sleigh' ? targets.list.filter((t) => t.x !== undefined).map((t) => ({ ...mapUnits(t), kind: 'target', done: t.done })) : [])],
});
actions.map = () => minimap.toggle();

// ---------------------------------------------------------------------------
// Main loop
// ---------------------------------------------------------------------------
let last = performance.now(), tileTimer = 0;
let padInput = null;                 // the controller, read every frame (its buttons work while paused)
let ffNow = 1;           // how many steps of flight this picture has
function frame(now) {
  ffNow = 1;
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  padInput = gamepad.read();

  if (state.waiting) {
    const g = groundHeight(state.pos.x, state.pos.z);
    if (g !== null) {
      state.pos.y = g + (state.spawnAgl || 600);
      if (state.spawnTop) { state.pos.y = Math.max(state.pos.y, apHeightTarget(state.spawnTop)); state.spawnTop = 0; }      // hills ahead
      state.waiting = false;
      if (state.spawnOnGround) placeOnGround(true);
      updateCamera(dt, true);
    }
  } else if (!state.crashed && !state.paused) {
    ffNow = flightSteps();
    for (let k = 0; k < ffNow && (k === 0 || ap.on && !state.crashed); k++) { stepFlight(dt); followOrigin(); }
  }

  const p = worldToTile(state.pos.x, state.pos.z);
  planeTile = p;
  tileTimer -= dt;
  if (tileTimer <= 0) {
    updateTiles();
    const gb = groundHeight(state.pos.x, state.pos.z);
    buildings.update(state.pos.x, state.pos.z, gb === null ? 0 : state.pos.y - gb);
    airfields.update();
    updateClouds();
    tileTimer = 0.25;
  }
  pump();

  plane.position.copy(state.pos);
  plane.quaternion.copy(state.q);
  const off = state.paused || state.crashed;
  animateAircraft(ac, plane, dt, off ? 0 : ac.kind === 'heli' ? 1 : ac.kind === 'glider' ? 0 : state.throttle,
    { rotor: off ? 0 : 1, flame: off ? 0 : ac.kind === 'balloon' ? state.burner : state.ab ? 1 : 0, speed: state.speed, gear: state.gearPos });
  sound.update(dt);
  viewKeys(dt);
  updateCamera(dt * ffNow);
  stepWeather(dt);
  stepSnow(dt);
  aimPresent(now); stepWorld(dt * ffNow, now);
  updateHUD();
  minimap.step(now);
  if (settings.look === 'manga') words.update(state, dt, ac.sound?.type === 'jet');
  if (settings.look === 'real') renderer.render(scene, camera);
  else comic.draw(renderer, scene, camera, document.body.classList.contains('touch') ? 2 : 4);
  requestAnimationFrame(frame);
}

updateAttribution();
spawnPreset(PRESETS[0]);
// the menu's language: the button shows the other one
function showLang() {
  const menu = $('settings'), de = getLang() === 'de', b = $('langBtn');
  menu.lang = getLang();
  translate(menu);
  for (const id of ['hud', 'help', 'touchUI', 'turnHint']) if ($(id)) { $(id).lang = getLang(); translate($(id)); }
  buildCompass(); minimap.translate(); updateAttribution();
  b.textContent = de ? 'EN' : 'DE'; b.title = de ? 'In English' : 'Auf Deutsch'; b.lang = de ? 'en' : 'de';
  b.setAttribute('aria-label', b.title);
  for (const o of acSel.options) o.textContent = L(aircraftById(o.value).name);
  for (const o of wxSel.options) if (WEATHER_NAME[o.value]) o.textContent = L(WEATHER_NAME[o.value]);
  $('exagVal').textContent = `${dec(Number($('exag').value))}×`;
  sortStarts(); sortDests(); showAircraftUI(); apShow(); showSens(); showSound();
}
$('langBtn').addEventListener('click', () => { setLang(getLang() === 'de' ? 'en' : 'de'); showLang(); $('langBtn').blur(); });
showLang();
requestAnimationFrame(frame);
