// The overview map: a small card with the aircraft, the way it has flown (white) and the way the
// autopilot is going to fly (red). North is up. It shows the whole route; a tap on it switches to
// the surroundings of the aircraft and back, a tap on the red line skips ahead to that point; − and + (or the wheel) zoom, out to the whole world, and
// a tap goes back to the route. L or the arrows make the card large. N or the × turns it off, N or MAP on again; the choice
// is kept on this device. Positions are "map" units: Web Mercator, 0 … 1 across the world.
// Map data © OpenStreetMap contributors (the tiles are drawn in dark blue with a CSS filter).

import { L, dec, translate } from './i18n.js';

const STORE = 'gbfs.map';
const STRIP = 34;      // the buttons at the right edge: the route keeps clear of them
const RED = '#ff4a83', WHITE = '#fff', DARK = 'rgb(16 24 46 / .8)';
const Z_MIN = -1, Z_MAX = 16;      // -1: the world is 128 px wide, a route from pole to pole fits on a phone
const tiles = new Map();

function tile(z, x, y, load = true) {
  const n = 2 ** z;
  if (y < 0 || y >= n) return null;
  x = ((x % n) + n) % n;
  const key = `${z}/${x}/${y}`;
  let t = tiles.get(key);
  if (t) { tiles.delete(key); tiles.set(key, t); return t.ok ? t.img : null; }      // moved to the end: used last
  if (!load) return null;
  t = { img: new Image(), ok: false };
  t.img.crossOrigin = 'anonymous';
  t.img.onload = () => { t.ok = true; };
  t.img.onerror = () => setTimeout(() => tiles.delete(key), 30000);
  t.img.src = `https://tile.openstreetmap.org/${key}.png`;
  tiles.set(key, t);
  if (tiles.size > 150) tiles.delete(tiles.keys().next().value);
  return null;
}

/** get() → { x, y, hdg, speed, metre (map units per metre), course }, or null while there is no position.
 *  course: { name, pts, circle, ray, left } (pts and circle in map units), or null without autopilot.
 *  onPick({ x, y, leg }): a point of the route was chosen (leg: the pts[…].leg it is on)
 *  marks() → [{ x, y, kind: 'fire' | 'target' | 'runway', … }] */
