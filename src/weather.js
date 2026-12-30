// The weather: what you choose in the menu, or a random one that changes while you fly. Every kind
// is a row of numbers; a change glides from one row to the next. It sets the light, the sky, how far
// you see, a layer of cloud (you can fly through it, above it the sun shines), rain, snow, lightning,
// the wind, gusts, and how strong the thermals are. main.js asks for the wind and the thermals.
import * as THREE from 'three';
import { drift, ground, groundPars, plain } from './comic.js';

// far: how far you see (m); fog: colour of the haze; top, bottom: the sky; sun, hemi: the light;
// cumulus: share of the small clouds; thermal: strength of the rising air under them; deck: how closed
// the cloud layer is, at base (m above the ground); under: its colour from below; wind: factor; gust 0–1
const FAIR = { far: 1e5, fog: 0xc9dcef, top: 0x0c3395, bottom: 0x94b8db, sun: 2, hemi: 1.1, cumulus: 1, thermal: 1,
  deck: 0, base: 1400, under: 0xc4cad0, wind: 1, gust: 0, rain: 0, snow: 0, flash: 0, white: 0 };
export const WEATHER = {
  fair: { ...FAIR },
  clear: { ...FAIR, fog: 0xd6e6f5, top: 0x0a3da6, bottom: 0xa3c6e8, sun: 2.3, cumulus: 0, thermal: 0.4, wind: 0.5 },
  windy: { ...FAIR, cumulus: 0.7, thermal: 0.6, wind: 2.1, gust: 0.8 },
  cloudy: { ...FAIR, far: 15000, fog: 0xb4bec7, top: 0x8f9ba6, bottom: 0xb4bec7, sun: 0.55, hemi: 1.35, cumulus: 0, thermal: 0.15,
    deck: 1, base: 1100, under: 0xb2bac1, wind: 1.1, gust: 0.15 },
  rain: { ...FAIR, far: 7000, fog: 0x8d98a1, top: 0x6f7a83, bottom: 0x8d98a1, sun: 0.2, hemi: 1.15, cumulus: 0, thermal: 0,
    deck: 1, base: 800, under: 0x828c94, wind: 1.4, gust: 0.35, rain: 0.65 },
  storm: { ...FAIR, far: 6000, fog: 0x626c75, top: 0x454e57, bottom: 0x626c75, sun: 0.08, hemi: 0.85, cumulus: 0, thermal: 0,
    deck: 1, base: 900, under: 0x4d565e, wind: 1.9, gust: 1, rain: 1, flash: 1 },
  fog: { ...FAIR, far: 450, fog: 0xcfd5d9, top: 0xcfd5d9, bottom: 0xcfd5d9, sun: 0.4, hemi: 1.35, cumulus: 0, thermal: 0,
    deck: 1, base: 200, under: 0xcfd5d9, wind: 0.3 },
  snow: { ...FAIR, far: 2600, fog: 0xc0c8cf, top: 0xaab3bb, bottom: 0xc0c8cf, sun: 0.3, hemi: 1.35, cumulus: 0, thermal: 0,
    deck: 1, base: 700, under: 0xb4bcc3, wind: 0.9, gust: 0.15, snow: 1, white: 0.62 },
};
export const WEATHER_NAME = { fair: 'Fair, small clouds', clear: 'Clear sky', windy: 'Sunny and windy', cloudy: 'Overcast', rain: 'Rain',
  storm: 'Thunderstorm', fog: 'Fog', snow: 'Snowfall' };
const COLOURS = ['fog', 'top', 'bottom', 'under'];
const { clamp, lerp, smoothstep } = THREE.MathUtils;

