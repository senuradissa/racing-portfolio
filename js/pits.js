// What the pits look like: the lane, painted boxes, garages, pit wall and signs. The shape comes from pitlane.js.
import * as THREE from "three";
import { pit, garageAt, GARAGES, GARAGE_WIDTH as W, LANE, BOXES } from "./pitlane.js";
import { pts, HALF } from "./track.js";
import { land } from "./height.js";
import { outsideTrack } from "./walls.js";
import { joinMeshes } from "./build.js";
import { SURFACE, GRASS, bright, worldPattern, softDot } from "./look.js";

export const MINE = 3, BAYS = [2, 4, 1, 5, 0, 6];   // which garage is About Me, and where the cars you're not driving wait
const TEAM = ["#e1263c", "#ff8a3d", "#f4efe6", "#ffd166", "#3ec4bc", "#7fb2ff", "#b26bff"];

/** A strip along the pit lane between two distances to its right, laid over the ground. from and to can change along the way. */
function strip(from, to, lift, color, material, keep = () => true) {
  const pos = [], uv = [], col = [], c = new THREE.Color(color), at = (p, r) => { const x = p.x - p.tz * r, z = p.z + p.tx * r; return [x, land(x, z).y + lift, z]; };
  for (let j = 0; j < pit.length - 1; j++) {
    const a = pit[j], b = pit[j + 1], a0 = from(a), a1 = to(a), b0 = from(b), b1 = to(b), n = Math.max(1, Math.ceil((a1 - a0) / 2)); if (!keep(a, j)) continue;
    for (let k = 0; k < n; k++) {
      const s = k / n, t = (k + 1) / n, P = at(a, a0 + (a1 - a0) * s), Q = at(b, b0 + (b1 - b0) * s), R = at(a, a0 + (a1 - a0) * t), S = at(b, b0 + (b1 - b0) * t);
      pos.push(...P, ...R, ...Q, ...Q, ...R, ...S); for (let i = 0; i < 6; i++) col.push(c.r, c.g, c.b);
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
  const m = new THREE.Mesh(worldPattern(g), material); m.receiveShadow = true; return m;
}
function board(w, h, draw) {
  const c = document.createElement("canvas"); c.height = 128; c.width = Math.round(128 * w / h); const g = c.getContext("2d"); g.textAlign = "center"; g.textBaseline = "middle"; draw(g, c.width, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t }));
}
const words = (text, back, ink) => (g, w, h) => { g.fillStyle = back; g.fillRect(0, 0, w, h); g.fillStyle = ink; g.font = `800 ${h * 0.62}px "Segoe UI", system-ui, sans-serif`; g.fillText(text, w / 2, h * 0.54, w * 0.9); };

