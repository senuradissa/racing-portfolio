// The road: a curve, plus "where am I on it?" lookups used for grip, lap timing and the maps. Spa is a loop. Akina has a top and a bottom.
import * as THREE from "three";
import { SURFACE, worldPattern } from "./look.js";
import { AKINA } from "./maps.js";
import { ROAD } from "./akina.js";

// Spa-Francorchamps, traced from a map that is 1600 pixels wide. Each one is [across, down, height]: pixels in that picture,
// then metres above the lowest part of the lap (estimated). They are listed
// starting at the start line and going the way the cars go. Fewer points on the straights, more in the corners.
const SPA = [
  [297,722,50], [165,809,50], [95,856,51],                                       // start straight
  [52,884,52], [24,894,52], [3,883,51], [2,858,50], [22,822,48],                       // La Source
  [55,768,44], [105,690,37], [165,622,30], [240,547,25],                            // down the hill
  [288,500,22], [310,458,25], [340,422,36], [385,405,47], [425,396,56], [470,367,62],     // Eau Rouge and Raidillon
  [560,298,67], [640,245,71], [720,214,75], [915,143,84], [1110,67,94],                // Kemmel straight
  [1180,36,98], [1226,25,100], [1260,42,101], [1281,64,101], [1305,69,100], [1340,54,99], [1385,40,98], [1417,51,96],   // Les Combes
  [1480,122,88], [1545,195,82],
  [1573,232,80], [1570,270,78], [1538,290,75], [1506,274,72],                       // Bruxelles
  [1470,228,67], [1440,194,64], [1408,184,62], [1370,200,60],                       // turn 11
  [1270,240,55], [1170,267,50], [1070,292,45], [1030,320,42], [1014,375,38], [1020,435,34], [1045,480,31], [1095,512,28],   // Pouhon
  [1200,540,24], [1315,573,20], [1358,597,18], [1374,634,16], [1358,682,14], [1364,730,12], [1400,760,10],       // Campus
  [1500,808,6], [1534,842,4], [1530,880,3], [1495,935,1], [1465,968,0], [1420,983,0], [1360,974,1],       // Stavelot
  [1290,945,4], [1230,900,8], [1175,845,13], [1110,755,21], [1045,665,28],           // Courbe Paul Frere
  [975,625,33], [890,592,38], [810,578,41], [755,594,43],                           // Blanchimont
  [640,656,46], [560,680,48], [470,701,49],
  [428,709,50], [404,698,50], [398,674,50], [381,658,50], [355,674,50],                // Bus Stop chicane
];
const SCALE = 0.44, MIDDLE = [790, 505];    // world units per pixel, and the pixel that becomes (0, 0)
const HILLS = 0.4;                         // world units per metre of height. 0 = flat, 1 = mountains
/** Map pixel -> place in the world: move the middle to (0, 0), then shrink. */
export const toWorld = ([px, py]) => ({ x: (px - MIDDLE[0]) * SCALE, z: (py - MIDDLE[1]) * SCALE });
export const HALF = AKINA ? 5 : 6.5;         // half the track width
export const LOOP = !AKINA;                  // does the end join up with the start?

const curve = new THREE.CatmullRomCurve3(AKINA ? ROAD.map(([x, z, y]) => new THREE.Vector3(x, y, z)) : SPA.map(p => { const { x, z } = toWorld(p); return new THREE.Vector3(x, p[2] * HILLS, z); }), LOOP, "centripetal");
curve.arcLengthDivisions = LOOP ? 6000 : 9000;
export const LENGTH = curve.getLength();
export const N = LOOP ? 3000 : Math.round(LENGTH / 0.794 / 60) * 60;      // how many slices the track is cut into, each about 0.8 long
/** A slice number that's always on the road: round and round on a loop, stopping at the ends of an open road. */
export const wrap = LOOP ? i => ((i % N) + N) % N : i => Math.max(0, Math.min(N - 1, i));
/** The slices where the clock starts and stops. On a loop they're the same line. */
export const START = LOOP ? 0 : 84, FINISH = LOOP ? N : N - 140;
/** How far through the lap or the run a slice is, from 0 to 1. Below 0 = not started, 1 or more = finished. */
export const progress = i => (i - START) / (FINISH - START);
export const pts = Array.from({ length: N }, (_, i) => {
  const u = i / (LOOP ? N : N - 1), p = curve.getPointAt(u), t = curve.getTangentAt(u);
  const flat = Math.hypot(t.x, t.z);          // direction seen from above, so hills don't affect the steering maths
  return { x: p.x, y: p.y, z: p.z, tx: t.x / flat, tz: t.z / flat, bend: 0, slope: 0 };
});
const rough = pts.map(p => p.y);            // smooth the heights a little, then work out how steep each slice is
pts.forEach((p, i) => { let s = 0; for (let k = -12; k <= 12; k++) s += rough[wrap(i + k)]; p.y = s / 25; });
pts.forEach((p, i) => { p.slope = (pts[wrap(i + 3)].y - pts[wrap(i - 3)].y) / (6 * LENGTH / N); });
pts.forEach((p, i) => {                     // how sharply the track turns here (+ = left)
  const a = pts[wrap(i - 6)], b = pts[wrap(i + 6)];
  p.bend = (b.tx * a.tz - a.tx * b.tz) / (12 * LENGTH / N);
});

