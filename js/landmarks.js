// The project buildings: Home Hub, the FPGA board, the F1 timing tower, Jarvis and the Touge Launcher PSP. Each one stands on the ground facing +z, where you park.
// Every builder returns the moving parts that main.js needs, and can add a function to live.moving, which runs every frame.
import * as THREE from "three";
import { changesOften, loft, panel, workshop } from "./build.js";
import { bright } from "./look.js";

const flat = (color, e) => new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide, ...e }), shiny = (color, e) => new THREE.MeshStandardMaterial({ color, roughness: 0.35, ...e }), lit = (color, power = 1) => new THREE.MeshBasicMaterial({ color: bright(color, power) });
const box = (shop, w, h, d, x, y, z, m, rx = 0, ry = 0, rz = 0) => shop.add(new THREE.BoxGeometry(w, h, d), m, x, y, z, rx, ry, rz);
const picture = (w, h, px, draw) => { const c = document.createElement("canvas"); c.width = Math.round(w * px); c.height = Math.round(h * px); draw(c.getContext("2d"), c.width, c.height); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };

/** The bedroom light project: a little house. The sensor over the door notices you, then the door opens and the lights come on. */
export function homeHub(g, live) {
  const shop = workshop(), wall = flat("#f1dfc4"), trim = flat("#fbf6ea"), tile = flat("#a8443a"), tileDark = flat("#8d372f"), wood = flat("#7b553c"), stone = flat("#8b8d94"), leaf = flat("#4c7a4a"), flower = flat("#e8637a");
  box(shop, 12, 5.4, 8, 0, 2.7, 0, wall); box(shop, 12.3, 0.5, 8.3, 0, 0.25, 0, stone);
  for (const z of [4, -4]) shop.add(new THREE.ExtrudeGeometry(new THREE.Shape([[-6, 0], [6, 0], [0, 3.6]].map(p => new THREE.Vector2(...p))), { depth: 0.1, bevelEnabled: false }), wall, 0, 5.4, z - (z > 0 ? 0.1 : 0));
  const slope = Math.atan2(3.6, 6), long = Math.hypot(6, 3.6); for (const s of [1, -1]) for (let k = 0; k < 7; k++) { const at = (k + 0.5) / 7 * (long + 0.9); box(shop, (long + 0.9) / 7 + 0.12, 0.22, 9.4, s * at * Math.cos(slope), 9.12 - at * Math.sin(slope), 0, k % 2 ? tile : tileDark, 0, 0, -s * (slope - 0.05)); }
  box(shop, 0.4, 0.3, 9.4, 0, 9.22, 0, tileDark); box(shop, 1.2, 2.6, 1.2, 3.4, 8.6, -1.6, stone); box(shop, 1.5, 0.3, 1.5, 3.4, 9.95, -1.6, trim);
  // porch, path and garden
  box(shop, 4.4, 0.25, 2.2, 0, 5, 5, tileDark, 0.2); for (const s of [1, -1]) { box(shop, 0.24, 4.6, 0.24, s * 1.95, 2.4, 5.8, trim); for (let k = 0; k < 6; k++) if (k > 1 || s) box(shop, 0.16, 0.95, 0.1, s * (3.2 + k * 0.62), 0.55, 7.1, trim); box(shop, 3.5, 0.1, 0.08, s * 4.75, 0.75, 7.06, trim); box(shop, 3.5, 0.1, 0.08, s * 4.75, 0.35, 7.06, trim); }
  box(shop, 3.6, 0.36, 2.6, 0, 0.18, 5.2, stone); for (let k = 0; k < 2; k++) box(shop, 1.9, 0.08, 0.9, 0, 0.06, 7.1 + k * 1.15, stone);
  for (const x of [-4, 4]) { for (const [w, h, dx, dy] of [[2.9, 0.22, 0, 1.25], [2.9, 0.22, 0, -1.25], [0.22, 2.7, 1.35, 0], [0.22, 2.7, -1.35, 0], [0.1, 2.4, 0, 0], [2.5, 0.1, 0, 0.1]]) box(shop, w, h, 0.16, x + dx, 3.3 + dy, 4.1, trim); box(shop, 2.7, 0.42, 0.5, x, 1.82, 4.35, wood); for (let k = 0; k < 6; k++) shop.add(new THREE.IcosahedronGeometry(0.24, 0), k % 2 ? flower : leaf, x - 1.05 + k * 0.42, 2.12, 4.35); }
  for (const [x, z, r] of [[-5.4, 5, 0.8], [5.4, 5, 0.75], [-3.2, 5.1, 0.55]]) shop.add(new THREE.IcosahedronGeometry(r, 1), leaf, x, r * 0.7, z);
  box(shop, 2.3, 4.1, 0.06, 0, 2.4, 4.02, flat("#2a1c17")); for (const [w, h, x, y] of [[0.2, 4.4, 1.2, 2.5], [0.2, 4.4, -1.2, 2.5], [2.6, 0.2, 0, 4.6]]) box(shop, w, h, 0.2, x, y, 4.1, trim);
  box(shop, 0.6, 0.34, 0.22, 0, 4.86, 4.14, shiny("#e9ebef"));                                       // the sensor
  shop.finish(g);
  const hinge = new THREE.Group(); hinge.position.set(-1.1, 0.35, 4.12); g.add(hinge); const door = workshop(); box(door, 2.2, 4.05, 0.16, 1.1, 2.03, 0, flat("#2e6f73")); for (const y of [1.1, 2.9]) box(door, 1.5, 1.3, 0.06, 1.1, y, 0.08, flat("#3b858a")); door.add(new THREE.SphereGeometry(0.1, 10, 8), shiny("#e8c15a"), 1.95, 2, 0.16); door.finish(hinge);
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), lit("#ff3b30", 3)); eye.position.set(0, 4.86, 4.28); g.add(eye);
  live.door = hinge; live.windows = [-4, 4].map(x => { const m = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.4), new THREE.MeshBasicMaterial({ color: "#39404f" })); m.position.set(x, 3.3, 4.03); g.add(m); return m; });
  live.moving.push(t => { eye.visible = t % 2.4 < 1.2; });
  return { label: [0, 6.75, 5.0] };
}

