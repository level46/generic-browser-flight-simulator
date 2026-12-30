# Manual

How everything works, and where it is in the code. The files are in `src/`.

## Aircraft

`src/aircraft.js` holds them all: a model, the flight values and the engine sound. Pick one in
the menu (Aircraft); it is remembered. The balloon, the paraglider and the sleigh apart, all of them are
invented (`models.js`): please add no real types, names or liveries, a test looks for them.

| Aircraft | Kind | What is special |
|---|---|---|
| Grand Marlow | plane | airliner with four radial engines and a lounge in the nose; steady and forgiving |
| Pipkin | plane | the trainer: nose wheel, propeller at the back, lifts off at ~100 km/h |
| Longshanks | plane | takes off in ~50 m, flies from 55 km/h |
| Bumbletub | plane | slow, striped biplane; **J** / **JUMP** drops a parachutist (above 250 m) |
| Cloudwhale | plane | the jumbo: four turbofans on top of the wings, with their buzzsaw, slow to answer, lifts off at ~290 km/h after ~1.7 km: use a long runway |
| Zipwing | plane | jet with forward-swept wings, afterburner above 85 % thrust, lifts off at ~310 km/h: use a long runway such as Zürich |
| Silverquill | plane | three engines with afterburners above 85 % thrust, Mach shown in the HUD; at Mach 1 the sonic boom (sound and a white vapour cone). Lifts off at 360 km/h |
| Thistledown | glider | no engine: **J** / **WINCH** for a winch launch to ~380 m; thermals under the cumulus clouds, ridge lift on slopes facing the wind; throttle = airbrakes; the variometer beeps when climbing |
| Hot-air balloon | balloon | throttle = burner, at the very bottom the vent opens; drifts with the wind, which veers and strengthens with height; A / D turn the basket |
| Cloudberry | airship | two hulls side by side; throttle = speed (max 125 km/h), W / S sink and climb, A / D turn |
| Twinwhisk | helicopter | two rotors that turn against each other; easy mode (default): hold Shift to climb (up to ~9 m/s) and X or Ctrl to sink (up to ~7 m/s; on a Mac use X, because Ctrl + arrow keys switch desktops), let go and it holds the height; ↑ / ↓ speed up and slow down, and it keeps the speed you let go at (up to ~220 km/h); ↓ ends in a hover, press it again there to back up; ← / → turn without skidding, Q / E slide sideways, Space stops and hovers; stick and phone tilt: the deflection is the speed, sideways turns. It slows the descent near the ground, and while faster than about 20 km/h it stays about 4 m above it: stop first, then land. Realistic mode (menu): collective (about half to hover), cyclic, Q / E pedals. Lands on fields, squares and flat roofs |
| Paraglider | glider | **J** / **LAUNCH** on a hillside turns you down the steepest slope (into the wind if it can) and you run off; same thermals and ridge lift as the Thistledown; throttle = big ears. Start at Lake Annecy or on Babadağ |
| Splashbeak | plane | water bomber: skim a lake or river (under 4 m, over 100 km/h) to scoop 6,100 litres in ~10 s (`water.js` reads the water colour of the OpenStreetMap tiles); **J** / **DROP** releases it over 1.4 s. Fires (`fires.js`) burn beside the Lac de Sainte-Croix (elsewhere around you); the ring shows where the water lands, red over a fire. All out: new ones after 30 s |
| Santa's sleigh | plane (`sleigh.js`) | five reindeer (the first one's nose glows), sleigh bells, snow falls around it; lifts off at ~40 km/h. **J** / **GIFT** drops a present (at least 15 m up): the ring below shows where it will land, green over a roof; a present on a roof counts as delivered ("Ho ho ho!"), the HUD counts them |
| Aunt Clara (1905) | plane | three box kites and a bicycle: 48 km/h at most, the thrust fades above ~10 m (it stays a few metres up), the pitch is unstable and gusts rock it: keep correcting |

