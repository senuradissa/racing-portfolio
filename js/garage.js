// The road cars. The truck is built from code. The others use other artists' models, loaded by models.js. No logos.
// Everything is in metres with the ground at 0. +z is the front, +x is the car's left.
import * as THREE from "three";
import { loft, panel, workshop } from "./build.js";
import { bright } from "./look.js";
import { ecoloCar } from "./landmarks.js";
import { MODELS, modelCar, paintedCar, wrappedCar } from "./models.js";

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
/** Fills a pillar right up to the edge of the front or back window: a strip along the edge of the side glass, thick metres deep. */
function pillar(shop, cab, base, z0, z1, thick, m) { const g = skin(Array.from({ length: 19 }, (_, n) => { const z = z0 + (z1 - z0) * n / 18, tall = Math.max(0.001, cab.y(z) - base(z)), v = Math.max(0, 1 - thick / tall); return Array.from({ length: 6 }, (_, i) => cab.side(z, v + (1 - v) * i / 5, 0.0095)); })); shop.add(g, m); shop.add(g.clone().scale(-1, 1, 1), m); }
/** All four wheels. style draws the rim with the workshop it's given. */
function wheels(car, list, k, style) {
  return list.map(([x, z, R, w, rim]) => {
    const pivot = new THREE.Group(), roll = new THREE.Group(), shop = workshop(), s = Math.sign(x), h = w / 2; pivot.position.set(x, R, z); pivot.add(roll); car.add(pivot);
    shop.add(new THREE.LatheGeometry([[rim, -h + 0.01], [R * 0.9, -h], [R * 0.975, -h + 0.02], [R, -h + 0.05], [R, h - 0.05], [R * 0.975, h - 0.02], [R * 0.9, h], [rim, h - 0.01]].map(p => new THREE.Vector2(...p)), 28), k.rubber, 0, 0, 0, 0, 0, Math.PI / 2); shop.add(new THREE.CircleGeometry(rim, 24), k.dark, -s * (h - 0.03), 0, 0, 0, -s * Math.PI / 2, 0);
    style(shop, s, h, rim); shop.bake(roll); return { pivot, roll, front: z > 0 };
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
const done = (c, wheelList, scale, popups = null) => { const tail = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.01, 0.01), c.k.glow); tail.position.set(0, 0.6, -1.5); c.body.add(tail); c.shop.bake(c.body); c.car.scale.setScalar(scale); return { car: c.car, body: c.body, wheels: wheelList, tail, popups }; };

// ---------- painted cars ----------
/*
 * The AE86 is one smooth body with a picture painted on it, measured from photos of real ones.
 * The picture has four parts: the side, the top, the front and the back. Only half of the last three is drawn, because cars are symmetrical.
 */
const PX = 300, SIDE = [4.7, 1.42], HALF = 0.95, MIDZ = 2.25;             // pixels in a metre, and how many metres each part covers
const PAD = 14, CW = Math.round((SIDE[0] + HALF) * PX) + PAD * 2, CH = Math.round((SIDE[1] + HALF) * PX) + PAD * 2;       // PAD keeps colours from leaking between the parts
const PART = { side: [0, 0], top: [0, SIDE[1] * PX + PAD], front: [SIDE[0] * PX + PAD, 0], back: [SIDE[0] * PX + PAD, 1.19 * PX] }, ROOM = { side: [0, 0, SIDE[0], SIDE[1]], top: [0, -PAD / PX, SIDE[0], HALF], front: [-PAD / PX, 0, HALF, 1.16], back: [-PAD / PX, 0, HALF, 1.16] };
/** Where a spot on the car is in the picture. a = z for the side and top, x for the front and back. b = height, or x for the top. */
const spotOn = { side: (z, y) => [MIDZ + 0.05 - z, SIDE[1] - y], top: (z, x) => [MIDZ + 0.05 - z, Math.abs(x)], front: (x, y) => [Math.abs(x), 1.15 - y], back: (x, y) => [Math.abs(x), 1.15 - y] };
function painter() {
  const colour = document.createElement("canvas"), shine = document.createElement("canvas"); colour.width = CW; colour.height = CH; shine.width = CW / 2; shine.height = CH / 2; const g = colour.getContext("2d"), s = shine.getContext("2d"); s.scale(0.5, 0.5);
  const gloss = { paint: "rgb(0,80,0)", glass: "rgb(0,12,130)", dull: "rgb(0,190,0)", lamp: "rgb(0,40,0)" }, past = v => Math.abs(v) < 0.001 ? -0.1 : v, at = (part, a, b) => { const [u, v] = part === "side" ? spotOn.side(a, b) : part === "top" ? [MIDZ + 0.05 - a, past(b)] : [past(a), 1.15 - b]; return [PART[part][0] + u * PX, PART[part][1] + v * PX]; };      // anything that touches the middle runs a little past it
  const within = (c, part, draw) => { const [x, y, w, h] = ROOM[part]; c.save(); c.beginPath(); c.rect(PART[part][0] + x * PX, PART[part][1] + y * PX, (w - x) * PX, (h - y) * PX); c.clip(); draw(); c.restore(); };
  const path = (c, part, points, round) => { const p = points.map(q => at(part, ...q)); c.beginPath(); if (round) { const n = p.length, mid = (q, r) => [(q[0] + r[0]) / 2, (q[1] + r[1]) / 2]; c.moveTo(...mid(p[n - 1], p[0])); for (let i = 0; i < n; i++) round >= 0.05 ? c.quadraticCurveTo(...p[i], ...mid(p[i], p[(i + 1) % n])) : c.arcTo(...p[i], ...mid(p[i], p[(i + 1) % n]), round * PX); } else p.forEach((q, i) => i ? c.lineTo(...q) : c.moveTo(...q)); c.closePath(); };
  const api = {
    all(color) { g.fillStyle = color; g.fillRect(0, 0, CW, CH); s.fillStyle = gloss.paint; s.fillRect(0, 0, CW, CH); return api; },
    fill(part, points, color, finish = "paint", round = 0) { for (const [c, k] of [[g, color], [s, gloss[finish]]]) within(c, part, () => { c.fillStyle = k; path(c, part, points, round); c.fill(); }); return api; },
    box(part, a0, a1, b0, b1, color, finish, round) { return api.fill(part, [[a0, b0], [a1, b0], [a1, b1], [a0, b1]], color, finish, round); },
    line(part, points, width, color, finish = "dull", round = 0, close = false) { for (const [c, k] of [[g, color], [s, gloss[finish]]]) within(c, part, () => { c.strokeStyle = k; c.lineWidth = width * PX; c.lineJoin = "round"; if (close) path(c, part, points, round); else { c.beginPath(); points.forEach((q, i) => i ? c.lineTo(...at(part, ...q)) : c.moveTo(...at(part, ...q))); } c.stroke(); }); return api; },
    disc(part, a, b, r, color, finish = "lamp") { for (const [c, k] of [[g, color], [s, gloss[finish]]]) { c.fillStyle = k; c.beginPath(); c.arc(...at(part, a, b), r * PX, 0, 7); c.fill(); } return api; },
    arc(a, b, r, width, color, finish = "dull") { for (const [c, k] of [[g, color], [s, gloss[finish]]]) { c.strokeStyle = k; c.lineWidth = width * PX; c.beginPath(); c.arc(...at("side", a, b), r * PX, Math.PI * 0.94, Math.PI * 2.06); c.stroke(); } return api; },
    material() { const map = new THREE.CanvasTexture(colour), rough = new THREE.CanvasTexture(shine); map.colorSpace = THREE.SRGBColorSpace; for (const t of [map, rough]) { t.flipY = false; t.anisotropy = 8; } return new THREE.MeshStandardMaterial({ map, roughnessMap: rough, metalnessMap: rough, roughness: 1, metalness: 1, envMapIntensity: 1.7, side: THREE.DoubleSide }); },
  }; return api;
}
/**
 * The body. Everything is a curve along the car (z) or up its ends (y):
 *   nose(y), tail(y) = where the front and back are at each height        wrap = [front, back] how far the corners curve round
 *   belt(z), rail(z), mid(z) = height of the bottom of the windows, the edge of the roof or bonnet, and the centre line
 *   sillW, lowW, beltW, railW = half widths at those heights
 */
function carBody(b, material, dark) {
  const zs = new Set(b.keys), front = Math.max(...b.noseAt.map(p => p[1])), back = Math.min(...b.tailAt.map(p => p[1])); for (let z = back; z <= front; z += 0.06) zs.add(+z.toFixed(3)); zs.add(front); for (const [az, r] of b.arches) for (let k = 0; k <= 18; k++) zs.add(az + Math.cos(k / 18 * Math.PI) * r); const list = [...zs].sort((p, q) => q - p).filter((z, i, l) => !i || l[i - 1] - z > 0.004);
  const nose = line([...b.noseAt].sort((p, q) => q[0] - p[0]), true), tail = line([...b.tailAt].sort((p, q) => q[0] - p[0]), true), bend = b.power || 3, [wf, wb] = b.wrap;
  const wide = (y, z) => { const lo = b.sillW(z), m = b.lowW(z), hi = b.beltW(z), top = b.belt(z), r = Math.max(0, Math.min(1, (y - b.sill) / (top - b.sill))), k = 0.5; let x = r < k ? m + (lo - m) * (1 - r / k) ** 2 : m + (hi - m) * ((r - k) / (1 - k)) ** 2; for (const [az, ar, ay] of b.arches) { const d = (Math.hypot(z - az, y - ay) - ar) / 0.09; if (y > ay - 0.1) x += b.flare * Math.exp(-d * d); } return x; };
  const floor = z => { let y = b.sill; for (const [az, r, ay] of b.arches) { const d = Math.abs(z - az); if (d < r) y = Math.max(y, ay + Math.sqrt(r * r - d * d)); } return y; };
  const clampZ = (z, y) => Math.max(tail(y) + wb, Math.min(nose(y) - wf, z)), pos = [], uv = [], nor = [];
  const sheet = (rows, part, flip, crisp) => {                 // rows of points -> faces, with smooth shading inside each sheet
    const n = rows[0].length, g = new THREE.BufferGeometry(), p = rows.flat(2), idx = []; for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < n - 1; j++) { const a = i * n + j, c = a + n; flip ? idx.push(a, a + 1, c, a + 1, c + 1, c) : idx.push(a, c, a + 1, a + 1, c, c + 1); }
    g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setIndex(idx); g.computeVertexNormals(); const N = g.attributes.normal;
    for (const k of idx) { const x = p[k * 3], y = p[k * 3 + 1], z = p[k * 3 + 2], [u, v] = part === "side" ? spotOn.side(z, y) : part === "top" ? spotOn.top(z, x) : spotOn[part](x, y); pos.push(x, y, z); nor.push(N.getX(k), N.getY(k), N.getZ(k)); uv.push((PART[part][0] + u * PX) / CW, (PART[part][1] + v * PX) / CH); }
  };
  const A = 11, B = 5, C = 8, lower = (z, j) => { const f = floor(z), top = b.belt(z), y = Math.min(top, Math.max(f, b.sill + (top - b.sill) * j / A)), q = clampZ(z, y); return [wide(y, q), y, q]; };
  for (const s of [1, -1]) {
    const side = list.map(z => [...Array.from({ length: A + 1 }, (_, j) => lower(z, j)), ...(b.soft ? Array.from({ length: B }, (_, j) => upper(z, (j + 1) / B)) : [])].map(([x, y, q]) => [x * s, y, q])); sheet(side, "side", s < 0);
    if (!b.soft) sheet(list.map(z => Array.from({ length: B + 1 }, (_, j) => upper(z, j / B)).map(([x, y, q]) => [x * s, y, q])), "side", s < 0);
  }
  function upper(z, v) { const y0 = b.belt(z), y1 = Math.max(y0 + 0.002, b.rail(z)), y = y0 + (y1 - y0) * v, q = clampZ(z, Math.min(y, b.belt(z))); return [b.beltW(q) + (b.railW(q) - b.beltW(q)) * (b.soft ? v ** 1.5 : v), y, q]; }
  const limit = (u, z) => { const yf = b.rail(front - wf), yb = b.rail(back + wb); return Math.max(tail(yb) + wb * Math.abs(u) ** bend, Math.min(nose(yf) - wf * Math.abs(u) ** bend, z)); };
  sheet(list.map(z => Array.from({ length: C * 2 + 1 }, (_, k) => { const u = 1 - k / C, q = limit(u, z), e = upper(q, 1), m = b.mid(q); return [e[0] * u, e[1] + (Math.max(m, e[1]) - e[1]) * (1 - Math.abs(u) ** (b.crown || 2.4)), q]; })), "top", false);
  for (const [end, part, edge, w, dir] of [[nose, "front", front - wf, wf, 1], [tail, "back", back + wb, wb, -1]]) {
    const rows = []; for (let j = 0; j <= 16; j++) { const top = b.rail(edge), y = b.sill + (top - b.sill) * j / 16; rows.push(Array.from({ length: 21 }, (_, k) => { const u = 1 - k / 10, ze = end(y) - dir * w, x = y <= b.belt(ze) ? wide(y, ze) : b.beltW(ze) + (b.railW(ze) - b.beltW(ze)) * (y - b.belt(ze)) / Math.max(0.001, top - b.belt(ze)); return [x * u, y, end(y) - dir * w * Math.abs(u) ** bend]; })); }
    const m = b.mid(end(b.rail(edge))), e = b.rail(edge); rows.push(rows[16].map(([x, , z], k) => [x, e + Math.max(0, m - e) * (1 - Math.abs(1 - k / 10) ** (b.crown || 2.4)), z])); sheet(rows, part, dir > 0);
  }
  const g = new THREE.BufferGeometry(); for (const [n, a, k] of [["position", pos, 3], ["normal", nor, 3], ["uv", uv, 2]]) g.setAttribute(n, new THREE.Float32BufferAttribute(a, k)); const mesh = new THREE.Mesh(g, material); mesh.castShadow = mesh.receiveShadow = true;
  const across = (end, y) => { const isNose = end > 0, ze = isNose ? nose(y) - wf : tail(y) + wb, top = b.rail(isNose ? front - wf : back + wb); return y <= b.belt(ze) ? wide(y, ze) : b.beltW(ze) + (b.railW(ze) - b.beltW(ze)) * (y - b.belt(ze)) / Math.max(0.001, top - b.belt(ze)); };
  /** A lamp on the front (end = 1) or back (-1). shape(u, v) gives [x, y]; it's lifted a few millimetres off the paint. */
  const lamp = (end, shape, nu = 10, nv = 3) => panel((u, v) => { const [x, y] = shape(u, v), r = Math.min(1, Math.abs(x) / across(end, y)); return [x, y, end > 0 ? nose(y) - wf * r ** bend + 0.007 : tail(y) + wb * r ** bend - 0.007]; }, nu, nv);
  const square = (x0, x1, y0, y1) => (u, v) => [x0 + (x1 - x0) * u, y0 + (y1 - y0) * v], ring = (x, y, r0, r1) => (u, v) => { const a = u * Math.PI * 2, r = r0 + (r1 - r0) * v; return [x + Math.cos(a) * r, y + Math.sin(a) * r]; };
  return { mesh, wide, lamp, square, ring, tubs(shop) { for (const [az, r, ay] of b.arches) for (const s of [1, -1]) { shop.add(new THREE.CylinderGeometry(r, r, 0.4, 20, 1, true, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2).rotateY(Math.PI / 2), dark, s * (b.lowW(az) - 0.22), ay, az); shop.add(new THREE.CircleGeometry(r, 20, 0, Math.PI), dark, s * (b.lowW(az) - 0.4), ay, az, 0, s * Math.PI / 2); } shop.add(new THREE.BoxGeometry(b.sillW(0) * 1.8, 0.04, (front - back) * 0.72), dark, 0, b.sill + 0.02, (front + back) / 2); } };
}
/** Puts a flat lamp, plate or badge on the front or back, following the curve of the corner. */
const finishCar = (c, b, painted, wheelList, scale) => { painted.tubs(c.shop); c.body.add(painted.mesh); const tail = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.01, 0.01), c.k.glow); tail.position.set(0, 0.5, -1.2); c.body.add(tail); c.shop.bake(c.body); c.car.scale.setScalar(scale); return { car: c.car, body: c.body, wheels: wheelList, tail }; };
const GLASS = "#10161d", TRIM = "#15161a", GAP = "#2c2e34";

