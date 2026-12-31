// The barriers. They keep you on the circuit: tight on the straights, further back where you might run wide or want to park.
import * as THREE from "three";
import { SURFACE } from "./look.js";
import { pts, corner, HALF, N } from "./track.js";
import { PLACES } from "./projects.js";
import { pitGap, pitHit } from "./pitlane.js";

const TIGHT = 11, WIDE = 18;                // distance from the middle of the road

/** Distance to the barrier at every slice, for one side: 1 = left, -1 = right. */
function distances(side) {
  const want = pts.map((p, i) => {
    const c = corner(i); let w = Math.abs(c) > 0.011 && Math.sign(c) === -side ? WIDE : TIGHT;            // outside of a corner
    for (const q of PLACES) { if (q.garage !== undefined) continue; const dx = q.zx - p.x, dz = q.zz - p.z; if (Math.hypot(dx, dz) < 30 && (dx * p.tz - dz * p.tx) * side > 0) w = WIDE; }   // room to park
    return w;
  });
  const spread = 22, soft = want.map((_, i) => { let s = 0; for (let k = -spread; k <= spread; k++) s += want[(i + k + N) % N]; return s / (spread * 2 + 1); });
  const room = (x, z) => { let m = Infinity; for (let j = 0; j < N; j += 3) { const dx = pts[j].x - x, dz = pts[j].z - z, q = dx * dx + dz * dz; if (q < m) m = q; } return Math.sqrt(m); };
  // pull the barrier in wherever it would end up nearer to some other bit of road than its own (tight bends, chicanes, hairpins)
  const fit = soft.map((w, i) => { const p = pts[i]; if (i % 3) return Infinity; while (w > HALF + 2 && room(p.x + p.tz * w * side, p.z - p.tx * w * side) < w * 0.94) w -= 0.5; return w; });
  const least = fit.map((_, i) => { let m = Infinity; for (let k = -9; k <= 9; k++) m = Math.min(m, fit[(i + k + N) % N]); return m; });
  return least.map((_, i) => { let s = 0; for (let k = -9; k <= 9; k++) s += least[(i + k + N) % N]; return Math.max(HALF + 2, s / 19); });
}
const left = distances(1), right = distances(-1);

/** How far past the barrier is this spot? Returns how far to push it back and which way, or null if it's fine. */
export function wallHit(x, z, near, size) {
  const a = trackHit(x, z, near, size); if (!a) return null;
  const b = pitHit(x, z, size); return b && (a.depth < b.depth ? a : b);                    // being inside the track OR the pit lane is fine
}
/** How far outside the track's own barriers a spot is. Below 0 = inside. */
export function outsideTrack(x, z) {
  let i = 0, best = Infinity; pts.forEach((p, k) => { const d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < best) { best = d; i = k; } });
  const p = pts[i], off = (x - p.x) * p.tz - (z - p.z) * p.tx; return off > 0 ? off - left[i] : -off - right[i];
}
function trackHit(x, z, near, size) {
  const p = pts[near.i], off = (x - p.x) * p.tz - (z - p.z) * p.tx;                         // + = left of the road's middle
  const over = off > 0 ? off - (left[near.i] - size) : -off - (right[near.i] - size); if (over <= 0) return null;
  const s = off > 0 ? -1 : 1; return { depth: over, nx: p.tz * s, nz: -p.tx * s };
}
export const wallAt = (i, side) => (side > 0 ? left : right)[i];

export function buildWalls(scene) {
  const pos = [], col = [], c = new THREE.Color(), H = 1.15, T = 0.35;
  for (const [side, dist] of [[1, left], [-1, right]]) for (let i = 0; i < N; i += 2) {
    const j = (i + 2) % N, at = (k, extra, y) => { const p = pts[k], o = side * (dist[k] + extra); return [p.x + p.tz * o, p.y + y, p.z - p.tx * o]; };
    const [wx, , wz] = at(i, 0, 0); if (wx > -330 && wx < -170 && wz > 50 && wz < 140 && pitGap(wx, wz) < 0) continue;       // a gap where the pit lane goes through
    const wide = dist[i] > TIGHT + 2; c.set(wide ? (Math.floor(i / 8) % 2 ? "#e1263c" : "#f4efe6") : "#b9bec8");          // red and white where it matters, steel elsewhere
    for (const [e0, y0, e1, y1] of [[0, -0.4, 0, H], [0, H, T, H], [T, H, T, -0.8]]) {      // front, top, back
      const A = at(i, e0, y0), B = at(i, e1, y1), C = at(j, e0, y0), D = at(j, e1, y1);
      pos.push(...A, ...C, ...B, ...B, ...C, ...D); for (let k = 0; k < 6; k++) col.push(c.r, c.g, c.b);
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
  const m = new THREE.Mesh(g, SURFACE.barrier); m.castShadow = m.receiveShadow = true; scene.add(m);
}
