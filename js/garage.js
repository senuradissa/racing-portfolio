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
const done = (c, wheelList, scale) => { const tail = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.01, 0.01), c.k.glow); tail.position.set(0, 0.6, -1.5); c.body.add(tail); c.shop.bake(c.body); c.car.scale.setScalar(scale); return { car: c.car, body: c.body, wheels: wheelList, tail }; };

// ---------- painted cars ----------
/*
 * The AE86, RX-7 and GT-R are each one smooth body with a picture painted on it, measured from photos of real ones.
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
/** Takumi's Trueno: the early three-door GT-APEX in panda paint, pop-ups up, yellow fog lamps, eight-spoke wheels. */
export function buildHachiroku() {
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
  label(body, 0.78, 0.115, 96, -0.804, 0.715, 0.18, -Math.PI / 2, (q, w, h) => { q.fillStyle = "#17181c"; q.font = `700 ${h * 0.95}px ${MINCHO}`; q.textAlign = "left"; q.fillText("藤原とうふ店", 4, h / 2, w * 0.74); q.font = `700 ${h * 0.5}px ${MINCHO}`; q.fillText("(自家用)", w * 0.76, h * 0.66, w * 0.24); }, 0.03);
  label(body, 0.33, 0.165, 64, 0, 0.4, 1.985, 0, plate("13-954", "#f4f4ee", "#1f6b3c")); label(body, 0.33, 0.165, 64, 0, 0.69, -2.028, Math.PI, plate("13-954", "#f4f4ee", "#1f6b3c"));
  return finishCar(c, b, made, wheels(c.car, [[-0.7, 1.2, 0.3, 0.19, 0.205], [0.7, 1.2, 0.3, 0.19, 0.205], [-0.7, -1.2, 0.3, 0.19, 0.205], [0.7, -1.2, 0.3, 0.19, 0.205]], k, spoked(8, paint("#4a4d54", { roughness: 0.4 }), paint("#4a4d54", { roughness: 0.4 }), k, 0.046, 0.055)), 1.25);
}

