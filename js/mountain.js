// Mount Akina: everything beside the road that isn't a tree. Banks, guardrails, stone walls, arrow boards, mirrors, people watching, the car park at the top and the town below.
import * as THREE from "three";
import { pts, corner, nearest, wrap, HALF, N, START, FINISH } from "./track.js";
import { LOT, land } from "./height.js";
import { AKINA } from "./maps.js";
import { wallAt } from "./walls.js";
import { PLACES } from "./projects.js";
import { groundShade } from "./scenery.js";
import { SURFACE, bright, softDot, worldPattern } from "./look.js";
import { workshop } from "./build.js";

const beside = (i, side, out) => { const p = pts[wrap(i)]; return [p.x + p.tz * side * out, p.z - p.tx * side * out]; };
/** Every tight bend: the slice where it's tightest, and which side is the outside (1 = left). */
export const HAIRPINS = []; if (AKINA) for (let i = 20; i < N - 20; i++) { const k = Math.abs(corner(i)); if (k < 0.055) continue; const last = HAIRPINS.at(-1); if (last && i - last.i < 45) { if (k > last.k) Object.assign(last, { i, k, out: -Math.sign(corner(i)) }); } else HAIRPINS.push({ i, k, out: -Math.sign(corner(i)) }); }

// A stone wall where the mountain rises beside the road, a guardrail where it falls away. Smoothed, so it doesn't keep changing its mind
const rises = {}; if (AKINA) for (const side of [1, -1]) { const raw = pts.map((p, i) => { const [x, z] = beside(i, side, HALF + 8); return land(x, z).y - p.y > 1.1 ? 1 : 0; }); rises[side] = raw.map((_, i) => { let s = 0; for (let k = -14; k <= 14; k++) s += raw[wrap(i + k)]; return s > 14.5; }); }
const mesh = (pos, col, material) => { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); const m = new THREE.Mesh(g, material); m.castShadow = m.receiveShadow = true; return m; };

