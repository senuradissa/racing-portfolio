// The small things that stop the world looking copied and pasted: worn tarmac, patchy ground, and trees that aren't all the same.
// Nearly all of it is colour added to shapes that are drawn anyway, so it's close to free.
import * as THREE from "three";
import { pts, corner, kerbAt, wrap, HALF, LOOP, N } from "./track.js";
import { GRASS, SURFACE, worldPattern } from "./look.js";

/** A number from 0 to 1 that's always the same for the same place. */
const at = (a, b = 0) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
/** Soft random hills and dips, for things that should change slowly across the land. */
function drift(x, z, size) { const a = x / size, b = z / size, i = Math.floor(a), j = Math.floor(b), u = (a - i) ** 2 * (3 - 2 * (a - i)), v = (b - j) ** 2 * (3 - 2 * (b - j)); return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v; }

// ---------- ground ----------
const LAWN = new THREE.Color(GRASS), DRY = new THREE.Color("#77704a"), MOSS = new THREE.Color("#3c6246"), EARTH = new THREE.Color("#4c4536"), c = new THREE.Color();
function shade(x, z) { const dry = drift(x, z, 46), moss = drift(x + 500, z - 300, 31), dark = drift(x - 200, z + 700, 13); return c.copy(LAWN).lerp(DRY, Math.max(0, dry - 0.58) * 1.5).lerp(MOSS, Math.max(0, moss - 0.5) * 1.3).lerp(EARTH, Math.max(0, dark - 0.66) * 1.1).multiplyScalar(0.86 + 0.28 * dark); }
export const groundShade = (x, z) => shade(x, z).toArray();
export const verge = (i, side) => { const p = pts[i]; return "#" + shade(p.x + p.tz * side * 10, p.z - p.tx * side * 10).getHexString(); };

