// The island: ground, track, landmarks, trees and things to knock over.
import * as THREE from "three";
import { pts, nearest, ribbon, corner, HALF, N } from "./track.js";
import { PLACES } from "./projects.js";

export const ISLAND = 150;
export const RAMP = { x: -22, z: 34, a: Math.PI * 0.75, len: 13, half: 4.5, h: 3.2 };
export const solids = [];                    // {x, z, r} circles and {x, z, hw, hd} boxes
export const props = [];                     // cones and tyres that fly when hit

let seed = 11;                               // same island every visit
const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const mat = (color, extra) => new THREE.MeshLambertMaterial({ color, flatShading: true, ...extra });

export function groundHeight(x, z) {
  const dx = x - RAMP.x, dz = z - RAMP.z, s = Math.sin(RAMP.a), c = Math.cos(RAMP.a);
  const along = dx * s + dz * c, side = dx * c - dz * s;
  return along > 0 && along < RAMP.len && Math.abs(side) < RAMP.half ? RAMP.h * along / RAMP.len : 0;
}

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

export function buildWorld(scene) {
  const live = {};                           // moving parts, used by main.js

  // sky, sea, ground
  const skyGeo = new THREE.SphereGeometry(480, 24, 16), sky = [], c = new THREE.Color();
  const low = new THREE.Color("#ffb27a"), mid = new THREE.Color("#e98f8c"), high = new THREE.Color("#4d5f94");
  const sp = skyGeo.attributes.position;
  for (let i = 0; i < sp.count; i++) {
    const t = Math.max(0, sp.getY(i) / 480);
    t < 0.25 ? c.lerpColors(low, mid, t / 0.25) : c.lerpColors(mid, high, Math.min(1, (t - 0.25) / 0.5)); sky.push(c.r, c.g, c.b);
  }
  skyGeo.setAttribute("color", new THREE.Float32BufferAttribute(sky, 3));
  scene.add(new THREE.Mesh(skyGeo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false })));
  const disc = (r, y, color, seg = 72) => {
    const m = new THREE.Mesh(new THREE.CircleGeometry(r, seg), mat(color)); m.rotation.x = -Math.PI / 2; m.position.y = y; m.receiveShadow = true; scene.add(m);
  };
  disc(480, -1.6, "#3c7f8c"); disc(ISLAND + 9, -0.5, "#e8c48f"); disc(ISLAND, -0.02, "#7d9b58");

  // track: kerbs in the corners, asphalt, white edges
  const kerb = side => i => Math.abs(corner(i)) > 0.017 && Math.sign(corner(i)) === side ? (Math.floor(i / 3) % 2 ? "#e1263c" : "#f4efe6") : null;
  scene.add(ribbon(-HALF, HALF, 0.03, () => "#3b3f4a"));
  for (const s of [-1, 1]) {
    scene.add(ribbon(s * (HALF - 0.4), s * HALF, 0.06, () => "#f4efe6"));
    scene.add(ribbon(s * HALF, s * (HALF + 1.3), 0.05, kerb(s)));
  }
  // chequered line and gantry at the start
  const p0 = pts[0], startAngle = Math.atan2(p0.tx, p0.tz), start = new THREE.Group();
  start.position.set(p0.x, 0, p0.z); start.rotation.y = startAngle; scene.add(start);
  for (let i = 0; i < 12; i++) for (let j = 0; j < 2; j++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(HALF / 6, HALF / 6), mat((i + j) % 2 ? "#14161c" : "#f4efe6"));
    m.rotation.x = -Math.PI / 2; m.position.set(-HALF + (i + 0.5) * HALF / 6, 0.09, (j - 0.5) * HALF / 6); start.add(m);
  }
  const dark = mat("#22252e");
  for (const s of [-1, 1]) {
    box(start, 0.7, 7, 0.7, s * (HALF + 2.2), 3.5, 3, dark);
    solids.push({ x: p0.x + p0.tz * s * (HALF + 2.2) + p0.tx * 3, z: p0.z - p0.tx * s * (HALF + 2.2) + p0.tz * 3, r: 0.6 });
  }
  box(start, HALF * 2 + 5, 1.7, 0.8, 0, 7.2, 3, dark);
  live.lamps = Array.from({ length: 5 }, (_, i) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.2, 14), new THREE.MeshBasicMaterial({ color: "#34221f" }));
    m.rotation.x = Math.PI / 2; m.position.set((i - 2) * 1.6, 7.2, 2.5); start.add(m); return m;
  });

  // landmarks
  live.rings = {};
  for (const p of PLACES) {
    const g = new THREE.Group(); g.position.set(p.x, 0, p.z); scene.add(g);
    const ring = new THREE.Mesh(new THREE.RingGeometry(3.6, 4.2, 40), new THREE.MeshBasicMaterial({ color: p.color, transparent: true, opacity: 0.9, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.position.set(p.zx, 0.08, p.zz); scene.add(ring); live.rings[p.id] = ring;
    const label = sign(p.title, p.color); g.add(label);
    const solid = (hw, hd, x = 0, z = 0) => solids.push({ x: p.x + x, z: p.z + z, hw, hd });

    if (p.id === "hub") {
      box(g, 12, 6, 8, 0, 3, 0, mat("#f1dfc4"));
      const roof = new THREE.Mesh(new THREE.ConeGeometry(9.6, 4.2, 4), mat("#b5493b")); roof.rotation.y = Math.PI / 4; roof.scale.z = 0.78; roof.position.y = 8.1; roof.castShadow = true; g.add(roof);
      const hinge = new THREE.Group(); hinge.position.set(-1.1, 0, 4.05); g.add(hinge); box(hinge, 2.2, 4, 0.2, 1.1, 2, 0, mat("#2e6f73"));
      box(g, 2.2, 4, 0.05, 0, 2, 4.01, mat("#2a1c17"));
      live.windows = [-4, 4].map(x => { const m = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.2), new THREE.MeshBasicMaterial({ color: "#39404f" })); m.position.set(x, 3.3, 4.03); g.add(m); return m; });
      live.houseLight = new THREE.PointLight("#ffca6b", 0, 30, 1.4); live.houseLight.position.set(0, 4.5, 7); g.add(live.houseLight);
      live.door = hinge; label.position.set(0, 7.3, 6.9); solid(6.2, 4.2);
    }
    if (p.id === "fpga") {
      box(g, 17, 11, 1.4, 0, 8.3, 0, dark); for (const x of [-6, 6]) box(g, 1, 3.4, 1, x, 1.7, 0, dark);
      live.game = screen(160, 100); live.game.texture.magFilter = THREE.NearestFilter; live.game.texture.minFilter = THREE.NearestFilter; live.game.texture.generateMipmaps = false;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(16, 10), new THREE.MeshBasicMaterial({ map: live.game.texture })); m.position.set(0, 8.3, 0.72); g.add(m);
      label.position.set(0, 15.2, 0.4); solid(8.5, 1);
    }
    if (p.id === "pspi") {
      const lean = new THREE.Group(); lean.position.set(0, 4.9, 0); lean.rotation.x = -0.16; g.add(lean);
      box(lean, 12, 8, 1.6, 0, 0, 0, dark);
      for (const x of [-6, 6]) { const e = new THREE.Mesh(new THREE.CylinderGeometry(4, 4, 1.6, 28), dark); e.rotation.x = Math.PI / 2; e.position.x = x; e.castShadow = true; lean.add(e); }
      const s = screen(480, 272), q = s.ctx, gr = q.createLinearGradient(0, 0, 480, 272); gr.addColorStop(0, "#2b5fa8"); gr.addColorStop(1, "#7fb2ff"); q.fillStyle = gr; q.fillRect(0, 0, 480, 272);
      q.fillStyle = "#f4efe6"; q.font = "700 58px 'Segoe UI', sans-serif"; q.textAlign = "center"; q.fillText("CM4 inside", 240, 156); s.texture.needsUpdate = true;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(10.6, 6), new THREE.MeshBasicMaterial({ map: s.texture })); m.position.z = 0.83; lean.add(m);
      box(lean, 2.2, 0.7, 0.4, -7.4, 0.6, 0.9, mat("#8a8f9c")); box(lean, 0.7, 2.2, 0.4, -7.4, 0.6, 0.9, mat("#8a8f9c"));
      for (const [x, y, k] of [[7.4, 1.9, "#3ec4bc"], [7.4, -0.7, "#7fb2ff"], [6.1, 0.6, "#ff8fb0"], [8.7, 0.6, "#e1263c"]]) {
        const b = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.4, 16), mat(k)); b.rotation.x = Math.PI / 2; b.position.set(x, y, 0.9); lean.add(b);
      }
      label.position.set(0, 11.6, 0); solid(10, 1.6);
    }
    if (p.id === "f1") {
      box(g, 5, 17, 2.4, 0, 8.5, 0, dark); live.tower = screen(256, 768);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(4.5, 13.5), new THREE.MeshBasicMaterial({ map: live.tower.texture })); m.position.set(0, 9.6, 1.23); g.add(m);
      label.position.set(0, 18.4, 0.4); solid(2.6, 1.4);
    }
    if (p.id === "jarvis") {
      const body = new THREE.Mesh(new THREE.CylinderGeometry(4, 4.6, 7, 24), mat("#d9d3c8")); body.position.y = 3.5; body.castShadow = true; g.add(body);
      live.halo = new THREE.Mesh(new THREE.TorusGeometry(3.6, 0.42, 10, 40), new THREE.MeshBasicMaterial({ color: "#3ec4bc" })); live.halo.rotation.x = Math.PI / 2; live.halo.position.y = 7.2; g.add(live.halo);
      label.position.set(0, 10.4, 0); solids.push({ x: p.x, z: p.z, r: 4.7 });
    }
    if (p.id === "about") {
      for (const [x, h, k] of [[0, 3.6, "#ffd166"], [-4.2, 2.6, "#cfd3da"], [4.2, 1.8, "#c98a5a"]]) box(g, 4.1, h, 4, x, h / 2, 0, mat(k));
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 0.35, 1.8, 14), mat("#ffc23d")); cup.position.y = 5.3; cup.castShadow = true; g.add(cup); box(g, 1.1, 0.8, 1.1, 0, 4, 0, dark);
      label.position.set(0, 8.2, 0); solid(6.4, 2.1);
    }
  }

  // jump ramp
  const wedge = new THREE.BufferGeometry(), { len: L, half: W, h: H } = RAMP;
  const v = [[-W,0,0],[W,0,0],[-W,0,L],[W,0,L],[-W,H,L],[W,H,L]], f = [0,4,1, 1,4,5, 2,3,4, 3,5,4, 0,2,4, 1,5,3];
  wedge.setAttribute("position", new THREE.Float32BufferAttribute(f.flatMap(i => v[i]), 3)); wedge.computeVertexNormals();
  const ramp = new THREE.Mesh(wedge, mat("#3ec4bc", { side: THREE.DoubleSide })); ramp.position.set(RAMP.x, 0.02, RAMP.z); ramp.rotation.y = RAMP.a; ramp.castShadow = true; scene.add(ramp);

  // trees
  const spots = [];
  while (spots.length < 170) {
    const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * (ISLAND - 5), x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (nearest(x, z).dist < HALF + 6 || Math.hypot(x - RAMP.x, z - RAMP.z) < 30) continue;
    if (PLACES.some(p => Math.hypot(p.x - x, p.z - z) < 17 || Math.hypot(p.zx - x, p.zz - z) < 13)) continue;
    spots.push({ x, z, s: 0.8 + rnd() * 0.8 }); solids.push({ x, z, r: 0.7 });
  }
  const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.35, 0.5, 2.4, 6), mat("#6b4a35"), spots.length);
  const crown = new THREE.InstancedMesh(new THREE.ConeGeometry(2.3, 6, 7), mat("#ffffff"), spots.length);
  const o = new THREE.Object3D();
  spots.forEach((t, i) => {
    o.scale.setScalar(t.s); o.rotation.y = i; o.position.set(t.x, 1.2 * t.s, t.z); o.updateMatrix(); trunk.setMatrixAt(i, o.matrix);
    o.position.y = 5 * t.s; o.updateMatrix(); crown.setMatrixAt(i, o.matrix); crown.setColorAt(i, c.set(["#3f7357", "#4f8357", "#c9793f", "#6d8f4a"][i % 4]));
  });
  trunk.castShadow = crown.castShadow = true; scene.add(trunk, crown);

  // things to hit: cones by the ramp and in the open, tyre stacks on the outside of the tightest corners
  const addProp = (mesh, x, z, r, y) => { mesh.position.set(x, y, z); mesh.castShadow = true; scene.add(mesh); props.push({ mesh, r, rest: y, home: [x, z], v: new THREE.Vector3(), spin: new THREE.Vector3(), awake: false }); };
  const cone = (x, z) => { const m = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.5, 10), mat("#ff7a2f")); addProp(m, x, z, 0.6, 0.75); };
  for (let i = 0; i < 6; i++) { cone(24 + i * 4.5, 46 + (i % 2) * 3); cone(-34 + i * 5, 12 - (i % 2) * 3); }
  for (let row = 0; row < 4; row++) for (let i = 0; i <= row; i++) cone(66 + (i - row / 2) * 1.7, -20 - row * 1.7);
  let gap = 0;
  pts.forEach((p, i) => {
    if (gap-- > 0 || Math.abs(p.bend) < 0.04) return; gap = 5;
    const s = -Math.sign(p.bend) * (HALF + 4.5), m = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 1.5, 12), mat(i % 2 ? "#e1263c" : "#2a2d36"));
    addProp(m, p.x + p.tz * s, p.z - p.tx * s, 1, 0.75);
  });
  return live;
}