/** The ground close to the road, in much finer pieces than the rest of the land: a concrete gutter deep enough to drop a wheel into, then the bank going up or down. */
export function layBanks(scene) {
  const OUT = [HALF - 0.15, HALF + 0.02, HALF + 0.08, HALF + 0.78, HALF + 0.84, HALF + 1, 7.6, 8.5, 9.6, 11, 12.6, 14.4, 16.4, 17.4], GUTTER = new THREE.Color("#757a84"), K = OUT.length, pos = [], col = [], index = [];
  for (const side of [1, -1]) {
    const base = pos.length / 3, mine = [], rows = []; for (let i = 0; i < N; i += 2) rows.push(i); if (rows.at(-1) !== N - 1) rows.push(N - 1);
    for (const i of rows) { const p = pts[i], most = Math.sign(p.bend) === side ? Math.max(HALF + 1, 0.92 / (Math.abs(p.bend) + 1e-6)) : 1e9;
      OUT.forEach((o, k) => { const d = Math.min(o, most), [x, z] = beside(i, side, d), y = k < 8 ? p.y : land(x, z).y, c = k < 6 ? GUTTER.toArray().map(v => v * (k === 2 || k === 3 ? 0.42 : 1.1)) : groundShade(x, z); pos.push(x, y - (k === 2 || k === 3 ? 0.26 : k === K - 1 ? 1.2 : -0.02 * (k === 1 || k === 4)), z); col.push(...c); mine.push(k < 8 || nearest(x, z).dist > d - 1.4); }); }
    for (let r = 0; r < rows.length - 1; r++) for (let k = 0; k < K - 1; k++) { const a = r * K + k, b = a + K; if (!mine[a + 1] && !mine[b + 1]) continue; const q = [a, b, a + 1, b + 1].map(v => v + base); side > 0 ? index.push(q[0], q[1], q[2], q[2], q[1], q[3]) : index.push(q[0], q[2], q[1], q[1], q[2], q[3]); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); g.setIndex(index); g.computeVertexNormals(); const m = new THREE.Mesh(worldPattern(g), SURFACE.grass); m.receiveShadow = true; scene.add(m);
}

function rails(scene) {
  const pos = [], col = [], c = new THREE.Color(), STEEL = [[0, 0.4], [-0.06, 0.47], [-0.06, 0.53], [0, 0.6], [-0.06, 0.67], [-0.06, 0.73], [0, 0.8]], STONE = [[0, -0.3], [0.08, 1.15], [0.5, 1.15], [0.5, 0.2]], posts = [], eyes = [];
  for (const side of [1, -1]) for (let i = 0; i < N - 1; i += 2) {
    const j = Math.min(N - 1, i + 2), wall = rises[side][i], shape = wall ? STONE : STEEL, at = (n, [o, y]) => { const [x, z] = beside(n, side, wallAt(n, side) + o); return [x, pts[n].y + y, z]; };
    for (let k = 0; k < shape.length - 1; k++) { const A = at(i, shape[k]), B = at(i, shape[k + 1]), C = at(j, shape[k]), D = at(j, shape[k + 1]); pos.push(...A, ...C, ...B, ...B, ...C, ...D); const n = Math.sin(i * 7.3) * 0.5 + 0.5; wall ? c.set("#868a86").multiplyScalar(0.72 + 0.2 * n) : c.set("#dfe3e8"); for (let v = 0; v < 6; v++) col.push(c.r, c.g, c.b); }
    if (!wall && i % 4 === 0) posts.push([...beside(i, side, wallAt(i, side) + 0.1), pts[i].y]);
    if (i % 12 === 0) eyes.push([...beside(i, side, wallAt(i, side) + (wall ? 0.1 : -0.02)), pts[i].y + (wall ? 1.24 : 0.88), side]);
  }
  for (const end of [0, N - 1]) for (let o = -wallAt(end, -1); o < wallAt(end, 1); o += 1) for (let k = 0; k < STEEL.length - 1; k++) { const p = pts[end], s = end ? 1 : -1, at = (off, [d, y]) => [p.x + p.tz * off + p.tx * s * (d + 0.1), p.y + y, p.z - p.tx * off + p.tz * s * (d + 0.1)], A = at(o, STEEL[k]), B = at(o, STEEL[k + 1]), C = at(o + 1, STEEL[k]), D = at(o + 1, STEEL[k + 1]); pos.push(...A, ...C, ...B, ...B, ...C, ...D); for (let v = 0; v < 6; v++) col.push(0.75, 0.1, 0.12); }      // across both ends of the road
  scene.add(mesh(pos, col, SURFACE.barrier)); const m = new THREE.Matrix4();
  const post = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.06, 0.06, 1.3, 6).translate(0, 0.15, 0), new THREE.MeshLambertMaterial({ color: "#aeb3bb" }), posts.length); posts.forEach(([x, z, y], n) => post.setMatrixAt(n, m.makeTranslation(x, y, z))); post.frustumCulled = false; scene.add(post);
  const eye = new THREE.InstancedMesh(new THREE.BoxGeometry(0.11, 0.11, 0.11), new THREE.MeshBasicMaterial(), eyes.length); eyes.forEach(([x, z, y, side], n) => { eye.setMatrixAt(n, m.makeTranslation(x, y, z)); eye.setColorAt(n, side > 0 ? bright("#ffffff", 1.1) : bright("#ff8a2a", 1.5)); }); eye.frustumCulled = false; scene.add(eye);      // reflectors: white on your left, orange on your right
}

/** One sheet holds all the writing and arrows, so every board is drawn in one go. */
function boards(scene) {
  const CELLS = 8, sheet = document.createElement("canvas"); sheet.width = 1024; sheet.height = CELLS * 128; const g = sheet.getContext("2d"), pos = [], uv = []; let row = 0; g.textAlign = "center"; g.textBaseline = "middle";
  const text = (words, paper, ink) => { g.fillStyle = paper; g.fillRect(0, row * 128, 1024, 128); g.fillStyle = ink; g.font = '800 78px "Yu Gothic", "Hiragino Sans", "Noto Sans JP", "Segoe UI", sans-serif'; g.fillText(words, 512, row * 128 + 68, 960); return row++; };
  const arrows = (() => { g.fillStyle = "#14161c"; g.fillRect(0, row * 128, 1024, 128); g.fillStyle = "#ffcf33"; for (let k = 0; k < 2; k++) { const x = k * 128; g.beginPath(); for (const [a, b] of k ? [[24, 14], [62, 14], [108, 64], [62, 114], [24, 114], [70, 64]] : [[104, 14], [66, 14], [20, 64], [66, 114], [104, 114], [58, 64]]) g.lineTo(x + a, row * 128 + b); g.fill(); } return row++; })();
  const plate = (x, y, z, turn, w, h, r, u0 = 0, u1 = 1) => { const c = Math.cos(turn), s = Math.sin(turn), at = (a, b) => [x + a * c, y + b, z - a * s], t = 1 - r / CELLS - 0.001, e = 1 - (r + 1) / CELLS + 0.001; pos.push(...at(-w / 2, -h / 2), ...at(w / 2, -h / 2), ...at(-w / 2, h / 2), ...at(-w / 2, h / 2), ...at(w / 2, -h / 2), ...at(w / 2, h / 2)); uv.push(u0, e, u1, e, u0, t, u0, t, u1, e, u1, t); };
  return { text, plate, arrow: (x, y, z, turn, size, left) => plate(x, y, z, turn, size, size, arrows, left ? 0.002 : 0.127, left ? 0.123 : 0.248), finish() { const t = new THREE.CanvasTexture(sheet); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const q = new THREE.BufferGeometry(); q.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); q.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); q.computeVertexNormals(); scene.add(new THREE.Mesh(q, new THREE.MeshLambertMaterial({ map: t, emissiveMap: t, emissive: "#6a6a6a" }))); } };
}

