// The car: how it looks and how it drives. The numbers in CARS are the ones to play with.
import * as THREE from "three";
import { nearest, pts, HALF, N } from "./track.js";
import { solids, props, EDGE } from "./world.js";
import { groundHeight, slopes } from "./height.js";
import { wallHit } from "./walls.js";
import { pitGap, PIT_LIMIT } from "./pitlane.js";
import { bright } from "./look.js";

// Each car's character. Speeds are in units per second (1 unit = 7 km/h on the speedo).
export const CARS = {
  ae86: { name: "AE86 Trueno", build: buildHachiroku, gears: [55, 95, 138, 185, 250], idle: 1000, redline: 7800, feel: {   // gears = top speed of each one in km/h
    topSpeed: 33, accel: 8.5, brake: 19, reverse: 9, coast: 2.6,
    pedal: 5,                                // how quickly gas and brake build up. Lower = softer
    turn: 2.9, calm: 21,                     // turn = steering strength, calm = speed where it starts to stiffen up
    cornering: 15, downforce: 0,             // how hard the tyres can turn the car. downforce = extra at top speed
    brakeShare: 0.8, gasShare: 0.35,         // how much of that grip full brake or full throttle uses up
    power: 1.2, kick: 0.75,                 // how much rear grip full throttle / full brake uses up. Higher = the tail lets go sooner
    slideGrip: 2.0, maxAngle: 0.85,          // grip once it's sliding, and the biggest drift angle (0.75 = 43 degrees)
    weight: 0.35,                            // how much rear grip is lost when braking tips the weight onto the front wheels
    clearance: 0.085, spring: 100, damper: 11, // gap under the floor, how stiff the suspension is, how fast it settles
    carry: 0.85,                             // how much speed a slide keeps while you're on the throttle
    grip: 6.5, driftGrip: 1.15, grassGrip: 3, grassSpeed: 19,   // how fast a slide is caught
    gravity: 24, hills: 0.55,                // hills = how much slopes slow you down or speed you up
  } },
  f1: { name: "F1 car", build: buildF1, gears: [85, 125, 162, 198, 232, 262, 290, 330], idle: 4500, redline: 17500, feel: {
    topSpeed: 44, accel: 14, brake: 27, reverse: 12, coast: 4,
    pedal: 6, turn: 2.7, calm: 25,
    cornering: 20, downforce: 0.9, brakeShare: 0.75, gasShare: 0.55, power: 0.35, kick: 0.3, slideGrip: 3, maxAngle: 0.5, carry: 0.7,
    weight: 0.1, clearance: 0.06, spring: 100, damper: 11,
    grip: 7.5, driftGrip: 1.7, grassGrip: 4.2, grassSpeed: 23,
    gravity: 24, hills: 0.7,
  } },
};
export const FEEL = { ...CARS.ae86.feel };   // the car being driven right now
export function chooseCar(id) { Object.assign(FEEL, CARS[id].feel); return CARS[id].build(); }

