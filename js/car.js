// The car: how it looks and how it drives. The numbers in CARS are the ones to play with.
import * as THREE from "three";
import { nearest, pts, corner, HALF, N } from "./track.js";
import { AKINA } from "./maps.js";
import { solids, props, EDGE } from "./world.js";
import { groundHeight, slopes } from "./height.js";
import { wallHit } from "./walls.js";
import { pitGap, PIT_LIMIT } from "./pitlane.js";
import { bright } from "./look.js";
import { DRIVE, KMH, PACE, autoGear } from "./drivetrain.js";
import { loft, panel, workshop } from "./build.js";
import { buildHachiroku, buildRx7, buildFc, buildSil80, buildGtr, buildDevilZ, buildEarlyGt86, buildGt86, buildKei, buildPajero, buildPajeroSport, buildAltima, buildEcolo } from "./garage.js";

// Each car's character. Speeds are in units per second (1 unit = 7 km/h on the speedo). How fast it accelerates comes from drivetrain.js.
// topSpeed here is only what the handling is tuned around. The real top speed is where the engine can't beat the air any more.
export const CARS = {
  ae86: { name: "AE86 Trueno", build: buildHachiroku, sparks: { back: 1.1, long: 0.9, wide: 0.9 }, feel: {
    topSpeed: 33, brake: 15, reverse: 9, coast: 2.6,
    pedal: 5,                                // how quickly gas and brake build up. Lower = softer
    turn: 2.9, calm: 21,                     // turn = steering strength, calm = speed where it starts to stiffen up
    cornering: 15, downforce: 0,             // how hard the tyres can turn the car. downforce = extra at top speed
    brakeShare: 0.8, gasShare: 0.35,         // how much of that grip full brake or full throttle uses up
    fade: 0.28, keep: 0.9,                   // how the throttle works a slide at speed. Explained under the list of cars
    power: 1.2, kick: 0.75,                 // how much rear grip full throttle / full brake uses up. Higher = the tail lets go sooner
    slideGrip: 2.0, maxAngle: 0.85,          // grip once it's sliding, and the biggest drift angle (0.75 = 43 degrees)
    weight: 0.35,                            // how much rear grip is lost when braking tips the weight onto the front wheels
    clearance: 0.085, spring: 100, damper: 11, // gap under the floor, how stiff the suspension is, how fast it settles
    carry: 0.85,                             // how much speed a slide keeps while you're on the throttle
    grip: 6.5, driftGrip: 1.15, grassGrip: 3, grassSpeed: 19,   // how fast a slide is caught
    gravity: 24, hills: 0.55,                // hills = how much slopes slow you down or speed you up
  } },
  rx7: { name: "RX-7 (FD style)", build: buildRx7, sparks: { back: 1, long: 1.2, wide: 0.9 }, feel: {   // light and sharp, and it loves to rotate
    topSpeed: 37, brake: 16.5, reverse: 9, coast: 2.4,
    pedal: 5.5, turn: 3.1, calm: 22,
    cornering: 16.5, downforce: 0.1, brakeShare: 0.8, gasShare: 0.35, power: 1.14, fade: 0.28, keep: 0.7, kick: 0.7, slideGrip: 2.3, maxAngle: 0.72, carry: 0.84,
    weight: 0.3, clearance: 0.08, spring: 110, damper: 12,
    grip: 7.2, driftGrip: 1.25, grassGrip: 3, grassSpeed: 19, gravity: 24, hills: 0.55,
  } },
  fc: { name: "RX-7 (FC style)", build: buildFc, sparks: { back: 1, long: 1.2, wide: 0.9 }, feel: {       // calm and precise. It slides when you ask, and only as much as you ask
    topSpeed: 36, brake: 16, reverse: 9, coast: 2.5,
    pedal: 5.2, turn: 2.95, calm: 23,
    cornering: 16.3, downforce: 0.08, brakeShare: 0.78, gasShare: 0.34, power: 1.08, fade: 0.28, keep: 0.7, kick: 0.65, slideGrip: 2.5, maxAngle: 0.68, carry: 0.89,
    weight: 0.26, clearance: 0.082, spring: 108, damper: 12,
    grip: 7, driftGrip: 1.3, grassGrip: 3, grassSpeed: 19, gravity: 24, hills: 0.55,
  } },
  sil80: { name: "Sil-Eighty", build: buildSil80, sparks: { back: 1.1, long: 1.2, wide: 0.9 }, feel: {       // the big-angle one: long, lazy slides that carry their speed
    topSpeed: 35, brake: 15, reverse: 9, coast: 2.5,
    pedal: 5, turn: 3, calm: 21,
    cornering: 15.6, downforce: 0.04, brakeShare: 0.8, gasShare: 0.33, power: 1.18, fade: 0.28, keep: 0.8, kick: 0.78, slideGrip: 1.9, maxAngle: 0.95, carry: 0.91,
    weight: 0.36, clearance: 0.082, spring: 100, damper: 11,
    grip: 6.6, driftGrip: 1.15, grassGrip: 3, grassSpeed: 19, gravity: 24, hills: 0.55,
  } },
  gtr: { name: "GT-R (R32 style)", build: buildGtr, sparks: { back: 1.1, long: 1.2, wide: 1 }, feel: {       // heavy in front, so it runs wide if you rush it. Lift, brake or pull the handbrake to swing the tail, then get back on the power: all four wheels drag it out
    plough: 0.26, flick: 4.2, hold: 0.75,     // plough = how much turning it loses when rushed, flick = how readily lifting off swings the tail, hold = how soon a slide ends on the power (only the GT-R has these)
    topSpeed: 39, brake: 16, reverse: 9, coast: 2.8,
    pedal: 4.6, turn: 2.55, calm: 19,
    cornering: 16.5, downforce: 0.15, brakeShare: 0.82, gasShare: 0.3, power: 0.72, kick: 0.5, slideGrip: 2.5, maxAngle: 0.36, carry: 0.96, awd: 0.75,
    weight: 0.26, clearance: 0.085, spring: 115, damper: 13,
    grip: 7, driftGrip: 1.6, grassGrip: 4, grassSpeed: 23, gravity: 24, hills: 0.4,
  }, akina: {       // on the mountain it drives like a rally car: turn in on the gas and all four tyres slide together, nose barely turned in, while the front wheels pull it round. rally = how much tighter that makes it turn
    rally: 0.75, plough: 0.05, turn: 3.1, calm: 22, cornering: 17, slideGrip: 2, maxAngle: 0.56, carry: 1, hold: 3.6, flick: 5,
  } },
  devilz: { name: "Devil Z (S30 style)", build: buildDevilZ, sparks: { back: 1.1, long: 1.2, wide: 0.9 }, feel: {       // frightening power in an old, light body. Calm in a straight line, but it bites if you're greedy with the gas
    topSpeed: 40, brake: 15, reverse: 9, coast: 2.5,
    pedal: 4.8, turn: 2.8, calm: 22,
    cornering: 15.8, downforce: 0.12, brakeShare: 0.8, gasShare: 0.36, power: 1.24, fade: 0.28, keep: 0.5, kick: 0.72, slideGrip: 2.2, maxAngle: 0.74, carry: 0.88,
    weight: 0.34, clearance: 0.08, spring: 104, damper: 11,
    grip: 6.7, driftGrip: 1.2, grassGrip: 3, grassSpeed: 19, gravity: 24, hills: 0.5,
  } },
  gt86: { name: "GT86 (MF Ghost style)", build: buildGt86, sparks: { back: 1.1, long: 1.2, wide: 0.9 }, feel: {       // balanced and precise, with a wing that helps it more the faster you go. It slides when you ask, and comes straight back
    topSpeed: 37, brake: 16.8, reverse: 9, coast: 2.5,
    pedal: 5.4, turn: 3.05, calm: 24,
    cornering: 16.6, downforce: 0.22, brakeShare: 0.78, gasShare: 0.33, power: 1.1, fade: 0.28, keep: 0.7, kick: 0.68, slideGrip: 2.4, maxAngle: 0.72, carry: 0.89,
    weight: 0.27, clearance: 0.078, spring: 114, damper: 12,
    grip: 7.1, driftGrip: 1.25, grassGrip: 3, grassSpeed: 19, gravity: 24, hills: 0.55,
  } },
  // the GT86 as it was in its first race: no wing, no turbo, softer springs. Less grip and less push, but light on its feet, and it tells you early when it's about to slide. Not a car of its own in the garage: press U in the GT86
  gt86early: { name: "GT86, early version", versionOf: "gt86", build: buildEarlyGt86, sparks: { back: 1.1, long: 1.2, wide: 0.9 }, roll: 1.35, feel: {
    topSpeed: 33, brake: 15.4, reverse: 9, coast: 2.4,
    pedal: 4.9, turn: 2.95, calm: 21,
    cornering: 15, downforce: 0.03, brakeShare: 0.76, gasShare: 0.32, power: 1, fade: 0.34, keep: 0.72, kick: 0.72, slideGrip: 2.2, maxAngle: 0.74, carry: 0.87,
    weight: 0.3, clearance: 0.085, spring: 92, damper: 9.5,
    grip: 6.6, driftGrip: 1.25, grassGrip: 3, grassSpeed: 19, gravity: 24, hills: 0.55,
  } },
  kei: { name: "Tofu delivery truck", build: buildKei, sparks: { back: 0.9, long: 0.6, wide: 0.7 }, roll: 2.6, feel: {   // slow, soft and top-heavy. Mind the tofu
    topSpeed: 17.5, brake: 10.5, reverse: 6, coast: 2.2,
    pedal: 4, turn: 3.1, calm: 15,
    cornering: 11, downforce: 0, brakeShare: 0.75, gasShare: 0.25, power: 0.85, fade: 0.35, keep: 0.6, kick: 0.7, slideGrip: 1.9, maxAngle: 0.6, carry: 0.75,
    weight: 0.4, clearance: 0.17, spring: 48, damper: 4,
    grip: 5.2, driftGrip: 1.3, grassGrip: 3.2, grassSpeed: 13, gravity: 24, hills: 0.5,
  } },
  pajero: { name: "Mitsubishi Pajero (Dad's car)", build: buildPajero, dad: true, sparks: { back: 1.2, long: 1, wide: 0.9 }, roll: 2.3, feel: {       // four-wheel drive like the GT-R, but tall, heavy and in no hurry: everything happens a beat later. The nose ploughs on if you rush it. Lift off and wait for it to tuck in, then let all four wheels drag it out. It hardly notices the grass
    plough: 0.2, flick: 2.6, hold: 1,
    topSpeed: 25, brake: 13, reverse: 7, coast: 2.6,
    pedal: 3.6, turn: 2.7, calm: 17,
    cornering: 12.6, downforce: 0, brakeShare: 0.8, gasShare: 0.27, power: 0.6, fade: 0.4, keep: 0, kick: 0.5, slideGrip: 2.4, maxAngle: 0.34, carry: 0.86, awd: 0.7,
    weight: 0.36, clearance: 0.19, spring: 60, damper: 5.5,
    grip: 5.6, driftGrip: 1.5, grassGrip: 5, grassSpeed: 24, gravity: 24, hills: 0.5,
  } },
  psport: { name: "Pajero Sport (Dad's old one)", build: buildPajeroSport, dad: true, sparks: { back: 1.2, long: 1, wide: 0.9 }, roll: 2.1, feel: {       // the older, lighter Pajero. The same four-wheel-drive habits, but shorter and softer, so its tail comes round sooner when you lift
    plough: 0.26, flick: 3.4, hold: 0.85,
    topSpeed: 24, brake: 12.4, reverse: 7, coast: 2.6,
    pedal: 3.8, turn: 2.6, calm: 16,
    cornering: 12.3, downforce: 0, brakeShare: 0.8, gasShare: 0.27, power: 0.7, fade: 0.38, keep: 0, kick: 0.56, slideGrip: 2.1, maxAngle: 0.42, carry: 0.88, awd: 0.65,
    weight: 0.37, clearance: 0.18, spring: 58, damper: 5,
    grip: 5.5, driftGrip: 1.45, grassGrip: 4.9, grassSpeed: 23, gravity: 24, hills: 0.5,
  } },
  altima: { name: "Nissan Altima (Dad's car)", build: buildAltima, dad: true, sparks: { back: 1.2, long: 1, wide: 0.8 }, roll: 1.7, feel: {       // a big comfy saloon pulled along by its front wheels. Push too hard and the nose runs wide. Lift off and it tucks back in
    plough: 0.17, flick: 2, hold: 2.6, fwd: true,                    // fwd: the front wheels do the driving, so they're the ones that spin and smoke
    topSpeed: 30, brake: 13.8, reverse: 8, coast: 2.5,
    pedal: 4.6, turn: 2.75, calm: 19,
    cornering: 14, downforce: 0, brakeShare: 0.8, gasShare: 0.42, power: 0.1, fade: 0.4, keep: 0, kick: 0.6, slideGrip: 2.5, maxAngle: 0.42, carry: 0.84, awd: 0.8,
    weight: 0.34, clearance: 0.11, spring: 82, damper: 8,
    grip: 6.2, driftGrip: 1.4, grassGrip: 3, grassSpeed: 17, gravity: 24, hills: 0.5,
  } },
  f1: { name: "F1 car (2025 style)", build: buildF1, headlights: false, sparks: { back: 0.7, long: 1.5, wide: 0.55 }, feel: {
    topSpeed: 44, brake: 23, reverse: 12, coast: 4,
    pedal: 6, turn: 3, calm: 32,
    cornering: 23, downforce: 1.15, brakeShare: 0.7, gasShare: 0.35, power: 0.35, kick: 0.3, slideGrip: 3, maxAngle: 0.5, carry: 0.7,
    weight: 0.1, clearance: 0.06, spring: 100, damper: 11,
    grip: 7.5, driftGrip: 1.7, grassGrip: 4.2, grassSpeed: 23,
    gravity: 24, hills: 0.7,
  } },
  // You can't pick this one until you've won it (see duel.js). Electric, weighs nothing, grips like glue, and far too fast
  ecolo: { name: "Ecolo-AV", build: buildEcolo, prize: true, sparks: { back: 0.8, long: 0.6, wide: 0.5 }, roll: 0.8, feel: {
    topSpeed: 58, brake: 46, reverse: 14, coast: 4, pedal: 8, turn: 3.5, calm: 36,
    cornering: 32, downforce: 1.1, brakeShare: 0.55, gasShare: 0.25, power: 0.5, kick: 0.3, slideGrip: 3.4, maxAngle: 0.6, carry: 0.92, awd: 0.3,
    weight: 0.14, clearance: 0.06, spring: 110, damper: 12,
    grip: 9, driftGrip: 1.9, grassGrip: 6, grassSpeed: 40, gravity: 24, hills: 0.5,
  } },
};
/** The time on Akina that gets the mystery driver's attention, in seconds. It's also exactly how fast they'll be when they race you. Kept easy enough that most people get there in a few tries: 2:05 is possible in the AE86. */
export const TO_BEAT = { ae86: 150, rx7: 150, fc: 150, sil80: 150, gtr: 150, devilz: 150, gt86: 150, gt86early: 150, pajero: 180, psport: 180, altima: 180, kei: 190, f1: 120 };
// The prize only lasts for this visit. Close the tab and it goes back to its owner, so you have to win it again next time
const WON = "won-ecolo"; let mine = false; try { mine = sessionStorage.getItem(WON) === "1"; localStorage.removeItem(WON); } catch {}
export const unlocked = () => mine, unlock = () => { mine = true; try { sessionStorage.setItem(WON, "1"); } catch {} };
/** The cars you can choose. */
export const garage = () => Object.keys(CARS).filter(id => !CARS[id].versionOf && (!CARS[id].prize || unlocked()));
/** Some cars come in two versions, which share one place in the garage. base: which car it is. versions: all of them, the usual one first. */
export const base = id => CARS[id]?.versionOf ?? id, versions = id => Object.keys(CARS).filter(k => base(k) === base(id));
for (const c of Object.values(CARS)) {
  const f = c.feel; f.awd ??= 0;                                         // how much the front wheels help: 0 = rear-wheel drive
  f.fade ??= 0.45;                                                       // how much of its shove the back loses at speed. Lower = the gas can still break the tail loose in a fast corner
  f.keep ??= 0;                                                          // spinning wheels let the engine rev up to where it's strong: how much harder it pulls in a slide
}
export const FEEL = { ...CARS.ae86.feel };   // the car being driven right now
export const BOX = { manual: false, drive: DRIVE.ae86 };                  // manual = you change gear yourself
const built = {};                            // each car is made once, then reused
export function chooseCar(id) { for (const k in FEEL) delete FEEL[k]; Object.assign(FEEL, CARS[id].feel, AKINA ? CARS[id].akina : null);       // empty it first, or settings only one car has (the GT-R's plough) stick to the next one
  BOX.drive = DRIVE[id]; return built[id] ??= CARS[id].build(); }