/** The FPGA project: a giant development board with a chip, pins, blinking lights, and the game on its screen. */
export function fpgaBoard(g, live, game) {
  const shop = workshop(), W = 19, H = 12.4, black = flat("#17191f"), metal = shiny("#aab0ba", { metalness: 0.6 }), gold = shiny("#d9b45a", { metalness: 0.5 }), chip = shiny("#1c1e25");
  const board = picture(W, H, 40, (q, w, h) => {
    q.fillStyle = "#0f4f8f"; q.fillRect(0, 0, w, h); q.strokeStyle = "#2f78bd"; q.lineWidth = 3; let a = 5; const r = () => ((a = a * 16807 % 2147483647) / 2147483647);
    for (let i = 0; i < 90; i++) { let x = r() * w, y = r() * h; q.beginPath(); q.moveTo(x, y); for (let k = 0; k < 3; k++) { const d = 20 + r() * 90, s = r() < 0.5 ? 1 : -1; if (k % 2) { x += d * s; y += d * s * 0.5; } else x += d * s; q.lineTo(x, y); } q.stroke(); q.beginPath(); q.arc(x, y, 5, 0, 7); q.fillStyle = "#d9b45a"; q.fill(); }
    q.fillStyle = "#e8eef6"; q.font = "600 16px 'Segoe UI', sans-serif"; q.textAlign = "center"; for (const [t, x, y] of [["HDMI OUT", 104, h - 58], ["ZYNQ", 684, h - 62]]) q.fillText(t, x, y); q.font = "600 12px 'Segoe UI', sans-serif"; for (let k = 0; k < 4; k++) q.fillText("LD" + (3 - k), (16.1 + k * 0.62) * 40, 62);
  });
  box(shop, W, H, 0.5, 0, 8.4, -0.35, flat("#0b3b6c")); shop.finish(g);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshLambertMaterial({ map: board })); face.position.set(0, 8.4, -0.09); face.receiveShadow = true; g.add(face);
  const parts = workshop(); for (const x of [-7, 7]) { box(parts, 1.1, 2.6, 1.1, x, 1.3, -0.4, black); box(parts, 2.6, 0.4, 3, x, 0.2, -0.4, black); }
  for (const x of [-9.05, 9.05]) for (const y of [2.7, 14.1]) parts.add(new THREE.CylinderGeometry(0.26, 0.26, 0.5, 14), gold, x, y, -0.1, Math.PI / 2);                                           // screws in the corners
  box(parts, 14.6, 9.2, 0.5, -1.7, 8.9, 0.1, black); box(parts, 2.2, 2.2, 0.35, 7.6, 5.6, 0.05, chip); box(parts, 1.5, 1.5, 0.2, 7.6, 5.6, 0.25, metal); for (let k = 0; k < 8; k++) for (const s of [1, -1]) { box(parts, 0.12, 0.3, 0.12, 6.75 + k * 0.243, 5.6 + s * 1.22, 0, metal); box(parts, 0.3, 0.12, 0.12, 7.6 + s * 1.22, 4.75 + k * 0.243, 0, metal); }
  box(parts, 0.7, 4.2, 0.4, 8.6, 10.2, 0.1, black); for (let k = 0; k < 12; k++) for (const x of [8.43, 8.77]) box(parts, 0.1, 0.1, 0.5, x, 8.35 + k * 0.336, 0.3, gold); for (const y of [11.5, 10.2, 8.9]) box(parts, 0.9, 0.6, 0.35, 6.9, y, 0.05, chip);
  box(parts, 2.4, 0.9, 1.1, -6.9, 2.75, 0.25, metal); box(parts, 1.6, 0.4, 0.1, -6.9, 2.75, 0.8, black); parts.finish(g);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(13.8, 8.6), new THREE.MeshBasicMaterial({ map: game })); screen.position.set(-1.7, 8.9, 0.37); g.add(screen);
  const lamps = [0, 1, 2, 3].map(k => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.24, 0.16), lit("#3dff7c", 2.5)); m.position.set(6.6 + k * 0.62, 12.75, 0.02); g.add(m); return m; }), on = lamps[0].material.color.clone(), off = new THREE.Color("#143d22"); lamps.forEach(l => { l.material = l.material.clone(); });
  live.moving.push(t => { const n = Math.floor(t * 4) % 16; lamps.forEach((l, k) => l.material.color.copy(n >> (3 - k) & 1 ? on : off)); });      // they count up in binary, like a first FPGA project
  return { label: [0, 15.8, 0.2], solid: [9.6, 1.6] };
}