export function setupMinimap({ get, marks, onPick }) {
  const card = document.createElement('div');
  card.id = 'mapCard'; card.className = 'panel';
  card.innerHTML = `<div class="view" title="Tap: whole route / near the aircraft; on the red line: skip there"><canvas class="base"></canvas><canvas class="over"></canvas>
      <div class="zoom"><button type="button" data-z="1" aria-label="Zoom in" title="Zoom in">+</button><button type="button" data-z="-1" aria-label="Zoom out" title="Zoom out">−</button></div></div>
    <div class="foot"><b></b><span></span></div><button type="button" class="x" aria-label="Hide the overview map" title="Hide (N)">×</button>
    <button type="button" class="big" aria-label="Enlarge the map" aria-pressed="false" title="Larger / smaller (L)"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7"/></svg></button>`;
  const open = document.createElement('button');
  open.id = 'mapOpen'; open.type = 'button'; open.textContent = 'Map'; open.title = 'Show the overview map (N)';
  document.body.append(card, open);
  const view = card.querySelector('.view'), base = card.querySelector('.base'), over = card.querySelector('.over');
  const name = card.querySelector('.foot b'), info = card.querySelector('.foot span');
  const m = { on: true, near: false, zoom: null, z: 12, trail: [] };      // zoom: set by hand, z: as drawn
  try { m.on = localStorage.getItem(STORE) !== 'off'; } catch { /* private mode */ }
  let drawnAt = 0;
  const show = () => { card.hidden = !m.on; open.hidden = m.on; document.body.classList.toggle('mapOn', m.on); drawnAt = 0; };
  m.toggle = (on = !m.on) => { m.on = on; try { localStorage.setItem(STORE, on ? 'on' : 'off'); } catch { /* private mode */ } show(); };
  // large: over most of the screen, small again with the same button or L
  const bigBtn = card.querySelector('.big');
  m.enlarge = (big = !card.classList.contains('large')) => {
    card.classList.toggle('large', big); bigBtn.setAttribute('aria-pressed', big);
    bigBtn.setAttribute('aria-label', L(big ? 'Make the map small again' : 'Enlarge the map'));
    if (big && !m.on) m.toggle(true);
    drawnAt = 0;
  };
  m.translate = () => { translate(card); translate(open); m.enlarge(card.classList.contains('large')); };
  bigBtn.addEventListener('click', () => { m.enlarge(); bigBtn.blur(); });
  // (blur: otherwise the space bar would press the button again)
  card.querySelector('.x').addEventListener('click', (e) => { m.enlarge(false); m.toggle(false); e.currentTarget.blur(); });
  open.addEventListener('click', () => { m.toggle(true); open.blur(); });
  const zoomBy = (d) => { m.zoom = Math.max(Z_MIN, Math.min(Z_MAX, (m.zoom ?? m.z) + d)); drawnAt = 0; };
  // the point of the route under the finger or the mouse, if there is one
  const pickAt = (e, reach) => {
    const r = view.getBoundingClientRect(), k = view.clientWidth / r.width, px = (e.clientX - r.left) * k, py = (e.clientY - r.top) * k, P = m.path || [];
    let best = null;
    for (let i = 1; i < P.length; i++) {
      const a = P[i - 1], b = P[i], dx = b.sx - a.sx, dy = b.sy - a.sy, l = dx * dx + dy * dy;
      const t = l ? Math.max(0, Math.min(1, ((px - a.sx) * dx + (py - a.sy) * dy) / l)) : 1;
      const sx = a.sx + dx * t, sy = a.sy + dy * t, d = Math.hypot(sx - px, sy - py);
      if (d < (best?.d ?? reach)) best = { d, sx, sy, x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, leg: b.leg };
    }
    return best && Math.hypot(px - P[0].sx, py - P[0].sy) > 11 ? best : null;      // on the aircraft itself: no
  };
  view.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    const was = m.pick; m.pick = e.target.closest('button') ? null : pickAt(e, 10);
    if (was || m.pick) drawnAt = Math.min(drawnAt, performance.now() - 200);
  });
  view.addEventListener('pointerleave', () => { m.pick = null; });
  view.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b) { zoomBy(Number(b.dataset.z)); b.blur(); return; }
    const p = pickAt(e, e.pointerType === 'mouse' ? 10 : 16);
    if (p) { m.pick = null; onPick(p); drawnAt = 0; return; }
    if (m.zoom !== null) { m.zoom = null; m.near = false; } else m.near = !m.near;
    drawnAt = 0;
  });
  view.addEventListener('wheel', (e) => { e.preventDefault(); e.stopPropagation(); zoomBy(Math.max(-0.5, Math.min(0.5, -e.deltaY / 100))); }, { passive: false });
  m.clear = () => { m.trail = []; m.zoom = null; };

  m.step = (now) => {
    if (now - drawnAt < 250) return;
    drawnAt = now;
    const s = get();
    if (!s) return;
    // the way flown: a point every 150 m or so, also while the card is off
    const jump = m.trail.length ? Math.round(s.x - m.trail.at(-1).x) : 0;      // across the date line
    if (jump) for (const p of m.trail) p.x += jump;
    const last = m.trail.at(-1), moved = last ? Math.hypot(s.x - last.x, s.y - last.y) / s.metre : Infinity;
    if (moved > 5000) m.trail = [];                    // somewhere else: a new flight
    if (moved > 150) { m.trail.push({ x: s.x, y: s.y }); if (m.trail.length > 4000) m.trail = m.trail.filter((_, i) => i % 2 === 0); }
    if (m.on) draw(s);
  };

  function draw(s) {
    const W = view.clientWidth, H = view.clientHeight, dpr = Math.min(2, devicePixelRatio || 1);
    if (!W || !H) return;
    for (const c of [base, over]) if (c.width !== Math.round(W * dpr) || c.height !== Math.round(H * dpr)) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
    const c = s.course;
    // what to show: all of the route, or the surroundings of the aircraft
    let cx = s.x, cy = s.y, z = s.speed > 70 ? 11 : 12;
    if (m.near && m.zoom === null) z = 13.5;
    else if (c && (c.pts.length || c.circle)) {
      const xs = [s.x], ys = [s.y];
      for (const p of c.pts) { xs.push(p.x); ys.push(p.y); }
      if (c.circle) { xs.push(c.circle.x - c.circle.r, c.circle.x + c.circle.r); ys.push(c.circle.y - c.circle.r, c.circle.y + c.circle.r); }
      const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
      const fit = Math.log2(Math.min((W - 38 - STRIP) / Math.max(x1 - x0, 1e-9), (H - 44) / Math.max(y1 - y0, 1e-9)) / 256);
      z = Math.max(Z_MIN, Math.min(14, Math.floor(fit * 2) / 2));      // half steps, so the map does not swim
      if (m.zoom === null || m.zoom <= z) { cx = (x0 + x1) / 2 + STRIP / 2 / (256 * 2 ** (m.zoom ?? z)); cy = (y0 + y1) / 2; }      // zoomed in by hand: around the aircraft
    }
    if (m.zoom !== null) z = m.zoom;
    m.z = z;
    const S = 256 * 2 ** z;                             // pixels across the world
    const edge = Math.min(0.5, (H / 2 - 22) / S);       // not far beyond the map's top and bottom (85° north and south)
    cy = Math.max(edge, Math.min(1 - edge, cy));
    const X = (p) => (p.x - cx) * S + W / 2, Y = (p) => (p.y - cy) * S + H / 2;

    // ---- the map
    const g = base.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = '#eee'; g.fillRect(0, 0, W, H);
    const tz = Math.max(0, Math.min(18, Math.ceil(z - 0.01))), n = 2 ** tz, ts = S / n;
    const ox = cx * S - W / 2, oy = cy * S - H / 2;
    for (let tx = Math.floor(ox / ts); tx * ts < ox + W; tx++) for (let ty = Math.floor(oy / ts); ty * ts < oy + H; ty++) {
      const px = tx * ts - ox, py = ty * ts - oy;
      const img = tile(tz, tx, ty);
      if (img) { g.drawImage(img, px, py, ts + 0.5, ts + 0.5); continue; }
      for (let up = 1; up <= 4 && tz - up >= 0; up++) {         // still loading: the coarser map, if it is there
        const k = 2 ** up, big = tile(tz - up, Math.floor(tx / k), Math.floor(ty / k), false);
        if (!big) continue;
        const q = 256 / k;
        g.drawImage(big, (((tx % k) + k) % k) * q, (((ty % k) + k) % k) * q, q, q, px, py, ts + 0.5, ts + 0.5);
        break;
      }
    }

    // ---- the flight over it
    const o = over.getContext('2d');
    o.setTransform(dpr, 0, 0, dpr, 0, 0);
    o.clearRect(0, 0, W, H);
    o.lineCap = 'round'; o.lineJoin = 'round';
    const line = (path, color, w, dash = []) => {
      o.beginPath(); path();
      o.setLineDash([]); o.strokeStyle = DARK; o.lineWidth = w + 2.5; o.stroke();
      o.setLineDash(dash); o.strokeStyle = color; o.lineWidth = w; o.stroke();
      o.setLineDash([]);
    };
    const disc = (x, y, r, color) => { o.beginPath(); o.arc(x, y, r + 1.3, 0, 7); o.fillStyle = DARK; o.fill(); o.beginPath(); o.arc(x, y, r, 0, 7); o.fillStyle = color; o.fill(); };
    const list = marks();
    for (const k of list) if (k.kind === 'runway' && z > 7) {
      const l = Math.max(9, k.len * s.metre * S) / 2, a = k.hdg * Math.PI / 180, x = X(k), y = Y(k);
      line(() => { o.moveTo(x - Math.sin(a) * l, y + Math.cos(a) * l); o.lineTo(x + Math.sin(a) * l, y - Math.cos(a) * l); }, WHITE, 2.5);
    }
    if (m.trail.length) line(() => { m.trail.forEach((p, i) => (i ? o.lineTo(X(p), Y(p)) : o.moveTo(X(p), Y(p)))); o.lineTo(X(s), Y(s)); }, WHITE, 1.6);
    const ax = X(s), ay = Y(s);
    m.path = null;
    if (c?.ray != null) { const a = c.ray * Math.PI / 180, l = Math.max(W, H); m.path = [{ sx: ax, sy: ay, x: s.x, y: s.y }, { sx: ax + Math.sin(a) * l, sy: ay - Math.cos(a) * l, x: s.x + Math.sin(a) * l / S, y: s.y - Math.cos(a) * l / S, leg: 0 }]; }
    if (c?.ray != null) { const a = c.ray * Math.PI / 180, l = W + H; line(() => { o.moveTo(ax, ay); o.lineTo(ax + Math.sin(a) * l, ay - Math.cos(a) * l); }, RED, 2.4, [1, 5]); }
    if (c?.circle) line(() => o.arc(X(c.circle), Y(c.circle), c.circle.r * S, 0, 7), RED, 2.4, [1, 5]);
    if (c?.pts.length) {
      const P = [{ x: ax, y: ay }, ...c.pts.map((p) => ({ x: X(p), y: Y(p) }))];
      line(() => {
        o.moveTo(ax, ay);
        for (let i = 1; i < P.length; i++) {
          if (i === P.length - 1) { o.lineTo(P[i].x, P[i].y); break; }
          // it flies round the corners: as wide as the turn, as far as the legs allow
          const a = Math.hypot(P[i].x - P[i - 1].x, P[i].y - P[i - 1].y), b = Math.hypot(P[i + 1].x - P[i].x, P[i + 1].y - P[i].y);
          o.arcTo(P[i].x, P[i].y, P[i + 1].x, P[i + 1].y, Math.min((c.turn || 0) * S, 0.4 * Math.min(a, b)));
        }
      }, RED, 2.4);
      m.path = [{ sx: ax, sy: ay, x: s.x, y: s.y }, ...c.pts.map((p) => ({ sx: X(p), sy: Y(p), x: p.x, y: p.y, leg: p.leg }))];
      const e = P.at(-1);
      disc(e.x, e.y, 5, WHITE); disc(e.x, e.y, 1.6, RED);
    }
    for (const k of list) {
      if (k.kind === 'fire') disc(X(k), Y(k), 3.5, '#ff8a1f');
      else if (k.kind === 'target') disc(X(k), Y(k), 3.2, k.done ? '#8a8a8a' : WHITE);
    }
    if (m.pick && m.path) { disc(m.pick.sx, m.pick.sy, 6, WHITE); disc(m.pick.sx, m.pick.sy, 3.5, RED); }
    // the aircraft
    o.save(); o.translate(ax, ay); o.rotate(s.hdg * Math.PI / 180);
    o.beginPath(); o.moveTo(0, -9); o.lineTo(6.5, 7); o.lineTo(0, 3.6); o.lineTo(-6.5, 7); o.closePath();
    o.lineWidth = 3; o.strokeStyle = '#000'; o.stroke(); o.fillStyle = WHITE; o.fill(); o.restore();
    // the scale: a round distance of about a quarter of the card
    // (not far out: there the map's scale is different from north to south)
    if (z >= 5) {
      const goal = W / 4 / (s.metre * S), p10 = 10 ** Math.floor(Math.log10(goal)), d = [5, 2, 1].find((f) => f * p10 <= goal) * p10, w = d * s.metre * S;
      line(() => { o.moveTo(10, H - 9); o.lineTo(10 + w, H - 9); }, WHITE, 1.6);
      o.font = '600 10px system-ui, sans-serif'; o.lineWidth = 3; o.strokeStyle = '#000'; o.fillStyle = WHITE;
      const label = d >= 1000 ? `${d / 1000} km` : `${d} m`;
      o.strokeText(label, 10, H - 15); o.fillText(label, 10, H - 15);
    }

    // ---- where to, how far, how long
    let text = '';
    if (c?.left > 0) {
      text = `${dec(c.left / 1000, c.left < 1e6 ? 1 : 0)} km`;
      if (s.speed > 8) { const min = c.left / s.speed / 60; text += min < 1 ? ' · <1 min' : min < 100 ? ` · ${Math.round(min)} min` : ` · ${dec(min / 60)} h`; }
    }
    name.textContent = m.pick && c ? L('▶▶ Skip to here') : c ? c.name : L('Autopilot off'); info.textContent = text;
  }

  show();
  return m;
}
