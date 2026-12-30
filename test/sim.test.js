import { test } from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync, readdirSync, existsSync } from 'node:fs';
const root = new URL('../', import.meta.url), read = (f) => readFileSync(new URL(f, root), 'utf8');
// the lists stand in files that need a screen: taken from the text
const list = (file, name) => { const s = read(file), i = s.indexOf(`const ${name} = [`); return s.slice(s.indexOf('[', i), s.indexOf('\n];', i) + 2); };
const AIRFIELDS = new Function(`return ${list('src/airfield.js', 'AIRFIELDS')}`)();
const PRESETS = new Function('AIRFIELDS', `return ${list('src/main.js', 'PRESETS')}`)(AIRFIELDS), PLACES = new Function('AIRFIELDS', `return ${list('src/main.js', 'AP_PLACES')}`)(AIRFIELDS);

test('every airfield is complete and has an id of its own', () => {
  assert.equal(new Set(AIRFIELDS.map((a) => a.id)).size, AIRFIELDS.length);
  for (const a of AIRFIELDS) { assert.ok(Math.abs(a.lat) < 85 && Math.abs(a.lon) <= 180, a.name); assert.ok(a.hdg >= 0 && a.hdg < 360 && a.length > 400 && a.width >= 15, a.name); }
});
test('start places and destinations lie on earth, and their airfields exist', () => {
  for (const p of [...PRESETS, ...PLACES]) if (p.airfield) assert.ok(AIRFIELDS.some((a) => a.id === p.airfield), p.name); else assert.ok(Math.abs(p.lat) < 85 && Math.abs(p.lon) <= 180, p.name);
  assert.equal(new Set(PRESETS.map((p) => p.name)).size, PRESETS.length);
});
test('the way over the globe', async () => {
  const { km, course } = await import('../src/globe.js'), paris = { lat: 48.8566, lon: 2.3522 }, york = { lat: 40.7128, lon: -74.006 };
  assert.ok(Math.abs(km(paris, york) - 5837) < 30, String(km(paris, york))); const c = course(paris, york); assert.ok(c > 285 && c < 298, String(c));
});
test('names of airfields in both languages', async () => {
  const kept = { 'gbfs.lang': 'de' }; Object.defineProperty(globalThis, 'localStorage', { value: { getItem: (k) => kept[k] ?? null, setItem: (k, v) => { kept[k] = v; } }, configurable: true });
  const { placeName, destName, setLang } = await import('../src/i18n.js');
  assert.equal(placeName('Castle Meadow airfield — lands'), 'Schlosswiese, Flugplatz – landet'); assert.equal(destName('Nice airfield — lands'), 'Flugplatz Nizza');
  setLang('en'); assert.equal(destName('Nice airfield — lands'), 'Nice'  + ' airfield');
});
test('every aircraft text has a German one', () => {
  const de = read('src/i18n.js'); for (const m of read('src/aircraft.js').matchAll(/about: '((?:[^'\\]|\\.)*)'/g)) assert.ok(de.includes(`'${m[1]}':`), m[1].slice(0, 60));
});
test('the offline copy has every file of the app', () => {
  const sw = read('sw.js'); for (const f of readdirSync(new URL('src/', root))) assert.ok(sw.includes(`'./src/${f}'`), f);
  for (const m of sw.matchAll(/'\.\/([\w./-]+\.\w+)'/g)) assert.ok(existsSync(new URL(m[1], root)), m[1]);
});
test('the number of aircraft on the page and in the README is right, and each stands in the manual', () => {
  const names = [...read('src/aircraft.js').matchAll(/^    id: '\w+', name: (['"])(.*?)\1, kind/gm)].map((m) => m[2]), n = names.length, manual = read('docs/manual.md');
  assert.ok(n > 10); assert.ok(read('README.md').includes(`**${n} aircraft**`)); assert.ok(read('index.html').includes(`<dt>aircraft</dt><dd>${n}</dd>`));
  for (const name of names) assert.ok(manual.includes(`| ${name.replace(/ \((glider|airship|helicopter|water bomber)\)/, '')} |`), name);
});
test('no real aircraft type or maker is named', () => {
  const real = /junkers|\bju ?52|fieseler|storch|antonov|\ban-2\b|\bmig-?\d|cessna|boeing|\b7[0-8]7\b|airbus|schleicher|zeppelin|\bbo ?105|concorde|\bwright|canadair|\bcl-?415|messerschmitt|\bbell uh|lockheed|piper|cirrus/i;
  for (const f of ['README.md', 'docs/manual.md', 'index.html', 'fly.html', ...readdirSync(new URL('src/', root)).map((x) => `src/${x}`)]) for (const [i, line] of read(f).split('\n').entries()) assert.ok(!real.test(line), `${f}:${i + 1} ${line.match(real)?.[0]}`);
});
