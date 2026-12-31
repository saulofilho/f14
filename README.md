# FOX THREE

![The title in chrome letters over an F-14 in burner at dusk](media/card.jpg)

An ode to [Fleet Defender: The F-14 Tomcat Simulation](https://store.steampowered.com/app/328930),
MicroProse, 1994. You fly the Tomcat, the other seat runs the radar, and the
boat is always somewhere else. In the browser.

![A catapult shot, four Phoenix leaving, the back seat, and a landing](media/play.gif)

## The game

Fox three is what a crew says on the radio when a Phoenix leaves the rail. The
bombers have to be met far out, before they can launch at the carrier, and
the Phoenix was built for that: six missiles at six targets, from sixty miles.
Then you have to land.

- **Scramble**: a raid from anywhere, different every time.
- **Training**: carrier landings, six drones for six Phoenix, and one MiG with
  guns only.
- **Cruise**: four sorties off the North Cape and four in the Gulf of Sidra.
  Raids to stop, strikes to escort, a Bear to photograph, and an airliner in
  the wrong place. Finish one to open the next.
- Two seats. The front has the gunsight and the dials, the back has the big
  round tactical display, the raw radar and a camera with a long lens.
- Phoenix, Sparrow, Sidewinder and the gun. Each one wants something different
  from the radar.
- A wingman who takes orders, a Hawkeye that sees further than you do, and a
  boat that can be sunk.
- Catapult, meatball, four wires, and a landing grade from Paddles.
- Three levels of enemy, and a logbook that is saved between visits.

The original has more: a real manual, whole campaigns, airfields, a radar with
every mode the AWG-9 had, and a mission builder. None of that is here.

## Your first landing

Start with **Training, Carrier quals**. You are three miles behind the boat with
the gear and hook down.

1. Let go of the stick and the jet keeps its path. Make small corrections.
2. On the left is the meatball. Keep the orange ball level with the green
   lights. If it sinks, you are low: bring the nose up a little and add power.
3. Fly to the angled deck. It points nine degrees left of the wake.
4. K holds the right speed for you. I lets the boat fly the whole approach.

## Keys

| Key | |
| --- | --- |
| Arrows, A D | Stick, rudder. Down is nose up |
| W S, B | Throttle, speed brake. Past 100% is burner |
| Space | Fire, or the catapult |
| X, T, L | Next weapon, next target, lock |
| R, - = | Radar: track scan or range scan, and its range |
| C, F | Chaff, flare |
| M | Orders for the wingman |
| G, H | Gear, hook |
| O, K, I | Autopilot, auto throttle, let the boat fly you down |
| Z | Time, up to 16 times |
| Tab, 1 to 9 | Swap seats, views |
| E E | Eject |
| P, N | Pause, sound |

| Weapon | How |
| --- | --- |
| Phoenix | Track scan, no lock. Keep them on the radar until the missile goes active |
| Sparrow | Lock with L, and hold the lock until it hits |
| Sidewinder | Get close, listen for the growl |
| Gun | Under half a mile. Put the circle on him |

If a missile is coming, turn until it is on your wing and drop chaff. Drag on the
picture to fly with a mouse or a finger. Gamepads work too.

## Install it

FOX THREE is an app: install it from the browser menu ("Install", or "Add to Home Screen" on a phone) and it opens in its own window, also without internet. `sw.js` lists the files it keeps; it is generated, and needs a rebuild when a file is added, renamed or removed.

## Run it

No build and nothing to install. Serve the folder and open it:

```bash
python3 -m http.server 9473
```

## How it is made

| File | What it does |
| --- | --- |
| `src/flight.js` | The aircraft: thrust, lift, drag, wings that sweep, and the autopilot |
| `src/sim.js` | Radar, missiles, everybody else, the radio and who won. No picture, no sound |
| `src/boat.js` | The carrier, its deck and the approach |
| `src/types.js`, `src/missions.js` | Who carries what, and where they come from |
| `src/render.js` | A software renderer, 480 by 300, with a depth buffer and dithered colour |
| `src/models.js`, `src/land.js` | Aircraft and ships out of polygons, and two coasts |
| `src/cockpit.js` | Both seats, the gunsight and every needle |
| `src/audio.js` | Every sound, made on the spot |
| `src/main.js` | Menus, keys, cameras |

There is no WebGL. Every pixel is worked out in JavaScript, about three
milliseconds a picture on a laptop.

```bash
npm test
```

checks the flight model and the rules, lets the boat land 216 aircraft from every
direction, and flies every sortie twelve times. It takes about fifteen seconds.

## Credits

Fleet Defender was made by MicroProse in 1994 and is sold today by Atari and
Nightdive Studios. This is a fan's ode with no connection to them, and none of
their code, art, text or music is used. The numbers for aircraft and missiles are
rounded to make a good game, not taken from a manual.

The pixel fonts, Precinct and Marquee, are under the SIL Open Font License; see
[fonts/OFL.txt](fonts/OFL.txt).
