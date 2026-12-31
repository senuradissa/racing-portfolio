// The car: how it looks and how it drives. The numbers in FEEL are the ones to play with.
import * as THREE from "three";
import { nearest, pts, HALF, N } from "./track.js";
import { solids, props, EDGE } from "./world.js";
import { groundHeight, slopes } from "./height.js";

export const FEEL = {
  topSpeed: 44, accel: 25, brake: 46, reverse: 12, coast: 5,
  turn: 2.7, calm: 25,                       // turn = steering strength, calm = speed where it starts to stiffen up
  grip: 7.5, driftGrip: 1.7, grassGrip: 4.2, grassSpeed: 25,
  gravity: 24, hills: 1,                     // hills = how much slopes slow you down or speed you up
};

export function buildCar() {
  const car = new THREE.Group(), body = new THREE.Group(); car.add(body);
  const M = (color, e) => new THREE.MeshLambertMaterial({ color, flatShading: true, ...e });
  const red = M("#e1263c"), dark = M("#1b1d24"), white = M("#f4efe6"), teal = M("#3ec4bc");
  const add = (w, h, d, x, y, z, m) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = true; body.add(b); return b; };
  add(1.7, 0.18, 4.2, 0, 0.36, -0.1, dark);  // floor
  add(0.95, 0.6, 3.0, 0, 0.72, -0.5, red);   // body
  add(0.6, 0.4, 1.9, 0, 0.62, 1.7, red);     // nose
  for (const s of [-1, 1]) add(0.5, 0.45, 1.8, s * 0.65, 0.66, -0.6, red);
  add(2.2, 0.1, 0.55, 0, 0.4, 2.6, white); for (const s of [-1, 1]) add(0.08, 0.35, 0.6, s * 1.1, 0.5, 2.6, teal);
  add(1.9, 0.12, 0.5, 0, 1.45, -2.1, white); for (const s of [-1, 1]) add(0.08, 0.75, 0.6, s * 0.95, 1.15, -2.1, teal);
  add(0.4, 0.55, 1.1, 0, 1.15, -1.1, red);
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.29, 12, 10), M("#ffd166")); helmet.position.set(0, 1.18, 0.05); body.add(helmet);
  add(0.08, 0.35, 0.08, 0, 1.18, 0.75, dark); for (const s of [-1, 1]) add(0.08, 0.08, 1.2, s * 0.34, 1.42, 0.2, dark); add(0.76, 0.08, 0.08, 0, 1.42, 0.78, dark);
  const tail = add(0.4, 0.2, 0.08, 0, 0.75, -2.42, new THREE.MeshBasicMaterial({ color: "#5a1016" }));
  const wheels = [];
  for (const [x, z] of [[-1, 1.55], [1, 1.55], [-1, -1.55], [1, -1.55]]) {
    const pivot = new THREE.Group(); pivot.position.set(x, 0.45, z); car.add(pivot);
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.5, 16), dark); w.rotation.z = Math.PI / 2; w.castShadow = true;
    const roll = new THREE.Group(); roll.add(w); const hub = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.5, 0.12), white); roll.add(hub);
    pivot.add(roll); wheels.push({ pivot, roll, front: z > 0 });
  }
  car.scale.setScalar(1.15);
  return { car, body, wheels, tail };
}

export const newState = () => ({ x: 0, y: 0, z: 0, h: 0, vx: 0, vz: 0, vy: 0, rise: 0, air: false, speed: 0, slide: 0, steer: 0, onTrack: true, near: null, splash: false });

export function placeOnTrack(s, i) {
  const p = pts[(i + N) % N];
  Object.assign(s, newState(), { x: p.x, y: groundHeight(p.x, p.z), z: p.z, h: Math.atan2(p.tx, p.tz) }); s.near = nearest(s.x, s.z);
}

/** One small physics step. input: {gas, brake, left, right, drift} as 0..1 */
export function step(s, input, dt) {
  const F = FEEL, sin = Math.sin(s.h), cos = Math.cos(s.h);
  let fwd = s.vx * sin + s.vz * cos, side = s.vx * cos - s.vz * sin;
  s.near = nearest(s.x, s.z); s.onTrack = s.near.dist < HALF + 1.3;
  s.steer += ((input.left - input.right) - s.steer) * Math.min(1, dt * 9);

  if (!s.air) {
    fwd -= F.gravity * F.hills * slopes(s.x, s.z, s.h).fwd * dt;   // slower uphill, faster downhill
    const top = s.onTrack ? F.topSpeed : F.grassSpeed;
    if (input.gas) fwd += F.accel * input.gas * Math.max(0, 1 - (Math.max(0, fwd) / top) ** 2) * dt;
    if (input.brake) fwd = fwd > 0.5 ? Math.max(0, fwd - F.brake * input.brake * dt) : Math.max(-F.reverse, fwd - 16 * input.brake * dt);
    if (!input.gas && !input.brake) fwd -= Math.sign(fwd) * Math.min(Math.abs(fwd), F.coast * dt);
    if (fwd > top) fwd -= (fwd - top) * 2.2 * dt;           // running wide costs you speed
    if (input.drift) fwd -= Math.sign(fwd) * Math.min(Math.abs(fwd), 7 * dt);
    const v = Math.abs(fwd), rate = F.turn * Math.min(1, v / 7) / (1 + Math.max(0, v - 8) / F.calm);
    s.h += s.steer * rate * (input.drift ? 1.35 : 1) * Math.sign(fwd || 1) * dt;
    side *= Math.exp(-(input.drift ? F.driftGrip : s.onTrack ? F.grip : F.grassGrip) * dt);
  }
  // the car keeps its sideways momentum relative to its old heading, which is what makes it slide
  s.vx = fwd * sin + side * cos; s.vz = fwd * cos - side * sin;
  const ox = s.x, oz = s.z; s.x += s.vx * dt; s.z += s.vz * dt;

  // ramp and jumps
  let g = groundHeight(s.x, s.z);
  if (g - s.y > 0.6) { s.x = ox; s.z = oz; s.vx *= -0.3; s.vz *= -0.3; g = groundHeight(ox, oz); }
  if (s.air) { s.vy -= F.gravity * dt; s.y += s.vy * dt; if (s.y <= g) { s.y = g; s.air = false; s.vy = 0; s.rise = 0; } }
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
  // cones and tyres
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
