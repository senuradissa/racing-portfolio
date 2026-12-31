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
  ae86: { name: "AE86 Trueno", build: buildHachiroku, sparks: { back: 1.1, long: 0.9, wide: 0.9 }, gears: [55, 95, 138, 185, 250], idle: 1000, redline: 7800, feel: {   // gears = top speed of each one in km/h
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
  f1: { name: "F1 car (2025 style)", build: buildF1, sparks: { back: 0.7, long: 1.5, wide: 0.55 }, gears: [85, 125, 162, 198, 232, 262, 290, 330], idle: 4500, redline: 17500, feel: {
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

/** A smooth shape stretched through a row of cross-sections: [z, half width, bottom, top, sideways]. How round it is depends on power. */
function loft(sections, power = 2.6, seg = 18) {
  const pos = [], index = [], ring = ([z, w, y0, y1, x = 0]) => { for (let k = 0; k <= seg; k++) { const a = k / seg * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), r = v => Math.sign(v) * Math.abs(v) ** (2 / power); pos.push(x + r(c) * w, (y0 + y1) / 2 + r(s) * (y1 - y0) / 2, z); } };
  sections.forEach(ring); const row = seg + 1;
  for (let r = 0; r < sections.length - 1; r++) for (let k = 0; k < seg; k++) { const a = r * row + k, b = a + row; index.push(a, b, a + 1, a + 1, b, b + 1); }
  for (const [r, flip] of [[0, false], [sections.length - 1, true]]) for (let k = 1; k < seg - 1; k++) { const a = r * row; flip ? index.push(a, a + k + 1, a + k) : index.push(a, a + k, a + k + 1); }      // close both ends
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(index); g.computeVertexNormals(); return g;
}
/** A thin curved panel. at(u, v) gives a point for u and v from 0 to 1. */
function panel(at, nu = 14, nv = 5) {
  const pos = [], index = []; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) pos.push(...at(i / nu, j / nv));
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + nv + 1; index.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(index); g.computeVertexNormals(); return g;
}
/** Collects lots of small parts and joins the ones with the same paint, so the graphics card has less to do. */
function workshop() {
  const jobs = new Map(), o = new THREE.Object3D();
  return {
    add(geometry, material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
      o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.updateMatrix(); const g = (geometry.index ? geometry.toNonIndexed() : geometry.clone()).applyMatrix4(o.matrix); if (!jobs.has(material)) jobs.set(material, []); jobs.get(material).push(g);
    },
    finish(parent) {
      for (const [material, list] of jobs) {
        const g = new THREE.BufferGeometry(); for (const name of ["position", "normal"]) { const all = new Float32Array(list.reduce((n, q) => n + q.attributes[name].array.length, 0)); let at = 0; for (const q of list) { all.set(q.attributes[name].array, at); at += q.attributes[name].array.length; } g.setAttribute(name, new THREE.BufferAttribute(all, 3)); }
        if (material.map) paintFromTheSide(g); const m = new THREE.Mesh(g, material); m.castShadow = true; parent.add(m);
      }
    },
  };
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
  car.scale.setScalar(1.2);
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