/** The F1 dashboard: a timing tower with your laps on it, a chequered flag and stacks of tyres. */
export function timingTower(g, live, screen) {
  const shop = workshop(), black = flat("#1c1f27"), steel = shiny("#6f7683", { metalness: 0.5 }), red = shiny("#e1263c"), rubber = flat("#202228");
  box(shop, 9, 0.5, 5.4, 0, 0.25, 0, black); box(shop, 7, 0.5, 4, 0, 0.75, 0, steel); box(shop, 5.6, 17.4, 1.5, 0, 9.7, -0.1, black);
  for (const s of [1, -1]) { box(shop, 0.35, 17.8, 1.9, s * 2.9, 9.8, 0, red); box(shop, 0.18, 17, 0.18, s * 4, 9.3, -1.5, steel); for (let k = 0; k < 8; k++) box(shop, 0.12, 2.5, 0.12, s * 3.45, 2 + k * 2.1, -1.1, steel, 0, 0, (k % 2 ? 1 : -1) * s * 0.55); }
  box(shop, 6.2, 0.5, 2, 0, 18.8, 0, red); for (const x of [-1.8, 0, 1.8]) box(shop, 0.9, 0.7, 0.9, x, 19.3, 0, steel);
  for (const [x, z, n, c] of [[-5.9, 1.2, 4, "#e1263c"], [-7.5, 0.6, 3, "#ffd166"], [6, 1.1, 4, "#f4efe6"], [7.6, 0.5, 2, "#e1263c"]]) for (let k = 0; k < n; k++) { shop.add(new THREE.LatheGeometry([[0.42, -0.26], [0.72, -0.26], [0.8, -0.16], [0.8, 0.16], [0.72, 0.26], [0.42, 0.26]].map(p => new THREE.Vector2(...p)), 20), rubber, x, 0.27 + k * 0.54, z); if (k === n - 1) shop.add(new THREE.RingGeometry(0.52, 0.62, 28), flat(c), x, 0.54 * n + 0.01, z, -Math.PI / 2); }
  shop.finish(g); const face = new THREE.Mesh(new THREE.PlaneGeometry(4.9, 14.7), new THREE.MeshBasicMaterial({ map: screen })); face.position.set(0, 9.9, 0.68); g.add(face);
  const lamps = [-1.8, 0, 1.8].map(x => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.5, 0.05), lit("#ff8a3d", 3)); m.position.set(x, 19.3, 0.48); g.add(m); return m; });
  // a chequered flag that ripples
  const squares = picture(8, 5, 32, (q, w, h) => { for (let i = 0; i < 8; i++) for (let k = 0; k < 5; k++) { q.fillStyle = (i + k) % 2 ? "#14161c" : "#f4efe6"; q.fillRect(i * w / 8, k * h / 5, w / 8, h / 5); } }), cloth = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 2.1, 12, 3).translate(1.7, 0, 0), new THREE.MeshLambertMaterial({ map: squares, side: THREE.DoubleSide })), pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 8, 8), steel);
  pole.position.set(4.6, 4.5, 1.6); cloth.position.set(4.65, 7.3, 1.6); cloth.castShadow = pole.castShadow = true; g.add(pole, cloth); const p = cloth.geometry.attributes.position;
  changesOften(cloth); live.moving.push((t, near) => { lamps.forEach((l, i) => { l.visible = Math.floor(t * 3) % 3 === i; }); if (near("f1")) { for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setZ(i, Math.sin(x * 2.2 - t * 6) * 0.13 * x); } p.needsUpdate = true; cloth.geometry.computeVertexNormals(); } });
  return { label: [0, 20.9, 0.4], solid: [4.6, 2.6] };
}

/** Jarvis at Home: a smart speaker with a glowing ring, and sound waves that dance as if it's talking to you. */
export function smartSpeaker(g, live) {
  const cloth = picture(4, 2, 128, (q, w, h) => { q.fillStyle = "#5b606c"; q.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 8) for (let x = 0; x < w; x += 8) { q.fillStyle = (x + y) / 8 % 2 ? "#4b505b" : "#737987"; q.fillRect(x, y, 5, 5); } }); cloth.wrapS = cloth.wrapT = THREE.RepeatWrapping; cloth.repeat.set(5, 1.5);
  const skin = new THREE.Mesh(new THREE.LatheGeometry([[4.2, 0.7], [4.5, 1.6], [4.55, 3.6], [4.35, 5.6], [3.95, 7]].map(p => new THREE.Vector2(...p)), 40), new THREE.MeshLambertMaterial({ map: cloth, side: THREE.DoubleSide })); skin.castShadow = skin.receiveShadow = true; g.add(skin);
  const shop = workshop(), dark = shiny("#1d2027"), steel = shiny("#9aa1ae", { metalness: 0.6 }); shop.add(new THREE.CylinderGeometry(4.25, 4.7, 0.7, 40), dark, 0, 0.35, 0); shop.add(new THREE.CylinderGeometry(3.6, 3.95, 0.25, 40), dark, 0, 7.1, 0); shop.add(new THREE.TorusGeometry(4.4, 0.07, 6, 40), steel, 0, 5.5, 0, Math.PI / 2);
  for (const [x, z] of [[1.6, 0], [-1.6, 0], [0, 1.6], [0, -1.6]]) shop.add(new THREE.CylinderGeometry(0.42, 0.42, 0.1, 18), steel, x, 7.25, z); for (let k = 0; k < 6; k++) shop.add(new THREE.CylinderGeometry(0.08, 0.08, 0.06, 8), steel, Math.cos(k * 1.047) * 2.7, 7.25, Math.sin(k * 1.047) * 2.7); shop.finish(g);
  live.halo = new THREE.Mesh(new THREE.TorusGeometry(3.62, 0.2, 10, 48), lit("#3ec4bc", 2.5)); live.halo.rotation.x = Math.PI / 2; live.halo.position.y = 7.2; g.add(live.halo);
  const COUNT = 15, bars = new THREE.InstancedMesh(new THREE.BoxGeometry(0.24, 1, 0.12), lit("#3ec4bc", 2), COUNT), o = new THREE.Object3D(); bars.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 3.6, 0), 7); g.add(changesOften(bars));
  live.moving.push(t => { const talking = 0.25 + 0.75 * Math.max(0, Math.sin(t * 0.9)); for (let i = 0; i < COUNT; i++) { const a = (i - (COUNT - 1) / 2) * 0.085; o.position.set(Math.sin(a) * 4.68, 3.6, Math.cos(a) * 4.68); o.rotation.y = a; o.scale.y = 0.25 + 2.1 * talking * Math.abs(Math.sin(t * 5 + i * 1.7) * Math.cos(t * 3.1 + i * 0.6)) * (1 - Math.abs(a) * 1.1); o.updateMatrix(); bars.setMatrixAt(i, o.matrix); } bars.instanceMatrix.needsUpdate = true; });
  return { label: [0, 9.6, 0], round: 5.1 };
}

