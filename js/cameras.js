// The cameras: four to drive with, and the TV cameras that film the replay. None of them may end up inside a barrier, a tree or the ground.
import * as THREE from "three";
import { pts, nearest, wrap, N } from "./track.js";
import { AKINA } from "./maps.js";
import { groundHeight } from "./height.js";
import { outsideTrack, wallAt } from "./walls.js";
import { pitGap } from "./pitlane.js";
import { standAt } from "./trackside.js";
import { PLACES } from "./projects.js";

export const VIEWS = ["Chase", "Close chase", "Bonnet", "Overhead"];
// where the bonnet camera sits on each car: [height, forwards]
const NOSE = { ae86: [1.02, 2.3], rx7: [0.95, 2.25], fc: [0.98, 2.3], sil80: [1.0, 2.35], gtr: [1.02, 2.4], devilz: [1.0, 2.2], gt86: [1.05, 2.3], gt86early: [1.05, 2.3], kei: [1.3, 2.1], ecolo: [1.5, 1.75], pajero: [1.72, 1.9], altima: [1.35, 2.2], psport: [1.6, 1.9], f1: [1.22, 1.0] };
/** How far outside the barriers a spot is, counting the pit lane as inside. The pits get extra room because of the garage roofs. */
const outside = (x, z) => { const t = outsideTrack(x, z); if (AKINA) return t - 2.6; return t < -0.5 ? t : Math.min(t, pitGap(x, z) + 1.4); };
/** Pulls a camera back towards the car until it's inside the barriers, and keeps it above the ground. */
function keepInside(cam, s, room, clear) {
  if (outside(cam.x, cam.z) > room) { let lo = 0, hi = 1; for (let i = 0; i < 16; i++) { const k = (lo + hi) / 2; outside(s.x + (cam.x - s.x) * k, s.z + (cam.z - s.z) * k) > room ? hi = k : lo = k; } cam.x = s.x + (cam.x - s.x) * lo; cam.z = s.z + (cam.z - s.z) * lo; }
  cam.y = Math.max(cam.y, groundHeight(cam.x, cam.z) + clear); return cam;
}

