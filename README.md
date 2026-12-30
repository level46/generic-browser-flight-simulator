# Generic Browser Flight Simulator

<img src="logo.svg" width="260" alt="Generic Browser Flight Simulator">

Fly 15 aircraft over the real terrain of the whole earth, in the browser. English and German.
Plain JavaScript modules and three.js. No build step, no account, no server: settings stay in the browser.

## Start

```bash
npm start
```

Then open http://localhost:8050/fly.html for the simulator, or http://localhost:8050 for the page about it. This needs Python 3; `npm` only calls `python3 serve.py`. Any other web server will do as well.

## What there is

- **15 aircraft**: airliners, jets, gliders, a helicopter, a balloon, an airship, a water bomber and Santa's sleigh. Twelve of them are invented for this simulator, shapes and names alike; no real type or maker is copied. All drawn and heard from code, without model or sound files.
- **The whole earth**: start at sights and airfields, or search for a place.
- **Autopilot**: takes off, flies the shortest way, lands, goes around if it has to. Fast forward up to 8×.
- **Tasks**: put out forest fires, drop presents on chosen targets, soar in thermals and ridge lift.
- **Weather** of seven kinds, with wind, gusts and a cloud layer.
- **Three looks**: realistic, manga and drift comic.

Everything in detail: [docs/manual.md](docs/manual.md)

## Controls

| Device | How |
|---|---|
| Keyboard | W/S pitch, A/D roll, Q/E rudder, Shift/Ctrl throttle, B or Space brakes, C camera, Z autopilot, J special, P pause, R again. H shows them all |
| Mouse | drag to look round, wheel to zoom, double-click for the normal view |
| Controller | left stick steers, RT/LT throttle, A brakes, B special, X camera, Y sound |
| Phone | tilt it like a steering wheel, or choose *Touch joystick* under *Controls* |

Browsers allow motion sensors only on `localhost` and on pages with HTTPS.

## Maps and your data

There is no tracking. Maps are loaded from public services, which see the internet address of the device and the area it flies over. A place search is sent to Nominatim.

| Service | For | Terms |
|---|---|---|
| [Terrain Tiles on AWS](https://registry.opendata.aws/terrain-tiles/) | heights | [sources](https://github.com/tilezen/joerd/blob/master/docs/attribution.md) |
| [OpenTopoMap](https://opentopomap.org) | the map on the ground | CC-BY-SA |
| [OpenStreetMap](https://operations.osmfoundation.org/policies/tiles/) | the other map, overview map, where water is | tile usage policy: credit visible, no bulk download |
| [OpenFreeMap](https://openfreemap.org) | houses | free, no key |
| [Nominatim](https://operations.osmfoundation.org/policies/nominatim/) | place search | at most one request a second, only when asked for |

They are run for everybody and give no guarantee. A flight loads many tiles: **if you host a copy for many people, use map servers of your own** (`STYLES` and `ELEV_URL` in `src/main.js`, also `minimap.js`, `targets.js`, `water.js`, `places.js`, `osm-worker.js`).

## Limits

- It needs a connection: only the simulator itself is kept for use offline, not the maps.
- The web map ends at 85° latitude.
- Aeroplanes and helicopters are shaken by gusts but do not drift with the wind.
- A game, not for training.

## Files

| In `src/` | Task |
|---|---|
| `main.js` | flight, camera, autopilot, menu |
| `aircraft.js`, `models.js`, `paraglider.js`, `sleigh.js`, `parts.js` | the aircraft and how they fly |
| `airfield.js`, `buildings.js`, `osm-worker.js` | runways, houses |
| `globe.js`, `minimap.js`, `places.js`, `targets.js` | routes, maps, search |
| `weather.js`, `water.js`, `fires.js` | weather, water, fires |
| `sound.js`, `sound-worklet.js` | engines |
| `gamepad.js`, `mobile.js` | controller, phone |
| `comic.js` | the drawn looks |
| `i18n.js` | German texts |

`index.html` is the page about the simulator, which itself is `fly.html`. `sw.js` keeps the app for a start offline; raise its version with every change. The `id` in `manifest.webmanifest` tells browsers which app this is, counted from the root of the address: if you host a copy under another name, put that name there. `tools/make_logo.py` draws the logo and the icons, `tools/make_font.py` the lettering.

`npm test` runs the tests (Node 26). They check lists, texts, routes and the offline copy, not the flying.

## Licence

MIT, see [LICENSE](LICENSE). In `vendor/`: three.js (MIT, [licence](vendor/LICENSE-three.txt)). Map data © OpenStreetMap contributors.

All aircraft are invented, their shapes and names too, except for the hot-air balloon, the paraglider and Santa's sleigh, which copy no particular make.
