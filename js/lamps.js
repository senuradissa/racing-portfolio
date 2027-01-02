// Street lamps. There are lots of lamps but only a few REAL lights, which hop to whichever lamps are nearest the car.
// The rest are faked: a glowing bulb, and a soft orange patch painted on the road.
import * as THREE from "three";
import { pts, corner, nearest, wrap, N, START, FINISH } from "./track.js";
import { AKINA } from "./maps.js";
import { wallAt } from "./walls.js";
import { PLACES } from "./projects.js";
import { pitGap } from "./pitlane.js";
import { LOOK, bright, softDot } from "./look.js";

/** On the mountain there are only a few lamps: at the top, at the bottom, and one on the way into each tight bend. */
function mountainLamps() { const at = []; for (let i = 20; i < N - 10; i++) { const last = at.at(-1) ?? -99, ends = i < START + 70 || i > FINISH - 20, k = Math.abs(corner(i)); if (ends ? i - last >= 36 : i - last > 62 && k > 0.058 && k >= Math.abs(corner(wrap(i + 1)))) at.push(i); } return at; }
const EVERY = 34, REAL = 6, TALL = 7.6;     // a lamp every 34 slices of track (about 27 units), and how many are real lights
export function buildLamps(scene) {
  const list = [], pos = [], uv = [], m = new THREE.Matrix4(), turn = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1);
  const where = AKINA ? mountainLamps() : Array.from({ length: Math.ceil((N - EVERY / 2) / EVERY) }, (_, k) => k * EVERY);
  for (const [k, i] of where.entries()) {
    const p = pts[i];
    for (const side of (AKINA ? corner(i) < 0 : k % 2) ? [1, -1] : [-1, 1]) {                       // take turns, but use the other side if there's no room
      const w = wallAt(i, side), at = o => [p.x + p.tz * o * side, p.z - p.tx * o * side], [x, z] = at(w + 1), [hx, hz] = at(w - 1.8);
      if (nearest(x, z).dist < w + 0.4 || pitGap(x, z) < 0.6 || PLACES.some(q => Math.hypot(q.x - x, q.z - z) < 13)) continue;
      list.push({ i, side, w, x, z, y: p.y, hx, hz, angle: Math.atan2(hx - x, hz - z), d: 0 }); break;
    }
  }
  const metal = new THREE.MeshStandardMaterial({ color: "#2b2f3a", roughness: 0.5, metalness: 0.4 });
  const pole = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.08, 0.14, TALL + 1, 8).translate(0, TALL / 2 - 0.5, 0), metal, list.length);
  const arm = new THREE.InstancedMesh(new THREE.BoxGeometry(0.12, 0.12, 3).translate(0, TALL, 1.45), metal, list.length);
  const bulb = new THREE.InstancedMesh(new THREE.BoxGeometry(0.4, 0.12, 0.8).translate(0, TALL - 0.1, 2.7), new THREE.MeshBasicMaterial({ color: bright("#ffb566", 5) }), list.length);
  const tips = [];
  list.forEach((l, n) => {
    m.compose(new THREE.Vector3(l.x, l.y, l.z), turn.setFromAxisAngle(UP, l.angle), one); for (const a of [pole, arm, bulb]) a.setMatrixAt(n, m); tips.push(l.hx, l.y + TALL - 0.2, l.hz);
    // the patch of light: a small sheet that follows the road, so it never sinks into a hill
    const A = 6, B = 4, corner = (a, b) => { const p = pts[wrap(l.i + (a - A / 2) * 4)], o = l.side * Math.min(l.w - 2.5 + (b / B - 0.5) * 19, l.w); return [[p.x + p.tz * o, p.y + 0.1, p.z - p.tx * o], [a / A, b / B]]; };
    for (let a = 0; a < A; a++) for (let b = 0; b < B; b++) for (const [q, r] of [[0, 0], [1, 0], [0, 1], [0, 1], [1, 0], [1, 1]]) { const [xyz, t] = corner(a + q, b + r); pos.push(...xyz); uv.push(...t); }
  });
  pole.castShadow = true; pole.frustumCulled = arm.frustumCulled = bulb.frustumCulled = false; scene.add(pole, arm, bulb);
  const patch = new THREE.BufferGeometry(); patch.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); patch.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  scene.add(new THREE.Mesh(patch, new THREE.MeshBasicMaterial({ map: softDot([[0, 0.8], [0.35, 0.36], [0.7, 0.09], [1, 0]]), color: "#6b3a14", blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide })));
  const halo = new THREE.BufferGeometry(); halo.setAttribute("position", new THREE.Float32BufferAttribute(tips, 3));
  scene.add(new THREE.Points(halo, new THREE.PointsMaterial({ map: softDot([[0, 0.8], [0.12, 0.28], [0.45, 0.06], [1, 0]]), color: "#ff9d4a", size: 7, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })));

  const BULB = bulb.material.color.clone(), patches = scene.children.at(-2).material, halos = scene.children.at(-1).material, PATCH = patches.color.clone(); let power = 1;
  const lights = Array.from({ length: REAL }, () => { const l = new THREE.PointLight("#ff9f50", 0, 36, 1.7); l.visible = false; scene.add(l); return l; });      // off until use() says how many
  let real = REAL;
  return { count: list.length, /** Turn every street lamp up or down: 1 = normal, 0 = a power cut. */ dim(k) { if (k === power) return; power = k; bulb.material.color.copy(BULB).multiplyScalar(0.03 + 0.97 * k); patches.color.copy(PATCH).multiplyScalar(k); halos.opacity = k; }, use(n) { real = n; lights.forEach((l, i) => { l.visible = i < n; }); }, update(x, z) {
    for (const l of list) l.d = Math.hypot(l.hx - x, l.hz - z);
    list.sort((a, b) => a.d - b.d); const edge = Math.min(80, list[real].d);                           // fade out before a light has to move, so you never see it jump
    lights.forEach((light, n) => { const l = list[n]; light.position.set(l.hx, l.y + TALL - 0.5, l.hz); light.intensity = power * LOOK.streetLamps * Math.max(0, Math.min(1, (edge - l.d) / 18)); });
  } };
}
