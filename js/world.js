// The world around the track: ground, hills, landmarks, forest and things to knock over.
import * as THREE from "three";
import { pts, nearest, ribbon, corner, HALF, LOOP, N, START, FINISH } from "./track.js";
import { AKINA } from "./maps.js";
import { buildMountain, layBanks } from "./mountain.js";
import { LOT, land, smooth } from "./height.js";
import { buildWalls, wallAt } from "./walls.js";
import { PLACES } from "./projects.js";
import { buildPspi } from "./pspi.js";
import { SURFACE, GRASS, GRAVEL, bright, buildSky, worldPattern } from "./look.js";
import { buildLamps } from "./lamps.js";
import { pit, pitGap } from "./pitlane.js";
import { buildPits } from "./pits.js";
import { buildTrackside, standAt, campAt } from "./trackside.js";
import { joinMeshes, joinStill } from "./build.js";
import { groundShade, layKerbs, layRoad, treeKinds, treeKind, treeColour, verge } from "./scenery.js";
import { homeHub, fpgaBoard, timingTower, smartSpeaker, tougePsp, parliament, nightCity, robotCar, snowplow } from "./landmarks.js";

export const EDGE = AKINA ? 640 : 560;                     // drive further out than this and you are put back on the track
export const solids = [];                    // {x, z, r} circles and {x, z, hw, hd, a} boxes, a = angle
export const props = [];                     // cones and tyres that fly when hit

let seed = 11;                               // same forest every visit
const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const mat = (color, extra) => new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.75, ...extra });

function box(parent, w, h, d, x, y, z, material) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m;
}
function screen(w, h) {
  const canvas = document.createElement("canvas"); canvas.width = w; canvas.height = h;
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
  return { canvas, ctx: canvas.getContext("2d"), texture };
}
function sign(text, color) {
  const s = screen(1024, 160), g = s.ctx;
  g.fillStyle = "#14161c"; g.fillRect(0, 0, 1024, 160); g.fillStyle = color; g.fillRect(0, 0, 18, 160);
  g.fillStyle = "#f4efe6"; g.font = "800 92px 'Segoe UI', system-ui, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
  g.fillText(text, 520, 84, 940); s.texture.needsUpdate = true;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(11.5, 1.8), new THREE.MeshBasicMaterial({ map: s.texture, side: THREE.DoubleSide }));
  return m;
}