/** Touge Launcher: a PSP-1000 leaning at the side of a mountain road, with the launcher's real home screen on it. */
export function tougePsp(g, live) {
  const shop = workshop(), black = shiny("#15161b", { roughness: 0.22 }), silver = shiny("#c3c7cf", { metalness: 0.7, roughness: 0.28 }), key = shiny("#3d404c"), steel = shiny("#c3c8d1", { metalness: 0.3, side: THREE.DoubleSide }), rock = flat("#5d626b", { flatShading: true }), moss = flat("#46603f", { flatShading: true }), road = flat("#3a3d46"), white = flat("#f1eee6"), orange = shiny("#ff8a24");
  // the mountain road it stands on: a rocky ledge, a strip of tarmac, a guardrail and pine-covered rocks
  const ledge = new THREE.CylinderGeometry(10.4, 11.6, 1.5, 11, 1); shop.add(ledge, rock, 0, 0.3, -1.4); shop.add(new THREE.CylinderGeometry(10, 10, 0.12, 11), moss, 0, 1.08, -1.4);
  shop.add(panel((u, v) => { const a = 0.35 + u * 2.44, r = 7 + v * 2.9; return [Math.cos(a) * r, 1.17, -1.8 + Math.sin(a) * r]; }, 24, 1), road); for (let k = 0; k < 7; k++) shop.add(panel((u, v) => { const a = 0.5 + k * 0.33 + u * 0.17, r = 8.35 + v * 0.18; return [Math.cos(a) * r, 1.19, -1.8 + Math.sin(a) * r]; }, 3, 1), white);
  for (const h of [1.95, 2.25]) shop.add(panel((u, v) => { const a = 0.3 + u * 2.54, r = 6.55 + 0.09 * Math.sin(v * Math.PI); return [Math.cos(a) * r, h + v * 0.24, -1.8 + Math.sin(a) * r]; }, 28, 3), steel); for (let k = 0; k < 9; k++) { const a = 0.32 + k * 0.313; box(shop, 0.16, 1.5, 0.16, Math.cos(a) * 6.42, 1.8, -1.8 + Math.sin(a) * 6.42, steel, 0, -a); }
  for (const [x, z, r] of [[-7.6, -4.2, 1.9], [7.9, -4.4, 2.2], [-4.4, -7, 2.4], [4.2, -7.4, 2], [0, -8, 2.7]]) shop.add(new THREE.IcosahedronGeometry(r, 0), rock, x, 1.3, z, x, z, r); for (const [x, z, s] of [[-8.8, -1.7, 0.8], [9.2, -2, 0.95], [-6.2, -6.4, 1.1], [6.4, -6.8, 1.2]]) for (let k = 0; k < 3; k++) shop.add(new THREE.ConeGeometry((1.3 - k * 0.32) * s, 1.7 * s, 7), flat("#3f6b52"), x, 1.9 + k * 1.05 * s, z);
  // a curve mirror, like the ones on Japanese mountain roads
  shop.add(new THREE.CylinderGeometry(0.11, 0.11, 6.4, 10), orange, -7.9, 4.2, 1.7); shop.add(new THREE.TorusGeometry(1.05, 0.12, 8, 28), orange, -7.9, 7.4, 1.95, 0.12, 0.45); shop.add(new THREE.SphereGeometry(2.2, 24, 8, 0, Math.PI * 2, 0, 0.5).rotateX(Math.PI / 2).translate(0, 0, -1.95), shiny("#cfd9e6", { metalness: 0.95, roughness: 0.08 }), -7.9, 7.4, 1.95, 0.12, 0.45);
  shop.finish(g);

  // the PSP itself, about a hundred times life size, leaning back on a rock
  const psp = new THREE.Group(), p = workshop(), S = 0.093; psp.position.set(0, 5.05, -1.9); psp.rotation.x = -0.2; g.add(psp);
  const outline = k => { const s = new THREE.Shape(), w = 85 * S * k, h = 37 * S * k, r = 27 * S * k; s.moveTo(-w + r, h); s.lineTo(w - r, h); s.bezierCurveTo(w - r * 0.35, h, w, h * 0.55, w, 0); s.bezierCurveTo(w, -h * 0.55, w - r * 0.35, -h, w - r, -h); s.lineTo(-w + r, -h); s.bezierCurveTo(-w + r * 0.35, -h, -w, -h * 0.55, -w, 0); s.bezierCurveTo(-w, h * 0.55, -w + r * 0.35, h, -w + r, h); return s; };
  const slab = (k, depth, z, m) => p.add(new THREE.ExtrudeGeometry(outline(k), { depth, bevelThickness: 0.12, bevelSize: 0.12, bevelOffset: -0.12, bevelSegments: 3, curveSegments: 18 }), m, 0, 0, z); slab(1, 0.6, 0.25, black); slab(1.012, 0.28, 0, silver); slab(0.985, 0.75, -0.95, black);
  const Z = 1; box(p, 100 * S, 59 * S, 0.06, 0, 1.6 * S, Z, shiny("#050609", { roughness: 0.08 }));
  for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2; box(p, 8.4 * S, 7.6 * S, 0.22, (-67.5 + Math.cos(a) * 7.4) * S, (9 + Math.sin(a) * 7.4) * S, Z, key, 0, 0, a); p.add(new THREE.CylinderGeometry(4.3 * S, 4.3 * S, 0.26, 20), key, (67.5 + Math.cos(a) * 9) * S, (9 + Math.sin(a) * 9) * S, Z, Math.PI / 2); }
  p.add(new THREE.CylinderGeometry(6.6 * S, 7 * S, 0.24, 24), shiny("#4a4d57"), -65 * S, -17 * S, Z, Math.PI / 2); for (const x of [-34, -25, -18, 14, 23, 34]) box(p, 6.4 * S, 2.4 * S, 0.14, x * S, -32.4 * S, Z, key); for (const s of [1, -1]) { box(p, 22 * S, 5.4 * S, 0.7, s * 58 * S, 35.6 * S, 0.45, shiny("#8f96a4", { roughness: 0.15, transparent: true, opacity: 0.75 }), 0, 0, -s * 0.2); }
  p.finish(psp);
  const marks = picture(20, 20, 16, (q, w) => { q.lineWidth = 11; const m = w / 2, d = w * 0.36; q.translate(m, m); const put = (x, y, c, f) => { q.save(); q.translate(x, y); q.strokeStyle = c; q.beginPath(); f(); q.stroke(); q.restore(); }; put(0, -d, "#5fd3a4", () => { q.moveTo(0, -22); q.lineTo(22, 16); q.lineTo(-22, 16); q.closePath(); }); put(d, 0, "#ff7a7a", () => q.arc(0, 0, 21, 0, 7)); put(0, d, "#8fb4ff", () => { q.moveTo(-17, -17); q.lineTo(17, 17); q.moveTo(17, -17); q.lineTo(-17, 17); }); put(-d, 0, "#ff9ad0", () => q.rect(-18, -18, 36, 36)); });
  const symbols = new THREE.Mesh(new THREE.PlaneGeometry(25 * S, 25 * S), new THREE.MeshBasicMaterial({ map: marks, transparent: true, depthWrite: false })); symbols.position.set(67.5 * S, 9 * S, Z + 0.15); psp.add(symbols);
  const photo = new THREE.TextureLoader().load("images/touge.webp"); photo.colorSpace = THREE.SRGBColorSpace; photo.anisotropy = 8; const screen = new THREE.Mesh(new THREE.PlaneGeometry(95.6 * S, 54.2 * S), new THREE.MeshBasicMaterial({ map: photo, color: bright("#ffffff", 1.15) })); screen.position.set(0, 1.6 * S, Z + 0.05); psp.add(screen);
  const power = new THREE.Mesh(new THREE.CircleGeometry(1.1 * S, 12), lit("#3dff7c", 2)); power.position.set(79 * S, -9 * S, Z - 0.02); psp.add(power);

  // a glass of water: the launcher's battery meter. In the story you drive without spilling it
  const glass = new THREE.Mesh(new THREE.LatheGeometry([[0.001, 0], [0.72, 0], [0.98, 2.5]].map(q => new THREE.Vector2(...q)), 28), new THREE.MeshStandardMaterial({ color: "#dff1ff", transparent: true, opacity: 0.3, roughness: 0.05, side: THREE.DoubleSide, depthWrite: false })), water = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.68, 1.8, 28), new THREE.MeshStandardMaterial({ color: "#4fb4ff", transparent: true, opacity: 0.7, roughness: 0.05, emissive: "#123c66" }));
  glass.position.set(7.4, 1.15, 1.9); water.position.set(7.4, 2.12, 1.9); g.add(glass, water); live.moving.push(t => { water.rotation.set(Math.sin(t * 1.3) * 0.02, 0, Math.cos(t * 1.7) * 0.02); });
  return { label: [0, 10.6, -1.6], round: 11.8 };
}

