// Airfields: a grass runway draped on the terrain, plus hangar, clubhouse and windsock.
import * as THREE from 'three';
import { plain } from './comic.js';

export const AIRFIELDS = [
  // Invented: a grass strip on the meadows below Neuschwanstein castle, flat and without houses. It takes off to the
  // north, over the lake; to the south stand the Alps.
  { id: 'castle', name: 'Castle Meadow', lat: 47.57489, lon: 10.74472, hdg: 15, length: 1000, width: 24, elev: 788, takeoff: 15 },
  // Real ones: the main runway of each from OpenStreetMap (its middle, direction, length and surface; aeroway=runway).
  // Their buildings come from the map data, so none are added here. elev is only a fallback until the terrain has loaded.
  { id: 'lowi', name: 'Innsbruck', lat: 47.26020, lon: 11.34400, hdg: 81, length: 2000, width: 45, elev: 580, surface: 'asphalt', facilities: false },
  { id: 'lszs', name: 'Samedan', lat: 46.53425, lon: 9.88397, hdg: 29, length: 1838, width: 40, elev: 1707, surface: 'asphalt', facilities: false },
  { id: 'lflp', name: 'Annecy', lat: 45.92916, lon: 6.09877, hdg: 39, length: 1628, width: 30, elev: 460, surface: 'asphalt', facilities: false },
  { id: 'lszh', name: 'Zürich', lat: 47.46063, lon: 8.54630, hdg: 155, length: 3692, width: 60, elev: 430, surface: 'asphalt', facilities: false },
  { id: 'lfmn', name: 'Nice', lat: 43.65617, lon: 7.21546, hdg: 45, length: 2955, width: 45, elev: 4, surface: 'asphalt', facilities: false },
  { id: 'lipv', name: 'Venice Lido', lat: 45.42894, lon: 12.38909, hdg: 54, length: 992, width: 45, elev: 4, facilities: false },
  { id: 'eglc', name: 'London City', lat: 51.50521, lon: 0.05520, hdg: 93, length: 1498, width: 30, elev: 6, surface: 'asphalt', facilities: false },
  { id: 'lxgb', name: 'Gibraltar', lat: 36.15117, lon: -5.34984, hdg: 88, length: 1757, width: 45, elev: 4, surface: 'asphalt', facilities: false },
  { id: 'entc', name: 'Tromsø', lat: 69.68308, lon: 18.91874, hdg: 13, length: 2437, width: 45, elev: 9, surface: 'asphalt', facilities: false },
  { id: 'efro', name: 'Rovaniemi', lat: 66.56483, lon: 25.83043, hdg: 37, length: 2986, width: 60, elev: 195, surface: 'asphalt', facilities: false },
  { id: 'birk', name: 'Reykjavík', lat: 64.12930, lon: -21.93757, hdg: 175, length: 1474, width: 45, elev: 14, surface: 'asphalt', facilities: false },
  { id: 'kjfk', name: 'New York JFK', lat: 40.63818, lon: -73.79425, hdg: 121, length: 4417, width: 61, elev: 4, surface: 'concrete', facilities: false },
  { id: 'ksfo', name: 'San Francisco', lat: 37.62133, lon: -122.37574, hdg: 118, length: 3520, width: 61, elev: 4, surface: 'asphalt', facilities: false },
  { id: 'kase', name: 'Aspen', lat: 39.22188, lon: -106.86826, hdg: 160, length: 2437, width: 30, elev: 2350, surface: 'asphalt', facilities: false },
  { id: 'tncm', name: 'Sint Maarten', lat: 18.04092, lon: -63.10896, hdg: 81, length: 2299, width: 45, elev: 4, surface: 'asphalt', facilities: false },
  { id: 'sbrj', name: 'Rio de Janeiro', lat: -22.91054, lon: -43.16282, hdg: 177, length: 1321, width: 42, elev: 3, surface: 'asphalt', facilities: false },
  { id: 'fact', name: 'Cape Town', lat: -33.97380, lon: 18.60448, hdg: 165, length: 3203, width: 61, elev: 45, surface: 'asphalt', facilities: false },
  { id: 'nzqn', name: 'Queenstown', lat: -45.01827, lon: 168.74672, hdg: 78, length: 1773, width: 45, elev: 355, surface: 'asphalt', facilities: false },
  { id: 'yssy', name: 'Sydney', lat: -33.94719, lon: 151.17621, hdg: 168, length: 3875, width: 45, elev: 5, surface: 'asphalt', facilities: false },
];
/** Concrete and asphalt runways (the rest are grass). */
export const paved = (af) => af.surface === 'concrete' || af.surface === 'asphalt';