/** Takumi's panda Trueno: 1 unit = 1 metre before the final scaling, +z is the front, +x is the car's left. */
function buildHachiroku() {
  const car = new THREE.Group(), body = new THREE.Group(); car.add(body);
  const M = (color, e) => new THREE.MeshStandardMaterial({ color, flatShading: true, side: THREE.DoubleSide, roughness: 0.3, envMapIntensity: 1.5, ...e })   // shiny paint;
  const white = M("#f6f5f1"), black = M("#17181c"), glass = M("#1a222c", { roughness: 0.06, metalness: 0.5 }), rubber = M("#17181c", { roughness: 0.9 }), grey = M("#8d9199"), trim = M("#24262c"), lens = new THREE.MeshBasicMaterial({ color: bright("#fff3c4", 4) }), amber = M("#ff9a2e");
  const put = (m, parent = body) => { m.castShadow = true; parent.add(m); return m; };
  const box = (w, h, l, x, y, z, m, parent) => { const b = put(new THREE.Mesh(new THREE.BoxGeometry(w, h, l), m), parent); b.position.set(x, y, z); return b; };
  // a side view, [z, y] points, pushed out sideways to the car's width
  const side = (points, width, m) => {
    const g = new THREE.ExtrudeGeometry(new THREE.Shape(points.map(p => new THREE.Vector2(...p))), { depth: width - 0.08, bevelThickness: 0.04, bevelSize: 0.035, bevelSegments: 1 });
    g.rotateY(-Math.PI / 2); g.translate((width - 0.08) / 2, 0, 0); return put(new THREE.Mesh(g, m));
  };
  side([[2.02, 0.5], [2.0, 0.7], [0.78, 0.84], [-1.72, 0.9], [-2.0, 0.86], [-2.03, 0.5]], 1.62, white);          // upper body
  side([[2.1, 0.24], [2.12, 0.5], [-2.1, 0.5], [-2.1, 0.26]], 1.66, black);                                       // the black half of the panda paint

  // cabin: a glass box that narrows towards the roof, with white pillars and roof on top
  const F0 = 0.8, F1 = 0.06, B0 = -1.78, B1 = -0.82, Y0 = 0.86, Y1 = 1.3, W0 = 0.73, W1 = 0.56;                    // front/back, low/high, half widths
  const P = [[W0, Y0, F0], [-W0, Y0, F0], [-W0, Y0, B0], [W0, Y0, B0], [W1, Y1, F1], [-W1, Y1, F1], [-W1, Y1, B1], [W1, Y1, B1]].map(p => new THREE.Vector3(...p));
  const faces = [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]], v = [];
  for (const [a, b, c, e] of faces) for (const i of [a, b, c, a, c, e]) v.push(...P[i].toArray());
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); put(new THREE.Mesh(g, glass));
  const strut = (a, b, w, m = white) => { const s = put(new THREE.Mesh(new THREE.BoxGeometry(w, 0.05, a.distanceTo(b)), m)); s.position.copy(a).lerp(b, 0.5); s.lookAt(b.clone()); return s; };
  // lookAt works in world space, and nothing has been moved yet, so these line up
  for (const [a, b, w] of [[0, 4, 0.07], [1, 5, 0.07], [3, 7, 0.17], [2, 6, 0.17], [0, 3, 0.05], [1, 2, 0.05]]) strut(P[a], P[b], w);
  for (const s of [1, -1]) strut(new THREE.Vector3(s * W0, Y0, -0.42), new THREE.Vector3(s * W1, Y1, -0.36), 0.08, trim);
  box(W1 * 2 + 0.08, 0.05, F1 - B1 + 0.1, 0, Y1 + 0.02, (F1 + B1) / 2, white);
  box(1.3, 0.04, 0.2, 0, 0.95, -1.95, black);                                                                    // little tail spoiler

  // front: pop-up lights (up, of course), grille, fogs, indicators
  for (const s of [1, -1]) {
    const pop = new THREE.Group(); pop.position.set(s * 0.55, 0.79, 1.72); pop.rotation.x = -0.05; body.add(pop);
    box(0.36, 0.19, 0.26, 0, 0.03, 0, white, pop); box(0.29, 0.13, 0.02, 0, 0.03, 0.135, lens, pop);
    box(0.22, 0.08, 0.03, s * 0.62, 0.58, 2.05, amber); box(0.2, 0.1, 0.03, s * 0.5, 0.36, 2.15, M("#ffe27a"));
    box(0.05, 0.11, 0.17, s * 0.89, 0.93, 0.5, black);                                                           // mirrors
  }
  box(0.8, 0.09, 0.03, 0, 0.6, 2.05, trim);

  // writing: the tofu shop on the driver's door (right-hand side), and the number plates
  const label = (w, h, px, draw) => {
    const c = document.createElement("canvas"); c.height = px; c.width = Math.round(px * w / h); const q = c.getContext("2d"); q.textAlign = "center"; q.textBaseline = "middle"; draw(q, c.width, px);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.6 })); body.add(m); return m;
  };
  const door = label(1.15, 0.17, 96, (q, w, h) => { q.fillStyle = "#17181c"; q.font = `700 ${h * 0.66}px "Yu Mincho", "MS Mincho", "Hiragino Mincho ProN", serif`; q.fillText("藤原とうふ店(自家用)", w / 2, h / 2, w - 8); });
  door.position.set(-0.86, 0.7, 0.02); door.rotation.y = -Math.PI / 2;
  for (const [z, turn] of [[2.17, 0], [-2.16, Math.PI]]) { const p = label(0.34, 0.17, 64, (q, w, h) => { q.fillStyle = "#f4f4ee"; q.fillRect(0, 0, w, h); q.fillStyle = "#1f6b3c"; q.font = `800 ${h * 0.6}px "Segoe UI", sans-serif`; q.fillText("13-954", w / 2, h / 2, w - 10); }); p.position.set(0, 0.42, z); p.rotation.y = turn; }

  // back: wide lights either side of a dark panel
  box(1.5, 0.2, 0.03, 0, 0.68, -2.06, trim);
  const glow = new THREE.MeshBasicMaterial({ color: "#5a1016" }); let tail;
  for (const s of [1, -1]) { tail = box(0.36, 0.14, 0.03, s * 0.52, 0.68, -2.08, glow); box(0.1, 0.14, 0.03, s * 0.28, 0.68, -2.08, amber); }
  const pipe = put(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.2, 10), grey)); pipe.rotation.x = Math.PI / 2; pipe.position.set(-0.5, 0.25, -2.12);

  // black 8-spoke wheels with a silver lip, under dark arches
  const wheels = [];
  for (const [x, z] of [[-1, 1.24], [1, 1.24], [-1, -1.18], [1, -1.18]]) {
    const arch = new THREE.Mesh(new THREE.CircleGeometry(0.4, 20, 0, Math.PI), M("#0c0d10")); arch.position.set(x * 0.852, 0.33, z); arch.rotation.y = x * Math.PI / 2; body.add(arch);
    const pivot = new THREE.Group(); pivot.position.set(x * 0.76, 0.32, z); car.add(pivot); const roll = new THREE.Group(); pivot.add(roll);
    const tyre = put(new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.24, 20), rubber), roll); tyre.rotation.z = Math.PI / 2;
    const lip = new THREE.Mesh(new THREE.RingGeometry(0.19, 0.225, 20), M("#c9ccd2")); lip.position.x = x * 0.123; lip.rotation.y = x * Math.PI / 2; roll.add(lip);
    for (let k = 0; k < 4; k++) { const spoke = box(0.02, 0.38, 0.045, x * 0.122, 0, 0, grey, roll); spoke.rotation.x = k * Math.PI / 4; }
    wheels.push({ pivot, roll, front: z > 0 });
  }
  car.scale.setScalar(1.25);
  return { car, body, wheels, tail };
}

