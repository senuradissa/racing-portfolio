# Drive my portfolio

**[Play it here](https://senuradissa.github.io/racing-portfolio/)** (best on a computer with a keyboard)

My portfolio as a 3D racing game. You drive a lap of Spa-Francorchamps at night, and each of my projects is a landmark beside the track: a smart home hub, an FPGA racing game, a rebuilt PSP, an F1 dashboard, a voice assistant and a PSP launcher. Park in the glowing ring in front of one to read about it, or press M to jump straight there.

![A white AE86 drifting through a corner at night](docs/drift.png)

Prefer to just read? Here's the [simple version](https://senuradissa.github.io/).

## Controls

| Key | What it does |
| --- | --- |
| W A S D or arrows | Drive |
| Space | Handbrake drift |
| E | Look at a project |
| V | Change car: AE86, RX-7, GT-R, tofu delivery truck or F1 car |
| R | Race start with lights |
| C | Camera |
| G | Graphics: low, medium, high |
| F | Back to track |

## Run it on your computer

You need Python 3 and a modern browser. There's nothing to install or build.

```
git clone https://github.com/senuradissa/racing-portfolio.git
cd racing-portfolio
python -m http.server 8124
```

Then open http://localhost:8124. On Windows you can double-click `start.bat` instead.

## How it works

It's plain JavaScript and [Three.js](https://threejs.org/), with no game engine or physics library.

- **Track:** a smooth curve through points traced from a map of Spa, with estimated heights for the hills.
- **Tyres:** cornering, braking and throttle all share the same grip. Ask the rear tyres for too much and they let go, which is how the AE86 drifts.
- **Weight shift:** braking tips the car forwards and takes grip off the rear, so you can brake into a slide.
- **Suspension:** the body sits on springs. Hit Eau Rouge fast enough and the floor scrapes the road and throws sparks.
- **Pits:** a second, smaller road with its own barriers and an 80 km/h limit. It leaves after the Bus Stop and rejoins after La Source. My About Me is in one of the garages.
- **Lights:** there are lots of street lamps but only a few real lights, which move to whichever lamps are nearest.

![An F1 car throwing sparks up Eau Rouge](docs/sparks.png)

| File | What's in it |
| --- | --- |
| `js/car.js` | Both cars and how they drive |
| `js/track.js`, `js/height.js`, `js/walls.js` | The circuit, hills and barriers |
| `js/pitlane.js`, `js/pits.js` | The shape of the pit lane, and the garages |
| `js/world.js`, `js/lamps.js`, `js/sparks.js` | Landmarks, trees, street lamps and sparks |
| `js/look.js` | Sky, lighting, surfaces and glow |
| `js/projects.js` | The projects and their text |
| `js/pspi.js` | The 3D model of my PSPi 6 |
| `js/main.js` | Game loop, camera, controls and lap timing |

## Credits

- Built with [Claude Code](https://claude.com/claude-code), which wrote most of the code.
- [Three.js](https://github.com/mrdoob/three.js) is in `vendor/` under its MIT license.
- The track's shape is traced from ["Spa-Francorchamps of Belgium"](https://commons.wikimedia.org/wiki/File:Spa-Francorchamps_of_Belgium.svg) by Will Pittenger, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0). I turned it into a list of points, resized it and added estimated heights. That list, in `js/track.js`, is shared under the same license.
- The Touge Launcher picture and clip were recorded in the PPSSPP emulator, with made-up games. The car in them is drawn from ["Osaka Auto Messe 2023 (64) - Toyota AE86 H2 Concept.jpg"](https://commons.wikimedia.org/wiki/File:Osaka_Auto_Messe_2023_(64)_-_Toyota_AE86_H2_Concept.jpg) by Tokumeigakarinoaoshima, and both are shared under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0).
- The AE86 is a tribute to *Initial D*. This is a fan-made project with no connection to Initial D, Toyota, Mazda, Nissan, Ferrari, Formula 1, Sony or the Spa circuit.