// Checking all 3000 slices is slow, so first check one in every 12, then look closely only at the stretches that could win.
const GROUP = 12, middles = [], reach = [];
for (let g = 0; g < N; g += GROUP) { const m = pts[g + GROUP / 2]; let r = 0; for (let i = g; i < g + GROUP; i++) r = Math.max(r, Math.hypot(pts[i].x - m.x, pts[i].z - m.z)); middles.push(m); reach.push(r); }
const far = new Float64Array(middles.length);
export function nearest(x, z) {
  let best = 0, d2 = Infinity, limit = Infinity;
  for (let g = 0; g < far.length; g++) { const dx = middles[g].x - x, dz = middles[g].z - z, d = Math.sqrt(dx * dx + dz * dz); far[g] = d - reach[g]; if (d < limit) limit = d; }
  for (let g = 0; g < far.length; g++) if (far[g] <= limit) for (let i = g * GROUP, end = i + GROUP; i < end; i++) {
    const dx = pts[i].x - x, dz = pts[i].z - z, d = dx * dx + dz * dz;
    if (d < d2) { d2 = d; best = i; }
  }
  return { i: best, t: best / N, dist: Math.sqrt(d2) };
}

/** Is this part of a proper corner? Averaged, so a tiny wiggle doesn't count. */
/** Is there a red and white kerb on this side of the track here? side: 1 = left, -1 = right. */
export const kerbAt = (i, side) => { if (AKINA) return false; const c = corner((i % N + N) % N); return Math.abs(c) > 0.017 && Math.sign(c) === side; };
export const corner = i => { let s = 0; for (let k = -10; k <= 10; k++) s += pts[wrap(i + k)].bend; return s / 21; };

/** A strip following the track between two sideways offsets, y above the road. colour(i) may return null to skip a piece, and an offset can be a function of i. */
export function ribbon(from, to, y, colour, material = SURFACE.paint) {
  const start = typeof from === "function" ? from : () => from, stop = typeof to === "function" ? to : () => to;
  const pos = [], col = [], nor = [], c = new THREE.Color();
  // sideways = (tz, -tx), which points left when looking along the track. Inside a tight corner, stop before the middle of the bend
  const v = (p, o) => { const most = Math.sign(o) === Math.sign(p.bend) ? Math.max(HALF + 1.3, 0.9 / (Math.abs(p.bend) + 1e-6)) : 1e9, k = Math.sign(o) * Math.min(Math.abs(o), most); return [p.x + p.tz * k, p.y + y, p.z - p.tx * k]; };
  const up = p => { const l = Math.hypot(1, p.slope); return [-p.slope * p.tx / l, 1 / l, -p.slope * p.tz / l]; };
  for (let i = 0; i < N; i++) {
    const hex = colour(i); if (hex === null || (!LOOP && i === N - 1)) continue;
    const a = pts[i], b = pts[(i + 1) % N], next = (i + 1) % N; c.set(hex);
    const [a0, a1] = [start(i), stop(i)].sort((p, q) => p - q), [b0, b1] = [start(next), stop(next)].sort((p, q) => p - q);      // smallest first keeps the faces pointing up
    const A = v(a, a0), B = v(a, a1), C = v(b, b0), D = v(b, b1), n = up(a), m = up(b);
    pos.push(...A, ...C, ...B, ...B, ...C, ...D); nor.push(...n, ...m, ...n, ...n, ...m, ...m);
    for (let k = 0; k < 6; k++) col.push(c.r, c.g, c.b);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  const m = new THREE.Mesh(worldPattern(g), material);
  m.receiveShadow = true;
  return m;
}
