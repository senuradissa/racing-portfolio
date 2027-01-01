// How high is the ground at any place? The road, land, car, camera and trees all ask this one question.
import { pts, N } from "./track.js";
import { PLACES } from "./projects.js";
import { AKINA } from "./maps.js";
import { nearPit, pitGap } from "./pitlane.js";

export const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };   // 0 below a, 1 above b, a soft S in between

/**
 * The land takes its height from the track around it: every slice of track "votes" for its own height,
 * and close ones count far more than distant ones. So it matches the road beside you, and blends smoothly in between.
 */
const EVERY = 10, WINDOW = 90, X = Float64Array.from(pts, p => p.x), Y = Float64Array.from(pts, p => p.y), Z = Float64Array.from(pts, p => p.z);      // plain lists of numbers, because this runs millions of times while loading
const COARSE = Int32Array.from({ length: N / EVERY }, (_, k) => k * EVERY), NEARBY = new Int32Array(N / EVERY + WINDOW * 2);
/**
 * The mountainside. Going only by the road's height, the land either side of it would be flat. So every 10th slice also knows which way the
 * mountain slopes around it, worked out from all the road within reach, and its vote rises or falls that way once you're off the road.
 */
const SIDEWAYS = 1.9, STEEPEST = 0.62, SHOULDER = 8.5, lean = AKINA ? Array.from(COARSE, i => {
  let w = 0, sx = 0, sz = 0, sy = 0, xx = 0, zz = 0, xz = 0, xy = 0, zy = 0; for (const j of COARSE) { const dx = X[j] - X[i], dz = Z[j] - Z[i], k = Math.exp(-(dx * dx + dz * dz) / 7200), y = Y[j] - Y[i]; w += k; sx += k * dx; sz += k * dz; sy += k * y; xx += k * dx * dx; zz += k * dz * dz; xz += k * dx * dz; xy += k * dx * y; zy += k * dz * y; }
  xx -= sx * sx / w; zz -= sz * sz / w; xz -= sx * sz / w; xy -= sx * sy / w; zy -= sz * sy / w; const d = xx * zz - xz * xz + 1e4, p = pts[i]; let gx = (xy * zz - zy * xz) / d, gz = (zy * xx - xy * xz) / d;      // the flat sheet that fits the road best
  const along = gx * p.tx + gz * p.tz; gx = (gx - along * p.tx) * SIDEWAYS; gz = (gz - along * p.tz) * SIDEWAYS; const g = Math.hypot(gx, gz) || 1, k = STEEPEST * Math.tanh(g / STEEPEST) / g; return [gx * k, gz * k];
}) : null;
const soften = AKINA ? [0, 1].map(c => lean.map((_, i) => { let s = 0; for (let k = -6; k <= 6; k++) s += lean[Math.max(0, Math.min(lean.length - 1, i + k))][c]; return s / 13; })) : null;
function vote(x, z) {
  let sum = 0, votes = 0, near = Infinity, best = 0;
  for (let k = 0; k < COARSE.length; k++) { const i = COARSE[k], dx = X[i] - x, dz = Z[i] - z, d2 = dx * dx + dz * dz; if (d2 < near) { near = d2; best = i; } }      // quick look at every 10th slice
  const far = near * 9 + 300;                                         // past this a slice has less than a ten-thousandth of a say, so don't work out its slope
  let list = COARSE, n = COARSE.length, fine = n;
  if (near < 900) {                                                   // near the track: count every slice around here
    const mid = best; list = NEARBY; n = 0; near = Infinity;
    for (let i = 0; i < N; i += EVERY) { const gap = Math.abs(i - mid); if (gap >= WINDOW && N - gap >= WINDOW) list[n++] = i; } fine = n;
    for (let k = 1 - WINDOW; k < WINDOW; k++) { const i = mid + k; list[n++] = i < 0 ? i + N : i >= N ? i - N : i; }
  }
  for (let k = 0; k < n; k++) {
    const i = list[k], dx = X[i] - x, dz = Z[i] - z, d2 = dx * dx + dz * dz, q = d2 + 4, w = (k < fine ? EVERY : 1) / (q * q * q * q * q);      // close slices count far more. Multiplying is much faster than ** 5
    sum += w * (AKINA && d2 < far ? Y[i] + slopeAway(i, -dx, -dz, d2) : Y[i]); votes += w; if (d2 < near) near = d2;
  }
  return { y: sum / votes, dist: Math.sqrt(near) };
}
const softX = soften && Float64Array.from(soften[0]), softZ = soften && Float64Array.from(soften[1]);
// how much of the slope counts at each distance, worked out once, 20 steps to the unit. Working it out every time was a big part of Akina's loading time
const FADE = AKINA && Float64Array.from({ length: 8002 }, (_, n) => 55 * Math.tanh(Math.max(0, n / 20 - SHOULDER) / 55) / Math.max(n / 20, 1));
function slopeAway(i, dx, dz, d2) { if (d2 < SHOULDER * SHOULDER) return 0; const d = Math.sqrt(d2), at = d * 20, n = at | 0, k = n > 8000 ? 55 / d : FADE[n] + (FADE[n + 1] - FADE[n]) * (at - n), g = i / EVERY | 0; return (softX[g] * dx + softZ[g] * dz) * k; }
const rolling = (x, z) => (Math.sin(x * 0.021 + 1) * Math.cos(z * 0.027) + Math.sin(x * 0.011 - z * 0.016)) * 4;
function natural(x, z) {
  const v = vote(x, z);
  return { y: v.y + rolling(x, z) * smooth(35, 110, v.dist) * (1 - smooth(700, 1000, Math.hypot(x, z))), dist: v.dist };
}

// flat pads, so buildings don't stand on a slope
const pads = PLACES.map(p => ({ x: p.x, z: p.z, r: 9 }));
for (const p of pads) p.y = AKINA ? pts[N - 62].y : natural(p.x, p.z).y;
/** The car park at the top of Akina, on whichever side has more room. side: 1 = left, from and to = slices, y = its height. */
export const LOT = AKINA ? (() => { const room = s => { let m = Infinity; for (let i = 8; i < 72; i += 4) { const x = pts[i].x + pts[i].tz * s * 22, z = pts[i].z - pts[i].tx * s * 22; for (let j = 90; j < N; j += 5) m = Math.min(m, Math.hypot(pts[j].x - x, pts[j].z - z)); } return m; }; return { side: room(1) > room(-1) ? 1 : -1, from: 8, to: 68, y: pts[38].y }; })() : null;
if (LOT) for (const i of [12, 25, 38, 51, 64]) pads.push({ x: pts[i].x + pts[i].tz * LOT.side * 14, z: pts[i].z - pts[i].tx * LOT.side * 14, r: 9, y: LOT.y });

export function land(x, z) {
  const v = natural(x, z);
  for (const p of pads) {
    const d = Math.hypot(p.x - x, p.z - z); if (d > p.r + 14) continue;
    v.y += (p.y - v.y) * (1 - smooth(p.r, p.r + 14, d)) * (AKINA ? smooth(6.4, 8, v.dist) : smooth(13, 19, v.dist));   // never bend the road itself
  }
  // the pit lane has its own smooth height, so the ground between the two roads follows it
  if (!AKINA && x > -330 && x < -170 && z > 50 && z < 140) {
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