// ---------- AE86 ----------
/** Takumi's Trueno in panda paint. The body is Martin Trafas' model. */
export function buildHachiroku() {
  if (!MODELS.ae86) return homemadeHachiroku();
  const c = start(), { k, box, both, body } = c, m = modelCar("ae86", c.car, body, { paint: ["#f4f4ef", "shiny"], black: ["#15161a", "shiny"], trim: ["#131418", "dull"], glass: ["#131a23", "metal"], chrome: ["#c9ced7", "metal"], clear: ["#dfe6ee", "shiny"], amber: ["#ef7d1a", "shiny"], glow: ["#fff", "glow"], lens: ["#fff", "lens"], rim: ["#4a4d54", "metal"], disc: ["#8a8d93", "metal"], rubber: ["#191a1e", "dull"] }, k);
  both(q => { box(0.15, 0.085, 0.05, q * 0.49, 0.345, 1.99, k.black); box(0.13, 0.066, 0.012, q * 0.49, 0.345, 2.018, paint("#ffe21f", { roughness: 0.15 })); });                        // yellow fog lamps
  box(1.3, 0.24, 0.01, 0, 0.54, 1.84, k.dark);
  shopSign(body, -0.816, 0.72, 0.18); for (const [y, z, turn] of [[0.4, 2.056, 0], [0.66, -2.085, Math.PI]]) label(body, 0.33, 0.165, 64, 0, y, z, turn, plate("13-954", "#f4f4ee", "#1f6b3c"));
  return done(c, m.wheels, 1.25, m.popups);
}
/** "Fujiwara Tofu Shop (private use)", on the driver's door. */
const shopSign = (body, x, y, z) => label(body, 0.78, 0.115, 96, x, y, z, -Math.PI / 2, (q, w, h) => { q.fillStyle = "#17181c"; q.font = `700 ${h * 0.95}px ${MINCHO}`; q.textAlign = "left"; q.fillText("藤原とうふ店", 4, h / 2, w * 0.74); q.font = `700 ${h * 0.5}px ${MINCHO}`; q.fillText("(自家用)", w * 0.76, h * 0.66, w * 0.24); }, 0.03);
/** My own version, built from code, in case the model can't load. The early three-door GT-APEX in panda paint, pop-ups up, yellow fog lamps, eight-spoke wheels. */
function homemadeHachiroku() {
  const c = start(), { k, shop, box, both, body } = c, white = "#f4f4ef", A = [[1.2, 0.345, 0.3], [-1.2, 0.345, 0.3]];
  const b = { keys: [0.7, 0.09, -0.03, -0.62, -0.97, -1.5, -1.8], arches: A, sill: 0.2, flare: 0.014, wrap: [0.11, 0.1], power: 7, crown: 2.2,
    noseAt: [[0.2, 1.87], [0.28, 1.94], [0.4, 1.975], [0.55, 1.975], [0.585, 1.955], [0.605, 1.9], [0.68, 1.865]], tailAt: [[0.2, -1.95], [0.3, -2.06], [0.5, -2.1], [0.57, -2.09], [0.6, -2.03], [0.74, -2.0], [0.88, -1.96], [0.92, -1.95]],
    belt: line([[1.9, 0.675], [1.5, 0.745], [0.7, 0.845], [-0.4, 0.865], [-1.7, 0.885], [-1.95, 0.88]], true), rail: line([[1.9, 0.68], [1.5, 0.75], [0.72, 0.85], [0.08, 1.235], [-0.04, 1.262], [-0.62, 1.27], [-0.97, 1.235], [-1.5, 1.05], [-1.8, 0.93], [-1.95, 0.9]]), mid: line([[1.9, 0.695], [1.5, 0.775], [0.74, 0.895], [0.1, 1.275], [-0.04, 1.31], [-0.62, 1.318], [-0.97, 1.28], [-1.5, 1.09], [-1.8, 0.965], [-1.95, 0.925]]),
    sillW: () => 0.765, lowW: line([[1.9, 0.765], [1.2, 0.81], [0, 0.805], [-1.2, 0.812], [-1.95, 0.78]], true), beltW: line([[1.9, 0.72], [1.2, 0.755], [0.6, 0.765], [-1.2, 0.765], [-1.95, 0.72]], true), railW: line([[1.9, 0.7], [0.72, 0.7], [0.08, 0.545], [-0.62, 0.53], [-0.97, 0.54], [-1.5, 0.6], [-1.8, 0.645], [-1.95, 0.66]]) };
  const p = painter().all(white);
  // side: black below, then the thin white line and black stripe that make it a panda
  p.box("side", 2.1, -2.3, 0, 0.545, TRIM); p.box("side", 2.1, -2.3, 0.585, 0.63, TRIM); p.box("side", 2.1, 1.8, 0.58, 0.61, TRIM); p.box("side", 2.1, 1.66, 0.615, 0.672, "#ef7d1a", "lamp");
  for (const [z, , y] of A) p.arc(z, y, 0.367, 0.052, TRIM);
  p.fill("side", [[0.6, 0.862], [-0.43, 0.88], [-0.36, 1.232], [0.055, 1.225]], GLASS, "glass", 0.02).line("side", [[0.6, 0.862], [-0.43, 0.88], [-0.36, 1.232], [0.055, 1.225]], 0.022, TRIM, "dull", 0.02, true);
  p.fill("side", [[-0.52, 0.883], [-1.665, 0.905], [-1.6, 0.955], [-0.97, 1.2], [-0.455, 1.232]], GLASS, "glass", 0.025).line("side", [[-0.52, 0.883], [-1.665, 0.905], [-1.6, 0.955], [-0.97, 1.2], [-0.455, 1.232]], 0.026, TRIM, "dull", 0.025, true);
  p.line("side", [[0.66, 0.85], [0.64, 0.5], [0.6, 0.27]], 0.008, GAP).line("side", [[-0.48, 0.87], [-0.5, 0.5], [-0.44, 0.27]], 0.008, GAP).line("side", [[1.78, 0.69], [0.68, 0.825]], 0.006, "#b9bbb8"); p.box("side", -0.26, -0.39, 0.765, 0.8, TRIM, "dull", 0.008).disc("side", -0.33, 0.725, 0.012, "#9a9ca0"); p.box("side", -1.88, -2.2, 0.645, 0.765, "#b3161c", "lamp");
  // top: windscreen, rear hatch glass, bonnet lines and the pop-up lids
  p.fill("top", [[0.735, 0], [0.7, 0.665], [0.11, 0.52], [0.09, 0]], GLASS, "glass").line("top", [[0.735, 0], [0.7, 0.68], [0.1, 0.53], [0.08, 0]], 0.03, TRIM); p.fill("top", [[-0.95, 0], [-0.96, 0.5], [-1.69, 0.59], [-1.72, 0]], GLASS, "glass").line("top", [[-0.93, 0], [-0.945, 0.515], [-1.7, 0.605], [-1.735, 0]], 0.028, TRIM);
  p.line("top", [[1.84, 0.7], [0.78, 0.665]], 0.007, "#b9bbb8").line("top", [[1.86, 0.32], [1.52, 0.34], [1.5, 0.66]], 0.008, GAP).line("top", [[0.8, 0], [0.8, 0.66]], 0.012, TRIM); p.box("top", 1.84, 1.55, 0.345, 0.655, "#2a2c31", "dull");
  // front: dark lamp panels, grille, amber lights, white band across the bumper
  p.box("front", 0, 1, 0, 0.6, TRIM, "dull").box("front", 0, 0.7, 0.605, 0.672, "#26282d").box("front", 0, 0.3, 0.608, 0.668, "#0b0c0e", "dull").box("front", 0.69, 1, 0.61, 0.672, "#ef7d1a", "lamp"); for (let i = 0; i < 3; i++) p.line("front", [[0, 0.62 + i * 0.017], [0.3, 0.62 + i * 0.017]], 0.004, "#3a3d44");
  p.box("front", 0.6, 1, 0.5, 0.552, white).box("front", 0, 0.34, 0.49, 0.56, "#0a0b0d", "dull").box("front", 0.4, 0.58, 0.495, 0.555, "#d8661a", "lamp"); for (let i = 0; i < 4; i++) p.line("front", [[0, 0.5 + i * 0.016], [0.34, 0.5 + i * 0.016]], 0.004, "#30333a");
  // back: black panel with the lamps, white strip along the top of the bumper
  p.box("back", 0, 1, 0, 0.598, TRIM, "dull").box("back", 0, 1, 0.55, 0.59, white).box("back", 0, 1, 0.6, 0.775, TRIM).box("back", 0.3, 0.72, 0.625, 0.755, "#b3161c", "lamp", 0.006).box("back", 0.3, 0.395, 0.625, 0.69, "#ef7d1a", "lamp").box("back", 0.3, 0.395, 0.692, 0.755, "#e9e4dc", "lamp").line("back", [[0.3, 0.69], [0.72, 0.69]], 0.005, "#5a0c10").line("back", [[0, 0.79], [1, 0.79]], 0.006, "#b9bbb8");
  const made = carBody(b, p.material(), k.dark), W = new THREE.Color(white), lid = paint(white), trim = k.trim;
  both(q => { box(0.315, 0.125, 0.2, q * 0.5, 0.785, 1.69, lid, -0.05); box(0.285, 0.1, 0.012, q * 0.5, 0.787, 1.793, k.black, -0.05); box(0.235, 0.078, 0.012, q * 0.5, 0.788, 1.8, k.lens, -0.05); });       // pop-ups, raised
  both(q => { box(0.15, 0.085, 0.05, q * 0.49, 0.345, 1.98, k.black); box(0.13, 0.066, 0.012, q * 0.49, 0.345, 2.008, paint("#ffe21f", { roughness: 0.15 })); box(0.085, 0.105, 0.17, q * 0.845, 0.925, 0.45, k.black); box(0.1, 0.035, 0.07, q * 0.775, 0.895, 0.46, k.black); box(0.025, 0.1, 1.62, q * 0.775, 0.235, 0, k.black); });
  both(q => shop.add(made.lamp(-1, made.square(q * 0.405, q * 0.71, 0.635, 0.748)), k.glow)); shop.add(loft([[-1.86, 0.55, 0.925, 0.945], [-1.94, 0.575, 0.92, 0.958], [-1.985, 0.57, 0.938, 0.96]], 6, 16), k.black); shop.add(new THREE.CylinderGeometry(0.028, 0.028, 0.14, 12), k.chrome, -0.48, 0.215, -2.02, Math.PI / 2);
  shopSign(body, -0.804, 0.715, 0.18);
  label(body, 0.33, 0.165, 64, 0, 0.4, 1.985, 0, plate("13-954", "#f4f4ee", "#1f6b3c")); label(body, 0.33, 0.165, 64, 0, 0.69, -2.028, Math.PI, plate("13-954", "#f4f4ee", "#1f6b3c"));
  return finishCar(c, b, made, wheels(c.car, [[-0.7, 1.2, 0.3, 0.19, 0.205], [0.7, 1.2, 0.3, 0.19, 0.205], [-0.7, -1.2, 0.3, 0.19, 0.205], [0.7, -1.2, 0.3, 0.19, 0.205]], k, spoked(8, paint("#4a4d54", { roughness: 0.4 }), paint("#4a4d54", { roughness: 0.4 }), k, 0.046, 0.055)), 1.25);
}

// ---------- yellow RX-7, FD style ----------
/** Keisuke's RX-7: the early FD Type R in yellow. The body is Jiaxing's model. */
export function buildRx7() {
  if (!MODELS.rx7) return homemadeHachiroku();
  const c = start(), { k, body } = c, yellow = "#f6bd00", m = modelCar("rx7", c.car, body, { paint: [yellow, "shiny"], trim: ["#101114", "dull"], glass: ["#131a23", "metal"], chrome: ["#c9ced7", "metal"], clear: ["#dfe6ee", "shiny"], amber: ["#ef7d1a", "shiny"], red: ["#7a1216", "shiny"], smoke: ["#12090c", "shiny"], glow: ["#fff", "glow"], lens: ["#fff", "lens"], rim: ["#c9ccd1", "metal"], rubber: ["#191a1e", "dull"] }, k);
  c.both(q => c.box(0.27, 0.15, 0.01, q * 0.615, 0.58, 1.46, k.dark));                                                // behind the pop-ups
  c.box(1.36, 0.3, 0.01, 0, 0.28, 1.74, k.dark); c.box(1.5, 0.2, 0.01, 0, 0.68, -1.72, k.dark);                         // so you can't see inside through the openings
  label(body, 0.33, 0.165, 64, 0, 0.42, 2.064, 0, plate("13-950", "#f4f4ee", "#1f6b3c")); label(body, 0.33, 0.165, 64, 0, 0.42, -2.176, Math.PI, plate("13-950", "#f4f4ee", "#1f6b3c"));
  return done(c, m.wheels, 1.25, m.popups);
}