// ---------- road ----------
/** Where the quick line runs, from -1 (right edge) to 1 (left edge): wide before a corner, tight in the middle, wide again after it. */
const line = pts.map((_, i) => Math.max(-0.62, Math.min(0.62, corner(i) * 22 - (corner(wrap(i + 34)) + corner(wrap(i - 34))) * 7)));
for (let k = 0; k < 40; k++) for (let i = 0; i < N; i++) line[i] = (line[wrap(i - 1)] + line[i] * 2 + line[wrap(i + 1)]) / 4;
const TARMAC = new THREE.Color("#5a5f6b"), PATCH_DARK = new THREE.Color("#50545f"), PATCH_LIGHT = new THREE.Color("#636873");
const LANES = 10;
export function layRoad(scene) {
  // repairs: stretches of newer or older tarmac, covering a few lanes
  const patch = new Map(); const edges = []; for (let n = 0; n < 120; n++) { const i = Math.floor(at(n, 1) * N), long = 4 + Math.floor(at(n, 2) ** 2 * 20), from = Math.floor(at(n, 3) * (LANES - 1)), wide = 1 + Math.floor(at(n, 4) * 3), tone = at(n, 5) < 0.62 ? PATCH_DARK : PATCH_LIGHT; edges.push([i, i + long, from, Math.min(LANES, from + wide)]); for (let k = 0; k < long; k++) for (let l = from; l < Math.min(LANES, from + wide); l++) patch.set(wrap(i + k) * LANES + l, tone); }
  const pos = [], nor = [], col = [], index = [], spot = (p, o, y) => [p.x + p.tz * o, p.y + y, p.z - p.tx * o], up = p => { const l = Math.hypot(1, p.slope); return [-p.slope * p.tx / l, 1 / l, -p.slope * p.tz / l]; };
  const reach = (p, o) => { const most = Math.sign(o) === Math.sign(p.bend) ? Math.max(HALF + 1.3, 0.9 / (Math.abs(p.bend) + 1e-6)) : 1e9; return Math.sign(o) * Math.min(Math.abs(o), most); };
  // rubber: the tarmac is darker and smoother along the quick line, most of all where cars brake and turn
  const worn = (i, l) => { const o = (l / LANES * 2 - 1) - line[i], busy = Math.min(1, Math.abs(corner(wrap(i + 12))) * 30 + Math.abs(corner(i)) * 24); return Math.exp(-((o / 0.3) ** 2)) * (0.13 + 0.25 * busy); };
  for (let i = 0; i < (LOOP ? N : N - 1); i++) { const a = pts[i], b = pts[(i + 1) % N], j = (i + 1) % N; for (let l = 0; l < LANES; l++) { const o0 = -HALF + l / LANES * HALF * 2, o1 = o0 + HALF * 2 / LANES, base = patch.get(i * LANES + l) ?? TARMAC, n = pos.length / 3; for (const [q, k, o, e] of [[a, i, o0, l], [b, j, o0, l], [a, i, o1, l + 1], [b, j, o1, l + 1]]) { pos.push(...spot(q, reach(q, o), 0.03)); nor.push(...up(q)); c.copy(base).multiplyScalar((1 - worn(k, e)) * (0.95 + 0.1 * drift(q.x + o * q.tz, q.z - o * q.tx, 9))); col.push(c.r, c.g, c.b); } index.push(n, n + 1, n + 2, n + 2, n + 1, n + 3); } }
  const g = new THREE.BufferGeometry(); for (const [name, d] of [["position", pos], ["normal", nor], ["color", col]]) g.setAttribute(name, new THREE.Float32BufferAttribute(d, 3)); g.setIndex(index); const road = new THREE.Mesh(worldPattern(g), SURFACE.road); road.receiveShadow = true; scene.add(road);

  // lines on top: tar-filled cracks, seams round the repairs, and the marks tyres leave. All one flat mesh
  const P = [], K = [], F = []; const strip = (points, wide, tone) => { for (let k = 0; k < points.length - 1; k++) { const [i, o] = points[k], [i2, o2] = points[k + 1], p = pts[wrap(Math.floor(i))], q = pts[wrap(Math.floor(i2))], dx = q.x - p.x + q.tz * o2 - p.tz * o, dz = q.z - p.z - q.tx * o2 + p.tx * o, l = Math.hypot(dx, dz) || 1, wx = dz / l * wide / 2, wz = -dx / l * wide / 2, A = spot(p, o, 0.042), B = spot(q, o2, 0.042), n = P.length / 3; P.push(A[0] + wx, A[1], A[2] + wz, A[0] - wx, A[1], A[2] - wz, B[0] + wx, B[1], B[2] + wz, B[0] - wx, B[1], B[2] - wz); for (let v = 0; v < 4; v++) K.push(...tone); F.push(n, n + 2, n + 1, n + 1, n + 2, n + 3); } };
  const tar = [0.036, 0.038, 0.048], rubber = [0.05, 0.052, 0.062];
  const lane = l => -HALF + l / LANES * HALF * 2; for (const [i, j, a, b] of edges) { const sides = []; for (const l of [a, b]) if (l > 0 && l < LANES) sides.push(Array.from({ length: j - i + 1 }, (_, k) => [i + k, lane(l)])); for (const p of sides) strip(p, 0.05, tar); for (const k of [i, j]) strip([[k, Math.max(-HALF + 0.45, lane(a))], [k, Math.min(HALF - 0.45, lane(b))]], 0.05, tar); }      // a tar seam round each repair
  for (let n = 0; n < 190; n++) { let i = Math.floor(at(n, 11) * N), o = (at(n, 12) * 2 - 1) * (HALF - 1.2); const across = at(n, 13) < 0.35, way = at(n, 14) < 0.5 ? 1 : -1, path = [[i, o]]; for (let k = 0; k < 4 + at(n, 15) * 7; k++) { if (across) { o += way * (0.5 + at(n, 20 + k) * 0.7); i += at(n, 40 + k) < 0.3 ? 1 : 0; } else { i += 1 + Math.floor(at(n, 20 + k) * 2); o += (at(n, 40 + k) - 0.5) * 0.55; } if (Math.abs(o) > HALF - 0.6) break; path.push([i, o]); } if (path.length > 2) strip(path, 0.05 + at(n, 16) * 0.05, tar); }
  for (let n = 0; n < 95; n++) {                 // pairs of skid marks, where people brake too late or go in too fast
    let i = Math.floor(at(n, 71) * N), tries = 0; while (Math.abs(corner(wrap(i + 30))) < 0.02 && tries++ < 60) i = (i + 47) % N; const long = 14 + at(n, 72) * 30, side = line[i] * HALF * 0.9 + (at(n, 73) - 0.5) * 3.4, bow = (at(n, 74) - 0.5) * 2.4; for (const w of [-0.85, 0.85]) { const path = []; for (let k = 0; k <= 9; k++) { const t = k / 9, o = side + w + bow * t * t; if (Math.abs(o) > HALF - 0.55) break; path.push([i + Math.round(t * long), o]); } if (path.length > 3) strip(path, 0.2 + at(n, 75) * 0.1, rubber); } }
  const m = new THREE.BufferGeometry(); m.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); m.setAttribute("color", new THREE.Float32BufferAttribute(K, 3)); m.setAttribute("normal", new THREE.Float32BufferAttribute(P.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); m.setIndex(F);
  const marks = new THREE.Mesh(m, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent: true, opacity: 0.6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); marks.receiveShadow = true; scene.add(marks);
}

