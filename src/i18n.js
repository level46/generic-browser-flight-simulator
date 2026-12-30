// All texts in English or German: menu, flight data, key list, map, messages and touch buttons. The English texts are the keys: a text without a German one stays
// English. Texts with values in them are given in both languages where they are used: ed(english, german). The choice is kept on this device,
// at first it is the browser's language.
const DE = {
  // the menu
  'Collapse': 'Einklappen',
  'Install as an app': 'Als App installieren', 'Please turn your phone sideways': 'Bitte das Handy quer halten',
  'About the simulator': 'Über den Simulator',
  'Aircraft': 'Flugzeug', 'Present targets…': 'Geschenkziele…', 'Deliver': 'Verteilen', 'Stop': 'Stopp',
  'The autopilot flies to all targets and drops the presents': 'Der Autopilot fliegt alle Ziele an und wirft die Geschenke ab',
  'Helicopter controls': 'Hubschrauber-Steuerung',
  'Easy: holds height, stops by itself': 'Einfach: hält die Höhe, stoppt von selbst',
  'Realistic: collective and cyclic': 'Realistisch: mit Pitch und Steuerknüppel',
  'Start at': 'Startort', 'Sort the start places': 'Startorte sortieren',
  'Standard order': 'Standard', 'Name A–Z': 'Name A–Z', 'Nearest first': 'Nächste zuerst', 'Last used first': 'Zuletzt benutzt',
  'Search a place (OpenStreetMap)': 'Ort suchen (OpenStreetMap)', 'e.g. Innsbruck, Yosemite…': 'z. B. Innsbruck, Yosemite …', 'Go': 'Los', 'Search': 'Suchen',
  'Searching…': 'Suche läuft …', 'Nothing found.': 'Nichts gefunden.', 'Search failed.': 'Die Suche ist fehlgeschlagen.',
  'Autopilot to': 'Autopilot nach', 'Sort the destinations': 'Ziele sortieren',
  'Hold heading and height': 'Kurs und Höhe halten',
  'Firefighting round (Splashbeak): scoop and drop': 'Löschrunde (Splashbeak): Wasser aufnehmen und abwerfen',
  "Present round (Santa's sleigh): all targets": 'Geschenkrunde (Weihnachtsschlitten): alle Ziele',
  '(last search)': '(letzte Suche)', '(searched)': '(gesucht)',
  'Search a destination…': 'Ziel suchen …', 'Search a destination for the autopilot': 'Ein Ziel für den Autopiloten suchen',
  'Height above the ground': 'Höhe über dem Boden',
  '300 m above ground': '300 m über Grund', '600 m above ground': '600 m über Grund', '1,000 m above ground': '1.000 m über Grund',
  '1,500 m above ground': '1.500 m über Grund', '3,000 m above ground': '3.000 m über Grund',
  'The firefighting round cannot skip ahead<small>use fast forward (K)</small>': 'Die Löschrunde kann nicht springen<small>nimm Vorspulen (K)</small>', 'Almost there already': 'Schon fast da',
  'Fast forward (K)': 'Vorspulen (K)', 'fast forward (autopilot)': 'vorspulen (Autopilot)', 'Normal speed': 'Normales Tempo', 'Only while the autopilot flies': 'Nur während der Autopilot fliegt',
  'Fast forward: only with the autopilot<small>switch it on first (Z)</small>': 'Vorspulen: nur mit Autopilot<small>schalte ihn zuerst ein (Z)</small>',
  'Switch on (Z)': 'Start (Z)', 'Switch off (Z)': 'Stopp (Z)',
  'Autopilot speed:': 'Autopilot-Tempo:', '(cruise)': '(Reise)',
  'Circle at the destination': 'Kreis am Ziel', 'How far from the destination it circles': 'In welchem Abstand er um das Ziel kreist',
  'Tight (about 800 m)': 'Eng (etwa 800 m)', '1.5 km radius': '1,5 km Radius', '3 km radius': '3 km Radius', '5 km radius': '5 km Radius',
  '10 km radius': '10 km Radius', '20 km radius': '20 km Radius',
  'On the ground it takes off first. Flies there at cruise speed and climbs over hills; at an airfield it lands. Steering takes over.':
    'Am Boden startet er zuerst. Er fliegt mit Reisetempo hin und steigt über Berge; auf einem Flugplatz landet er. Wer lenkt, übernimmt.',
  'Picture style': 'Bildstil', 'Realistic': 'Realistisch', 'Manga': 'Manga', 'Drift comic': 'Drift-Comic',
  'Weather': 'Wetter', 'Random: changes as you fly': 'Zufällig: ändert sich im Flug', 'The weather is changing': 'Das Wetter ändert sich',
  'Fair, small clouds': 'Heiter, kleine Wolken', 'Clear sky': 'Klarer Himmel', 'Sunny and windy': 'Sonnig und windig', 'Overcast': 'Bedeckt',
  'Rain': 'Regen', 'Thunderstorm': 'Gewitter', 'Fog': 'Nebel', 'Snowfall': 'Schneefall',
  'Map style': 'Kartenstil', 'OpenTopoMap (topographic)': 'OpenTopoMap (topografisch)', 'OpenStreetMap standard': 'OpenStreetMap Standard',
  'Map detail': 'Kartendetails', 'High (sharp labels nearby)': 'Hoch (scharfe Schrift in der Nähe)', 'Normal (fewer downloads)': 'Normal (weniger Daten)',
  'From OpenStreetMap': 'Aus OpenStreetMap', 'Off': 'Aus', 'On': 'An',
  'Steering (tilt and controller)': 'Lenkung (Neigen und Controller)',
  'Bank angle: tilt sets how far it banks': 'Schräglage: Neigen bestimmt die Schräglage', 'Roll rate: like a real control stick': 'Rollrate: wie ein echter Steuerknüppel',
  'Controls': 'Steuerung', 'Automatic (keyboard on computer, tilt on phone)': 'Automatisch (Tastatur am Computer, Neigen am Handy)',
  'Keyboard': 'Tastatur', 'Touch & tilt': 'Touch und Neigen', 'Touch joystick (no tilting)': 'Touch-Joystick (ohne Neigen)',
  'Tilt sensitivity:': 'Neigungs-Empfindlichkeit:',
  'Lower: you have to tilt further. Higher: small tilts steer harder.': 'Niedriger: Du musst stärker neigen. Höher: Kleines Neigen lenkt stärker.',
  'Engine sound (M)': 'Motorgeräusch (M)', 'Volume': 'Lautstärke', 'Height exaggeration:': 'Höhen überhöht:',

  // the start places (airfields: see placeName)
  'Neuschwanstein castle and the Alps': 'Schloss Neuschwanstein und die Alpen', 'Neuschwanstein castle': 'Schloss Neuschwanstein',
  'Forest fires in Provence (Splashbeak, over the Lac de Sainte-Croix)': 'Waldbrände in der Provence (Splashbeak, über dem Lac de Sainte-Croix)',
  'Lake Annecy, France (paraglider, on the launch)': 'Lac d’Annecy, Frankreich (Gleitschirm, am Startplatz)',
  'Babadağ, Türkiye (paraglider, above the beach of Ölüdeniz)': 'Babadağ, Türkei (Gleitschirm, über dem Strand von Ölüdeniz)',
  'Munich': 'München', 'Rome': 'Rom', 'Tokyo': 'Tokio',
  "Santa Claus' home, Rovaniemi, Finland (sleigh, on the ground)": 'Zuhause vom Weihnachtsmann, Rovaniemi, Finnland (Schlitten, am Boden)',
  'Matterhorn, Swiss Alps': 'Matterhorn, Schweizer Alpen', 'Dolomites, Italy': 'Dolomiten, Italien', 'Geirangerfjord, Norway': 'Geirangerfjord, Norwegen',
  'Zugspitze, Germany': 'Zugspitze, Deutschland', 'Kilimanjaro, Tanzania': 'Kilimandscharo, Tansania',

  // the aircraft
  'Thistledown (glider)': 'Thistledown (Segelflugzeug)', 'Cloudberry (airship)': 'Cloudberry (Luftschiff)', 'Twinwhisk (helicopter)': 'Twinwhisk (Hubschrauber)', 'Aunt Clara (1905)': 'Tante Clara (1905)', 'Splashbeak (water bomber)': 'Splashbeak (Löschflugzeug)',
  'Hot-air balloon': 'Heißluftballon', "Santa's sleigh": 'Weihnachtsschlitten', 'Paraglider': 'Gleitschirm',
  'An airliner from the great days that never were: four engines, portholes and a lounge in the nose. Steady and forgiving.': 'Ein Verkehrsflugzeug aus einer großen Zeit, die es nie gab: vier Motoren, Bullaugen und ein Salon in der Nase. Ruhig und gutmütig.',
  'The trainer: an egg with wings and the propeller at the back, so nothing blocks the view. Easy, takes off at about 100 km/h.': 'Der Trainer: ein Ei mit Flügeln und dem Propeller hinten, damit nichts die Sicht versperrt. Einfach, hebt bei etwa 100 km/h ab.',
  'A wading bird with an engine. Takes off in about 50 m and lands almost on the spot. Flies from 55 km/h.': 'Ein Watvogel mit Motor. Startet auf etwa 50 m und landet fast auf der Stelle. Fliegt ab 55 km/h.',
  'A stout, striped biplane that hums and carries parachutists. Very slow and stable. J drops a jumper.': 'Ein dicker, gestreifter Doppeldecker, der brummt und Fallschirmspringer trägt. Sehr langsam und stabil. J setzt einen Springer ab.',
  'The jumbo: 75 m long and wider than it is high, with four engines on top of its wings and flukes for a tail. Slow to answer. Takes off at about 290 km/h after nearly 2 km: use a long runway, such as San Francisco.': 'Der Jumbo: 75 m lang und breiter als hoch, mit vier Triebwerken auf den Flügeln und einer Schwanzflosse wie ein Wal. Reagiert träge. Hebt nach fast 2 km bei etwa 290 km/h ab: Nimm eine lange Piste, etwa San Francisco.',
  'A fast jet for fun, with wings that sweep forwards. Above 85 % thrust the afterburner lights. Takes off at 310 km/h: use a long runway, such as Zürich.': 'Ein schneller Jet zum Vergnügen, mit nach vorn gepfeilten Flügeln. Über 85 % Schub zündet der Nachbrenner. Hebt bei 310 km/h ab: Nimm eine lange Piste, etwa Zürich.',
  'Faster than sound: above 85 % thrust the afterburners light, and at Mach 1 comes the sonic boom. The pilots sit in a nose of glass. Lifts off at 360 km/h: use a very long runway, such as New York JFK.': 'Schneller als der Schall: Über 85 % Schub zünden die Nachbrenner, bei Mach 1 kommt der Überschallknall. Die Piloten sitzen in einer Nase aus Glas. Hebt bei 360 km/h ab: Nimm eine sehr lange Piste, etwa New York JFK.',
  'Two hulls side by side, 62 m long and almost silent. Throttle for speed, W / S to climb and sink, A / D to turn.': 'Zwei Rümpfe nebeneinander, 62 m lang und fast lautlos. Schub für das Tempo, W / S zum Steigen und Sinken, A / D zum Drehen.',
  'Two rotors that turn against each other. Easy mode: the middle of the throttle holds the height, tilting flies, level stops. Realistic mode (menu): collective and cyclic. Lands on fields, squares and flat roofs.': 'Zwei Rotoren, die gegeneinander drehen. Einfacher Modus: Der Schubregler in der Mitte hält die Höhe, Neigen fliegt, gerade halten stoppt. Realistischer Modus (Menü): Pitch und Steuerknüppel. Landet auf Feldern, Plätzen und Flachdächern.',
  'Three box kites and a bicycle: 48 km/h, a few metres up, and it wants to pitch up or down all the time — keep correcting. The pilot sits on the saddle and holds on to her hat.': 'Drei Kastendrachen und ein Fahrrad: 48 km/h, ein paar Meter hoch, und die Nase will ständig nach oben oder unten – immer gegensteuern. Die Pilotin sitzt im Sattel und hält ihren Hut fest.',
  'No engine. On the ground J (or WINCH) starts a winch launch to about 400 m. Climb in thermals under the clouds and on hills in the wind. Throttle opens the airbrakes.': 'Kein Motor. Am Boden startet J (oder WINDE) den Windenstart auf etwa 400 m. Steige in der Thermik unter den Wolken und an Hängen im Wind. Der Schubregler öffnet die Bremsklappen.',
  'Throttle is the burner, Ctrl / − opens the vent. The wind takes you along; it turns with height. A / D (or tilting) turn the basket.': 'Der Schubregler ist der Brenner, Strg / − öffnet das Ventil. Der Wind nimmt dich mit; er dreht mit der Höhe. A / D (oder Neigen) dreht den Korb.',
  'Five reindeer and a sack full of presents. Takes off at 40 km/h. J (or GIFT) drops a present: the ring on the ground shows where it lands, green over a roof.': 'Fünf Rentiere und ein Sack voller Geschenke. Hebt bei 40 km/h ab. J (oder GESCHENK) wirft ein Geschenk ab: Der Ring am Boden zeigt, wo es landet, grün über einem Dach.',
  'Silent. Start on a hilltop (Lake Annecy or Babadağ under Start at): J (or LAUNCH) turns you down the slope and you run off. Climb in thermals under the clouds and on slopes facing the wind. Throttle pulls in the wing tips (big ears) to sink.': 'Lautlos. Starte auf einem Berg (Lac d’Annecy oder Babadağ unter Startort): J (oder START) dreht dich hangabwärts und du läufst los. Steige in der Thermik unter den Wolken und an Hängen, die zum Wind zeigen. Der Schubregler klappt die Flügelspitzen ein (Ohren anlegen), damit du sinkst.',
  'The water bomber. Skim a lake or a river (under 4 m, faster than 100 km/h) to fill 6,100 litres in about 12 seconds, then J (or DROP) over a fire. Fires burn beside the Lac de Sainte-Croix (or near you elsewhere); the ring shows where the water lands, red over a fire. Or let the autopilot do it all: Firefighting round under Autopilot to.': 'Das Löschflugzeug. Fliege knapp über einen See oder Fluss (unter 4 m, schneller als 100 km/h) und nimm in etwa 12 Sekunden 6.100 Liter auf, dann J (oder ABWURF) über einem Feuer. Es brennt neben dem Lac de Sainte-Croix (anderswo in deiner Nähe); der Ring zeigt, wo das Wasser landet, rot über einem Feuer. Oder lass alles den Autopiloten machen: Löschrunde unter „Autopilot nach“.',

  // the map for the present targets
  'Present targets: tap the map to add one, tap a target to remove it': 'Geschenkziele: Tippe auf die Karte, um eins zu setzen, und auf ein Ziel, um es zu entfernen',
  'Deliver again': 'Nochmal verteilen', 'Remove all': 'Alle entfernen', 'Done': 'Fertig',
  'Search an address or place': 'Adresse oder Ort suchen', 'Search an address or place…': 'Adresse oder Ort suchen …',
  'Order': 'Reihenfolge', 'Nearest next': 'Immer das nächste', 'Farthest first': 'Weiteste zuerst', 'My order': 'Meine Reihenfolge',
  'Show on the map': 'Auf der Karte zeigen', 'Move up': 'Nach oben', 'Move down': 'Nach unten', 'Remove': 'Entfernen',
  'target': 'Ziel', 'delivered': 'verteilt', ': tap the ring to put a target there': ': Tippe auf den Ring, um dort ein Ziel zu setzen',
  'Map ©': 'Karte ©', 'contributors': '– Mitwirkende',

  // the flight data
  'Speed': 'Tempo', 'Altitude MSL': 'Höhe über NN', 'Above ground': 'Über Grund', 'Vertical speed': 'Steigen', 'Heading': 'Kurs',
  'Throttle': 'Schub', 'Airbrake': 'Bremsklappen', 'Burner': 'Brenner', 'Collective': 'Pitch', 'Big ears': 'Ohren',
  'Position': 'Position', 'Mode': 'Status', 'Airfield': 'Flugplatz', 'Buildings': 'Gebäude',
  'On ground': 'Am Boden', 'Airborne': 'In der Luft', 'AFTERBURNER': 'NACHBRENNER', 'WINCH': 'WINDE', 'EASY': 'EINFACH',
  'presents:': 'Geschenke:', 'on roofs': 'auf Dächern', 'dropped': 'abgeworfen', 'air': 'Luft',
  'targets': 'Ziele', 'next': 'nächstes', 'all delivered!': 'alles verteilt!',
  'water': 'Wasser', '(scooping)': '(nimmt auf)', 'fire': 'Feuer', 'out': 'gelöscht',
  'firefighting': 'Löschrunde', 'take-off': 'Start', 'on the way': 'unterwegs',
  'approach': 'Anflug', 'final': 'Endanflug', 'flare': 'Abfangen', 'braking': 'bremst', 'go-around': 'startet durch', 'landing': 'landet',
  'looking for water': 'sucht Wasser', 'to the water': 'zum Wasser', 'approach to the water': 'Anflug aufs Wasser', 'scooping': 'nimmt Wasser auf',
  'climbing away': 'steigt weg', 'to the fire': 'zum Feuer', 'water away': 'Wasser abgeworfen', 'all fires out': 'alle Feuer aus', 'no water found': 'kein Wasser gefunden',
  'Loading tiles…': 'Karten laden …',

  // the overview map
  'Map': 'Karte', 'Autopilot off': 'Autopilot aus', 'Over': 'Über', 'Presents:': 'Geschenke:', 'to go': 'übrig', 'Fire:': 'Feuer:',
  'Tap: whole route / near the aircraft; on the red line: skip there': 'Tippen: ganze Strecke / nah am Flugzeug; auf die rote Linie: dorthin vorspulen', '▶▶ Skip to here': '▶▶ Hierher vorspulen', 'Zoom in': 'Vergrößern', 'Zoom out': 'Verkleinern',
  'Hide the overview map': 'Karte ausblenden', 'Hide (N)': 'Ausblenden (N)', 'Show the overview map (N)': 'Karte anzeigen (N)',
  'Enlarge the map': 'Karte groß zeigen', 'Make the map small again': 'Karte wieder klein zeigen', 'Larger / smaller (L)': 'Größer / kleiner (L)',

  // the key list
  'pitch down / up': 'Nase runter / hoch', 'roll left / right': 'links / rechts neigen', 'rudder': 'Seitenruder',
  'Shift / Ctrl': 'Shift / Strg', 'throttle ± (or + / −)': 'Schub ± (oder + / −)', 'turbo': 'Turbo',
  'camera (chase / cockpit / far / side)': 'Kamera (hinten / Cockpit / fern / Seite)', 'Drag / wheel': 'Ziehen / Rad',
  'swing the view, zoom · V resets': 'umsehen, Zoom · V setzt zurück', 'swing the view · PgUp / PgDn zoom': 'umsehen · Bild ↑ / ↓ Zoom',
  'Helicopter': 'Hubschrauber', 'Shift climb, X sink, ↑ ↓ speed, ← → turn': 'Shift steigt, X sinkt, ↑ ↓ Tempo, ← → drehen',
  'Space': 'Leertaste', 'helicopter: stop and hover': 'Hubschrauber: anhalten und schweben', 'respawn': 'neu starten', 'pause': 'Pause',
  'invert pitch': 'hoch / runter umkehren', 'hide this help': 'diese Liste ausblenden', 'B / Space': 'B / Leertaste', 'wheel brakes': 'Radbremsen',
  'park on the ground here': 'hier am Boden abstellen', 'engine sound on / off': 'Motorgeräusch an / aus', 'overview map on / off': 'Karte an / aus',
  'overview map large / small': 'Karte groß / klein', 'jump, winch, present, water, launch': 'Sprung, Winde, Geschenk, Wasser, Start',
  'left stick, RT / LT throttle': 'linker Stick, RT / LT Schub', 'brake, special, camera, sound': 'Bremse, Spezial, Kamera, Ton',

  // the touch buttons
  'FASTER': 'SCHNELLER', 'SLOWER': 'LANGSAMER', 'BRAKE': 'BREMSE', 'HOVER': 'SCHWEBEN', 'CAM': 'KAMERA', 'PARK': 'PARKEN', 'RESET': 'NEU',
  'SOUND': 'TON', 'MUTED': 'STUMM', 'JUMP': 'SPRUNG', 'GIFT': 'GESCHENK', 'LAUNCH': 'START', 'DROP': 'ABWURF', 'GEAR': 'RÄDER',
  'SPEED': 'TEMPO', 'ALT': 'HÖHE', 'CLIMB': 'STEIGEN',          // the helicopter's instruments
  'THR': 'SCHUB', 'BRK': 'KLAPPE', 'BURN': 'BRENN', 'COLL': 'PITCH', 'EARS': 'OHREN',
  'Tap to enable tilt steering': 'Tippen: Lenken durch Neigen', 'Recenter tilt': 'Neigung nullen',
  'Motion access denied — allow motion sensors for this site, then reload': 'Kein Zugriff auf die Bewegungssensoren – erlaube sie für diese Seite und lade neu',
  'Tilt needs HTTPS (see README)': 'Neigen braucht HTTPS (siehe README)', 'Tilt not available': 'Neigen geht nicht',

  // the messages
  'Loading terrain…': 'Gelände lädt …', 'Paused<small>Press P to continue</small>': 'Pause<small>weiter mit P</small>', 'On the ground': 'Am Boden',
  'STALL': 'STRÖMUNGSABRISS', 'push the nose down': 'Nase nach unten', ' & add throttle': ' und Schub geben', 'PULL UP': 'HOCHZIEHEN',
  'Tap LAUNCH: you turn down the slope and run off': 'Tippe auf START: Du drehst dich hangabwärts und läufst los',
  'Press J: you turn down the slope and run off': 'Drücke J: Du drehst dich hangabwärts und läufst los',
  'Tap WINCH for a winch launch': 'Tippe auf WINDE für den Windenstart', 'Press J for a winch launch': 'Drücke J für den Windenstart',
  'Push the throttle up for the burner and wait until the envelope is hot': 'Schieb den Regler hoch für den Brenner und warte, bis die Hülle heiß ist',
  'Burner on (Shift) and wait until the envelope is hot': 'Brenner an (Shift) und warten, bis die Hülle heiß ist',
  'A little throttle (Shift), then S to climb': 'Etwas Schub (Shift), dann S zum Steigen',
  'Hold Shift to lift off and climb, X (or Ctrl) to sink — let go and it holds the height.<br>Then ↑ / ↓ faster / slower — it keeps the speed — ← / → turn, Space stop and hover': 'Shift halten zum Abheben und Steigen, X (oder Strg) zum Sinken – loslassen hält die Höhe.<br>Dann ↑ / ↓ schneller / langsamer – das Tempo bleibt – ← / → drehen, Leertaste anhalten und schweben',
  'Raise the throttle (collective) to about 55 % to lift off': 'Zum Abheben den Regler (Pitch) auf etwa 55 % schieben',
  'Raise the collective (Shift) to about 55 % to lift off': 'Zum Abheben den Pitch (Shift) auf etwa 55 % erhöhen',
  'Too steep here to park<small>find a flat valley or field</small>': 'Hier ist es zum Abstellen zu steil<small>such ein flaches Tal oder Feld</small>',
  'A building is in the way<small>park on an open field or a runway</small>': 'Ein Gebäude ist im Weg<small>stell das Flugzeug auf ein freies Feld oder eine Piste</small>',
  'Tripped on terrain that was too steep': 'In zu steilem Gelände gestolpert', 'Rolled into terrain that was too steep': 'In zu steiles Gelände gerollt',
  'Taxied into a building': 'In ein Gebäude gerollt', 'Flew into a building': 'In ein Gebäude geflogen',
  'Airborne!<small>fly along the slope that faces the wind, or circle in a thermal under a cloud</small>': 'In der Luft!<small>flieg am Hang entlang, der zum Wind zeigt, oder kreise in der Thermik unter einer Wolke</small>',
  'Airborne — pull up gently, the winch climbs you': 'In der Luft – sanft ziehen, die Winde bringt dich hoch', 'Liftoff!': 'Abgehoben!',
  'A wing tip hit the ground — level the wings': 'Eine Flügelspitze hat den Boden berührt – Flügel gerade halten', 'Nose first into the ground': 'Mit der Nase voran in den Boden',
  'Tail strike — nose too high': 'Heck aufgesetzt – Nase zu hoch', 'Terrain too steep to land on': 'Das Gelände ist zum Landen zu steil',
  'Butter! Perfect landing': 'Butterweich! Perfekte Landung', 'Nice landing': 'Schöne Landung', 'Firm landing': 'Harte Landung',
  'Autopilot: new approach<small>around and back to the final</small>': 'Autopilot: neuer Anflug<small>herum und zurück in den Endanflug</small>',
  'not lined up with the runway': 'nicht auf die Piste ausgerichtet', 'too high on the approach': 'zu hoch im Anflug', 'too long, not enough runway left': 'zu weit, die Piste reicht nicht mehr',
  'Autopilot: take off first<small>the airship lifts off by hand</small>': 'Autopilot: erst abheben<small>das Luftschiff startest du von Hand</small>',
  'Firefighting round: only with the water bomber<small>choose the Splashbeak, or another destination</small>': 'Löschrunde: nur mit dem Löschflugzeug<small>nimm die Splashbeak oder ein anderes Ziel</small>',
  "Present round: only with Santa's sleigh<small>choose the sleigh, or another destination</small>": 'Geschenkrunde: nur mit dem Weihnachtsschlitten<small>nimm den Schlitten oder ein anderes Ziel</small>',
  'Autopilot off<small>you have control</small>': 'Autopilot aus<small>du steuerst</small>',
  'Missed — coming round again': 'Daneben – noch ein Anflug', 'Not lined up — coming round again': 'Nicht ausgerichtet – noch ein Anflug',
  'Not lined up — coming round again<small>to the fire</small>': 'Nicht ausgerichtet – noch ein Anflug<small>zum Feuer</small>',
  'All presents delivered! 🎅<small>the autopilot climbs and circles here — steer to take over</small>': 'Alle Geschenke verteilt! 🎅<small>der Autopilot steigt und kreist hier – wer lenkt, übernimmt</small>',
  'All fires are out! 🚒<small>the autopilot circles here — new fires start in 30 seconds, and it goes on</small>': 'Alle Feuer sind aus! 🚒<small>der Autopilot kreist hier – in 30 Sekunden gibt es neue Feuer, dann geht es weiter</small>',
  'All fires are out! 🚒<small>well done — new fires start in 30 seconds</small>': 'Alle Feuer sind aus! 🚒<small>gut gemacht – in 30 Sekunden gibt es neue Feuer</small>',
  'No water to scoop from<small>no lake or river near the fires has 500 m of straight water with room to fly down to it — skim one by hand</small>': 'Kein Wasser zum Aufnehmen<small>kein See oder Fluss bei den Feuern hat 500 m gerades Wasser mit Platz zum Anfliegen – versuch es von Hand</small>',
  'Giving up on this water<small>three approaches did not work — it looks for another stretch</small>': 'Dieses Wasser klappt nicht<small>drei Anflüge sind misslungen – er sucht eine andere Stelle</small>',
  'Over the runway<small>the autopilot lets down onto it</small>': 'Über der Piste<small>der Autopilot setzt darauf auf</small>',
  'Winch launch<small>the cable pulls — at about 60 km/h pull back (S / tilt) and climb steeply</small>': 'Windenstart<small>das Seil zieht – bei etwa 60 km/h ziehen (S / neigen) und steil steigen</small>',
  'The basket hit a building': 'Der Korb ist gegen ein Gebäude gestoßen', 'The gondola hit a building': 'Die Gondel ist gegen ein Gebäude gestoßen',
  'Landed<small>an airship that big lands slowly — well done</small>': 'Gelandet<small>so ein großes Luftschiff landet langsam – gut gemacht</small>',
  'Tipped over — level the helicopter before touching down': 'Umgekippt – den Hubschrauber vor dem Aufsetzen gerade halten',
  'The roof is too steep to land on': 'Das Dach ist zum Landen zu steil', 'Too steep to land here': 'Zum Landen ist es hier zu steil',
  'Too low to jump<small>climb above 250 m (better 1,000 m)</small>': 'Zu niedrig zum Springen<small>steig über 250 m (besser 1.000 m)</small>',
  'Jumper away!<small>the canopy opens after a few seconds of free fall</small>': 'Springer ist draußen!<small>der Schirm öffnet sich nach ein paar Sekunden freiem Fall</small>',
  'Too low for presents<small>fly at least 15 m above the roofs</small>': 'Zu niedrig für Geschenke<small>flieg mindestens 15 m über den Dächern</small>',
  'Mach 1 — sonic boom!<small>faster than sound: below you the boom rolls over the land</small>': 'Mach 1 – Überschallknall!<small>schneller als der Schall: Unter dir rollt der Knall über das Land</small>',
  'Tank full — 6,100 litres<small>the autopilot climbs away to the fire</small>': 'Tank voll – 6.100 Liter<small>der Autopilot steigt weg und fliegt zum Feuer</small>',
  'Tank full — 6,100 litres<small>climb away, fly to the smoke and press J (or DROP) when the ring turns red</small>': 'Tank voll – 6.100 Liter<small>steig weg, flieg zum Rauch und drücke J (oder ABWURF), wenn der Ring rot wird</small>',
  'The tank is empty<small>skim a lake or a river: lower than 4 m and faster than 100 km/h</small>': 'Der Tank ist leer<small>streife einen See oder Fluss: niedriger als 4 m und schneller als 100 km/h</small>',
  'Water away!': 'Wasser ist raus!',
  'On target!<small>the fire is weaker — one more drop may put it out</small>': 'Getroffen!<small>das Feuer ist schwächer – noch ein Abwurf kann es löschen</small>',
  'Already flying': 'Du fliegst schon',
  'Run!<small>the wing fills above you — you take off at about 25 km/h</small>': 'Lauf!<small>der Schirm füllt sich über dir – bei etwa 25 km/h hebst du ab</small>',
  'View reset': 'Ansicht zurückgesetzt', 'No winch in the air<small>land, then J starts a new launch</small>': 'In der Luft gibt es keine Winde<small>lande, dann startet J einen neuen Windenstart</small>',
  'Sound on': 'Ton an', 'Sound off': 'Ton aus', 'Controller disconnected': 'Controller getrennt',
  'Easy mode<small>holds the height and stops by itself — RT climbs, LT sinks</small>': 'Einfacher Modus<small>hält die Höhe und stoppt von selbst – RT steigt, LT sinkt</small>',
  'Realistic mode<small>RT / LT collective (about half hovers), the stick tilts the rotor, LB / RB pedals</small>': 'Realistischer Modus<small>RT / LT Pitch (etwa die Hälfte schwebt), der Stick neigt den Rotor, LB / RB Pedale</small>',

  'gear down': 'Fahrwerk unten', 'gear up': 'Fahrwerk oben', 'gear moving': 'Fahrwerk bewegt sich', 'landing gear up / down': 'Fahrwerk ein / aus',
  'Landing gear down': 'Fahrwerk fährt aus', 'Landing gear up': 'Fahrwerk fährt ein',
  'The landing gear stays down on the ground': 'Am Boden bleibt das Fahrwerk unten', 'The landing gear was still up': 'Das Fahrwerk war noch eingefahren',
  'The landing gear is still up<small>press F</small>': 'Das Fahrwerk ist noch eingefahren<small>drücke F</small>',
  'The landing gear is still up<small>tap GEAR</small>': 'Das Fahrwerk ist noch eingefahren<small>tippe auf RÄDER</small>',

};