export function buildMountain(scene, live) {
  let seed = 86; const rnd = () => ((seed = seed * 16807 % 2147483647) - 1) / 2147483646, flat = (color, e) => new THREE.MeshLambertMaterial({ color, ...e }), steel = flat("#8d929c"), dark = flat("#22252e"), wood = flat("#6a4a32"), orange = flat("#ff7a1f", { emissive: "#3a1604" }), shop = workshop(), signs = boards(scene);
  const box = (x, y, z, w, h, d, m, turn = 0) => shop.add(new THREE.BoxGeometry(w, h, d), m, x, y, z, 0, turn), downhill = i => Math.atan2(-pts[i].tx, -pts[i].tz);      // turned to face the cars coming down
  rails(scene);

  // arrow boards round the outside of each bend, and a round mirror where you can't see what's coming
  for (let i = 30; i < N - 30; i += 7) { const k = corner(i), out = -Math.sign(k); if (Math.abs(k) < 0.05) continue; const [x, z] = beside(i, out, wallAt(i, out) + 0.75); if (nearest(x, z).dist < wallAt(i, out)) continue; const y = Math.max(land(x, z).y, pts[i].y), p = pts[i], turn = Math.atan2(-p.tx - p.tz * out * 0.9, -p.tz + p.tx * out * 0.9); box(x, y + 0.7, z, 0.08, 1.8, 0.08, steel); box(x, y + 1.75, z, 1.02, 1.02, 0.05, dark, turn); signs.arrow(x + Math.sin(turn) * 0.04, y + 1.75, z + Math.cos(turn) * 0.04, turn, 0.94, k > 0); }
  const glass = new THREE.MeshStandardMaterial({ color: "#c9d4e6", roughness: 0.06, metalness: 1, envMapIntensity: 2.2 });
  for (const { i, out } of HAIRPINS) { const n = wrap(i + 4), [x, z] = beside(n, out, wallAt(n, out) + 1.5); if (nearest(x, z).dist < wallAt(n, out) + 0.8) continue; const y = Math.max(land(x, z).y, pts[n].y), turn = Math.atan2(-pts[n].tz * out, pts[n].tx * out); shop.add(new THREE.CylinderGeometry(0.07, 0.07, 3.8, 8), orange, x, y + 1.6, z); shop.add(new THREE.CylinderGeometry(0.62, 0.62, 0.1, 24).rotateX(Math.PI / 2), orange, x, y + 3.3, z, 0, turn); shop.add(new THREE.SphereGeometry(0.9, 20, 8, 0, 7, 0, 0.68).translate(0, -0.66, 0).rotateX(Math.PI / 2), glass, x + Math.sin(turn) * 0.05, y + 3.3, z + Math.cos(turn) * 0.05, 0, turn); }

  // people who walked up to watch, standing behind the barrier on the outside of the tight bends
  const people = []; for (const { i, out } of HAIRPINS) for (let n = 0; n < 11; n++) { const at = wrap(i + Math.round((rnd() - 0.35) * 26)), [x, z] = beside(at, out, wallAt(at, out) + 1.3 + rnd() * 1.6); if (nearest(x, z).dist < wallAt(at, out) + 1) continue; people.push({ x, z, y: Math.max(land(x, z).y, pts[at].y - 0.6), turn: Math.atan2(-pts[at].tz * out, pts[at].tx * out) + (rnd() - 0.5), tall: 0.9 + rnd() * 0.25 }); }
  for (let n = 0; n < 14; n++) { const at = START - 6 + Math.round(rnd() * 26), side = -LOT.side, [x, z] = beside(at, side, wallAt(at, side) + 1 + rnd() * 1.6); people.push({ x, z, y: Math.max(land(x, z).y, pts[at].y - 0.4), turn: Math.atan2(-pts[at].tz * side, pts[at].tx * side), tall: 0.9 + rnd() * 0.25 }); }
  const o = new THREE.Object3D(), c = new THREE.Color(), crowd = (geometry, colours, lift) => { const m = new THREE.InstancedMesh(geometry, flat("#ffffff", { emissive: "#1c1a18" }), people.length); people.forEach((q, n) => { o.position.set(q.x, q.y + lift * q.tall, q.z); o.rotation.y = q.turn; o.scale.setScalar(q.tall); o.updateMatrix(); m.setMatrixAt(n, o.matrix); m.setColorAt(n, c.set(colours[Math.floor(rnd() * colours.length)])); }); m.frustumCulled = false; m.castShadow = true; scene.add(m); };
  crowd(new THREE.BoxGeometry(0.34, 0.85, 0.24).translate(0, 0.42, 0), ["#23262f", "#2f3e5c", "#3b3f48"], 0); crowd(new THREE.BoxGeometry(0.5, 0.66, 0.3).translate(0, 1.15, 0), ["#e1263c", "#f4efe6", "#ffd166", "#3ec4bc", "#7fb2ff", "#2b3040", "#5a6b3c"], 0); crowd(new THREE.IcosahedronGeometry(0.17, 1).translate(0, 1.66, 0), ["#f0c8a0", "#e3b088", "#c68a5e"], 0);

  // the car park at the top: tarmac, painted bays, a drinks machine, and the cars you're not driving
  const { side, from, to, y } = LOT, road = [], tint = [], lot = (i, out, up = 0.06) => { const [x, z] = beside(i, side, out); return [x, y + up, z]; };
  for (let i = from; i < to; i += 2) { const A = lot(i, 7.4), B = lot(i, 20), C = lot(i + 2, 7.4), D = lot(i + 2, 20); side > 0 ? road.push(...A, ...C, ...B, ...B, ...C, ...D) : road.push(...A, ...B, ...C, ...C, ...B, ...D); for (let v = 0; v < 6; v++) tint.push(0.1, 0.11, 0.135); }
  const tarmac = mesh(road, tint, SURFACE.road); worldPattern(tarmac.geometry); tarmac.castShadow = false; scene.add(tarmac);
  // evenly spaced by real distance, because the inside of a curve is shorter than the road beside it
  const BAYS = 12, white = flat("#f4efe6"), bays = [], run = []; for (let i = from + 2; i < to - 1; i += 0.25) { const k = Math.floor(i), f = i - k, [ax, , az] = lot(k, 15.5), [bx, , bz] = lot(k + 1, 15.5), x = ax + (bx - ax) * f, z = az + (bz - az) * f, last = run.at(-1); run.push({ x, z, i: k, d: last ? last.d + Math.hypot(x - last.x, z - last.z) : 0 }); }
  const step = run.at(-1).d / BAYS, place = d => run.find(q => q.d >= d) ?? run.at(-1); for (let n = 0; n <= BAYS; n++) { const e = place(n * step), p = pts[e.i]; box(e.x, y + 0.075, e.z, 0.12, 0.02, 7, white, Math.atan2(p.tz, -p.tx)); if (n === BAYS) break; const m = place((n + 0.5) * step), q = pts[m.i], frame = new THREE.Object3D(); frame.rotation.y = Math.atan2(-q.tz * side, q.tx * side); frame.position.set(m.x + Math.sin(frame.rotation.y) * 4.2, y - 0.02, m.z + Math.cos(frame.rotation.y) * 4.2); bays.push(frame); }      // noses towards the road
  [["#d8233a", "#ffe9c9"], ["#2a62d8", "#d9ecff"]].forEach(([paint, light], n) => { const i = to - 3, [x, , z] = lot(i, 10.5 + n * 1.5), turn = Math.atan2(-pts[i].tx, -pts[i].tz), f = [Math.sin(turn), Math.cos(turn)], r = [Math.cos(turn), -Math.sin(turn)]; box(x, y + 1.05, z, 1.2, 2.05, 0.8, flat(paint, { emissive: paint, emissiveIntensity: 0.18 }), turn); shop.add(new THREE.PlaneGeometry(1, 1.05), new THREE.MeshBasicMaterial({ color: bright(light, 1.15) }), x + f[0] * 0.41, y + 1.4, z + f[1] * 0.41, 0, turn); for (let a = 0; a < 5; a++) for (let b = 0; b < 3; b++) box(x + f[0] * 0.43 + r[0] * (a - 2) * 0.18, y + 1.08 + b * 0.32, z + f[1] * 0.43 + r[1] * (a - 2) * 0.18, 0.09, 0.2, 0.03, flat(["#c9332f", "#2f7a3a", "#f0b429", "#2a62d8", "#14161c"][(a + b) % 5]), turn); });

  // signs: the name at the top, the way down, and a banner over the finish
  { const i = START + 16, s = -side, [x, z] = beside(i, s, wallAt(i, s) + 2), yy = Math.max(land(x, z).y, pts[i].y), turn = downhill(i) - s * 0.35; for (const a of [-2.3, 2.3]) box(x + Math.cos(turn) * a, yy + 1.2, z - Math.sin(turn) * a, 0.28, 4, 0.28, wood, turn); box(x, yy + 2.6, z, 5.4, 1.25, 0.16, wood, turn); signs.plate(x + Math.sin(turn) * 0.1, yy + 2.6, z + Math.cos(turn) * 0.1, turn, 5, 0.95, signs.text("秋名山  MT. AKINA", "#3a271a", "#f4e9d2"), 0.08, 0.92); }
  { const i = START + 60, [x, z] = beside(i, side, wallAt(i, side) + 1.6), yy = Math.max(land(x, z).y, pts[i].y), turn = downhill(i); for (const a of [-1.5, 1.5]) box(x + Math.cos(turn) * a, yy + 1.3, z - Math.sin(turn) * a, 0.1, 3.6, 0.1, steel, turn); box(x, yy + 2.8, z, 4.3, 0.95, 0.06, steel, turn); signs.plate(x + Math.sin(turn) * 0.04, yy + 2.8, z + Math.cos(turn) * 0.04, turn, 4.2, 0.85, signs.text("伊香保 Ikaho  ↓", "#14428c", "#ffffff"), 0.14, 0.86); }
  { const i = FINISH, p = pts[i], turn = downhill(i), L = wallAt(i, 1) + 0.9, R = wallAt(i, -1) + 0.9, mid = (L - R) / 2, x = p.x + p.tz * mid, z = p.z - p.tx * mid, r = signs.text("ゴール  FINISH", "#e1263c", "#ffffff"); for (const [s, w] of [[1, L], [-1, R]]) { const [a, b] = beside(i, s, w); box(a, p.y + 3.2, b, 0.32, 7.6, 0.32, steel, turn); } box(x, p.y + 6.6, z, L + R, 1.3, 0.14, dark, turn); for (const q of [0, Math.PI]) signs.plate(x + Math.sin(turn + q) * 0.09, p.y + 6.6, z + Math.cos(turn + q) * 0.09, turn + q, Math.min(10.5, L + R - 1), 1.15, r, 0.05, 0.95); box(x, p.y + 7.35, z, L + R, 0.08, 0.3, new THREE.MeshBasicMaterial({ color: bright("#fff0d0", 2) }), turn); }
  signs.finish(); shop.finish(scene);

  // the town at the foot of the mountain: streets of tiny lights that you look down on all the way
  const spots = [], tones = [], WARM = ["#ffc27a", "#ffd9a0", "#fff1d6", "#ffab5e", "#cfe0ff"].map(h => new THREE.Color(h)), end = pts[N - 1];
  for (let n = 0; n < 1500; n++) { const a = rnd() * 6.283, r = 60 + 330 * rnd() ** 0.8; let x = end.x + 260 + Math.cos(a) * r * 1.25, z = end.z + 40 + Math.sin(a) * r; if (n % 3) { x = Math.round(x / 34) * 34 + (rnd() - 0.5) * 3; } else z = Math.round(z / 42) * 42 + (rnd() - 0.5) * 3; if (nearest(x, z).dist < 55) continue; spots.push(x, land(x, z).y + 2 + rnd() * 4, z); c.copy(WARM[Math.floor(rnd() * 5)]).multiplyScalar(0.35 + rnd() * 0.9); tones.push(c.r, c.g, c.b); }
  const town = new THREE.BufferGeometry(); town.setAttribute("position", new THREE.Float32BufferAttribute(spots, 3)); town.setAttribute("color", new THREE.Float32BufferAttribute(tones, 3)); const lights = new THREE.Points(town, new THREE.PointsMaterial({ map: softDot([[0, 1], [0.25, 0.55], [1, 0]]), vertexColors: true, size: 5, sizeAttenuation: true, fog: false, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); lights.frustumCulled = false; scene.add(lights);
  return { still: [], bays };
}