**Landing gear.** The Zipwing, the Cloudwhale, the Silverquill and the Splashbeak fold it in (`retract` in
`aircraft.js`, the legs with `gearLeg` in `parts.js`); on the others it is fixed.
It works by itself: up after two seconds of climbing above 30 m, down when you sink below 300 m at
landing speed; the Splashbeak keeps it up over water. **F** / **GEAR** moves it by hand. Whoever puts it
up by hand on the approach and forgets it crashes on landing. It does not change the drag.

**Weather** (`weather.js`, menu: Weather). Fair, clear, sunny and windy, overcast, rain, thunderstorm, fog,
snowfall, or random: another one at every start and every four to seven minutes, gliding over about half
a minute; rain or snow by a rough temperature from latitude, season and height. Each kind is a row of
numbers in `WEATHER`: light, haze, cloud layer, wind, gusts, thermals. You can fly through the cloud
layer; above it the sun shines. The wind comes from the west-southwest (in fair weather 3 m/s at the
ground, ~9 m/s at 1,200 m). It carries the balloon, the airship and parachutes and makes ridge lift; planes
and helicopters do not drift, only gusts shake them (less near the ground, and heavy ones less). Thermals
sit in a fixed pattern (one cell every ~2 km, cloud base 1,400 m above the ground) and are weak or gone
without sun. With "reduce motion" lightning does not
light up the sky.

## Autopilot

In the air or on the ground, choose a destination under **Autopilot to** (sights, cities, the airfields, the place you searched last, or *hold heading and height*) and a height above the ground,
then press **Z** (or **AP** on the phone, or click the left stick of a controller). It flies there at
the aircraft's cruise speed, banks at most 25° and climbs over hills in time (it looks 3 km ahead).
At the destination a plane circles over it; a helicopter slows down, stops over it, hovers and gives
the controls back. Any steering input switches it off. Not in the glider and the balloon.

Switched on while standing on a runway (or a field) it takes off first: a plane rolls at full
power straight ahead, lifts off at its rotation speed, climbs at about 7° with the wings level and
at 150 m (the Cloudwhale: 300 m) carries on to the destination; a helicopter lifts straight up to 25 m.
Mind the runway length: the Cloudwhale needs about 1,700 m, more than Castle Meadow has.

**Fast forward:** while the autopilot flies, **K**, the button in the menu, ▶▶ on a phone or D-pad → on a controller
switches between 1×, 2×, 4× and 8×. The flight is worked out in the same small steps, so presents still land on
their targets; it goes back to normal speed when the autopilot is switched off or you steer.

**Skip ahead:** click or tap a point on the red line of the overview map: the aircraft continues from there. Present
targets it passes count as delivered. It always starts far enough before the next target or the runway to line up.

**Autopilot speed** in the menu sets how fast it flies, per aircraft, from a safe minimum (1.3 ×
the stall speed) to about its top speed; at first the aircraft's cruise speed (Grand Marlow: 250 km/h).
For a landing it still slows down to the approach speed.

Choose an airfield that says **— lands** (every airfield in the list) and it lands there too.
A plane picks the runway direction it can fly straight in to, flies a circuit first if it comes from
the side or the far end, slows to its approach speed (1.3 × stall, with flaps), follows the centre
line down a 3° glide path, flares, touches down near the start of the runway, brakes and stops on the
centre line; then you have control. If the approach goes wrong (off the centre line, too high, too
long) it goes around and tries again. The helicopter flies to the middle of the runway, stops over
it and lets down onto it.

## Firefighting on autopilot (Splashbeak)

Choose **Firefighting round (Splashbeak): scoop and drop** under Autopilot to and switch it on (Z).
It looks for water up to 12 km around the fires: first which points are water on the OpenStreetMap
map at zoom 13, then straight runs of 500 m on the finer zoom 15 (short gaps for a label or a border
line drawn over the lake are allowed), with a flat surface, clear ground under a 5° slope down to it
and under a 7° slope up after it. Of those it takes the run with the shortest way there plus from
there to the nearest fire.

It flies to the start of a 2.5 km final (a point out to the side first if it is not lined up),
comes down the 5° slope at about 150 km/h (flaps if too fast), skims at about 1 m until the tank is
full (it may touch the water and fly on), climbs away straight ahead, flies to the nearest fire, comes
down to about 55 m over the ground ahead and opens the doors when the middle of the stream will land
on it. Then the next tank, until all fires are out; it circles there and goes on when new ones start.
Three failed approaches to one run: it takes another.