// ---------- white RX-7, FC style ----------
/** Ryosuke's RX-7: the late FC Infini III in Crystal White. The body is LePoint_BAT's model, with the pop-ups raised. */
export function buildFc() {
  if (!MODELS.fc) return homemadeHachiroku();
  const c = start(), { k, body } = c, m = modelCar("fc", c.car, body, { paint: ["#f4f5f4", "shiny"], trim: ["#101114", "dull"], glass: ["#131a23", "metal"], chrome: ["#c9ced7", "metal"], clear: ["#7f8b98", "shiny"], amber: ["#ef7d1a", "shiny"], smoke: ["#26070a", "shiny"], glow: ["#fff", "glow"], lens: ["#fff", "lens"], rim: ["#d6d9dc", "metal"], disc: ["#8a8d93", "metal"], rubber: ["#191a1e", "dull"], still: ["#4a4d54", "shiny"] }, k);
  c.both(q => { for (const [x, z] of [[0.395, -2.064], [0.56, -2.052]]) { c.shop.add(new THREE.CircleGeometry(0.066, 28), k.dark, q * x, 0.6, z, 0, Math.PI - q * 0.1); c.shop.add(new THREE.RingGeometry(0.02, 0.057, 28), k.glow, q * x, 0.6, z - 0.004, 0, Math.PI - q * 0.1); } });      // round tail lights
  for (const [y, z, turn] of [[0.34, 2.168, 0], [0.6, -2.0, Math.PI]]) label(body, 0.33, 0.165, 64, 0, y, z, turn, plate("13-137", "#f4f4ee", "#1f6b3c"));
  return done(c, m.wheels, 1.25, m.popups);
}

// ---------- blue Sil-Eighty ----------
/** BBS-style rims: thin spokes that cross over each other, with a polished lip. */
const meshRim = (face, lip, k) => (shop, s, h, rim) => { shop.add(new THREE.LatheGeometry([[rim * 0.84, h - 0.06], [rim * 0.9, h - 0.02], [rim, h - 0.004], [rim * 1.02, h - 0.01]].map(p => new THREE.Vector2(...p)), 30), lip, 0, 0, 0, 0, 0, -Math.PI / 2 * s); shop.add(new THREE.CircleGeometry(rim * 0.9, 24), k.dark, s * (h - 0.085), 0, 0, 0, s * Math.PI / 2, 0); for (let i = 0; i < 14; i++) for (const q of [1, -1]) { const a = i / 14 * Math.PI * 2; shop.add(new THREE.BoxGeometry(0.016, rim * 0.72, 0.013).rotateX(q * 0.42).translate(0, rim * 0.56, 0), face, s * (h - 0.045), 0, 0, a, 0, 0); } shop.add(new THREE.CylinderGeometry(rim * 0.26, rim * 0.3, 0.05, 18), face, s * (h - 0.045), 0, 0, 0, 0, Math.PI / 2); shop.add(new THREE.CylinderGeometry(rim * 0.12, rim * 0.12, 0.06, 12), k.trim, s * (h - 0.04), 0, 0, 0, 0, Math.PI / 2); };
/** Mako and Sayuki's Sil-Eighty, built the way the real ones are: the nose of a Silvia S13 (bagged_ls' model) on a 180SX (SixSong's model), in Impact Blue. */
export function buildSil80() {
  if (!MODELS.sil80) return homemadeHachiroku();
  const c = start(), { k, body, shop, box, both } = c, blue = "#1767e0", pale = paint("#d2d5da", { roughness: 0.28, metalness: 0.45 }), W = [0.215, 0.218];
  modelCar("sil80", c.car, body, { paint: [blue, "shiny"], trim: ["#101114", "dull"], glass: ["#131a23", "metal"], chrome: ["#c9ced7", "metal"], strip: ["#8f9aa6", "shiny"], amber: ["#ef7d1a", "shiny"], glow: ["#fff", "glow"], lens: ["#fff", "lens"] }, k);
  // the standard rear spoiler, drawn as a real wing shape with its ends turned down to the boot
  shop.add(panel((u, v) => { const x = (u - 0.5) * 2, d = Math.max(0, (Math.abs(x) - 0.74) / 0.26), t = v * Math.PI * 2, f = (1 - Math.cos(t)) / 2; return [x * 0.7, 1.005 - 0.075 * d ** 1.6 + Math.sin(t) * 0.02 * (1.25 - f * 0.9) + f * 0.014, -1.9 + 0.1 * d - f * (0.25 + 0.05 * d)]; }, 34, 14), paint(blue));
  both(q => { for (const z of [1.2375, -1.2375]) { shop.add(new THREE.CylinderGeometry(0.36, 0.36, 0.34, 20, 1, true, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2).rotateY(Math.PI / 2), k.dark, q * 0.6, 0.32, z); shop.add(new THREE.CircleGeometry(0.36, 20, 0, Math.PI), k.dark, q * 0.44, 0.32, z, 0, q * Math.PI / 2); } });      // wheel wells
  box(1.3, 0.02, 3.5, 0, 0.27, -0.1, k.dark); box(1.48, 0.01, 0.4, 0, 0.765, 0.7, k.dark); box(1.38, 0.14, 1.45, 0, 0.83, -0.5, k.dark); shop.add(new THREE.CylinderGeometry(0.045, 0.045, 0.22, 16, 1, true), k.chrome, -0.48, 0.24, -2.16, Math.PI / 2); shop.add(new THREE.CircleGeometry(0.042, 14), k.dark, -0.48, 0.24, -2.24, 0, Math.PI);
  label(body, 0.33, 0.165, 64, 0, 0.37, 2.18, 0, plate("78-54", "#f4f4ee", "#1f6b3c")); label(body, 0.33, 0.165, 64, 0, 0.42, -2.335, Math.PI, plate("78-54", "#f4f4ee", "#1f6b3c"));
  return done(c, wheels(c.car, [1, -1].flatMap(z => [-0.735, 0.735].map(x => [x, z * 1.2375, 0.314, ...W])), k, meshRim(pale, k.chrome, k)), 1.25);
}

// ---------- black GT-R, R32 style ----------
/** Nakazato's GT-R in black. The body is Blue3D's model. */
export function buildGtr() {
  if (!MODELS.gtr) return homemadeHachiroku();
  const c = start(), { k, body } = c, m = modelCar("gtr", c.car, body, { paint: ["#17191f", "shiny"], trim: ["#0c0d10", "dull"], glass: ["#131a23", "metal"], chrome: ["#c9ced7", "metal"], clear: ["#dfe6ee", "shiny"], amber: ["#ef7d1a", "shiny"], red: ["#3a0a0d", "shiny"], glow: ["#fff", "glow"], lens: ["#fff", "lens"], rim: ["#8d9098", "metal"], disc: ["#8a8d93", "metal"], rubber: ["#191a1e", "dull"], still: ["#a01a1a", "shiny"] }, k);
  c.box(1.5, 0.34, 0.01, 0, 0.38, 1.88, k.dark); c.box(0.9, 0.12, 0.01, 0, 0.62, 1.88, k.dark); c.shop.add(panel((u, v) => { const x = (u - 0.5) * 0.66; return [x, 0.655 + v * 0.09, -2.249 + x * x * 0.07]; }, 12, 1), paint("#101216", { roughness: 0.3 }));      // a plain panel between the lamps
  label(body, 0.33, 0.165, 64, 0, 0.52, 2.276, 0, plate("13-328", "#f4f4ee", "#1f6b3c")); label(body, 0.3, 0.15, 64, 0, 0.47, -2.286, Math.PI, plate("13-328", "#f4f4ee", "#1f6b3c"));
  return done(c, m.wheels, 1.25);
}

// ---------- midnight blue Fairlady Z ----------
/** The Devil Z: a 1970s Fairlady Z with far more power than it should have. The body is S.K.'s model. */
export function buildDevilZ() {
  if (!MODELS.devilz) return homemadeHachiroku();
  const c = start(), { k, body } = c, m = modelCar("devilz", c.car, body, { paint: ["#0b1663", "shiny"], trim: ["#0e0f13", "dull"], glass: ["#131a23", "metal"], chrome: ["#c9ced7", "metal"], core: ["#6f747e", "metal"], clear: ["#dfe6ee", "shiny"], amber: ["#ef7d1a", "shiny"], glow: ["#fff", "glow"], lens: ["#fff", "lens"], lip: ["#d3d7dd", "metal"], rim: ["#17181c", "shiny"], disc: ["#8a8d93", "metal"], rubber: ["#191a1e", "dull"], still: ["#4a4d54", "shiny"] }, k);
  label(body, 0.3, 0.15, 64, 0, 0.598, -2.036, Math.PI, plate("53-68", "#f4f4ee", "#1f6b3c"));
  return done(c, m.wheels, 1.25);
}