const pos = new THREE.Vector3(), look = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), lastA = new THREE.Vector3(), lastB = new THREE.Vector3(), eye = new THREE.Vector3(), aimAt = new THREE.Vector3();
/** Moves p towards something that is itself moving from one place to another. Worked out exactly, so short and long frames give the same path. */
function chase(p, from, to, rate, dt) { if (!(dt > 0)) return; const e = Math.exp(-rate * dt); for (const c of ["x", "y", "z"]) { const lag = (to[c] - from[c]) / (rate * dt); p[c] = to[c] - lag + (p[c] - from[c] + lag) * e; } }
/** Lets a camera trail behind freely at first, then less and less, and never more than most. */
function trail(out, p, target, most) { const d = p.distanceTo(target), k = d > 1e-6 ? most * Math.tanh(d / most) / d : 1; return out.subVectors(p, target).multiplyScalar(k).add(target); }
/** Swings the camera round the car by as much as you've dragged, then keeps it out of the ground, the barriers and the car itself. */
function swing(eye, aimAt, s, free, close) {
  const { turn, tilt, zoom } = free, w = 1 - Math.exp(-7 * (turn * turn + tilt * tilt + zoom * zoom)), px = s.x, py = s.y + 1.1, pz = s.z, dx = eye.x - px, dy = eye.y - py, dz = eye.z - pz, r = Math.hypot(dx, dy, dz);
  const far = Math.max(Math.min(r, 4.6), r * Math.exp(zoom)), up = Math.asin(dy / r), high = Math.max(Math.min(up, 0.03), Math.min(Math.max(up, 1.35), up + tilt)), round = Math.atan2(dx, dz) + turn, flat = far * Math.cos(high);
  eye.set(px + Math.sin(round) * flat, py + far * Math.sin(high), pz + Math.cos(round) * flat); const mix = (from, to) => from + (to - from) * w; keepInside(eye, s, mix(close ? -0.4 : 0.2, -0.7), mix(close ? 1.3 : 2.5, 0.7));
  const near = Math.hypot(eye.x - px, eye.z - pz), least = w * Math.max(4.2, far * 0.6); if (near < least) eye.y = Math.max(eye.y, py + Math.sqrt(least * least - near * near));      // squeezed against a barrier: go up and over instead
  aimAt.x = mix(aimAt.x, px); aimAt.y = mix(aimAt.y, py); aimAt.z = mix(aimAt.z, pz);
}
export function buildCameras(camera, free) {
  let view = 0, snap = true, was = ""; try { const v = +localStorage.getItem("camera"); if (VIEWS[v]) view = v; } catch {}
  return {
    get view() { return view; }, set view(v) { view = v; snap = true; free.reset(); }, snap() { snap = true; free.reset(); },
    next() { view = (view + 1) % VIEWS.length; snap = true; free.reset(); try { localStorage.setItem("camera", view); } catch {} return VIEWS[view]; },
    /** How wide the picture is for this camera, before speed is added. */
    get wide() { return [0, 5, 12, 0][view]; },
    follow(s, car, id, dt, backwards, shake, rattle = 0, jolt = 0, hop = 0) {
      const mode = view + (backwards ? "b" : ""); if (mode !== was) { snap = true; was = mode; }
      const turn = backwards ? -1 : 1, speed = Math.abs(s.speed);
      if (view === 3) { a.set(s.x, s.y + 40, s.z + 30); b.set(s.x, s.y, s.z); }
      else if (view === 2) {                                                   // fixed to the car, so it tilts with the road
        const [up, out] = NOSE[id]; car.updateMatrixWorld(); const k = car.scale.x; a.set(0, up / k, (backwards ? -out * 1.35 : out) / k).applyMatrix4(car.matrixWorld); b.set(0, (up - 0.5) / k, turn * 22 / k).applyMatrix4(car.matrixWorld); keepInside(a, s, -0.75, 0.55); camera.position.copy(a); camera.position.y += (Math.random() - 0.5) * (0.05 * shake + 0.085 * rattle) - 0.15 * jolt - 0.45 * hop; camera.lookAt(b); camera.rotateZ((Math.random() - 0.5) * 0.008 * rattle); pos.copy(a); look.copy(b); return;
      } else {
        const close = view === 1, dir = s.h + (close && speed > 5 ? 0.45 * s.angle : 0), fx = Math.sin(dir) * turn, fz = Math.cos(dir) * turn, back = close ? 6.8 + speed * 0.035 : 11.5 + speed * 0.07;      // the close one swings towards where you're sliding
        const ax = s.x + fx * 6, az = s.z + fz * 6; a.set(s.x - fx * back, 0, s.z - fz * back); a.y = Math.max(s.y + (close ? 2.9 : 5.8), groundHeight(a.x, a.z) + (close ? 1.9 : 3.5)); b.set(ax, s.y + (close ? 1.5 : 1.4) + (groundHeight(ax, az) - groundHeight(s.x, s.z)) * 0.7, az); keepInside(a, s, close ? -0.5 : 0, close ? 1.5 : 3);
      }
      if (snap || pos.distanceTo(a) > 60) { pos.copy(a); look.copy(b); lastA.copy(a); lastB.copy(b); snap = false; }
      const close = view === 1; chase(pos, lastA, a, close ? 9 : 5.5, dt); chase(look, lastB, b, close ? 14 : 9, dt); if (dt > 0) { lastA.copy(a); lastB.copy(b); }
      trail(eye, pos, a, view === 3 ? 99 : close ? 2.5 : 4); trail(aimAt, look, b, view === 3 ? 99 : close ? 2 : 3); if (view < 2) keepInside(eye, s, view === 1 ? -0.4 : 0.2, view === 1 ? 1.3 : 2.5); if (view < 2 && !backwards && free.active) swing(eye, aimAt, s, free.now, view === 1);
      camera.position.copy(eye); camera.position.y += (Math.random() - 0.5) * (0.16 * shake + (view === 1 ? 0.045 : 0.03) * rattle) - (view === 1 ? 0.09 : 0.06) * jolt - (view < 2 ? 0.2 : 0) * hop; camera.lookAt(aimAt);
    },
  };
}

