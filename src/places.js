// Place search (OpenStreetMap's Nominatim): the best matches, as a list to pick from. It is asked only
// when the search is sent, never while typing, as Nominatim's usage policy wants it.

import { km } from './globe.js';
import { dec } from './i18n.js';

function nameOf(p) {
  // "12, Hauptstraße, …" reads better as "Hauptstraße 12"
  const parts = p.display_name.split(', ');
  if (/^\d+\s?[a-z]?$/i.test(parts[0]) && parts[1]) parts.splice(0, 2, `${parts[1]} ${parts[0]}`);
  return { name: parts[0], where: parts.slice(1).join(', ') };
}

/** What is at a position: { name, where }, or null (open sea). At most one of these a second, please */
export async function placeAt(lat, lon) {
  const r = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=18&lat=${lat.toFixed(6)}&lon=${lon.toFixed(6)}`);
  if (!r.ok) throw new Error(`reverse ${r.status}`);
  const p = await r.json();
  return p.display_name ? nameOf(p) : null;
}

/** The best matches for q: [{ name, where, lat, lon }]. near {lat, lon}: places around there come first */
export async function searchPlaces(q, near) {
  const box = near ? `&viewbox=${near.lon - 0.5},${near.lat + 0.3},${near.lon + 0.5},${near.lat - 0.3}` : '';
  const r = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=30${box}&q=${encodeURIComponent(q)}`);
  if (!r.ok) throw new Error(`search ${r.status}`);
  const out = [];
  for (const p of await r.json()) {
    const place = { ...nameOf(p), lat: Number(p.lat), lon: Number(p.lon) };
    if (!out.some((o) => o.name === place.name && km(o, place) < 1)) out.push(place);      // often the same place as a point and as an area
  }
  return out.slice(0, 6);
}

export const kmText = (d) => `${d < 10 ? dec(d) : Math.round(d)} km`;

/** Fills el with one button per match: its name, the rest of the address and how far away it is */
export function showMatches(el, places, from, pick) {
  el.replaceChildren(...places.map((p) => {
    const b = document.createElement('button'), name = document.createElement('b'), where = document.createElement('span');
    const d = from ? km(p, from) : null;
    b.type = 'button';
    name.textContent = p.name;
    where.textContent = [d === null ? '' : kmText(d), p.where].filter(Boolean).join(' · ');
    b.append(name, where);
    b.addEventListener('click', () => pick(p));
    return b;
  }));
  el.hidden = !places.length;
}