// ---------- red GT86 ----------
/** Five thick spokes that widen towards the rim and curve inwards to the middle, like the dark forged wheels on Kanata's car. */
const starRim = (face, k) => (shop, s, h, rim) => { shop.add(new THREE.LatheGeometry([[rim * 0.84, h - 0.08], [rim * 0.93, h - 0.03], [rim, h - 0.006], [rim * 1.02, h - 0.014]].map(p => new THREE.Vector2(...p)), 34), face, 0, 0, 0, 0, 0, -Math.PI / 2 * s); shop.add(new THREE.CircleGeometry(rim * 0.9, 26), k.dark, s * (h - 0.13), 0, 0, 0, s * Math.PI / 2, 0); for (let i = 0; i < 5; i++) { const spoke = new THREE.CylinderGeometry(rim * 0.23, rim * 0.13, rim * 0.78, 4, 1).rotateY(Math.PI / 4).scale(0.2, 1, 1.05).rotateZ(s * -0.17).translate(-s * 0.035, rim * 0.54, 0); shop.add(spoke, face, s * (h - 0.02), 0, 0, i / 5 * Math.PI * 2, 0, 0); } shop.add(new THREE.CylinderGeometry(rim * 0.2, rim * 0.24, 0.05, 20), face, s * (h - 0.085), 0, 0, 0, 0, Math.PI / 2); shop.add(new THREE.CylinderGeometry(rim * 0.11, rim * 0.11, 0.06, 14), k.trim, s * (h - 0.08), 0, 0, 0, 0, Math.PI / 2); for (let i = 0; i < 5; i++) { const a = (i + 0.5) / 5 * Math.PI * 2; shop.add(new THREE.CylinderGeometry(0.009, 0.009, 0.03, 8), k.chrome, s * (h - 0.062), Math.cos(a) * rim * 0.16, Math.sin(a) * rim * 0.16, 0, 0, Math.PI / 2); } };
const fujisawa = (g, w, h) => { g.fillStyle = "#f4f4ee"; g.fillRect(0, 0, w, h); g.fillStyle = "#1f6b3c"; g.font = `700 ${h * 0.25}px "Yu Gothic", "Hiragino Sans", "Noto Sans JP", sans-serif`; g.fillText("藤沢 386", w / 2, h * 0.2); g.fillText("な", w * 0.1, h * 0.66); g.font = `800 ${h * 0.6}px "Segoe UI", sans-serif`; g.fillText("9-101", w * 0.57, h * 0.66, w * 0.76); };
/** The race number on both doors: square white numerals, laid over the door's measured shape. edge: the colour round them, or null for plain white. */
function doorNumbers(body, both, edge) {
  const DOOR = [[0.8412, 0.8403, 0.8396, 0.8392, 0.8388], [0.8476, 0.8467, 0.8459, 0.8451, 0.8444], [0.8512, 0.8503, 0.8493, 0.8484, 0.8475], [0.8474, 0.8465, 0.846, 0.8458, 0.8456], [0.8444, 0.844, 0.8433, 0.8427, 0.842]], sheet = document.createElement("canvas"); sheet.width = sheet.height = 256; const g = sheet.getContext("2d"); g.transform(1, 0, -0.07, 1, 9, 0);
  const block = (x, holes, cuts) => { const W = 104, H = 212, C = 20, Y = 22; g.beginPath(); for (const [a, b] of [[C, 0], [W - C, 0], [W, C], ...cuts, [W, H - C], [W - C, H], [C, H], [0, H - C], [0, C]]) g.lineTo(x + a, Y + b); g.closePath(); for (const [a, b, c, d] of holes) { g.moveTo(x + a, Y + b); g.lineTo(x + a, Y + d); g.lineTo(x + c, Y + d); g.lineTo(x + c, Y + b); g.closePath(); } if (edge) { g.lineJoin = "round"; g.lineWidth = 13; g.strokeStyle = edge; g.stroke(); } g.fillStyle = "#ffffff"; g.fill("evenodd"); };
  block(16, [[35, 34, 69, 86], [35, 122, 69, 178]], [[104, 92], [92, 104], [104, 116]]); block(138, [[35, 122, 69, 178]], [[104, 62], [69, 62], [69, 34], [35, 34], [35, 86], [84, 86], [104, 106]]);
  const numerals = new THREE.CanvasTexture(sheet); numerals.colorSpace = THREE.SRGBColorSpace; numerals.anisotropy = 8; const vinyl = new THREE.MeshStandardMaterial({ map: numerals, transparent: true, roughness: 0.45, polygonOffset: true, polygonOffsetFactor: -3 });
  both(q => { const shape = new THREE.BufferGeometry(), pos = [], uv = [], index = []; for (let r = 0; r < 5; r++) for (let n = 0; n < 5; n++) { pos.push(q * (DOOR[r][n] + 0.0035), 0.34 + r * 0.08, 0.56 - n * 0.08); uv.push(q > 0 ? n / 4 : 1 - n / 4, r / 4); } for (let r = 0; r < 4; r++) for (let n = 0; n < 4; n++) { const a = r * 5 + n; q > 0 ? index.push(a, a + 1, a + 5, a + 5, a + 1, a + 6) : index.push(a, a + 5, a + 1, a + 1, a + 5, a + 6); } shape.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); shape.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); shape.setIndex(index); shape.computeVertexNormals(); body.add(new THREE.Mesh(shape, vinyl)); });
}
/** Kanata's GT86 after its upgrades: a turbo, a wider body, a carbon bonnet and proper wings. The body is Mpgs.studio3DModels' model of the standard car. The aero, the bonnet vents and the wheels are made here. */
export function buildGt86() {
  if (!MODELS.gt86) return homemadeHachiroku();
  const c = start(), { k, body, shop, box, both } = c, red = "#b80b13", carbon = paint("#15161a", { roughness: 0.24, metalness: 0.25 }), coal = paint("#0c0d10", { roughness: 0.6 }), gun = paint("#5d6068", { roughness: 0.3, metalness: 0.5 }), core = paint("#8b9099", { roughness: 0.5, metalness: 0.5 }), blue = paint("#2a5fd0");
  modelCar("gt86", c.car, body, { paint: [red, "shiny"], hood: ["#1b1d22", "metal"], trim: ["#0d0e11", "dull"], glass: ["#131a23", "metal"], chrome: ["#b9bec8", "metal"], amber: ["#ef7d1a", "shiny"], red: ["#8f1016", "shiny"], glow: ["#fff", "glow"], lamp: ["#dfe6ee", "metal"], lens: ["#fff", "lens"] }, k);
  const curve = (x, a, d, p = 2) => a - d * Math.abs(x) ** p;
  // the bumper's real surface, measured from the model: how far it is from a point between the front wheels, at each angle round from straight ahead. The canards follow it exactly
  const BUMPER = [[30, 0.866], [35, 0.874], [42, 0.882], [50, 0.895], [56, 0.918], [62, 0.933], [68, 0.935], [74, 0.932]], skin = deg => { let i = 0; while (i < BUMPER.length - 2 && BUMPER[i + 1][0] < deg) i++; const [a, r] = BUMPER[i], [b, s] = BUMPER[i + 1]; return r + (s - r) * (deg - a) / (b - a); };
  // front splitter, hung under the bumper and following its curve, with its two stays and a pair of canards each side
  shop.add(panel((u, v) => { const x = (u - 0.5) * 1.84, z = curve(x / 0.92, 2.18, 0.42, 2.6) - v * (0.42 - 0.27 * Math.abs(x / 0.92) ** 3); return [x, 0.168, z]; }, 30, 3), carbon); shop.add(panel((u, v) => { const x = (u - 0.5) * 1.84, z = curve(x / 0.92, 2.18, 0.42, 2.6); return [x, 0.15 + v * 0.02, z]; }, 30, 1), coal);
  both(q => { box(0.012, 0.15, 0.012, q * 0.4, 0.2, 2.1, k.chrome, 0.35); for (const [y, lift] of [[0.44, 0.1], [0.32, 0.085]]) { const edge = (u, v) => { const deg = 37 + u * 33, t = deg / 57.3, r = skin(deg) - 0.014 + v * (0.03 + 0.055 * Math.sin(Math.min(1, u * 1.5) * Math.PI / 2)); return [q * r * Math.sin(t), y + u ** 1.3 * lift, 1.3 + r * Math.cos(t)]; }; shop.add(panel(edge, 14, 2), carbon); shop.add(panel((u, v) => { const [x, h, z] = edge(u, 1); return [x, h + v * 0.022, z]; }, 14, 1), carbon); } box(0.018, 0.09, 0.17, q * 0.917, 0.2, 1.69, carbon); });
  box(0.98, 0.16, 0.05, 0, 0.36, 1.98, core); for (let i = 0; i < 7; i++) box(0.97, 0.006, 0.055, 0, 0.295 + i * 0.022, 1.985, coal);                                                 // the turbo's intercooler behind the grille
  // side skirts, and fins behind the front wheels
  both(q => { shop.add(panel((u, v) => [q * (0.78 + v * 0.155), 0.204, 0.84 - u * 1.7], 14, 1), carbon); box(0.012, 0.045, 1.7, q * 0.935, 0.208, -0.01, carbon); box(0.012, 0.13, 0.2, q * 0.935, 0.24, -0.78, carbon); });
  // diffuser
  box(1.16, 0.02, 0.34, 0, 0.22, -1.9, carbon, -0.2); for (const x of [-0.42, -0.21, 0, 0.21, 0.42]) box(0.014, 0.11, 0.3, x, 0.195, -1.93, carbon, -0.1);
  // the big rear wing, on two swan-neck stays from the boot
  const WING = 1.19, wing = (y, z, depth, thick, dip, span) => shop.add(panel((u, v) => { const x = (u - 0.5) * span, a = v * Math.PI * 2, f = (1 - Math.cos(a)) / 2, low = dip * Math.max(0, 1 - (Math.abs(x) / 0.34) ** 2); return [x, y - low + Math.sin(a) * thick * (1.2 - f * 0.9) + f * 0.055, z - f * depth]; }, 36, 18), carbon);
  wing(WING, -1.72, 0.27, 0.02, 0.025, 1.62); wing(WING + 0.07, -1.965, 0.09, 0.011, 0.01, 1.6); both(q => { box(0.014, 0.21, 0.42, q * 0.815, WING + 0.005, -1.87, carbon); box(0.016, 0.05, 0.32, q * 0.824, WING - 0.04, -1.86, paint(red)); shop.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0.43, 0.845, -1.74], [0.43, 1.02, -1.66], [0.43, 1.145, -1.665], [0.43, 1.23, -1.76], [0.43, 1.207, -1.85]].map(p => new THREE.Vector3(q * p[0], p[1], p[2]))), 18, 0.014, 8), coal, 0, 0, 0); box(0.07, 0.02, 0.16, q * 0.43, 0.845, -1.75, coal, 0.1); });
  both(q => { shop.add(new THREE.CylinderGeometry(0.052, 0.052, 0.14, 22, 1, true), k.chrome, q * 0.56, 0.325, -1.99, Math.PI / 2); shop.add(new THREE.TorusGeometry(0.053, 0.007, 8, 24), blue, q * 0.56, 0.325, -2.06); shop.add(new THREE.CircleGeometry(0.05, 18), k.dark, q * 0.56, 0.325, -1.97, 0, Math.PI); box(0.6, 0.02, 2.9, q * 0.3, 0.2, 0, k.dark); });
  for (const [y, z, turn] of [[0.43, 2.15, 0], [0.56, -2.105, Math.PI]]) label(body, 0.33, 0.165, 128, 0, y, z, turn, fujisawa);
  doorNumbers(body, both, "#e0b04a");
  const W = [0.25, 0.246]; return done(c, wheels(c.car, [[1.24, 0.765], [-1.24, 0.785]].flatMap(([z, x]) => [-x, x].map(s => [s, z, 0.322, ...W])), k, starRim(gun, k)), 1.25);
}

/** Black mesh wheels: seven thin spokes that each split in two, and a thin red line round the rim. */
const blackMesh = (black, red, k) => (shop, s, h, rim) => {
  shop.add(new THREE.LatheGeometry([[rim * 0.84, h - 0.08], [rim * 0.93, h - 0.03], [rim, h - 0.006], [rim * 1.02, h - 0.014]].map(p => new THREE.Vector2(...p)), 34), black, 0, 0, 0, 0, 0, -Math.PI / 2 * s); shop.add(new THREE.CircleGeometry(rim * 0.9, 26), k.dark, s * (h - 0.13), 0, 0, 0, s * Math.PI / 2, 0); shop.add(new THREE.TorusGeometry(rim * 0.985, 0.0035, 6, 48), red, s * (h - 0.003), 0, 0, 0, Math.PI / 2, 0);
  const bar = (r0, a0, r1, a1, wide) => { const y0 = Math.cos(a0) * r0, z0 = Math.sin(a0) * r0, y1 = Math.cos(a1) * r1, z1 = Math.sin(a1) * r1, long = Math.hypot(y1 - y0, z1 - z0); shop.add(new THREE.BoxGeometry(0.02, long, wide).rotateX(Math.atan2(z1 - z0, y1 - y0)), black, s * (h - 0.03), (y0 + y1) / 2, (z0 + z1) / 2); };
  for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2; bar(rim * 0.14, a, rim * 0.52, a, rim * 0.11); for (const o of [-1, 1]) bar(rim * 0.48, a, rim * 0.95, a + o * 0.235, rim * 0.075); }
  shop.add(new THREE.CylinderGeometry(rim * 0.2, rim * 0.24, 0.05, 20), black, s * (h - 0.05), 0, 0, 0, 0, Math.PI / 2); shop.add(new THREE.CylinderGeometry(rim * 0.1, rim * 0.1, 0.055, 14), k.trim, s * (h - 0.045), 0, 0, 0, 0, Math.PI / 2); for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; shop.add(new THREE.CylinderGeometry(0.009, 0.009, 0.03, 6), k.chrome, s * (h - 0.03), Math.cos(a) * rim * 0.165, Math.sin(a) * rim * 0.165, 0, 0, Math.PI / 2); }
};
/** The same car before anybody had touched it, as it was in its first race: a standard red body, black mesh wheels, plain white numbers and a stubby aerial. */
export function buildEarlyGt86() {
  if (!MODELS.gt86) return homemadeHachiroku();
  const c = start(), { k, body, shop, both } = c, red = "#b80b13", black = paint("#17181b", { roughness: 0.35, metalness: 0.5 }), coal = paint("#0c0d10", { roughness: 0.6 });
  modelCar("gt86", c.car, body, { paint: [red, "shiny"], hood: [red, "shiny"], trim: ["#0d0e11", "dull"], glass: ["#131a23", "metal"], chrome: ["#b9bec8", "metal"], amber: ["#ef7d1a", "shiny"], red: ["#8f1016", "shiny"], glow: ["#fff", "glow"], lamp: ["#dfe6ee", "metal"], lens: ["#fff", "lens"] }, k, "gt86early");
  // the little lip on the edge of the boot. LIP: how far out, where the boot's edge is, how high it is there, and how high the boot is where the lip begins, all measured from the model
  const LIP = [[0, -1.905, 0.934, 0.956], [0.2, -1.895, 0.928, 0.953], [0.3, -1.88, 0.923, 0.953], [0.4, -1.855, 0.918, 0.954], [0.5, -1.82, 0.912, 0.953], [0.55, -1.79, 0.906, 0.951], [0.6, -1.75, 0.896, 0.937]], at = (x, n) => { let i = 0; while (i < LIP.length - 2 && LIP[i + 1][0] < x) i++; const a = LIP[i], b = LIP[i + 1]; return a[n] + (b[n] - a[n]) * (x - a[0]) / (b[0] - a[0]); };
  const red2 = paint(red, { roughness: 0.3, metalness: 0.1, side: THREE.DoubleSide }); shop.add(panel((u, v) => { const x = (u - 0.5) * 1.2, a = Math.abs(x), z = at(a, 1), y = at(a, 2), y0 = at(a, 3), up = 0.058 * (1 - (a / 0.6) ** 6); if (v > 0.8) return [x, y + up - (v - 0.8) * 5 * (up + 0.02), z - 0.012]; const k = v / 0.8; return [x, (y0 - 0.006) * (1 - k) + (y + up) * k - 0.012 * Math.sin(k * Math.PI), z + 0.15 * (1 - k) - 0.018 * k]; }, 40, 10), red2);
  // the aerial, on a little foot at the back of the roof
  shop.add(new THREE.SphereGeometry(0.03, 12, 8).scale(0.6, 0.55, 1.3), coal, 0, 1.221, -0.77); shop.add(new THREE.CylinderGeometry(0.006, 0.009, 0.23, 8).translate(0, 0.115, 0), coal, 0, 1.224, -0.775, -0.55);
  both(q => { shop.add(new THREE.CylinderGeometry(0.043, 0.043, 0.12, 22, 1, true), k.chrome, q * 0.545, 0.318, -1.925, Math.PI / 2); shop.add(new THREE.CircleGeometry(0.041, 18), k.dark, q * 0.545, 0.318, -1.93, 0, Math.PI); });
  for (const [y, z, turn] of [[0.43, 2.15, 0], [0.56, -2.105, Math.PI]]) label(body, 0.33, 0.165, 128, 0, y, z, turn, fujisawa);
  doorNumbers(body, both, null);
  const W = [0.215, 0.24]; return done(c, wheels(c.car, [[1.24, 0.765], [-1.24, 0.77]].flatMap(([z, x]) => [-x, x].map(s => [s, z, 0.318, ...W])), k, blackMesh(black, paint("#d3141c", { roughness: 0.35 }), k)), 1.25);
}

/** A box with soft edges, like a pillow with most of the air let out. */
const block = (w, h, d) => { const s = new THREE.SphereGeometry(1, 20, 14), q = s.attributes.position, f = v => Math.sign(v) * Math.abs(v) ** 0.42; for (let n = 0; n < q.count; n++) { const x = f(q.getX(n)), y = f(q.getY(n)), z = f(q.getZ(n)), m = Math.max(1, (Math.abs(x) ** 7 + Math.abs(y) ** 7 + Math.abs(z) ** 7) ** (1 / 7)); q.setXYZ(n, x / m * w / 2, y / m * h / 2, z / m * d / 2); } s.computeVertexNormals(); return s; };
/** Plain silver alloys with six thick spokes, like a lot of family cars have. */
const sixSpoke = (silver, grey, k) => (sh, q, h, rim) => { sh.add(new THREE.LatheGeometry([[rim * 0.84, h - 0.075], [rim * 0.93, h - 0.03], [rim, h - 0.006], [rim * 1.03, h - 0.014]].map(p => new THREE.Vector2(...p)), 34), silver, 0, 0, 0, 0, 0, -Math.PI / 2 * q); sh.add(new THREE.CircleGeometry(rim * 0.9, 26), k.dark, q * (h - 0.12), 0, 0, 0, q * Math.PI / 2, 0); for (let i = 0; i < 6; i++) sh.add(new THREE.CylinderGeometry(rim * 0.25, rim * 0.17, rim * 0.74, 4, 1).rotateY(Math.PI / 4).scale(0.22, 1, 1.05).rotateZ(q * -0.1).translate(-q * 0.016, rim * 0.56, 0), silver, q * (h - 0.022), 0, 0, i / 6 * Math.PI * 2, 0, 0); sh.add(new THREE.CylinderGeometry(rim * 0.25, rim * 0.29, 0.05, 20), silver, q * (h - 0.06), 0, 0, 0, 0, Math.PI / 2); sh.add(new THREE.CylinderGeometry(rim * 0.14, rim * 0.14, 0.06, 16), grey, q * (h - 0.054), 0, 0, 0, 0, Math.PI / 2); for (let i = 0; i < 6; i++) { const a = (i + 0.5) / 6 * Math.PI * 2; sh.add(new THREE.CylinderGeometry(0.01, 0.01, 0.03, 8), k.chrome, q * (h - 0.036), Math.cos(a) * rim * 0.21, Math.sin(a) * rim * 0.21, 0, 0, Math.PI / 2); } };