// ---------- TV cameras ----------
const SHOTS = 17;
/** Does the line between two points pass through a tree, a building or a grandstand? */
function blocked(from, to, near) {
  const dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z, flat = dx * dx + dz * dz; for (const t of near) { const k = Math.max(0, Math.min(1, ((t.x - from.x) * dx + (t.z - from.z) * dz) / flat)), px = from.x + dx * k - t.x, pz = from.z + dz * k - t.z, y = from.y + dy * k - t.y; if (y < t.tall && px * px + pz * pz < t.r * t.r) return true; } return false;
}
/** Does the mountain itself get in the way? */
const buried = (a, b) => { for (const k of [0.2, 0.35, 0.5, 0.65, 0.8]) if (groundHeight(a.x + (b.x - a.x) * k, a.z + (b.z - a.z) * k) > a.y + (b.y - a.y) * k) return true; return false; };
/** Picks a good spot for each stretch of track: just behind the barrier, up on a mast, with a clear view of the road. Takes 0.4 s in total, so it stops for breath at every yield and can be spread over many pictures. */
export function* placeTvCameras(trees) {
  const solid = [...trees.map(t => ({ x: t.x, y: t.y, z: t.z, r: 2.35 * t.s + 0.5, tall: 9.4 * t.s })), ...PLACES.filter(p => p.garage === undefined).map(p => ({ x: p.x, y: groundHeight(p.x, p.z), z: p.z, r: 11, tall: 20 }))], shots = []; let lastSide = 1;
  for (let n = 0; n < SHOTS; n++) {
    const from = Math.round(n * N / SHOTS), to = Math.round((n + 1) * N / SHOTS), watch = []; for (let i = from; i <= to; i += 12) { const p = pts[wrap(i)]; watch.push({ x: p.x, y: p.y + 1, z: p.z }); } let best = null;
    for (const at of [0.35, 0.5, 0.65, 0.8]) for (const side of [1, -1]) for (const out of [0.9, 2]) { yield; for (const up of [3.6, 5.6, 8]) {
      const i = wrap(Math.round(from + (to - from) * at)), p = pts[i], o = side * (wallAt(i, side) + out), x = p.x + p.tz * o, z = p.z - p.tx * o, y = Math.max(groundHeight(x, z), p.y) + up;
      if (nearest(x, z).dist < wallAt(i, side) + out - 0.3 || pitGap(x, z) < 2 || standAt(x, z, 1)) continue; const near = solid.filter(t => Math.hypot(t.x - x, t.z - z) < 130); if (near.some(t => Math.hypot(t.x - x, t.z - z) < t.r + 0.4 && y - t.y < t.tall)) continue;
      const eye = { x, y, z }, seen = watch.filter(w => !blocked(eye, w, near) && !(AKINA && buried(eye, w))).length / watch.length, score = seen * 10 + (side !== lastSide ? 0.5 : 0) - Math.abs(up - 5) * 0.06; if (!best || score > best.score) best = { ...eye, side, score, seen, from, to };
    } }
    if (best) { lastSide = best.side; shots.push(best); }
  }
  return shots;
}
const aim = new THREE.Vector3(), target = new THREE.Vector3(); let shot = null;
/** Point the right TV camera at the car and zoom so it fills a good part of the picture. */
export function filmFrom(shots, camera, s, dt) {
  const i = nearest(s.x, s.z).i, next = shots.find(c => i >= c.from && i < c.to) || shots[0], cut = next !== shot; shot = next; target.set(s.x + s.vx * 0.06, s.y + 0.9, s.z + s.vz * 0.06); cut ? aim.copy(target) : aim.lerp(target, 1 - Math.exp(-16 * dt));
  camera.position.set(shot.x, shot.y, shot.z); camera.lookAt(aim); const d = camera.position.distanceTo(aim), fov = THREE.MathUtils.clamp(2 * Math.atan(7 / d) * 57.3, 15, 62); camera.fov = cut ? fov : camera.fov + (fov - camera.fov) * (1 - Math.exp(-5 * dt)); camera.updateProjectionMatrix(); return shot;
}

/** The ghost's notes are ten a second. This turns them into a smooth drive: where the car is, which way it points, and how fast. */
export function poseAt(best, t) {
  const p = best.path, n = p.length / 4, f = Math.min(n - 1.001, t / best.gap), i = Math.floor(f), k = f - i, at = j => 4 * Math.max(0, Math.min(n - 1, j)), A = at(i - 1), B = at(i), C = at(i + 1), D = at(i + 2), k2 = k * k, k3 = k2 * k;
  const smooth = c => 0.5 * (2 * p[B + c] + (p[C + c] - p[A + c]) * k + (2 * p[A + c] - 5 * p[B + c] + 4 * p[C + c] - p[D + c]) * k2 + (3 * p[B + c] - p[A + c] - 3 * p[C + c] + p[D + c]) * k3), rate = c => 0.5 * ((p[C + c] - p[A + c]) + 2 * (2 * p[A + c] - 5 * p[B + c] + 4 * p[C + c] - p[D + c]) * k + 3 * (3 * p[B + c] - p[A + c] - 3 * p[C + c] + p[D + c]) * k2) / best.gap;
  const turn = Math.atan2(Math.sin(p[C + 3] - p[B + 3]), Math.cos(p[C + 3] - p[B + 3])); return { x: smooth(0), y: smooth(1), z: smooth(2), h: p[B + 3] + turn * k, vx: rate(0), vz: rate(2), spin: turn / best.gap };
}
