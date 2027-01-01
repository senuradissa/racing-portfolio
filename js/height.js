// How high is the ground at any place? The road, land, car, camera and trees all ask this one question.
import { pts, N } from "./track.js";
import { PLACES } from "./projects.js";
import { nearPit, pitGap } from "./pitlane.js";

export const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };   // 0 below a, 1 above b, a soft S in between

/**
 * The land takes its height from the track around it: every slice of track "votes" for its own height,
 * and close ones count far more than distant ones. So it matches the road beside you, and blends smoothly in between.
 */
const EVERY = 10, WINDOW = 90, X = Float64Array.from(pts, p => p.x), Y = Float64Array.from(pts, p => p.y), Z = Float64Array.from(pts, p => p.z);      // plain lists of numbers, because this runs millions of times while loading
const COARSE = Int32Array.from({ length: N / EVERY }, (_, k) => k * EVERY), NEARBY = new Int32Array(N / EVERY + WINDOW * 2);
function vote(x, z) {
  let sum = 0, votes = 0, near = Infinity, best = 0;
  for (let k = 0; k < COARSE.length; k++) { const i = COARSE[k], dx = X[i] - x, dz = Z[i] - z, d2 = dx * dx + dz * dz; if (d2 < near) { near = d2; best = i; } }      // quick look at every 10th slice
  let list = COARSE, n = COARSE.length, fine = n;
  if (near < 900) {                                                   // near the track: count every slice around here
    const mid = best; list = NEARBY; n = 0; near = Infinity;
    for (let i = 0; i < N; i += EVERY) { const gap = Math.abs(i - mid); if (gap >= WINDOW && N - gap >= WINDOW) list[n++] = i; } fine = n;
    for (let k = 1 - WINDOW; k < WINDOW; k++) { const i = mid + k; list[n++] = i < 0 ? i + N : i >= N ? i - N : i; }
  }
  for (let k = 0; k < n; k++) {
    const i = list[k], dx = X[i] - x, dz = Z[i] - z, d2 = dx * dx + dz * dz, q = d2 + 4, w = (k < fine ? EVERY : 1) / (q * q * q * q * q);      // close slices count far more. Multiplying is much faster than ** 5
    sum += w * Y[i]; votes += w; if (d2 < near) near = d2;
  }
  return { y: sum / votes, dist: Math.sqrt(near) };
}
const rolling = (x, z) => (Math.sin(x * 0.021 + 1) * Math.cos(z * 0.027) + Math.sin(x * 0.011 - z * 0.016)) * 4;
function natural(x, z) {
  const v = vote(x, z);
  return { y: v.y + rolling(x, z) * smooth(35, 110, v.dist) * (1 - smooth(700, 1000, Math.hypot(x, z))), dist: v.dist };
}

// flat pads, so buildings don't stand on a slope
const pads = PLACES.map(p => ({ x: p.x, z: p.z, r: 9 }));
for (const p of pads) p.y = natural(p.x, p.z).y;

export function land(x, z) {
  const v = natural(x, z);
  for (const p of pads) {
    const d = Math.hypot(p.x - x, p.z - z); if (d > p.r + 14) continue;
    v.y += (p.y - v.y) * (1 - smooth(p.r, p.r + 14, d)) * smooth(13, 19, v.dist);   // never bend the road itself
  }
  // the pit lane has its own smooth height, so the ground between the two roads follows it
  if (x > -330 && x < -170 && z > 50 && z < 140) {
    v.pit = pitGap(x, z); const w = (1 - smooth(1, 13, v.pit)) * smooth(7.5, 11, v.dist); if (w > 0) v.y += (nearPit(x, z).y - v.y) * w;
  }
  return v;
}

/** What the car drives on. */
export const groundHeight = (x, z) => land(x, z).y;

/** How steep it is around a point: rise per unit, forwards (heading h) and to the car's left. */
export function slopes(x, z, h) {
  const s = Math.sin(h), c = Math.cos(h), at = (f, l) => groundHeight(x + s * f + c * l, z + c * f - s * l);
  return { fwd: (at(1.5, 0) - at(-1.5, 0)) / 3, left: (at(0, 1) - at(0, -1)) / 2 };
}
