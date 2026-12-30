// Drawn styles, as in the racing game: the finished picture is redrawn with ink. 'manga': strong flat colours, shade as printed
// dots, sounds written into the picture, but only on what stands or flies there: buildings, aircraft, things that are dropped. The map, the sky and
// the weather stay as they are (see plain()). 'drift': the drift comic's clean paint, thin ink, lime land with lavender towns and
// roads (the terrain's part is in ground(), used by weather.js' terrain material).
import * as THREE from 'three';

export const LOOKS = ['real', 'manga', 'drift'];
export const drift = { value: 0 };          // shared uniform of all terrain tiles

/** What the manga style leaves alone: the map, sky, clouds, weather, smoke. The picture's alpha says how much of a pixel is to be drawn; such a
 *  material paints its colour as always, but takes that mark away, as far as it covers what is behind it. */
export function plain(mat) {
  const see = mat.transparent, add = mat.blending === THREE.AdditiveBlending;
  return Object.assign(mat, { blending: THREE.CustomBlending, blendSrc: see ? THREE.SrcAlphaFactor : THREE.OneFactor, blendDst: add ? THREE.OneFactor : see ? THREE.OneMinusSrcAlphaFactor : THREE.ZeroFactor,
    blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: add ? THREE.OneFactor : see ? THREE.OneMinusSrcAlphaFactor : THREE.ZeroFactor });
}

/** GLSL for the terrain: the map in the drift comic's colours. Writing and contour lines stay readable. */
export const groundPars = `uniform float uDrift;
vec3 comicLand(vec3 c) {
  float hi = max(c.r, max(c.g, c.b)), lo = min(c.r, min(c.g, c.b)), sat = (hi - lo) / max(hi, .001), lum = dot(c, vec3(.3, .59, .11));
  float water = smoothstep(.02, .12, c.b - max(c.r, c.g * .92)), green = smoothstep(.0, .1, c.g - max(c.r, c.b)), warm = smoothstep(.12, .4, c.r - c.b) * (1. - green), line = warm * smoothstep(.3, .6, sat) * (1. - smoothstep(.55, .75, hi)), grey = (1. - smoothstep(.05, .16, sat)) * (1. - smoothstep(.78, .92, lum));
  vec3 land = mix(vec3(.46, .68, .2), vec3(.2, .43, .13), green * (1. - smoothstep(.45, .8, lum) * .6));
  land = mix(land, vec3(.42, .38, .55), max(grey, warm * smoothstep(.35, .6, sat) * (1. - line)));
  land *= 1. - .16 * line;      // contour lines: only a shade darker
  land = mix(land, vec3(.16, .48, .72), water);
  return mix(c * vec3(.5, .45, .6), land, smoothstep(.1, .3, lum));
}`;
export const ground = 'if (uDrift > .5) diffuseColor.rgb = comicLand(diffuseColor.rgb);';

// The renderer keeps logarithmic depth. q(): one over the distance, which runs straight across anything flat, so only edges bend it.
const frag = /* glsl */`
uniform sampler2D tC, tD; uniform vec2 px; uniform float unit, drift, far; varying vec2 vUv;
float Q(vec2 o) { return 1. / max(exp2(texture2D(tD, vUv + o * px).x * far) - 1., .01); }
float M(vec2 o) { return texture2D(tC, vUv + o * px).a; }
vec3 C(vec2 o) { return clamp(texture2D(tC, vUv + o * px).rgb, 0., 1.); }
float dots(float cover, float size) { vec2 p = mat2(.7071, .7071, -.7071, .7071) * gl_FragCoord.xy / size, q = fract(p) - .5; float r = sqrt(cover / 3.1416), aa = .75 / size; return cover < .01 ? 0. : 1. - smoothstep(r - aa, r + aa, length(q)); }
void main() {
  float w = mix(1.05, .8, drift) * unit, own = drift > .5 ? 1. : clamp(M(vec2(0.)), 0., 1.), edge = max(own, max(max(M(vec2(-w, 0.)), M(vec2(w, 0.))), max(M(vec2(0., w)), M(vec2(0., -w)))));
  if (edge < .01) { gl_FragColor = vec4(C(vec2(0.)), 1.); return; }      // nothing to draw here or beside it
  float d = Q(vec2(0.)), l = Q(vec2(-w, 0.)), r = Q(vec2(w, 0.)), u = Q(vec2(0., w)), n = Q(vec2(0., -w)), a = Q(vec2(-w, w) * .7), b = Q(vec2(w, -w) * .7), e = Q(vec2(w, w) * .7), f = Q(vec2(-w, -w) * .7);
  float close = max(d, max(max(l, r), max(u, n))), z = 1. / d, zc = 1. / close, bend = (abs(l + r - 2. * d) + abs(u + n - 2. * d) + abs(a + b - 2. * d) + abs(e + f - 2. * d)) / close;
  bool sky = z > 55000.; float ink = smoothstep(.12, .34, bend) * (1. - smoothstep(1500., 9000., zc) * .55) * (1. - smoothstep(12000., 26000., zc));
  float near = 1. - smoothstep(40., 130., z); ink = max(ink, near * smoothstep(.015, .045, bend) * .8);
  vec3 c = C(vec2(0.)), c0 = c, cl = C(vec2(-w, 0.)), cu = C(vec2(0., w)); if (!sky) ink = max(ink, smoothstep(.5, .85, length(c - cl) + length(c - cu)) * near * (1. - .7 * drift));
  if (!sky) { float s = 2.6 * unit; vec3 m = (C(vec2(s, s * .4)) + C(vec2(-s, -s * .4)) + C(vec2(-s * .4, s)) + C(vec2(s * .4, -s)) + c) / 5.; c = mix(m, c, smoothstep(mix(.05, .03, drift), mix(.16, .1, drift), length(m - c))); }
  float size = 4.6 * unit, v = max(c.r, max(c.g, c.b)), s = min(c.r, min(c.g, c.b)); vec3 o;
  if (drift < .5) {
    float q = floor(v * 5. + .5) / 5.; vec3 h = v > .01 ? c / v : vec3(1.); h = clamp(mix(vec3(dot(h, vec3(.333))), h, 1.45), 0., 1.); q = mix(q, v, sky ? .85 : .25);
    o = h * max(q, .07) * 1.04; float shade = sky ? smoothstep(.8, .4, s) * .1 : v < .24 ? .42 : v < .42 ? .26 : v < .56 ? .09 : 0.; o = mix(o, o * .62, dots(shade, size));
  } else o = mix(vec3(dot(c, vec3(.3, .55, .15))), c, 1.12);
  gl_FragColor = vec4(mix(mix(c0, o, own), vec3(.055, .05, .06), ink * clamp(edge, 0., 1.)), 1.);
}`;

