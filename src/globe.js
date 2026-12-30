// Great circles: the shortest way between two places on the globe. On the web map (Mercator) they are
// curved towards the poles. Places are { lat, lon } in degrees, distances kilometres.
const D = Math.PI / 180;
const R = 40075.016686 / 2 / Math.PI;      // the web map's radius, so that it agrees with the terrain
export const EDGE = 84.3;                  // the web map ends at 85°: routes over a pole go round along here

export const wrapLon = (lon) => ((lon + 180) % 360 + 360) % 360 - 180;
const angle = (a, b) => {
  const s = Math.sin((b.lat - a.lat) * D / 2), t = Math.sin((b.lon - a.lon) * D / 2);
  return 2 * Math.asin(Math.min(1, Math.sqrt(s * s + Math.cos(a.lat * D) * Math.cos(b.lat * D) * t * t)));
};
export const km = (a, b) => R * angle(a, b);

/** The heading to start with from a to b, in degrees */
export function bearing(a, b) {
  const d = (b.lon - a.lon) * D, p = a.lat * D, q = b.lat * D;
  return (Math.atan2(Math.sin(d) * Math.cos(q), Math.cos(p) * Math.sin(q) - Math.sin(p) * Math.cos(q) * Math.cos(d)) / D + 360) % 360;
}
/** The heading to fly on the map: the bearing, but along the map's edge where the way leads over a pole */
export function course(a, b) {
  const h = bearing(a, b), poleward = Math.cos(h * D) * a.lat > 0;
  if (Math.abs(a.lat) < EDGE || !poleward || Math.abs(wrapLon(b.lon - a.lon)) < 1) return h;
  return wrapLon(b.lon - a.lon) > 0 ? 90 : 270;
}
/** Points on the way from a to b, without a itself, close enough to draw the curve */
export function route(a, b) {
  const w = angle(a, b), n = Math.max(1, Math.min(72, Math.ceil(w * R / 100))), out = [];
  const xyz = (p) => [Math.cos(p.lat * D) * Math.cos(p.lon * D), Math.cos(p.lat * D) * Math.sin(p.lon * D), Math.sin(p.lat * D)];
  const A = xyz(a), B = xyz(b), lim = Math.max(EDGE, Math.abs(a.lat), Math.abs(b.lat));
  for (let i = 1; i < n; i++) {
    const s = Math.sin((1 - i / n) * w) / Math.sin(w), t = Math.sin(i / n * w) / Math.sin(w);
    const [x, y, z] = A.map((v, k) => v * s + B[k] * t);
    out.push({ lat: Math.max(-lim, Math.min(lim, Math.atan2(z, Math.hypot(x, y)) / D)), lon: Math.atan2(y, x) / D });
  }
  out.push({ lat: b.lat, lon: b.lon });
  return out;
}