const STORE = 'gbfs.lang';
let lang = (navigator.language || '').toLowerCase().startsWith('de') ? 'de' : 'en';
try { const l = localStorage.getItem(STORE); if (l === 'de' || l === 'en') lang = l; } catch { /* private mode */ }
export const getLang = () => lang;
export function setLang(l) { lang = l; try { localStorage.setItem(STORE, l); } catch { /* private mode */ } }

/** A text in the chosen language */
export const L = (text) => (lang === 'de' ? DE[text] ?? text : text);
/** Of two texts the one in the chosen language */
export const ed = (english, german) => (lang === 'de' ? german : english);
/** A number with that many decimals: 3.4 or 3,4 */
export const dec = (v, n = 1) => (lang === 'de' ? v.toFixed(n).replace('.', ',') : v.toFixed(n));
/** A whole number with thousands separators: 6,100 or 6.100 */
export const whole = (v) => Math.round(v).toLocaleString(lang === 'de' ? 'de-DE' : 'en-GB');
/** Where the autopilot is going, short: without "lands" */
export function destName(name) {
  if (lang !== 'de') return name.replace(' — lands', '');
  if (name.endsWith(' airfield — lands')) return `Flugplatz ${placeName(name.replace(' airfield — lands', ''))}`;
  return L(name).replace(/^present target /, 'Geschenkziel ').replace(/^the last target$/, 'letztes Ziel');
}
const AIRFIELD_DE = { 'Castle Meadow': 'Schlosswiese', Venice: 'Venedig', Nice: 'Nizza', 'Cape Town': 'Kapstadt' };
/** The name of a start place or destination, with the airfields' additions */
export function placeName(name) {
  if (lang !== 'de' || DE[name]) return L(name);
  return name.replace(/^(Castle Meadow|Venice|Nice|Cape Town)(?= |$)/, (n) => AIRFIELD_DE[n])
    .replace(' airfield (on the runway)', ', Flugplatz (auf der Piste)').replace(' airfield — lands', ', Flugplatz – landet');
}

/** Puts the fixed texts under el into the chosen language: text, titles, labels and placeholders */
const originals = new WeakMap();       // text node → its English text, or element → { attribute: English text }
export function translate(el) {
  const put = (text) => { const t = text.trim(), key = t.replace(/\s+/g, ' '); return key ? text.replace(t, () => L(key)) : text; };
  const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  for (let n; (n = walk.nextNode());) {
    if (!originals.has(n)) { if (!(n.nodeValue.trim().replace(/\s+/g, ' ') in DE)) continue; originals.set(n, n.nodeValue); }
    n.nodeValue = put(originals.get(n));
  }
  for (const e of [el, ...el.querySelectorAll('[title],[aria-label],[placeholder]')]) {
    const o = originals.get(e) || {};
    for (const a of ['title', 'aria-label', 'placeholder']) if (e.hasAttribute(a)) { o[a] ??= e.getAttribute(a); e.setAttribute(a, L(o[a])); }
    originals.set(e, o);
  }
}