/** Follow the Bill: Parliament with its clock tower, and a bill out front that keeps turning from legal text into plain words. */
export function parliament(g, live) {
  const shop = workshop(), stone = flat("#b7a483"), pale = flat("#cdbc9c"), copper = flat("#5fa68c"), copperDark = flat("#4b8a74"), dark = flat("#23262f"), lawn = flat("#4c7a4a"), path = flat("#8b8d94"), steel = shiny("#9aa1ae", { metalness: 0.5 });
  box(shop, 22, 0.5, 13, 0, 0.1, -1.6, lawn); box(shop, 3, 0.1, 6.4, 0, 0.38, 1.7, path);
  const roof = (w, h, d, x, y, z) => { shop.add(new THREE.CylinderGeometry(0.001, Math.SQRT1_2, 1, 4, 1).rotateY(Math.PI / 4).scale(w, h, d), copper, x, y + h / 2, z); };
  const wing = (w, h, x, z, d) => { box(shop, w, h, d, x, 0.3 + h / 2, z, stone); box(shop, w + 0.3, 0.25, d + 0.3, x, h + 0.35, z, pale); shop.add(new THREE.CylinderGeometry(0.34, 1, 1, 4, 1).rotateY(Math.PI / 4).scale(w / 1.414, 1.7, d / 1.414), copper, x, h + 1.3, z); for (const s of [1, -1]) box(shop, 0.35, h + 0.9, 0.35, x + s * w / 2, 0.3 + h / 2 + 0.3, z + d / 2, pale); };
  wing(7.4, 4.6, -5.6, -4, 4); wing(7.4, 4.6, 5.6, -4, 4); for (const s of [1, -1]) { box(shop, 2.6, 6.2, 2.6, s * 9.1, 3.4, -3.8, stone); roof(3, 2.6, 3, s * 9.1, 6.5, -3.8); }
  box(shop, 3.2, 12.4, 3.2, 0, 6.5, -3.4, stone); for (const a of [1, -1]) for (const b of [1, -1]) box(shop, 0.5, 13, 0.5, a * 1.5, 6.8, -3.4 + b * 1.5, pale); box(shop, 3.6, 0.3, 3.6, 0, 9.3, -3.4, pale); box(shop, 3.6, 0.3, 3.6, 0, 12.8, -3.4, pale); roof(3.5, 4, 3.5, 0, 12.9, -3.4); shop.add(new THREE.CylinderGeometry(0.05, 0.05, 3, 8), steel, 0, 18, -3.4);
  box(shop, 1.7, 2.4, 0.1, 0, 1.6, -1.78, dark); shop.add(new THREE.CylinderGeometry(0.85, 0.85, 0.1, 20, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI / 2), dark, 0, 2.8, -1.78);
  // tall narrow windows, some of them still lit
  const warm = lit("#ffcf86", 1.25), unlit = flat("#2b3040"); for (const s of [1, -1]) for (let k = 0; k < 6; k++) for (const y of [1.7, 3.5]) box(shop, 0.5, 1.05, 0.06, s * (2.75 + k * 1.14), y, -1.98, (k * 7 + y * 3 + s) % 3 > 1 ? unlit : warm); for (const x of [-0.7, 0, 0.7]) for (const y of [5.2, 7.6]) box(shop, 0.36, 1.5, 0.06, x, y, -1.78, y > 6 ? warm : unlit);
  // the sign that shows the bill
  for (const x of [-4.1, 4.1]) box(shop, 0.25, 4.6, 0.25, x, 2.4, 3.9, steel); box(shop, 8.5, 4.5, 0.2, 0, 3.5, 3.9, dark); shop.finish(g);
  const clock = picture(2, 2, 96, (q, w) => { const m = w / 2; q.fillStyle = "#fff3d2"; q.beginPath(); q.arc(m, m, m - 3, 0, 7); q.fill(); q.strokeStyle = "#2a2c35"; q.lineWidth = 7; q.stroke(); for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6; q.lineWidth = k % 3 ? 4 : 8; q.beginPath(); q.moveTo(m + Math.cos(a) * m * 0.72, m + Math.sin(a) * m * 0.72); q.lineTo(m + Math.cos(a) * m * 0.88, m + Math.sin(a) * m * 0.88); q.stroke(); } }), face = new THREE.Mesh(new THREE.CircleGeometry(1.25, 32), new THREE.MeshBasicMaterial({ map: clock })); face.position.set(0, 11.1, -1.76); g.add(face);
  const hand = (w, h) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h).translate(0, h / 2 - 0.1, 0), new THREE.MeshBasicMaterial({ color: "#14161c" })); m.position.set(0, 11.1, -1.72); g.add(m); return m; }, long = hand(0.09, 1.05), short = hand(0.13, 0.7);
  const page = draw => { const m = new THREE.Mesh(new THREE.PlaneGeometry(8.1, 4.1), new THREE.MeshBasicMaterial({ map: picture(8.1, 4.1, 100, draw) })); m.position.set(0, 3.5, 4.02); g.add(m); return m; }, paper = (q, w, h) => { q.fillStyle = "#f6f1e4"; q.fillRect(0, 0, w, h); q.textBaseline = "alphabetic"; };
  const legal = page((q, w, h) => { paper(q, w, h); q.fillStyle = "#2a2c35"; q.font = "700 34px Georgia, serif"; q.fillText("An Act to amend certain Acts", 36, 58); q.font = "15px Georgia, serif"; const line = "notwithstanding subsection 12(3), paragraph 4(b) of the Act is replaced by the following, and, for greater certainty, "; for (let k = 0; k < 15; k++) q.fillText((line + line).slice(k * 9 % 60, k * 9 % 60 + 108), 36, 92 + k * 20.5, w - 72); });
  const plain = page((q, w, h) => { paper(q, w, h); q.fillStyle = "#1f7a4d"; q.fillRect(0, 0, 14, h); q.fillStyle = "#14161c"; q.font = "800 50px 'Segoe UI', system-ui, sans-serif"; q.fillText("In plain words", 46, 76); q.font = "600 34px 'Segoe UI', system-ui, sans-serif"; ["What the bill changes", "Who it affects", "Who's lobbying about it", "How to write to your MP"].forEach((t, k) => { q.fillStyle = "#1f7a4d"; q.beginPath(); q.arc(62, 128 + k * 62, 9, 0, 7); q.fill(); q.fillStyle = "#14161c"; q.fillText(t, 92, 140 + k * 62); }); });
  const cloth = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1), new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, map: picture(2, 1, 64, (q, w, h) => { q.fillStyle = "#d8233a"; q.fillRect(0, 0, w, h); q.fillStyle = "#f4efe6"; q.fillRect(w / 4, 0, w / 2, h); q.fillStyle = "#d8233a"; q.beginPath(); for (const [x, y] of [[64, 9], [70, 20], [77, 17], [75, 30], [84, 24], [87, 30], [94, 31], [86, 40], [70, 46], [66, 46], [66, 56], [62, 56], [62, 46], [58, 46], [42, 40], [34, 31], [41, 30], [44, 24], [53, 30], [51, 17], [58, 20]]) q.lineTo(x, y); q.fill(); }) })); cloth.position.set(0.98, 18.9, -3.4); g.add(cloth);
  live.moving.push(t => { const now = new Date(), m = now.getMinutes() + now.getSeconds() / 60; long.rotation.z = -m / 60 * Math.PI * 2; short.rotation.z = -(now.getHours() % 12 + m / 60) / 12 * Math.PI * 2; legal.visible = t % 9 < 3.4; plain.visible = !legal.visible; cloth.rotation.y = Math.sin(t * 1.7) * 0.25; });      // the clock tells your real time
  return { label: [0, 6.7, 4], solid: [10.6, 5.6] };
}

