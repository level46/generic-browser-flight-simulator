// Present targets for Santa's sleigh: places you pick on a map (menu: "Present targets…"). In the
// air each one is a column of golden light with a big present over it; a present that lands within
// 15 m of a target delivers it (the column turns green). The targets are kept on this device.
import * as THREE from 'three';
import { plain } from './comic.js';
import { buildPresent } from './sleigh.js';
import { searchPlaces, showMatches, placeAt, kmText } from './places.js';
import { km } from './globe.js';
import { L, translate } from './i18n.js';

const STORE = 'gbfs.targets';
const ORDERS = { near: 'Nearest next', far: 'Farthest first', name: 'Name A–Z', mine: 'My order' };
const HIT = 15;
const TILE = (z, x, y) => `https://tile.openstreetmap.org/${z}/${x}/${y}.png`;

export class Targets {
  constructor({ scene, groundHeight, lonLatToWorld }) {
    this.scene = scene; this.groundHeight = groundHeight; this.lonLatToWorld = lonLatToWorld;
    this.list = [];
    try { this.list = (JSON.parse(localStorage.getItem(STORE)) || []).map((t) => ({ lat: t.lat, lon: t.lon, name: t.name, where: t.where, done: false })); } catch { /* none yet */ }
    this.order = 'near';             // how the list is sorted, and the order they are flown in
    try { const o = localStorage.getItem(`${STORE}.order`); if (ORDERS[o]) this.order = o; } catch { /* private mode */ }
    this.objs = []; this.visible = false;
  }
  save() { try { localStorage.setItem(STORE, JSON.stringify(this.list.map(({ lat, lon, name, where }) => ({ lat, lon, name, where })))); localStorage.setItem(`${STORE}.order`, this.order); } catch { /* private mode */ } }
  /** Sorts the list the chosen way, seen from { lat, lon }; "my order" stays as it is */
  arrange(from) {
    if (this.order === 'name') this.list.sort((a, b) => !a.name - !b.name || (a.name || '').localeCompare(b.name || '', undefined, { numeric: true, sensitivity: 'base' }));
    else if (this.order === 'far') this.list.sort((a, b) => km(b, from) - km(a, from));
    else if (this.order === 'near') {      // each time the one nearest to the last, as the round flies them; delivered ones at the end
      const rest = [...this.list], out = [];
      for (let at = from; rest.length;) {
        let k = 0;
        rest.forEach((t, i) => { if (t.done === rest[k].done ? km(t, at) < km(rest[k], at) : !t.done) k = i; });
        [at] = rest.splice(k, 1); out.push(at);
      }
      this.list = out;
    }
  }
  get left() { return this.list.filter((t) => !t.done).length; }