/** The Pajero Sport's alloys: six short, thick spokes round a big flat hub, in a deep rim. */
const chunky = (silver, grey, k) => (sh, q, h, rim) => { sh.add(new THREE.LatheGeometry([[rim * 0.72, h - 0.07], [rim * 0.86, h - 0.05], [rim * 0.94, h - 0.02], [rim, h - 0.005], [rim * 1.03, h - 0.014]].map(p => new THREE.Vector2(...p)), 34), silver, 0, 0, 0, 0, 0, -Math.PI / 2 * q); sh.add(new THREE.CircleGeometry(rim * 0.9, 26), k.dark, q * (h - 0.105), 0, 0, 0, q * Math.PI / 2, 0); for (let i = 0; i < 6; i++) sh.add(new THREE.CylinderGeometry(rim * 0.27, rim * 0.33, rim * 0.5, 4, 1).rotateY(Math.PI / 4).scale(0.24, 1, 1).translate(0, rim * 0.62, 0), silver, q * (h - 0.05), 0, 0, i / 6 * Math.PI * 2, 0, 0); sh.add(new THREE.CylinderGeometry(rim * 0.44, rim * 0.48, 0.05, 6), silver, q * (h - 0.045), 0, 0, 0, 0, Math.PI / 2); sh.add(new THREE.CylinderGeometry(rim * 0.24, rim * 0.27, 0.06, 20), grey, q * (h - 0.03), 0, 0, 0, 0, Math.PI / 2); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; sh.add(new THREE.CylinderGeometry(0.011, 0.011, 0.03, 8), k.chrome, q * (h - 0.018), Math.cos(a) * rim * 0.35, Math.sin(a) * rim * 0.35, 0, 0, Math.PI / 2); } };

// ---------- the yellow hatchback that only turns up on Mt. Akina ----------
/** The picture for the yellow Civic, painted from scratch to fit Goss_Bross' model: 512 by 512, with the side of the car upside down at the top left. */
function paintCivic(g) {
  const shape = (colour, ...p) => { g.fillStyle = colour; g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fill(); }, line = (w, colour, ...p) => { g.strokeStyle = colour; g.lineWidth = w; g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); }, rect = (colour, x, y, w, h) => { g.fillStyle = colour; g.fillRect(x, y, w, h); }, GAP = "#7a5c06", DARK = "#0c0d10"; g.lineJoin = g.lineCap = "round";
  rect("#f2c313", 0, 0, 512, 512); rect("#121317", 420, 380, 62, 62);                       // yellow all over, and a black square that the bonnet borrows its colour from
  // the side: skirt, moulding, door, handle
  rect("#1a1a1c", 64, 24, 186, 4.5); line(1, GAP, [64, 43], [262, 43]); line(1, GAP, [64, 46.5], [262, 46.5]); line(1.2, GAP, [110, 93], [108, 62], [110, 32], [113, 16], [247, 16], [251, 40], [251, 62], [246, 93]); g.fillStyle = "#d9ab08"; g.beginPath(); g.ellipse(131.5, 72, 10, 4, 0, 0, Math.PI * 2); g.fill(); line(0.9, GAP, [122, 72], [141, 72]); rect("#d9600f", 263, 55, 10, 3);
  // the side windows, with the door pillar between them
  const glass = (...p) => { const q = g.createLinearGradient(20, 95, 200, 140); q.addColorStop(0, "#10141a"); q.addColorStop(0.55, "#2a323c"); q.addColorStop(1, "#12161c"); shape(DARK, ...p); g.save(); g.clip(); g.fillStyle = q; g.fillRect(0, 90, 300, 60); g.restore(); line(2.4, DARK, ...p, p[0]); }; glass([20, 97], [26, 94], [262, 92], [240, 109], [205, 131], [180, 140], [160, 142], [68, 140], [54, 132], [22, 102]); rect(DARK, 106, 93, 14, 48); rect("#f2c313", 118.5, 95, 2, 42);
  shape(DARK, [8, 126], [14, 123], [42, 131], [62, 149], [60, 153], [8, 153]); rect(DARK, 64, 159, 100, 30); rect("#17181b", 184, 157, 60, 32); rect(DARK, 338, 96, 50, 30); rect(DARK, 2, 160, 14, 24); rect("#b9bec6", 25, 165, 18, 18);
  // the front bumper, then the lamps and the grille
  shape(DARK, [18, 234], [19, 218], [28, 211], [68, 210], [68, 212], [35, 217], [33, 232], [70, 234]); shape(DARK, [96, 210], [262, 210], [262, 238], [95, 238]); for (let y = 215; y < 238; y += 5) line(0.9, "#33363c", [98, y], [261, y]);
  const lamp = [[3, 274], [10, 270], [72, 267], [80, 271], [76, 281], [62, 295], [46, 303], [16, 304], [7, 296]]; shape("#c4ccd6", ...lamp); g.save(); g.clip(); rect("#e07a14", 8, 272, 17, 26); for (const [x, y, r] of [[42, 284, 10], [60, 280, 7]]) { const q = g.createRadialGradient(x, y, 1, x, y, r); q.addColorStop(0, "#ffffff"); q.addColorStop(0.6, "#e6edf6"); q.addColorStop(1, "#8d97a5"); g.fillStyle = q; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); } g.restore(); line(1.8, DARK, ...lamp, lamp[0]);
  line(2.6, DARK, [74, 285], [272, 285]); const grille = [[110, 284], [128, 270], [182, 266], [240, 269], [261, 284]]; shape("#16171a", ...grille); for (let x = 114; x < 258; x += 7) { line(0.6, "#3a3d44", [x, 283], [x + 8, 271]); line(0.6, "#3a3d44", [x + 8, 283], [x, 271]); } line(2.2, "#0a0a0c", [108, 288], [260, 288]);
  // the windscreen, the wing, the back window
  const pane = (...p) => { const q = g.createLinearGradient(320, 0, 500, 0); q.addColorStop(0, "#11161d"); q.addColorStop(0.45, "#39434f"); q.addColorStop(1, "#11161d"); g.fillStyle = q; g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fill(); line(2, DARK, ...p, p[0]); }; pane([321, 154], [326, 151], [490, 151], [495, 156], [498, 186], [484, 226], [335, 226], [319, 186]); rect("#101114", 333, 215, 158, 29); pane([382, 254], [496, 254], [489, 312], [483, 316], [396, 316], [390, 310]);
  // the back: bonnet line on the roof edge, hatch, number plate and the tall lamps
  line(1, GAP, [47, 511], [46, 442], [52, 436], [290, 436], [298, 442], [300, 511]); line(1, GAP, [105, 486], [108, 452], [118, 445], [230, 445], [240, 452], [244, 486]); g.save(); g.translate(174, 470); g.scale(1, -1); rect("#f4f4ee", -34, -16, 68, 32); g.fillStyle = "#1f6b3c"; g.textAlign = "center"; g.textBaseline = "middle"; g.font = '700 7px "Yu Gothic", "Hiragino Sans", sans-serif'; g.fillText("57", 0, -10); g.font = '800 17px "Segoe UI", sans-serif'; g.fillText("10-547", 0, 4, 62); g.restore();
  for (const m of [0, 1]) { g.save(); if (m) { g.translate(347, 0); g.scale(-1, 1); } const back = [[-2, 440], [45, 441], [40, 511], [18, 511], [4, 492], [-2, 476]]; shape("#a10f17", ...back); g.save(); g.clip(); rect("#e07a14", 0, 458, 46, 14); rect("#dfe5ec", 28, 459, 12, 12); rect("#c4161f", 0, 441, 46, 16); g.restore(); line(2.6, DARK, ...back, back[0]); g.restore(); }
}
/** The yellow Civic from the race where the blind attack was invented: Goss_Bross' model with our own paint, a black bonnet and white wheels. You can't drive it. It's only there to get in your way. */
export function buildHatch() {
  if (!MODELS.civic) return homemadeHatch(); const c = start(), { k, body } = c, white = paint("#eceae4", { roughness: 0.35 }); body.add(paintedCar("civic", paintCivic));
  return done(c, wheels(c.car, [1.215, -1.392].flatMap(z => [-0.7, 0.7].map(x => [x, z, 0.311, 0.2, 0.215])), k, spoked(10, white, white, k, 0.032, 0.03)), 1.25);
}
/**
 * A spare yellow Civic, for when the model's file can't be loaded.
 * Built from scratch, from the real car's published size (4.18 m long, 1.695 wide, 1.36 tall, 2.62 between the axles) and photos. Everything is fitted onto its curved skin, so nothing floats.
 */
function homemadeHatch() {
  const c = start(), { k, shop, box, both, body } = c, yellow = paint("#f2c313", { roughness: 0.22, metalness: 0.05, side: THREE.DoubleSide }), black = paint("#111216", { roughness: 0.3, metalness: 0.2, side: THREE.DoubleSide }), white = paint("#eceae4", { roughness: 0.35 }), grey = paint("#26282e", { roughness: 0.6 }), red = paint("#8d1016", { roughness: 0.15 }), lamp = paint("#b6bec8", { roughness: 0.1, metalness: 0.7 }), F = 1.31, B = -1.31, R = 0.3, ARCH = 0.345, SILL = 0.19;
  const round = new THREE.CatmullRomCurve3([[0, 2.1], [0.3, 2.085], [0.54, 2.02], [0.7, 1.88], [0.785, 1.66], [0.822, 1.35], [0.842, 0.8], [0.847, 0], [0.846, -1], [0.836, -1.6], [0.8, -1.9], [0.7, -2.045], [0.45, -2.088], [0, -2.1]].map(([x, z]) => new THREE.Vector3(x, 0, z)), false, "centripetal"), LONG = 260, plan = round.getSpacedPoints(LONG);
  const at = f => { const q = Math.max(0, Math.min(LONG, f * LONG)), n = Math.min(LONG - 1, Math.floor(q)), a = plan[n], b = plan[n + 1], m = q - n, l = Math.hypot(b.x - a.x, b.z - a.z) || 1; return { x: a.x + (b.x - a.x) * m, z: a.z + (b.z - a.z) * m, nx: -(b.z - a.z) / l, nz: (b.x - a.x) / l }; }, find = (x, z) => { let best = 0, d = 9; plan.forEach((q, n) => { const e = Math.hypot(q.x - x, q.z - z); if (e < d) { d = e; best = n; } }); return best / LONG; };
  const edge = line([[2.1, 0.63], [1.95, 0.685], [1.6, 0.755], [1.1, 0.835], [0.5, 0.865], [-0.6, 0.885], [-1.6, 0.905], [-2.1, 0.905]], true), under = z => { let y = SILL; for (const az of [F, B]) { const d = Math.abs(z - az); if (d < ARCH) y = Math.max(y, R + Math.sqrt(ARCH * ARCH - d * d)); } return y; };
  /** A point on the skin. f: how far round, 0 = nose, 1 = tail. y: height. out: how far off the surface. */
  const on = (f, y, out = 0) => { const p = at(f), r = Math.max(0, Math.min(1, (y - SILL) / (edge(p.z) - SILL))), front = Math.max(0, (p.z - 1.5) / 0.6), back = Math.max(0, (-p.z - 1.75) / 0.35); let o = out + 0.014 * Math.sin(r * Math.PI) - 0.05 * Math.max(0, 0.28 - r) - 0.24 * Math.max(0, r - 0.72) ** 1.5; o -= front * (0.22 * Math.max(0, r - 0.55) ** 1.3 - 0.018); o -= back * (0.1 * Math.max(0, r - 0.5) ** 1.2 - 0.02 * (r < 0.45 ? 1 : Math.max(0, 1 - (r - 0.45) * 8))); for (const az of [F, B]) { const d = Math.hypot(p.z - az, y - R) - ARCH; if (d > -0.02) o += 0.016 * Math.exp(-((d / 0.07) ** 2)); } return [p.x + p.nx * o, y, p.z + p.nz * o]; };
  const fs = new Set(); for (let n = 0; n <= 130; n++) fs.add(n / 130); for (const az of [F, B]) for (let n = 0; n <= 24; n++) fs.add(find(0.83, az + Math.cos(n / 24 * Math.PI) * ARCH)); const ring = [...fs].sort((p, q) => p - q), ROWS = 20; for (const q of [1, -1]) shop.add(skin(ring.map(f => { const z = at(f).z, lo = under(z), hi = edge(z); return Array.from({ length: ROWS + 1 }, (_, n) => { const [x, y, w] = on(f, lo + (hi - lo) * n / ROWS); return [x * q, y, w]; }); })), yellow);
  // the top, and the black bonnet laid into it
  const lid = (f, u, out = 0) => { const z = at(f).z, [x, y, w] = on(f, edge(z)), a = Math.abs(u); return [x * u, y + out + (z > 0 ? 0.06 * Math.min(1, Math.max(0, 2.05 - z) / 0.45 + 0.1) : 0.015) * (1 - a ** 2.6), w]; }; shop.add(skin(ring.map(f => Array.from({ length: 27 }, (_, n) => lid(f, n / 13 - 1)))), yellow); const h0 = find(0.58, 1.995), h1 = find(0.838, 0.96); shop.add(panel((u, v) => lid(h0 + (h1 - h0) * v, (u * 2 - 1) * (0.93 - 0.04 * v), 0.006), 26, 30), black);
  for (const az of [F, B]) both(q => shop.add(skin(Array.from({ length: 25 }, (_, n) => { const a = n / 24 * Math.PI, z = az + Math.cos(a) * (ARCH - 0.006), y = R + Math.sin(a) * (ARCH - 0.006), [x] = on(find(0.83, z), Math.max(y, SILL)); return [[q * (x - 0.006), y, z], [q * 0.4, y, z], [q * 0.4, R + 0.04, z]]; })), k.dark)); box(1.4, 0.06, 3.7, 0, SILL + 0.03, 0, k.dark);
  const num = v => typeof v === "function" ? v : () => v, patch = (f0, f1, lo, hi, out, m, n = 12) => both(q => shop.add(panel((u, v) => { const w = q > 0 ? u : 1 - u, a = num(lo)(w), b = num(hi)(w), [x, y, z] = on(f0 + (f1 - f0) * w, a + (b - a) * v, out); return [x * q, y, z]; }, n, 4), m)), spot = (f, y, r, m, out) => both(q => { const [x, h, z] = on(f, y, out), p = at(f); shop.add(new THREE.CylinderGeometry(r, r, 0.016, 20).rotateX(Math.PI / 2), m, x * q, h, z, 0, Math.atan2(p.nx * q, p.nz), 0); });
  // nose: a slim grille, wide lamps wrapping round the corners, and a big mouth in the bumper
  const H0 = find(0.31, 2.08), H1 = find(0.785, 1.66); patch(0, find(0.27, 2.09), 0.535, 0.595, 0.006, k.black, 8); patch(H0, H1, u => 0.505 + 0.05 * u, u => 0.62 + 0.065 * u, 0.006, k.trim, 16); patch(H0 + 0.004, H1 - 0.004, u => 0.515 + 0.05 * u, u => 0.61 + 0.065 * u, 0.011, lamp, 16); spot(H0 + (H1 - H0) * 0.36, 0.58, 0.046, k.lens, 0.018); patch(H0 + (H1 - H0) * 0.76, H1 - 0.007, u => 0.56 + 0.012 * u, u => 0.655 + 0.012 * u, 0.015, k.amber, 5);
  patch(0, find(0.4, 2.06), 0.25, 0.37, 0.005, k.black, 10); patch(find(0.5, 2.03), find(0.68, 1.9), 0.27, 0.35, 0.005, k.black, 8); patch(0, find(0.79, 1.64), SILL, 0.215, 0.012, grey, 18); patch(0, find(0.79, 1.64), 0.45, 0.456, 0.003, k.dark, 18);
  // tail: lamps standing either side of the hatch, the bumper line, and one pipe
  const T0 = find(0.815, -1.84), T1 = find(0.56, -2.075); patch(T0, T1, 0.635, 0.875, 0.007, red, 12); patch(T0 + 0.01, T1 - 0.004, 0.72, 0.8, 0.012, k.glow, 10); patch(T0 + 0.01, T1 - 0.004, 0.645, 0.7, 0.012, k.amber, 10); patch(find(0.8, -1.9), 1, 0.515, 0.522, 0.003, k.dark, 16); patch(find(0.62, -2.065), 1, SILL, 0.245, 0.005, grey, 10); shop.add(new THREE.CylinderGeometry(0.045, 0.045, 0.16, 18, 1, true), k.chrome, 0.47, 0.235, -2.07, Math.PI / 2);
  // glass: a raked screen, a long flat roof, a little wing, and a steep back window
  const waist = z => edge(z) - 0.004, wide = z => on(find(0.84, Math.max(-1.96, Math.min(1.6, z))), edge(z))[0] - 0.008, cab = cabin(shop, { top: [[1.0, 0.872, 0.69, true], [0.3, 1.262, 0.555, false], [-0.1, 1.318, 0.565, false], [-0.9, 1.33, 0.56, false], [-1.5, 1.27, 0.535, true], [-2.0, 0.925, 0.64, true]], base: waist, foot: wide, pillars: [[-0.44, -0.55, -0.42, -0.51, k.black], [-1.46, -2.0, -1.18, -1.52]], rail: 0.045, crown: 0.022, crisp: false, soft: true }, yellow, k.glass); pillar(shop, cab, waist, 0.99, 0.2, 0.07, yellow); pillar(shop, cab, waist, -1.44, -1.99, 0.24, yellow);
  shop.add(panel((u, v) => { const x = (u * 2 - 1) * 0.53; return [x, 1.3 + 0.012 * (1 - (u * 2 - 1) ** 2) + 0.02 * v - 0.02 * Math.abs(u * 2 - 1) ** 3, -1.4 - v * 0.26]; }, 14, 4), yellow); box(1.02, 0.02, 0.02, 0, 1.305, -1.655, yellow);
  both(q => { const [mx, my, mz] = on(find(0.842, 0.72), edge(0.72)); shop.add(new THREE.SphereGeometry(0.085, 14, 10).scale(1.05, 0.72, 0.62), yellow, q * (mx + 0.055), my + 0.055, mz); box(0.07, 0.025, 0.04, q * (mx + 0.005), my + 0.02, mz, black); }); for (const z of [0.72, -0.53]) { const f = find(0.846, z); patch(f - 0.0009, f + 0.0009, 0.24, waist(z), 0.002, k.dark, 2); } { const f = find(0.846, -0.38); patch(f - 0.008, f + 0.008, 0.755, 0.785, 0.012, black, 4); }
  label(body, 0.33, 0.165, 96, 0, 0.66, on(1, 0.66, 0.008)[2], Math.PI, plate("10-547", "#f4f4ee", "#1f6b3c")); label(body, 0.3, 0.15, 96, 0, 0.42, on(0, 0.42, 0.012)[2], 0, plate("10-547", "#f4f4ee", "#1f6b3c"));
  return done(c, wheels(c.car, [F, B].flatMap(z => [-0.745, 0.745].map(x => [x, z, R, 0.2, 0.212])), k, spoked(5, white, white, k, 0.085, 0.028)), 1.25);
}

