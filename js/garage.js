// The road cars, built from code: a body shell with real wheel arches, a glass cabin with pillars, and wheels. No logos.
// Everything is in metres with the ground at 0. +z is the front, +x is the car's left.
import * as THREE from "three";
import { loft, panel, workshop } from "./build.js";
import { bright } from "./look.js";

// ---------- tools ----------
const paint = (color, e) => new THREE.MeshStandardMaterial({ color, roughness: 0.3, envMapIntensity: 1.5, side: THREE.DoubleSide, ...e });
const kit = () => ({ black: paint("#15161a", { roughness: 0.5 }), rubber: paint("#191a1e", { roughness: 0.92 }), glass: paint("#131a23", { roughness: 0.05, metalness: 0.55, envMapIntensity: 1.9 }), trim: paint("#26282f", { roughness: 0.6 }), chrome: paint("#c9ced7", { roughness: 0.2, metalness: 0.8 }), dark: paint("#08090b", { roughness: 0.95 }), amber: paint("#ff9a2e", { roughness: 0.35 }), clear: paint("#dfe6ee", { roughness: 0.12 }), lens: new THREE.MeshBasicMaterial({ color: bright("#fff3c4", 4) }), glow: new THREE.MeshBasicMaterial({ color: "#5a1016" }) });
/** A line through [z, value] points, listed from front to back. soft = a smooth curve, otherwise straight pieces. */
function line(points, soft) {
  const n = points.length, slope = points.map((p, i) => { if (!soft || i === 0 || i === n - 1) return 0; const a = (p[1] - points[i - 1][1]) / (p[0] - points[i - 1][0]), b = (points[i + 1][1] - p[1]) / (points[i + 1][0] - p[0]); return a * b <= 0 ? 0 : 2 * a * b / (a + b); });
  if (soft && n > 1) { slope[0] = (points[1][1] - points[0][1]) / (points[1][0] - points[0][0]); slope[n - 1] = (points[n - 1][1] - points[n - 2][1]) / (points[n - 1][0] - points[n - 2][0]); }
  return z => { if (z >= points[0][0]) return points[0][1]; if (z <= points[n - 1][0]) return points[n - 1][1]; let i = 0; while (points[i + 1][0] > z) i++; const [z0, a] = points[i], [z1, b] = points[i + 1], h = z1 - z0, t = (z - z0) / h; if (!soft) return a + (b - a) * t; const t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * a + (t3 - 2 * t2 + t) * h * slope[i] + (3 * t2 - 2 * t3) * b + (t3 - t2) * h * slope[i + 1]; };
}
/** Joins a grid of points into faces. skip(i, j) leaves holes. crisp = flat faces with sharp edges. */
function skin(grid, crisp, skip) {
  const pos = [], index = [], n = grid[0].length; for (const r of grid) for (const p of r) pos.push(...p);
  for (let i = 0; i < grid.length - 1; i++) for (let j = 0; j < n - 1; j++) { if (skip?.(i, j)) continue; const a = i * n + j, b = a + n; index.push(a, b, a + 1, a + 1, b, b + 1); }
  let g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(index); if (crisp) g = g.toNonIndexed(); g.computeVertexNormals(); return g;
}
/**
 * The body below the windows. Its sides go from the sill up to the shoulder, and the bottom edge follows the wheel arches.
 * b: { front, back, sill, shoulder(z), deck(z), half(z), rows, side(r), arches: [[z, radius, height]], flare, crisp, colour(y, z) }
 */
function shell(shop, b) {
  const zs = new Set([b.front, b.back, ...(b.keys || [])]); for (let z = b.back; z < b.front; z += 0.05) zs.add(z); for (const [az, r] of b.arches) for (let k = 0; k <= 16; k++) zs.add(az + Math.cos(k / 16 * Math.PI) * r);
  const list = [...zs].filter(z => z <= b.front && z >= b.back).sort((p, q) => q - p).filter((z, i, l) => !i || l[i - 1] - z > 0.004);
  const bottom = z => { let y = b.sill; for (const [az, r, ay] of b.arches) { const d = Math.abs(z - az); if (d < r) y = Math.max(y, ay + Math.sqrt(r * r - d * d)); } return y; };
  const wide = (y, z) => { const r = Math.max(0, Math.min(1, (y - b.sill) / (b.shoulder(z) - b.sill))); let x = b.half(z) * b.side(r, z); for (const [az, ar, ay] of b.arches) { const d = Math.abs(Math.hypot(z - az, y - ay) - ar) / 0.1; x += b.flare * Math.exp(-d * d) * (y > ay - 0.06 ? 1 : 0.4); } return x; };
  const colours = new Map(), rows = b.rows, grid = list.map(z => { const lo = bottom(z), hi = b.shoulder(z); return rows.map((y, j) => { const h = j === rows.length - 1 ? hi : Math.min(hi, Math.max(lo, y)); return [wide(h, z), h, z]; }); });
  for (let j = 0; j < rows.length - 1; j++) { const m = b.colour((rows[j] + Math.min(rows[j + 1], 2)) / 2); if (!colours.has(m)) colours.set(m, new Set()); colours.get(m).add(j); }
  for (const s of [1, -1]) for (const [m, keep] of colours) shop.add(skin(grid.map(r => r.map(([x, y, z]) => [x * s, y, z])), b.crisp, (i, j) => !keep.has(j)), m);
  const top = list.map(z => { const hi = b.shoulder(z), x = wide(hi, z), mid = b.deck(z); return Array.from({ length: 13 }, (_, k) => { const u = k / 6 - 1; return [x * u, hi + (mid - hi) * (1 - Math.abs(u) ** (b.crown || 2.6)), z]; }); }); shop.add(skin(top, b.crisp), b.colour(9));
  for (const e of [0, list.length - 1]) { const side = grid[e], up = top[e]; for (let j = 0; j < rows.length - 1; j++) { const p = side[j], q = side[j + 1]; if (q[1] - p[1] > 0.001) shop.add(skin([[[-p[0], p[1], p[2]], [p[0], p[1], p[2]]], [[-q[0], q[1], q[2]], [q[0], q[1], q[2]]]], true), b.colour((rows[j] + Math.min(rows[j + 1], 2)) / 2)); } shop.add(skin([up, up.map(([x, , z]) => [x, b.shoulder(z), z])], true), b.colour(9)); }
  for (const [az, r, ay] of b.arches) for (const s of [1, -1]) shop.add(new THREE.CylinderGeometry(r, r, 0.42, 20, 1, true, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2).rotateY(Math.PI / 2), b.dark, s * (b.half(az) - 0.24), ay, az);
  shop.add(new THREE.BoxGeometry(b.half(0) * 1.72, 0.05, (b.front - b.back) * 0.94), b.dark, 0, b.sill + 0.03, (b.front + b.back) / 2);
  return { wide, bottom };
}
/**
 * The windows and roof. top = [[z, height, half width, is this piece glass?]] along the roof from the bonnet to the boot.
 * c: { top, base(z), foot(z), pillars: [[z0, z1]], rail, crisp }
 */
