// The sound of the engines, made live with the Web Audio API (no sound files).
// Three 9-cylinder radial engines (BMW 132): each fires 4.5 times per turn, so at 600 rpm idle it
// drones at 45 Hz and at 2100 rpm near full power at about 160 Hz. sound-worklet.js makes every
// single cylinder firing (an exhaust bang and a thump, each cylinder a bit different, the timing a bit
// uneven) and the propeller blades; the three engines drift slightly apart, which gives the typical
// slow beat. Where AudioWorklet is missing, simpler tones stand in. On top: the wind that grows with
// airspeed and the rumble of the wheels on the grass.
// Browsers only allow sound after a tap or a key press, so it starts on the first one.

const IDLE_RPM = 600, MAX_RPM = 2100, TURBO_RPM = 2400;
const STORE = 'gbfs.sound';

export function setupSound({ state }) {
  const saved = (() => { try { return JSON.parse(localStorage.getItem(STORE)) || {}; } catch { return {}; } })();
  const ctl = { on: saved.on !== false, volume: saved.volume ?? 0.7, started: false };
  let ac = null, master, meter, engines = [], radial = null, building = null, wind, rumble, rpm = 0, spool = 0, burn = 0;
  let cfg = { type: 'piston', engines: 3, cylinders: 9, blades: 3, gear: 1, idle: IDLE_RPM, max: MAX_RPM, thump: 70 };
  let rain = null;
  ctl.sky = { rain: 0, wind: 0 };          // from the weather, 0 to 1
  let vario = null, varioGain = null, nextShake = 0;

  const save = () => { try { localStorage.setItem(STORE, JSON.stringify({ on: ctl.on, volume: ctl.volume })); } catch { /* private mode */ } };

  function noiseBuffer() {
    // brown-ish noise: deep rumble rather than hiss
    const len = ac.sampleRate * 2, buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.5; }
    return buf;
  }
  function noiseSource(buf) {
    const s = ac.createBufferSource(); s.buffer = buf; s.loop = true; s.start(); return s;
  }

  function build() {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    master = ac.createGain();
    master.gain.value = 0;
    const comp = ac.createDynamicsCompressor();
    master.connect(comp).connect(ac.destination);
    meter = ac.createAnalyser(); meter.fftSize = 2048;
    comp.connect(meter);

    const buf = noiseBuffer();

    // wind over the wings and the struts
    const windSrc = noiseSource(buf);
    const windHi = ac.createBiquadFilter(); windHi.type = 'bandpass'; windHi.frequency.value = 700; windHi.Q.value = 0.4;
    wind = ac.createGain(); wind.gain.value = 0;
    windSrc.connect(windHi).connect(wind).connect(master);

    // rain on the skin: a hiss, brighter than the wind
    const hiss = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), hd = hiss.getChannelData(0);
    for (let i = 0; i < hd.length; i++) hd[i] = (Math.random() * 2 - 1) * (Math.random() < 0.004 ? 1 : 0.35);      // with single drops
    const rainHi = ac.createBiquadFilter(); rainHi.type = 'bandpass'; rainHi.frequency.value = 2600; rainHi.Q.value = 0.5;
    rain = ac.createGain(); rain.gain.value = 0;
    noiseSource(hiss).connect(rainHi).connect(rain).connect(master);

    // wheels on grass
    const rumbleSrc = noiseSource(buf);
    const rumbleLo = ac.createBiquadFilter(); rumbleLo.type = 'lowpass'; rumbleLo.frequency.value = 160;
    rumble = ac.createGain(); rumble.gain.value = 0;
    rumbleSrc.connect(rumbleLo).connect(rumble).connect(master);

    // the glider's variometer: beeps that get higher and faster the stronger it climbs
    vario = ac.createOscillator(); vario.type = 'square'; vario.frequency.value = 700;
    const varioTone = ac.createBiquadFilter(); varioTone.type = 'lowpass'; varioTone.frequency.value = 2200;
    varioGain = ac.createGain(); varioGain.gain.value = 0;
    vario.connect(varioTone).connect(varioGain).connect(master);
    vario.start();

    // the engines: every cylinder firing, made in the worklet
    building = (async () => {
      try {
        await ac.audioWorklet.addModule(new URL('./sound-worklet.js', import.meta.url));
        radial = new AudioWorkletNode(ac, 'engines', { numberOfInputs: 0, outputChannelCount: [2] });
        radial.port.postMessage(cfg);
        // the airframe: a hollow metal fuselage that booms around 110 Hz
        const body = ac.createBiquadFilter(); body.type = 'peaking'; body.frequency.value = 110; body.Q.value = 1.2; body.gain.value = 5;
        const engineGain = ac.createGain(); engineGain.gain.value = 0.9;
        radial.connect(body).connect(engineGain).connect(master);
      } catch (e) {
        console.warn('AudioWorklet not available, simpler engine sound', e);
        fallbackEngines(buf);
      }
    })();
  }

  // Simpler engines from oscillators, for browsers without AudioWorklet.
  function fallbackEngines(buf) {
    // One cylinder firing is a short, hard pulse: many harmonics, the low ones strongest.
    const n = 24, re = new Float32Array(n), im = new Float32Array(n);
    for (let k = 1; k < n; k++) im[k] = (1 / k) * (k % 2 ? 1 : 0.55) * (k < 4 ? 1.3 : 1);
    const wave = ac.createPeriodicWave(re, im);

    // left wing, nose, right wing: slightly different speeds
    for (const [pan, detune] of [[-0.55, 0.994], [0, 1], [0.55, 1.007]]) {
      const osc = ac.createOscillator(); osc.setPeriodicWave(wave);
      const prop = ac.createOscillator(); prop.type = 'triangle';           // three blades
      const lumpy = ac.createOscillator(); lumpy.type = 'sine';             // once per turn
      const lumpyDepth = ac.createGain(); lumpyDepth.gain.value = 0.25;
      const amp = ac.createGain(); amp.gain.value = 0.75;
      const propGain = ac.createGain(); propGain.gain.value = 0.25;
      const exhaust = ac.createBiquadFilter(); exhaust.type = 'bandpass'; exhaust.Q.value = 0.9;
      const exhaustGain = ac.createGain(); exhaustGain.gain.value = 0.35;
      const tone = ac.createBiquadFilter(); tone.type = 'lowpass'; tone.Q.value = 0.7;
      const out = ac.createGain(); out.gain.value = 0;
      const panner = ac.createStereoPanner ? ac.createStereoPanner() : null;

      lumpy.connect(lumpyDepth).connect(amp.gain);
      osc.connect(amp).connect(tone);
      prop.connect(propGain).connect(tone);
      noiseSource(buf).connect(exhaust).connect(exhaustGain).connect(tone);
      tone.connect(out);
      if (panner) { panner.pan.value = pan; out.connect(panner).connect(master); } else out.connect(master);
      for (const o of [osc, prop, lumpy]) o.start();
      engines.push({ detune, osc, prop, lumpy, exhaust, tone, out });
    }

  }


  // Sleigh bells (Santa's sleigh): every shake rings a handful of small bells, each a few inharmonic
  // partials that die away quickly, a little apart in time; the team's gallop sets how often.
  function shake(t, strength, cockpit) {
    const n = 3 + Math.floor(Math.random() * 3);
    for (let b = 0; b < n; b++) {
      const t0 = t + Math.random() * 0.045, f = 1900 + Math.random() * 1700;
      const out = ac.createGain();
      out.gain.setValueAtTime(0, t0);
      out.gain.linearRampToValueAtTime(0.05 * strength * (cockpit ? 1.2 : 1), t0 + 0.003);
      out.gain.exponentialRampToValueAtTime(0.0005, t0 + 0.32 + Math.random() * 0.2);
      out.connect(master);
      for (const [r, a] of [[1, 1], [2.32, 0.55], [4.25, 0.3], [6.63, 0.15]]) {
        const o = ac.createOscillator(); o.frequency.value = f * r;
        const g = ac.createGain(); g.gain.value = a;
        o.connect(g).connect(out); o.start(t0); o.stop(t0 + 0.6);
      }
    }
  }

  // The sonic boom: two sharp cracks (the "N wave" of the nose and the tail) and a rolling rumble.
  ctl.boom = () => {
    if (!ac || ac.state !== 'running') return;
    const sr = ac.sampleRate, len = Math.floor(sr * 2.2), buf = ac.createBuffer(1, len, sr), d = buf.getChannelData(0);
    let lo = 0;
    for (let i = 0; i < len; i++) {
      const t = i / sr, n = Math.random() * 2 - 1;
      lo += (n - lo) * 0.04;
      const crack = Math.exp(-t / 0.035) + (t > 0.17 ? Math.exp(-(t - 0.17) / 0.04) : 0);
      d[i] = n * crack * 0.9 + lo * 9 * Math.exp(-t / 0.7) * Math.min(1, t / 0.05);
    }
    const src = ac.createBufferSource(); src.buffer = buf;
    const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1400;
    const g = ac.createGain(); g.gain.value = 1.1;
    src.connect(f).connect(g).connect(master); src.start();
  };

  // Thunder: near, a crack and then the roll; far away only the low roll, longer and softer.
  ctl.thunder = (dist) => {
    if (!ac || ac.state !== 'running') return;
    const near = Math.max(0, 1 - dist / 3000), sr = ac.sampleRate, len = Math.floor(sr * 5), buf = ac.createBuffer(1, len, sr), d = buf.getChannelData(0);
    const claps = Array.from({ length: 6 }, (_, i) => [i * 0.45 + Math.random() * 0.4, 0.4 + Math.random() * 0.6]);
    let lo = 0;
    for (let i = 0; i < len; i++) {
      const t = i / sr, n = Math.random() * 2 - 1;
      lo += (n - lo) * 0.02;
      let e = 0;
      for (const [at, a] of claps) if (t > at) e += a * Math.min(1, (t - at) / 0.06) * Math.exp(-(t - at) / 0.6);
      d[i] = lo * 7 * e + n * near * 0.5 * Math.exp(-t / 0.12);
    }
    const src = ac.createBufferSource(); src.buffer = buf;
    const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 250 + 1800 * near;
    const g = ac.createGain(); g.gain.value = Math.min(1, 1500 / dist + 0.25);
    src.connect(f).connect(g).connect(master); src.start();
  };

  async function start() {
    if (!ctl.on) return;
    if (!ac) build();
    if (ac.state !== 'running') { try { await ac.resume(); } catch { /* not yet allowed */ } }
    ctl.started = ac.state === 'running';
    await building;
  }
  for (const ev of ['pointerdown', 'keydown', 'touchend']) window.addEventListener(ev, start, { passive: true });
  document.addEventListener('visibilitychange', () => {
    if (!ac) return;
    if (document.hidden) ac.suspend(); else if (ctl.on) ac.resume();
  });

  ctl.set = (on, volume = ctl.volume) => {
    ctl.on = on; ctl.volume = volume; save();
    if (on) start(); else if (ac) ac.suspend();
  };

  // For checking: loudness (RMS) of what is playing now, and the engine speed.
  ctl.level = () => {
    if (!meter) return 0;
    const d = new Float32Array(meter.fftSize); meter.getFloatTimeDomainData(d);
    return Math.sqrt(d.reduce((a, v) => a + v * v, 0) / d.length);
  };
  Object.defineProperty(ctl, 'rpm', { get: () => Math.round(rpm) });

  // The aircraft's sound (aircraft.js `sound`): tells the worklet what to make.
  ctl.setAircraft = (sound) => {
    cfg = sound;
    rpm = 0; spool = 0; burn = 0;
    if (radial) radial.port.postMessage(cfg);
  };

  // Called every frame.
  ctl.update = (dt) => {
    if (!ac || ac.state !== 'running') return;
    const t = ac.currentTime, k = 0.08;   // smoothing time constant
    const running = !state.crashed && !state.paused && !state.waiting;
    const cockpit = state.camMode === 1;
    const idle = cfg.idle ?? IDLE_RPM, max = cfg.max ?? MAX_RPM;
    let param = 0, load = 0;
    if (cfg.type === 'piston') {
      const target = running ? idle + state.throttle * ((state.turbo ? max * 1.14 : max) - idle)
        + Math.min(150, state.speed * 0.6) : 0;        // the airflow turns the propeller a little faster
      rpm += (target - rpm) * Math.min(1, dt * (target > rpm ? 1.6 : 1.0));   // engines take a moment
      load = Math.min(1, Math.max(0, (rpm - idle) / (max - idle)));
      param = rpm;
    } else if (cfg.type === 'jet') {
      const target = running ? 0.3 + 0.7 * state.throttle : 0;
      spool += (target - spool) * Math.min(1, dt * (target > spool ? 0.6 : 0.4));   // a turbine spools slowly
      rpm = spool * 1000; param = rpm; load = running && state.ab ? 1 : 0;
    } else if (cfg.type === 'heli') {
      spool += ((running ? 1 : 0) - spool) * Math.min(1, dt * 0.5);
      rpm = spool * 1000; param = rpm; load = Math.max(0, Math.min(1, state.throttle));
    } else if (cfg.type === 'burner') {
      burn += ((running ? state.burner || 0 : 0) - burn) * Math.min(1, dt * 8);
      param = 1000; load = Math.min(1, burn);
    }
    if (radial) {
      radial.parameters.get('rpm').setTargetAtTime(param, t, 0.05);
      radial.parameters.get('load').setTargetAtTime(load, t, cfg.type === 'jet' ? 0.3 : 0.1);
      radial.parameters.get('cockpit').setTargetAtTime(cockpit ? 1 : 0, t, 0.1);
    }
    for (const e of engines) {                       // the simple tones, only without AudioWorklet
      const turn = (cfg.type === 'piston' ? rpm : 0) * e.detune / 60;
      e.osc.frequency.setTargetAtTime(Math.max(1, turn * 4.5), t, k);
      e.prop.frequency.setTargetAtTime(Math.max(1, turn * 3), t, k);
      e.lumpy.frequency.setTargetAtTime(Math.max(0.5, turn), t, k);
      e.exhaust.frequency.setTargetAtTime(200 + turn * 9, t, k);
      e.tone.frequency.setTargetAtTime((cockpit ? 500 : 800) + load * 2200, t, k);
      const vol = turn < 1 ? 0 : (0.16 + 0.22 * load) * (cockpit ? 1.25 : 1);
      e.out.gain.setTargetAtTime(vol, t, 0.15);
    }
    if (cfg.type === 'bells' && running && (state.throttle > 0.02 || state.speed > 2)) {
      // about two shakes a second at a walk, four at full gallop
      const rate = 1.8 + 2.4 * Math.max(state.throttle, Math.min(1, state.speed / 50));
      if (nextShake < t) nextShake = t;
      while (nextShake < t + 0.12) {
        shake(nextShake, 0.6 + 0.4 * state.throttle, cockpit);
        nextShake += (1 / rate) * (0.85 + Math.random() * 0.3);
      }
    }
    // wind: a balloon moves with the air and hears none; a glider is all wind
    const windScale = cfg.type === 'burner' ? 0 : cfg.type === 'none' ? 1.7 : 1;
    const airspeed = Math.max(0, state.speed) / 70;     // m/s → about 1 at the Grand Marlow's cruise
    wind.gain.setTargetAtTime(state.crashed || state.paused ? 0 : Math.min(0.55, 0.18 * airspeed * airspeed * windScale + 0.12 * ctl.sky.wind) * (cockpit ? 0.6 : 1), t, 0.2);
    rain.gain.setTargetAtTime(state.paused ? 0 : 0.16 * ctl.sky.rain * (cockpit ? 1.3 : 1), t, 0.4);
    rumble.gain.setTargetAtTime(state.onGround && running ? Math.min(0.6, state.speed / 30) : 0, t, 0.1);
    // variometer (glider, in the air): beeps when climbing
    const climb = state.vs || 0;
    let beep = 0;
    if (cfg.type === 'none' && running && !state.onGround && climb > 0.2) {
      const period = Math.max(0.12, 0.55 - climb * 0.09);
      beep = (t % period) < period * 0.5 ? 0.11 : 0;
      vario.frequency.setTargetAtTime(560 + Math.min(5, climb) * 150, t, 0.05);
    }
    varioGain.gain.setTargetAtTime(beep, t, 0.008);
    master.gain.setTargetAtTime(ctl.on && !state.paused ? ctl.volume : 0, t, 0.1);
  };

  return ctl;
}