// ---------- Dad's cars ----------
/**
 * A spare Pajero Mk4, for when the real one's file can't be loaded. Built from scratch from the real car's published size (4.9 m long with the spare wheel, 1.875 wide, 2.78 between the axles) and photos of real ones.
 * The sides are one sheet whose width is worked out at every point: a slab, pinched in above the belt line, with the wide square-shouldered arches pressed out of it.
 */
function homemadePajero() {
  const c = start(), { k, shop, box, both, body } = c, beige = paint("#ad9c7a", { roughness: 0.26, metalness: 0.25 }), low = paint("#96866a", { roughness: 0.34, metalness: 0.15 }), grey = paint("#3b3e45", { roughness: 0.62 }), silver = paint("#b4b9c1", { roughness: 0.3, metalness: 0.6 }), red = k.glow, smoke = paint("#5c1a1d", { roughness: 0.12 }), F = 1.39, B = -1.39, R = 0.388, NOSE = 2.2, TAIL = -2.3, SILL = 0.46;
  const belt = line([[NOSE, 1.07], [2.08, 1.115], [1.6, 1.15], [0.98, 1.185], [0, 1.195], [TAIL, 1.21]], true), plan = line([[NOSE, 0.745], [2.14, 0.81], [2.0, 0.853], [1.6, 0.872], [0.9, 0.875], [-1.5, 0.875], [-2.1, 0.865], [TAIL, 0.835]], true), ARCH = 0.475, LIP = 0.19;
  // how far out the bodywork is at a height and a place along the car
  const wide = (y, z) => { const r = (y - SILL) / (belt(z) - SILL); let x = plan(z) * (0.975 + 0.035 * Math.sin(Math.min(1, r * 1.15) * Math.PI * 0.62) - 0.055 * Math.max(0, r - 0.72) ** 1.3 * 3); if (y < 0.72 && z < 0.86 && z > -0.9) x += 0.012; for (const az of [F, B]) { const d = Math.max(Math.abs(z - az) * 0.97, Math.hypot(z - az, (y - R) * 1.02) * 0.985) - ARCH, top = Math.max(0, Math.min(1, (1.05 - y) / 0.08)); x += 0.052 * (1 - Math.max(0, Math.min(1, (d - LIP * 0.72) / (LIP * 0.28))) ** 1.5) * top; } return x; };
  const zs = new Set(); for (let z = TAIL; z < NOSE; z += 0.035) zs.add(z); zs.add(NOSE); for (const az of [F, B]) for (let n = 0; n <= 26; n++) zs.add(az + Math.cos(n / 26 * Math.PI) * ARCH); const list = [...zs].sort((p, q) => q - p).filter((z, i, l) => !i || l[i - 1] - z > 0.003), under = z => { let y = z > F ? SILL + 0.04 : SILL; for (const az of [F, B]) { const d = Math.abs(z - az); if (d < ARCH) y = Math.max(y, R + Math.sqrt(ARCH * ARCH - d * d)); } return y; };
  const ROWS = 26, grid = list.map(z => { const lo = under(z), hi = belt(z); return Array.from({ length: ROWS + 1 }, (_, n) => { const y = lo + (hi - lo) * n / ROWS; return [wide(y, z), y, z]; }); }); for (const q of [1, -1]) shop.add(skin(grid.map(r => r.map(([x, y, z]) => [x * q, y, z]))), beige, 0, 0, 0);
  for (const az of [F, B]) both(q => { shop.add(skin(Array.from({ length: 27 }, (_, n) => { const a = n / 26 * Math.PI, z = az + Math.cos(a) * ARCH, y = R + Math.sin(a) * ARCH, x = wide(Math.max(y, SILL), z); return [[q * x, y, z], [q * (x - 0.05), y - Math.sin(a) * 0.022, z - Math.cos(a) * 0.022]]; })), beige, 0, 0, 0); shop.add(skin(Array.from({ length: 27 }, (_, n) => { const a = n / 26 * Math.PI, z = az + Math.cos(a) * (ARCH - 0.018), y = R + Math.sin(a) * (ARCH - 0.018); return [[q * (wide(Math.max(y, SILL), z) - 0.045), y, z], [q * 0.4, y, z], [q * 0.4, R + 0.05, z]]; })), k.dark, 0, 0, 0); });
  // bonnet: nearly flat, with a raised middle and a crease along each side
  const hood = z => 0.045 + 0.02 * Math.min(1, (NOSE - z) / 0.5), lid = (u, z) => { const x = wide(belt(z), z) * u, a = Math.abs(u); return [x, belt(z) + hood(z) * (1 - a ** 5) + 0.022 * Math.max(0, Math.min(1, (0.64 - a) / 0.07)) * Math.min(1, (NOSE - z) / 0.35), z]; }; shop.add(skin(Array.from({ length: 24 }, (_, i) => Array.from({ length: 31 }, (_, n) => lid(n / 15 - 1, NOSE - 0.005 - (NOSE - 0.93) * i / 23)))), beige, 0, 0, 0); box(1.5, 0.05, 0.12, 0, 1.205, 0.95, k.black);
  // glass and roof. The screen leans back, the sides are upright, and the tail is nearly straight down
  const cab = cabin(shop, { top: [[1.0, 1.2, 0.785, true], [0.3, 1.735, 0.665, false], [0, 1.785, 0.675, false], [-1.2, 1.805, 0.675, false], [-2.02, 1.775, 0.655, false], [-2.1, 1.74, 0.65, true], [-2.3, 1.19, 0.765, true]], base: z => belt(z) - 0.005, foot: z => wide(belt(z), z) - 0.012, pillars: [[0.94, 0.86, 0.3, 0.2], [-0.2, -0.29, -0.23, -0.31, k.black], [-1.12, -1.2, -1.14, -1.22, k.black], [-2.08, -2.31, -1.98, -2.1]], rail: 0.075, crown: 0.028, crisp: false }, beige, k.glass); pillar(shop, cab, z => belt(z) - 0.005, 0.99, 0.25, 0.1, beige); pillar(shop, cab, z => belt(z) - 0.005, -2.0, -2.3, 0.3, beige);
  both(q => { box(0.035, 0.03, 1.75, q * 0.6, 1.875, -0.82, silver); for (const z of [0.02, -0.82, -1.66]) box(0.04, 0.075, 0.09, q * 0.6, 1.845, z, grey); });                     // roof rails
  // doors, handles, steps, mirrors
  const seam = (z, y0, y1, z1 = z) => both(q => { const n = 10; shop.add(skin(Array.from({ length: n + 1 }, (_, i) => { const y = y0 + (y1 - y0) * i / n, s = z + (z1 - z) * i / n; return [[q * (wide(y, s) + 0.0025), y, s - 0.005], [q * (wide(y, s) + 0.0025), y, s + 0.005]]; })), k.dark, 0, 0, 0); }); seam(0.84, 0.5, 1.17); seam(-0.25, 0.5, 1.185); seam(-0.86, 0.62, 0.62); seam(-0.91, 0.56, 0.86, -1.16); seam(-1.16, 0.97, 1.195);
  both(q => { for (const z of [-0.13, -1.03]) { box(0.03, 0.035, 0.2, q * (wide(0.99, z) + 0.012), 0.99, z, beige); box(0.012, 0.055, 0.12, q * (wide(0.99, z) + 0.002), 0.985, z, grey); } box(0.05, 0.1, 1.72, q * (wide(0.62, 0) + 0.004), 0.625, -0.02, low, 0, 0, 0); box(0.2, 0.05, 1.75, q * 0.9, 0.4, 0, grey); box(0.14, 0.012, 1.66, q * 0.92, 0.43, 0, k.black); box(0.1, 0.06, 1.6, q * 0.78, 0.42, 0, k.dark);
    shop.add(block(0.235, 0.175, 0.13), beige, q * 1.01, 1.3, 0.73, 0, q * 0.12); box(0.19, 0.13, 0.01, q * 1.012, 1.3, 0.662, k.glass, 0, q * 0.12); box(0.12, 0.04, 0.05, q * 0.88, 1.225, 0.73, k.black); });
  // the face: tall square lamps that wrap round the corners, two chrome bars between them, and a bumper in two colours
  const lampface = paint("#aeb6c0", { roughness: 0.1, metalness: 0.7 }), flank = (q, z0, z1, y0, y1, out, m) => shop.add(panel((u, v) => { const z = z0 + (z1 - z0) * u, y = y0 + (y1 - y0) * (q > 0 ? v : 1 - v); return [q * (wide(y, Math.min(z, NOSE)) + out - Math.max(0, z - 2.17) * 0.6), y, z]; }, 10, 4), m, 0, 0, 0);
  const face = (x0, x1, y0, y1, out, m, n = 10) => shop.add(panel((u, v) => { const x = x0 + (x1 - x0) * u, y = y0 + (y1 - y0) * v; return [x, y, nose(x, y) + out]; }, n, 3), m, 0, 0, 0), nose = (x, y) => NOSE + 0.05 - 0.1 * Math.abs(x / 0.72) ** 2.6 - 0.34 * Math.max(0, Math.abs(x) - 0.66) ** 1.1 * 1.6 + (y < 0.74 ? 0.045 : -(y - 0.74) * 0.12);
  shop.add(skin(Array.from({ length: 31 }, (_, n) => { const u = n / 15 - 1, a = lid(u, NOSE - 0.005), x = Math.max(-0.8, Math.min(0.8, a[0])); return [[x, 1.085, nose(x, 1.085) - 0.014], [a[0], a[1] - 0.012, (a[2] + nose(x, 1.1)) / 2], [a[0], a[1], a[2] - 0.01]]; })), beige, 0, 0, 0);
  face(-0.8, 0.8, 0.46, 1.1, -0.012, beige, 30); face(-0.5, 0.5, 0.815, 1.055, 0.004, k.black, 16); for (const y of [0.865, 0.95]) face(-0.5, 0.5, y, y + 0.042, 0.024, k.chrome, 16); face(-0.5, 0.5, 1.04, 1.062, 0.02, k.chrome, 16); face(-0.045, 0.045, 0.885, 0.975, 0.036, k.chrome, 2);
  both(q => { face(q * 0.505, q * 0.79, 0.79, 1.07, 0.01, k.black, 12); flank(q, 2.245, 1.93, 0.79, 1.07, 0.006, k.black); flank(q, 2.245, 1.95, 0.803, 1.058, 0.012, lampface); flank(q, 2.0, 1.958, 0.83, 1.03, 0.017, k.amber); face(q * 0.515, q * 0.79, 0.803, 1.058, 0.018, lampface, 12); for (const [x, r, m] of [[0.595, 0.07, k.lens], [0.722, 0.06, k.clear]]) { shop.add(new THREE.CylinderGeometry(r, r, 0.02, 20), k.chrome, q * x, 0.93, nose(x, 0.93) + 0.024, Math.PI / 2, 0, -q * 0.1); shop.add(new THREE.CylinderGeometry(r * 0.78, r * 0.78, 0.026, 20), m, q * x, 0.93, nose(x, 0.93) + 0.027, Math.PI / 2, 0, 0); } 
    face(q * 0.45, q * 0.62, 0.5, 0.74, 0.03, silver, 4); shop.add(new THREE.CylinderGeometry(0.062, 0.062, 0.03, 18), k.black, q * 0.735, 0.62, nose(0.735, 0.62) + 0.03, Math.PI / 2, 0, 0); shop.add(new THREE.CylinderGeometry(0.045, 0.045, 0.034, 18), k.clear, q * 0.735, 0.62, nose(0.735, 0.62) + 0.034, Math.PI / 2, 0, 0); });
  face(-0.45, 0.45, 0.5, 0.75, 0.028, grey, 14); face(-0.4, 0.4, 0.53, 0.64, 0.036, k.black, 12); face(-0.72, 0.72, 0.4, 0.5, 0.0, grey, 20); both(q => box(0.42, 0.015, 0.02, q * 0.3, 1.215, 0.985, k.black, -0.7, 0, q * 0.06));
  // the back: a flat door hinged on the side, upright lamps, and the spare wheel in its hard cover
  const rear = (x0, x1, y0, y1, out, m, n = 8) => shop.add(panel((u, v) => { const x = x1 + (x0 - x1) * u, y = y0 + (y1 - y0) * v; return [x, y, tail(x, y) - out]; }, n, 3), m, 0, 0, 0), tail = (x, y) => TAIL + 0.02 - 0.03 + 0.34 * Math.max(0, Math.abs(x) - 0.72) ** 1.3 * 2 - (y < 0.66 ? 0.07 : 0); rear(-0.86, 0.86, 0.66, 1.21, 0, beige, 26); rear(-0.87, 0.87, 0.44, 0.66, 0, beige, 26); rear(-0.72, 0.72, 0.62, 0.665, 0.012, grey, 18); rear(-0.6, 0.6, 0.4, 0.47, 0.01, grey, 12); shop.add(skin([[[-0.86, 0.66, TAIL + 0.05], [0.86, 0.66, TAIL + 0.05]], [[-0.86, 0.66, TAIL - 0.08], [0.86, 0.66, TAIL - 0.08]]]), grey, 0, 0, 0);
  both(q => { rear(q * 0.745 - (q < 0 ? 0.105 : 0), q * 0.745 + (q > 0 ? 0.105 : 0), 0.84, 1.17, 0.012, smoke, 4); rear(q * 0.755 - (q < 0 ? 0.085 : 0), q * 0.755 + (q > 0 ? 0.085 : 0), 0.985, 1.155, 0.018, red, 4); rear(q * 0.755 - (q < 0 ? 0.085 : 0), q * 0.755 + (q > 0 ? 0.085 : 0), 0.915, 0.97, 0.018, k.amber, 4); rear(q * 0.755 - (q < 0 ? 0.085 : 0), q * 0.755 + (q > 0 ? 0.085 : 0), 0.855, 0.9, 0.018, k.clear, 4); rear(q * 0.8 - 0.04, q * 0.8 + 0.04, 0.5, 0.56, 0.012, smoke, 2); box(0.008, 0.48, 0.008, q * 0.69, 0.9, TAIL - 0.014, k.dark); });
  const SX = -0.1, SY = 0.9, SZ = TAIL - 0.16; shop.add(new THREE.CylinderGeometry(0.375, 0.375, 0.2, 40), k.rubber, SX, SY, SZ + 0.02, Math.PI / 2); shop.add(new THREE.LatheGeometry([[0, 0.125], [0.27, 0.12], [0.35, 0.095], [0.385, 0.04], [0.388, -0.05], [0.37, -0.06]].map(p => new THREE.Vector2(...p)), 44), low, SX, SY, SZ, -Math.PI / 2); box(0.3, 0.14, 0.12, SX, SY, SZ + 0.13, k.black); box(0.46, 0.17, 0.02, SX, SY - 0.06, SZ - 0.118, grey);
  box(0.44, 0.015, 0.02, 0, 1.245, TAIL - 0.005, k.black, 0.3, 0, 0.1); shop.add(new THREE.CylinderGeometry(0.03, 0.03, 0.16, 14), k.chrome, 0.55, 0.37, TAIL + 0.03, Math.PI / 2); both(q => { box(0.24, 0.24, 0.015, q * 0.8, 0.34, B - 0.5, k.black); box(0.22, 0.2, 0.015, q * 0.8, 0.36, F - 0.5, k.black); }); box(1.5, 0.1, 4.1, 0, 0.47, -0.05, k.dark);
  const number = plate("PAJERO", "#f4f4ee", "#1c2a4a"); label(body, 0.4, 0.13, 96, 0, 0.6, nose(0, 0.6) + 0.046, 0, number); label(body, 0.4, 0.13, 96, SX, SY - 0.06, SZ - 0.131, Math.PI, number);
  // six-spoke alloys with fat tyres
  const six = sixSpoke(silver, grey, k);
  return done(c, wheels(c.car, [[-0.785, F, R, 0.265, 0.225], [0.785, F, R, 0.265, 0.225], [-0.785, B, R, 0.265, 0.225], [0.785, B, R, 0.265, 0.225]], k, six), 1.14);
}

