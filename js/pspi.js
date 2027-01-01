// The PSPi 6 as a 3D model, measured from photos of the real one.
// Everything is in millimetres with (0, 0, 0) in the middle: x = right, y = up, z = towards you.
import * as THREE from "three";

const W = 170, H = 74;                       // PSP-1000 size
const gloss = new THREE.MeshPhongMaterial({ color: "#16171c", shininess: 90, specular: "#6a6f7c" });
const matte = new THREE.MeshPhongMaterial({ color: "#1d1e23", shininess: 12, specular: "#33353c" });
const silver = new THREE.MeshPhongMaterial({ color: "#b9bcc2", shininess: 60, specular: "#ffffff" });
const button = new THREE.MeshPhongMaterial({ color: "#2a2c34", shininess: 110, specular: "#9aa0ae" });

/** The outline from the front. k scales it, so the same shape works for every layer. */
function outline(k = 1) {
  const s = new THREE.Shape(), p = (...n) => n.map(v => v * k);
  s.moveTo(...p(-53, 36.7)); s.lineTo(...p(53, 36.7));
  s.bezierCurveTo(...p(56.5, 36.5, 56.5, 31.5, 61, 31)); s.lineTo(...p(70, 30.8));
  s.bezierCurveTo(...p(81, 28, 85, 12, 85, 0)); s.bezierCurveTo(...p(85, -13, 82, -29.3, 75, -29.4));
  s.lineTo(...p(64.5, -29.6)); s.bezierCurveTo(...p(60, -30, 60, -36.7, 52, -36.7)); s.lineTo(...p(-52, -36.7));
  s.bezierCurveTo(...p(-60, -36.7, -60, -30, -64.5, -29.6)); s.lineTo(...p(-75, -29.4));
  s.bezierCurveTo(...p(-82, -29.3, -85, -13, -85, 0)); s.bezierCurveTo(...p(-85, 12, -81, 28, -70, 30.8));
  s.lineTo(...p(-61, 31)); s.bezierCurveTo(...p(-56.5, 31.5, -56.5, 36.5, -53, 36.7));
  return s;
}
/** A slab of that outline between two depths, with rounded edges. */
function slab(k, z0, z1, round, material) {
  const g = new THREE.ExtrudeGeometry(outline(k), { depth: z1 - z0 - round * 2, bevelEnabled: round > 0, bevelThickness: round, bevelSize: round, bevelOffset: -round, bevelSegments: 4, curveSegments: 14 });
  const m = new THREE.Mesh(g, material); m.position.z = z0 + round; m.castShadow = true; return m;
}
/** A flat face in the same outline, with a picture stretched across it. */
function face(k, map, uv) {
  const g = new THREE.ShapeGeometry(outline(k), 14), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) g.attributes.uv.setXY(i, ...uv(p.getX(i), p.getY(i)));
  return new THREE.Mesh(g, new THREE.MeshPhongMaterial({ map, shininess: 70, specular: "#3a3d46" }));
}