// ---------- yellow RX-7, FD style ----------
/** Keisuke's RX-7: the early Type R in yellow. One long curve from nose to tail, with a smoked band of lights across the back. */
export function buildRx7() {
  const c = start(), { k, shop, box, both, body } = c, yellow = "#f5b800", A = [[1.2125, 0.35, 0.31], [-1.2125, 0.352, 0.31]], skinPaint = paint(yellow, { roughness: 0.28 });
  const b = { keys: [0.72, 0.02, -0.55], arches: A, sill: 0.17, flare: 0.012, wrap: [0.46, 0.36], power: 2.5, crown: 2, soft: true,
    noseAt: [[0.17, 1.98], [0.24, 2.08], [0.34, 2.12], [0.44, 2.1], [0.52, 2.04], [0.58, 1.96], [0.62, 1.88]], tailAt: [[0.17, -2.02], [0.26, -2.11], [0.42, -2.155], [0.56, -2.14], [0.66, -2.085], [0.78, -2.035], [0.85, -1.98]],
    belt: line([[2.1, 0.56], [1.75, 0.635], [1.45, 0.72], [1.15, 0.765], [0.75, 0.77], [0.2, 0.765], [-0.4, 0.79], [-0.9, 0.835], [-1.25, 0.855], [-1.7, 0.835], [-2.1, 0.79]], true), rail: line([[2.1, 0.575], [1.7, 0.66], [1.3, 0.755], [0.76, 0.805], [0.36, 0.985], [0.02, 1.115], [-0.3, 1.155], [-0.65, 1.135], [-1.05, 1.045], [-1.45, 0.945], [-1.75, 0.885], [-2.1, 0.83]], true), mid: line([[2.1, 0.59], [1.7, 0.675], [1.3, 0.745], [0.78, 0.83], [0.4, 1.04], [0.02, 1.19], [-0.3, 1.226], [-0.65, 1.205], [-1.05, 1.115], [-1.45, 1.0], [-1.75, 0.92], [-2.1, 0.85]], true),
    sillW: line([[1.9, 0.74], [1.2, 0.8], [0, 0.79], [-1.2, 0.81], [-1.9, 0.72]], true), lowW: line([[1.9, 0.735], [1.55, 0.83], [1.2, 0.872], [0.55, 0.835], [-0.3, 0.835], [-1.2, 0.878], [-1.6, 0.845], [-1.95, 0.75]], true), beltW: line([[1.9, 0.63], [1.5, 0.745], [1.2, 0.785], [0.6, 0.765], [-0.3, 0.77], [-1.1, 0.79], [-1.6, 0.735], [-1.95, 0.64]], true), railW: line([[1.9, 0.52], [1.3, 0.62], [0.76, 0.66], [0.02, 0.52], [-0.4, 0.49], [-0.9, 0.51], [-1.4, 0.56], [-1.95, 0.55]], true) };
  const p = painter().all(yellow), win = [[0.5, 0.81], [0.14, 1.03], [-0.14, 1.115], [-0.42, 1.115], [-0.6, 1.02], [-0.64, 0.87], [-0.56, 0.825]];
  p.fill("side", win, GLASS, "glass", 0.07).line("side", win, 0.022, TRIM, "dull", 0.07, true); p.fill("side", [[-0.5, 0.84], [-0.47, 1.08], [-0.6, 1.0], [-0.625, 0.86]], TRIM, "dull", 0.04);
  p.line("side", [[0.62, 0.78], [0.66, 0.55], [0.56, 0.24]], 0.008, GAP).line("side", [[-0.6, 0.83], [-0.66, 0.6], [-0.56, 0.36], [-0.46, 0.24]], 0.008, GAP).line("side", [[1.62, 0.66], [1.55, 0.5], [1.58, 0.4]], 0.006, "#b98a00"); p.fill("side", [[0.76, 0.5], [0.62, 0.46], [0.66, 0.3], [0.8, 0.27]], "#1b1c20", "dull", 0.02); p.box("side", 0.98, 0.9, 0.6, 0.632, "#ef7d1a", "lamp", 0.012); p.box("side", 1.86, 1.68, 0.43, 0.465, "#ef9a1a", "lamp", 0.014).box("side", -1.72, -1.9, 0.42, 0.455, "#c11a1f", "lamp", 0.014); p.disc("side", -1.45, 0.7, 0.07, "#dfa700", "paint").disc("side", -1.45, 0.7, 0.064, yellow, "paint");
  p.fill("side", [[-1.72, 0.7], [-1.84, 0.785], [-2.3, 0.8], [-2.3, 0.63], [-1.86, 0.635]], "#140c0f", "glass", 0.03); p.box("side", 2.2, -2.2, 0, 0.19, TRIM, "dull");
  p.fill("top", [[0.755, 0], [0.72, 0.62], [0.06, 0.475], [0.03, 0]], GLASS, "glass").line("top", [[0.755, 0], [0.72, 0.635], [0.05, 0.49], [0.02, 0]], 0.03, TRIM); p.fill("top", [[-0.62, -0.2], [-0.62, 0.36], [-0.86, 0.475], [-1.36, 0.5], [-1.56, 0.34], [-1.6, -0.2]], GLASS, "glass", 0.13).line("top", [[-0.6, -0.2], [-0.6, 0.37], [-0.85, 0.49], [-1.37, 0.515], [-1.58, 0.35], [-1.62, -0.2]], 0.03, TRIM, "dull", 0.13, true);
  p.line("top", [[1.83, 0], [1.8, 0.3], [1.56, 0.66], [0.8, 0.67]], 0.008, "#a87e00"); p.fill("top", [[1.77, 0.36], [1.73, 0.6], [1.42, 0.655], [1.4, 0.36]], "#2a2316", "dull", 0.05);
  p.fill("front", [[-0.2, 0.245], [0.5, 0.25], [0.44, 0.375], [-0.2, 0.39]], "#0b0b0d", "dull", 0.03).fill("front", [[0.55, 0.235], [0.74, 0.25], [0.72, 0.325], [0.56, 0.32]], "#0b0b0d", "dull", 0.02).fill("front", [[0.39, 0.425], [0.66, 0.43], [0.67, 0.49], [0.41, 0.5]], "#3b3f45", "lamp", 0.03).fill("front", [[0.405, 0.435], [0.64, 0.44], [0.65, 0.48], [0.42, 0.49]], "#e6ebf0", "lamp", 0.025); p.box("front", 0, 1, 0, 0.215, "#1c1d21", "dull");
  p.fill("back", [[-0.2, 0.69], [0.3, 0.69], [0.37, 0.615], [0.98, 0.62], [0.98, 0.79], [-0.2, 0.79]], "#140c0f", "glass", 0.03).fill("back", [[0.4, 0.635], [0.57, 0.635], [0.57, 0.735], [0.36, 0.735]], "#a5151b", "lamp", 0.015).fill("back", [[0.58, 0.635], [0.7, 0.66], [0.69, 0.725], [0.58, 0.735]], "#c9611a", "lamp", 0.015); p.box("back", 0.3, 0.58, 0.43, 0.475, "#b3161c", "lamp", 0.018).box("back", 0.32, 0.4, 0.437, 0.468, "#e9e4dc", "lamp", 0.01).box("back", 0, 0.24, 0.29, 0.44, "#c99700").box("back", 0, 1, 0, 0.225, TRIM, "dull").line("back", [[0, 0.585], [0.9, 0.585]], 0.006, "#a87e00");
  const made = carBody(b, p.material(), k.dark);
  // pop-ups raised: a curved lid with one round-cornered lamp each
  both(q => { shop.add(loft([[1.655, 0.105, 0.66, 0.745], [1.6, 0.135, 0.65, 0.775], [1.5, 0.14, 0.66, 0.785], [1.36, 0.12, 0.7, 0.765]].map(s => [...s, q * 0.5]), 3.2, 18), skinPaint); shop.add(loft([[1.668, 0.088, 0.674, 0.736], [1.655, 0.095, 0.668, 0.742]].map(s => [...s, q * 0.5]), 3, 18), k.lens); });
  both(q => { shop.add(loft([[0.52, 0.05, 0.815, 0.89], [0.45, 0.085, 0.805, 0.915], [0.36, 0.08, 0.815, 0.91]].map(s => [...s, q * 0.865]), 2.4, 14), skinPaint); box(0.1, 0.035, 0.07, q * 0.775, 0.815, 0.43, skinPaint); });
  // the low one-piece spoiler, joined to the boot at both ends
  { const arch = e => 0.93 - 0.02 * e * e - 0.085 * Math.max(0, (e - 0.62) / 0.38) ** 1.6, blade = (top, v0) => panel((u, v) => { const x = (u - 0.5) * 2, e = Math.abs(x), chord = 0.2 - 0.05 * e, rise = 0.022 * Math.sin(v * Math.PI) * top; return [x * 0.63, arch(e) + rise + v * 0.018 - (top < 0 ? 0.012 : 0), -1.85 + 0.12 * e ** 2 - v * chord + v0]; }, 30, 5); shop.add(blade(1, 0), skinPaint); shop.add(blade(-0.3, 0), skinPaint); }
  both(q => shop.add(made.lamp(-1, made.square(q * 0.385, q * 0.565, 0.64, 0.73)), k.glow)); shop.add(new THREE.CylinderGeometry(0.046, 0.046, 0.14, 16, 1, true), k.chrome, -0.5, 0.225, -2.02, Math.PI / 2); shop.add(new THREE.CircleGeometry(0.042, 14), k.dark, -0.5, 0.225, -2.07, 0, Math.PI);
  label(body, 0.33, 0.165, 64, 0, 0.37, -2.166, Math.PI, plate("13-950", "#f4f4ee", "#1f6b3c")); label(body, 0.33, 0.14, 64, 0, 0.385, 2.135, 0, plate("13-950", "#f4f4ee", "#1f6b3c"), -0.05); const silver = paint("#c9ccd1", { roughness: 0.3, metalness: 0.45 });
  return finishCar(c, b, made, wheels(c.car, [[-0.755, 1.2125, 0.31, 0.225, 0.215], [0.755, 1.2125, 0.31, 0.225, 0.215], [-0.76, -1.2125, 0.31, 0.235, 0.215], [0.76, -1.2125, 0.31, 0.235, 0.215]], k, spoked(5, silver, silver, k, 0.075, 0.04)), 1.25);
}