/**
 * A spare Altima, for when the real one's file can't be loaded. Built from scratch, from the real car's size (4.864 m long, 1.789 wide, 2.8 between the axles) and photos.
 * This one is all curves, so its body is a single skin. It starts at the middle of the nose, goes round the corner, along the side and round to the middle of the tail. Lamps, grille and seams are patches laid on top of it.
 */
function homemadeAltima() {
  const c = start(), { k, shop, box, both, body } = c, white = paint("#e9e8e3", { roughness: 0.22, metalness: 0.05 }), grey = paint("#33363d", { roughness: 0.6 }), silver = paint("#b9bec6", { roughness: 0.3, metalness: 0.6 }), lamp = paint("#b6bec8", { roughness: 0.1, metalness: 0.7 }), smoke = paint("#7c1014", { roughness: 0.12 }), F = 1.4, B = -1.4, R = 0.336, ARCH = 0.385, SILL = 0.27;
  const round = new THREE.CatmullRomCurve3([[0, 2.4], [0.3, 2.392], [0.56, 2.345], [0.74, 2.22], [0.83, 1.98], [0.868, 1.6], [0.888, 0.9], [0.892, 0], [0.89, -1], [0.876, -1.7], [0.835, -2.12], [0.745, -2.36], [0.52, -2.46], [0.28, -2.482], [0, -2.485]].map(([x, z]) => new THREE.Vector3(x, 0, z)), false, "centripetal"), LONG = 260, line0 = round.getSpacedPoints(LONG), at = f => { const q = Math.max(0, Math.min(LONG, f * LONG)), n = Math.min(LONG - 1, Math.floor(q)), a = line0[n], b = line0[n + 1], m = q - n, l = Math.hypot(b.x - a.x, b.z - a.z) || 1; return { x: a.x + (b.x - a.x) * m, z: a.z + (b.z - a.z) * m, nx: -(b.z - a.z) / l, nz: (b.x - a.x) / l }; };
  /** Where along the skin a place is: by its distance from the middle near the ends, or by how far along the car it is. */
  const find = (x, z) => { let best = 0, d = 9; line0.forEach((q, n) => { const e = Math.hypot(q.x - x, q.z - z); if (e < d) { d = e; best = n; } }); return best / LONG; };
  const edge = line([[2.4, 0.7], [2.2, 0.765], [1.9, 0.83], [1.4, 0.915], [0.95, 0.965], [0.4, 0.985], [-0.6, 1.005], [-1.5, 1.035], [-2.1, 1.045], [-2.5, 1.03]], true), under = z => { let y = SILL; for (const az of [F, B]) { const d = Math.abs(z - az); if (d < ARCH) y = Math.max(y, R + Math.sqrt(ARCH * ARCH - d * d)); } return y; };
  /** A point on the skin. f: how far round, 0 = nose, 1 = tail. y: height. out: how far off the surface. */
  const on = (f, y, out = 0) => { const p = at(f), r = Math.max(0, Math.min(1, (y - SILL) / (edge(p.z) - SILL))), front = Math.max(0, (p.z - 1.75) / 0.65), back = Math.max(0, (-p.z - 2) / 0.48); let o = out + 0.012 * Math.sin(r * Math.PI) - 0.05 * Math.max(0, 0.3 - r) - 0.075 * Math.max(0, r - 0.68) ** 1.5 * 3.2; o -= front * (0.2 * Math.max(0, r - 0.5) ** 1.3 * 1.6 - 0.018); o -= back * (0.07 * Math.max(0, r - 0.55) - 0.012); for (const az of [F, B]) { const d = Math.hypot(p.z - az, y - R) - ARCH; if (d > -0.02) o += 0.014 * Math.exp(-((d / 0.07) ** 2)); } return [p.x + p.nx * o, y, p.z + p.nz * o]; };
  const fs = new Set(); for (let n = 0; n <= 150; n++) fs.add(n / 150); for (const az of [F, B]) for (let n = 0; n <= 24; n++) fs.add(find(0.87, az + Math.cos(n / 24 * Math.PI) * ARCH)); const ring = [...fs].sort((p, q) => p - q), ROWS = 22; for (const q of [1, -1]) shop.add(skin(ring.map(f => { const z = at(f).z, lo = under(z), hi = edge(z); return Array.from({ length: ROWS + 1 }, (_, n) => { const [x, y, w] = on(f, lo + (hi - lo) * n / ROWS); return [x * q, y, w]; }); })), white, 0, 0, 0);
  // bonnet and boot lid, hung between the two top edges
  const lid = (f, u) => { const z = at(f).z, [x, y, w] = on(f, edge(z)), a = Math.abs(u), up = z > 0 ? 0.075 * Math.min(1, Math.max(0, 2.3 - z) / 0.55 + 0.12) : 0.03 * Math.min(1, Math.max(0, z + 2.5) / 0.2 + 0.2); return [x * u, y + up * (1 - a ** 2.6) + (z > 0 ? 0.01 * Math.exp(-(((a - 0.6) / 0.1) ** 2)) : 0), w]; }; shop.add(skin(ring.map(f => Array.from({ length: 27 }, (_, n) => lid(f, n / 13 - 1)))), white, 0, 0, 0);
  for (const az of [F, B]) both(q => shop.add(skin(Array.from({ length: 25 }, (_, n) => { const a = n / 24 * Math.PI, z = az + Math.cos(a) * (ARCH - 0.006), y = R + Math.sin(a) * (ARCH - 0.006), [x] = on(find(0.87, z), Math.max(y, SILL)); return [[q * (x - 0.006), y, z], [q * 0.4, y, z], [q * 0.4, R + 0.04, z]]; })), k.dark, 0, 0, 0)); box(1.5, 0.06, 4.3, 0, SILL + 0.03, -0.05, k.dark);
  /** A patch on the skin, on both sides of the car unless it crosses the middle. lo and hi can lean: give a number, or a function of how far across the patch you are. */
  const num = v => typeof v === "function" ? v : () => v, patch = (f0, f1, lo, hi, out, m, n = 12) => both(q => shop.add(panel((u, v) => { const w = q > 0 ? u : 1 - u, a = num(lo)(w), b = num(hi)(w), [x, y, z] = on(f0 + (f1 - f0) * w, a + (b - a) * v, out); return [x * q, y, z]; }, n, 4), m, 0, 0, 0)), spot = (f, y, r, m, out = 0.02) => both(q => { const [x, h, z] = on(f, y, out), p = at(f); shop.add(new THREE.CylinderGeometry(r, r, 0.016, 22).rotateX(Math.PI / 2), m, x * q, h, z, 0, Math.atan2(p.nx * q, p.nz), 0); });
  // nose: a wide grille with a chrome rim, big swept-back lamps, a low air intake
  const G = find(0.4, 2.38), H0 = find(0.44, 2.375), H1 = find(0.85, 1.86); patch(0, G, u => 0.545 + 0.035 * u, u => 0.69 + 0.004 * u, 0.012, k.chrome, 10); patch(0, G * 0.95, u => 0.56 + 0.035 * u, 0.677, 0.018, k.black, 10); for (const y of [0.59, 0.617, 0.645]) patch(0, G * 0.94, y, y + 0.011, 0.024, grey, 8);
  patch(H0, H1, u => 0.585 + 0.055 * u, u => 0.7 + 0.1 * Math.min(1, u * 1.5) - 0.045 * Math.max(0, u - 0.72) * 3.5, 0.008, k.trim, 16); patch(H0 + 0.004, H1 - 0.004, u => 0.595 + 0.055 * u, u => 0.69 + 0.1 * Math.min(1, u * 1.5) - 0.045 * Math.max(0, u - 0.72) * 3.5, 0.013, lamp, 16); spot(H0 + (H1 - H0) * 0.27, 0.66, 0.046, k.lens, 0.02); spot(H0 + (H1 - H0) * 0.5, 0.685, 0.042, k.clear, 0.02); patch(H0 + (H1 - H0) * 0.74, H1 - 0.008, u => 0.64 + 0.02 * u, u => 0.755 - 0.03 * u, 0.018, k.amber, 5);
  patch(0, find(0.5, 2.36), 0.335, 0.42, 0.008, k.black, 10); patch(0, find(0.5, 2.36), 0.373, 0.383, 0.014, grey, 8); spot(find(0.66, 2.29), 0.4, 0.046, k.black, 0.008); spot(find(0.66, 2.29), 0.4, 0.034, k.clear, 0.014); patch(0, find(0.82, 2.02), SILL, 0.295, 0.004, grey, 14);
  // tail: the see-through lamps with round red and amber lights inside that everybody copied
  const T0 = find(0.84, -2.1), T1 = find(0.53, -2.46); patch(T0, T1, u => 0.77 - 0.055 * u, u => 0.985 + 0.02 * u, 0.008, k.chrome, 14); patch(T0 + 0.004, T1 - 0.004, u => 0.78 - 0.055 * u, u => 0.975 + 0.02 * u, 0.012, lamp, 14); const tm = T0 + (T1 - T0) * 0.6; spot(tm, 0.812, 0.07, smoke, 0.018); spot(tm, 0.812, 0.059, k.glow, 0.026); spot(tm + 0.002, 0.93, 0.05, k.amber, 0.022); patch(T0 + 0.005, T0 + (T1 - T0) * 0.17, 0.795, 0.95, 0.017, smoke, 4);
  patch(find(0.24, -2.484), 1, 0.79, 0.94, 0.003, k.trim, 5); patch(find(0.28, -2.482), 1, 0.945, 0.96, 0.014, k.chrome, 5); patch(find(0.83, -2.13), 1, 0.655, 0.664, 0.002, k.dark, 14); patch(find(0.6, -2.44), 1, SILL, 0.315, 0.004, grey, 10); shop.add(new THREE.CylinderGeometry(0.028, 0.028, 0.14, 14), k.chrome, 0.56, 0.285, -2.42, Math.PI / 2);
  // glass: a long raked screen, a curved roof, and a little window behind the back doors
  const waist = z => edge(z) - 0.004, wide = z => on(find(0.88, Math.max(-2, Math.min(1.9, z))), edge(z))[0] - 0.01, cab = cabin(shop, { top: [[1.02, 0.985, 0.72, true], [0.18, 1.375, 0.585, false], [-0.15, 1.436, 0.595, false], [-0.55, 1.45, 0.595, false], [-1.02, 1.405, 0.57, true], [-1.86, 1.055, 0.66, true]], base: waist, foot: wide, pillars: [[-0.3, -0.4, -0.3, -0.38, k.black], [-1.14, -1.18, -1.0, -1.04, k.black], [-1.44, -1.86, -1.2, -1.5]], rail: 0.045, crown: 0.022, crisp: false, soft: true }, white, k.glass); pillar(shop, cab, waist, 1.01, 0.1, 0.085, white); pillar(shop, cab, waist, -0.98, -1.85, 0.2, white);
  // doors, handles, the rubbing strip, mirrors
  const seam = (z, y0, y1, z1 = z) => both(q => shop.add(skin(Array.from({ length: 11 }, (_, n) => { const y = y0 + (y1 - y0) * n / 10, s = z + (z1 - z) * n / 10, [x] = on(find(0.88, s), y, 0.0025); return [[q * x, y, s - 0.0045], [q * x, y, s + 0.0045]]; })), k.dark, 0, 0, 0)); seam(0.84, 0.32, 0.955); seam(-0.34, 0.32, 0.99); seam(-0.98, 0.34, 0.7, -1.12); seam(-1.12, 0.7, 1.01, -1.2); patch(find(0.88, 0.8), find(0.88, -0.98), 0.53, 0.56, 0.009, white, 14); patch(find(0.88, 0.98), find(0.88, -1), 0.315, 0.322, 0.003, k.dark, 12);
  const pill = (w, h, d) => new THREE.SphereGeometry(1, 18, 12).scale(w / 2, h / 2, d / 2); both(q => { for (const z of [-0.2, -0.92]) { const [x] = on(find(0.88, z), 0.885); shop.add(pill(0.05, 0.035, 0.2), white, q * (x + 0.012), 0.885, z); box(0.006, 0.05, 0.11, q * (x + 0.003), 0.882, z, k.trim); } shop.add(pill(0.25, 0.145, 0.15), white, q * 0.945, 1.035, 0.68, 0, q * 0.2); box(0.17, 0.095, 0.01, q * 0.95, 1.037, 0.607, k.glass, 0, q * 0.1); box(0.12, 0.03, 0.06, q * 0.84, 1.0, 0.7, k.black); box(0.44, 0.012, 0.018, q * 0.3, 1.015, 1.0, k.black, -0.5, 0, q * 0.05); });
  const number = plate("ALTIMA", "#f4f4ee", "#1c2a4a"); label(body, 0.3, 0.13, 96, 0, 0.48, on(0, 0.48)[2] + 0.012, 0, number); label(body, 0.3, 0.13, 96, 0, 0.865, on(1, 0.865)[2] - 0.012, Math.PI, number);
  return done(c, wheels(c.car, [[-0.768, F, R, 0.205, 0.212], [0.768, F, R, 0.205, 0.212], [-0.768, B, R, 0.205, 0.212], [0.768, B, R, 0.205, 0.212]], k, sixSpoke(silver, grey, k)), 1.17);
}