/** Nightwatch: a small city at night on a tilted table. The short way home is dark. The app's way lights up as somebody walks it. */
export function nightCity(g, live) {
  const shop = workshop(), dark = flat("#1b1e27"), road = flat("#353946"), steel = flat("#3c414e"), roofs = ["#4d5468", "#5b5266", "#46586a", "#5e5a52"].map(c => flat(c)), glow = lit("#ffd28a", 1.1), park = flat("#35593f");
  const town = new THREE.Group(); town.position.set(0, 4.3, -1.2); town.rotation.x = 0.62; g.add(town); const W = 18, D = 11.4, X = [-7.2, -2.4, 2.4, 7.2], Z = [-4.4, -1.45, 1.45, 4.4];
  box(shop, W, 0.5, D, 0, -0.25, 0, dark); for (const x of X) box(shop, 1, 0.04, D - 0.6, x, 0.02, 0, road); for (const z of Z) box(shop, W - 1, 0.04, 1, 0, 0.025, z, road);
  let a = 9; const r = () => (a = a * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 3; i++) for (let k = 0; k < 3; k++) { const x = (X[i] + X[i + 1]) / 2, z = (Z[k] + Z[k + 1]) / 2; if (i === 1 && k === 1) { box(shop, 3.5, 0.08, 1.7, x, 0.05, z, park); for (const [p, q] of [[-1.2, 0.3], [0.2, -0.4], [1.1, 0.4]]) shop.add(new THREE.ConeGeometry(0.4, 1.1, 7), park, x + p, 0.6, z + q); continue; }
    for (const s of [-1, 1]) { const h = 0.8 + r() * 1.5, m = roofs[Math.floor(r() * 4)]; box(shop, 1.6, h, 1.55, x + s * 0.92, h / 2, z, m); for (let n = 0; n < 5; n++) if (r() < 0.6) box(shop, 0.18, 0.2, 0.03, x + s * 0.92 - 0.5 + (n % 3) * 0.5, 0.35 + Math.floor(n / 3) * 0.42, z + 0.785, glow); } }
  const way = [[X[0], Z[3]], [X[0], Z[2]], [X[1], Z[2]], [X[1], Z[3]], [X[2], Z[3]], [X[2], Z[2]], [X[3], Z[2]], [X[3], Z[0]]], quick = [[X[0], Z[3]], [X[0], Z[0]], [X[3], Z[0]]];
  for (let k = 1; k < quick.length; k++) { const [x0, z0] = quick[k - 1], [x1, z1] = quick[k], n = Math.round(Math.hypot(x1 - x0, z1 - z0) / 0.8); for (let j = 0; j < n; j++) box(shop, 0.34, 0.03, 0.34, x0 + (x1 - x0) * (j + 0.5) / n, 0.06, z0 + (z1 - z0) * (j + 0.5) / n, flat("#6a7390")); }      // the shortest way, in the dark
  shop.finish(town); const legs = workshop(); for (const x of [-7.4, 7.4]) { box(legs, 0.7, 6.6, 0.7, x, 3.3, -4.6, steel); box(legs, 0.7, 2.2, 0.7, x, 1.1, 2.3, steel); box(legs, 1.3, 0.3, 9, x, 0.15, -1.2, steel); } legs.finish(g);
  const gaps = way.slice(1).map(([x, z], k) => Math.hypot(x - way[k][0], z - way[k][1])), long = gaps.reduce((s, v) => s + v, 0), at = d => { let k = 0; while (k < gaps.length - 1 && d > gaps[k]) d -= gaps[k++]; const f = Math.min(1, d / gaps[k]); return [way[k][0] + (way[k + 1][0] - way[k][0]) * f, way[k][1] + (way[k + 1][1] - way[k][1]) * f]; };
  const COUNT = 15, post = new THREE.InstancedMesh(new THREE.BoxGeometry(0.07, 1.3, 0.07).translate(0.42, 0.65, 0.42), steel, COUNT), pool = new THREE.InstancedMesh(new THREE.CircleGeometry(0.85, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }), COUNT), bulb = new THREE.InstancedMesh(new THREE.SphereGeometry(0.17, 10, 8).translate(0.42, 1.35, 0.42), new THREE.MeshBasicMaterial(), COUNT), m4 = new THREE.Matrix4();
  for (let k = 0; k < COUNT; k++) { const [x, z] = at((k + 0.5) / COUNT * long); m4.makeTranslation(x, 0.07, z); for (const m of [post, pool, bulb]) { m.setMatrixAt(k, m4); m.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 11); } } town.add(post, changesOften(pool), changesOften(bulb));
  const me = new THREE.Mesh(new THREE.ConeGeometry(0.34, 1, 4).rotateX(Math.PI), lit("#ff6ec7", 2.2)); town.add(me); const ON = bright("#ffc36a", 2.6), POOL = new THREE.Color("#b0702c"), c = new THREE.Color(), OFF = new THREE.Color("#2a2d38"), NONE = new THREE.Color("#000"); for (let k = 0; k < COUNT; k++) { bulb.setColorAt(k, OFF); pool.setColorAt(k, NONE); }
  live.moving.push((t, near) => { if (!near("nightwatch")) return; const d = Math.min(1, t % 13 / 10.5), [x, z] = at(d * long); me.position.set(x, 1.25 + Math.sin(t * 5) * 0.12, z); me.rotation.y = t * 2; for (let k = 0; k < COUNT; k++) { const on = Math.max(0, Math.min(1, (d * COUNT - k + 0.9) * 1.4)); bulb.setColorAt(k, c.lerpColors(OFF, ON, on)); pool.setColorAt(k, c.lerpColors(NONE, POOL, on)); } bulb.instanceColor.needsUpdate = pool.instanceColor.needsUpdate = true; });
  return { label: [0, 10.4, -5], solid: [9.2, 6] };
}

