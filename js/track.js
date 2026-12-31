// The circuit: a closed curve, plus "where am I on it?" lookups used for grip, lap timing and the maps.
import * as THREE from "three";

// Spa-Francorchamps, traced from a map that is 1600 pixels wide. Each pair is [across, down] in that picture,
// starting at the start line and going the way the cars go. Fewer points on the straights, more in the corners.
const SPA = [
  [297,722], [165,809], [95,856],                                       // start straight
  [52,884], [24,894], [3,883], [2,858], [22,822],                       // La Source
  [55,768], [105,690], [165,622], [240,547],                            // down the hill
  [288,500], [310,458], [340,422], [385,405], [425,396], [470,367],     // Eau Rouge and Raidillon
  [560,298], [640,245], [720,214], [915,143], [1110,67],                // Kemmel straight
  [1180,36], [1226,25], [1260,42], [1281,64], [1305,69], [1340,54], [1385,40], [1417,51],   // Les Combes
  [1480,122], [1545,195],
  [1573,232], [1570,270], [1538,290], [1506,274],                       // Bruxelles
  [1470,228], [1440,194], [1408,184], [1370,200],                       // turn 11
  [1270,240], [1170,267], [1070,292], [1030,320], [1014,375], [1020,435], [1045,480], [1095,512],   // Pouhon
  [1200,540], [1315,573], [1358,597], [1374,634], [1358,682], [1364,730], [1400,760],       // Campus
  [1500,808], [1534,842], [1530,880], [1495,935], [1465,968], [1420,983], [1360,974],       // Stavelot
  [1290,945], [1230,900], [1175,845], [1110,755], [1045,665],           // Courbe Paul Frere
  [975,625], [890,592], [810,578], [755,594],                           // Blanchimont
  [640,656], [560,680], [470,701],
  [428,709], [404,698], [398,674], [381,658], [355,674],                // Bus Stop chicane
];
const SCALE = 0.52, MIDDLE = [790, 505];    // world units per pixel, and the pixel that becomes (0, 0)
/** Map pixel -> place in the world: move the middle to (0, 0), then shrink. */
export const toWorld = ([px, py]) => ({ x: (px - MIDDLE[0]) * SCALE, z: (py - MIDDLE[1]) * SCALE });
export const HALF = 6.5;                    // half the track width
export const N = 3000;                      // how many slices the track is cut into

const curve = new THREE.CatmullRomCurve3(SPA.map(p => { const { x, z } = toWorld(p); return new THREE.Vector3(x, 0, z); }), true, "centripetal");
curve.arcLengthDivisions = 6000;
export const LENGTH = curve.getLength();
export const pts = Array.from({ length: N }, (_, i) => {
  const p = curve.getPointAt(i / N), t = curve.getTangentAt(i / N);
  return { x: p.x, z: p.z, tx: t.x, tz: t.z, bend: 0 };
});
pts.forEach((p, i) => {                     // how sharply the track turns here (+ = left)
  const a = pts[(i - 6 + N) % N], b = pts[(i + 6) % N];
  p.bend = (b.tx * a.tz - a.tx * b.tz) / (12 * LENGTH / N);
});

export function nearest(x, z) {
  let best = 0, d2 = Infinity;
  for (let i = 0; i < N; i++) {
    const dx = pts[i].x - x, dz = pts[i].z - z, d = dx * dx + dz * dz;
    if (d < d2) { d2 = d; best = i; }
  }
  return { i: best, t: best / N, dist: Math.sqrt(d2) };
}

/** Is this part of a proper corner? Averaged, so a tiny wiggle doesn't count. */
export const corner = i => { let s = 0; for (let k = -10; k <= 10; k++) s += pts[(i + k + N) % N].bend; return s / 21; };

/** Flat strip following the track between two sideways offsets. colour(i) may return null to skip a piece. */
export function ribbon(from, to, y, colour) {
  if (from > to) [from, to] = [to, from];      // keep the faces pointing up
  const pos = [], col = [], c = new THREE.Color();
  for (let i = 0; i < N; i++) {
    const hex = colour(i); if (hex === null) continue;
    const a = pts[i], b = pts[(i + 1) % N]; c.set(hex);
    // sideways = (tz, -tx), which points left when looking along the track
    const v = (p, o) => [p.x + p.tz * o, y, p.z - p.tx * o];
    const A = v(a, from), B = v(a, to), C = v(b, from), D = v(b, to);
    pos.push(...A, ...C, ...B, ...B, ...C, ...D);
    for (let k = 0; k < 6; k++) col.push(c.r, c.g, c.b);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(pos.map((_, k) => (k % 3 === 1 ? 1 : 0)), 3));
  const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  m.receiveShadow = true;
  return m;
}