// ---------- black GT-R, R32 style ----------
/** Nakazato's GT-R: broad shoulders, a thick rear pillar, four round lights and the big wing. */
export function buildGtr() {
  const c = start(), { k, shop, box, both, body } = c, black = "#17191f", A = [[1.3075, 0.368, 0.325], [-1.3075, 0.368, 0.325]], skinPaint = paint(black, { roughness: 0.25 }), edge = "#3c404b";
  const b = { keys: [0.88, 0.22, 0, -0.6, -0.86, -1.44, -1.56], arches: A, sill: 0.2, flare: 0.024, wrap: [0.3, 0.2], power: 3, crown: 2.6,
    noseAt: [[0.2, 2.03], [0.26, 2.1], [0.4, 2.135], [0.54, 2.13], [0.58, 2.1], [0.6, 2.05], [0.68, 2.01], [0.71, 1.98]], tailAt: [[0.2, -2.28], [0.3, -2.37], [0.48, -2.4], [0.55, -2.385], [0.585, -2.34], [0.8, -2.31], [0.9, -2.27]],
    belt: line([[2.05, 0.69], [1.7, 0.735], [1.3, 0.785], [0.86, 0.835], [0, 0.86], [-0.8, 0.885], [-1.3, 0.905], [-2.0, 0.905], [-2.3, 0.885]], true), rail: line([[2.05, 0.7], [1.3, 0.8], [0.9, 0.85], [0.22, 1.225], [0.02, 1.265], [-0.6, 1.275], [-0.86, 1.245], [-1.44, 0.985], [-1.58, 0.935], [-2.0, 0.925], [-2.3, 0.905]]), mid: line([[2.05, 0.725], [1.3, 0.845], [0.92, 0.895], [0.24, 1.27], [0.02, 1.32], [-0.6, 1.33], [-0.86, 1.295], [-1.44, 1.03], [-1.58, 0.965], [-2.0, 0.955], [-2.3, 0.925]]),
    sillW: line([[2.0, 0.78], [1.3, 0.84], [0, 0.835], [-1.3, 0.85], [-2.3, 0.77]], true), lowW: line([[2.0, 0.79], [1.3, 0.868], [0.6, 0.845], [-0.5, 0.848], [-1.3, 0.875], [-1.9, 0.85], [-2.3, 0.79]], true), beltW: line([[2.0, 0.72], [1.3, 0.795], [0.8, 0.785], [-0.5, 0.79], [-1.3, 0.815], [-1.9, 0.78], [-2.3, 0.73]], true), railW: line([[2.0, 0.69], [0.9, 0.72], [0.22, 0.565], [-0.6, 0.55], [-0.86, 0.555], [-1.44, 0.63], [-1.58, 0.69], [-2.3, 0.68]]) };
  const p = painter().all(black), door = [[0.76, 0.865], [0.2, 1.205], [0.02, 1.238], [-0.315, 1.245], [-0.38, 0.883]], rear = [[-0.465, 0.886], [-0.4, 1.243], [-0.58, 1.24], [-0.94, 0.935], [-0.9, 0.895]];
  for (const w of [door, rear]) p.fill("side", w, "#232a33", "glass", 0.022).line("side", w, 0.018, "#050608", "dull", 0.022, true); p.line("side", [[1.9, 0.7], [0.86, 0.828], [0, 0.852], [-1.3, 0.897], [-2.2, 0.89]], 0.007, edge, "paint");
  p.line("side", [[0.8, 0.84], [0.8, 0.5], [0.72, 0.3]], 0.008, "#050608").line("side", [[-0.42, 0.87], [-0.46, 0.55], [-0.42, 0.3]], 0.008, "#050608").line("side", [[0.92, 0.5], [-0.92, 0.52]], 0.012, edge, "paint").line("side", [[0.92, 0.285], [-0.92, 0.285]], 0.01, edge, "paint").box("side", -0.25, -0.38, 0.775, 0.81, "#33363f", "dull", 0.008); for (const [z, , y] of A) p.arc(z, y, 0.382, 0.012, edge, "paint"); p.fill("side", [[2.2, 0.6], [1.72, 0.625], [1.74, 0.695], [2.2, 0.695]], "#ef7d1a", "lamp"); p.line("side", [[1.68, 0.58], [2.2, 0.575]], 0.007, edge).line("side", [[-1.7, 0.57], [-2.5, 0.575]], 0.007, edge).box("side", -2.26, -2.5, 0.63, 0.77, "#24262d", "dull");
  p.fill("top", [[0.93, 0], [0.885, 0.69], [0.25, 0.535], [0.23, 0]], "#1c232b", "glass").line("top", [[0.935, 0], [0.89, 0.7], [0.24, 0.55], [0.22, 0]], 0.025, "#050608"); p.fill("top", [[-0.9, 0], [-0.9, 0.5], [-1.42, 0.575], [-1.47, 0]], "#1c232b", "glass", 0).line("top", [[-0.88, 0], [-0.885, 0.52], [-1.43, 0.595], [-1.49, 0]], 0.022, "#050608").line("top", [[2.0, 0.6], [0.96, 0.66]], 0.008, edge, "paint").line("top", [[1.62, 0], [1.62, 0.6]], 0.004, edge, "paint").line("top", [[-1.6, 0], [-1.6, 0.66], [-2.26, 0.66]], 0.008, "#050608");
  p.fill("front", [[0, 0.605], [0.33, 0.605], [0.33, 0.69], [0, 0.69]], "#050608", "dull").line("front", [[0, 0.635], [0.33, 0.635]], 0.01, edge).line("front", [[0, 0.663], [0.33, 0.663]], 0.01, edge).fill("front", [[0.345, 0.602], [0.63, 0.602], [0.66, 0.69], [0.345, 0.685]], "#dfe6ec", "lamp", 0.01).fill("front", [[0.645, 0.602], [1, 0.6], [1, 0.69], [0.67, 0.69]], "#ef7d1a", "lamp"); p.line("front", [[0, 0.585], [1, 0.585]], 0.008, "#050608").fill("front", [[-0.2, 0.3], [0.42, 0.3], [0.45, 0.43], [-0.2, 0.43]], "#050608", "dull", 0.015).box("front", 0, 0.38, 0.325, 0.405, "#6b707a", "dull"); for (let i = 0; i < 6; i++) p.line("front", [[0, 0.33 + i * 0.014], [0.38, 0.33 + i * 0.014]], 0.005, "#15171c");
  p.fill("front", [[0.53, 0.345], [0.73, 0.345], [0.73, 0.435], [0.53, 0.435]], "#050608", "dull", 0.01).box("front", 0.55, 0.72, 0.38, 0.388, edge).fill("front", [[0.48, 0.235], [0.72, 0.245], [0.7, 0.275], [0.48, 0.268]], "#050608", "dull").line("front", [[0, 0.225], [1, 0.235]], 0.008, edge, "paint");
  p.box("back", 0, 1, 0.575, 0.592, "#050608", "dull").fill("back", [[0.29, 0.615], [0.8, 0.615], [0.8, 0.785], [0.29, 0.785]], "#2a2d35", "dull", 0.05).line("back", [[0, 0.8], [0.28, 0.8]], 0.006, "#050608").box("back", 0.475, 0.545, 0.67, 0.73, "#b45a1c", "lamp").box("back", 0.25, 0.33, 0.36, 0.45, "#dcd9d2", "lamp", 0.008).line("back", [[0, 0.285], [0.9, 0.285]], 0.008, edge, "paint"); for (const x of [0.385, 0.64]) p.disc("back", x, 0.7, 0.085, "#050608", "dull").disc("back", x, 0.7, 0.074, "#a5151b").disc("back", x, 0.7, 0.03, "#d8402c");
  const made = carBody(b, p.material(), k.dark);
  both(q => { shop.add(made.lamp(1, made.square(q * 0.39, q * 0.59, 0.618, 0.672)), k.lens); for (const x of [0.385, 0.64]) shop.add(made.lamp(-1, made.ring(q * x, 0.7, 0.034, 0.07), 24, 2), k.glow); box(0.14, 0.1, 0.13, q * 0.9, 0.93, 0.56, skinPaint); box(0.11, 0.035, 0.06, q * 0.81, 0.885, 0.57, skinPaint); box(0.05, 0.085, 1.78, q * 0.845, 0.225, 0, skinPaint); });
  // the wing: a wide blade that curves down into its two stands
  shop.add(panel((u, v) => { const x = (u - 0.5) * 2, e = Math.abs(x), d = Math.max(0, (e - 0.86) / 0.14); return [x * 0.735, 1.1 - 0.135 * d ** 2 + 0.02 * v, -2.06 - v * 0.27]; }, 30, 3), skinPaint); shop.add(panel((u, v) => { const x = (u - 0.5) * 2, e = Math.abs(x), d = Math.max(0, (e - 0.86) / 0.14); return [x * 0.735, 1.1 - 0.135 * d ** 2 + 0.02 - 0.05 * v, -2.33 + 0.02 * v]; }, 30, 1), skinPaint); both(q => box(0.05, 0.14, 0.2, q * 0.69, 0.985, -2.17, skinPaint, 0.15));
  shop.add(new THREE.CylinderGeometry(0.056, 0.056, 0.16, 18, 1, true), k.chrome, -0.47, 0.215, -2.29, Math.PI / 2); shop.add(new THREE.CircleGeometry(0.052, 16), k.dark, -0.47, 0.215, -2.35, 0, Math.PI);
  label(body, 0.33, 0.165, 64, 0, 0.405, -2.412, Math.PI, plate("13-328", "#f4f4ee", "#1f6b3c")); label(body, 0.33, 0.14, 64, 0, 0.465, 2.146, 0, plate("13-328", "#f4f4ee", "#1f6b3c")); const alloy = paint("#7d828c", { roughness: 0.3, metalness: 0.5 });
  return finishCar(c, b, made, wheels(c.car, [[-0.77, 1.3075, 0.325, 0.225, 0.225], [0.77, 1.3075, 0.325, 0.225, 0.225], [-0.775, -1.3075, 0.325, 0.225, 0.225], [0.775, -1.3075, 0.325, 0.225, 0.225]], k, spoked(5, alloy, alloy, k, 0.085, 0.04)), 1.25);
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