// ---------- kerbs ----------
/** Red and white, rising a little towards the outside, with a ridge every metre or so to match the sound they make. */
export function layKerbs(scene) {
  const pos = [], nor = [], col = [], index = [], RED = new THREE.Color("#d9243a"), WHITE = new THREE.Color("#eee9df"), across = [[0, 0.05], [1.05, 0.1], [1.3, 0.02]];
  for (const side of [1, -1]) for (let i = 0; i < N; i++) { if (!kerbAt(i, side)) continue; const a = pts[i], b = pts[(i + 1) % N], base = Math.floor(i / 3) % 2 ? RED : WHITE;
    for (let e = 0; e < 2; e++) for (let half = 0; half < 2; half++) { const n = pos.length / 3, [o0, y0] = across[e], [o1, y1] = across[e + 1]; for (const [t, o, y] of [[half / 2, o0, y0], [(half + 1) / 2, o0, y0], [half / 2, o1, y1], [(half + 1) / 2, o1, y1]]) { const mix = k => a[k] + (b[k] - a[k]) * t, off = side * (HALF + o); pos.push(mix("x") + mix("tz") * off, mix("y") + y, mix("z") - mix("tx") * off); nor.push((half ? 0.28 : -0.28) * a.tx, 1, (half ? 0.28 : -0.28) * a.tz); c.copy(base).multiplyScalar((half ? 0.84 : 1) * (e ? 0.55 : 0.9 + 0.12 * at(i, side))); col.push(c.r, c.g, c.b); } side > 0 ? index.push(n, n + 1, n + 2, n + 2, n + 1, n + 3) : index.push(n, n + 2, n + 1, n + 1, n + 2, n + 3); } }
  const g = new THREE.BufferGeometry(); for (const [name, d] of [["position", pos], ["normal", nor], ["color", col]]) g.setAttribute(name, new THREE.Float32BufferAttribute(d, 3)); g.setIndex(index); const m = new THREE.Mesh(g, SURFACE.paint); m.receiveShadow = true; scene.add(m);
}

// ---------- trees ----------
/** Joins simple shapes into one tree, darker underneath where less light gets in. parts: [shape, height of its middle, how tall it is] */
function tree(parts) {
  const pos = [], col = []; for (const [shape, y, h] of parts) { const g = (shape.index ? shape.toNonIndexed() : shape).translate(0, y, 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = 0.5 + 0.5 * Math.max(0, Math.min(1, (p.getY(i) - y + h / 2) / h)); pos.push(p.getX(i), p.getY(i), p.getZ(i)); col.push(k, k, k); } }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
}
const cone = (r, h, y, spin, sides = 8) => [new THREE.ConeGeometry(r, h, sides).rotateY(spin), y, h], lump = (r, x, y, z, spin) => [new THREE.IcosahedronGeometry(r, 1).scale(1, 0.82, 1).rotateY(spin).rotateZ(spin * 0.3).translate(x, 0, z), y, 4.4];
export const treeKinds = [
  () => tree([cone(2.35, 3.2, -1.5, 0), cone(1.85, 2.9, 0.3, 0.5), cone(1.25, 2.7, 2, 1)]),                                              // the fir
  () => tree([cone(1.75, 2.9, -1.7, 0.2, 7), cone(1.45, 2.7, -0.1, 0.8, 7), cone(1.1, 2.5, 1.5, 0.1, 7), cone(0.7, 2.3, 3, 0.6, 7)]),       // a tall, narrow spruce
  () => tree([lump(1.6, 0.25, -1.1, 0.1, 0), lump(1.15, -1.05, -0.5, 0.45, 0.9), lump(1.25, 0.5, 0.15, -0.65, 1.7), lump(1.05, -0.1, 0.95, 0.3, 2.6)]),      // a broad one, several clumps of leaves, that turns in autumn
];
/** Trees of a kind grow together, with a few strays. */
export const treeKind = (t, i) => { const a = drift(t.x + 90, t.z, 62) + (at(i, 5) - 0.5) * 0.24; return a < 0.34 ? 2 : a > 0.62 ? 1 : 0; };
const GREENS = ["#4a7d62", "#578f60", "#6d8f4a", "#3f6f5c", "#61895a"], AUTUMN = ["#c9793f", "#b8612f", "#d09a45", "#a8532f", "#8f8f45"];
export const treeColour = (t, i) => { const turned = treeKind(t, i) === 2 ? 0.8 : treeKind(t, i) === 0 ? 0.2 : 0.03, list = at(i, 6) < turned ? AUTUMN : GREENS; return "#" + c.set(list[Math.floor(at(i, 7) * list.length)]).multiplyScalar(0.84 + 0.3 * at(i, 8)).getHexString(); };