function cabin(shop, c, body, glass) {
  const T = c.top, y = line(T.map(p => [p[0], p[1]]), c.soft), x = line(T.map(p => [p[0], p[2]]), c.soft), zs = []; for (let i = 0; i < T.length - 1; i++) { const n = Math.max(2, Math.round((T[i][0] - T[i + 1][0]) / 0.07)); for (let k = 0; k < n; k++) zs.push([T[i][0] + (T[i + 1][0] - T[i][0]) * k / n, i]); } zs.push([T.at(-1)[0], T.length - 2]);
  const side = (z, v, out = 0) => { const yb = Math.min(c.base(z), y(z)), xb = c.foot(z); return [xb + (x(z) - xb) * v ** 1.15 + out, yb + (y(z) - yb) * v, z]; }, both = (g, m) => { shop.add(g, m); shop.add(g.clone().scale(-1, 1, 1), m); };
  for (let i = 0; i < T.length - 1; i++) { const part = zs.filter((q, k) => q[1] === i || zs[k - 1]?.[1] === i).map(q => q[0]), edge = T[i][3] ? 0.05 : 0; shop.add(skin(part.map(z => Array.from({ length: 9 }, (_, k) => { const u = k / 4 - 1; return [u * (x(z) - edge), y(z) + (c.crown || 0.03) * (1 - u * u), z]; })), c.crisp), T[i][3] ? glass : body); }
  const all = zs.map(q => q[0]); both(skin(all.map(z => Array.from({ length: 7 }, (_, k) => side(z, k / 6))), c.crisp), glass);
  both(skin(all.map(z => { const r = Math.min(0.9, (c.rail || 0.06) / Math.max(0.05, y(z) - c.base(z))), [px, py] = side(z, 1), e = c.foot(z) * 0; return [[...side(z, 1 - r, 0.008)], [px + 0.01 + e, py + 0.012, z], [px - 0.06, py + 0.018, z]]; }), c.crisp), body);          // the frame along the top of the windows
  for (const [a0, a1, b0 = a0, b1 = a1, m = body] of c.pillars) both(skin(Array.from({ length: 7 }, (_, k) => { const v = k / 6; return [0, 0.5, 1].map(u => side(a0 + (b0 - a0) * v + ((a1 + (b1 - a1) * v) - (a0 + (b0 - a0) * v)) * u, v, 0.009)); }), c.crisp), m);
  return { side, y, x };
}
/** All four wheels. style draws the rim with the workshop it's given. */
function wheels(car, list, k, style) {
  return list.map(([x, z, R, w, rim]) => {
    const pivot = new THREE.Group(), roll = new THREE.Group(), shop = workshop(), s = Math.sign(x), h = w / 2; pivot.position.set(x, R, z); pivot.add(roll); car.add(pivot);
    shop.add(new THREE.LatheGeometry([[rim, -h + 0.01], [R * 0.9, -h], [R * 0.975, -h + 0.02], [R, -h + 0.05], [R, h - 0.05], [R * 0.975, h - 0.02], [R * 0.9, h], [rim, h - 0.01]].map(p => new THREE.Vector2(...p)), 28), k.rubber, 0, 0, 0, 0, 0, Math.PI / 2); shop.add(new THREE.CircleGeometry(rim, 24), k.dark, -s * (h - 0.03), 0, 0, 0, -s * Math.PI / 2, 0);
    style(shop, s, h, rim); shop.finish(roll); return { pivot, roll, front: z > 0 };
  });
}
/** Rims with spokes: a shiny lip, a dark dish behind, and count spokes that lean in towards the middle. */
const spoked = (count, face, lip, k, wide = 0.05, depth = 0.05, twin = 0) => (shop, s, h, rim) => {
  shop.add(new THREE.LatheGeometry([[rim * 0.86, h - depth - 0.02], [rim * 0.94, h - 0.02], [rim, h - 0.004], [rim * 1.02, h - 0.01]].map(p => new THREE.Vector2(...p)), 28), lip, 0, 0, 0, 0, 0, -Math.PI / 2 * s); shop.add(new THREE.CircleGeometry(rim * 0.9, 24), k.dark, s * (h - depth - 0.05), 0, 0, 0, s * Math.PI / 2, 0);
  for (let i = 0; i < count; i++) for (const t of twin ? [-twin, twin] : [0]) { const a = i / count * Math.PI * 2 + t; shop.add(new THREE.BoxGeometry(0.03, rim * 0.84, wide).translate(0, rim * 0.5, 0), face, s * (h - depth - 0.012), 0, 0, a, 0, 0); } shop.add(new THREE.CylinderGeometry(rim * 0.27, rim * 0.3, 0.05, 14), face, s * (h - depth), 0, 0, 0, 0, Math.PI / 2); shop.add(new THREE.CylinderGeometry(rim * 0.13, rim * 0.13, 0.06, 12), k.trim, s * (h - depth + 0.004), 0, 0, 0, 0, Math.PI / 2);
};
/** Writing or a number plate. */
function label(body, w, h, px, x, y, z, turn, draw, tilt = 0) {
  const c = document.createElement("canvas"); c.height = px; c.width = Math.round(px * w / h); const q = c.getContext("2d"); q.textAlign = "center"; q.textBaseline = "middle"; draw(q, c.width, px); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -3 })); m.position.set(x, y, z); m.rotation.set(tilt, turn, 0, "YXZ"); body.add(m);
}
const MINCHO = '"Yu Mincho", "MS Mincho", "Hiragino Mincho ProN", serif', plate = (text, paper, ink) => (q, w, h) => { q.fillStyle = paper; q.fillRect(0, 0, w, h); q.fillStyle = ink; q.font = `800 ${h * 0.6}px "Segoe UI", sans-serif`; q.fillText(text, w / 2, h / 2, w - 10); };
function start() { const car = new THREE.Group(), body = new THREE.Group(); car.add(body); const shop = workshop(), k = kit(); return { car, body, shop, k, box: (w, h, d, x, y, z, m, rx = 0, ry = 0, rz = 0) => shop.add(new THREE.BoxGeometry(w, h, d), m, x, y, z, rx, ry, rz), both: f => { f(1); f(-1); }, rod: (r, l, x, y, z, m, rx = 0, rz = 0) => shop.add(new THREE.CylinderGeometry(r, r, l, 14), m, x, y, z, rx, 0, rz) }; }
/** Brake lights share one material, so main.js only has to change one colour. */
const done = (c, wheelList, scale) => { const tail = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.01, 0.01), c.k.glow); tail.position.set(0, 0.6, -1.5); c.body.add(tail); c.shop.finish(c.body); c.car.scale.setScalar(scale); return { car: c.car, body: c.body, wheels: wheelList, tail }; };

