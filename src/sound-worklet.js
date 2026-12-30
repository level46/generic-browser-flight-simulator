// AudioWorklet that makes the engine sounds sample by sample (see sound.js). The aircraft picks
// the kind with a message: { type, ...config }.
//
// piston: each engine fires (cylinders / 2) times per crankshaft turn (4-stroke). Every firing is
//         a short exhaust bang (noise burst with a fast decay, darker at low power) and a low thump
//         (a damped sine). Each cylinder is a little different and the timing wanders slightly, which
//         gives the rough sound of a radial; `smooth` makes an inline engine more even. The propeller
//         adds a "whop" at blade-pass frequency. Several engines are panned and drift apart, so they
//         beat slowly against each other (Grand Marlow, Cloudberry).
// jet:    turbine roar, compressor whine and, with afterburner, a deep crackling roar (Zipwing).
// heli:   main rotor blade slap, tail rotor buzz and the whine of the turbines (Twinwhisk).
// jet+fan: four big turbofans with their buzzsaw at take-off power (Cloudwhale).
// burner: the roar of a balloon's propane burner.
// none:   silence (glider; sound.js adds wind and the variometer).
// Parameters: rpm (piston: rpm; jet and heli: spool 0..1000), load 0..1 (power, afterburner,
// collective, burner) and cockpit (inside: duller).

const TAU = Math.PI * 2;

class Rng {
  constructor(seed) { this.s = seed >>> 0 || 1; }
  next() { let x = this.s; x ^= x << 13; x ^= x >>> 17; x ^= x << 5; this.s = x >>> 0; return this.s / 4294967296; }
  noise() { return this.next() * 2 - 1; }
}

class Piston {
  constructor(seed, pan, detune, cfg) {
    this.r = new Rng(seed);
    this.pan = pan; this.detune = detune; this.cfg = cfg;
    const n = cfg.cylinders, sm = cfg.smooth || 0;
    this.cylGain = Array.from({ length: n }, () => 0.78 + 0.35 * (1 - sm) * this.r.next() + 0.17 * sm);
    this.cylTone = Array.from({ length: n }, () => 0.85 + 0.3 * (1 - sm) * this.r.next() + 0.15 * sm);
    this.next = 0; this.cyl = 0;
    this.drift = 0; this.driftTarget = 0; this.driftTimer = 0;
    this.env = 0; this.thumpEnv = 0; this.thumpPhase = 0; this.thumpFreq = 70;
    this.lp = 0; this.lp2 = 0; this.propPhase = 0; this.propLp = 0;
  }
}