/** Puts the car in a sensible gear for the speed it's doing, for example after changing car. */
export function fitGear(s) { s.gear = 0; s.shift = 0; s.neutral = false; const kmh = Math.abs(s.speed) * KMH; while (s.gear < BOX.drive.gears.length - 1 && kmh > BOX.drive.up[s.gear]) s.gear++; }
/** Change gear by hand: 1 = up, -1 = down. Says why if it can't. */
export function shiftGear(s, way) {
  if (s.neutral) { if (way < 0) return "lowest"; if (BOX.drive.rpm(0, Math.max(0, s.speed) * KMH) > BOX.drive.redline) return "too fast"; s.neutral = false; s.gear = 0; s.shift = BOX.drive.shift * 0.6; return "ok"; }
  if (way < 0 && s.gear === 0) { s.neutral = true; return "ok"; }                  // below first is neutral: the engine isn't connected to the wheels, so you can rev it
  const d = BOX.drive, next = s.gear + way; if (next < 0) return "lowest"; if (next >= d.gears.length) return "highest";
  if (way < 0 && d.rpm(next, Math.max(0, s.speed) * KMH) > d.redline) return "too fast"; s.gear = next; s.shift = d.shift * (way > 0 ? 1 : 0.6); return "ok";      // going down too early would over-rev the engine, so it's refused
}

