# Drive my portfolio

**[Play it here](https://senuradissa.github.io/racing-portfolio/)** (best on a computer with a keyboard)

My portfolio as a 3D racing game. You drive a lap of Spa-Francorchamps at night, and each of my projects is a landmark beside the track: a smart home hub, an FPGA racing game, a rebuilt PSP, an F1 dashboard, a voice assistant, a PSP launcher, a self-driving car, a snowplow robot and two hackathon projects. Park in the glowing ring in front of one to read about it, or press M to jump straight there.

![A white AE86 drifting through a corner at night](docs/drift.png)

Prefer to just read? Here's the [simple version](https://senuradissa.github.io/).

## Controls

| Key | What it does |
| --- | --- |
| W A S D or arrows | Drive |
| Space | Handbrake drift |
| E | Look at a project |
| M | Jump straight to any project |
| V | Change car |
| U | Switch between the GT86's two versions |
| C | Camera: chase, close chase, bonnet, overhead |
| B (hold) | Look back |
| T | Watch your best lap, filmed by trackside TV cameras |
| L | Pop-up headlights up or down (AE86 and both RX-7s) |
| M, then Show me around | The car drives itself to every project. Drive at any time to take over |
| Drag, scroll | Look around the car and zoom. On a phone, drag and pinch. On a controller, the right stick |
| P | Switch between Spa and Mt. Akina |
| J | Next song (Akina) |
| K | Stories on or off (Akina) |
| Space + gas, standing still | Rev the engine in neutral. With the sequential gearbox, Q below first gear is neutral too |
| O | Settings: volumes, music, speed chime, camera shake, stories, map, gearbox and graphics |
| X | Automatic or sequential gearbox |
| Q, E | Shift down and up, in sequential mode. Parked at a project, E still opens it |
| H | Ghost car on or off |
| R | Race start with lights |
| N, G | Sound, and graphics quality |
| F | Back to track |

It also works with a controller, and on a phone with on-screen controls.

## The cars

| Car | What it's like |
| --- | --- |
| AE86 | Light, rear-wheel drive, loves to slide. Revs to 11,000 |
| RX-7 (FD style) | Quicker and sharper, with a rotary buzz and a redline warning |
| RX-7 (FC style) | The older RX-7: calm, precise and easy to place |
| Sil-Eighty | Big, lazy slides that carry their speed |
| GT86 (MF Ghost style) | Balanced and precise, with a turbo, a wide body and a big wing. Or the standard car it started out as |
| Mitsubishi Pajero (Dad's car) | Tall, heavy and in no hurry, but it hardly notices the grass |
| Nissan Altima (Dad's car) | A comfy front-wheel-drive saloon that runs wide if you push it |
| Pajero Sport (Dad's old one) | Older and lighter than the big Pajero, and easier to throw about |
| Devil Z (S30 style) | 600 horsepower in an old, light body. Over 300 km/h, and it bites if you're greedy |
| GT-R (R32 style) | All-wheel drive: planted, quick off the line, runs wide if you're greedy with the throttle |
| Tofu delivery truck | Slow, soft and top-heavy. Don't spill the water |
| F1 car (2025 style) | Downforce, 15,000 rpm, sparks up Eau Rouge, and a bounce at full speed |
| ??? | There's one more, but you have to win it |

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

- **Mt. Akina:** press P. A downhill run from the top of Mount Haruna in Japan, built from the real road. It has its own best times and ghosts, and your other cars wait in the car park at the top.
- **Easter eggs:** there are a few. Park somewhere for a while and see what happens. And they say there's somebody on Mt. Akina who has never lost. Beat the time for your car and they'll come looking for you, a few seconds faster than whatever you just did.
- **Backfire:** after a gear change at high revs, the road cars spit flames and bang as the power comes back. Each one has its own. Lift off quickly after a long hard pull and you might get a string of small pops too.
- **The inertia drift:** drive down Akina in the AE86 and catch the yellow FD, or take the FD and watch your mirrors.
- **The blind attack:** further down Akina in the AE86, a yellow Civic won't let you past. It can see your headlights, so press L.
- **Just want to set a time?** Press K on Akina, or use the settings, to switch all the stories off.
- **Team radio:** the F1 car and one other car have somebody on the radio, and they react to how you drive.
- **Stories on Akina:** the GT-R, the Devil Z, the white FC, the Sil-Eighty and Dad's cars each have one. Take any of them down from the top and see what happens.
- **The 4 a.m. delivery:** take the tofu truck down Akina before the sun comes up, without spilling the water. Mind the sports cars.
- **Two GT86s in one:** press U in the GT86 to switch between the turbo version with the big wing and the standard 200 PS car it started out as. Each keeps its own best times and ghost.
- **Akina's own soundtrack:** seven original eurobeat songs, played live from notes in `js/eurobeat.js`, with no sound files. R starts a different one, J skips, and the volume is in the settings.
- **Gutter runs:** on Akina, drop your inside wheels into the drain while you turn into a bend, and it holds the car so you can go round faster than the tyres allow. Too fast and it throws you out.
- **Track:** a smooth curve through points traced from a map of Spa, with estimated heights for the hills.
- **Tyres:** cornering, braking and throttle all share the same grip. Ask the rear tyres for too much and they let go, which is how the AE86 drifts. Every car runs the same code with different numbers.
- **Engines and gears:** each car's pull comes from its real torque, gears, weight and drag. One number, `PACE`, speeds them all up equally so a lap stays fun.
- **Weight shift and suspension:** braking takes grip off the rear, and hitting Eau Rouge fast enough scrapes the floor and throws sparks.
- **Cars:** the tofu truck and F1 car are built from code: curves stretched along the car, with wheel arches cut out. Dad's Pajero started as a picture that I turned into a 3D model. Nearly all the others are models by other artists (see Credits), cut down to under 0.5 MB each.
- **Sound:** engines, tyres and bumps are made with the Web Audio API. There are no sound files. The engines are built from single firing pulses going down an exhaust pipe.
- **Ghost and replay:** your best lap is saved as ten positions a second, in your own browser. The ghost and the TV replay both play that back.
- **Show me around:** the car plans a route, works out where to brake, and drives it with the same pedals and steering as you.
- **Speed:** small parts are joined together, trees and crowds are drawn in batches, and only a few of the street lamps are real lights. If your computer struggles, the graphics turn themselves down.

![An F1 car throwing sparks up Eau Rouge](docs/sparks.png)

| File | What's in it |
| --- | --- |
| `js/projects.js` | The projects and their text |
| `js/car.js` | Each car's numbers, how they drive, and the F1 car's body |
| `js/drivetrain.js` | Engines, gears and weights from real figures, listed in [docs/CARS.md](docs/CARS.md) |
| `js/garage.js`, `js/build.js` | The road cars' bodies, and the shape tools they use |
| `js/models.js`, `models/` | Loads the car models made by other artists |
| `js/track.js`, `js/height.js`, `js/walls.js` | The circuit, hills and barriers |
| `js/pitlane.js`, `js/pits.js` | The shape of the pit lane, and the garages |
| `js/freelook.js` | Dragging, pinching and the right stick to look around the car |
| `js/guide.js` | "Show me around": plans a route to each project and drives it with the normal pedals and steering |
| `js/settings.js` | The settings window, and remembering your choices |
| `js/stance.js` | How each car's body and wheels move on the suspension |
| `js/scenery.js` | Worn tarmac, kerbs, ground colours and tree shapes |
| `js/world.js`, `js/landmarks.js`, `js/trackside.js` | Forest and ground, project buildings, grandstands and signs |
| `js/look.js`, `js/lamps.js` | Sky, lighting, surfaces, glow and street lamps |
| `js/sparks.js`, `js/smoke.js` | Sparks and tyre smoke |
| `js/sound.js`, `js/engine-worklet.js` | Sound, and the engines |
| `js/cameras.js`, `js/ghost.js` | Cameras, TV replay and the ghost car |
| `js/gauges.js`, `js/drift.js`, `js/gamepad.js` | Rev gauges, drift score and controllers |
| `js/mountain.js`, `js/akina.js` | Mt. Akina: the road and everything beside it |
| `js/kansei.js`, `js/tales.js`, `js/tofu.js` | The inertia drift, the other cars' stories, and the 4 a.m. delivery |
| `js/duel.js` | The mystery driver |
| `js/eggs.js`, `js/eggshows.js` | The easter eggs |
| `js/radio.js` | The team radio |
| `js/eurobeat.js` | The songs on Akina, and the band that plays them |
| `js/brakes.js`, `js/backfire.js` | Hot and fading brakes, and flames from the exhaust |
| `js/pspi.js` | The 3D model of my PSPi 6 |
| `js/main.js` | Game loop, controls and lap timing |

## Credits

- Built with [Claude Code](https://claude.com/claude-code), which wrote most of the code.
- [Three.js](https://github.com/mrdoob/three.js) is in `vendor/` under its MIT license.
- The AE86 is based on ["Toyota AE86 Sprinter Trueno Zenki"](https://sketchfab.com/3d-models/toyota-ae86-sprinter-trueno-zenki-a5737bf3cc9b4179a6e5ebe173ff70d9) by [Martin Trafas](https://sketchfab.com/Bexxie), the FD RX-7 on ["Mazda RX-7"](https://sketchfab.com/3d-models/mazda-rx-7-600f981cd5974bf5be71b488c3cacc43) by [Jiaxing](https://sketchfab.com/saitoyang), the FC RX-7 on ["TOON Japan : Mazda RX-7 Savanna"](https://sketchfab.com/3d-models/toon-japan-mazda-rx-7-savanna-034a81d5824b4a3380b0a9b8907759fd) by [LePoint_BAT](https://sketchfab.com/LePointBAT), the GT-R on ["Nissan Skyline R32 GTR"](https://sketchfab.com/3d-models/nissan-skyline-r32-gtr-e2a16f567a7e4d0ab99c0bd6460ba396) by [Blue3D](https://sketchfab.com/Blueberry12), and the Sil-Eighty joins the front of ["1992 Nissan Silvia S13"](https://sketchfab.com/3d-models/1992-nissan-silvia-s13-6fa8f1948f954e3b980b5e96f203815a) by [bagged_ls](https://sketchfab.com/lstance) to the body of ["Nissan 180sx"](https://sketchfab.com/3d-models/nissan-180sx-421f81d9ecd340708a87374b502765cd) by [SixSong](https://sketchfab.com/SixSong). The Devil Z is based on ["Nissan Fairlady Z (S30) 'Devil Z'"](https://sketchfab.com/3d-models/nissan-fairlady-z-s30-devil-z-b1e020da6262425684a94d530029550e) by [S.K.](https://sketchfab.com/Streetsraker), and the GT86 on ["Toyota GT86 3D Model (Free)"](https://sketchfab.com/3d-models/toyota-gt86-3d-model-free-ec05296ddf2f4c22a570512245d1fba0) by [Mpgs.studio3DModels](https://sketchfab.com/mpgs.studio), the Altima on ["Nissan Altima"](https://sketchfab.com/3d-models/nissan-altima-b0e2cab3e44b4784bb89489d4782954f) by [SalDev73](https://sketchfab.com/SalDev73), the Pajero Sport on ["2000 Mitsubishi Pajero Sport Tuned"](https://sketchfab.com/3d-models/2000-mitsubishi-pajero-sport-tuned-3a7fb436719a4888972192340c34c280) by [Ayo850850](https://sketchfab.com/win850850th), and the yellow Civic on ["Honda Civic Ek9 Super Drift 2 Style"](https://sketchfab.com/3d-models/honda-civic-ek9-super-drift-2-style-46133d7557d74f87893bfab42d0bbe3e) by [Goss_Bross](https://sketchfab.com/Adam_Bross). They're all [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) and were changed for this game. Details are in [models/CREDITS.md](models/CREDITS.md).
- Mt. Akina's road shape is from [OpenStreetMap](https://www.openstreetmap.org/copyright) (© OpenStreetMap contributors, [ODbL](https://opendatacommons.org/licenses/odbl/)) and its heights are from the [Geospatial Information Authority of Japan](https://maps.gsi.go.jp/development/ichiran.html). I shrank it, widened the bends and evened out the slope.
- The track's shape is traced from ["Spa-Francorchamps of Belgium"](https://commons.wikimedia.org/wiki/File:Spa-Francorchamps_of_Belgium.svg) by Will Pittenger, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0). I turned it into a list of points, resized it and added estimated heights. That list, in `js/track.js`, is shared under the same license.
- The Touge Launcher picture and clip were recorded in the PPSSPP emulator, with made-up games. The car in them is drawn from ["Osaka Auto Messe 2023 (64) - Toyota AE86 H2 Concept.jpg"](https://commons.wikimedia.org/wiki/File:Osaka_Auto_Messe_2023_(64)_-_Toyota_AE86_H2_Concept.jpg) by Tokumeigakarinoaoshima, and both are shared under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0).
- Dad's Pajero is my own: a picture made with Gemini, turned into a 3D model with [TRELLIS](https://huggingface.co/microsoft/TRELLIS-image-large) (MIT licence).
- A few lines are quotes from *Initial D*, *Wangan Midnight* and real F1 team radio. They're listed, with sources, in [docs/QUOTES.md](docs/QUOTES.md). The rest of the lines, and all of the music, were made for this game.
- The road cars are a tribute to *Initial D*, *Wangan Midnight* and *MF Ghost*. This is a fan-made project with no connection to them, or to Toyota, Mazda, Nissan, Honda, Mitsubishi, Ferrari, Formula 1 or anyone in it, Sony or the Spa circuit.