class Engines extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [
      { name: 'rpm', defaultValue: 0, minValue: 0, maxValue: 3000, automationRate: 'k-rate' },
      { name: 'load', defaultValue: 0, minValue: 0, maxValue: 1, automationRate: 'k-rate' },
      { name: 'cockpit', defaultValue: 0, minValue: 0, maxValue: 1, automationRate: 'k-rate' },
    ];
  }
  constructor() {
    super();
    this.r = new Rng(0x2545f491);
    this.setup({ type: 'piston', engines: 3, cylinders: 9, blades: 3, gear: 1, thump: 70 });
    this.port.onmessage = (e) => this.setup(e.data);
    // state of the other sounds
    this.lp = [0, 0, 0, 0, 0, 0]; this.crackEnv = 0; this.ph = [0, 0, 0, 0]; this.pop = 0; this.flick = 0; this.flickT = 0;
    this.slapNext = 0; this.slapEnv = 0; this.thump = 0; this.thumpPh = 0; this.tailNext = 0; this.tailEnv = 0;
  }
  setup(cfg) {
    this.cfg = cfg;
    if (cfg.type !== 'piston') { this.pistons = []; return; }
    const pans = cfg.engines === 1 ? [0] : cfg.engines === 2 ? [-0.6, 0.6] : [-0.6, 0, 0.6];
    const det = [0.994, 1, 1.006];
    this.pistons = pans.map((p, i) => new Piston(0x9e3779b9 * (i + 1), p, cfg.engines === 1 ? 1 : det[i], cfg));
  }

  process(inputs, outputs, params) {
    const out = outputs[0];
    const L = out[0], R = out[1] || out[0];
    L.fill(0); if (R !== L) R.fill(0);
    const rpm = params.rpm[0], load = params.load[0], cockpit = params.cockpit[0];
    const t = this.cfg.type;
    if (t === 'piston') this.piston(L, R, rpm, load, cockpit);
    else if (t === 'jet') this.jet(L, R, rpm / 1000, load, cockpit);
    else if (t === 'heli') this.heli(L, R, rpm / 1000, load, cockpit);
    else if (t === 'burner') this.burner(L, R, load, cockpit);
    // soft clipping: loud bangs saturate like a real recording instead of cracking
    const q = this.cfg.quiet ?? 1;
    for (let i = 0; i < L.length; i++) { L[i] = Math.tanh(L[i] * 0.55) * q; if (R !== L) R[i] = Math.tanh(R[i] * 0.55) * q; }
    return true;
  }

  piston(L, R, rpm, load, cockpit) {
    if (rpm < 30) return;
    const n = L.length, sr = sampleRate, cfg = this.cfg;
    const cut = (900 + 3200 * load) * (1 - 0.45 * cockpit);
    const a1 = 1 - Math.exp(-TAU * cut / sr);
    const decay = Math.exp(-1 / (sr * (0.006 + 0.004 * (1 - load))));
    const thumpDecay = Math.exp(-1 / (sr * 0.018));
    const bang = (0.55 + 0.6 * load) * (cfg.engines > 1 ? 1 : 1.5);
    const firings = cfg.cylinders / 2, sm = cfg.smooth || 0;
    for (const e of this.pistons) {
      e.driftTimer -= n;
      if (e.driftTimer <= 0) { e.driftTarget = (e.r.next() - 0.5) * 0.012; e.driftTimer = sr * (0.8 + e.r.next() * 1.5); }
      e.drift += (e.driftTarget - e.drift) * 0.002 * (n / 128);
      const turns = (rpm / 60) * e.detune * (1 + e.drift);
      const interval = sr / (turns * firings);
      const blade = turns * cfg.gear * cfg.blades / sr;
      const gl = Math.min(1, 1 - e.pan) * 0.8, gr = Math.min(1, 1 + e.pan) * 0.8;
      for (let i = 0; i < n; i++) {
        if (--e.next <= 0) {
          const c = e.cyl; e.cyl = (c + 1) % cfg.cylinders;
          e.env = bang * e.cylGain[c] * (0.85 + 0.3 * (1 - sm) * e.r.next());
          e.thumpEnv = 0.9 * e.cylGain[c];
          e.thumpFreq = ((cfg.thump || 70) * 0.8 + 30 * load) * e.cylTone[c];
          e.thumpPhase = 0;
          e.next += interval * (1 + (0.08 * (1 - sm)) * (e.r.next() - 0.5));
        }
        const noise = e.r.noise();
        e.lp += a1 * (noise * e.env - e.lp);
        e.lp2 += a1 * (e.lp - e.lp2);
        e.env *= decay;
        e.thumpPhase += e.thumpFreq / sr;
        const thump = Math.sin(TAU * e.thumpPhase) * e.thumpEnv;
        e.thumpEnv *= thumpDecay;
        e.propPhase = (e.propPhase + blade) % 1;
        const p = 0.5 + 0.5 * Math.cos(TAU * e.propPhase);
        e.propLp += 0.05 * (noise - e.propLp);
        const prop = (e.propLp * p * p * p * 1.4 + Math.sin(TAU * e.propPhase) * 0.12) * (0.3 + 0.7 * load);
        const s = e.lp2 * 2.2 + thump * 0.55 + prop;
        L[i] += s * gl; if (R !== L) R[i] += s * gr;
      }
    }
  }

  // Big turbofans (Cloudwhale). What you hear of a jumbo is mostly a broad rushing roar, the jet
  // exhaust, that gets brighter and louder with power and swells a little (turbulence), and over it the
  // whine of the four fans (blade-pass tones, about 1 kHz at idle and 2.5 kHz at take-off), which drift
  // slowly against each other. The rasping "buzzsaw" of the fan tips is only a faint edge near full power.
  // Inside, the roar is dull and distant.
  fan(L, R, spool, cockpit) {
    const sr = sampleRate, n = L.length, ne = this.cfg.engines || 4;
    const f = this.fn || (this.fn = { ph: new Float64Array(8), saw: new Float64Array(4), gust: 0, gt: 0, g: 1, lp: new Float64Array(12) });
    const lp = (k, x, a) => (f.lp[k] += a * (x - f.lp[k]));
    const ins = cockpit ? 1 : 0;
    const hiCut = (900 + 3800 * spool) * (ins ? 0.25 : 1), loCut = 180 + 220 * spool;
    const aHi = 1 - Math.exp(-TAU * hiCut / sr), aLo = 1 - Math.exp(-TAU * loCut / sr);
    const aBody = 1 - Math.exp(-TAU * (120 + 200 * spool) / sr), aBody2 = 1 - Math.exp(-TAU * 45 / sr);
    const aSaw = 1 - Math.exp(-TAU * 700 / sr);
    const roarAmp = (0.25 + 1.6 * spool * spool) * (ins ? 0.45 : 1);
    const bpf = (900 + 1700 * Math.max(0, spool - 0.3) / 0.7) / sr;   // fan blade-pass frequency
    const whineAmp = (0.035 + 0.02 * (1 - spool)) * (ins ? 0.25 : 1);
    const saw = Math.max(0, spool - 0.8) / 0.2 * 0.05 * (ins ? 0.3 : 1);
    const pans = [-0.7, -0.25, 0.25, 0.7];
    for (let i = 0; i < n; i++) {
      // slow swelling of the roar
      if (--f.gt <= 0) { f.gust = 0.8 + 0.4 * this.r.next(); f.gt = sr * (0.15 + 0.4 * this.r.next()); }
      f.g += (f.gust - f.g) * 0.0004;
      const x = this.r.noise(), y = this.r.noise();
      const roarL = (lp(0, x, aHi) - lp(1, x, aLo)), roarR = (lp(2, y, aHi) - lp(3, y, aLo));
      const body = lp(4, x + y, aBody) - lp(5, x + y, aBody2);
      let wl = 0, wr = 0, sz = 0;
      for (let e = 0; e < ne; e++) {
        const det = 1 + (e - 1.5) * 0.0035 + 0.0008 * Math.sin(f.ph[e + 4] * 0.0001);
        f.ph[e] = (f.ph[e] + bpf * det) % 1;
        f.ph[e + 4] += 1;
        const w = Math.sin(TAU * f.ph[e]) + 0.3 * Math.sin(TAU * 2 * f.ph[e]);
        const p = pans[e % 4];
        wl += w * (1 - p) * 0.5; wr += w * (1 + p) * 0.5;
        f.saw[e] = (f.saw[e] + 58 * spool * det / sr) % 1;
        sz += f.saw[e] * 2 - 1;
      }
      const buzz = lp(6, sz / ne, aSaw) * saw;
      const common = body * 1.6 * (0.3 + spool) * f.g + buzz;
      L[i] += roarL * roarAmp * f.g * 1.1 + common + wl / ne * whineAmp * spool * 2;
      if (R !== L) R[i] += roarR * roarAmp * f.g * 1.1 + common + wr / ne * whineAmp * spool * 2;
    }
  }

  // one-pole low-pass on slot k
  lowp(k, x, a) { this.lp[k] += a * (x - this.lp[k]); return this.lp[k]; }

  jet(L, R, spool, ab, cockpit) {
    if (spool < 0.01) return;
    if (this.cfg.fan) return this.fan(L, R, spool, cockpit);
    const sr = sampleRate, n = L.length;
    const aRoar = 1 - Math.exp(-TAU * (250 + 1400 * spool) * (1 - 0.4 * cockpit) / sr);
    const aRumble = 1 - Math.exp(-TAU * 90 / sr);
    const aAb = 1 - Math.exp(-TAU * 500 / sr);
    const whine = (1800 + 2600 * spool) / sr, whine2 = whine * 3.07;
    for (let i = 0; i < n; i++) {
      const x = this.r.noise();
      const roar = this.lowp(0, x, aRoar) - this.lowp(1, x, aRoar * 0.08);    // band of noise
      const rumble = this.lowp(2, x, aRumble);
      this.ph[0] = (this.ph[0] + whine * (1 + 0.002 * Math.sin(this.ph[1] += 0.0002))) % 1;
      this.ph[2] = (this.ph[2] + whine2) % 1;
      let s = roar * (0.9 * spool) + rumble * 4 * spool + Math.sin(TAU * this.ph[0]) * 0.05 * spool * (1 - 0.6 * cockpit)
        + Math.sin(TAU * this.ph[2]) * 0.02 * spool * (1 - 0.8 * cockpit);
      if (ab > 0.01) {
        // afterburner: a deep, wide roar with crackling pops
        if (this.r.next() < 0.0009 * ab) this.pop = 1;
        const big = this.lowp(3, x, aAb);
        s += big * 3.2 * ab + rumble * 6 * ab + x * this.pop * 0.7;
        this.pop *= 0.995;
      }
      L[i] += s; if (R !== L) R[i] += s;
    }
  }

  // Config, all with defaults: blades and rotorHz of the main rotor, slap (loudness of the blade slap),
  // slapCut (its brightness), slapDecay / thumpHz / thumpDecay (the "whop"), crack (the sharp crack of a
  // big two-blade rotor), tailHz, turbine (whine frequencies).
  heli(L, R, spool, collective, cockpit) {
    if (spool < 0.01) return;
    const sr = sampleRate, n = L.length, c = this.cfg;
    const rotor = (c.rotorHz ?? 7.07) * spool;             // main rotor turns per second (424 rpm)
    const slapInterval = sr / (rotor * (c.blades ?? 4)), tailInterval = sr / ((c.tailHz ?? 37) * spool * 2);
    const aSlap = 1 - Math.exp(-TAU * (c.slapCut ?? 900) * (cockpit ? 0.7 : 1) / sr), aTail = 1 - Math.exp(-TAU * 1800 / sr);
    const aCrack = 1 - Math.exp(-TAU * 2600 * (cockpit ? 0.5 : 1) / sr);
    const slapDecay = Math.exp(-1 / (sr * (c.slapDecay ?? 0.02))), thumpDecay = Math.exp(-1 / (sr * (c.thumpDecay ?? 0.03)));
    const tailDecay = Math.exp(-1 / (sr * 0.006)), crackDecay = Math.exp(-1 / (sr * 0.004));
    const tw = c.turbine ?? [4300, 4370, 1150];
    const w1 = tw[0] * spool / sr, w2 = tw[1] * spool / sr, w3 = tw[2] * spool / sr;
    const slapAmp = (0.5 + 0.9 * collective) * (cockpit ? 0.8 : 1) * (c.slap ?? 1);
    const crackAmp = (c.crack ?? 0) * (0.35 + 0.9 * collective) * (cockpit ? 0.5 : 1);
    const thumpHz = c.thumpHz ?? 38;
    for (let i = 0; i < n; i++) {
      if (--this.slapNext <= 0) {
        const v = 0.9 + 0.2 * this.r.next();
        this.slapEnv = slapAmp * v; this.crackEnv = crackAmp * v;
        this.thump = (0.8 + 0.6 * collective) * (c.slap ?? 1); this.thumpPh = 0; this.slapNext += slapInterval;
      }
      if (--this.tailNext <= 0) { this.tailEnv = 0.35 * (c.tail ?? 1); this.tailNext += tailInterval; }
      const x = this.r.noise();
      const slap = this.lowp(0, x * this.slapEnv, aSlap);
      this.slapEnv *= slapDecay;
      const crack = this.lowp(4, x * (this.crackEnv || 0), aCrack) - this.lowp(5, x * (this.crackEnv || 0), aCrack * 0.15);
      this.crackEnv = (this.crackEnv || 0) * crackDecay;
      this.thumpPh += thumpHz / sr;
      const th = Math.sin(TAU * this.thumpPh) * this.thump; this.thump *= thumpDecay;
      const tail = this.lowp(1, x * this.tailEnv, aTail); this.tailEnv *= tailDecay;
      this.ph[0] = (this.ph[0] + w1) % 1; this.ph[1] = (this.ph[1] + w2) % 1; this.ph[2] = (this.ph[2] + w3) % 1;
      const turb = (Math.sin(TAU * this.ph[0]) + Math.sin(TAU * this.ph[1])) * 0.025 * (cockpit ? 1.4 : 1) + Math.sin(TAU * this.ph[2]) * 0.03;
      const s = slap * 2.4 + crack * 3 + th * 0.6 + tail * 0.8 + turb * spool * (c.whine ?? 1);
      L[i] += s; if (R !== L) R[i] += s;
    }
  }

  burner(L, R, load, cockpit) {
    if (load < 0.005) return;
    const sr = sampleRate, n = L.length;
    const aHi = 1 - Math.exp(-TAU * 1400 / sr), aLo = 1 - Math.exp(-TAU * 300 / sr), aRum = 1 - Math.exp(-TAU * 90 / sr);
    for (let i = 0; i < n; i++) {
      if (--this.flickT <= 0) { this.flick = 0.75 + 0.5 * this.r.next(); this.flickT = sr * (0.02 + 0.05 * this.r.next()); }
      const x = this.r.noise();
      const band = this.lowp(0, x, aHi) - this.lowp(1, x, aLo);
      const rum = this.lowp(2, x, aRum);
      const s = (band * 1.6 + rum * 3.5) * load * this.flick * (cockpit ? 1.3 : 1);
      L[i] += s; if (R !== L) R[i] += s;
    }
  }
}

registerProcessor('engines', Engines);