  // the beacons, placed again after the map's origin moved (a new start place)
  rebuild() {
    for (const o of this.objs) this.scene.remove(o);
    this.objs = [];
    for (const t of this.list) {
      const g = new THREE.Group();
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(3, 3, 260, 16, 1, true),
        plain(new THREE.MeshBasicMaterial({ color: t.done ? 0x3cff6a : 0xffc93a, transparent: true, opacity: 0.32, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })));
      beam.position.y = 130;
      const p = buildPresent(0xd42a2a, 1); p.scale.setScalar(5); p.position.y = 28;
      g.add(beam, p);
      g.userData = { beam, present: p };
      const w = this.lonLatToWorld(t.lon, t.lat);
      g.position.set(w.x, 0, w.z);
      t.x = w.x; t.z = w.z;
      this.scene.add(g); this.objs.push(g);
    }
  }

  step(dt, show) {
    this.objs.forEach((g, i) => {
      const t = this.list[i], h = this.groundHeight(t.x, t.z);
      g.visible = show && h !== null;
      if (!g.visible) return;
      g.position.y = h;
      g.userData.present.rotation.y += dt * 0.8;
      g.userData.present.visible = !t.done;
      g.userData.beam.material.color.set(t.done ? 0x3cff6a : 0xffc93a);
    });
  }

  /** a present landed at (x, z): the number (1…) of the target it delivered, or 0 */
  deliver(x, z) {
    for (let i = 0; i < this.list.length; i++) {
      const t = this.list[i];
      if (!t.done && Math.hypot(t.x - x, t.z - z) < HIT) { t.done = true; return i + 1; }
    }
    return 0;
  }
  /** is (x, z) on an open target? */
  on(x, z) { return this.list.some((t) => !t.done && Math.hypot(t.x - x, t.z - z) < HIT); }
  /** the next one to fly to: the nearest, or the first open one of the list if it is sorted another way */
  next(x, z) {
    let best = null;
    this.list.forEach((t, i) => {
      if (t.done) return;
      const d = Math.hypot(t.x - x, t.z - z);
      if (!best || (this.order === 'near' && d < best.dist)) best = { i, dist: d, brg: (Math.atan2(t.x - x, -(t.z - z)) * 180 / Math.PI + 360) % 360 };
    });
    return best;
  }
  resetDone() { for (const t of this.list) t.done = false; }

  // ------------------------------------------------------------ the map to pick them on
  edit(lat, lon, onClose) {
    const box = document.createElement('div');
    box.style.cssText = 'position:fixed;inset:0;z-index:50;background:#10182e;display:flex;flex-direction:column;font:14px system-ui,sans-serif;color:#fff';
    box.innerHTML = `<div style="display:flex;gap:8px;align-items:center;padding:8px 10px;flex-wrap:wrap;background:#10182e">
        <b style="flex:1;min-width:200px">Present targets: tap the map to add one, tap a target to remove it <span id="tgN"></span></b>
        <button data-a="in">+</button><button data-a="out">−</button><button data-a="reset">Deliver again</button><button data-a="clear">Remove all</button><button data-a="done"><b>Done</b></button>
        <form style="display:flex;gap:8px;flex:1 1 100%;margin:0"><input type="search" enterkeyhint="search" aria-label="Search an address or place" placeholder="Search an address or place…" style="flex:1;min-width:0;max-width:420px;font:16px system-ui,sans-serif;padding:7px 14px;border-radius:999px;border:1px solid rgba(255,255,255,.3);background:#111;color:#fff"><button>Search</button></form>
        <div id="tgHint" role="status" style="flex:1 1 100%;color:#a3a3a3" hidden></div>
        <div id="tgFound" class="matches" style="flex:1 1 100%;max-width:520px;max-height:38vh" hidden></div></div>
      <style>
        #tgMain { flex: 1; min-height: 0; display: flex; }
        #tgMap { flex: 1; min-width: 0; min-height: 0; position: relative; }
        #tgSide { width: 300px; display: flex; flex-direction: column; min-height: 0; background: #10182e; }
        #tgSide[hidden] { display: none; }
        #tgSide label { display: flex; align-items: center; gap: 8px; padding: 8px 10px; color: #a3a3a3; }
        #tgSide select { flex: 1; min-width: 0; font: 14px system-ui, sans-serif; padding: 7px 10px; border-radius: 7px; border: 1px solid rgba(255,255,255,.3); background: #2b3b64; color: #fff; }
        #tgList { flex: 1; min-height: 0; overflow-y: auto; margin: 0; padding: 0; list-style: none; }
        #tgList li { display: flex; align-items: center; gap: 2px; padding: 0 6px 0 10px; border-top: 1px solid rgba(255,255,255,.16); }
        #tgList button { font: 600 14px system-ui, sans-serif; background: none; border: 0; color: #fff; cursor: pointer; min-width: 34px; height: 40px; padding: 0; border-radius: 8px; }
        #tgList button:disabled { opacity: .25; cursor: default; }
        #tgList button:not(:disabled):hover, #tgList button:focus-visible { background: rgba(255,255,255,.14); }
        #tgList .go { flex: 1; min-width: 0; height: auto; padding: 7px 4px; text-align: left; font-weight: 400; }
        #tgList .go b, #tgList .go span { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        #tgList .go span { color: #a3a3a3; font-size: 11px; }
        #tgList .done b { color: #5fd38a; }
        @media (orientation: portrait) { #tgMain { flex-direction: column-reverse; } #tgSide { width: auto; max-height: 40%; } }
      </style>
      <div id="tgMain"><div id="tgSide" hidden><label>Order <select id="tgOrder">${Object.entries(ORDERS).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></label><ol id="tgList"></ol></div>
        <div id="tgMap"><canvas style="position:absolute;inset:0;width:100%;height:100%;touch-action:none;cursor:crosshair"></canvas></div></div>
      <div style="font-size:11px;padding:3px 8px;background:#10182e;color:#b3bfdc">Map © <a style="color:#fff" href="https://www.openstreetmap.org/copyright" target="_blank">OpenStreetMap</a> contributors</div>`;
    translate(box);
    for (const b of box.querySelectorAll('button')) b.style.cssText = 'font:600 13px system-ui,sans-serif;padding:8px 16px;border-radius:7px;border:0;background:#ffd23a;color:#10182e;cursor:pointer';
    document.body.append(box);
    const cv = box.querySelector('canvas'), g = cv.getContext('2d');
    const imgs = new Map();
    let z = 15;
    const proj = (la, lo, zz = z) => { const n = 256 * 2 ** zz, r = la * Math.PI / 180; return [(lo + 180) / 360 * n, (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * n]; };
    const unproj = (px, py, zz = z) => { const n = 256 * 2 ** zz; return [Math.atan(Math.sinh(Math.PI * (1 - 2 * py / n))) * 180 / Math.PI, px / n * 360 - 180]; };
    let [cx, cy] = proj(lat, lon);
    const plane = { lat, lon };
    let found = null;                // the place picked from the search
    const draw = () => {
      const W = cv.width = cv.clientWidth * devicePixelRatio, H = cv.height = cv.clientHeight * devicePixelRatio;
      g.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
      const w = W / devicePixelRatio, h = H / devicePixelRatio, x0 = cx - w / 2, y0 = cy - h / 2, n = 2 ** z;
      g.fillStyle = '#ddd'; g.fillRect(0, 0, w, h);
      for (let ty = Math.floor(y0 / 256); ty <= Math.floor((y0 + h) / 256); ty++) for (let tx = Math.floor(x0 / 256); tx <= Math.floor((x0 + w) / 256); tx++) {
        if (ty < 0 || ty >= n) continue;
        const key = `${z}/${((tx % n) + n) % n}/${ty}`;
        let im = imgs.get(key);
        if (!im) { im = new Image(); im.onload = draw; im.src = TILE(z, ((tx % n) + n) % n, ty); imgs.set(key, im); }
        if (im.complete && im.naturalWidth) g.drawImage(im, tx * 256 - x0, ty * 256 - y0);
      }
      const [px, py] = proj(plane.lat, plane.lon);
      g.fillStyle = '#e02020'; g.beginPath(); g.arc(px - x0, py - y0, 6, 0, 7); g.fill();
      if (found) {
        const [x, y] = proj(found.lat, found.lon);
        g.strokeStyle = '#000'; g.lineWidth = 3; g.beginPath(); g.arc(x - x0, y - y0, 20, 0, 7); g.stroke();
        g.beginPath(); g.arc(x - x0, y - y0, 2, 0, 7); g.stroke();
      }
      g.font = 'bold 13px system-ui'; g.textAlign = 'center';
      this.list.forEach((t, i) => {
        const [x, y] = proj(t.lat, t.lon);
        g.fillStyle = t.done ? '#21a34a' : '#d4202a'; g.strokeStyle = '#fff'; g.lineWidth = 3;
        g.beginPath(); g.arc(x - x0, y - y0, 12, 0, 7); g.fill(); g.stroke();
        g.fillStyle = '#fff'; g.fillText(String(i + 1), x - x0, y - y0 + 4.5);
      });
      box.querySelector('#tgN').textContent = `(${this.list.length})`;
    };
    // the list: sorted the chosen way; moving a target makes it "my order"
    const side = box.querySelector('#tgSide'), rows = box.querySelector('#tgList'), order = box.querySelector('#tgOrder');
    const showList = () => {
      side.hidden = !this.list.length;
      order.value = this.order;
      rows.replaceChildren(...this.list.map((t, i) => {
        const li = document.createElement('li');
        const button = (cls, label, text, act) => {
          const b = document.createElement('button');
          b.type = 'button'; b.className = cls; b.textContent = text; b.title = label; b.setAttribute('aria-label', `${label}: ${t.name || `${L('target')} ${i + 1}`}`);
          b.addEventListener('click', act); li.append(b);
          return b;
        };
        const go = button('go', L('Show on the map'), '', () => { [cx, cy] = proj(t.lat, t.lon); draw(); });
        const name = document.createElement('b'), where = document.createElement('span');
        name.textContent = `${i + 1}  ${t.name || `${t.lat.toFixed(4)}, ${t.lon.toFixed(4)}`}`;
        where.textContent = [t.done ? L('delivered') : '', kmText(km(t, plane)), t.where].filter(Boolean).join(' · ');
        go.append(name, where); if (t.done) li.className = 'done';
        const move = (d, cls) => {
          this.order = 'mine'; this.list.splice(i, 1); this.list.splice(i + d, 0, t); changed();
          const b = rows.children[i + d].querySelector(`.${cls}`); (b.disabled ? rows.children[i + d].querySelector('.go') : b).focus();
        };
        button('up', L('Move up'), '↑', () => move(-1, 'up')).disabled = i === 0;
        button('down', L('Move down'), '↓', () => move(1, 'down')).disabled = i === this.list.length - 1;
        button('del', L('Remove'), '×', () => { this.list.splice(i, 1); changed(); });
        return li;
      }));
    };
    const changed = () => { this.arrange(plane); this.save(); const at = rows.scrollTop; showList(); rows.scrollTop = at; draw(); };
    order.addEventListener('change', () => { this.order = order.value; changed(); });
    // targets tapped on the map get the name of what is there, one a second (Nominatim's usage policy)
    let naming = false;
    const nameThem = async () => {
      if (naming) return;
      naming = true;
      const tried = new Set();
      for (let t; box.isConnected && (t = this.list.find((q) => !q.name && !tried.has(q)));) {
        tried.add(t);
        try { Object.assign(t, await placeAt(t.lat, t.lon)); if (box.isConnected) changed(); else this.save(); } catch { /* it keeps its coordinates */ }
        await new Promise((r) => setTimeout(r, 1100));
      }
      naming = false;
    };
    const zoom = (d, ax = cv.clientWidth / 2, ay = cv.clientHeight / 2) => {
      const nz = Math.max(8, Math.min(19, z + d));
      if (nz === z) return;
      const [la, lo] = unproj(cx - cv.clientWidth / 2 + ax, cy - cv.clientHeight / 2 + ay);
      z = nz;
      const [nx, ny] = proj(la, lo);
      cx = nx + cv.clientWidth / 2 - ax; cy = ny + cv.clientHeight / 2 - ay;
      draw();
    };
    // the search: the best matches near the aircraft first; the one you pick is ringed on the map
    const form = box.querySelector('form'), hint = box.querySelector('#tgHint'), list = box.querySelector('#tgFound');
    const say = (text) => { hint.textContent = text; hint.hidden = !text; };
    let searchNo = 0;
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const q = form.querySelector('input').value.trim(), no = ++searchNo;
      list.hidden = true; say(q ? L('Searching…') : ''); draw();
      if (!q) return;
      let places = null;
      try { places = await searchPlaces(q, plane); } catch { /* said below */ }
      if (no !== searchNo || !box.isConnected) return;
      say(!places ? L('Search failed.') : places.length ? '' : L('Nothing found.'));
      showMatches(list, places || [], plane, (p) => {
        found = p; list.hidden = true; say(p.name + L(': tap the ring to put a target there'));
        z = 17; [cx, cy] = proj(p.lat, p.lon);
        form.querySelector('input').blur(); draw();
      });
      draw();
    });
    const ptrs = new Map(); let moved = false, pinch = 0;
    cv.addEventListener('pointerdown', (e) => { cv.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, [e.offsetX, e.offsetY]); moved = ptrs.size > 1; pinch = 0; });
    cv.addEventListener('pointermove', (e) => {
      const p = ptrs.get(e.pointerId); if (!p) return;
      if (ptrs.size === 2) {
        ptrs.set(e.pointerId, [e.offsetX, e.offsetY]);
        const [a, b] = [...ptrs.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (!pinch) pinch = d; else if (d / pinch > 1.5) { zoom(1, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); pinch = d; } else if (d / pinch < 0.66) { zoom(-1, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); pinch = d; }
        return;
      }
      const dx = e.offsetX - p[0], dy = e.offsetY - p[1];
      if (!moved && Math.hypot(dx, dy) < 6) return;
      moved = true; cx -= dx; cy -= dy; ptrs.set(e.pointerId, [e.offsetX, e.offsetY]); draw();
    });
    cv.addEventListener('pointerup', (e) => {
      ptrs.delete(e.pointerId);
      if (moved) { if (!ptrs.size) moved = false; return; }
      const x0 = cx - cv.clientWidth / 2, y0 = cy - cv.clientHeight / 2;
      const hit = this.list.findIndex((t) => { const [x, y] = proj(t.lat, t.lon); return Math.hypot(x - x0 - e.offsetX, y - y0 - e.offsetY) < 16; });
      if (hit >= 0) this.list.splice(hit, 1);
      else {
        const [la, lo] = unproj(x0 + e.offsetX, y0 + e.offsetY), t = { lat: la, lon: lo, done: false };
        if (found) { const [x, y] = proj(found.lat, found.lon); if (Math.hypot(x - x0 - e.offsetX, y - y0 - e.offsetY) < 21) { t.name = found.name; t.where = found.where; } }
        this.list.push(t);
      }
      changed(); nameThem();
    });
    cv.addEventListener('wheel', (e) => { e.preventDefault(); zoom(e.deltaY < 0 ? 1 : -1, e.offsetX, e.offsetY); }, { passive: false });
    const keyStop = (e) => { e.stopPropagation(); if (e.key === 'Escape') close(); };
    window.addEventListener('keydown', keyStop, true);
    const close = () => { window.removeEventListener('keydown', keyStop, true); window.removeEventListener('resize', draw); box.remove(); this.rebuild(); onClose?.(); };
    box.addEventListener('click', (e) => {
      const a = e.target.closest('button')?.dataset.a;
      if (a === 'in') zoom(1); else if (a === 'out') zoom(-1);
      else if (a === 'clear') { this.list = []; changed(); }
      else if (a === 'reset') { this.resetDone(); changed(); }
      else if (a === 'done') close();
    });
    window.addEventListener('resize', draw);
    changed(); nameThem();
  }
}