// ---------- AE86 ----------
/** The panda Trueno: flat panels and sharp edges, white over black, pop-ups up. */
export function buildHachiroku() {
  const c = start(), { k, shop, box, both, rod, body } = c, white = paint("#f5f4ef"), F = 1.21, B = -1.19;
  const shoulder = line([[2.0, 0.665], [1.9, 0.7], [0.82, 0.8], [-1.2, 0.83], [-2.02, 0.83], [-2.08, 0.8]]), half = line([[2.0, 0.7], [1.9, 0.775], [1.5, 0.8], [-1.6, 0.805], [-1.95, 0.78], [-2.08, 0.74]]);
  const s = shell(shop, { front: 2.0, back: -2.08, sill: 0.2, keys: [1.9, 0.82, -1.95, -2.02], shoulder, half, deck: line([[2.0, 0.68], [1.9, 0.725], [0.82, 0.85], [-1.7, 0.87], [-2.02, 0.85], [-2.08, 0.8]]), side: r => r < 0.45 ? 0.965 + r * 0.08 : 1.001 - (r - 0.45) * 0.06, rows: [0.2, 0.3, 0.4, 0.485, 0.5, 0.58, 0.64, 2], arches: [[F, 0.355, 0.285], [B, 0.355, 0.285]], flare: 0.018, crown: 3.4, crisp: true, colour: y => y < 0.49 ? k.black : white, dark: k.dark });
  // bumpers: black, square and proud of the body, with a lip underneath
  const bumper = (z, d, hw) => { box(hw * 2, 0.2, 0.2, 0, 0.42, z, k.black); box(hw * 2 - 0.1, 0.13, 0.16, 0, 0.27, z - d * 0.03, k.black); both(q => { box(0.16, 0.2, 0.34, q * (hw - 0.03), 0.42, z - d * 0.17, k.black, 0, q * d * 0.28); }); box(hw * 1.96, 0.02, 0.21, 0, 0.525, z, k.trim); }; bumper(2.03, 1, 0.76); bumper(-2.1, -1, 0.77); box(1.44, 0.03, 0.2, 0, 0.19, 2.02, k.trim);
  box(0.62, 0.07, 0.04, 0, 0.27, 2.115, k.dark); both(q => { box(0.2, 0.085, 0.03, q * 0.5, 0.42, 2.135, paint("#ffe27a", { roughness: 0.2 })); box(0.25, 0.075, 0.04, q * 0.6, 0.6, 2.0, k.amber); box(0.05, 0.05, 0.14, q * 0.785, 0.6, 1.82, k.amber); }); box(0.72, 0.1, 0.04, 0, 0.6, 1.995, k.trim); for (let i = 0; i < 3; i++) box(0.7, 0.008, 0.02, 0, 0.57 + i * 0.03, 2.018, k.black);
  // pop-up lights
  both(q => { box(0.37, 0.17, 0.24, q * 0.52, 0.81, 1.66, white, -0.07); box(0.33, 0.14, 0.02, q * 0.52, 0.815, 1.785, k.black, -0.07); box(0.27, 0.105, 0.02, q * 0.52, 0.818, 1.797, k.lens, -0.07); box(0.4, 0.008, 0.36, q * 0.52, 0.752, 1.62, k.trim, 0.09); });
  // cabin: steep windscreen, flat roof, long sloping hatch
  cabin(shop, { top: [[0.84, 0.83, 0.665, true], [0.14, 1.275, 0.52, false], [-0.68, 1.29, 0.515, true], [-1.72, 0.9, 0.61, false], [-1.8, 0.875, 0.62, false]], base: z => shoulder(z) - 0.01, foot: z => s.wide(shoulder(z), z) - 0.035, pillars: [[-0.3, -0.4, -0.24, -0.33], [-0.98, -1.8, -0.72, -0.98]], rail: 0.055, crisp: true }, white, k.glass); box(1.0, 0.012, 0.3, 0, 1.325, -0.2, k.trim);
  box(1.34, 0.045, 0.24, 0, 0.925, -1.93, k.black, 0.12); both(q => box(0.05, 0.06, 0.2, q * 0.6, 0.89, -1.92, k.black));                                       // ducktail
  // doors, handles, rubbing strips, mirrors, aerial
  both(q => { for (const z of [0.72, -0.36]) box(0.006, 0.52, 0.012, q * (s.wide(0.6, z) + 0.002), 0.55, z, k.trim); box(0.02, 0.03, 0.15, q * (s.wide(0.72, -0.2) + 0.008), 0.72, -0.22, k.black); box(0.022, 0.035, 1.66, q * 0.822, 0.5, 0.01, k.trim); box(0.09, 0.1, 0.16, q * 0.86, 0.885, 0.5, k.black); box(0.1, 0.03, 0.05, q * 0.79, 0.86, 0.52, k.black); box(0.03, 0.09, 1.55, q * 0.79, 0.215, 0.01, k.black); }); box(0.5, 0.01, 0.34, 0, 0.805, 1.28, k.trim, 0.11);
  // back: wide lights either side of the plate
  box(1.46, 0.2, 0.03, 0, 0.665, -2.085, k.trim); both(q => { box(0.35, 0.145, 0.03, q * 0.525, 0.665, -2.105, k.glow); box(0.095, 0.145, 0.03, q * 0.3, 0.665, -2.105, k.amber); box(0.36, 0.008, 0.035, q * 0.525, 0.665, -2.11, k.trim); box(0.03, 0.145, 0.16, q * 0.755, 0.665, -2.02, k.glow); }); rod(0.035, 0.2, -0.5, 0.2, -2.14, k.chrome, Math.PI / 2);
  label(body, 0.84, 0.13, 96, -0.826, 0.625, 0.2, -Math.PI / 2, (q, w, h) => { q.fillStyle = "#17181c"; q.font = `700 ${h * 0.66}px ${MINCHO}`; q.fillText("藤原とうふ店(自家用)", w / 2, h / 2, w - 8); }, 0.02);
  label(body, 0.33, 0.165, 64, 0, 0.41, 2.14, 0, plate("13-954", "#f4f4ee", "#1f6b3c")); label(body, 0.33, 0.165, 64, 0, 0.665, -2.108, Math.PI, plate("13-954", "#f4f4ee", "#1f6b3c"));
  const w = wheels(c.car, [[-0.7, F, 0.3, 0.2, 0.2], [0.7, F, 0.3, 0.2, 0.2], [-0.7, B, 0.3, 0.2, 0.2], [0.7, B, 0.3, 0.2, 0.2]], k, spoked(8, paint("#24262c", { roughness: 0.4 }), k.chrome, k, 0.042, 0.045));
  return done(c, w, 1.25);
}

