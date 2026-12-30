// Is there water here? The water bomber scoops from lakes and rivers. The answer comes from the
// OpenStreetMap standard map (zoom 15): lakes, rivers and reservoirs are drawn in one colour there,
// #aad3df. Each tile is loaded once (the browser keeps it too) and read pixel by pixel.
// Map data © OpenStreetMap contributors.

const WATER = [170, 211, 223];
const tiles = new Map();       // key → { data: Uint8Array (1 = water, per pixel) | null, failed }

function tileAt(z, tx, ty) {
  const key = `${z}/${tx}/${ty}`;
  let t = tiles.get(key);
  if (t) return t;
  t = { data: null, failed: false };
  tiles.set(key, t);
  if (tiles.size > 300) tiles.delete(tiles.keys().next().value);
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    try {
      const c = document.createElement('canvas'); c.width = c.height = 256;
      const g = c.getContext('2d', { willReadFrequently: true });
      g.drawImage(img, 0, 0);
      const d = g.getImageData(0, 0, 256, 256).data, w = new Uint8Array(65536);
      for (let i = 0; i < 65536; i++) {
        w[i] = Math.abs(d[i * 4] - WATER[0]) < 14 && Math.abs(d[i * 4 + 1] - WATER[1]) < 14 && Math.abs(d[i * 4 + 2] - WATER[2]) < 14 ? 1 : 0;
      }
      t.data = w;
    } catch { t.failed = true; }
  };
  img.onerror = () => { t.failed = true; setTimeout(() => tiles.delete(key), 60000); };
  img.src = `https://tile.openstreetmap.org/${z}/${tx}/${ty}.png`;
  return t;
}

const isWater = (d, x, y) => d[y * 256 + x] === 1;

/** true over water, false over land, null while the map tile is still loading. z 15 for the
 *  scooping itself; the autopilot looks for lakes on the coarser z 13 (one tile there covers 16). */
export function waterAt(lon, lat, z = 15) {
  const n = 2 ** z, la = lat * Math.PI / 180;
  const fx = (lon + 180) / 360 * n, fy = (1 - Math.log(Math.tan(la) + 1 / Math.cos(la)) / Math.PI) / 2 * n;
  const tx = Math.floor(fx), ty = Math.floor(fy);
  const t = tileAt(z, tx, ty);
  if (!t.data) return t.failed ? false : null;
  const px = Math.min(255, Math.floor((fx - tx) * 256)), py = Math.min(255, Math.floor((fy - ty) * 256));
  // five pixels around the spot (a name or a line drawn over the water should not stop the scooping)
  let w = 0;
  for (const [dx, dy] of [[0, 0], [-3, 0], [3, 0], [0, -3], [0, 3]]) {
    if (isWater(t.data, Math.max(0, Math.min(255, px + dx)), Math.max(0, Math.min(255, py + dy)))) w++;
  }
  return w >= 3;
}