function buildF1() {
  const car = new THREE.Group(), body = new THREE.Group(); car.add(body);
  const M = (color, e) => new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.3, envMapIntensity: 1.5, ...e });
  const red = M("#e1263c"), dark = M("#1b1d24"), white = M("#f4efe6"), teal = M("#3ec4bc"), rubber = M("#1b1d24", { roughness: 0.9 });
  const add = (w, h, d, x, y, z, m) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = true; body.add(b); return b; };
  add(1.7, 0.18, 4.2, 0, 0.36, -0.1, dark);  // floor
  add(0.95, 0.6, 3.0, 0, 0.72, -0.5, red);   // body
  add(0.6, 0.4, 1.9, 0, 0.62, 1.7, red);     // nose
  for (const s of [-1, 1]) add(0.5, 0.45, 1.8, s * 0.65, 0.66, -0.6, red);
  add(2.2, 0.1, 0.55, 0, 0.4, 2.6, white); for (const s of [-1, 1]) add(0.08, 0.35, 0.6, s * 1.1, 0.5, 2.6, teal);
  add(1.9, 0.12, 0.5, 0, 1.45, -2.1, white); for (const s of [-1, 1]) add(0.08, 0.75, 0.6, s * 0.95, 1.15, -2.1, teal);
  add(0.4, 0.55, 1.1, 0, 1.15, -1.1, red);
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.29, 12, 10), M("#ffd166")); helmet.position.set(0, 1.18, 0.05); body.add(helmet);
  add(0.08, 0.35, 0.08, 0, 1.18, 0.75, dark); for (const s of [-1, 1]) add(0.08, 0.08, 1.2, s * 0.34, 1.42, 0.2, dark); add(0.76, 0.08, 0.08, 0, 1.42, 0.78, dark);
  const tail = add(0.4, 0.2, 0.08, 0, 0.75, -2.42, new THREE.MeshBasicMaterial({ color: "#5a1016" }));
  const wheels = [];
  for (const [x, z] of [[-1, 1.55], [1, 1.55], [-1, -1.55], [1, -1.55]]) {
    const pivot = new THREE.Group(); pivot.position.set(x, 0.45, z); car.add(pivot);
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.5, 20), rubber); w.rotation.z = Math.PI / 2; w.castShadow = true;
    const roll = new THREE.Group(); roll.add(w); const hub = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.5, 0.12), white); roll.add(hub);
    pivot.add(roll); wheels.push({ pivot, roll, front: z > 0 });
  }
  car.scale.setScalar(1.15);
  return { car, body, wheels, tail };
}

/** Picks a gear and works out how fast the engine is spinning. It's only for the sound and the gear number. */
export function gearbox(g, car, kmh, spin, dt) {
  const { gears, idle, redline } = CARS[car]; g.gear = Math.min(g.gear, gears.length - 1); g.wait = Math.max(0, g.wait - dt);
  if (kmh > gears[g.gear] * 0.97 && g.gear < gears.length - 1) { g.gear++; g.wait = 0.11; }
  else if (g.gear > 0 && kmh < gears[g.gear - 1] * 0.8) g.gear--;
  const want = idle + (redline - idle) * Math.min(1.03, kmh / gears[g.gear] * 0.93 + spin * 0.18); g.rpm += (want - g.rpm) * (1 - Math.exp(-dt * 14)); return g;
}

export const newState = () => ({ x: 0, y: 0, z: 0, h: 0, vx: 0, vz: 0, vy: 0, rise: 0, air: false, speed: 0, slide: 0, steer: 0, gas: 0, brake: 0, onTrack: true, near: null, splash: false, squash: 0, squashV: 0, climb: null, scrape: 0, wall: 0, loose: 0, angle: 0, load: 0, inPit: false });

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