// ---------- yellow RX-7, FD style ----------
/** All curves: low nose, round hips and a wing on two fins. */
export function buildRx7() {
  const c = start(), { k, shop, box, both, body } = c, yellow = paint("#f4bd00", { roughness: 0.22 }), F = 1.21, B = -1.21;
  const shoulder = line([[2.12, 0.45], [2.02, 0.54], [1.75, 0.675], [1.21, 0.775], [0.7, 0.8], [0, 0.8], [-0.7, 0.845], [-1.21, 0.88], [-1.8, 0.85], [-2.08, 0.77], [-2.16, 0.7]], true), half = line([[2.12, 0.5], [2.04, 0.66], [1.78, 0.8], [1.21, 0.865], [0.5, 0.825], [-0.3, 0.83], [-1.21, 0.89], [-1.8, 0.825], [-2.06, 0.7], [-2.16, 0.56]], true);
  const s = shell(shop, { front: 2.12, back: -2.16, sill: 0.16, shoulder, half, deck: line([[2.12, 0.46], [2.0, 0.57], [1.5, 0.71], [0.78, 0.85], [-1.4, 0.95], [-1.95, 0.91], [-2.1, 0.83], [-2.16, 0.72]], true), side: r => 0.93 + 0.085 * Math.sin(Math.min(1, r * 1.25) * Math.PI / 2) - 0.1 * Math.max(0, r - 0.72) ** 1.5 * 4, rows: [0.16, 0.22, 0.29, 0.36, 0.43, 0.5, 0.57, 0.64, 0.7, 0.76, 2], arches: [[F, 0.36, 0.305], [B, 0.365, 0.305]], flare: 0.02, crown: 2.2, colour: y => y < 0.2 ? k.black : yellow, dark: k.dark });
  // nose: a wide mouth with smaller ducts beside it, lamps in the corners, pop-ups raised
  const slot = (w, h, x, y, z, m, ry = 0) => shop.add(loft([[0.03, w / 2, -h / 2, h / 2], [-0.06, w / 2, -h / 2, h / 2]], 3, 20), m, x, y, z, 0, ry); slot(0.92, 0.15, 0, 0.3, 2.11, k.dark); slot(0.8, 0.018, 0, 0.3, 2.13, k.chrome); both(q => { slot(0.24, 0.1, q * 0.6, 0.285, 2.055, k.dark, q * 0.42); slot(0.34, 0.1, q * 0.585, 0.43, 2.05, k.trim, q * 0.5); slot(0.2, 0.07, q * 0.56, 0.432, 2.072, k.clear, q * 0.5); slot(0.09, 0.07, q * 0.71, 0.43, 1.985, k.amber, q * 0.75); });
  both(q => { shop.add(loft([[0.13, 0.15, -0.07, 0.055], [0.04, 0.165, -0.08, 0.07], [-0.12, 0.13, -0.08, 0.03]], 3, 18), yellow, q * 0.545, 0.765, 1.5, -0.05); shop.add(loft([[0.012, 0.115, -0.05, 0.04], [0, 0.115, -0.05, 0.04]], 3, 18), k.lens, q * 0.545, 0.768, 1.63, -0.05); });
  cabin(shop, { top: [[0.78, 0.835, 0.67, true], [0.06, 1.185, 0.5, false], [-0.48, 1.205, 0.485, true], [-1.46, 0.965, 0.56, false], [-1.62, 0.92, 0.58, false]], base: z => shoulder(z) - 0.012, foot: z => s.wide(shoulder(z), z) - 0.03, pillars: [[-0.38, -0.52, -0.36, -0.46], [-0.96, -1.62, -0.74, -0.98]], rail: 0.045, crown: 0.045, soft: true }, yellow, k.glass);
  both(q => { for (const z of [0.66, -0.44]) box(0.006, 0.5, 0.01, q * (s.wide(0.55, z) + 0.001), 0.53, z, k.trim); shop.add(loft([[0.07, 0.05, -0.035, 0.04], [0, 0.085, -0.045, 0.055], [-0.07, 0.07, -0.035, 0.045]], 2.4, 14), yellow, q * 0.88, 0.875, 0.5); box(0.1, 0.03, 0.05, q * 0.79, 0.85, 0.5, k.black); box(0.05, 0.05, 1.56, q * 0.83, 0.175, 0, yellow); box(0.012, 0.11, 0.2, q * (s.wide(0.55, 0.8) + 0.004), 0.55, 0.81, k.dark, 0, 0, 0); });
  // back: one dark smoked strip with round lamps behind it, then the wing
  const tailZ = x => -2.178 + Math.max(0, (Math.abs(x) - 0.5) / 0.26) ** 1.7 * 0.24, tilt = x => Math.sign(x) * Math.max(0, Math.abs(x) - 0.5) * 2.6;       // follows the curve of the bumper
  shop.add(panel((u, v) => { const x = (u - 0.5) * 1.5; return [x, 0.585 + v * 0.155 - 0.03 * Math.abs(u - 0.5) * (1 - v), tailZ(x) + v * 0.012]; }, 26, 2), k.glass); both(q => { for (const [x, r] of [[0.42, 0.058], [0.585, 0.062]]) shop.add(new THREE.CylinderGeometry(r, r, 0.014, 22).rotateX(Math.PI / 2), k.glow, q * x, 0.66, tailZ(x) - 0.004, 0, -q * tilt(x) * 1.2); box(0.16, 0.045, 0.02, q * 0.42, 0.43, -2.168, k.amber); box(0.012, 0.045, 0.1, q * 0.845, 0.5, -1.72, k.glow); });
  box(1.16, 0.09, 0.05, 0, 0.21, -2.13, k.black); shop.add(new THREE.CylinderGeometry(0.06, 0.065, 0.22, 18, 1, true), k.chrome, -0.46, 0.25, -2.17, Math.PI / 2); shop.add(new THREE.CircleGeometry(0.055, 16), k.dark, -0.46, 0.25, -2.2, 0, Math.PI);
  both(q => shop.add(panel((u, v) => [q * (0.6 + 0.07 * u ** 1.5), 0.88 + u * 0.19, -1.72 - v * (0.32 - 0.1 * u) - 0.16 * u], 8, 3), yellow)); shop.add(loft([[-1.86, 0.66, 1.055, 1.075], [-1.94, 0.67, 1.05, 1.085], [-2.08, 0.66, 1.075, 1.09]], 4, 20), yellow);
  label(body, 0.33, 0.165, 64, 0, 0.47, -2.172, Math.PI, plate("70-13", "#f4f4ee", "#1f6b3c")); label(body, 0.33, 0.12, 64, 0, 0.19, 2.135, 0, plate("70-13", "#f4f4ee", "#1f6b3c"));
  return done(c, wheels(c.car, [[-0.755, F, 0.318, 0.235, 0.228], [0.755, F, 0.318, 0.235, 0.228], [-0.765, B, 0.318, 0.255, 0.228], [0.765, B, 0.318, 0.255, 0.228]], k, spoked(5, paint("#d9dce2", { roughness: 0.25, metalness: 0.5 }), k.chrome, k, 0.04, 0.05, 0.15)), 1.25);
}