export function buildPits(scene) {
  const still = [];                          // groups that main.js can hide when they're far away
  const clear = r => p => outsideTrack(p.x - p.tz * r(p), p.z + p.tx * r(p)) > 0, onRoad = p => { let m = Infinity; for (const q of pts) m = Math.min(m, (q.x - p.x) ** 2 + (q.z - p.z) ** 2); return m < (HALF - LANE) ** 2; };
  scene.add(strip(() => -LANE, p => p.right, 0.045, "#5a5f6b", SURFACE.road, p => !onRoad(p)));
  scene.add(strip(p => p.right, p => p.right + 1.6, 0.02, GRASS, SURFACE.grass, clear(p => p.right + 1)), strip(() => -LANE - 1.6, () => -LANE, 0.02, GRASS, SURFACE.grass, clear(() => -LANE - 1)));
  scene.add(strip(() => -LANE + 0.1, () => -LANE + 0.35, 0.07, "#f4efe6", SURFACE.paint, clear(() => -LANE)), strip(() => LANE - 0.25, () => LANE, 0.07, "#f4efe6", SURFACE.paint, clear(() => LANE)));

  // the edges: a barrier all the way along, except where the lane crosses the track or there's a garage
  const pos = [], col = [], c = new THREE.Color("#b9bec8"), H = 1.15, T = 0.35;
  for (const side of [1, -1]) for (let j = 0; j < pit.length - 1; j++) {
    const a = pit[j], b = pit[j + 1], r = p => side > 0 ? p.right : -LANE; if (side > 0 && a.right > BOXES - 0.05) continue;
    const at = (p, extra, y) => { const o = r(p) + side * extra, x = p.x - p.tz * o, z = p.z + p.tx * o; return [x, land(x, z).y + y, z]; };
    const [ax, , az] = at(a, 0, 0); if (outsideTrack(ax, az) <= 0) continue;
    for (const [e0, y0, e1, y1] of [[0, -0.5, 0, H], [0, H, T, H], [T, H, T, -0.8]]) { const A = at(a, e0, y0), B = at(a, e1, y1), C = at(b, e0, y0), D = at(b, e1, y1); pos.push(...A, ...C, ...B, ...B, ...C, ...D); for (let k = 0; k < 6; k++) col.push(c.r, c.g, c.b); }
  }
  const wall = new THREE.BufferGeometry(); wall.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); wall.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); wall.computeVertexNormals();
  const walls = new THREE.Mesh(wall, SURFACE.barrier); walls.castShadow = walls.receiveShadow = true; scene.add(walls);

  // garages. Every one is the same set of blocks, so each block is drawn once for all of them
  const frames = Array.from({ length: GARAGES }, (_, n) => { const p = garageAt(n), r = BOXES + 0.35, g = new THREE.Object3D(); g.position.set(p.x - p.tz * r, 0, p.z + p.tx * r); g.position.y = land(p.x, p.z).y; g.rotation.y = Math.atan2(p.tz, -p.tx); g.updateMatrix(); return g; });
  const m = new THREE.Matrix4(), paint = new THREE.Color(), every = frames.map((_, n) => n), upstairs = every.filter(n => n !== MINE);
  const block = (w, h, d, x, y, z, material, list = every, colours) => {
    const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(w, h, d).translate(x, y, z), material, list.length);
    list.forEach((n, i) => { mesh.setMatrixAt(i, m.copy(frames[n].matrix)); if (colours) mesh.setColorAt(i, paint.set(TEAM[n]).multiplyScalar(colours)); }); mesh.castShadow = !material.isMeshBasicMaterial; mesh.receiveShadow = true; mesh.computeBoundingSphere(); scene.add(mesh); return mesh;
  };
  const inside = new THREE.MeshLambertMaterial({ color: "#8f96a6", emissive: "#5a6070" }), outer = new THREE.MeshLambertMaterial({ color: "#c9ccd4" }), dark = new THREE.MeshLambertMaterial({ color: "#23262f" });
  block(W, 0.3, 9, 0, -0.07, -4.5, new THREE.MeshLambertMaterial({ color: "#5b606c", emissive: "#23262e" })); block(W, 4.6, 0.3, 0, 2.3, -9, inside); block(0.3, 4.6, 9, -W / 2, 2.3, -4.5, inside); block(0.3, 4.6, 9, W / 2, 2.3, -4.5, inside, [0, GARAGES - 1]);
  block(W, 0.45, 10.4, 0, 4.85, -4.1, outer); block(W, 0.95, 0.25, 0, 4.4, 1.05, new THREE.MeshBasicMaterial(), every, 0.75);
  block(W - 1.4, 0.06, 0.35, 0, 4.58, -2, new THREE.MeshBasicMaterial({ color: bright("#e8f0ff", 2.6) })); block(W - 1.4, 0.06, 0.35, 0, 4.58, -6, new THREE.MeshBasicMaterial({ color: bright("#e8f0ff", 2.6) }));
  block(1.9, 1.1, 0.7, -W / 2 + 1.3, 0.62, -8.4, new THREE.MeshLambertMaterial(), every, 0.8); block(1.2, 0.8, 0.8, W / 2 - 1, 0.45, -8.3, dark);                    // tool chests
  block(W, 2.3, 7, 0, 6.2, -5.2, outer, upstairs); block(W - 0.8, 1.3, 0.1, 0, 6.3, -1.68, new THREE.MeshBasicMaterial({ color: "#c9964f" }), upstairs); block(W, 0.3, 8.6, 0, 7.5, -4.7, dark, upstairs);
  for (const x of [-1.9, 1.9]) block(0.1, 1.4, 0.12, x, 6.3, -1.62, dark, upstairs);
  const lines = [], spills = [], lineMat = new THREE.MeshLambertMaterial({ vertexColors: true }), spillMat = new THREE.MeshBasicMaterial({ map: glow, color: "#5b6478", blending: THREE.AdditiveBlending, transparent: true, depthWrite: false });
  frames.forEach((f, n) => {
    const g = new THREE.Group(); g.position.copy(f.position); g.rotation.copy(f.rotation); scene.add(g); still.push(g);
    if (n !== MINE) { const s = board(1.1, 0.8, words(String(n + 1), "#14161c", "#f4efe6")); s.position.set(0, 4.4, 1.2); g.add(s); }
    // the box painted on the ground
    const c = paint.set(TEAM[n]); for (const [w, d, x, z] of [[0.14, 5.6, -W / 2 + 0.5, 3.4], [0.14, 5.6, W / 2 - 0.5, 3.4], [W - 1, 0.14, 0, 6.2]]) { const q = new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(x, 0.08, z).applyMatrix4(f.matrix).toNonIndexed(); q.setAttribute("color", new THREE.Float32BufferAttribute(Array.from({ length: 6 }, () => [c.r, c.g, c.b]).flat(), 3)); lines.push(new THREE.Mesh(q, lineMat)); }
    spills.push(new THREE.Mesh(new THREE.PlaneGeometry(W * 1.7, 13).rotateX(-Math.PI / 2).translate(0, 0.1, 2.5).applyMatrix4(f.matrix).toNonIndexed(), spillMat));      // light spilling out of the door
  });
  const marks = joinMeshes(lines); marks.receiveShadow = true; scene.add(marks, joinMeshes(spills));

  // the pit wall, with two team desks (none by your garage, or it blocks the camera), and signs on the way in
  for (const n of [1, 5]) {
    const p = garageAt(n), g = new THREE.Group(), x = p.x + p.tz * 5, z = p.z - p.tx * 5; g.position.set(x, land(x, z).y, z); g.rotation.y = Math.atan2(p.tz, -p.tx); scene.add(g); still.push(g);
    const add = (w, h, d, y, zz, mat) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); b.position.set(0, y, zz); b.castShadow = true; g.add(b); };
    add(4.4, 1.2, 1.1, 0.6, 0, dark); add(4.6, 0.12, 1.7, 2.9, 0, new THREE.MeshLambertMaterial({ color: TEAM[n] })); for (const s of [-2.1, 2.1]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.8, 0.1), dark); b.position.set(s, 1.5, 0); g.add(b); }
    const screens = board(3.8, 0.7, (q, w, h) => { q.fillStyle = "#0c0e14"; q.fillRect(0, 0, w, h); ["#3ec4bc", "#ffd166", "#b26bff", "#e1263c"].forEach((k, i) => { q.fillStyle = k; for (let r = 0; r < 5; r++) q.fillRect(w * i / 4 + 12, 14 + r * 21, 40 + (i * 37 + r * 53) % 90, 9); }); }); screens.position.set(0, 1.75, 0.3); g.add(screens);
  }
  const sign = (j, right, w, h, y, draw) => { const p = pit[j], x = p.x - p.tz * right, z = p.z + p.tx * right, s = board(w, h, draw); s.position.set(x, land(x, z).y + y, z); s.rotation.y = Math.atan2(-p.tx, -p.tz); scene.add(s); const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, y + 0.5, 0.14), dark); post.position.set(x + p.tx * 0.12, s.position.y - y / 2, z + p.tz * 0.12); scene.add(post); };
  const limit = (g, w, h) => { g.fillStyle = "#14161c"; g.fillRect(0, 0, w, h); g.beginPath(); g.arc(w / 2, h / 2, h * 0.42, 0, 7); g.fillStyle = "#f4efe6"; g.fill(); g.lineWidth = h * 0.12; g.strokeStyle = "#e1263c"; g.stroke(); g.fillStyle = "#14161c"; g.font = `800 ${h * 0.42}px "Segoe UI", sans-serif`; g.fillText("80", w / 2, h * 0.53); };
  sign(18, LANE + 1, 3.4, 1.3, 3, words("PIT", "#1f6b3c", "#f4efe6")); sign(36, LANE + 1.2, 1.7, 1.7, 2.8, limit);
  return { still, frame: frames[MINE], bays: BAYS.map(n => frames[n]) };
}
const glow = softDot([[0, 0.9], [0.5, 0.4], [1, 0]]);