/** Roughly how warm it is at the ground (°C), by latitude, season and height: decides rain or snow. */
export function roughTemp(lat, height = 0, date = new Date()) {
  const day = (date - new Date(date.getFullYear(), 0, 0)) / 864e5;
  const summer = -Math.cos((day - 20) / 365 * 2 * Math.PI) * (lat < 0 ? -1 : 1);      // −1 late January … 1 late July
  return 28 - Math.abs(lat) * 0.37 + summer * Math.abs(lat) * 0.18 - height * 0.0065;
}
/** The next random weather: not the same again, snow only where it is cold, rain only where it is not. */
export function randomWeather(temp, not, random = Math.random) {
  const odds = { fair: 3, clear: 2, windy: 1.5, cloudy: 2, rain: temp > 0 ? 2 : 0, storm: temp > 8 ? 1.3 : 0, fog: 1, snow: temp < 3 ? 2.5 : 0 };
  delete odds[not];
  let r = random() * Object.values(odds).reduce((a, b) => a + b, 0);
  for (const [id, o] of Object.entries(odds)) if ((r -= o) < 0) return id;
  return 'fair';
}

const NOISE = `
  float wHash(vec2 p){ p = mod(p, 256.0); return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  float wNoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(wHash(i), wHash(i + vec2(1, 0)), f.x), mix(wHash(i + vec2(0, 1)), wHash(i + vec2(1, 1)), f.x), f.y); }`;
const CELL = 1800, DECK = 60;        // size of the cloud lumps, half the thickness of the layer (m)

export class Weather {
  /** hooks: thunder(distance in m) is called when it should be heard; flash effects stay off when `calm`. */
  constructor(scene, { sky, sun, hemi, thunder = () => {}, calm = false }) {
    Object.assign(this, { scene, sky, sun, hemi, thunder, calm });
    this.id = 'fair'; this.rate = 0.3;
    this.v = { ...WEATHER.fair }; this.c = {};
    for (const k of COLOURS) this.c[k] = this.raw(k, WEATHER.fair[k]);
    this.to = Object.fromEntries(Object.entries(WEATHER).map(([id, w]) => [id, Object.fromEntries(COLOURS.map((k) => [k, this.raw(k, w[k])]))]));
    this.t = 0; this.above = 0; this.inside = 0; this.deckY = null; this.light = 0; this.nextFlash = 5; this.rumbles = [];
    this.snowCover = { value: 0 };           // shared by all terrain tiles
    this.drift = new THREE.Vector2(); this.camV = new THREE.Vector3(); this.camP = null;
    this.makeDeck(); this.makeRain(); this.makeBolt();
  }
  // the sky's own shader writes its colours as they are shown; the haze is a normal colour
  raw(k, hex) { return k === 'top' || k === 'bottom' ? new THREE.Color().setHex(hex, THREE.LinearSRGBColorSpace) : new THREE.Color(hex); }

  set(id, now = false) {
    this.id = WEATHER[id] ? id : 'fair';
    if (!now) return;
    Object.assign(this.v, WEATHER[this.id]);
    for (const k of COLOURS) this.c[k].copy(this.to[this.id][k]);
    this.deckY = null;
  }

