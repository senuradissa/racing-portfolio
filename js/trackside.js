// Everything around the edge that makes it feel like a race weekend: grandstands, corner names, braking boards, banners, marshals, a bridge and a campsite.
import * as THREE from "three";
import { pts, nearest, toWorld, HALF, N, LENGTH } from "./track.js";
import { land } from "./height.js";
import { wallAt } from "./walls.js";
import { pitGap } from "./pitlane.js";
import { PLACES } from "./projects.js";
import { AKINA } from "./maps.js";
import { changesOften, workshop } from "./build.js";
import { bright, softDot } from "./look.js";

const sliceAt = (px, py) => { const w = toWorld([px, py]); return nearest(w.x, w.z).i; };          // pixels on the same Spa map as track.js
const METRES = 0.514;                       // world units in a metre, going by the speedo
const back = (i, metres) => (i - Math.round(metres * METRES / (LENGTH / N)) + N) % N;
// name, where it starts, and whether it needs braking boards
const CORNERS = [["La Source", sliceAt(40, 892), true], ["Eau Rouge", sliceAt(300, 478)], ["Raidillon", sliceAt(360, 410)], ["Les Combes", sliceAt(1235, 27), true], ["Bruxelles", sliceAt(1560, 215), true], ["Pouhon", sliceAt(1030, 325), true], ["Campus", sliceAt(1330, 580)], ["Stavelot", sliceAt(1520, 825), true], ["Blanchimont", sliceAt(830, 578)], ["Bus Stop", sliceAt(440, 708), true]];
// grandstands: middle slice, side (1 = left), length, rows
const STANDS = [[58, 1, 42, 9], [back(CORNERS[1][1], 20), -1, 26, 7], [back(CORNERS[9][1], 95), 1, 30, 7]];

const spot = (i, side, out) => { const p = pts[((i % N) + N) % N], o = side * out; return { x: p.x + p.tz * o, z: p.z - p.tx * o, y: p.y, p, turn: Math.atan2(-p.tz * side, p.tx * side) }; };      // turn = facing the road
const standFrames = STANDS.map(([i, side, long, rows]) => ({ ...spot(i, side, wallAt(i, side) + 2.6), long, rows, deep: rows * 1.05 + 1 }));
/** Is this spot taken by a grandstand? Trees ask before they grow. */
export const standAt = (x, z, gap) => !AKINA && standFrames.some(f => { const dx = x - f.x, dz = z - f.z, c = Math.cos(f.turn), s = Math.sin(f.turn), a = dx * c - dz * s, b = dx * s + dz * c; return Math.abs(a) < f.long / 2 + gap && b < gap && b > -f.deep - gap; });
const free = (x, z, room) => pitGap(x, z) > room && !standAt(x, z, room) && PLACES.every(p => Math.hypot(p.x - x, p.z - z) > 15 && Math.hypot(p.zx - x, p.zz - z) > 8);

