// Smartphone controls: tilt steering (device orientation) or an on-screen joystick, a touch
// throttle and buttons.
import { L } from './i18n.js';

export function setupMobile({ state, keys, actions }) {
  // sens: how strongly the plane answers a tilt; 1 = full roll at 35°, full pitch at 25°
  const tilt = { enabled: false, pitch: 0, roll: 0, p0: null, rawP: 0, rawR: 0,
    sens: Number(localStorage.getItem('gbfs.tiltSens')) || 1 };
  // A phone/tablet has a coarse primary pointer. Don't trust 'ontouchstart' alone:
  // some desktop browsers report it on computers without a touchscreen.
  const looksLikePhone = matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches;
  // the on-screen joystick: like the tilt, pitch and roll from −1 to 1 (pull down = nose up)
  const stick = { active: false, pitch: 0, roll: 0 };
  const ctl = {
    tilt, stick,
    onOrient: null,
    pref: localStorage.getItem('gbfs.controls') || 'auto',   // auto | keyboard | touch | stick
    isTouch: false,
  };
  function apply(touch) {
    ctl.isTouch = touch;
    document.body.classList.toggle('touch', touch);
    stick.active = touch && ctl.pref === 'stick';
    document.body.classList.toggle('stick', stick.active);
    if (!stick.active) { stick.pitch = 0; stick.roll = 0; }
  }
  ctl.setPref = (pref) => {
    ctl.pref = pref;
    try { localStorage.setItem('gbfs.controls', pref); } catch { /* private mode */ }
    apply(pref === 'touch' || pref === 'stick' || (pref === 'auto' && looksLikePhone));
  };
  // automatic mode follows what you actually use
  window.addEventListener('keydown', () => { if (ctl.pref === 'auto' && ctl.isTouch) apply(false); });
  window.addEventListener('pointerdown', (e) => { if (ctl.pref === 'auto' && e.pointerType === 'touch' && !ctl.isTouch) apply(true); });
  ctl.setPref(ctl.pref);
  ctl.setSens = (v) => {
    tilt.sens = v;
    try { localStorage.setItem('gbfs.tiltSens', String(v)); } catch { /* private mode */ }
  };
  if (ctl.isTouch) document.getElementById('settings').classList.add('collapsed');

  const ui = document.createElement('div');
  ui.id = 'touchUI';
  ui.innerHTML = `
    <div id="thrBox"><div id="thrFill"></div><span>THR</span></div>
    <div id="stickBase"><i></i></div>
    <div id="heliBtns">
      <button data-k="ArrowUp">FASTER<br>▲</button>
      <button data-k="ArrowDown">▼<br>SLOWER</button>
    </div>
    <div id="tBtns">
      <button data-a="brake" class="hold">BRAKE</button>
      <button data-a="autopilot" class="hold">AP</button>
      <button data-a="cam">CAM</button>
      <button data-a="turbo">TURBO</button>
      <button data-a="fast" id="tFast" hidden>▶▶</button>
      <button data-a="park">PARK</button>
      <button data-a="reset">RESET</button>
      <button data-a="pause">❚❚</button>
      <button data-a="sound" id="tSound">SOUND</button>
      <button data-a="gear" id="tGear" hidden>GEAR</button>
      <button data-a="special" id="tSpecial" class="wide" hidden></button>
    </div>
    <button id="tiltBtn">Tap to enable tilt steering</button>
    <button id="recenter">Recenter tilt</button>
    <div id="tiltDot"><i></i></div>`;
  document.body.append(ui);

  // throttle: drag vertically
  const thrBox = ui.querySelector('#thrBox'), thrFill = ui.querySelector('#thrFill');
  const setThr = (e) => {
    const r = thrBox.getBoundingClientRect();
    state.throttle = Math.min(1, Math.max(0, 1 - (e.clientY - r.top) / r.height));
  };
  thrBox.addEventListener('pointerdown', (e) => { setThr(e); try { thrBox.setPointerCapture(e.pointerId); } catch { /* fine without */ } });
  thrBox.addEventListener('pointermove', (e) => { if (e.buttons || e.pointerType === 'touch') setThr(e); });
  // the easy helicopter: the lever springs back to the middle (hold) when you let go, so up climbs
  // and down sinks only while you hold it
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    thrBox.addEventListener(ev, () => { if (document.body.classList.contains('heliEasy')) state.throttle = 0.5; });
  }
  setInterval(() => { thrFill.style.height = `${state.throttle * 100}%`; }, 100);

  for (const b of ui.querySelectorAll('#tBtns button')) {
    const a = b.dataset.a;
    if (a === 'brake') {
      b.addEventListener('pointerdown', () => keys.add('KeyB'));
      for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(ev, () => keys.delete('KeyB'));
    } else {
      b.addEventListener('click', () => actions[a]());
    }
  }

  // the helicopter's speed buttons: held, like ↑ / ↓ on the keyboard (it keeps the speed you let go at)
  for (const b of ui.querySelectorAll('#heliBtns button')) {
    const k = b.dataset.k;
    b.addEventListener('pointerdown', (e) => { keys.add(k); try { b.setPointerCapture(e.pointerId); } catch { /* fine without */ } e.preventDefault(); });
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(ev, () => keys.delete(k));
  }

  // ---- on-screen joystick -------------------------------------------------
  // Drag from anywhere on it; let go and it springs back to the middle.
  const base = ui.querySelector('#stickBase'), knob = base.querySelector('i');
  let stickId = null;
  const setStick = (e) => {
    const r = base.getBoundingClientRect(), R = r.width / 2;
    let dx = (e.clientX - r.left - R) / R, dy = (e.clientY - r.top - R) / R;
    const len = Math.hypot(dx, dy);
    if (len > 1) { dx /= len; dy /= len; }
    const dz = (v) => (Math.abs(v) < 0.08 ? 0 : (v - Math.sign(v) * 0.08) / 0.92);
    stick.roll = dz(dx);
    stick.pitch = dz(dy);                     // down = pull back = nose up
    knob.style.transform = `translate(${dx * R * 0.62}px, ${dy * R * 0.62}px)`;
  };
  const release = () => { stickId = null; stick.pitch = 0; stick.roll = 0; knob.style.transform = ''; base.classList.remove('held'); };
  base.addEventListener('pointerdown', (e) => { stickId = e.pointerId; base.setPointerCapture(e.pointerId); base.classList.add('held'); setStick(e); e.preventDefault(); });
  base.addEventListener('pointermove', (e) => { if (e.pointerId === stickId) setStick(e); });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) base.addEventListener(ev, (e) => { if (e.pointerId === stickId) release(); });

  // ---- tilt steering ------------------------------------------------------
  const DEG = Math.PI / 180;
  const dot = ui.querySelector('#tiltDot i');
  function onOrient(e) {
    if (e.beta === null || e.gamma === null) return;
    const b = e.beta * DEG, g = e.gamma * DEG;
    // gravity direction in device coordinates
    const dx = Math.sin(g) * Math.cos(b), dy = -Math.sin(b), dz = -Math.cos(g) * Math.cos(b);
    // rotate into screen coordinates (landscape / portrait)
    const ang = ((screen.orientation && screen.orientation.angle) ?? window.orientation ?? 0) * DEG;
    const xs = dx * Math.cos(ang) - dy * Math.sin(ang);
    const ys = dx * Math.sin(ang) + dy * Math.cos(ang);
    tilt.rawR = Math.atan2(xs, -ys);                     // steering-wheel rotation
    tilt.rawP = Math.atan2(dz, Math.hypot(xs, ys));      // tilt towards / away from you
    if (tilt.p0 === null) tilt.p0 = tilt.rawP;
    const dead = (v, d) => (Math.abs(v) < d ? 0 : (v - Math.sign(v) * d) / (1 - d));
    tilt.roll = dead(Math.max(-1, Math.min(1, tilt.rawR * tilt.sens / (35 * DEG))), 0.06);
    tilt.pitch = dead(Math.max(-1, Math.min(1, (tilt.rawP - tilt.p0) * tilt.sens / (25 * DEG))), 0.08);
    dot.style.transform = `translate(${tilt.roll * 22}px, ${-tilt.pitch * 22}px)`;
  }
  const tiltBtn = ui.querySelector('#tiltBtn');
  async function enableTilt() {
    try {
      if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
        const res = await DeviceOrientationEvent.requestPermission();
        if (res !== 'granted') { tiltBtn.textContent = L('Motion access denied — allow motion sensors for this site, then reload'); return; }
      }
      if (!window.isSecureContext) { tiltBtn.textContent = L('Tilt needs HTTPS (see README)'); return; }
      window.addEventListener('deviceorientation', onOrient);
      tilt.enabled = true;
      tilt.p0 = null;
      tiltBtn.style.display = 'none';
      ui.classList.add('tilting');
      try { await document.documentElement.requestFullscreen?.(); await screen.orientation?.lock?.('landscape'); } catch { /* optional */ }
    } catch (err) {
      tiltBtn.textContent = `${L('Tilt not available')} (${err.message || err})`;
    }
  }
  tiltBtn.addEventListener('click', enableTilt);
  ui.querySelector('#recenter').addEventListener('click', () => { tilt.p0 = tilt.rawP; });
  ctl.onOrient = onOrient;
  return ctl;
}