/** Dad's beige Pajero. I made this body myself, by turning a picture into a 3D model with TRELLIS. The wheels that were melted into it are cut out and replaced, and the lights are added. */
export function buildPajero() {
  if (!MODELS.pajero) return homemadePajero();
  const c = start(), { k, body, shop, box, both } = c, silver = paint("#c3c7ce", { roughness: 0.25, metalness: 0.7 }), { half, radius: R } = MODELS.pajero; body.add(wrappedCar("pajero"));
  for (const z of [half, -half]) both(q => { shop.add(new THREE.CylinderGeometry(R + 0.05, R + 0.05, 0.42, 26, 1, true, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2).rotateY(Math.PI / 2), k.dark, q * 0.66, R, z); shop.add(new THREE.CircleGeometry(R + 0.05, 26).rotateY(q * Math.PI / 2), k.dark, q * 0.46, R, z); });      // dark inside the wheel arches
  const beige = paint("#b0a084", { roughness: 0.28, metalness: 0.18 }), arch = (w, q, r0, r1, x0, x1, m) => shop.add(panel((u, v) => { const a = -0.24 + u * (Math.PI + 0.48), r = r0 + (r1 - r0) * v, bow = 0.03 * Math.sin(Math.min(1, v * 1.25) * Math.PI); return [q * (x0 + (x1 - x0) * v + bow), Math.max(0.33, R + Math.sin(a) * r), w + Math.cos(a) * r * (Math.sin(a) < 0 ? 1 : 1)]; }, 40, 6), m, 0, 0, 0);
  for (const w of [half, -half]) both(q => { arch(w, q, R + 0.07, R + 0.275, 0.925, 0.868, beige); arch(w, q, R + 0.07, R + 0.06, 0.925, 0.8, k.black); });      // clean arches over the ragged ones
  const patch = (q, z0, z1, y0, y1, x) => shop.add(panel((u, v) => { const z = z0 + (z1 - z0) * u, y = y0 + (y1 - y0) * v; return [q * x(y, z), y, z]; }, 6, 4), beige, 0, 0, 0); both(q => patch(q, -0.46, -1.0, 0.49, 0.735, y => 0.854 + (y - 0.48) * 0.148)); patch(-1, -2.06, -2.375, 0.565, 0.895, (y, z) => 0.897 + (z + 2.11) * 0.24);      // holes the 3D tool left in the doors and the back corner
  both(q => { shop.add(block(0.25, 0.19, 0.17), silver, q * 0.965, 1.365, 0.5, 0, q * 0.14); box(0.19, 0.14, 0.01, q * 0.97, 1.365, 0.412, k.glass, 0, q * 0.14); });
  both(q => { for (const [x, y, z, r, m] of [[0.6, 0.965, 2.075, 0.062, k.lens], [0.725, 0.955, 1.99, 0.055, k.clear]]) shop.add(new THREE.SphereGeometry(r, 18, 12).scale(1, 1, 0.5), m, q * x, y, z, 0, q * 0.35); box(0.06, 0.15, 0.02, q * 0.765, 1.09, -2.356, k.glow, 0.06, q * -0.24); box(0.1, 0.06, 0.03, q * 0.7, 0.62, -2.505, k.glow, 0, q * -0.2); });      // working lights
  shop.add(new THREE.CylinderGeometry(0.095, 0.095, 0.03, 6).rotateX(Math.PI / 2), silver, 0, 0.985, 2.215, -0.14); const number = plate("PAJERO", "#f4f4ee", "#1c2a4a"); label(body, 0.42, 0.13, 96, 0, 0.66, 2.325, 0, number); label(body, 0.38, 0.12, 96, 0.4, 1.03, -2.572, Math.PI, number);
  return done(c, wheels(c.car, [[-0.79, half, R, 0.265, 0.245], [0.79, half, R, 0.265, 0.245], [-0.79, -half, R, 0.265, 0.245], [0.79, -half, R, 0.265, 0.245]], k, spoked(7, silver, silver, k, 0.024, 0.04, 0.12)), 1.14);
}
/** Dad's old Pajero Sport from about 2000, in blue over silver. The body is Ayo850850's tuned one, put back to standard. The grille and wheels were missing, so they're made here to look like the real ones. */
export function buildPajeroSport() {
  if (!MODELS.psport) return homemadePajero();
  const c = start(), { k, body, shop, box, both } = c, silver = paint("#b4b8bf", { roughness: 0.3, metalness: 0.6 }), grey = paint("#33363d", { roughness: 0.6 }); modelCar("psport", c.car, body, { paint: ["#16397f", "shiny"], low: ["#8b9098", "shiny"], trim: ["#101115", "dull"], glass: ["#131a23", "metal"], lamp: ["#b9c0c8", "metal"], clear: ["#dfe6ee", "metal"], amber: ["#ef7d1a", "shiny"], glow: ["#fff", "glow"] }, k);
  const at = MODELS.psport.wheels, half = (at[0][2] - at[1][2]) / 2, mid = (at[0][2] + at[1][2]) / 2, R = at[0][1], z = v => v - mid;
  // the grille: a wide chrome V full of upright bars
  const low = x => 0.79 + 0.045 * Math.min(1, Math.abs(x) / 0.34), high = x => 1.02 - 0.02 * (x / 0.5) ** 2, out = x => z(2.335) - 0.16 * x * x; shop.add(panel((u, v) => { const x = (u - 0.5) * 0.98; return [x, low(x) - 0.01 + (high(x) - low(x) + 0.02) * v, out(x) - 0.03]; }, 20, 2), k.black, 0, 0, 0); for (let n = -8; n <= 8; n++) { const x = n * 0.053; box(0.013, high(x) - low(x), 0.03, x, (high(x) + low(x)) / 2, out(x) - 0.008, k.chrome, -0.12); }
  for (const [f, h] of [[high, 0.026], [low, 0.022]]) shop.add(panel((u, v) => { const x = (u - 0.5) * 1.0; return [x, f(x) + (v - 0.5) * h, out(x) + 0.014]; }, 24, 1), k.chrome, 0, 0, 0); both(q => box(0.024, 0.2, 0.03, q * 0.49, 0.925, out(0.49) + 0.006, k.chrome)); box(0.07, 0.24, 0.035, 0, 0.905, out(0) + 0.01, k.chrome, -0.1);
  box(0.9, 0.19, 0.03, 0, 0.655, z(2.25), k.black); for (const y of [0.61, 0.66, 0.71]) box(0.86, 0.012, 0.03, 0, y, z(2.275), grey); both(q => { shop.add(new THREE.SphereGeometry(0.06, 18, 12).scale(1.15, 1, 0.5), k.lens, q * 0.66, 0.935, z(2.2), 0, q * 0.3); });
  const number = plate("PAJERO", "#f4f4ee", "#1c2a4a"); label(body, 0.4, 0.125, 96, 0, 0.58, z(2.42), 0, number); label(body, 0.4, 0.125, 96, 0, 0.8, z(-2.32), Math.PI, number);
  return done(c, wheels(c.car, [[-0.78, half, R, 0.26, 0.222], [0.78, half, R, 0.26, 0.222], [-0.78, -half, R, 0.26, 0.222], [0.78, -half, R, 0.26, 0.222]], k, chunky(silver, grey, k)), 1.14);
}
/** Dad's 2004 Nissan Altima, in white. The body is SalDev73's model. The wheels, plates and lights are ours. */
export function buildAltima() {
  if (!MODELS.altima) return homemadeAltima();
  const c = start(), { k, body } = c, silver = paint("#b9bec6", { roughness: 0.3, metalness: 0.6 }), grey = paint("#33363d", { roughness: 0.6 }); modelCar("altima", c.car, body, { paint: ["#e4e3de", "shiny"], trim: ["#111216", "dull"], glass: ["#131a23", "metal"], chrome: ["#c3c8d0", "metal"], lamp: ["#c9d0d8", "metal"], clear: ["#dfe6ee", "metal"], glow: ["#fff", "glow"], lens: ["#fff", "lens"] }, k);
  const number = plate("ALTIMA", "#f4f4ee", "#1c2a4a"); label(body, 0.3, 0.13, 96, 0, 0.47, 2.42, 0, number); label(body, 0.3, 0.13, 96, 0, 0.9, -2.44, Math.PI, number);
  c.both(q => { for (const [x, y, z, r, m] of [[0.6, 0.692, 2.145, 0.05, k.lens], [0.7, 0.702, 2.065, 0.046, k.clear]]) c.shop.add(new THREE.SphereGeometry(r, 18, 12).scale(1, 1, 0.45), m, q * x, y, z, 0, q * 0.3); });      // headlights you can see are on
  const at = MODELS.altima.wheels, half = (at[0][2] - at[1][2]) / 2, R = at[0][1]; return done(c, wheels(c.car, [[-0.755, half, R, 0.205, 0.222], [0.755, half, R, 0.205, 0.222], [-0.755, -half, R, 0.205, 0.222], [0.755, -half, R, 0.205, 0.222]], k, sixSpoke(silver, grey, k)), 1.17);
}

// ---------- the prize ----------
/** The Ecolo-AV from the capstone project, the same one that stands at Spa, but with wheels that turn. Still tiny: about three quarters the length of the other cars. */
export function buildEcolo() {
  const c = start(), inner = new THREE.Group(), MID = 0.78, R = 0.2275; inner.rotation.y = -Math.PI / 2; inner.position.z = -MID; c.body.add(inner); const { lidar, wheel } = ecoloCar(inner, { loose: true, glow: c.k.glow });      // it was drawn facing sideways
  const wheels = [[0, 0.425], [1.561, 0.4]].flatMap(([x, z]) => [1, -1].map(s => { const pivot = new THREE.Group(), roll = new THREE.Group(), side = new THREE.Group(), shop = workshop(); pivot.position.set(-s * z, R, x - MID); side.rotation.y = -Math.PI / 2; pivot.add(roll); roll.add(side); wheel(shop, 0, 0, 0, s); shop.finish(side); c.car.add(pivot); return { pivot, roll, front: x > 1 }; }));
  return Object.assign(done(c, wheels, 1.72), { lidar });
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