/** Ecolo-AV: Carleton's self-driving car, with the lidar on its roof sweeping round and finding the things near it. */
export function robotCar(g, live) {
  const shop = workshop(), white = shiny("#eef1f5"), blue = shiny("#2f5fe0"), glass = shiny("#131a23", { metalness: 0.5, roughness: 0.08 }), black = flat("#191b21"), steel = shiny("#9aa1ae", { metalness: 0.5 }), road = flat("#3a3d46"), line = flat("#f1eee6"), grey = flat("#6a6f7b");
  shop.add(new THREE.CylinderGeometry(9.6, 10, 0.5, 48), grey, 0, 0.2, 0); shop.add(new THREE.CylinderGeometry(9.2, 9.2, 0.1, 48), road, 0, 0.48, 0); for (const s of [1, -1]) for (let k = -3; k <= 3; k++) box(shop, 1.5, 0.03, 0.22, k * 2.5, 0.55, s * 3.5, line);
  // the car, side on. x is forwards
  const S = 1.55, Y = 0.55, part = (w, h, d, x, y, z, m) => box(shop, w * S, h * S, d * S, x * S, Y + y * S, z * S, m), side = (pts, depth, m) => shop.add(new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(p => new THREE.Vector2(p[0] * S, p[1] * S))), { depth: depth * S, bevelThickness: 0.14, bevelSize: 0.14, bevelSegments: 3, steps: 1 }), m, 0, Y, -depth * S / 2);
  side([[-1.75, 0.42], [1.7, 0.42], [1.82, 0.85], [1.15, 1.2], [-1.72, 1.24], [-1.85, 0.9]], 1.5, white); side([[-1.62, 1.28], [1.02, 1.24], [0.4, 1.98], [-1.35, 2.02]], 1.34, glass); part(1.72, 0.07, 1.3, -0.48, 2.1, 0, white); for (const s of [1, -1]) { part(3.3, 0.16, 0.03, 0, 0.72, s * 0.85, blue); part(0.1, 0.74, 0.04, -0.35, 1.62, s * 0.77, white); }
  for (const x of [-1.15, 1.15]) for (const s of [1, -1]) { shop.add(new THREE.CylinderGeometry(0.42 * S, 0.42 * S, 0.3 * S, 26).rotateX(Math.PI / 2), black, x * S, Y + 0.42 * S, s * 0.76 * S); shop.add(new THREE.CylinderGeometry(0.24 * S, 0.24 * S, 0.32 * S, 18).rotateX(Math.PI / 2), steel, x * S, Y + 0.42 * S, s * 0.76 * S); }
  part(1.5, 0.08, 1.2, -0.48, 2.2, 0, black); part(0.16, 0.3, 0.16, -0.48, 2.36, 0, steel); for (const s of [1, -1]) part(0.14, 0.14, 0.22, 0.28, 2.3, s * 0.4, black); part(0.3, 0.2, 0.3, -1.2, 2.32, 0.35, blue); shop.add(new THREE.CylinderGeometry(0.02, 0.02, 1.2, 6), steel, -1.2 * S, Y + 2.9 * S, -0.35 * S);
  for (const s of [1, -1]) part(0.06, 0.16, 0.36, 1.84, 0.88, s * 0.5, lit("#fff3c4", 2.4)), part(0.06, 0.14, 0.34, -1.9, 0.95, s * 0.5, lit("#ff3b30", 1.8));
  // things for it to find: cones, a box and a stop sign
  const things = [[6.3, 2.2], [7.1, -1.4], [-6.4, -2.6], [-5.4, 4.6]]; for (const [x, z] of things.slice(0, 3)) { shop.add(new THREE.ConeGeometry(0.42, 1.2, 14), flat("#ff7a1f"), x, 1.13, z); shop.add(new THREE.CylinderGeometry(0.25, 0.31, 0.2, 14), line, x, 1.1, z); box(shop, 0.95, 0.08, 0.95, x, 0.57, z, flat("#ff7a1f")); } shop.add(new THREE.CylinderGeometry(0.06, 0.06, 3.4, 8), steel, -5.4, 2.2, 4.6); shop.add(new THREE.CylinderGeometry(0.85, 0.85, 0.08, 8).rotateY(Math.PI / 8).rotateX(Math.PI / 2), flat("#d8233a"), -5.4, 4.1, 4.65); shop.finish(g);
  const stop = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.6), new THREE.MeshBasicMaterial({ transparent: true, map: picture(1.4, 0.6, 100, (q, w, h) => { q.fillStyle = "#fff"; q.font = "800 46px 'Segoe UI', sans-serif"; q.textAlign = "center"; q.textBaseline = "middle"; q.fillText("STOP", w / 2, h / 2 + 3); }) })); stop.position.set(-5.4, 4.1, 4.71); g.add(stop);
  const top = [-0.48 * S, Y + 2.62 * S, 0], head = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.42, 20), new THREE.MeshStandardMaterial({ color: "#22252e", roughness: 0.2 })), eye = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.18, 0.3).translate(0.28, 0, 0), lit("#4f9bff", 3)); head.position.set(...top); head.add(eye); g.add(head);
  // the sweep: dots that flash as the beam passes them, on the ground in rings and on everything it finds
  const pos = []; for (const r of [4.9, 5.9, 7, 8.2]) for (let k = 0; k < 90; k++) { const t = k / 90 * 6.2832; pos.push(Math.cos(t) * r, 0.62, Math.sin(t) * r); } for (const [x, z] of things) for (let k = 0; k < 46; k++) { const t = k * 2.4, h = k / 46; pos.push(x + Math.cos(t) * 0.5 * (1.1 - h * 0.6), 0.7 + h * (z > 4 ? 4 : 1.3), z + Math.sin(t) * 0.5 * (1.1 - h * 0.6)); }
  const cloud = new THREE.BufferGeometry(), n = pos.length / 3, angle = Float32Array.from({ length: n }, (_, i) => Math.atan2(pos[i * 3 + 2], pos[i * 3] - top[0])); cloud.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); cloud.setAttribute("color", new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage)); const dots = new THREE.Points(cloud, new THREE.PointsMaterial({ size: 0.2, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); g.add(dots);
  live.moving.push((t, near) => { const now = t * 3.4; head.rotation.y = -now; if (!near("ecolo")) return; const col = cloud.attributes.color; for (let i = 0; i < n; i++) { const since = ((now - angle[i]) % 6.2832 + 6.2832) % 6.2832, k = Math.exp(-since * 0.9) * 1.6, found = i >= 360; col.setXYZ(i, (found ? 1 : 0.15) * k, (found ? 0.55 : 0.5) * k, (found ? 0.15 : 1.2) * k); } col.needsUpdate = true; });
  return { label: [0, 7.4, 0], round: 10.2 };
}
