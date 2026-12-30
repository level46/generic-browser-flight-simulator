// Game controller (Xbox and other "standard" gamepads) through the browser's Gamepad API.
//
//   left stick      roll (or bank angle) and pitch      right stick ←→  rudder / turning
//   RT / LT         throttle up / down (helicopter, easy mode: climb / sink, released = hold)
//   A (hold)        wheel brakes          B   special (Bumbletub jump, glider winch)
//   X               camera                Y   engine sound on / off
//   LB / RB         rudder left / right   D-pad ↑ ↓  throttle in 10 % steps, ← park, → turbo (autopilot on: fast forward)
//   View (⧉)        respawn               Menu (≡)  pause
//   right stick click (R3): helicopter easy / realistic
//
// The controller rumbles on a crash and a hard landing, where the browser supports it.

const dead = (v, d = 0.12) => (Math.abs(v) < d ? 0 : (v - Math.sign(v) * d) / (1 - d));
const expo = (v, e = 1.6) => Math.sign(v) * Math.abs(v) ** e;   // finer near the centre

import { ed } from './i18n.js';

export function setupGamepad({ actions, keys, flash }) {
  let index = null;
  const prev = [];
  const ctl = { connected: false, name: '', triggers: 0 };

  addEventListener('gamepadconnected', (e) => {
    index = e.gamepad.index; ctl.connected = true; ctl.name = e.gamepad.id.replace(/\(.*?\)/g, '').trim();
    flash(ed(`Controller connected<small>${ctl.name || 'Gamepad'} — left stick steers, RT / LT throttle, X camera</small>`,
      `Controller verbunden<small>${ctl.name || 'Gamepad'} – linker Stick lenkt, RT / LT Schub, X Kamera</small>`), 4);
  });
  addEventListener('gamepaddisconnected', (e) => {
    if (e.gamepad.index !== index) return;
    index = null; ctl.connected = false; keys.delete('PadBrake');
    flash('Controller disconnected', 2);
  });

  const pad = () => {
    const all = navigator.getGamepads ? navigator.getGamepads() : [];
    return (index !== null && all[index]) || [...all].find((g) => g && g.connected) || null;
  };

  // Called every frame. Returns the analog inputs, or null without a controller.
  ctl.read = () => {
    const g = pad();
    if (!g) return null;
    if (index === null) { index = g.index; ctl.connected = true; }
    const b = (i) => !!(g.buttons[i] && g.buttons[i].pressed);
    const val = (i) => (g.buttons[i] ? g.buttons[i].value : 0);
    const edge = (i) => b(i) && !prev[i];
    if (edge(1)) actions.special();
    if (edge(2)) actions.cam();
    if (edge(3)) actions.sound();
    if (edge(8)) actions.reset();
    if (edge(9)) actions.pause();
    if (edge(10)) actions.autopilot();
    if (edge(11)) actions.heliMode();
    if (edge(12)) actions.throttleStep(0.1);
    if (edge(13)) actions.throttleStep(-0.1);
    if (edge(14)) actions.park();
    if (edge(15)) actions.padRight();
    if (b(0)) keys.add('PadBrake'); else keys.delete('PadBrake');
    for (let i = 0; i < g.buttons.length; i++) prev[i] = b(i);
    ctl.triggers = val(7) - val(6);
    return {
      roll: dead(g.axes[0] || 0),
      pitch: expo(dead(g.axes[1] || 0)),            // pull back (stick down) = nose up
      yaw: Math.max(-1, Math.min(1, expo(dead(g.axes[2] || 0)) + (b(5) ? 1 : 0) - (b(4) ? 1 : 0))),
      throttle: ctl.triggers,
    };
  };

  ctl.rumble = (strength = 1, ms = 400) => {
    const g = pad();
    const v = g && g.vibrationActuator;
    if (v && v.playEffect) v.playEffect('dual-rumble', { duration: ms, strongMagnitude: strength, weakMagnitude: strength * 0.6 }).catch(() => {});
  };
  return ctl;
}