// ---------- black GT-R, R32 style ----------
/** Broad and square shouldered, with four round tail lights. */
export function buildGtr() {
  const c = start(), { k, shop, box, both, body } = c, black = paint("#1b1e27", { roughness: 0.24, metalness: 0.35, envMapIntensity: 2.6 }), F = 1.31, B = -1.305;
  const shoulder = line([[2.17, 0.62], [2.08, 0.675], [1.31, 0.785], [0.85, 0.82], [-0.6, 0.865], [-1.9, 0.9], [-2.28, 0.885], [-2.37, 0.81]], true), half = line([[2.17, 0.66], [2.06, 0.79], [1.75, 0.85], [1.31, 0.888], [0.7, 0.85], [-0.5, 0.852], [-1.305, 0.898], [-2.0, 0.855], [-2.26, 0.8], [-2.37, 0.72]], true);
  const s = shell(shop, { front: 2.17, back: -2.37, sill: 0.19, shoulder, half, deck: line([[2.17, 0.64], [2.05, 0.7], [0.84, 0.87], [-1.5, 0.94], [-2.25, 0.93], [-2.37, 0.83]], true), side: r => 0.955 + 0.05 * Math.sin(Math.min(1, r * 1.5) * Math.PI / 2) - 0.05 * Math.max(0, r - 0.7) * 2, rows: [0.19, 0.26, 0.34, 0.42, 0.5, 0.58, 0.66, 0.74, 2], arches: [[F, 0.37, 0.31], [B, 0.37, 0.31]], flare: 0.032, crown: 3, colour: () => black, dark: k.dark });
  // front: slim lamps, a narrow grille, and a big bumper opening with the intercooler behind it
  box(0.78, 0.085, 0.04, 0, 0.605, 2.165, k.dark); box(0.78, 0.01, 0.045, 0, 0.605, 2.175, black); both(q => { box(0.35, 0.11, 0.05, q * 0.555, 0.6, 2.13, k.trim, 0, q * 0.26); box(0.27, 0.08, 0.02, q * 0.535, 0.6, 2.162, k.lens, 0, q * 0.26); box(0.11, 0.1, 0.06, q * 0.745, 0.6, 2.02, k.amber, 0, q * 0.75); box(0.2, 0.09, 0.05, q * 0.57, 0.335, 2.13, k.dark, 0, q * 0.26); box(0.13, 0.07, 0.02, q * 0.6, 0.45, 2.145, k.amber, 0, q * 0.28); });
  box(1.38, 0.24, 0.1, 0, 0.36, 2.13, black); box(0.86, 0.2, 0.03, 0, 0.345, 2.182, k.dark); box(0.78, 0.15, 0.02, 0, 0.345, 2.19, k.chrome); for (let i = 0; i < 5; i++) box(0.78, 0.008, 0.02, 0, 0.29 + i * 0.027, 2.2, k.dark); box(1.5, 0.04, 0.2, 0, 0.2, 2.12, k.trim); box(0.62, 0.02, 0.05, 0, 0.71, 2.06, k.dark);
  cabin(shop, { top: [[0.86, 0.855, 0.685, true], [0.18, 1.275, 0.54, false], [-0.7, 1.3, 0.53, true], [-1.42, 0.965, 0.62, false], [-1.52, 0.935, 0.64, false]], base: z => shoulder(z) - 0.012, foot: z => s.wide(shoulder(z), z) - 0.035, pillars: [[-0.3, -0.42, -0.26, -0.36], [-0.98, -1.52, -0.74, -0.95]], rail: 0.055, crown: 0.035, soft: false }, black, k.glass);
  both(q => { for (const z of [0.74, -0.38]) box(0.006, 0.54, 0.01, q * (s.wide(0.55, z) + 0.001), 0.56, z, k.dark); box(0.02, 0.03, 0.15, q * (s.wide(0.74, -0.2) + 0.006), 0.74, -0.22, k.trim); box(0.13, 0.1, 0.13, q * 0.9, 0.9, 0.56, black); box(0.1, 0.03, 0.05, q * 0.81, 0.87, 0.56, k.trim); box(0.06, 0.1, 1.72, q * 0.845, 0.21, 0, black); });
  // back: four round lamps, bumper, wing and a fat exhaust
  box(1.4, 0.2, 0.03, 0, 0.7, -2.365, k.trim); both(q => { for (const [x, r] of [[0.58, 0.086], [0.37, 0.078]]) { shop.add(new THREE.CylinderGeometry(r, r, 0.03, 24), k.glow, q * x, 0.7, -2.385, Math.PI / 2); shop.add(new THREE.TorusGeometry(r + 0.008, 0.012, 8, 26), k.dark, q * x, 0.7, -2.395); shop.add(new THREE.CylinderGeometry(r * 0.38, r * 0.38, 0.035, 16), x < 0.5 ? k.amber : k.trim, q * x, 0.7, -2.387, Math.PI / 2); } box(0.1, 0.045, 0.02, q * 0.62, 0.42, -2.42, k.glow); });
  box(1.58, 0.3, 0.14, 0, 0.4, -2.34, black); box(1.0, 0.1, 0.1, 0, 0.22, -2.34, k.trim); shop.add(new THREE.CylinderGeometry(0.07, 0.07, 0.28, 20, 1, true), k.chrome, -0.5, 0.25, -2.38, Math.PI / 2); shop.add(new THREE.CircleGeometry(0.066, 18), k.dark, -0.5, 0.25, -2.46, 0, Math.PI);
  both(q => box(0.07, 0.17, 0.22, q * 0.7, 0.98, -2.15, black, 0.2)); shop.add(loft([[-2.08, 0.76, 1.06, 1.085], [-2.2, 0.77, 1.055, 1.1], [-2.36, 0.76, 1.085, 1.105]], 5, 20), black);
  label(body, 0.33, 0.165, 64, 0, 0.44, -2.418, Math.PI, plate("32-89", "#f4f4ee", "#1f6b3c")); label(body, 0.33, 0.13, 64, 0, 0.255, 2.215, 0, plate("32-89", "#f4f4ee", "#1f6b3c"));
  return done(c, wheels(c.car, [[-0.765, F, 0.325, 0.24, 0.23], [0.765, F, 0.325, 0.24, 0.23], [-0.77, B, 0.325, 0.25, 0.23], [0.77, B, 0.325, 0.25, 0.23]], k, spoked(5, paint("#5c616b", { roughness: 0.3, metalness: 0.6 }), k.chrome, k, 0.075, 0.045)), 1.25);
}