export function buildTrackside(scene, live) {
  let seed = 77; const rnd = () => ((seed = seed * 16807 % 2147483647) - 1) / 2147483646, flat = (color, e) => new THREE.MeshLambertMaterial({ color, ...e });
  const concrete = flat("#7d828d"), steel = flat("#4b505c"), dark = flat("#22252e"), orange = flat("#ff7a1f"), white = flat("#f1eee6"), shop = workshop(), box = (f, w, h, d, x, y, z, m, rx = 0) => { const c = Math.cos(f.turn), s = Math.sin(f.turn); shop.add(new THREE.BoxGeometry(w, h, d).rotateX(rx), m, f.x + x * c + z * s, f.y + y, f.z - x * s + z * c, 0, f.turn); };

  // all the writing goes on one picture, so every sign and banner is drawn in one go
  const ROWS = 32, sheet = document.createElement("canvas"); sheet.width = 1024; sheet.height = ROWS * 64; const g = sheet.getContext("2d"), signs = { pos: [], uv: [] }; let row = 0; g.textAlign = "center"; g.textBaseline = "middle";
  const write = (text, paper, ink) => { const y = row * 64; g.fillStyle = paper; g.fillRect(0, y, 1024, 64); g.fillStyle = ink; g.font = "800 46px 'Segoe UI', system-ui, sans-serif"; g.fillText(text, 512, y + 34, 980); return row++; };
  const quad = (a, b, c, d, r, u0 = 0, u1 = 1) => { const t = 1 - r / ROWS - 0.0006, e = 1 - (r + 1) / ROWS + 0.0006; signs.pos.push(...a, ...b, ...c, ...c, ...b, ...d); signs.uv.push(u0, e, u1, e, u0, t, u0, t, u1, e, u1, t); };      // a b = bottom left and right, c d = top
  const plate = (f, w, h, x, y, z, r, u0, u1) => { const c = Math.cos(f.turn), s = Math.sin(f.turn), at = (dx, dy) => [f.x + (x + dx) * c + z * s, f.y + y + dy, f.z - (x + dx) * s + z * c]; quad(at(-w / 2, -h / 2), at(w / 2, -h / 2), at(-w / 2, h / 2), at(w / 2, h / 2), r, u0, u1); };

  // corner names, standing back from the road and turned to face the cars coming
  const facing = (i, side, out) => { const f = spot(i, side, out); f.turn = Math.atan2(-f.p.tx, -f.p.tz); return f; };
  for (const [name, i, brakes] of CORNERS) {
    for (const side of [1, -1]) { const at = back(i, brakes ? 175 : 55), f = facing(at, side, wallAt(at, side) + 2.4); if (!free(f.x, f.z, 1.5) || nearest(f.x, f.z).dist < wallAt(at, side) + 1) continue; for (const x of [-2, 2]) box(f, 0.14, 3.4, 0.14, x, 1.7, -0.1, steel); box(f, 5.3, 1, 0.1, 0, 3.3, -0.06, dark); plate(f, 5.1, 0.8, 0, 3.3, 0.02, write(name, "#14315e", "#f4efe6"), 0.18, 0.82); break; }
  }
  const metres = Object.fromEntries([150, 100, 50].map(m => [m, write(String(m), "#f4efe6", "#14161c")]));
  for (const [, i, brakes] of CORNERS) if (brakes) for (const m of [150, 100, 50]) for (const side of [1, -1]) { const at = back(i, m), f = facing(at, side, wallAt(at, side) + 0.9); if (pitGap(f.x, f.z) < 0.8 || nearest(f.x, f.z).dist < wallAt(at, side) + 0.3) continue; box(f, 0.1, 2, 0.1, 0, 1, -0.08, steel); box(f, 1.5, 1.05, 0.08, 0, 2.3, -0.05, orange); plate(f, 1.3, 0.85, 0, 2.3, 0.01, metres[m], 0.45, 0.55); }

  // banners on the barriers where they're easy to read: the outside of corners, and the start
  const banners = [["DRIVE MY PORTFOLIO", "#e1263c", "#f4efe6"], ["PRESS M TO JUMP TO A PROJECT", "#14315e", "#f4efe6"], ["SPA BY NIGHT", "#f4efe6", "#14161c"], ["BRAKE LATER", "#ffd166", "#14161c"], ["SIDEWAYS IS FASTER", "#3ec4bc", "#14161c"], ["MADE WITH THREE.JS", "#14161c", "#3ec4bc"]].map(b => write(...b));
  const banner = (start, side, r) => { const LONG = 14; for (let k = 0; k < LONG; k += 2) { const at = (j, y) => { const f = spot(j, side, wallAt((j + N) % N, side) - 0.05); return [f.x, f.y + y, f.z]; }, u0 = k / LONG, u1 = (k + 2) / LONG, a = at(start + k, 0.16), b = at(start + k + 2, 0.16), c = at(start + k, 1.02), d = at(start + k + 2, 1.02); if (pitGap(a[0], a[2]) < 0.6 || pitGap(b[0], b[2]) < 0.6) continue; side > 0 ? quad(a, b, c, d, r, u0, u1) : quad(b, a, d, c, r, 1 - u1, 1 - u0); } };
  [[92, 1, 0], [300, 1, 1], [520, 1, 2], [back(CORNERS[3][1], -40), 1, 3], [back(CORNERS[4][1], -60), 1, 4], [back(CORNERS[5][1], -110), -1, 5], [1900, 1, 0], [2110, 1, 3], [2400, -1, 1], [2640, 1, 4], [back(CORNERS[9][1], 30), 1, 2]].forEach(([i, side, b]) => { banner(i, side, banners[b]); banner(i + 20, side, banners[(b + 3) % banners.length]); });

  // grandstands, full of people
  const people = [], skin = ["#f0c8a0", "#c68a5e", "#8a5a3a", "#e3b088"], shirts = ["#e1263c", "#f4efe6", "#ffd166", "#3ec4bc", "#7fb2ff", "#ff8a3d", "#2b3040", "#b26bff"];
  for (const f of standFrames) {
    f.y = Math.max(land(f.x, f.z).y, f.p.y) - 0.1; const { long, rows } = f, top = rows * 0.72 + 1;
    for (let r = 0; r < rows; r++) { const h = 0.9 + r * 0.72, z = -0.6 - r * 1.05; box(f, long, h + 1, 1.05, 0, h / 2 - 0.5, z, r % 2 ? concrete : steel); for (let k = 0; k < (long - 1) / 0.78; k++) if (rnd() < 0.83) people.push({ f, x: -long / 2 + 0.5 + k * 0.78 + rnd() * 0.16, y: h, z: z + rnd() * 0.2, tall: 0.85 + rnd() * 0.3 }); }
    box(f, long, 1, 0.12, 0, 1.1, 0.02, white); box(f, long + 0.4, top + 4, 0.25, 0, (top + 4) / 2 - 1, -rows * 1.05 - 0.9, dark); box(f, long + 1, 0.22, rows * 1.05 + 2.4, 0, top + 3.5, -rows * 0.52 - 0.4, dark, 0.09); for (let x = -long / 2; x <= long / 2 + 0.1; x += long / 3) box(f, 0.24, top + 4, 0.24, x, (top + 4) / 2 - 1, -rows * 0.62, steel); for (const s of [1, -1]) box(f, 0.14, top, rows * 1.05, s * (long / 2 + 0.05), top / 2 - 0.3, -rows * 0.52 - 0.1, steel);
    shop.add(new THREE.BoxGeometry(long * 0.86, 0.1, 0.3), new THREE.MeshBasicMaterial({ color: bright("#fff0d0", 1.7) }), f.x - Math.sin(f.turn) * rows * 0.5, f.y + top + 3.3, f.z - Math.cos(f.turn) * rows * 0.5, 0, f.turn);
  }
  const o = new THREE.Object3D(), c = new THREE.Color(), crowd = (geometry, colors, lift) => { const m = new THREE.InstancedMesh(geometry, flat("#ffffff", { emissive: "#26221c" }), people.length); people.forEach((q, i) => { const k = Math.cos(q.f.turn), s = Math.sin(q.f.turn); o.position.set(q.f.x + q.x * k + q.z * s, q.f.y + q.y + lift * q.tall, q.f.z - q.x * s + q.z * k); o.rotation.y = q.f.turn; o.scale.setScalar(q.tall); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, c.set(colors[Math.floor(rnd() * colors.length)])); }); m.computeBoundingSphere(); scene.add(m); return m; };
  crowd(new THREE.BoxGeometry(0.46, 0.66, 0.3), shirts, 0.33); crowd(new THREE.IcosahedronGeometry(0.17, 0), skin, 0.84);
  // camera flashes: a few points of light that hop from person to person
  const FLASH = 10, flash = new THREE.BufferGeometry(); flash.setAttribute("position", new THREE.BufferAttribute(new Float32Array(FLASH * 3), 3)); const pops = new THREE.Points(flash, new THREE.PointsMaterial({ map: softDot([[0, 1], [0.2, 0.5], [1, 0]]), color: bright("#ffffff", 2), size: 1.3, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); changesOften(pops).frustumCulled = false; scene.add(pops); let popped = -1;
  live.moving.push(t => { const now = Math.floor(t * 7); if (now === popped) return; popped = now; const p = flash.attributes.position; for (let i = 0; i < FLASH; i++) { const q = people[Math.floor(Math.random() * people.length)], k = Math.cos(q.f.turn), s = Math.sin(q.f.turn); Math.random() < 0.3 ? p.setXYZ(i, q.f.x + q.x * k + q.z * s, q.f.y + q.y + 0.9, q.f.z - q.x * s + q.z * k) : p.setXYZ(i, 0, -500, 0); } p.needsUpdate = true; });

  // marshal posts: an orange hut with a green light panel
  const panels = []; for (let i = 210; i < N; i += 330) for (const side of [-1, 1]) { const f = spot(i, side, wallAt(i, side) + 2.6); if (!free(f.x, f.z, 3) || nearest(f.x, f.z).dist < wallAt(i, side) + 1.8) continue; f.y = land(f.x, f.z).y; box(f, 2.4, 0.3, 2, 0, 1, -0.6, concrete); box(f, 2.4, 1.2, 0.1, 0, 1.7, 0.35, orange); box(f, 0.1, 2.9, 2, -1.15, 2.2, -0.6, orange); box(f, 0.1, 2.9, 2, 1.15, 2.2, -0.6, orange); box(f, 2.9, 0.16, 2.6, 0, 3.7, -0.5, white); box(f, 2.3, 1.6, 1.9, 0, 0.2, -0.6, concrete); panels.push(f); box(f, 1.3, 0.9, 0.16, 0, 4.4, 0.3, dark); shop.add(new THREE.PlaneGeometry(1.1, 0.7), new THREE.MeshBasicMaterial({ color: bright("#2dff7a", 1.3) }), f.x + Math.sin(f.turn) * 0.4, f.y + 4.4, f.z + Math.cos(f.turn) * 0.4, 0, f.turn); break; }

  // a footbridge over the Kemmel straight, high enough for every camera
  { const i = sliceAt(820, 177), p = pts[i], f = { x: p.x, y: p.y, z: p.z, turn: Math.atan2(-p.tx, -p.tz) }, span = wallAt(i, 1) + wallAt(i, -1) + 7; for (const s of [1, -1]) { const x = s * (span / 2 - 1); box(f, 1.1, 11.4, 2.4, x, 4.2, 0, steel); box(f, 1.8, 0.5, 3.2, x, 0, 0, concrete); } box(f, span + 1, 0.5, 2.6, 0, 9.6, 0, steel); for (const z of [1.3, -1.3]) box(f, span + 1, 1.5, 0.14, 0, 10.5, z, dark); const r = write("DRIVE MY PORTFOLIO", "#14161c", "#f4efe6"); plate(f, 20, 1.25, 0, 10.5, 1.39, r); plate({ ...f, turn: f.turn + Math.PI }, 20, 1.25, 0, 10.5, 1.39, r); }

  // the campsite: glowing tents in a clearing by the long straight
  const camp = spot(sliceAt(700, 222), 1, 52), tents = []; for (let k = 0; k < 60 && tents.length < 14; k++) { const x = camp.x + (rnd() - 0.5) * 60, z = camp.z + (rnd() - 0.5) * 34; if (nearest(x, z).dist > 24 && tents.every(t => Math.hypot(t.x - x, t.z - z) > 5)) tents.push({ x, z }); }
  const tentGeo = new THREE.CylinderGeometry(1.5, 1.5, 3.2, 3, 1).rotateX(Math.PI / 2).rotateZ(Math.PI / 2 * 0).translate(0, 0.72, 0), cloth = new THREE.InstancedMesh(tentGeo, flat("#ffffff", { emissive: "#4a3318" }), tents.length); tents.forEach((t, i) => { o.position.set(t.x, land(t.x, t.z).y, t.z); o.rotation.y = rnd() * 6; o.scale.setScalar(0.9 + rnd() * 0.5); o.updateMatrix(); cloth.setMatrixAt(i, o.matrix); cloth.setColorAt(i, c.set(["#d9822b", "#c9463d", "#3f8f8a", "#d8b04a"][i % 4])); }); cloth.computeBoundingSphere(); cloth.castShadow = true; scene.add(cloth);

  shop.finish(scene);
  const t = new THREE.CanvasTexture(sheet); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const words = new THREE.BufferGeometry(); words.setAttribute("position", new THREE.Float32BufferAttribute(signs.pos, 3)); words.setAttribute("uv", new THREE.Float32BufferAttribute(signs.uv, 2)); words.computeVertexNormals(); const sign = new THREE.Mesh(words, flat("#ffffff", { map: t, emissiveMap: t, emissive: "#5a5a5a" })); sign.receiveShadow = true; scene.add(sign);
  return { tents, corners: CORNERS, rows: row };
}
export const campAt = (x, z) => { if (AKINA) return false; const c = spot(sliceAt(700, 222), 1, 52); return Math.hypot(x - c.x, (z - c.z) * 1.5) < 30; };