  makeDeck() {
    const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
      uOff: { value: new THREE.Vector2() }, uUnder: { value: new THREE.Color() }, uTop: { value: new THREE.Color(0xf4f7fa) },
      uLight: { value: 1 }, uOpacity: { value: 0 } }]);
    const mat = new THREE.ShaderMaterial({ uniforms, fog: true, transparent: true, side: THREE.DoubleSide,
      vertexShader: `#include <common>
        #include <fog_pars_vertex>
        #include <logdepthbuf_pars_vertex>
        uniform vec2 uOff; varying vec2 vP; varying float vH; ${NOISE}
        void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vP = (w.xz + uOff) / ${CELL}.0;
          vH = wNoise(vP); w.y += (vH - 0.5) * 90.0;
          vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;
          #include <logdepthbuf_vertex>
          #include <fog_vertex>
        }`,
      fragmentShader: `#include <common>
        #include <fog_pars_fragment>
        #include <logdepthbuf_pars_fragment>
        uniform vec3 uUnder, uTop; uniform float uLight, uOpacity; varying vec2 vP; varying float vH; ${NOISE}
        void main(){
          #include <logdepthbuf_fragment>
          float n = vH * 0.45 + wNoise(vP * 3.0) * 0.3 + wNoise(vP * 9.0) * 0.17 + wNoise(vP * 27.0) * 0.08;
          bool below = gl_FrontFacing;
          vec3 c = below ? uUnder * (0.78 + 0.5 * n) * uLight : uTop * (0.66 + 0.45 * n);
          gl_FragColor = vec4(c, uOpacity);
          #include <colorspace_fragment>
          #include <fog_fragment>
        }` });
    const geo = new THREE.PlaneGeometry(1, 1, 110, 110); geo.rotateX(Math.PI / 2);     // its front looks down
    this.deck = new THREE.Mesh(geo, plain(mat));
    this.deck.frustumCulled = false; this.deck.visible = false;
    this.scene.add(this.deck);
  }

  makeRain() {
    const N = 3200, R = 32, pos = new Float32Array(N * 6), end = new Float32Array(N * 2);
    for (let i = 0; i < N; i++) {
      for (let k = 0; k < 3; k++) pos[i * 6 + k] = pos[i * 6 + 3 + k] = Math.random() * 2 * R;
      end[i * 2 + 1] = 1;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('end', new THREE.BufferAttribute(end, 1));
    this.rain = new THREE.LineSegments(geo, plain(new THREE.ShaderMaterial({ transparent: true, depthWrite: false,
      uniforms: { uFall: { value: new THREE.Vector3() }, uStreak: { value: new THREE.Vector3() }, uCam: { value: new THREE.Vector3() }, uAlpha: { value: 0 } },
      vertexShader: `#include <common>
        #include <logdepthbuf_pars_vertex>
        attribute float end; uniform vec3 uFall, uStreak, uCam; varying float vA;
        void main(){ vec3 p = mod(position + uFall - uCam, ${2 * R}.0) - ${R}.0;
          float d = length(p); vA = smoothstep(3.0, 7.0, d) * (1.0 - smoothstep(${R * 0.6}, ${R}.0, d)) * (1.0 - 0.7 * end);
          gl_Position = projectionMatrix * viewMatrix * vec4(p + uCam + uStreak * end, 1.0);
          #include <logdepthbuf_vertex>
        }`,
      fragmentShader: `#include <common>
        #include <logdepthbuf_pars_fragment>
        uniform float uAlpha; varying float vA;
        void main(){
          #include <logdepthbuf_fragment>
          gl_FragColor = vec4(0.84, 0.88, 0.92, vA * uAlpha); }` })));
    this.rain.frustumCulled = false; this.rain.visible = false; this.rain.renderOrder = 5; this.rain.box = 2 * R; this.rain.n = N;
    this.fall = new THREE.Vector3();
    this.scene.add(this.rain);
  }

  makeBolt() {
    this.boltGeo = new THREE.BufferGeometry();
    this.boltGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(90 * 9), 3));
    this.bolt = new THREE.Mesh(this.boltGeo, plain(new THREE.MeshBasicMaterial({ color: 0xf3f0ff, fog: false, transparent: true, side: THREE.DoubleSide })));
    this.bolt.frustumCulled = false; this.bolt.visible = false;
    this.scene.add(this.bolt);
  }
  /** One lightning: a jagged strip from the clouds to the ground, 1.5 to 5 km away; the thunder follows. */
  strike(camera, ground) {
    const a = Math.random() * 2 * Math.PI, d = 1500 + Math.random() * 3500, top = this.deckY ?? camera.position.y + 900;
    const x0 = camera.position.x + Math.sin(a) * d, z0 = camera.position.z - Math.cos(a) * d, g = ground(x0, z0) ?? top - 900;
    const sx = Math.cos(a), sz = Math.sin(a), p = this.boltGeo.attributes.position.array;     // it faces the camera
    let n = 0;
    const strip = (x, y, z, to, w, steps, lean) => {
      const dy = (to - y) / steps;
      for (let i = 0; i < steps && n < 90 * 9 - 18; i++) {
        const s = (Math.random() - 0.5) * 90 + lean, nx = x + sx * s, ny = y + dy, nz = z + sz * s, q = w * (1 - i / steps * 0.5);
        for (const [px, py, pz, o] of [[x, y, z, -q], [x, y, z, q], [nx, ny, nz, -q], [nx, ny, nz, -q], [x, y, z, q], [nx, ny, nz, q]]) {
          p[n++] = px + sx * o; p[n++] = py; p[n++] = pz + sz * o;
        }
        if (w > 3 && Math.random() < 0.22) strip(nx, ny, nz, ny + dy * 4, w * 0.4, 5, (Math.random() - 0.5) * 120);
        x = nx; y = ny; z = nz;
      }
    };
    strip(x0, top, z0, g, 3 + d / 900, 20, 0);
    this.boltGeo.setDrawRange(0, n / 3); this.boltGeo.attributes.position.needsUpdate = true;
    this.light = 1;
    this.rumbles.push({ at: this.t + d / 343, d });
  }

  /** Gusts, each −1 … 1 times their strength: roll and pitch shake the aircraft, up lifts and drops it. */
  gusts(agl) {
    const k = this.v.gust * clamp((agl - 5) / 150, 0.08, 1), t = this.t;
    if (k < 0.02) return null;
    return { roll: k * (Math.sin(t * 0.83) * 0.5 + Math.sin(t * 2.1 + 1) * 0.35 + Math.sin(t * 4.7 + 2) * 0.15),
      pitch: k * (Math.sin(t * 0.61 + 3) * 0.5 + Math.sin(t * 1.7) * 0.35 + Math.sin(t * 5.3) * 0.15),
      up: k * (Math.sin(t * 0.47 + 1) * 0.6 + Math.sin(t * 1.3 + 4) * 0.4) };
  }

  /** Once a frame. base: how far the terrain reaches { near, far }; ground(x, z): its height; wind: the air's movement (m/s). */
  step(dt, camera, { base, ground, wind, shift }) {
    const v = this.v, w = WEATHER[this.id], k = 1 - Math.exp(-dt * this.rate), closed = v.deck > 0.02;
    this.t += dt;
    for (const key in w) {
      if (COLOURS.includes(key)) this.c[key].lerp(this.to[this.id][key], k);
      else if (key === 'far') v.far = Math.exp(lerp(Math.log(v.far), Math.log(w.far), k));
      else if (key === 'base' && !closed) v.base = w.base;            // no layer to be seen yet: it starts at its height
      else v[key] += (w[key] - v[key]) * k;
    }
    const cam = camera.position;

    // the layer of cloud: over the ground around here, following it slowly
    const g = ground(cam.x, cam.z);
    if (g !== null) this.deckY = this.deckY === null || !closed ? g + v.base : this.deckY + (g + v.base - this.deckY) * (1 - Math.exp(-dt / 40));
    const y = this.deckY ?? 1e6, on = closed ? smoothstep(v.deck, 0, 0.7) : 0;
    this.above = on * smoothstep(cam.y, y, y + DECK * 1.5);
    this.inside = on * (1 - smoothstep(Math.abs(cam.y - y), DECK * 0.5, DECK * 1.6));
    const up = this.above, F = WEATHER.clear, C = this.to.clear;

    // how far you see; inside the cloud next to nothing
    let far = Math.min(base.far, lerp(Math.min(v.far, base.far), base.far, up));
    far = Math.exp(lerp(Math.log(far), Math.log(110), this.inside));
    const fog = this.scene.fog;
    fog.far = far; fog.near = Math.min(base.near, far * (v.far < base.far ? lerp(0.05, 0.3, up) : 1)) * (1 - this.inside);
    this.light = Math.max(0, this.light - dt * 3.2);
    const fl = this.calm ? 0 : this.light ** 2 * (1 - up);
    fog.color.copy(this.c.fog).lerp(C.fog, up);
    const U = this.sky.material.uniforms;
    U.top.value.copy(this.c.top).lerp(C.top, up); U.bottom.value.copy(this.c.bottom).lerp(C.bottom, up);
    if (this.inside > 0) { const s = tmpC.copy(fog.color).convertLinearToSRGB(); U.top.value.lerp(s, this.inside); U.bottom.value.lerp(s, this.inside); }
    if (fl) { fog.color.lerp(FLASH, fl * 0.35); U.top.value.lerp(FLASH, fl * 0.35); U.bottom.value.lerp(FLASH, fl * 0.35); }
    this.sun.intensity = lerp(v.sun, F.sun, up);
    this.hemi.intensity = lerp(v.hemi, F.hemi, up) + fl * 1.6;
    this.snowCover.value = v.white;

    this.drift.x = (this.drift.x - wind.x * dt) % (CELL * 256); this.drift.y = (this.drift.y - wind.z * dt) % (CELL * 256);
    const d = this.deck;
    d.visible = on > 0 && this.deckY !== null;
    if (d.visible) {
      const size = base.far * 2.7, step = size / 110;
      d.scale.set(size, 1, size);
      d.position.set(Math.round(cam.x / step) * step, y, Math.round(cam.z / step) * step);
      const u = d.material.uniforms;
      u.uOff.value.set((shift.x + this.drift.x) % (CELL * 256), (shift.z + this.drift.y) % (CELL * 256));
      u.uUnder.value.copy(this.c.under); u.uLight.value = 1 + fl * 0.7; u.uOpacity.value = on;
    }

    // rain: streaks as long as they move in a moment, seen from the moving aircraft
    if (this.camP && dt > 0) {
      tmpV.copy(cam).sub(this.camP).divideScalar(dt);
      if (tmpV.length() < 900) this.camV.lerp(tmpV, 1 - Math.exp(-dt * 5));
    }
    (this.camP ??= new THREE.Vector3()).copy(cam);
    const wet = v.rain * (1 - up);
    this.wet = wet; this.flakes = v.snow * (1 - up);
    this.rain.visible = wet > 0.02;
    if (this.rain.visible) {
      tmpV.set(wind.x, -9, wind.z);
      this.fall.addScaledVector(tmpV, dt);
      for (const a of ['x', 'y', 'z']) this.fall[a] %= this.rain.box;
      const u = this.rain.material.uniforms;
      u.uFall.value.copy(this.fall); u.uCam.value.copy(cam);
      u.uStreak.value.copy(tmpV).sub(this.camV).multiplyScalar(-0.03).clampLength(0.25, 2.2);
      u.uAlpha.value = 0.3 + 0.25 * wet;
      this.rain.geometry.setDrawRange(0, 2 * Math.round(this.rain.n * wet));
    }

    // lightning, and its thunder three seconds later per kilometre
    if (v.flash > 0.6 && (this.nextFlash -= dt) < 0) { this.nextFlash = 5 + Math.random() * 14; this.strike(camera, ground); }
    this.bolt.visible = this.light > 0.25; this.bolt.material.opacity = Math.min(1, this.light * 1.5);
    this.rumbles = this.rumbles.filter((r) => { if (r.at > this.t) return true; this.thunder(r.d); return false; });
  }
}
const tmpC = new THREE.Color(), tmpV = new THREE.Vector3(), FLASH = new THREE.Color(0xdfe4ff);

/** Lets a terrain material turn white as snow falls (cover: the shared uniform). */
export function snowy(mat, cover) {
  mat.onBeforeCompile = (s) => {
    s.uniforms.uSnow = cover; s.uniforms.uDrift = drift;
    s.fragmentShader = `uniform float uSnow;\n${groundPars}\n${s.fragmentShader}`.replace('#include <map_fragment>',
      `#include <map_fragment>\n  ${ground}\n  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.9, 0.95), uSnow);`);
  };
  mat.customProgramCacheKey = () => 'snowy';
  return plain(mat);
}