## Present targets (Santa's sleigh)

With the sleigh, **Present targets…** in the menu opens a map (`targets.js`): tap to add a target,
tap one to remove it. **Search** lists the six best matches for an address or place (`places.js`,
near the aircraft first); the one you pick is ringed on the map. They are kept on this device.
The list beside the map sorts them: always the nearest next, farthest first, by name, or your own order (the
arrows). Tapped targets get the name of what is there from OpenStreetMap. In the air each target is a golden column of
light with a big present; a present that lands within 15 m of one delivers it (the column turns
green), and the HUD shows the distance and direction of the next.

**On autopilot:** press **Deliver** beside **Present targets…** (**Stop** ends it), or choose **Present round (Santa's sleigh): all targets** under Autopilot to and switch
it on (Z). It flies to the targets one after another, nearest first or, if the list is sorted another way, in that order (taking off first if it stands on
the ground). Within 2.5 km it comes down to about 65 m over the ground ahead and slows to about
75 km/h; it drops each present itself when its fall (worked out like the ring) would end on the
target. After a miss, or when it is not lined up, it flies on 700 m, turns and comes in again. When
all are delivered it climbs back up and circles over the last one.

## Airfields

`airfield.js` has them all. *Castle Meadow* is invented: 1,000 m of grass below Neuschwanstein castle, with a hangar. The others are real, each with its main runway from OpenStreetMap (`aeroway=runway`: middle, direction, length, surface). Add a line for one more: it then stands under *Start at* and *Autopilot to*. The terrain under a runway comes from the height data, so runways can be a little bumpy.

Landing by hand: about 130–160 km/h in the Grand Marlow, sink rate under 6 m/s (ideally 1–3), wings within 9° of level, nose slightly up. The HUD shows distance and bearing of the nearest airfield.

## Overview map

A small map card (`minimap.js`), north up: the aircraft, the way it has flown (white) and, with the
autopilot on, the way it is going to fly (red): the turns and the final approach to a runway, the
water run and the fire, or the present targets in order. Below: where to, how far and how long.
**N** (or the × and **MAP**) turns it off and on; tap it to switch between the whole route and the
surroundings of the aircraft. **−** / **+** or the wheel zoom, out to the whole world; a tap goes back to
the route. **L** (or the arrows on the card) makes the map large and small again. Runways are white bars, burning fires orange dots.

## Long flights

The autopilot flies the great circle, the shortest way over the globe (`globe.js`): on the map, long
routes curve towards the pole. The world itself is a flat map in true metres for one latitude, so its
origin follows the aircraft (`followOrigin()` in `main.js`): distances and flying times are true everywhere.
The web map ends at 85°; a route that would cross a pole goes along the edge at about 84°.

## Engine sound

`sound.js` makes the sound live with the Web Audio API, no sound files. `sound-worklet.js` builds
the three 9-cylinder radial engines from every single cylinder firing (an exhaust bang and a thump,
each cylinder slightly different, the beat a little uneven; 4.5 firings per turn, about 45 Hz at
idle and 160 Hz at full power), the engines drifting slightly apart for the typical beat, plus the
propeller blades; wind and wheel rumble come on top. Browsers allow sound only
after a tap or key press, so it starts with the first one. On/off and volume are in the menu.

## The models

All models are drawn in code, from the parts in `parts.js`: `hull` (a smooth fuselage, and patches that
follow its skin: windows, doors, stripes, lettering), `wing` (a real airfoil with rounded tips, and lines
for flaps and ailerons), `propeller`, `radialEngine`, `wheel` and `gearLeg`. `bake` merges everything that
does not move into one mesh per material, so a model with thousands of details costs 5 to 40 draw calls.
Moving parts must be named in `userData` before `bake` runs, or they are merged too.

## Languages

The **DE** / **EN** button at the top of the menu switches all texts between English and
German (`i18n.js`: the English texts are the keys; a text without a translation stays English).
At first it follows the browser's language. Texts with values in them stand in both languages in the code: `ed(english, german)`.