function concreteTexture(af) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 4096;            // across x along
  const g = c.getContext('2d');
  // concrete slabs, each a slightly different grey, with dark joints
  const rows = 160, cols = 6;
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
    const v = (af.surface === 'asphalt' ? 88 : 150) + Math.floor(Math.random() * 22) - (j === 0 || j === cols - 1 ? 12 : 0);
    g.fillStyle = `rgb(${v},${v},${v - 4})`;
    g.fillRect(j * 256 / cols, i * 4096 / rows, 256 / cols, 4096 / rows);
  }
  g.strokeStyle = 'rgba(40,40,40,0.55)'; g.lineWidth = 1.5;
  for (let i = 0; i <= rows; i++) { g.beginPath(); g.moveTo(0, i * 4096 / rows); g.lineTo(256, i * 4096 / rows); g.stroke(); }
  for (let j = 0; j <= cols; j++) { g.beginPath(); g.moveTo(j * 256 / cols, 0); g.lineTo(j * 256 / cols, 4096); g.stroke(); }
  // tyre marks near both ends
  for (const y0 of [260, 4096 - 900]) {
    const grad = g.createLinearGradient(0, y0, 0, y0 + 640);
    grad.addColorStop(0, 'rgba(30,30,30,0)'); grad.addColorStop(0.5, 'rgba(30,30,30,0.35)'); grad.addColorStop(1, 'rgba(30,30,30,0)');
    g.fillStyle = grad; g.fillRect(96, y0, 64, 640);
  }
  g.fillStyle = '#f2f2ec';
  // centre line dashes
  for (let y = 200; y < 4096 - 200; y += 60) g.fillRect(125, y, 6, 30);
  // edge lines
  g.fillRect(6, 0, 4, 4096); g.fillRect(246, 0, 4, 4096);
  const num1 = String(Math.round(af.hdg / 10)).padStart(2, '0');
  const num2 = String(Math.round(((af.hdg + 180) % 360) / 10)).padStart(2, '0');
  for (const end of [0, 1]) {
    g.save();
    if (end) { g.translate(256, 4096); g.rotate(Math.PI); }
    for (let k = 0; k < 8; k++) if (k !== 3 && k !== 4) g.fillRect(18 + k * 28, 4096 - 70, 14, 60);
    g.font = 'bold 90px sans-serif';
    g.textAlign = 'center';
    g.fillText(end ? num2 : num1, 128, 4096 - 100);
    g.restore();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function runwayTexture(af) {
  if (paved(af)) return concreteTexture(af);
  const c = document.createElement('canvas');
  c.width = 128; c.height = 2048;            // across x along
  const g = c.getContext('2d');
  // mown grass stripes
  for (let i = 0; i < 64; i++) {
    g.fillStyle = i % 2 ? '#6f9a45' : '#7fab50';
    g.fillRect(0, i * 32, 128, 32);
  }
  // darker worn centre line
  const grad = g.createLinearGradient(0, 0, 128, 0);
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(0.5, 'rgba(90,80,40,0.25)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 2048);
  // white threshold bars and runway numbers at both ends
  g.fillStyle = '#f4f4ee';
  const num1 = String(Math.round(af.hdg / 10)).padStart(2, '0');
  const num2 = String(Math.round(((af.hdg + 180) % 360) / 10)).padStart(2, '0');
  for (const end of [0, 1]) {
    g.save();
    if (end) { g.translate(128, 2048); g.rotate(Math.PI); }
    for (let k = 0; k < 6; k++) g.fillRect(10 + k * 19, 2048 - 40, 10, 34);
    g.font = 'bold 56px sans-serif';
    g.textAlign = 'center';
    g.fillText(end ? num2 : num1, 64, 2048 - 70);
    g.restore();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export class Airfields {
  constructor({ scene, world, groundHeight, lonLatToWorld }) {
    this.scene = scene;
    this.world = world;
    this.groundHeight = groundHeight;
    this.lonLatToWorld = lonLatToWorld;
    this.built = new Map();
  }

  reset() {
    for (const b of this.built.values()) this.scene.remove(b.group);
    this.built.clear();
  }

  frame(af) {
    const c = this.lonLatToWorld(af.lon, af.lat);
    const a = af.hdg * Math.PI / 180;
    return { cx: c.x, cz: c.z, dx: Math.sin(a), dz: -Math.cos(a) }; // dir of heading hdg
  }

  update() {
    for (const af of AIRFIELDS) {
      if (this.built.has(af.id)) continue;
      const f = this.frame(af);
      if (Math.hypot(f.cx, f.cz) > 40000) continue;
      const L = af.length / 2;
      const pts = [[f.cx, f.cz], [f.cx + f.dx * L, f.cz + f.dz * L], [f.cx - f.dx * L, f.cz - f.dz * L]];
      if (pts.some(([x, z]) => this.groundHeight(x, z) === null)) continue;
      this.built.set(af.id, { af, f, group: this.build(af, f) });
    }
  }

  build(af, f) {
    const group = new THREE.Group();
    const L = af.length, W = af.width;
    const px = f.dz * -1, pz = f.dx;   // perpendicular (to the right of heading)
    const gh = (x, z) => this.groundHeight(x, z) ?? af.elev;

    // runway strip draped over terrain
    const segL = Math.ceil(L / 5), segW = 4;
    const pos = [], uv = [], idx = [];
    for (let i = 0; i <= segL; i++) {
      const s = -L / 2 + (i / segL) * L;
      for (let j = 0; j <= segW; j++) {
        const o = -W / 2 + (j / segW) * W;
        const x = f.cx + f.dx * s + px * o, z = f.cz + f.dz * s + pz * o;
        pos.push(x, gh(x, z) + 0.25, z);
        uv.push(j / segW, i / segL);
      }
    }
    for (let i = 0; i < segL; i++) for (let j = 0; j < segW; j++) {
      const a = i * (segW + 1) + j, b = a + 1, c = a + segW + 1, d = c + 1;
      idx.push(a, b, c, b, d, c);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const strip = new THREE.Mesh(geo, plain(new THREE.MeshLambertMaterial({ map: runwayTexture(af), side: THREE.DoubleSide })));
    group.add(strip);

    const place = (obj, s, o, yOff = 0) => {
      const x = f.cx + f.dx * s + px * o, z = f.cz + f.dz * s + pz * o;
      obj.position.set(x, gh(x, z) + yOff, z);
      obj.rotation.y = -af.hdg * Math.PI / 180;
      group.add(obj);
      return obj;
    };

    // edge markers every 50 m (white/orange)
    const markerGeo = new THREE.BoxGeometry(0.6, 0.5, 1.4);
    const white = new THREE.MeshLambertMaterial({ color: 0xf6f6f0 });
    const orange = new THREE.MeshLambertMaterial({ color: 0xff7a1a });
    for (let s = -L / 2; s <= L / 2; s += paved(af) ? 60 : 50) for (const o of [-W / 2 - 1, W / 2 + 1]) {
      place(new THREE.Mesh(markerGeo, Math.abs(s) > L / 2 - 60 ? orange : white), s, o, 0.25);
    }

    if (af.facilities === false) {     // the real buildings on the site come from the map data
      this.scene.add(group);
      return group;
    }

    // hangar with curved roof
    const hangar = new THREE.Group();
    const hMat = new THREE.MeshLambertMaterial({ color: 0x8a9383 });
    const roofGeo = new THREE.CylinderGeometry(12, 12, 36, 20, 1, false, -Math.PI / 2, Math.PI);
    roofGeo.rotateZ(Math.PI / 2);
    roofGeo.scale(1, 0.55, 1);
    const roof = new THREE.Mesh(roofGeo, new THREE.MeshLambertMaterial({ color: 0x7d857a, side: THREE.DoubleSide }));
    roof.rotation.y = Math.PI / 2;
    roof.position.y = 6;
    hangar.add(roof);
    const walls = new THREE.Mesh(new THREE.BoxGeometry(24, 6, 36), hMat);
    walls.position.y = 3;
    hangar.add(walls);
    const door = new THREE.Mesh(new THREE.BoxGeometry(20, 5.5, 0.3), new THREE.MeshLambertMaterial({ color: 0x3f4640 }));
    door.position.set(0, 2.75, -18.1);
    hangar.add(door);
    hangar.rotation.order = 'YXZ';
    const hg = place(hangar, -120, W / 2 + 55, -0.3);
    hg.rotation.y += Math.PI / 2;   // doors face the runway

    // clubhouse
    const club = new THREE.Group();
    const cBody = new THREE.Mesh(new THREE.BoxGeometry(14, 4, 8), new THREE.MeshLambertMaterial({ color: 0xeee6d6 }));
    cBody.position.y = 2;
    club.add(cBody);
    const cRoof = new THREE.Mesh(new THREE.ConeGeometry(9, 2.5, 4), new THREE.MeshLambertMaterial({ color: 0x9c3f2a }));
    cRoof.rotation.y = Math.PI / 4;
    cRoof.scale.set(1.15, 1, 0.68);
    cRoof.position.y = 5.25;
    club.add(cRoof);
    place(club, -60, W / 2 + 45, -0.3);

    // windsock
    const sock = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 7, 8), white);
    pole.position.y = 3.5;
    sock.add(pole);
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.25, 3, 12, 1, true), new THREE.MeshLambertMaterial({ color: 0xff6a10, side: THREE.DoubleSide }));
    cone.rotation.z = Math.PI / 2 - 0.25;
    cone.position.set(1.5, 6.6, 0);
    sock.add(cone);
    place(sock, 40, -W / 2 - 25, 0);

    this.scene.add(group);
    return group;
  }

  // which airfield's runway (if any) contains the point
  runwayAt(x, z) {
    for (const { af, f } of this.built.values()) {
      const rx = x - f.cx, rz = z - f.cz;
      const along = rx * f.dx + rz * f.dz;
      const across = rx * -f.dz + rz * f.dx;
      if (Math.abs(along) <= af.length / 2 + 20 && Math.abs(across) <= af.width / 2 + 5) return af;
    }
    return null;
  }

  nearest(x, z) {
    let best = null;
    for (const af of AIRFIELDS) {
      const f = this.frame(af);
      const d = Math.hypot(f.cx - x, f.cz - z);
      if (!best || d < best.dist) {
        let brg = Math.atan2(f.cx - x, -(f.cz - z)) * 180 / Math.PI;
        best = { af, dist: d, bearing: (brg + 360) % 360 };
      }
    }
    return best;
  }
}