/** Top-down map, used for the corner map and (in big pixels) for the FPGA game's screen. */
export function drawMap(ctx, w, h, car, game) {
  const k = Math.min(w, h) / (ISLAND * 2 + (game ? -60 : 10)), X = x => w / 2 + x * k, Y = z => h / 2 + z * k;
  if (game) { ctx.fillStyle = "#2f7a3a"; ctx.fillRect(0, 0, w, h); } else ctx.clearRect(0, 0, w, h);
  ctx.beginPath(); for (let i = 0; i < N; i += 4) ctx.lineTo(X(pts[i].x), Y(pts[i].z)); ctx.closePath();
  ctx.lineJoin = "round"; ctx.strokeStyle = game ? "#5a5f6b" : "#f4efe6"; ctx.lineWidth = game ? 7 : 4; ctx.stroke();
  for (const p of PLACES) { ctx.fillStyle = p.color; const s = game ? 3 : 7; ctx.fillRect(Math.round(X(p.zx) - s / 2), Math.round(Y(p.zz) - s / 2), s, s); }
  ctx.fillStyle = game ? "#ffffff" : "#e1263c"; const s = game ? 4 : 10;
  ctx.fillRect(Math.round(X(car.x) - s / 2), Math.round(Y(car.z) - s / 2), s, s);
}
