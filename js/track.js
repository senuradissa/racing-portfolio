// The circuit: a closed curve, plus "where am I on it?" lookups used for grip, lap timing and the maps.
import * as THREE from "three";

const POINTS = [[-10,70],[40,72],[85,60],[102,25],[76,0],[90,-36],[60,-72],[15,-60],[0,-28],[-30,-8],[-46,-44],[-85,-62],[-110,-20],[-90,18],[-104,50],[-65,76]];
export const HALF = 6.5;                    // half the track width
export const N = 800;

const curve = new THREE.CatmullRomCurve3(POINTS.map(([x, z]) => new THREE.Vector3(x, 0, z)), true, "centripetal");
curve.arcLengthDivisions = 2000;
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