export class Comic {
  constructor() {
    this.scene = new THREE.Scene(); this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.size = new THREE.Vector2(); this.target = null;
    this.u = { tC: { value: null }, tD: { value: null }, px: { value: new THREE.Vector2() }, unit: { value: 1 }, drift, far: { value: 1 } };
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: this.u, depthTest: false, depthWrite: false, fragmentShader: frag,
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }' }));
    quad.frustumCulled = false; this.scene.add(quad);
  }
  room(renderer, samples) {
    const s = renderer.getDrawingBufferSize(this.size), t = this.target;
    if (t && t.width === s.x && t.height === s.y && t.samples === samples) return t;
    this.dispose();
    this.target = new THREE.WebGLRenderTarget(s.x, s.y, { type: THREE.HalfFloatType, samples, depthTexture: new THREE.DepthTexture(s.x, s.y, THREE.UnsignedIntType) });
    // haze, sky and clouds are mixed in the colours of the screen: the picture kept here has to be in those, too (three.js does that only for headsets)
    this.target.texture.colorSpace = THREE.SRGBColorSpace; this.target.isXRRenderTarget = true;
    return this.target;
  }
  draw(renderer, scene, camera, samples) {
    const t = this.room(renderer, samples), u = this.u;
    renderer.setRenderTarget(t); renderer.render(scene, camera); renderer.setRenderTarget(null);
    u.tC.value = t.texture; u.tD.value = t.depthTexture; u.px.value.set(1 / t.width, 1 / t.height); u.far.value = Math.log2(camera.far + 1);
    u.unit.value = Math.max(0.8, t.height / renderer.getPixelRatio() / 760 * 0.5 + renderer.getPixelRatio() * 0.5);
    renderer.render(this.scene, this.camera);
  }
  dispose() { this.target?.depthTexture?.dispose(); this.target?.dispose(); this.target = null; }
}

// The sounds, written into the manga picture.
const WORDS = { crash: ['ドカーン！', 'ガシャーン！'], jet: ['ゴォォォ', 'キィィィン'], lift: ['フワッ'], land: ['キュッ！', 'ドスン'] };
export class Words {
  constructor() {
    const css = document.createElement('style');
    css.textContent = `.sfx { position: fixed; z-index: 2; pointer-events: none; white-space: nowrap; transform: translate(-50%, -50%) rotate(var(--turn)); color: #fff; -webkit-text-stroke: 12px #0d0c0f; paint-order: stroke fill;
      font: 900 clamp(40px, 7vw, 84px)/1 "Hiragino Kaku Gothic StdN", "Hiragino Kaku Gothic ProN", "Yu Gothic", "Noto Sans CJK JP", "Noto Sans JP", sans-serif; animation: sfx 1.1s ease-out both; }
      .sfx.big { font-size: clamp(60px, 12vw, 150px); color: #e0161f; -webkit-text-stroke-color: #fff; }
      @keyframes sfx { 0% { opacity: 0; scale: .6; } 12% { opacity: 1; scale: 1.08; } 75% { opacity: 1; scale: 1; } 100% { opacity: 0; scale: 1.04; } }
      @media (prefers-reduced-motion: reduce) { @keyframes sfx { 0%, 100% { opacity: 0; } 15%, 75% { opacity: 1; } } }`;
    document.head.append(css); this.was = null; this.rest = 0; this.n = 0;
  }
  say(kind, big = false) {
    const l = WORDS[kind], el = document.createElement('b'), left = this.n++ % 2 === 0; el.className = `sfx${big ? ' big' : ''}`; el.lang = 'ja'; el.setAttribute('aria-hidden', 'true');
    el.textContent = l[Math.floor(Math.random() * l.length)]; el.style.setProperty('--turn', `${(left ? -1 : 1) * (7 + Math.random() * 8)}deg`);
    el.style.left = `${big ? 50 : left ? 32 : 68}%`; el.style.top = `${big ? 32 : 42 + Math.random() * 12}%`; document.body.append(el); setTimeout(() => el.remove(), 1100); this.rest = 1.5;
  }
  /** s: the state of the flight; jets roar when they get full thrust */
  update(s, dt, jet) {
    this.rest -= dt; const now = { crashed: !!s.crashed, ground: !!s.onGround, full: jet && s.throttle > 0.92 }, w = this.was; this.was = now;
    if (!w || s.waiting) return;
    if (now.crashed && !w.crashed) this.say('crash', true); else if (this.rest > 0 || now.crashed) return;
    else if (w.ground && !now.ground) this.say('lift'); else if (!w.ground && now.ground) this.say('land'); else if (now.full && !w.full) this.say('jet');
  }
}