/** The printing on the front. Drawn at 12 pixels per millimetre. */
function frontPrint() {
  const S = 12, c = document.createElement("canvas"); c.width = W * S; c.height = H * S;
  const g = c.getContext("2d"), X = x => (x + W / 2) * S, Y = y => (H / 2 - y) * S;
  g.fillStyle = "#16171c"; g.fillRect(0, 0, c.width, c.height);
  // speaker mesh along the top edge
  for (let row = 0; row < 3; row++) for (let x = -51; x <= 51; x += 1.3) {
    g.fillStyle = "#4b4e58"; g.beginPath(); g.arc(X(x + (row % 2) * 0.65), Y(34.6 - row * 1.15), 5, 0, 7); g.fill();
    g.fillStyle = "#08090b"; g.beginPath(); g.arc(X(x + (row % 2) * 0.65), Y(34.5 - row * 1.15), 3.6, 0, 7); g.fill();
  }
  // rings around the two button groups
  g.strokeStyle = "#6d717c"; g.lineWidth = 5;
  for (const [x, y, r] of [[-66.9, 3.8, 12.4], [67, 5, 9.6]]) { g.beginPath(); g.arc(X(x), Y(y), r * S, 0, 7); g.stroke(); }
  const text = (t, x, y, mm, color = "#e9e9ec", font = "700", family = "'Segoe UI', Arial, sans-serif") => {
    g.fillStyle = color; g.font = `${font} ${mm * S}px ${family}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(t, X(x), Y(y));
  };
  text("SONY", 60, 28, 3.9, "#e9e9ec", "700", "Georgia, serif");
  text("POWER", 75, -12.9, 2, "#4fe0a0"); text("HOLD", 74.5, -21.2, 2); text("VOL", -31, -32.7, 2);
  // the PSP logo is just straight lines
  g.strokeStyle = "#d5d7dc"; g.lineWidth = 7; g.lineJoin = "miter";
  for (const pts of [[[-10.6, -34.2], [-10.6, -32], [-3.6, -32], [-3.6, -30.2], [-10.9, -30.2]], [[-3.2, -34], [0.6, -34], [0.6, -30.2], [4.4, -30.2]], [[5.6, -34.2], [5.6, -32], [12.6, -32], [12.6, -30.2], [5.3, -30.2]]]) {
    g.beginPath(); pts.forEach(([x, y]) => g.lineTo(X(x), Y(y))); g.stroke();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

/** A small picture for the top of a button. */
let sheet = null;                            // every label shares one big picture, so the graphics card can draw them all in one go
function cap(draw, w, h, px = 128) {
  const W = Math.ceil(px * w / h), GAP = 8; if (!sheet) { const canvas = document.createElement("canvas"); canvas.width = canvas.height = 1024; const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; sheet = { canvas, g: canvas.getContext("2d"), x: GAP, y: GAP, tall: 0, material: new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }) }; }
  const { canvas: { width: S }, g } = sheet; if (sheet.x + W + GAP > S) { sheet.x = GAP; sheet.y += sheet.tall + GAP; sheet.tall = 0; } const { x, y } = sheet; sheet.x += W + GAP; sheet.tall = Math.max(sheet.tall, px);
  g.save(); g.beginPath(); g.rect(x, y, W, px); g.clip(); g.strokeStyle = g.fillStyle = "#f0f0f3"; g.lineWidth = 8; g.lineJoin = "round"; g.textAlign = "center"; g.textBaseline = "middle"; g.translate(x + px * w / h / 2, y + px / 2); draw(g); g.restore();
  const shape = new THREE.PlaneGeometry(w, h), uv = shape.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, (x + uv.getX(i) * px * w / h) / S, 1 - (y + (1 - uv.getY(i)) * px) / S); if (y + px > S) console.warn("The PSPi label sheet is full"); return new THREE.Mesh(shape, sheet.material);
}

/**
 * The open back: shell, battery, boards, wires and SD card, each a separate solid piece.
 * Positions are pixels in images/pspi-back.jpg, so a piece lines up with its own bit of the photo,
 * which is then used as its top surface. Heights are in mm: 0 = the outside of the shell, minus = inside it.
 */
function buildBack() {
  const back = new THREE.Group(), PX = 8.42, FLOOR = -7.4;        // PX = photo pixels per mm
  const mm = ([x, y]) => new THREE.Vector2((x - 754) / PX, (375 - y) / PX);
  const photo = new THREE.TextureLoader().load(new URL("../images/pspi-back.jpg", import.meta.url).href); photo.colorSpace = THREE.SRGBColorSpace; photo.anisotropy = 8;
  const top = new THREE.MeshPhongMaterial({ map: photo, shininess: 20, specular: "#26282e" });
  const paint = (color, shininess = 20) => new THREE.MeshPhongMaterial({ color, shininess, specular: "#55585f" });
  const black = paint("#121316"), green = paint("#0b6f58"), blue = paint("#123f86"), metal = paint("#a9a69b", 60), white = paint("#ddd8c8");

  const solid = (shape, z0, z1, side, round = 0) => {
    const g = new THREE.ExtrudeGeometry(shape, { depth: z1 - z0 - round * 2, bevelEnabled: round > 0, bevelThickness: round, bevelSize: round, bevelOffset: -round, bevelSegments: 3, curveSegments: 14 });
    const p = g.attributes.position; for (let i = 0; i < p.count; i++) g.attributes.uv.setXY(i, (754 + p.getX(i) * PX) / 1500, 1 - (375 - p.getY(i) * PX) / 705);
    const m = new THREE.Mesh(g, [top, side]); m.position.z = z0 + round; m.castShadow = m.receiveShadow = true; back.add(m); return m;
  };
  const part = (points, ...rest) => solid(new THREE.Shape(points.map(mm)), ...rest);
  const box = (x0, y0, x1, y1, ...rest) => part([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], ...rest);
  const disc = (x, y, r, ...rest) => part(Array.from({ length: 20 }, (_, i) => [x + Math.cos(i * Math.PI / 10) * r, y + Math.sin(i * Math.PI / 10) * r]), ...rest);
  const wire = (points, r, color) => {
    const curve = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(...mm([x, y]).toArray(), z)));
    const m = new THREE.Mesh(new THREE.TubeGeometry(curve, 48, r, 8), paint(color, 50)); m.castShadow = true; back.add(m);
  };

  // shell, with the battery bay and the disc bay cut out of it
  const shell = outline(), bay = [[130, 150], [432, 150], [432, 92], [1066, 92], [1066, 660], [432, 660], [432, 618], [130, 618]];
  shell.holes.push(new THREE.Path(bay.reverse().map(mm)));   // a hole has to run the opposite way round to the outline
  solid(shell, -8, 0, matte, 1);
  const floor = new THREE.Mesh(new THREE.ShapeGeometry(outline(0.97)), black); floor.position.z = FLOOR; floor.receiveShadow = true; back.add(floor);

  // battery, its tape and the wires
  box(136, 160, 414, 608, FLOOR, -1.6, paint("#c79a1c", 50), 0.9);
  part([[118, 252], [446, 270], [444, 490], [122, 484]], -1.7, -1.1, black, 0.2);
  box(483, 172, 522, 238, FLOOR, -2, white);
  wire([[508, 190, -2], [512, 235, -1.2], [498, 320, -0.7], [484, 420, -0.7], [462, 520, -1.6], [428, 572, -1.6], [370, 588, -1], [292, 584, -1.2]], 0.8, "#d6322b");
  wire([[494, 196, -2], [488, 260, -1.8], [472, 350, -2.2], [456, 450, -2.6], [446, 540, -3.2], [420, 590, -2.4]], 0.7, "#17181b");
  wire([[490, 176, -2.2], [462, 205, -2.6], [458, 260, -3.4], [462, 340, -4.6]], 0.6, "#17181b");

  // lower layer: the edges of the main board, posts and a connector
  box(446, 180, 550, 280, FLOOR, -5, green); box(850, 588, 1040, 645, FLOOR, -5.4, green); box(490, 536, 850, 596, FLOOR, -5.6, black); box(578, 536, 664, 580, -5.6, -3.4, black);
  disc(954, 630, 23, -5.4, -2.6, black); disc(462, 570, 20, FLOOR, -3, black); disc(735, 640, 11, FLOOR, -3, metal); disc(471, 143, 15, FLOOR, -2.6, black);

  // the green board, with its screws, header pins and switch
  part([[554, 135], [1002, 135], [1021, 152], [1021, 288], [1038, 304], [1038, 520], [1024, 534], [502, 534], [489, 520], [489, 296], [502, 284], [554, 284]], -3.2, -1.6, green);
  for (const [x, y] of [[517, 509], [1013, 507]]) disc(x, y, 21, -1.6, -0.6, black, 0.2);
  const pins = new THREE.InstancedMesh(new THREE.ConeGeometry(0.75, 1.5, 10).rotateX(Math.PI / 2), paint("#c9ccd0", 90), 40), o = new THREE.Object3D();
  for (let i = 0; i < 40; i++) { const p = mm([557 + (i % 20) * 21.7, i < 20 ? 497 : 518]); o.position.set(p.x, p.y, -0.9); o.updateMatrix(); pins.setMatrixAt(i, o.matrix); }
  pins.castShadow = true; back.add(pins);
  box(784, 306, 842, 334, -1.6, -0.5, metal); box(803, 294, 824, 306, -1.6, -0.2, black); box(694, 412, 716, 425, -1.6, -1.1, white);

  // microSD socket, and the ribbon up to the full-size card slot, which sticks out of the top
  box(613, 258, 740, 380, -1.6, -0.2, metal, 0.15);
  box(638, 180, 728, 262, -0.2, 0.1, blue);
  box(656, 40, 726, 182, 0, 1, blue); box(528, 150, 657, 182, 0, 1, blue);
  box(666, 146, 707, 180, 1, 1.7, black);
  part([[502, 46], [546, 44], [546, 136], [506, 136]], 1.2, 2.2, paint("#c2185b", 40));
  part([[526, 44], [653, 42], [655, 160], [526, 164]], 0.6, 3.2, metal, 0.2);
  return back;
}

/** Builds the whole thing.`screen` is a 480 × 272 canvas texture you can draw on. */
export function buildPspi() {
  const pspi = new THREE.Group(), FRONT = 11.5, BACK = -11.5;
  const add = (mesh, x = 0, y = 0, z = 0) => { mesh.position.set(x, y, z); pspi.add(mesh); return mesh; };

  // three layers, like the real shell: glossy front, silver band, black back
  pspi.add(slab(1, 3.5, FRONT, 1.8, gloss), slab(1.008, -4, 4, 0.5, silver));
  const back = add(buildBack(), 0, 0, BACK); back.rotation.y = Math.PI;
  for (const [sx, sy] of [[1, 1], [-1, 1], [-1, -1]]) {           // the silver loops at the corners
    const curve = new THREE.CatmullRomCurve3([[54, 35], [64, 35], [71, 32.5], [76, 26]].map(([x, y]) => new THREE.Vector3(x * sx, y * sy, 0)));
    pspi.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 1.3, 8), silver));
  }
  add(face(0.975, frontPrint(), (x, y) => [(x + W / 2) / W, (y + H / 2) / H]), 0, 0, FRONT + 0.05);

  // screen, with a dark frame around it
  add(new THREE.Mesh(new THREE.PlaneGeometry(101, 58.6), new THREE.MeshBasicMaterial({ color: "#050506" })), 0, 2.2, FRONT + 0.12);
  const canvas = document.createElement("canvas"); canvas.width = 480; canvas.height = 272;
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 4;
  add(new THREE.Mesh(new THREE.PlaneGeometry(97.7, 55.4), new THREE.MeshBasicMaterial({ map: texture })), 0, 2.4, FRONT + 0.25);

  // d-pad: four keys that each point at the middle
  const key = new THREE.Shape([[-3.9, 4], [3.9, 4], [3.9, -1.4], [0, -4.6], [-3.9, -1.4]].map(([x, y]) => new THREE.Vector2(x, y)));
  const keyGeo = new THREE.ExtrudeGeometry(key, { depth: 1.2, bevelThickness: 0.5, bevelSize: 0.5, bevelSegments: 2 });
  for (let i = 0; i < 4; i++) {
    const k = new THREE.Group(); k.rotation.z = i * Math.PI / 2; add(k, -66.9 - Math.sin(k.rotation.z) * 7.4, 3.8 + Math.cos(k.rotation.z) * 7.4, FRONT);
    const m = new THREE.Mesh(keyGeo, button); m.castShadow = true;
    const arrow = cap(g => { g.beginPath(); g.moveTo(0, -30); g.lineTo(34, 22); g.lineTo(-34, 22); g.closePath(); g.stroke(); }, 4, 4); arrow.position.set(0, 0.8, 1.78); k.add(m, arrow);
  }

  // triangle, square, circle, cross
  const round = (r, h, x, y) => { const m = add(new THREE.Mesh(new THREE.CylinderGeometry(r * 0.93, r, h, 28), button), x, y, FRONT + h / 2); m.rotation.x = Math.PI / 2; m.castShadow = true; };
  const shapes = [
    [66.7, 14.8, g => { g.moveTo(0, -34); g.lineTo(34, 24); g.lineTo(-34, 24); g.closePath(); }],
    [57.3, 5, g => g.rect(-27, -27, 54, 54)],
    [76.7, 5, g => g.arc(0, 0, 32, 0, 7)],
    [67.3, -4.9, g => { g.moveTo(-28, -28); g.lineTo(28, 28); g.moveTo(28, -28); g.lineTo(-28, 28); }],
  ];
  for (const [x, y, draw] of shapes) { round(4.6, 2, x, y); add(cap(g => { g.beginPath(); draw(g); g.stroke(); }, 6.4, 6.4), x, y, FRONT + 2.06); }

  // analog nub
  const nub = add(new THREE.Mesh(new THREE.CylinderGeometry(5.4, 5.7, 2.4, 32), new THREE.MeshPhongMaterial({ color: "#8b8e95", shininess: 25 })), -68.3, -19.5, FRONT + 1.2); nub.rotation.x = Math.PI / 2; nub.castShadow = true;
  add(cap(g => { g.beginPath(); g.arc(0, 0, 62, 0, 7); g.clip(); g.fillStyle = "#5e6168"; for (let x = -64; x < 64; x += 9) for (let y = -64; y < 64; y += 9) g.fillRect(x, y, 5, 5); }, 10, 10), -68.3, -19.5, FRONT + 2.46);

  // the row along the bottom
  for (const [x, w, label] of [[-50.5, 9, "HOME"], [-37, 5.4, "−"], [-25, 5.4, "+"], [19.6, 5.4, "▢"], [27.6, 5.4, "♪"], [39, 9.4, "SELECT"], [50, 9.4, "START"]]) {
    const m = add(new THREE.Mesh(new THREE.CapsuleGeometry(2.1, w - 4.2, 6, 14), button), x, -32.5, FRONT); m.rotation.z = Math.PI / 2; m.scale.z = 0.5;
    add(cap(g => { g.font = `700 ${label.length > 1 ? 62 : 110}px 'Segoe UI', sans-serif`; g.fillText(label, 0, 4); }, w, 3.4), x, -32.5, FRONT + 1.15);
  }

  // status lights
  for (const [x, y, color] of [[81.6, -12.9, "#3dff7c"], [-79, -22.6, "#3dff7c"], [-81.2, -14.6, "#5b4a2a"]]) add(new THREE.Mesh(new THREE.CircleGeometry(0.7, 12), new THREE.MeshBasicMaterial({ color })), x, y, FRONT + 0.15);

  return { pspi, screen: { canvas, ctx: canvas.getContext("2d"), texture } };
}

/** What the screen shows: rows of [name, value] over the menu colours of the real one. */
export function drawPspiScreen({ ctx: g, texture }, title, rows) {
  const sky = g.createLinearGradient(60, 0, 0, 272); sky.addColorStop(0, "#3f46b8"); sky.addColorStop(0.45, "#a8497f"); sky.addColorStop(1, "#ee5a2a");
  g.fillStyle = sky; g.fillRect(0, 0, 480, 272);
  g.fillStyle = "rgba(255,150,70,.22)"; g.beginPath(); g.moveTo(0, 190); g.bezierCurveTo(160, 120, 300, 120, 480, 150); g.lineTo(480, 272); g.lineTo(0, 272); g.fill();
  g.textBaseline = "middle"; g.fillStyle = "#fff"; g.textAlign = "left"; g.font = "700 26px 'Segoe UI', sans-serif"; g.fillText(title, 24, 32);
  rows.forEach(([name, value], i) => {
    const y = 96 + i * 62; g.textAlign = "left"; g.font = "600 32px 'Segoe UI', sans-serif"; g.fillText(name, 34, y);
    g.textAlign = "right"; g.font = "700 44px 'Segoe UI', sans-serif"; g.fillText(value, 448, y);
  });
  texture.needsUpdate = true;
}
