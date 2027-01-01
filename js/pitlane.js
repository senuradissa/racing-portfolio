// The shape of the pit lane: a second, smaller road that leaves the track after the Bus Stop and rejoins it after La Source.
import * as THREE from "three";
import { pts, N } from "./track.js";
import { AKINA } from "./maps.js";

export const LANE = 4, BOXES = 11;          // half the lane's width, and how far the pit boxes reach towards the garages
export const PIT_LIMIT = 80 / 7;            // 80 km/h, like the real thing (1 unit a second = 7 km/h on the speedo)
export const GARAGES = 7, GARAGE_WIDTH = 7.3;

/** A spot beside track slice i, so many units to the right of the middle of the road. */
const beside = (i, right) => { const p = pts[(i + N) % N]; return new THREE.Vector3(p.x - p.tz * right, p.y, p.z + p.tx * right); };
const route = AKINA ? null : [
  beside(2946, 2.5), beside(2960, 6), beside(2974, 11.5), beside(2988, 16), beside(3000, 17), beside(20, 17), beside(40, 17), beside(60, 17), beside(74, 17),      // in, then alongside the straight
  new THREE.Vector3(-284, 19.4, 120), new THREE.Vector3(-293.5, 18.7, 122.4), new THREE.Vector3(-302.6, 17.9, 118), new THREE.Vector3(-306.4, 17, 109.5),            // round the inside of La Source
  beside(302, 5.5), beside(318, 2.5),                                                                                                                              // and out
];
const curve = route && new THREE.CatmullRomCurve3(route, false, "centripetal"), LENGTH = curve?.getLength(), M = curve ? Math.round(LENGTH / 0.8) : 0;      // no pits on the mountain
export const pit = Array.from({ length: M }, (_, j) => {
  const p = curve.getPointAt(j / (M - 1)), t = curve.getTangentAt(j / (M - 1)), flat = Math.hypot(t.x, t.z); return { x: p.x, y: p.y, z: p.z, tx: t.x / flat, tz: t.z / flat, slope: t.y / flat, right: LANE };
});

/** The closest bit of pit lane: which slice, how far to its right you are, and whether you're past either end. */
export function nearPit(x, z) {
  if (!M) return { j: 0, y: 0, right: Infinity, dist: Infinity, past: true };
  let j = 0, best = Infinity; for (let k = 0; k < M; k++) { const dx = pit[k].x - x, dz = pit[k].z - z, d = dx * dx + dz * dz; if (d < best) { best = d; j = k; } }
  const p = pit[j], dx = x - p.x, dz = z - p.z, along = dx * p.tx + dz * p.tz; return { j, y: p.y + p.slope * Math.max(-0.5, Math.min(0.5, along)), right: dz * p.tx - dx * p.tz, dist: Math.sqrt(best), past: (j === 0 && along < -0.5) || (j === M - 1 && along > 0.5) };
}
// the garages, evenly spaced along the straight part, and the wider bit of road in front of them
const first = M ? nearPit(beside(2996, 17).x, beside(2996, 17).z).j : 0, step = GARAGE_WIDTH / (LENGTH / (M - 1));
export const garageAt = n => pit[Math.round(first + (n + 0.5) * step)];
const end = first + GARAGES * step;
pit.forEach((p, j) => { const out = Math.max(0, first - j, j - end) / 9; p.right = LANE + (BOXES - LANE) * Math.max(0, 1 - out) ** 0.7; });

/** How far outside the pit lane is this spot? Below 0 = inside it. */
export function pitGap(x, z) { const n = nearPit(x, z); if (n.past) return n.dist - LANE; return n.right > 0 ? n.right - pit[n.j].right : -n.right - LANE; }
/** The same question for the car: how far to push it back in and which way, or null if it's fine. */
export function pitHit(x, z, size) {
  const n = nearPit(x, z); if (n.past || n.dist > 40) return { depth: Infinity, nx: 0, nz: 0 };
  const p = pit[n.j], over = n.right > 0 ? n.right - (p.right - size) : -n.right - (LANE - size); if (over <= 0) return null;
  const s = n.right > 0 ? 1 : -1; return { depth: over, nx: p.tz * s, nz: -p.tx * s };
}
