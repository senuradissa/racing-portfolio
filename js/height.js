// How high is the ground at any place? The road, land, car, camera and trees all ask this one question.
import { pts, toWorld, N } from "./track.js";
import { PLACES } from "./projects.js";

export const RAMP = { ...toWorld([560, 540]), a: Math.PI / 2, len: 13, half: 4.5, h: 3.2 };
export const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };   // 0 below a, 1 above b, a soft S in between

/**
 * The land takes its height from the track around it: every slice of track "votes" for its own height,
 * and close ones count far more than distant ones. So it matches the road beside you, and blends smoothly in between.
 */
const EVERY = 10, WINDOW = 90;
function vote(x, z) {
  let sum = 0, votes = 0, near = Infinity, best = 0;
  const count = (i, weight) => {
    const p = pts[i], dx = p.x - x, dz = p.z - z, d2 = dx * dx + dz * dz, w = weight / (d2 + 4) ** 5;
    sum += w * p.y; votes += w; if (d2 < near) { near = d2; best = i; }
  };
  for (let i = 0; i < N; i += EVERY) count(i, EVERY);                 // quick look at every 10th slice
  if (near < 900) {                                                   // near the track: count every slice around here
    const mid = best, skip = i => Math.min(Math.abs(i - mid), N - Math.abs(i - mid)) < WINDOW;
    sum = votes = 0; near = Infinity;
    for (let i = 0; i < N; i += EVERY) if (!skip(i)) count(i, EVERY);
    for (let k = 1 - WINDOW; k < WINDOW; k++) count((mid + k + N) % N, 1);
  }
  return { y: sum / votes, dist: Math.sqrt(near) };
}
const rolling = (x, z) => (Math.sin(x * 0.021 + 1) * Math.cos(z * 0.027) + Math.sin(x * 0.011 - z * 0.016)) * 4;
function natural(x, z) {
  const v = vote(x, z);
  return { y: v.y + rolling(x, z) * smooth(35, 110, v.dist) * (1 - smooth(700, 1000, Math.hypot(x, z))), dist: v.dist };
}

// flat pads, so buildings and the ramp don't stand on a slope
const pads = [...PLACES.map(p => ({ x: p.x, z: p.z, r: 9 })), { x: RAMP.x + 14, z: RAMP.z, r: 34 }];
for (const p of pads) p.y = natural(p.x, p.z).y;

export function land(x, z) {
  const v = natural(x, z);
  for (const p of pads) {
    const d = Math.hypot(p.x - x, p.z - z); if (d > p.r + 14) continue;
    v.y += (p.y - v.y) * (1 - smooth(p.r, p.r + 14, d)) * smooth(13, 19, v.dist);   // never bend the road itself
  }
  return v;
}

/** What the car drives on: the land, plus the ramp. */
export function groundHeight(x, z) {
  const dx = x - RAMP.x, dz = z - RAMP.z, s = Math.sin(RAMP.a), c = Math.cos(RAMP.a), along = dx * s + dz * c, side = dx * c - dz * s;
  return land(x, z).y + (along > 0 && along < RAMP.len && Math.abs(side) < RAMP.half ? RAMP.h * along / RAMP.len : 0);
}

/** How steep it is around a point: rise per unit, forwards (heading h) and to the car's left. */
export function slopes(x, z, h) {
  const s = Math.sin(h), c = Math.cos(h), at = (f, l) => groundHeight(x + s * f + c * l, z + c * f - s * l);
  return { fwd: (at(1.5, 0) - at(-1.5, 0)) / 3, left: (at(0, 1) - at(0, -1)) / 2 };
}