/** Copies of one shape, grouped into squares of land so the graphics card can skip every square you're not looking at. */
function scatter(scene, geometry, material, items, shadows = true) {
  const squares = new Map(), c = new THREE.Color();
  for (const t of items) { const key = Math.floor(t.x / 180) + "," + Math.floor(t.z / 180); if (!squares.has(key)) squares.set(key, []); squares.get(key).push(t); }
  return [...squares.values()].map(list => {
    const m = new THREE.InstancedMesh(geometry, material, list.length); list.forEach((t, i) => { m.setMatrixAt(i, t.matrix); if (t.color) m.setColorAt(i, c.set(t.color)); });
    m.castShadow = shadows; m.receiveShadow = true; m.computeBoundingSphere(); scene.add(m); return m;
  });
}
/** Tufts of long grass along the verges and at the foot of the barriers. */
function tufts(scene) {
  const pos = [], col = [], o = new THREE.Object3D(), c = new THREE.Color(), COUNT = AKINA ? 4200 : 7000;
  for (let i = 0; i < 6; i++) for (const w of [0.06, -0.06]) { const a = i * 1.05, x = Math.cos(a), z = Math.sin(a), h = 0.35 + (i % 3) * 0.12; pos.push(x * 0.1 - z * w, 0, z * 0.1 + x * w, x * 0.1 + z * w, 0, z * 0.1 - x * w, x * 0.32, h, z * 0.32); col.push(0.4, 0.4, 0.4, 0.4, 0.4, 0.4, 1, 1, 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(pos.map((_, i) => i % 3 === 1 ? 1 : 0), 3));
  const items = [];
  for (let tries = 0; items.length < COUNT && tries < COUNT * 4; tries++) {
    const i = Math.floor(rnd() * N), p = pts[i], side = rnd() < 0.5 ? -1 : 1, k = corner(i), wall = wallAt(i, side); if (Math.abs(k) > 0.011 && Math.sign(k) === -side) continue;   // not in the gravel
    if (AKINA) { const o2 = (wall + 0.4 + rnd() ** 2 * 5) * side, x = p.x + p.tz * o2, z = p.z - p.tx * o2; if (nearest(x, z).dist < Math.abs(o2) - 1 || (i < 80 && side === LOT.side)) continue; o.position.set(x, land(x, z).y - 0.05, z); o.rotation.y = rnd() * 6; o.scale.setScalar(0.8 + rnd() * 1.1); o.updateMatrix(); items.push({ x, z, matrix: o.matrix.clone(), color: c.set(GRASS).multiplyScalar(0.7 + rnd() * 0.6).clone() }); continue; }
    const off = rnd() < 0.5 ? wall - 0.15 - rnd() * 0.5 : HALF + 1.6 + rnd() * (wall - HALF - 1.8); if (off < HALF + 1.5) continue;
    const x = p.x + p.tz * off * side, z = p.z - p.tx * off * side; if (nearest(x, z).dist < HALF + 1.4 || pitGap(x, z) < 0.3) continue;
    o.position.set(x, p.y - 0.02, z); o.rotation.y = rnd() * 6; o.scale.setScalar(0.7 + rnd() * 0.9); o.updateMatrix(); items.push({ x, z, matrix: o.matrix.clone(), color: c.set(GRASS).multiplyScalar(0.8 + rnd() * 0.7).clone() });
  }
  const made = scatter(scene, g, new THREE.MeshLambertMaterial({ vertexColors: true }), items, false); for (const m of made) m.userData.near = 130; return made;     // too small to see from further away
}

/** started() is called after each big piece, so its materials can be prepared while the next one is built. */
export function buildWorld(scene, sky, started = () => {}) {
  const live = {};                           // moving parts, used by main.js

  const c = new THREE.Color(); live.sky = sky;   // follows the camera
  // land: a big sheet of squares, each corner lifted to the right height. Small squares by the track, bigger further out
  const lines = half => { const v = []; for (let a = -half; a <= half; a += 4) v.push(a); for (let a = half, s = 5; a < 1700; s *= 1.22) { a += s; v.push(a); v.unshift(-a); } return v; };
  const gx = lines(AKINA ? 424 : 440), gz = lines(AKINA ? 376 : 284), land3 = [], index = [];
  for (const z of gz) for (const x of gx) { const v = land(x, z); land3.push(x, v.y - (AKINA ? 1.7 * (1 - smooth(13.5, 18, v.dist)) : 0.4 * Math.max(1 - smooth(17.5, 22, v.dist), 1 - smooth(1, 5, v.pit ?? 99))), z); }   // tucked just under the road and its verges
  for (let r = 0; r < gz.length - 1; r++) for (let q = 0; q < gx.length - 1; q++) { const a = r * gx.length + q, b = a + gx.length; index.push(a, b, a + 1, a + 1, b, b + 1); }
  const sheet = new THREE.BufferGeometry(); sheet.setAttribute("position", new THREE.Float32BufferAttribute(land3, 3)); sheet.setIndex(index); sheet.computeVertexNormals(); sheet.setAttribute("color", new THREE.Float32BufferAttribute(land3.flatMap((_, i) => i % 3 ? [] : groundShade(land3[i], land3[i + 2])), 3));
  const ground = new THREE.Mesh(worldPattern(sheet), SURFACE.grass); ground.receiveShadow = true; ground.renderOrder = 8; scene.add(ground);      // drawn after everything standing on it, so hidden parts of it cost nothing
  started();

  // track: asphalt, white edges, and kerbs in the corners
  const paint = [], lay = (...strips) => scene.add(strips.length > 1 ? joinMeshes(strips) : strips[0]);      // one layer of the track, joined into a single mesh
  layRoad(scene);
  const run = (i, s) => { const c = corner(i); return Math.abs(c) > 0.011 && Math.sign(c) === -s; };      // verges: gravel outside the corners, grass elsewhere
  const edge = s => i => { const p = pts[i], o = s * 13, near = p.x > -330 && p.x < -170 && p.z > 50 && pitGap(p.x + p.tz * o, p.z - p.tx * o) < 6; return s * (near ? wallAt(i, s) + 0.4 : HALF + 12); };      // stop at the barrier beside the pit lane
  if (AKINA) { layBanks(scene); paint.push(ribbon(-0.07, 0.07, 0.06, () => "#d99a2b")); }      // a solid orange line down the middle: no overtaking
  else lay(...[-1, 1].map(s => ribbon(s * HALF, edge(s), 0, i => run(i, s) ? null : verge(i, s), SURFACE.grass))); if (!AKINA) lay(...[-1, 1].map(s => ribbon(s * HALF, edge(s), 0, i => run(i, s) ? GRAVEL : null, SURFACE.gravel)));
  for (const s of [-1, 1]) {
    paint.push(ribbon(s * (HALF - (AKINA ? 0.36 : 0.4)), s * (HALF - (AKINA ? 0.18 : 0)), 0.06, () => "#f4efe6"));
  }
  lay(...paint); layKerbs(scene); started();
  // chequered line and gantry at the start
  const p0 = pts[START], startAngle = Math.atan2(p0.tx, p0.tz), start = new THREE.Group();
  start.position.set(p0.x, p0.y, p0.z); start.rotation.y = startAngle; scene.add(start);
  const squares = screen(12, 2); for (let i = 0; i < 12; i++) for (let j = 0; j < 2; j++) { squares.ctx.fillStyle = (i + j) % 2 ? "#14161c" : "#f4efe6"; squares.ctx.fillRect(i, j, 1, 1); } squares.texture.magFilter = THREE.NearestFilter; squares.texture.generateMipmaps = false; squares.texture.minFilter = THREE.LinearFilter;
  const line = new THREE.Mesh(new THREE.PlaneGeometry(HALF * 2, HALF / 3).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: squares.texture })); line.position.y = 0.09; line.receiveShadow = true; start.add(line);
  if (!LOOP) { const q = pts[FINISH], end = line.clone(); end.position.set(q.x, q.y + 0.09, q.z); end.rotation.set(-Math.atan(q.slope), Math.atan2(q.tx, q.tz), 0, "YXZ"); scene.add(end); line.rotation.x = -Math.atan(p0.slope); }
  const dark = mat("#22252e");
  if (LOOP) for (const s of [-1, 1]) {
    box(start, 0.7, 7, 0.7, s * (HALF + 2.2), 3.5, 3, dark);
    solids.push({ x: p0.x + p0.tz * s * (HALF + 2.2) + p0.tx * 3, z: p0.z - p0.tx * s * (HALF + 2.2) + p0.tz * 3, r: 0.6 });
  }
  if (LOOP) box(start, HALF * 2 + 5, 1.7, 0.8, 0, 7.2, 3, dark);
  live.lamps = Array.from({ length: LOOP ? 5 : 0 }, (_, i) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.2, 14), new THREE.MeshBasicMaterial({ color: "#34221f" }));
    m.rotation.x = Math.PI / 2; m.position.set((i - 2) * 1.6, 7.2, 2.5); start.add(m); return m;
  });

  // landmarks
  live.rings = {}; live.moving = [];
  const pixels = (w, h) => { const s = screen(w, h); s.texture.magFilter = s.texture.minFilter = THREE.NearestFilter; s.texture.generateMipmaps = false; return s; };      // big square pixels
  const fadeC = screen(4, 128), fg = fadeC.ctx.createLinearGradient(0, 0, 0, 128); fg.addColorStop(0, "#000"); fg.addColorStop(1, "#fff"); fadeC.ctx.fillStyle = fg; fadeC.ctx.fillRect(0, 0, 4, 128); const fade = fadeC.texture;
  for (const p of PLACES) {
    const g = new THREE.Group(); g.position.set(p.x, land(p.x, p.z).y, p.z); g.rotation.y = p.a; scene.add(g);
    const ring = new THREE.Mesh(new THREE.RingGeometry(3.6, 4.2, 40), new THREE.MeshBasicMaterial({ color: bright(p.color, 1.8), transparent: true, opacity: 0.9, side: THREE.DoubleSide }));
    const q = pts[nearest(p.zx, p.zz).i]; ring.position.set(p.zx, q.y + 0.12, p.zz);
    ring.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(-q.slope * q.tx, 1, -q.slope * q.tz).normalize());   // lie flat on the slope
    scene.add(ring); live.rings[p.id] = ring; (live.places ??= []).push({ x: p.x, z: p.z, parts: g.children, beam: () => beam });
    const label = sign(p.title, p.color); g.add(label);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 1.2, 70, 20, 1, true), new THREE.MeshBasicMaterial({ map: fade, color: p.color, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false, fog: false }));
    beam.position.set(0, 42, -6); g.add(beam);       // a beam of light, so you can spot the projects from far away
    const solid = (hw, hd, x = 0, z = 0) => solids.push({ x: p.x + x, z: p.z + z, hw, hd, a: p.a });

    const made = p.id === "hub" ? homeHub(g, live) : p.id === "fpga" ? fpgaBoard(g, live, (live.game = pixels(160, 100)).texture) : p.id === "f1" ? timingTower(g, live, (live.tower = screen(256, 768)).texture) : p.id === "jarvis" ? smartSpeaker(g, live) : p.id === "touge" ? tougePsp(g, live) : p.id === "bill" ? parliament(g, live) : p.id === "nightwatch" ? nightCity(g, live) : p.id === "ecolo" ? robotCar(g, live) : p.id === "snowplow" ? snowplow(g, live) : null;
    if (made) { label.position.set(...made.label); if (made.round) solids.push({ x: p.x, z: p.z, r: made.round }); else solid(...(made.solid || [6.4, 5.6])); }
    if (p.id === "pspi") {
      const { pspi, screen: s } = buildPspi(); joinStill(pspi); pspi.scale.setScalar(0.118); pspi.position.y = 5.9; g.add(pspi); live.pspi = s; live.turntable = pspi;
      const drum = (r0, r1, h, y, m) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, 32), m); c.position.y = y; c.castShadow = c.receiveShadow = true; g.add(c); };
      drum(4.6, 5, 0.7, 0.35, dark); drum(3.6, 3.6, 0.2, 0.8, mat(p.color)); drum(1.6, 2.2, 0.8, 1.3, dark);   // the stand
      label.position.set(0, 11.7, 0); solids.push({ x: p.x, z: p.z, r: 10 });   // a circle, so it never swings into the car
    }
    if (p.id === "about") {                  // a podium on the balcony above the garage
      const top = new THREE.Group(); top.position.set(0, 5.07, -1.6); top.scale.setScalar(0.55); g.add(top);
      for (const [x, h, k] of [[0, 3.6, "#ffd166"], [-4.2, 2.6, "#cfd3da"], [4.2, 1.8, "#c98a5a"]]) box(top, 4.1, h, 4, x, h / 2, 0, mat(k));
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 0.35, 1.8, 14), mat("#ffc23d")); cup.position.y = 5.3; cup.castShadow = true; top.add(cup); box(top, 1.1, 0.8, 1.1, 0, 4, 0, dark);
      label.scale.setScalar(0.6); label.position.set(0, 4.4, 1.22); beam.position.set(0, 43, -5);
    }
  }

  started(); live.pits = AKINA ? buildMountain(scene, live) : buildPits(scene); live.still = [...live.pits.still, start]; started(); if (!AKINA) buildWalls(scene); live.streetLamps = buildLamps(scene); if (!AKINA) live.trackside = buildTrackside(scene, live); started();

  // trees
  const spots = [];
  while (spots.length < (AKINA ? 2600 : 1900)) {               // pick a bit of track, then step over the barrier into the forest
    const i = Math.floor(rnd() * N), p = pts[i], side = rnd() < 0.5 ? -1 : 1, away = side * (wallAt(i, side) + 4.6 + rnd() ** 1.6 * 75), x = p.x + p.tz * away, z = p.z - p.tx * away;
    const n = nearest(x, z), q = pts[n.i], other = (x - q.x) * q.tz - (z - q.z) * q.tx > 0 ? 1 : -1; if (n.dist < wallAt(n.i, other) + 3.2) continue;
    if (PLACES.some(p => Math.hypot(p.x - x, p.z - z) < 17 || Math.hypot(p.zx - x, p.zz - z) < 17)) continue;
    if (LOT && Math.hypot(x - pts[38].x - pts[38].tz * LOT.side * 14, z - pts[38].z + pts[38].tx * LOT.side * 14) < 32 && n.i < 90 && other === LOT.side) continue;
    if (pitGap(x, z) < 14 || standAt(x, z, 4.5) || campAt(x, z)) continue;
    spots.push({ x, y: land(x, z).y - 0.2, z, s: 0.9 + rnd() * 1.1 });      // behind the barrier, so the car never needs to check them
  }
  const o = new THREE.Object3D(), place = (x, y, z, turn, size) => { o.position.set(x, y, z); o.rotation.y = turn; o.scale.setScalar(size); o.updateMatrix(); return o.matrix.clone(); };
  live.trees = spots;
  live.scattered = [
    ...scatter(scene, new THREE.CylinderGeometry(0.35, 0.5, 2.4, 6), new THREE.MeshLambertMaterial({ color: "#6b4a35" }), spots.map((t, i) => ({ x: t.x, z: t.z, matrix: place(t.x, t.y + 1.2 * t.s, t.z, i, t.s) }))),
    ...treeKinds.flatMap((shape, kind) => scatter(scene, shape(), new THREE.MeshLambertMaterial({ vertexColors: true }), spots.flatMap((t, i) => treeKind(t, i) === kind ? [{ x: t.x, z: t.z, matrix: place(t.x, t.y + 5 * t.s, t.z, i, t.s), color: treeColour(t, i) }] : []))),
    ...tufts(scene)];

  // things to hit: tyre stacks on the outside of the tightest corners
  const addProp = (mesh, x, z, r, y) => { y += land(x, z).y; mesh.position.set(x, y, z); mesh.castShadow = true; scene.add(mesh); props.push({ mesh, r, rest: y, home: [x, z], v: new THREE.Vector3(), spin: new THREE.Vector3(), awake: false }); };
  let gap = 0;
  pts.forEach((p, i) => {
    if (AKINA || gap-- > 0 || Math.abs(p.bend) < 0.04) return; gap = 5;
    const s = -Math.sign(p.bend) * (HALF + 4.5), m = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 1.5, 12), mat(i % 2 ? "#e1263c" : "#2a2d36"));
    const x = p.x + p.tz * s, z = p.z - p.tx * s; if (PLACES.some(q => Math.hypot(q.zx - x, q.zz - z) < 9) || nearest(x, z).dist < HALF + 3) return;
    addProp(m, x, z, 1, 0.75);
  });
  return live;
}