// The bodywork's paint is a picture shone onto the car from each side: the top half for the left side, the bottom half for the right
const PAINT = { long: 6.4, high: 1.6, px: 320 };
function paintFromTheSide(g) {
  const p = g.attributes.position, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i += 3) { const left = p.getX(i) + p.getX(i + 1) + p.getX(i + 2) >= 0; for (let k = i; k < i + 3; k++) { uv[k * 2] = 0.5 + (left ? -1 : 1) * p.getZ(k) / PAINT.long; uv[k * 2 + 1] = (left ? 0.5 : 0) + Math.max(0.002, Math.min(0.498, p.getY(k) / PAINT.high / 2)); } }
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
}
function paintJob() {
  const c = document.createElement("canvas"), { long, high, px } = PAINT; c.width = long * px; c.height = high * px * 2; const g = c.getContext("2d");
  for (const left of [true, false]) {
    const X = z => (left ? long / 2 - z : z + long / 2) * px, Y = y => (left ? high - y : 2 * high - y) * px, shape = (color, points) => { g.fillStyle = color; g.beginPath(); for (const [z, y] of points) g.lineTo(X(z), Y(y)); g.fill(); };
    shape("#d3121d", [[-3.2, 0], [-3.2, 1.6], [3.2, 1.6], [3.2, 0]]);
    shape("#14161b", [[1.75, 0], [1.5, 0.3], [0.75, 0.44], [0.3, 0.3], [-0.6, 0.17], [-1.6, 0.13], [-1.6, 0]]);                     // black along the bottom
    shape("#f3f1ec", [[-0.16, 1.2], [-0.6, 1.2], [-0.98, 0.58], [-0.96, 0.5], [-0.46, 0.52]]);                                   // the white panel behind the air intake
    shape("#f3f1ec", [[-0.05, 1.2], [-0.08, 1.2], [-0.4, 0.5], [-0.37, 0.5]]);                                                   // and a thin line in front of it
    shape("#f3f1ec", [[2.95, 0.235], [1.35, 0.5], [1.35, 0.485], [2.95, 0.222]]);
    g.fillStyle = "#f3f1ec"; g.font = `italic 800 ${0.2 * px}px "Segoe UI", system-ui, sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("44", X(-1.2), Y(0.56));
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

/** An F1 car in the style of 2025, built from scratch by looking at photos. No logos. +z is the front, +x is the car's left, 1 unit = 1 metre before scaling. */
function buildF1() {
  const car = new THREE.Group(), body = new THREE.Group(); car.add(body);
  const M = (color, e) => new THREE.MeshStandardMaterial({ color, roughness: 0.32, envMapIntensity: 1.5, side: THREE.DoubleSide, ...e });
  const paint = M("#ffffff", { map: paintJob() }), red = M("#d3121d"), white = M("#f3f1ec"), carbon = M("#14161b", { roughness: 0.42 }), rubber = M("#191a1e", { roughness: 0.92 }), metal = M("#7d828d", { roughness: 0.35, metalness: 0.7 }), visor = M("#10141c", { roughness: 0.05, metalness: 0.6 }), yellow = M("#ffd400", { roughness: 0.4 });
  paint.userData.wrap = paintFromTheSide;
  const shop = workshop(), box = (w, h, d, x, y, z, m, rx = 0, ry = 0, rz = 0) => shop.add(new THREE.BoxGeometry(w, h, d), m, x, y, z, rx, ry, rz), both = f => { f(1); f(-1); }, ease = v => v * v * (3 - 2 * v);
  const rod = (a, b, r, m) => { const p = new THREE.Vector3(...a), q = new THREE.Vector3(...b), d = q.clone().sub(p), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())); shop.add(new THREE.CylinderGeometry(r, r, d.length(), 6), m, ...p.add(q).multiplyScalar(0.5).toArray(), e.x, e.y, e.z); };

  // floor: low and wide, cut away at the front and pinched in before the back wheels, with a raised lip along the edge
  const plan = [[1.3, 0.3], [1.22, 0.56], [1.05, 0.7], [0.75, 0.74], [0.4, 0.7], [0.05, 0.71], [-0.3, 0.76], [-0.75, 0.78], [-1.02, 0.72], [-1.2, 0.58], [-1.4, 0.46], [-2.0, 0.42]];
  shop.add(new THREE.ExtrudeGeometry(new THREE.Shape([...plan.map(([z, x]) => new THREE.Vector2(x, z)), ...[...plan].reverse().map(([z, x]) => new THREE.Vector2(-x, z))]), { depth: 0.035, bevelEnabled: false }).rotateX(Math.PI / 2), carbon, 0, 0.1, 0);
  const edge = u => { const f = u * (plan.length - 1), i = Math.min(plan.length - 2, Math.floor(f)), k = f - i; return [plan[i][0] + (plan[i + 1][0] - plan[i][0]) * k, plan[i][1] + (plan[i + 1][1] - plan[i][1]) * k]; };
  both(s => { shop.add(panel((u, v) => { const [z, x] = edge(0.17 + u * 0.62); return [s * (x - 0.07 + v * 0.1), 0.1 + 0.075 * Math.sin(v * 1.5) * (0.6 + 0.4 * Math.sin(u * 9)), z]; }, 26, 3), carbon);
    for (let k = 0; k < 4; k++) shop.add(panel((u, v) => [s * (0.3 + k * 0.11 + u * u * 0.08), 0.07 + v * (0.2 - k * 0.025) * (0.5 + 0.5 * u), 1.32 - u * 0.4 - k * 0.03], 6, 2), carbon); });       // the fences that feed air under the floor
  // nose and cockpit in one long shape, then the engine cover sweeping down to the gearbox
  shop.add(loft([[3.04, 0.08, 0.17, 0.235], [2.95, 0.11, 0.165, 0.265], [2.6, 0.135, 0.19, 0.36], [2.1, 0.16, 0.23, 0.48], [1.6, 0.2, 0.2, 0.57], [1.15, 0.27, 0.12, 0.65], [0.75, 0.33, 0.1, 0.7], [0.3, 0.35, 0.1, 0.72], [-0.15, 0.33, 0.1, 0.72]], 2.8, 22), paint);
  shop.add(loft([[0.1, 0.12, 0.7, 0.99], [0, 0.15, 0.6, 1.02], [-0.25, 0.19, 0.48, 1.0], [-0.6, 0.2, 0.38, 0.9], [-1.0, 0.16, 0.3, 0.76], [-1.45, 0.1, 0.26, 0.6], [-1.95, 0.05, 0.25, 0.42]], 2.2, 22), paint);
  shop.add(loft([[0.112, 0.085, 0.8, 0.97], [0.1, 0.085, 0.8, 0.97]], 2.4), carbon);
  shop.add(new THREE.ExtrudeGeometry(new THREE.Shape([[-0.25, 0.9], [-0.25, 1.0], [-0.7, 0.93], [-1.5, 0.75], [-1.62, 0.5], [-1.2, 0.5]].map(([z, y]) => new THREE.Vector2(z, y))), { depth: 0.016, bevelEnabled: false }).rotateY(-Math.PI / 2), paint, 0.008, 0, 0);       // the fin
  // sidepods: a wide top with a deep cut underneath, sloping down to the back
  both(s => {
    shop.add(loft([[0.7, 0.19, 0.47, 0.63, s * 0.5], [0.55, 0.23, 0.43, 0.655, s * 0.5], [0.2, 0.265, 0.34, 0.65, s * 0.485], [-0.25, 0.27, 0.25, 0.59, s * 0.465], [-0.7, 0.235, 0.17, 0.46, s * 0.42], [-1.1, 0.16, 0.12, 0.31, s * 0.35], [-1.45, 0.07, 0.1, 0.18, s * 0.27]], 3, 22), red);
    shop.add(loft([[0.712, 0.155, 0.505, 0.605, s * 0.505], [0.7, 0.155, 0.505, 0.605, s * 0.505]], 3.4), visor); shop.add(loft([[0.8, 0.1, 0.1, 0.42, s * 0.3], [0.2, 0.2, 0.09, 0.42, s * 0.33], [-0.9, 0.14, 0.09, 0.3, s * 0.28]], 3), carbon);
  });
  // cockpit: opening, headrest, driver and halo
  shop.add(loft([[1.0, 0.13, 0.66, 0.692], [0.7, 0.21, 0.66, 0.722], [0.2, 0.21, 0.66, 0.735]]), carbon); both(s => box(0.08, 0.12, 0.5, s * 0.235, 0.73, 0.32, carbon, 0, s * -0.05));
  shop.add(new THREE.SphereGeometry(0.135, 22, 16), yellow, 0, 0.82, 0.37); shop.add(new THREE.SphereGeometry(0.138, 20, 8, Math.PI * 0.12, Math.PI * 0.76, 1.15, 0.5), visor, 0, 0.82, 0.37); shop.add(new THREE.TorusGeometry(0.085, 0.015, 6, 16), carbon, 0, 0.75, 0.68, -0.5);
  const hoop = new THREE.CatmullRomCurve3([[-0.27, 0.74, -0.02], [-0.275, 0.87, 0.14], [-0.25, 0.92, 0.42], [-0.15, 0.905, 0.76], [0, 0.89, 0.87], [0.15, 0.905, 0.76], [0.25, 0.92, 0.42], [0.275, 0.87, 0.14], [0.27, 0.74, -0.02]].map(p => new THREE.Vector3(...p))); shop.add(new THREE.TubeGeometry(hoop, 36, 0.028, 8), red); rod([0, 0.88, 0.86], [0, 0.64, 1.06], 0.022, red);
  both(s => { shop.add(loft([[0.98, 0.075, 0.755, 0.815, s * 0.47], [0.9, 0.09, 0.75, 0.82, s * 0.47]]), red); rod([s * 0.27, 0.66, 0.9], [s * 0.42, 0.76, 0.94], 0.01, carbon); }); box(0.16, 0.03, 0.07, 0, 1.065, -0.02, yellow); box(0.03, 0.05, 0.05, 0, 1.035, -0.02, carbon);

  // front wing: four curved layers that sweep up into the nose in the middle and into the end plates at the sides
  [[carbon, 0.27], [carbon, 0.16], [white, 0.15], [red, 0.13]].forEach(([m, chord], n) => both(s => shop.add(panel((u, v) => {
    const x = 0.05 + u * 0.862, rise = 0.1 * (1 - ease(Math.min(1, u * 2.6))) * (1 + n * 0.12) + 0.05 * u ** 6 * (n + 1), back = [0, 0.24, 0.38, 0.51][n];
    return [s * x, 0.075 + n * 0.042 + rise + v * chord * (0.1 + n * 0.17) + 0.02 * Math.sin(v * 3.1), 3.08 - 0.3 * u ** 1.6 - back - v * chord]; }, 18, 4), m)));
  both(s => { shop.add(panel((u, v) => [s * (0.9 + 0.02 * Math.sin(u * 2.6) + 0.02 * v), 0.055 + v * (0.12 + 0.2 * ease(u)), 2.82 - u * 0.66], 12, 3), red); shop.add(panel((u, v) => [s * (0.87 + v * 0.09), 0.055, 2.82 - u * 0.66], 8, 1), carbon); });
  // little wings that curve over the front tyres
  both(s => { shop.add(panel((u, v) => { const a = 0.75 + u * 1.5; return [s * (0.6 + v * 0.1), 0.36 + Math.sin(a) * 0.41, 1.75 - Math.cos(a) * 0.41]; }, 14, 1), carbon); shop.add(panel((u, v) => { const a = 0.75 + u * 1.5, r = 0.41 - 0.16 * v * Math.sin(u * Math.PI); return [s * 0.6, 0.36 + Math.sin(a) * r, 1.75 - Math.cos(a) * r]; }, 14, 2), carbon); });

  // rear wing: one continuous sheet. The flat top bends smoothly down into the sides, with no corners
  const across = u => { const side = 0.3, bend = 0.26, flat = 0.36, d = Math.abs(u) * (side + bend + flat), r = 0.165; let x, y; if (d < flat) { x = d; y = 0; } else if (d < flat + bend) { const a = (d - flat) / bend * Math.PI / 2; x = flat + Math.sin(a) * r; y = -(1 - Math.cos(a)) * r; } else { x = flat + r - 0.03 * ((d - flat - bend) / side); y = -r - (d - flat - bend) * 1.35; } return [Math.sign(u) * x, y]; };
  const wing = (u0, u1, z0, z1, y0, y1, m, n = 22) => shop.add(panel((u, v) => { const q = u0 + (u1 - u0) * u, [x, y] = across(q), mid = 1 - Math.min(1, Math.abs(q) / 0.5) ** 2; return [x, 0.93 + y + (y0 + (y1 - y0) * v) - 0.045 * mid * (1 - v), z0 + (z1 - z0) * v]; }, n, 4), m);
  wing(-0.62, 0.62, -1.68, -1.95, -0.05, 0.0, white, 30); wing(-0.6, 0.6, -1.97, -2.16, 0.02, 0.12, white, 30); for (const s of [1, -1]) wing(s * 0.6, s, -1.62, -2.24, -0.04, 0.05, carbon, 16);
  shop.add(panel((u, v) => [(u - 0.5) * 0.92, 0.42 + v * 0.05 + 0.03 * Math.cos((u - 0.5) * 3), -1.75 - v * 0.2], 12, 2), carbon); shop.add(panel((u, v) => [(u - 0.5) * 0.92, 0.49 + v * 0.07 + 0.03 * Math.cos((u - 0.5) * 3), -1.9 - v * 0.14], 12, 2), carbon); both(s => rod([s * 0.06, 0.42, -1.75], [s * 0.06, 0.86, -1.72], 0.018, carbon));
  shop.add(panel((u, v) => [(u - 0.5) * (0.9 + 0.12 * v), 0.07 + 0.26 * ease(v), -1.4 - v * 0.72], 8, 6), carbon); for (const x of [-0.47, -0.24, 0.24, 0.47]) shop.add(panel((u, v) => [x * (1 + 0.1 * u), 0.06 + v * 0.26 * ease(u), -1.4 - u * 0.72], 8, 2), carbon);       // the ramp under the back
  // suspension arms and drive shafts
  both(s => { for (const [a, b] of [[[0.16, 0.5, 2.0], [0.7, 0.47, 1.78]], [[0.19, 0.52, 1.5], [0.7, 0.47, 1.72]], [[0.16, 0.26, 2.0], [0.7, 0.22, 1.78]], [[0.2, 0.24, 1.45], [0.7, 0.22, 1.72]], [[0.18, 0.5, 1.72], [0.7, 0.25, 1.75]], [[0.12, 0.5, -1.4], [0.66, 0.48, -1.72]], [[0.07, 0.48, -1.95], [0.66, 0.48, -1.78]], [[0.12, 0.27, -1.4], [0.66, 0.24, -1.72]], [[0.07, 0.27, -1.95], [0.66, 0.24, -1.78]]]) rod([a[0] * s, a[1], a[2]], [b[0] * s, b[1], b[2]], 0.017, carbon); rod([s * 0.08, 0.36, -1.75], [s * 0.68, 0.36, -1.75], 0.03, metal); });
  shop.finish(body);

  // number on the nose, facing up, and the light at the back
  { const c = document.createElement("canvas"); c.width = 128; c.height = 96; const q = c.getContext("2d"); q.font = "italic 800 92px 'Segoe UI', sans-serif"; q.textAlign = "center"; q.textBaseline = "middle"; q.fillStyle = "#f3f1ec"; q.fillText("44", 62, 52); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.165), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -4 })); m.position.set(0, 0.54, 1.84); m.rotation.set(-Math.PI / 2 + 0.18, 0, 0); body.add(m); }
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.17, 0.04), new THREE.MeshBasicMaterial({ color: "#5a1016" })); tail.position.set(0, 0.4, -2.18); body.add(tail); for (const s of [-1, 1]) { const strip = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.22, 0.02), tail.material); strip.position.set(s * 0.51, 0.66, -2.235); body.add(strip); }

  // wheels: low-profile tyres on big rims with smooth red covers
  const wheels = [];
  for (const [x, z, wide] of [[-1, 1.75, 0.3], [1, 1.75, 0.3], [-1, -1.75, 0.39], [1, -1.75, 0.39]]) {
    const pivot = new THREE.Group(), roll = new THREE.Group(), R = 0.36, w = wide / 2; pivot.position.set(x * (0.98 - w), R, z); pivot.add(roll); car.add(pivot);
    const parts = workshop(), profile = [[0.245, -w + 0.01], [0.31, -w], [0.345, -w + 0.03], [R, -w + 0.075], [R, w - 0.075], [0.345, w - 0.03], [0.31, w], [0.245, w - 0.01]].map(p => new THREE.Vector2(...p));
    parts.add(new THREE.LatheGeometry(profile, 30), rubber, 0, 0, 0, 0, 0, Math.PI / 2);
    const cover = [[0.07, 0.03], [0.12, 0.028], [0.2, 0.012], [0.232, -0.012]].map(p => new THREE.Vector2(...p)); parts.add(new THREE.LatheGeometry(cover, 30), red, x * (w - 0.015), 0, 0, 0, 0, -x * Math.PI / 2); parts.add(new THREE.CircleGeometry(0.246, 30), carbon, x * (w - 0.032), 0, 0, 0, x * Math.PI / 2, 0); parts.add(new THREE.CircleGeometry(0.24, 24), carbon, -x * (w - 0.03), 0, 0, 0, -x * Math.PI / 2, 0);
    parts.add(new THREE.CylinderGeometry(0.075, 0.075, 0.03, 16), carbon, x * (w + 0.005), 0, 0, 0, 0, Math.PI / 2); parts.add(new THREE.CylinderGeometry(0.028, 0.028, 0.05, 10), yellow, x * (w + 0.005), 0, 0, 0, 0, Math.PI / 2);
    for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2; parts.add(new THREE.CylinderGeometry(0.013, 0.013, 0.012, 8), carbon, x * (w + 0.004), Math.sin(a) * 0.16, Math.cos(a) * 0.16, 0, 0, Math.PI / 2); }       // small bolts, so you can see it turning
    parts.add(new THREE.RingGeometry(0.29, 0.31, 36), yellow, x * (w + 0.004), 0, 0, 0, x * Math.PI / 2, 0); parts.finish(roll); wheels.push({ pivot, roll, front: z > 0 });
  }
  for (const part of body.children) part.position.y -= 0.012;            // real ones run as low as they dare
  car.scale.setScalar(1.2);
  return { car, body, wheels, tail };
}

/** How fast the engine is spinning, for the sound and the gauges. g remembers it between frames. */
export function gearbox(g, s, gas, spin, replaying, dt) {
  const d = BOX.drive, kmh = Math.abs(s.speed) * KMH; if (replaying) g.gear = autoGear(d, Math.min(g.gear, d.gears.length - 1), kmh); else g.gear = Math.min(s.gear, d.gears.length - 1); g.wait = s.shift;      // never a gear this car doesn't have, even if the car was swapped a moment ago
  if (!Number.isFinite(g.rpm)) g.rpm = d.idle;                            // one bad number would otherwise stay in here for good
  if (s.neutral && !replaying) { g.cut = gas > 0.3 && g.rpm > d.redline * 0.955 ? 0.07 : Math.max(0, (g.cut ?? 0) - dt); const free = g.cut > 0 ? d.redline * 0.72 : d.idle + (d.redline * 1.01 - d.idle) * Math.min(1, gas); g.rpm += (free - g.rpm) * (1 - Math.exp(-dt * (free > g.rpm ? 6.5 : 3))); return g; }      // revving freely: up fast, down slower, and it bounces off the limiter
  let want = Math.max(d.idle, d.rpm(s.speed < -0.5 ? 0 : g.gear, kmh)); if (g.gear === 0) want = Math.max(want, d.idle + (d.redline * 0.45 - d.idle) * Math.min(1, gas) * (kmh < 30 ? 1 : 0)); want = Math.min(want + (d.redline - d.idle) * 0.18 * spin, d.redline * 1.02);
  if (BOX.manual && !replaying && gas > 0.3 && want >= d.redline * 0.985) { g.cut = ((g.cut ?? 0) + dt) % 0.09; want = d.redline * (g.cut < 0.045 ? 1 : 0.955); }          // bouncing off the limiter
  g.rpm += (want - g.rpm) * (1 - Math.exp(-dt * 16)); return g;
}

export const newState = () => ({ x: 0, y: 0, z: 0, h: 0, vx: 0, vz: 0, vy: 0, rise: 0, air: false, speed: 0, slide: 0, steer: 0, gas: 0, brake: 0, onTrack: true, near: null, splash: false, squash: 0, squashV: 0, climb: null, scrape: 0, wall: 0, loose: 0, angle: 0, load: 0, inPit: false, gear: 0, shift: 0, plough: 0, foot: 0, neutral: false, hook: 0, hookSide: 0, hookWait: 0 });

export function placeOnTrack(s, i) {
  const p = pts[(i + N) % N];
  Object.assign(s, newState(), { x: p.x, y: groundHeight(p.x, p.z), z: p.z, h: Math.atan2(p.tx, p.tz) }); s.near = nearest(s.x, s.z);
}

/**
 * A spring between the wheels and the body. climb = how fast the road is lifting the car.
 * When that jumps suddenly (the bottom of Eau Rouge), the body wants to carry on down and squashes the spring.
 * Squash it further than the clearance and the floor hits the road: scrape goes from 0 to 1.
 */
function suspension(s, climb, F, dt) {
  const push = s.climb === null ? 0 : Math.max(-40, Math.min(40, (climb - s.climb) / dt)); s.climb = climb;
  s.squashV += (push - F.spring * s.squash - F.damper * s.squashV) * dt; s.squash += s.squashV * dt;
  s.scrape = Math.max(0, Math.min(1, (s.squash - F.clearance) / 0.06));
}

/**
 * The gutter run, straight out of Initial D. On Akina there's a drain along the edge of the road. Put your inside wheels in it while you turn into a bend
 * and the drain's wall does the work your tyres can't, so you can take the bend much faster. Go in far too fast and it throws you back out.
 * Returns how hard the bend is pulling while you're hooked (1 = as much as the drain can take), or 0 if you're not in it.
 */
const GUTTER = { wheel: 0.95, hold: 2.3, from: 7, line: HALF + 0.42 - 0.95 };      // wheel = how far out the wheels are, hold = how many times the tyres' grip it can take, line = where the car's middle runs
function gutter(s, input, fwd, F, dt) {
  const p = pts[s.near.i], off = (s.x - p.x) * p.tz - (s.z - p.z) * p.tx, bend = corner(s.near.i), side = Math.sign(bend), out = off * side + GUTTER.wheel; s.hookWait = Math.max(0, s.hookWait - dt);
  const wheelIn = out > HALF - 0.05 && out < HALF + 1, along = Math.cos(s.h - Math.atan2(p.tx, p.tz)), way = Math.sign(along), turning = s.steer * side * way;
  if (!s.hook) { if (!(wheelIn && Math.abs(bend) > 0.018 && Math.abs(along) > 0.86 && turning > 0.25 && fwd > GUTTER.from && !input.drift && !s.hookWait)) return 0; s.hookSide = side; }
  if (s.hookSide !== side || Math.abs(bend) < 0.011 || turning < -0.3 || input.drift || fwd < GUTTER.from * 0.8 || out < HALF - 0.5 || out > HALF + 1.3) { s.hook = 0; s.hookWait = 0.5; return 0; }
  const inner = Math.abs(bend) / Math.max(0.3, 1 - Math.abs(bend) * Math.abs(off)), pull = fwd * fwd * inner / (F.cornering * (1 + F.downforce * Math.min(1, fwd / F.topSpeed) ** 2) * GUTTER.hold);
  if (pull > 1.15) { s.hook = 0; s.hookWait = 1.1; s.loose = 0.85; return 0; }                       // too fast: the wheels jump out
  s.hook = Math.min(1, s.hook + dt * 7); const road = Math.atan2(p.tx * way, p.tz * way), aim = Math.max(-0.24, Math.min(0.24, (side * GUTTER.line - off) * 1.1)) * way, wrong = Math.atan2(Math.sin(road + aim - s.h), Math.cos(road + aim - s.h));
  s.h += (side * way * inner * fwd + wrong * 7) * s.hook * dt; return Math.max(0.01, pull);
}

/** One small physics step. input: {gas, brake, left, right, drift} as 0..1 */
export function step(s, input, dt) {
  const F = FEEL, sin = Math.sin(s.h), cos = Math.cos(s.h); s.gear = Math.min(s.gear, BOX.drive.gears.length - 1);      // the last car may have had more gears than this one
  let fwd = s.vx * sin + s.vz * cos, side = s.vx * cos - s.vz * sin;
  s.near = nearest(s.x, s.z); s.onTrack = s.near.dist < HALF + 1.3;
  s.inPit = !s.onTrack && pitGap(s.x, s.z) < 0; if (s.inPit) s.onTrack = true;          // the pit lane is tarmac too, but with a speed limit
  s.steer += ((input.left - input.right) - s.steer) * Math.min(1, dt * 9);

  s.gas += (input.gas - s.gas) * Math.min(1, dt * F.pedal * (input.gas ? 0.7 : 3));
  s.brake += (input.brake - s.brake) * Math.min(1, dt * F.pedal * (input.brake ? 1 : 3));     // you squeeze a brake, you don't switch it on
  // Weight shift. Braking tips the car onto its front wheels: load goes from 0 (level) to 1 (nose down).
  // It drains away slowly, so the back is still light for a moment after you let go of the brake.
  const tip = input.brake && fwd > 3 ? s.brake : 0; s.load += (tip - s.load) * Math.min(1, dt * (tip > s.load ? 9 : 2.5));
  if (!s.air) {
    const slope = slopes(s.x, s.z, s.h).fwd;
    suspension(s, slope * fwd, F, dt); if (s.scrape) fwd -= Math.sign(fwd) * Math.min(Math.abs(fwd), 5 * s.scrape * dt);
    fwd -= F.gravity * F.hills * slope * dt;   // slower uphill, faster downhill
    const limit = s.inPit ? PIT_LIMIT : s.onTrack ? Infinity : F.grassSpeed, d = BOX.drive, kmh = Math.max(0, fwd) * KMH;
    s.shift = Math.max(0, s.shift - dt);
    if (!BOX.manual) { const g = autoGear(d, s.gear, kmh); if (g > s.gear) s.shift = d.shift; s.gear = g; }
    if (!BOX.manual) s.neutral = input.drift > 0 && input.gas > 0 && Math.abs(fwd) < 1.2;             // automatic: standing still on the handbrake, the gas just revs the engine
    if (input.gas && !s.neutral) {
      let pull = fwd < 0 ? d.pull(0, 0) : d.pull(s.gear, kmh); if (s.shift > 0) pull = Math.min(pull, -0.4);                    // no push while the gears are changing
      if (pull > 0) pull *= (1 - 0.3 * s.loose * (1 - F.awd) + F.keep * s.loose * Math.min(1, Math.abs(s.angle) * 4)) * s.gas * (limit < 99 ? Math.max(0, 1 - (Math.max(0, fwd) / limit) ** 2) : 1);
      fwd += pull * 3.6 / KMH * PACE * dt;
    }
    if (input.brake) fwd = fwd > 0.5 ? Math.max(0, fwd - F.brake * (s.bite ?? 1) * s.brake * dt) : Math.max(-F.reverse, fwd - 16 * input.brake * dt);
    if (!input.gas && !input.brake) fwd -= Math.sign(fwd) * Math.min(Math.abs(fwd), F.coast * (BOX.manual ? 0.55 + 0.9 * Math.min(1.3, d.rpm(s.gear, kmh) / d.redline) : 1) * dt);       // by hand, a low gear slows you more
    if (BOX.manual && !s.neutral && kmh > d.gears[s.gear]) fwd -= (fwd - d.gears[s.gear] / KMH) * 3 * dt;                                     // the engine holds the car back at the redline, even downhill
    if (fwd > limit) fwd -= (fwd - limit) * 2.2 * dt;           // running wide costs you speed
    if (input.drift) fwd -= Math.sign(fwd) * Math.min(Math.abs(fwd), 7 * dt);
    // Steering. The keys ask for a turn; the tyres decide how much you get.
    // Turning at a given rate needs (speed x rate) of grip, so the faster you go, the less you can turn.
    // Braking and accelerating use the same grip, so what's left for turning shrinks (the "friction circle").
    const v = Math.abs(fwd), asked = F.turn * Math.min(1, v / 7) / (1 + Math.max(0, v - 8) / F.calm);
    const used = Math.min(0.95, Math.max(input.brake ? F.brakeShare * s.brake : 0, input.gas ? F.gasShare * s.gas : 0));
    const tyres = F.cornering * (1 + F.downforce * Math.min(1, v / F.topSpeed) ** 2) * (s.onTrack ? 1 : 0.55) * Math.sqrt(1 - used * used);
    let rate = Math.min(asked, tyres * (input.drift ? 1.8 : 1) / Math.max(v, 1));
    // A heavy nose: go in too fast, or squeeze on too much power mid-corner, and the front tyres slide wide. Ease off and it tucks back in.
    if (F.plough) {
      const ease = (a, b, x) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); }, rushed = Math.abs(s.steer) * Math.max(s.gas * ease(9, 17, v), 0.75 * ease(20, 30, v)) * (1 - Math.min(1, s.loose * 2.5));
      s.plough += (rushed - s.plough) * Math.min(1, dt * (rushed > s.plough ? 3.5 : 7)); s.foot += (s.gas - s.foot) * Math.min(1, dt * (s.gas > s.foot ? 6 : 1.8)); rate *= 1 - F.plough * s.plough;
    }
    if (F.rally) rate *= 1 + F.rally * s.loose;

    // Rear tyres. They hold the back in line AND take the power, so add the two up. Over 1 = they let go.
    const holding = Math.min(1, Math.abs(s.steer) * rate * v / (F.cornering * (1 + F.downforce * Math.min(1, v / F.topSpeed) ** 2)));
    const pushing = Math.max((F.plough ? 0 : F.power) * s.gas * (1 - F.fade * Math.min(1, v / F.topSpeed)), F.kick * s.brake * Math.min(1, holding * 3));      // less shove in the higher gears
    const rear = 1 - F.weight * s.load;                                                // grip the back has left once the weight has moved forwards
    const demand = Math.hypot(holding, pushing) / rear, sideways = Math.abs(s.angle) > 0.12;
    const hooked = AKINA && fwd > 0 ? gutter(s, input, fwd, F, dt) : 0;
    if (hooked) s.loose -= 6 * dt;
    else if (input.drift && v > 5) s.loose += 5 * dt;                                       // handbrake: let go right now
    else if (demand > 1 && v > 5) s.loose += (demand - 1) * 16 * dt;
    else if (F.rally && s.gas > 0.35 && Math.abs(s.steer) > 0.45 && v > 9 && !s.air && !(Math.abs(s.angle) > 0.08 && s.steer * s.angle > 0)) s.loose += (0.72 - s.loose) * 4.5 * dt;      // a four-wheel drift: starts by itself when you turn in on the gas, and stops when you steer the other way
    else if (F.plough && s.foot - s.gas > 0.3 && Math.abs(s.steer) > 0.5 && v > 11 && !s.air) s.loose += F.flick * (s.foot - s.gas) * dt;      // lifting off mid-corner throws the weight forwards and the tail comes round
    else s.loose -= (sideways && s.gas > 0.5 ? F.hold ?? 0.3 + 1.6 * F.awd : 2.4) * dt;                        // staying on the throttle keeps it sliding, lifting off lets it grip again
    s.loose = Math.max(0, Math.min(1, s.loose));

    // Turning the car. While it slides, the driven wheels also push the tail further round, until maxAngle.
    s.angle = Math.atan2(side, Math.max(Math.abs(fwd), 1));                            // drift angle: where we're going, compared to where we point
    const out = -Math.sign(side);                                                      // the way that makes the angle bigger
    let turn = s.steer * rate * (1 + 0.3 * s.loose) + out * s.loose * s.gas * (1 - 1.35 * F.awd) * Math.min(1, Math.abs(s.angle) * 4) * 0.4 * tyres / Math.max(v, 6);
    if (turn * out > 0) turn *= Math.max(0, Math.min(1, (F.maxAngle - Math.abs(s.angle)) / 0.25));
    if (!hooked) s.h += turn * Math.sign(fwd || 1) * dt;
    fwd -= Math.sign(fwd) * Math.min(v, 3 * holding ** 2 * dt);                        // cornering hard costs a little speed

    // Sideways grip: full when the tyres hold, much less when they slide, and never more than the tyres can give
    const full = s.onTrack ? F.grip : F.grassGrip, hold = full + ((input.drift ? F.driftGrip : Math.min(full, F.slideGrip)) - full) * s.loose;
    const before = side * side;
    side -= Math.sign(side) * Math.min(Math.abs(side) * (1 - Math.exp(-hold * dt)), F.cornering * (1 + F.downforce) * (s.onTrack ? 1.15 : 0.6) * dt);
    if (hooked) { side *= Math.exp(-16 * dt); fwd = Math.sqrt(fwd * fwd + Math.max(0, before - side * side)) - 0.9 * dt; }      // the drain holds the car, and scrapes a little speed off
    else if (s.onTrack && fwd > 2) fwd = Math.sqrt(fwd * fwd + (before - side * side) * (input.brake ? 0.2 : s.gas > 0.5 ? F.carry : 0.6));     // some of the sideways speed turns into forward speed, or every slide would kill it
  }
  // the car keeps its sideways momentum relative to its old heading, which is what makes it slide
  s.vx = fwd * sin + side * cos; s.vz = fwd * cos - side * sin;
  const ox = s.x, oz = s.z; s.x += s.vx * dt; s.z += s.vz * dt;

  // ramp and jumps
  let g = groundHeight(s.x, s.z);
  if (g - s.y > 0.6) { s.x = ox; s.z = oz; s.vx *= -0.3; s.vz *= -0.3; g = groundHeight(ox, oz); }
  if (s.air) { s.vy -= F.gravity * dt; s.y += s.vy * dt; if (s.y <= g) { s.y = g; s.air = false; s.squashV = -s.vy * 0.25; s.climb = null; s.vy = 0; s.rise = 0; } }
  else if (g < s.y - 0.2) { s.air = true; s.vy = Math.min(13, s.rise); }
  else { s.rise = Math.max(0, (g - s.y) / dt); s.y = g; }

  // walls and trees
  const R = 1.5;
  for (const o of solids) {
    let nx, nz, depth;
    if (o.r) { const dx = s.x - o.x, dz = s.z - o.z, d = Math.hypot(dx, dz); depth = o.r + R - d; if (depth <= 0) continue; nx = dx / (d || 1); nz = dz / (d || 1); }
    else {
      const c = Math.cos(o.a || 0), n = Math.sin(o.a || 0), wx = s.x - o.x, wz = s.z - o.z, dx = wx * c - wz * n, dz = wx * n + wz * c, qx = Math.max(-o.hw, Math.min(o.hw, dx)), qz = Math.max(-o.hd, Math.min(o.hd, dz)), ex = dx - qx, ez = dz - qz, d = Math.hypot(ex, ez);
      if (d > R) continue;
      if (d > 0.001) { nx = ex / d; nz = ez / d; depth = R - d; }
      else if (o.hw - Math.abs(dx) < o.hd - Math.abs(dz)) { nx = Math.sign(dx) || 1; nz = 0; depth = o.hw - Math.abs(dx) + R; }
      else { nx = 0; nz = Math.sign(dz) || 1; depth = o.hd - Math.abs(dz) + R; }
      [nx, nz] = [nx * c + nz * n, nz * c - nx * n];         // worked out in the box's own directions, so turn it back
    }
    s.x += nx * depth; s.z += nz * depth; const into = s.vx * nx + s.vz * nz;
    if (into < 0) { s.vx -= 1.35 * into * nx; s.vz -= 1.35 * into * nz; }
  }
  // barriers: put the car back inside, stop it going outwards, and scrub off a little speed
  const hit = wallHit(s.x, s.z, nearest(s.x, s.z), 1.3);
  s.wall *= Math.exp(-7 * dt);               // a hit keeps sparking for a moment
  if (hit) {
    s.wall = Math.min(1, Math.hypot(s.vx, s.vz) / 25); s.wallX = -hit.nx; s.wallZ = -hit.nz;
    s.x += hit.nx * hit.depth; s.z += hit.nz * hit.depth; const into = s.vx * hit.nx + s.vz * hit.nz;
    if (into < 0) { s.vx -= 1.25 * into * hit.nx; s.vz -= 1.25 * into * hit.nz; }
    const rub = Math.exp(-2.6 * dt); s.vx *= rub; s.vz *= rub;
  }
  // tyre stacks
  for (const p of props) {
    const m = p.mesh.position, dx = m.x - s.x, dz = m.z - s.z, d = Math.hypot(dx, dz);
    if (d < R + p.r && m.y < s.y + 2) {
      const v = Math.hypot(s.vx, s.vz), nx = dx / (d || 1), nz = dz / (d || 1); if (v < 0.5) continue;
      p.v.set(s.vx * 0.75 + nx * v * 0.45, 2 + v * 0.22, s.vz * 0.75 + nz * v * 0.45); p.spin.set(nz * v * 0.4, 0, -nx * v * 0.4); p.awake = true;
      m.x = s.x + nx * (R + p.r); m.z = s.z + nz * (R + p.r); s.vx *= 0.97; s.vz *= 0.97;
    }
    if (!p.awake) continue;
    p.v.y -= F.gravity * dt; m.addScaledVector(p.v, dt); p.mesh.rotation.x += p.spin.x * dt; p.mesh.rotation.z += p.spin.z * dt;
    const floor = groundHeight(m.x, m.z) + p.r * 0.9;
    if (m.y < floor) { m.y = floor; p.v.y = Math.abs(p.v.y) > 2 ? Math.abs(p.v.y) * 0.4 : 0; const k = Math.exp(-5 * dt); p.v.x *= k; p.v.z *= k; p.spin.multiplyScalar(k); if (p.v.lengthSq() < 0.05) p.awake = false; }
  }
  s.splash = Math.hypot(s.x, s.z) > EDGE;
  s.speed = s.vx * Math.sin(s.h) + s.vz * Math.cos(s.h); s.slide = s.vx * Math.cos(s.h) - s.vz * Math.sin(s.h);
}