// ---------- the tofu truck ----------
/** A tiny delivery truck with crates of tofu in the back. 660 cc of fury. */
export function buildKei() {
  const c = start(), { k, shop, box, both, body } = c, white = paint("#f1f0e8", { roughness: 0.4 }), grey = paint("#a9adb5", { roughness: 0.5 }), wood = paint("#b98a55", { roughness: 0.85 }), plank = paint("#a07443", { roughness: 0.9 }), tofu = paint("#fffdf4", { roughness: 0.6 }), blue = paint("#2e5fa8", { roughness: 0.5 }), F = 0.9, B = -1.02;
  const s = shell(shop, { front: 1.62, back: 0.36, sill: 0.3, shoulder: line([[1.62, 0.86], [1.55, 0.93], [0.36, 0.96]]), half: line([[1.62, 0.6], [1.56, 0.67], [1.3, 0.695], [0.36, 0.7]], true), deck: line([[1.62, 0.87], [1.5, 0.97], [0.36, 0.98]]), side: r => 0.985 + 0.02 * Math.sin(r * Math.PI), rows: [0.3, 0.38, 0.46, 0.54, 0.62, 0.7, 0.8, 2], arches: [[F, 0.315, 0.265]], flare: 0.012, crown: 3, colour: () => white, dark: k.dark });
  cabin(shop, { top: [[1.53, 0.95, 0.635, true], [1.2, 1.6, 0.56, false], [0.47, 1.655, 0.555, true], [0.37, 1.0, 0.62, false], [0.36, 0.97, 0.63, false]], base: () => 0.94, foot: () => 0.675, pillars: [[0.62, 0.36, 0.6, 0.42], [1.24, 1.2, 1.2, 1.165]], rail: 0.07, crown: 0.03, crisp: false }, white, k.glass);
  // face: round lamps in black surrounds, bumper, wipers, big mirrors
  both(q => { box(0.26, 0.2, 0.03, q * 0.47, 0.68, 1.625, k.black, 0, q * 0.1); shop.add(new THREE.CylinderGeometry(0.078, 0.078, 0.03, 22), k.lens, q * 0.445, 0.68, 1.643, Math.PI / 2); shop.add(new THREE.TorusGeometry(0.083, 0.01, 8, 24), k.chrome, q * 0.445, 0.68, 1.65); box(0.07, 0.17, 0.03, q * 0.57, 0.68, 1.625, k.amber, 0, q * 0.2); box(0.1, 0.05, 0.02, q * 0.5, 0.42, 1.72, k.amber); box(0.05, 0.19, 0.12, q * 0.83, 1.15, 1.3, k.black); box(0.14, 0.02, 0.02, q * 0.75, 1.07, 1.3, k.black); box(0.006, 0.6, 0.01, q * 0.705, 0.66, 1.18, k.trim); box(0.006, 0.6, 0.01, q * 0.705, 0.66, 0.46, k.trim); box(0.02, 0.05, 0.12, q * 0.71, 0.84, 0.58, k.black); box(0.3, 0.012, 0.012, q * 0.2, 1.0, 1.53, k.black, 0, 0, 0.16); });
  box(1.34, 0.16, 0.16, 0, 0.42, 1.63, k.black); box(0.5, 0.04, 0.02, 0, 0.42, 1.715, k.trim);
  // the bed: floor, ribbed drop sides, and the frame underneath
  box(1.4, 0.05, 1.98, 0, 0.66, -0.66, grey); box(0.8, 0.14, 1.95, 0, 0.5, -0.66, k.trim); both(q => { box(0.035, 0.27, 1.96, q * 0.69, 0.81, -0.66, white); for (let i = 0; i < 6; i++) box(0.012, 0.2, 0.025, q * 0.712, 0.81, 0.16 - i * 0.33, grey); box(0.05, 0.03, 1.98, q * 0.69, 0.95, -0.66, grey); box(0.03, 0.2, 0.14, q * 0.6, 0.34, -1.38, k.black); box(0.24, 0.24, 0.4, q * 0.5, 0.47, -0.1, k.trim); }); box(1.4, 0.27, 0.035, 0, 0.81, -1.64, white); box(1.36, 0.62, 0.03, 0, 1.25, 0.28, k.trim, 0, 0, 0); both(q => box(0.04, 0.9, 0.04, q * 0.66, 1.1, 0.3, grey));
  // crates of tofu, a tub of water and a rope
  const crate = (x, y, z, turn = 0) => { const w = 0.54, d = 0.5, sx = Math.sin(turn), cx = Math.cos(turn), at = (a, b) => [x + a * cx + b * sx, z - a * sx + b * cx]; for (const [a, b, ww, dd] of [[0, d / 2, w, 0.025], [0, -d / 2, w, 0.025], [w / 2, 0, 0.025, d], [-w / 2, 0, 0.025, d]]) for (const h of [0.05, 0.15]) { const [px, pz] = at(a, b); box(ww, 0.075, dd, px, y + h, pz, h > 0.1 ? wood : plank, 0, turn); } box(w, 0.02, d, x, y + 0.01, z, plank, 0, turn); for (const a of [-0.13, 0.13]) for (const b of [-0.12, 0.12]) { const [px, pz] = at(a, b); box(0.2, 0.12, 0.18, px, y + 0.1, pz, tofu, 0, turn); } };
  for (const z of [-0.12, -0.68]) for (const x of [-0.32, 0.3]) { crate(x, 0.69, z, x * 0.06); crate(x, 0.9, z, -x * 0.08); } crate(-0.3, 1.11, -0.14, 0.12); crate(0.32, 0.69, -1.3, 0.05); shop.add(new THREE.CylinderGeometry(0.24, 0.2, 0.3, 20, 1, true), blue, -0.34, 0.84, -1.3); shop.add(new THREE.CircleGeometry(0.225, 20), paint("#8fc4e8", { roughness: 0.05 }), -0.34, 0.95, -1.3, -Math.PI / 2);
  both(q => { box(0.09, 0.13, 0.03, q * 0.6, 0.6, -1.665, k.glow); box(0.09, 0.05, 0.03, q * 0.6, 0.5, -1.665, k.amber); }); box(1.3, 0.06, 0.06, 0, 0.42, -1.64, k.black); shop.add(new THREE.CylinderGeometry(0.022, 0.022, 0.16, 10), k.chrome, 0.4, 0.33, -1.64, Math.PI / 2);
  const shopName = (q, w, h) => { q.fillStyle = "#17181c"; q.font = `700 ${h * 0.7}px ${MINCHO}`; q.fillText("藤原とうふ店", w / 2, h / 2, w - 8); }; for (const q of [1, -1]) { label(body, 0.6, 0.11, 96, q * 0.71, 0.72, 0.84, q * Math.PI / 2, (g, w, h) => { shopName(g, w, h); }); label(body, 1.3, 0.2, 96, q * 0.7215, 0.81, -0.66, q * Math.PI / 2, (g, w, h) => { g.fillStyle = "#1d3c78"; g.font = `700 ${h * 0.86}px ${MINCHO}`; g.fillText("と う ふ", w / 2, h / 2, w - 8); }); }
  label(body, 0.3, 0.15, 64, 0, 0.42, 1.718, 0, plate("86-10", "#f6c945", "#14161c")); label(body, 0.3, 0.15, 64, 0, 0.56, -1.672, Math.PI, plate("86-10", "#f6c945", "#14161c"));
  const steel = (sh, q, h, rim) => { sh.add(new THREE.CircleGeometry(rim, 24), k.chrome, q * (h - 0.02), 0, 0, 0, q * Math.PI / 2, 0); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; sh.add(new THREE.CircleGeometry(0.02, 10), k.dark, q * (h - 0.012), Math.sin(a) * rim * 0.72, Math.cos(a) * rim * 0.72, 0, q * Math.PI / 2, 0); } sh.add(new THREE.SphereGeometry(rim * 0.42, 14, 8), grey, q * (h - 0.045), 0, 0); };
  return done(c, wheels(c.car, [[-0.6, F, 0.26, 0.145, 0.165], [0.6, F, 0.26, 0.145, 0.165], [-0.6, B, 0.26, 0.145, 0.165], [0.6, B, 0.26, 0.145, 0.165]], k, steel), 1.25);
}