const xs = pts.map(p => p.x), zs = pts.map(p => p.z), lo = [Math.min(...xs), Math.min(...zs)], hi = [Math.max(...xs), Math.max(...zs)];
const SIZE = [hi[0] - lo[0], hi[1] - lo[1]], MID = [(hi[0] + lo[0]) / 2, (hi[1] + lo[1]) / 2];
/** Top-down map, used for the corner map and (in big pixels) for the FPGA game's screen. */
export function drawMap(ctx, w, h, car, game) {
  const pad = game ? 14 : 16, k = Math.min((w - pad) / SIZE[0], (h - pad) / SIZE[1]), X = x => w / 2 + (x - MID[0]) * k, Y = z => h / 2 + (z - MID[1]) * k;
  if (game) { ctx.fillStyle = "#2f7a3a"; ctx.fillRect(0, 0, w, h); } else ctx.clearRect(0, 0, w, h);
  ctx.beginPath(); for (let i = 0; i < N; i += 8) ctx.lineTo(X(pts[i].x), Y(pts[i].z)); if (LOOP) ctx.closePath();
  ctx.lineJoin = "round"; ctx.strokeStyle = game ? "#5a5f6b" : "#f4efe6"; ctx.lineWidth = game ? 5 : 4; ctx.stroke();
  ctx.beginPath(); for (const p of pit) ctx.lineTo(X(p.x), Y(p.z)); ctx.lineWidth = game ? 2 : 1.5; ctx.stroke();
  for (const p of PLACES) { ctx.fillStyle = p.color; const s = game ? 3 : 7; ctx.fillRect(Math.round(X(p.zx) - s / 2), Math.round(Y(p.zz) - s / 2), s, s); }
  ctx.fillStyle = game ? "#ffffff" : "#e1263c"; const s = game ? 4 : 10;
  ctx.fillRect(Math.round(X(car.x) - s / 2), Math.round(Y(car.z) - s / 2), s, s);
}