/** One small physics step. input: {gas, brake, left, right, drift} as 0..1 */
export function step(s, input, dt) {
  const F = FEEL, sin = Math.sin(s.h), cos = Math.cos(s.h);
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
    const top = s.inPit ? PIT_LIMIT : s.onTrack ? F.topSpeed : F.grassSpeed;
    if (input.gas) fwd += F.accel * (1 - 0.3 * s.loose) * s.gas * Math.max(0, 1 - (Math.max(0, fwd) / top) ** 2) * dt;
    if (input.brake) fwd = fwd > 0.5 ? Math.max(0, fwd - F.brake * s.brake * dt) : Math.max(-F.reverse, fwd - 16 * input.brake * dt);
    if (!input.gas && !input.brake) fwd -= Math.sign(fwd) * Math.min(Math.abs(fwd), F.coast * dt);
    if (fwd > top) fwd -= (fwd - top) * 2.2 * dt;           // running wide costs you speed
    if (input.drift) fwd -= Math.sign(fwd) * Math.min(Math.abs(fwd), 7 * dt);
    // Steering. The keys ask for a turn; the tyres decide how much you get.
    // Turning at a given rate needs (speed x rate) of grip, so the faster you go, the less you can turn.
    // Braking and accelerating use the same grip, so what's left for turning shrinks (the "friction circle").
    const v = Math.abs(fwd), asked = F.turn * Math.min(1, v / 7) / (1 + Math.max(0, v - 8) / F.calm);
    const used = Math.min(0.95, Math.max(input.brake ? F.brakeShare * s.brake : 0, input.gas ? F.gasShare * s.gas : 0));
    const tyres = F.cornering * (1 + F.downforce * (v / F.topSpeed) ** 2) * (s.onTrack ? 1 : 0.55) * Math.sqrt(1 - used * used);
    const rate = Math.min(asked, tyres * (input.drift ? 1.8 : 1) / Math.max(v, 1));

    // Rear tyres. They hold the back in line AND take the power, so add the two up. Over 1 = they let go.
    const holding = Math.min(1, Math.abs(s.steer) * rate * v / (F.cornering * (1 + F.downforce * (v / F.topSpeed) ** 2)));
    const pushing = Math.max(F.power * s.gas * (1 - 0.45 * Math.min(1, v / F.topSpeed)), F.kick * s.brake * Math.min(1, holding * 3));      // less shove in the higher gears
    const rear = 1 - F.weight * s.load;                                                // grip the back has left once the weight has moved forwards
    const demand = Math.hypot(holding, pushing) / rear, sideways = Math.abs(s.angle) > 0.12;
    if (input.drift && v > 5) s.loose += 5 * dt;                                       // handbrake: let go right now
    else if (demand > 1 && v > 5) s.loose += (demand - 1) * 16 * dt;
    else s.loose -= (sideways && s.gas > 0.5 ? 0.3 : 2.4) * dt;                        // staying on the throttle keeps it sliding, lifting off lets it grip again
    s.loose = Math.max(0, Math.min(1, s.loose));

    // Turning the car. While it slides, the driven wheels also push the tail further round, until maxAngle.
    s.angle = Math.atan2(side, Math.max(Math.abs(fwd), 1));                            // drift angle: where we're going, compared to where we point
    const out = -Math.sign(side);                                                      // the way that makes the angle bigger
    let turn = s.steer * rate * (1 + 0.3 * s.loose) + out * s.loose * s.gas * Math.min(1, Math.abs(s.angle) * 4) * 0.4 * tyres / Math.max(v, 6);
    if (turn * out > 0) turn *= Math.max(0, Math.min(1, (F.maxAngle - Math.abs(s.angle)) / 0.25));
    s.h += turn * Math.sign(fwd || 1) * dt;
    fwd -= Math.sign(fwd) * Math.min(v, 3 * holding ** 2 * dt);                        // cornering hard costs a little speed

    // Sideways grip: full when the tyres hold, much less when they slide, and never more than the tyres can give
    const full = s.onTrack ? F.grip : F.grassGrip, hold = full + ((input.drift ? F.driftGrip : Math.min(full, F.slideGrip)) - full) * s.loose;
    const before = side * side;
    side -= Math.sign(side) * Math.min(Math.abs(side) * (1 - Math.exp(-hold * dt)), F.cornering * (1 + F.downforce) * (s.onTrack ? 1.15 : 0.6) * dt);
    if (s.onTrack && fwd > 2) fwd = Math.sqrt(fwd * fwd + (before - side * side) * (input.brake ? 0.2 : s.gas > 0.5 ? F.carry : 0.6));     // some of the sideways speed turns into forward speed, or every slide would kill it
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
