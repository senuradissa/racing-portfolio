// The easter eggs themselves. Each one is a function that builds its parts once and returns:
//   group: what gets added to the world.  begin(info): start again from the top.  end(): put everything back.
//   update(t, dt, k, info, see): t = seconds since it started, k = 1 normally and falls to 0 when you drive off. see() counts it as found. Return true when it's over.
//   parked: true if it only makes sense while you're standing still.
import * as THREE from "three";
import { bright, softDot } from "./look.js";
import { groundHeight } from "./height.js";
import { changesOften } from "./build.js";
import { outsideTrack } from "./walls.js";
import { pts, wrap, HALF, N, LOOP, START, FINISH, LENGTH } from "./track.js";
import { PLACES } from "./projects.js";

const TAU = Math.PI * 2, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ramp = (t, a, b) => { const k = clamp((t - a) / (b - a)); return k * k * (3 - 2 * k); };
const DOT = softDot([[0, 1], [0.3, 0.5], [0.65, 0.12], [1, 0]]), glowing = (color, e) => new THREE.MeshBasicMaterial({ color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide, ...e });
const sprite = (color, size) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: DOT, color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); s.scale.setScalar(size); return s; };
const canvas = (w, h, draw) => { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
/** A spot next to a project, given as left, up and forwards from its middle (forwards is where you park). */
const beside = (p, x, y, z, out = V()) => out.set(p.x + Math.cos(p.a) * x + Math.sin(p.a) * z, groundHeight(p.x, p.z) + y, p.z - Math.sin(p.a) * x + Math.cos(p.a) * z);
/** A flat sheet that follows the ground, so it never sinks into a hill. */
function groundSheet(size, material, n = 14) {
  const g = new THREE.PlaneGeometry(size, size, n, n).rotateX(-Math.PI / 2), flat = g.attributes.position.array.slice(), mesh = new THREE.Mesh(g, material); mesh.frustumCulled = false;
  mesh.lay = (x, z, up = 0.09) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setXYZ(i, x + flat[i * 3], groundHeight(x + flat[i * 3], z + flat[i * 3 + 2]) + up, z + flat[i * 3 + 2]); p.needsUpdate = true; }; return mesh;
}
/** Moves the camera part of the way from where it is to another view. w: 0 = not at all, 1 = all the way. */
const turn = new THREE.Quaternion(), helper = new THREE.PerspectiveCamera();
function blend(camera, from, at, w) { if (w <= 0) return; helper.position.copy(from); helper.lookAt(at); turn.copy(helper.quaternion); camera.position.lerp(from, w); camera.quaternion.slerp(turn, w); }
/** A power cut: unsteady for a moment, then out. With reduced motion it fades instead of flickering. */
const failing = (t, a, b, calm) => t < a ? 1 : t > b ? 0 : calm ? 1 - ramp(t, a, b) : Math.sin(t * 31) + Math.sin(t * 47.3) + Math.sin(t * 13.1) > (t - a) / (b - a) * 3 - 1.4 ? 1 - 0.5 * (t - a) / (b - a) : 0.08;

// ---------- the UFO: wait too long and it takes you ----------
export function ufo(kit) {
  const group = new THREE.Group(), ship = new THREE.Group(), metal = new THREE.MeshStandardMaterial({ color: "#98a2b4", metalness: 0.75, roughness: 0.28, envMapIntensity: 1.6, side: THREE.DoubleSide }), MINT = bright("#6dffc4", 1.8);
  ship.add(new THREE.Mesh(new THREE.LatheGeometry([[0, -0.95], [1.9, -0.95], [2.3, -0.8], [3.6, -0.55], [5.9, -0.05], [6.15, 0.1], [5.7, 0.35], [3.4, 0.95], [2.7, 1.25], [2.5, 1.3]].map(p => new THREE.Vector2(...p)), 48), metal));
  const pilot = new THREE.Group(), skin = new THREE.MeshLambertMaterial({ color: "#7fd08a", emissive: "#1c4a2a" }), ink = new THREE.MeshBasicMaterial({ color: "#07100b" }); pilot.add(new THREE.Mesh(new THREE.SphereGeometry(0.72, 18, 14).scale(1, 1.15, 0.95), skin)); for (const s of [1, -1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.27, 12, 10).scale(0.75, 1.25, 0.5), ink); e.position.set(s * 0.3, -0.02, 0.58); e.rotation.z = s * -0.45; pilot.add(e); } pilot.position.y = 2.15; ship.add(pilot);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(2.5, 28, 14, 0, TAU, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: "#9fffe0", transparent: true, opacity: 0.24, roughness: 0.05, metalness: 0.2, depthWrite: false })); dome.position.y = 1.25; ship.add(dome);
  const COUNT = 16, lamps = changesOften(new THREE.InstancedMesh(new THREE.SphereGeometry(0.26, 10, 8), new THREE.MeshBasicMaterial({ fog: false }), COUNT)), m = new THREE.Matrix4(), c = new THREE.Color(); for (let i = 0; i < COUNT; i++) { m.makeTranslation(Math.cos(i / COUNT * TAU) * 5.15, -0.28, Math.sin(i / COUNT * TAU) * 5.15); lamps.setMatrixAt(i, m); lamps.setColorAt(i, MINT); } lamps.frustumCulled = false; ship.add(lamps);
  const eye = new THREE.Mesh(new THREE.CircleGeometry(1.85, 28).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: MINT, fog: false })); eye.position.y = -0.97; ship.add(eye); const halo = sprite("#49c99a", 17); ship.add(halo);
  const fade = canvas(4, 128, (g, w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, "#fff"); q.addColorStop(0.7, "#777"); q.addColorStop(1, "#1a1a1a"); g.fillStyle = q; g.fillRect(0, 0, w, h); }), beam = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 4.4, 1, 32, 1, true).translate(0, -0.5, 0), glowing("#3fbf8f", { map: fade, opacity: 0.5 })); beam.position.y = -0.95; ship.add(beam);
  const pool = groundSheet(15, glowing("#3fd6a0", { map: DOT, opacity: 0.6 })); group.add(ship, pool); ship.traverse(o => { o.frustumCulled = false; });
  const home = V(), far = V(), pos = V(), eyeAt = V(), aim = V(), last = V(); let state = "", since = 0, fall = 0, w = 0, side = 1, wob = 0;
  const show = {
    group, parked: true, own: true, lift: 0, spin: 0, held: false, parts: { ship, beam, lamps, pilot, pool, COUNT, MINT },
    begin({ s }) {
      state = "coming"; since = fall = w = wob = 0; Object.assign(show, { lift: 0, spin: 0, held: false }); home.set(s.x, s.y, s.z); side = Math.random() < 0.5 ? 1 : -1; far.set(s.x + Math.sin(s.h + side * 0.7) * 210, s.y + 62, s.z + Math.cos(s.h + side * 0.7) * 210); ship.position.copy(far); pool.visible = false; ship.visible = true; ship.scale.setScalar(1);
      let best = Infinity; for (const a of [0, 0.35, -0.35, 0.75, -0.75, 1.3, -1.3, 2.2, -2.2, Math.PI]) { const x = s.x - Math.sin(s.h + a) * 21, z = s.z - Math.cos(s.h + a) * 21, out = Math.max(outsideTrack(x, z), -1.5) + Math.abs(a) * 0.3; if (out < best - 0.01) { best = out; eyeAt.set(x, Math.max(groundHeight(x, z) + 2.1, s.y + 1.7), z); } }      // a low spot inside the barriers to watch from
    },
    update(t, dt, k, info, see) {
      const { s } = info, gone = Math.hypot(s.x - home.x, s.z - home.z); since += dt; const go = name => { state = name; since = 0; last.copy(ship.position); };
      if (state === "coming" || state === "lifting") {
        if (gone > 45) { show.lift = 0; go("leaving"); }                                                                  // jumped to another project
        else if (state === "coming" && (info.go || gone > 3)) { if (t > 8) { kit.say("It lost interest", 1500); see(); } go("leaving"); }
        else if (state === "lifting" && info.go && show.lift < 10.5) { kit.say("Got away!", 1700); kit.sound("blip", 300, 0.5, 0.12, "sawtooth", 90); see(); go("dropping"); }
      }
      if (state === "coming") {
        kit.world.streetLamps.dim(t < 7 ? Math.max(0.12, failing(t, 0.6, 7, kit.calm.matches)) : 0.12); const e = ramp(t, 2.5, 10); pos.set(home.x, home.y + 17, home.z); ship.position.lerpVectors(far, pos, e); ship.position.x += Math.sin(t * 1.1) * 26 * (1 - e) * e * 3; ship.position.z += Math.cos(t * 0.9) * 26 * (1 - e) * e * 3; ship.position.y += Math.sin(t * 1.7) * 0.5;
        w = kit.calm.matches ? +(t > 7.5) : ramp(t, 6.5, 9); if (t > 11) go("lifting");
      } else if (state === "lifting") {
        show.lift = 14 * clamp(since / 5.2) ** 2.2; wob = Math.min(1, show.lift / 3); show.spin += dt * 0.9 * wob; show.held = show.lift >= 10.5; ship.position.y = home.y + 17 + Math.sin(t * 1.7) * 0.4; w = 1;
        if (since > 5.2) { kit.fade(clamp((since - 5.2) / 0.5)); if (since > 6) { see(); kit.takeTo(LOOP ? (s.near.i + Math.round(N * (0.25 + Math.random() * 0.5))) % N : Math.round(START + 80 + Math.random() * 0.7 * (FINISH - START))); show.lift = 6; show.spin = 0; fall = 0; w = 0; go("put back"); } }
      } else if (state === "put back") {
        if (since < 0.08) { home.set(s.x, s.y, s.z); ship.position.set(s.x + Math.sin(s.h) * 26, s.y + 20, s.z + Math.cos(s.h) * 26); last.copy(ship.position); } kit.fade(1 - clamp((since - 0.25) / 0.9)); if (since > 0.5 && show.lift > 0) { fall += 22 * dt; show.lift = Math.max(0, show.lift - fall * dt); if (!show.lift) { kit.sound("bottom", kit.car(), 0.8); show.held = false; kit.say("Where did it drop you?", 2400); } }
        if (since > 1.6) go("leaving");
      } else if (state === "dropping") { fall += 24 * dt; show.lift = Math.max(0, show.lift - fall * dt); show.spin += (Math.round(show.spin / TAU) * TAU - show.spin) * Math.min(1, dt * 7); w = Math.max(0, w - dt * 1.6); if (!show.lift) { show.spin = 0; kit.sound("bottom", kit.car(), 1); go("leaving"); } }
      if (state === "leaving") { show.held = false; w = Math.max(0, w - dt * 1.6); show.spin = 0; const e = Math.min(since / 2.6, 1) ** 3; ship.position.set(last.x + Math.sin(s.h + side) * 260 * e, last.y + 3 * Math.min(1, since * 2) + 170 * e, last.z + Math.cos(s.h + side) * 260 * e); kit.world.streetLamps.dim(clamp(0.12 + since / 1.5)); }
      const hover = state === "lifting" ? 1 : state === "coming" ? ramp(t, 9.5, 11) : 0, power = state === "coming" ? ramp(t, 3, 4.5) : state === "lifting" ? 1 : state === "put back" ? 0.25 : Math.max(0, 0.6 - since);
      ship.rotation.set(state === "coming" ? Math.sin(t * 1.3) * 0.34 * (1 - hover) : 0, t * 0.5, state === "coming" ? Math.cos(t * 1.7) * 0.34 * (1 - hover) : 0); pilot.lookAt(kit.camera.position.x, ship.position.y + 1, kit.camera.position.z); beam.visible = power > 0.02; beam.material.opacity = 0.5 * power; beam.scale.set(1, Math.max(1, ship.position.y - 0.9 - groundHeight(ship.position.x, ship.position.z)), 1);
      for (let i = 0; i < COUNT; i++) lamps.setColorAt(i, c.copy(MINT).multiplyScalar(0.18 + 0.82 * Math.max(0, Math.cos(i / COUNT * TAU * 2 - t * 5)) ** 2)); lamps.instanceColor.needsUpdate = true;
      pool.visible = hover > 0 && state !== "put back"; if (pool.visible && !pool.laid) { pool.lay(home.x, home.z); pool.laid = true; } pool.material.opacity = 0.6 * hover * power; const near = clamp(1 - ship.position.distanceTo(kit.camera.position) / 190); kit.sound("hum", "ufo", 0.17 * near * (state === "leaving" ? Math.max(0, 1 - since / 2) : 1), 92 + 26 * clamp(show.lift / 14) + (state === "leaving" ? since * 60 : 0)); show.glow = hover * power;
      return state === "leaving" && since > 2.7;
    },
    film(camera) { aim.set(home.x, home.y + 8 + show.lift * 0.2, home.z); blend(camera, eyeAt, aim, w); },
    light(light) { if (!(show.glow > 0.02)) { light.color.set("#fff"); return; } light.color.set("#58ffbe"); light.position.set(home.x, home.y + Math.max(7, show.lift + 4), home.z); light.intensity = 95 * show.glow; },
    end() { pool.laid = false; Object.assign(show, { lift: 0, spin: 0, held: false, glow: 0 }); kit.fade(0); kit.world.streetLamps.dim(1); kit.sound("hum", "ufo", 0, 92); kit.spotlight.color.set("#fff"); },
  };
  return show;
}

// ---------- the snowplow robot: it snows, and the robot clears a path round your car ----------
export function snowplow(kit) {
  const p = PLACES.find(q => q.id === "snowplow"), group = new THREE.Group(), FLAKES = 800, LUMPS = 260, R = 5.7, SIZE = 0.42, WIDE = 40, TALL = 15;
  const sky = new Float32Array(FLAKES * 3), rnd = Float32Array.from({ length: FLAKES * 3 }, Math.random), flakes = new THREE.Points(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(sky, 3).setUsage(THREE.DynamicDrawUsage)), new THREE.PointsMaterial({ map: DOT, color: "#eef4ff", size: 0.34, transparent: true, depthWrite: false })); flakes.frustumCulled = false;
  const sheet = groundSheet(24, new THREE.MeshBasicMaterial({ map: softDot([[0, 1], [0.55, 0.95], [0.8, 0.5], [1, 0]]), color: "#a9b9d6", transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), 20);
  const snow = changesOften(new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.62, 1).scale(1, 0.4, 1), new THREE.MeshLambertMaterial({ color: "#dbe8ff" }), LUMPS)); snow.frustumCulled = false; snow.castShadow = snow.receiveShadow = false; const lumps = Array.from({ length: LUMPS }, (_, i) => ({ a: i * 2.39996, r: 3.7 + 5.2 * Math.sqrt((i + 0.5) / LUMPS), size: 0.6 + Math.random() * 0.8, out: 0 }));
  const bot = kit.world.plow.bot.clone(); bot.scale.setScalar(SIZE); const wheels = bot.children.filter(o => o.isGroup), lamp = bot.children.find(o => o.isMesh && o.geometry.type === "SphereGeometry"); if (lamp) lamp.material = new THREE.MeshBasicMaterial({ color: bright("#3dff7c", 2.4) }); group.add(flakes, sheet, snow, bot);
  const o = new THREE.Object3D(), c = V(), from = V(), at = V(), was = V(); let a0 = 0, beeped = 0, rolled = 0;
  return {
    group, parked: true,
    begin({ s }) { c.set(s.x, s.y, s.z); beside(p, 4, 0.4, 7, from); a0 = Math.atan2(from.x - c.x, from.z - c.z); was.copy(from); beeped = rolled = 0; for (const l of lumps) l.out = 0; sheet.lay(c.x, c.z); bot.position.copy(from); bot.rotation.set(0, -a0 + Math.PI / 2, 0); },
    update(t, dt, k, info, see) {
      const grow = ramp(t, 0.5, 6.5) * k, over = ramp(t, 21, 24), fade = k * (1 - over);
      flakes.material.opacity = 0.9 * ramp(t, 0, 2) * fade; for (let i = 0; i < FLAKES; i++) { const j = i * 3; sky[j] = c.x + (rnd[j] - 0.5) * WIDE + Math.sin(t * 0.8 + i) * 0.7; sky[j + 1] = c.y + TALL - (rnd[j + 1] * TALL + t * (2 + rnd[j + 2] * 1.3)) % TALL; sky[j + 2] = c.z + (rnd[j + 2] - 0.5) * WIDE + Math.cos(t * 0.6 + i) * 0.7; } flakes.geometry.attributes.position.needsUpdate = true; sheet.material.opacity = 0.62 * grow * (1 - over);
      // the robot: off its table, twice round the car, and back home
      const round = clamp((t - 8) / 9) * TAU * 2, ring = (a, out) => at.set(c.x + Math.sin(a) * out, 0, c.z + Math.cos(a) * out); if (t < 8) { ring(a0, R); at.lerpVectors(from, at, ramp(t, 4.5, 8)); } else if (t < 17) ring(a0 + round, R); else { ring(a0, R); at.lerp(from, ramp(t, 17.3, 21)); }
      at.y = Math.max(groundHeight(at.x, at.z), t < 6 || t > 19.5 ? 0 : -99) + 0.02; if (t < 5.4 || t > 20) at.y = Math.max(at.y, from.y); bot.visible = fade > 0.02; const dx = at.x - was.x, dz = at.z - was.z, went = Math.hypot(dx, dz); if (went > 0.002) { const want = Math.atan2(-dz, dx), d = Math.atan2(Math.sin(want - bot.rotation.y), Math.cos(want - bot.rotation.y)); bot.rotation.y += d * Math.min(1, dt * 7); } rolled += went; was.copy(at); bot.position.copy(at); bot.scale.setScalar(SIZE * (0.4 + 0.6 * ramp(t, 4, 5)) * Math.max(0.001, fade)); for (const w of wheels) w.rotation.z = -rolled / (0.95 * SIZE);
      lumps.forEach((l, i) => { if (t > 8 && t < 17 && Math.abs(l.r - R) < 1.75) { const d = Math.atan2(Math.sin(l.a - a0 - round - 0.25), Math.cos(l.a - a0 - round - 0.25)); if (Math.abs(d) < 0.16) l.out = Math.min(1, l.out + dt * 6); } const r = l.r + (l.r > R ? 1.9 : -1.4 * 0) * l.out + (l.r <= R ? 3.6 * l.out : 0), x = c.x + Math.sin(l.a) * r, z = c.z + Math.cos(l.a) * r, size = Math.max(0.001, l.size * grow * (1 - over)); o.position.set(x, groundHeight(x, z) + 0.06 + l.out * 0.16, z); o.rotation.y = i; o.scale.setScalar(size); o.updateMatrix(); snow.setMatrixAt(i, o.matrix); }); snow.instanceMatrix.needsUpdate = true;
      if (lamp) lamp.visible = t % 0.8 < 0.5; if (t > 4.3 && beeped < 1 || t > 17 && beeped < 2 || t > 17.25 && beeped < 3) { beeped++; kit.sound("blip", beeped > 1 ? 1180 : 880, 0.14, 0.07, "square"); } kit.world.plow.bot.visible = t < 4 || t > 20.9 || k < 0.05; if (t > 12) see(); return t > 24;
    },
    end() { kit.world.plow.bot.visible = true; },
  };
}

// ---------- Nightwatch: a power cut, then somebody walks home and the lamps come back street by street ----------
export function nightwatch(kit) {
  const { city, streetLamps } = kit.world, base = city.windows[0].color.clone(); let lit = 0, rows = 0;
  return {
    group: new THREE.Group(), parked: true, begin() { lit = rows = 0; kit.sound("blip", 420, 1.5, 0.16, "sawtooth", 38); },
    update(t, dt, k, info, see) {
      const off = failing(t, 0.2, 1.6, kit.calm.matches), walk = (t - 4.2) / 8; streetLamps.dim(Math.max(t < 12.6 ? off : ramp(t, 12.6, 13.4), 1 - k)); city.walk = t < 0.9 ? null : t < 4.2 ? -1 : Math.min(1, walk);
      city.windows.forEach((m, i) => { const back = ramp(t, 11 - i * 2.4, 11.4 - i * 2.4); m.color.copy(base).multiplyScalar(Math.max(0.02, off, back * (1 + 1.2 * ramp(t, 13, 13.4) * (1 - ramp(t, 14, 16))))); }); const n = Math.floor(clamp(walk) * 15); if (n > lit) { lit = n; kit.sound("blip", 620 + n * 42, 0.12, 0.05, "triangle"); } if (t > 12.7 && !rows) { rows = 1; kit.sound("blip", 60, 1, 0.14, "sawtooth", 120); }
      if (t > 11) see(); return t > 16 || k < 0.05;
    },
    end() { streetLamps.dim(1); city.walk = null; for (const m of city.windows) m.color.copy(base); },
  };
}

// ---------- Ecolo-AV: the car wakes up, scans yours, and says hi ----------
export function ecolo(kit) {
  const p = PLACES.find(q => q.id === "ecolo"), group = new THREE.Group(), { car, turn: rest } = kit.world.ecolo, MOST = 2600, pos = new Float32Array(MOST * 3), col = new Float32Array(MOST * 3), along = new Float32Array(MOST), cloud = new THREE.BufferGeometry(); cloud.setAttribute("position", new THREE.BufferAttribute(pos, 3)); cloud.setAttribute("color", new THREE.BufferAttribute(col, 3).setUsage(THREE.DynamicDrawUsage));
  const dots = new THREE.Points(cloud, new THREE.PointsMaterial({ size: 0.085, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, fog: false })), fan = new THREE.Mesh(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(new Float32Array(9), 3).setUsage(THREE.DynamicDrawUsage)), glowing("#2f8fd8", { opacity: 0.2 })); dots.frustumCulled = fan.frustumCulled = false;
  const eyes = [1, -1].map(() => sprite(bright("#fff0cc", 1.5), 2.1)); group.add(dots, fan, ...eyes); const a = V(), b = V(), head = V(); let honks = 0, facing = 0, ping = 0;
  return {
    group, parked: true,
    begin({ s }) {
      honks = ping = 0; const model = kit.model(); model.updateMatrixWorld(true); const parts = []; let total = 0; model.traverse(o => { if (o.isMesh && o.visible && !o.isInstancedMesh && !o.material.transparent) { const n = o.geometry.attributes.position.count; parts.push([o, n]); total += n; } }); const fx = Math.sin(s.h), fz = Math.cos(s.h);
      for (let i = 0; i < MOST; i++) { let n = Math.floor(Math.random() * total), q = 0; while (n >= parts[q][1]) n -= parts[q++][1]; a.fromBufferAttribute(parts[q][0].geometry.attributes.position, n).applyMatrix4(parts[q][0].matrixWorld).toArray(pos, i * 3); along[i] = (a.x - s.x) * fx + (a.z - s.z) * fz; } cloud.attributes.position.needsUpdate = true;      // a real scan: these are points on the car you're driving
      beside(p, -1.9, 0, -0.9, a); facing = Math.atan2(s.x - a.x, s.z - a.z) - p.a - Math.PI / 2; facing = rest + Math.atan2(Math.sin(facing - rest), Math.cos(facing - rest));
    },
    update(t, dt, k, info, see) {
      const { s } = info, face = ramp(t, 0.4, 2.6) * (1 - ramp(t, 14, 16.5)) * k; car.rotation.y = rest + (facing - rest) * face; car.rotation.z = Math.sin(t * 11) * 0.035 * ramp(t, 11, 11.2) * (1 - ramp(t, 11.4, 13)) * k; car.updateMatrixWorld(true);
      const on = t < 2.2 ? 0 : t > 11 && t < 12.6 ? +((t - 11) % 0.55 < 0.3) : 1 - ramp(t, 14, 15); eyes.forEach((e, i) => { e.position.set(1.8, 0.66, i ? -0.33 : 0.33).applyMatrix4(car.matrixWorld); e.material.opacity = (kit.calm.matches && t > 11 && t < 12.6 ? 0.8 : on) * k; });
      const scanning = t > 3.2 && t < 10, pass = (t - 3.2) / 3.4 % 2, sweep = (pass > 1 ? 2 - pass : pass) * 6.4 - 3.2, first = t < 6.6; for (let i = 0; i < MOST; i++) { const seen = !first || along[i] < sweep, hot = scanning ? Math.exp(-(((along[i] - sweep) / 0.16) ** 2)) : 0, dim = seen && t > 3.2 ? 0.34 * (1 - ramp(t, 12.5, 14.5)) : 0; col[i * 3] = (dim * 0.25 + hot * 1.6) * k; col[i * 3 + 1] = (dim * 0.85 + hot * 0.9) * k; col[i * 3 + 2] = (dim * 1.5 + hot * 0.5) * k; } cloud.attributes.color.needsUpdate = true;
      fan.visible = scanning && k > 0.3; if (fan.visible) { head.set(0.49, 1.515, 0).applyMatrix4(car.matrixWorld); const fx = Math.sin(s.h), fz = Math.cos(s.h); a.set(s.x + fx * sweep + fz * 1.5, s.y + 0.1, s.z + fz * sweep - fx * 1.5); b.set(s.x + fx * sweep - fz * 1.5, s.y + 1.7, s.z + fz * sweep + fx * 1.5); const q = fan.geometry.attributes.position; q.setXYZ(0, head.x, head.y, head.z); q.setXYZ(1, a.x, a.y, a.z); q.setXYZ(2, b.x, b.y, b.z); q.needsUpdate = true; }
      if (scanning && t > 3.2 + ping * 0.85) { ping++; kit.sound("blip", 1500, 0.05, 0.035, "sine", 1900); } if (t > 11 + honks * 0.32 && honks < 2) { honks++; for (const hz of [415, 523]) kit.sound("blip", hz, 0.17, 0.075, "square"); } if (t > 11.5) see(); return t > 16.6;
    },
    end() { car.rotation.set(0, rest, 0); },
  };
}

// ---------- Follow the Bill: papers blow out of Parliament, and one lands on your bonnet ----------
export function bill(kit) {
  const p = PLACES.find(q => q.id === "bill"), group = new THREE.Group(), print = canvas(360, 470, (g, w, h) => { g.fillStyle = "#f6f1e4"; g.fillRect(0, 0, w, h); g.fillStyle = "#1f7a4d"; g.fillRect(0, 0, w, 16); g.fillStyle = "#14161c"; g.textAlign = "center"; g.font = "700 50px Georgia, serif"; g.fillText("BILL C-VROOM", w / 2, 84, w - 30); g.font = "italic 23px Georgia, serif"; g.fillText("An Act respecting", w / 2, 128); g.fillText("very nicely parked cars", w / 2, 156); g.fillStyle = "#1f7a4d"; g.fillRect(40, 182, w - 80, 4); g.font = "800 34px 'Segoe UI', sans-serif"; g.fillText("In plain words:", w / 2, 236); g.fillStyle = "#14161c"; g.font = "800 62px 'Segoe UI', sans-serif"; g.fillText("Nice car.", w / 2, 318); g.font = "600 27px 'Segoe UI', sans-serif"; g.fillText("Passed unanimously", w / 2, 390); g.strokeStyle = "#d8233a"; g.lineWidth = 5; g.strokeRect(58, 356, w - 116, 50); });
  const material = new THREE.MeshBasicMaterial({ map: print, color: "#cfcabd", side: THREE.DoubleSide }), sheets = Array.from({ length: 9 }, (_, i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.5), material); group.add(m); return { m, a: i * 2.4, r: 3 + i % 4 * 1.7, up: i % 5 }; }), ray = new THREE.Raycaster(), from = V(), to = V(), mid = V(), eyeAt = V(), up = V(), x = V(), y = V(), z = V(), lying = new THREE.Quaternion(), basis = new THREE.Matrix4(); let w = 0, bong = 0, landed = false, fx = 0, fz = 1;
  return {
    group, parked: true, parts: { material },
    begin({ s }) {
      w = bong = 0; landed = false; ray.camera = kit.camera; beside(p, 0, 11, -1, from); fx = Math.sin(s.h); fz = Math.cos(s.h); const model = kit.model(); model.updateMatrixWorld(true); to.set(s.x + fx * 1.55, s.y + 1.1, s.z + fz * 1.55); up.set(0, 1, 0);
      for (const out of [1.75, 1.55, 1.3, 1]) { ray.set(V(s.x + fx * out, s.y + 6, s.z + fz * out), V(0, -1, 0)); const hit = ray.intersectObject(model, true).find(h => h.object.isMesh && h.object.visible && !h.object.material.transparent && h.face); if (!hit || hit.point.y < s.y + 0.45) continue; const n = hit.face.normal.clone().transformDirection(hit.object.matrixWorld); if (n.y < 0) n.negate(); if (n.y < 0.75) continue; to.copy(hit.point).addScaledVector(n, 0.07); up.copy(n); break; }
      y.set(-fx, 0, -fz).addScaledVector(up, fx * up.x + fz * up.z).normalize(); z.copy(up); x.crossVectors(y, z).normalize(); basis.makeBasis(x, y, z); lying.setFromRotationMatrix(basis); mid.set((from.x + to.x) / 2 + fz * 7, s.y + 13, (from.z + to.z) / 2 - fx * 7); eyeAt.set(s.x + fx * 5.6 + fz * 1.3, s.y + 3.9, s.z + fz * 5.6 - fx * 1.3);
    },
    update(t, dt, k, info, see) {
      const gone = Math.max(t > 19 ? t - 19 : 0, (1 - k) * 2), q = clamp((t - 1) / 7), e = q * q * (3 - 2 * q); w = (kit.calm.matches ? +(t > 7 && t < 15) : ramp(t, 6.2, 8.4) * (1 - ramp(t, 14.5, 16.5))) * k;
      sheets.forEach(({ m, a, r, up: high }, i) => { m.visible = t > 1 + i * 0.12; if (!i) { m.position.copy(from).multiplyScalar((1 - e) ** 2).addScaledVector(mid, 2 * e * (1 - e)).addScaledVector(to, e * e); const flap = 1 - ramp(q, 0.8, 1); m.quaternion.copy(lying); if (flap > 0) { m.rotateX(Math.sin(t * 4.2) * 0.9 * flap); m.rotateY(Math.sin(t * 2.9) * 1.1 * flap); m.position.y += Math.sin(t * 3.1) * 0.5 * flap; } else if (gone > 0) { m.position.y += gone * 3.4; m.position.x -= fx * gone * 5; m.position.z -= fz * gone * 5; m.rotateX(gone * 5); } } else { const u = Math.max(0, t - 1 - i * 0.12), far = Math.min(1, u / 9); m.position.set(from.x + (to.x - from.x) * far * 0.9 + Math.cos(a + u * 0.8) * r * Math.min(1, u), from.y + 1.6 * Math.min(u, 2) + high - u * 1.25 + Math.sin(u * 2 + i) * 0.6, from.z + (to.z - from.z) * far * 0.9 + Math.sin(a + u * 0.8) * r * Math.min(1, u)); m.rotation.set(u * 1.9 + i, u * 1.3 + a, u * 0.7); const low = groundHeight(m.position.x, m.position.z) + 0.1; if (m.position.y < low) { m.visible = false; } } });
      if (bong < 3 && t > 0.1 + bong * 1.5) { bong++; kit.sound("blip", 196, 2.4, 0.13, "sine", 194); kit.sound("blip", 523, 1.1, 0.03, "sine", 521); } if (q === 1 && !landed) { landed = true; kit.sound("blip", 240, 0.06, 0.1, "triangle", 120); see(); } return t > 20.6;
    },
    film(camera) { blend(camera, eyeAt, to, w); }, end() { w = 0; },
  };
}

// ---------- the Home Hub: nobody's home. So who's that in the window? ----------
export function hub(kit) {
  const p = PLACES.find(q => q.id === "hub"), group = new THREE.Group(), figure = dark => canvas(256, 512, (g, w, h) => {
    g.filter = "blur(5px)"; const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, dark ? "rgba(4,6,12,1)" : "rgba(214,232,255,.95)"); q.addColorStop(0.6, dark ? "rgba(4,6,12,1)" : "rgba(170,205,255,.6)"); q.addColorStop(1, dark ? "rgba(4,6,12,1)" : "rgba(150,190,255,0)"); g.fillStyle = q; g.beginPath(); g.ellipse(w / 2, 92, 46, 58, 0, 0, 7); g.fill();
    g.beginPath(); g.moveTo(98, 120); g.bezierCurveTo(50, 170, 48, 300, 36, h); g.lineTo(w - 36, h); g.bezierCurveTo(w - 48, 300, w - 50, 170, w - 98, 120); g.fill(); g.filter = "blur(3px)"; if (!dark) { g.globalCompositeOperation = "destination-out"; g.beginPath(); for (const s of [1, -1]) g.ellipse(w / 2 + s * 18, 88, 8, 13, 0, 0, 7); g.fill(); } });
  const shade = new THREE.Mesh(new THREE.PlaneGeometry(1.35, 2.3), new THREE.MeshBasicMaterial({ map: figure(true), transparent: true, depthWrite: false })), ghost = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 3.8), glowing("#b9d4ff", { map: figure(false) })); group.add(shade, ghost); for (const m of [shade, ghost]) { m.rotation.y = p.a; m.renderOrder = 3; }
  const BLUE = bright("#2f4674", 1), BLACK = new THREE.Color("#0a0d15"), eyeAt = V(), aim = V(), at = V(); let w = 0, sounds = 0;
  const show = {
    group, parked: true, haunted: null, parts: { ghost },
    begin() { w = sounds = 0; show.haunted = { windows: [BLACK.clone(), BLACK.clone()], door: 0, on: 1 }; beside(p, 2.6, 2.7, 14, eyeAt); beside(p, 0, 3.1, 4, aim); },
    update(t, dt, k, info, see) {
      const h = show.haunted, calm = kit.calm.matches, off = failing(t, 0.3, 2, calm), back = ramp(t, 17.2, 17.5), WARM = kit.warm; kit.world.streetLamps.dim(Math.max(0.15, off, back, 1 - k)); w = (calm ? +(t > 3 && t < 17) : ramp(t, 2, 4.6) * (1 - ramp(t, 17.6, 19))) * k;
      const glow = [ramp(t, 5, 5.6) * (1 - ramp(t, 7.4, 7.7)), ramp(t, 8.6, 9.2) * (1 - ramp(t, 11, 11.3))]; h.windows.forEach((c, i) => c.copy(BLACK).lerp(BLUE, glow[i]).lerp(WARM, Math.max(off, back))); h.door = -1.9 * Math.max(1 - ramp(t, 1, 1.8), ramp(t, 11.6, 13.4)) ;
      const n = glow[0] > 0.01 ? 0 : 1, go = n ? (t - 8.6) / 2.6 : (t - 5) / 2.6; shade.visible = glow[n] > 0.02; shade.material.opacity = glow[n]; beside(p, (n ? 4 : -4) + (0.5 - clamp(go)) * 0.9, 3.15, 4.045, shade.position);      // it drifts past the glass
      const out = ramp(t, 14, 17); ghost.visible = t > 12.6 && t < 17.3; beside(p, Math.sin(t * 1.4) * 0.16 * out, 2.25 + Math.sin(t * 1.9) * 0.1 + out * 0.3, 4.3 + out * 6.5, ghost.position); ghost.material.opacity = ramp(t, 12.6, 13.8) * (1 - ramp(t, 16, 17.2)) * 0.85 * k; ghost.scale.setScalar(0.94 + 0.16 * out);
      const plan = [[0.3, () => kit.sound("blip", 300, 1.6, 0.1, "sawtooth", 34)], [5.1, () => kit.sound("blip", 196, 2.2, 0.06, "sine", 185)], [8.7, () => kit.sound("blip", 185, 2.2, 0.06, "sine", 174)], [11.6, () => kit.sound("blip", 92, 1.7, 0.05, "sawtooth", 168)], [13.9, () => { kit.sound("blip", 622, 2.6, 0.045, "sine", 587); kit.sound("blip", 440, 2.6, 0.045, "sine", 415); }], [17.2, () => kit.sound("blip", 70, 0.5, 0.12, "sawtooth", 130)]]; if (plan[sounds] && t > plan[sounds][0]) plan[sounds++][1]();
      if (t > 13.6) see(); if (k < 1) h.windows.forEach(c => c.lerp(WARM, 1 - k)); return t > 19;
    },
    film(camera) { blend(camera, eyeAt, aim, w); }, end() { w = 0; show.haunted = null; kit.world.streetLamps.dim(1); },
  };
  return show;
}

// ---------- a shooting star ----------
export function star(kit) {
  const tail = canvas(256, 16, (g, w, h) => { const q = g.createLinearGradient(0, 0, w, 0); q.addColorStop(0, "#000"); q.addColorStop(0.75, "#667"); q.addColorStop(0.97, "#fff"); q.addColorStop(1, "#000"); g.fillStyle = q; g.beginPath(); g.moveTo(0, h / 2); g.lineTo(w * 0.97, 0); g.lineTo(w, h / 2); g.lineTo(w * 0.97, h); g.fill(); }), streak = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).translate(-0.5, 0, 0), glowing(bright("#dfeaff", 2), { map: tail })), group = new THREE.Group(), a = V(), b = V(), x = V(), y = V(), z = V(), m = new THREE.Matrix4(); streak.frustumCulled = false; group.add(streak); let good = true;
  return {
    group, begin() { const c = kit.camera, way = Math.random() < 0.5 ? 1 : -1, sky = (x, y, out) => out.set(x, y, 0.5).unproject(c).sub(c.position).normalize(); sky(-0.55 * way, 0.93, a); sky(0.25 * way, 0.62, b); good = a.y > 0.1 && b.y > 0.03; a.multiplyScalar(720); b.multiplyScalar(720); x.subVectors(b, a).normalize(); z.copy(a).normalize().negate(); y.crossVectors(z, x).normalize(); z.crossVectors(x, y); m.makeBasis(x, y, z); streak.quaternion.setFromRotationMatrix(m); },
    update(t, dt, k, info, see) { if (!good) return true; const q = t / 1.25; group.position.copy(kit.camera.position); streak.position.lerpVectors(a, b, Math.min(1, q)); streak.scale.set(20 + 150 * Math.min(q * 2.5, 1) * (1 - ramp(q, 0.8, 1.15)), 5.5, 1); streak.material.opacity = ramp(q, 0, 0.12) * (1 - ramp(q, 0.75, 1.1)); if (q > 1.1) see(); return q > 1.3; }, end() {},
  };
}

// ---------- fireworks for a new best lap ----------
export function fireworks(kit) {
  const BURSTS = kit.calm.matches ? 4 : 9, EACH = 90, n = BURSTS * EACH, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), dir = new Float32Array(n * 3), geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage)); geo.setAttribute("color", new THREE.BufferAttribute(col, 3).setUsage(THREE.DynamicDrawUsage)); const dots = new THREE.Points(geo, new THREE.PointsMaterial({ map: DOT, size: 2.6, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })), group = new THREE.Group(); dots.frustumCulled = false; group.add(dots);
  const COLOURS = ["#ff5a4a", "#ffd166", "#5ee0c0", "#7fb2ff", "#ff7ad0", "#fff2cf"].map(c => bright(c, 1.7)), set = []; let heard = 0;
  return {
    group,
    begin({ s }) { heard = 0; for (let b = 0; b < BURSTS; b++) { const a = s.h + (Math.random() - 0.5) * 0.85, far = 125 + Math.random() * 75; set[b] = { at: 0.2 + b * (0.75 + Math.random() * 0.2), x: s.x + Math.sin(a) * far, y: s.y + 15 + far * 0.09 + Math.random() * 13, z: s.z + Math.cos(a) * far, c: COLOURS[(b * 5 + Math.floor(Math.random() * 3)) % 6], big: 12 + Math.random() * 8 }; for (let i = 0; i < EACH; i++) { const h = 1 - 2 * (i + 0.5) / EACH, r = Math.sqrt(1 - h * h), t = i * 2.39996, v = 0.82 + Math.random() * 0.25; dir.set([Math.cos(t) * r * v, h * v, Math.sin(t) * r * v], (b * EACH + i) * 3); } } },
    update(t, dt, k, info, see) { set.forEach((b, j) => { const u = t - b.at, open = b.big * (1 - Math.exp(-2.6 * Math.max(0, u))), shine = u < 0 ? 0 : Math.max(0, 1 - u / 2.6) ** 1.4; if (u > 0 && heard === j) { heard++; kit.sound("firework", 0.75, 0.4); } for (let i = 0; i < EACH; i++) { const q = (j * EACH + i) * 3, twinkle = u > 1.3 ? 0.45 + 0.55 * Math.sin(i * 7 + t * 18) ** 2 : 1; pos[q] = b.x + dir[q] * open; pos[q + 1] = b.y + dir[q + 1] * open - 2.1 * Math.max(0, u) ** 2; pos[q + 2] = b.z + dir[q + 2] * open; col[q] = b.c.r * shine * twinkle; col[q + 1] = b.c.g * shine * twinkle; col[q + 2] = b.c.b * shine * twinkle; } }); geo.attributes.position.needsUpdate = geo.attributes.color.needsUpdate = true; if (t > 2) see(); return t > set.at(-1).at + 2.8; }, end() {},
  };
}

// ---------- the finale: you found all nine, so they all come back to say goodbye ----------
export function finale(kit) {
  const group = new THREE.Group(), saucer = ufo(kit), { ship, beam, lamps, pilot, pool, COUNT } = saucer.parts, rockets = fireworks(kit), { ghost } = hub(kit).parts, paper = bill(kit).parts.material, c = new THREE.Color(), dark = new THREE.MeshStandardMaterial({ color: "#0b0d13", roughness: 0.32, metalness: 0.35 });
  const guest = (o, across, ahead, size, high = 0) => { const g = new THREE.Group(); g.add(o); group.add(g); return { g, across, ahead, size, high }; }, still = o => { o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); return o; };
  const robot = still(kit.world.plow.bot.clone()), car = still(kit.world.ecolo.car.clone()), shadow = still(kit.shadowCar()); robot.visible = car.visible = true; car.scale.setScalar(1.75); car.position.set(0, 0, -1.3); car.rotation.y = -Math.PI / 2; robot.rotation.y = -Math.PI / 2; shadow.traverse(o => { if (o.isMesh) { o.material = dark; o.castShadow = false; } }); ghost.rotation.set(0, 0, 0); ghost.visible = true; for (const s of [1, -1]) { const l = sprite(bright("#ffe9b8", 1.5), 1.5); l.position.set(s * 0.72, 0.8, 2.5); shadow.add(l); }
  const guests = [guest(ghost, 0.4, 9.5, 1, 2.1), guest(robot, 4.9, 10.5, 0.42), guest(car, -4.6, 10.5, 1), guest(shadow, 0.6, 17, 1)], sheets = Array.from({ length: 16 }, (_, i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.17), paper); group.add(m); return { m, a: i * 2.4, r: 3.5 + i % 4 * 2, drop: i * 0.61 % 1 }; }), NOTES = [392, 494, 587, 784, 988]; group.add(ship, pool, rockets.group); group.traverse(o => { o.frustumCulled = false; });
  const o = V(), to = V(), side = V(), stage = V(), far = V(), eyeAt = V(), aim = V(); let w = 0, popped = 0, started = false, said = false, turned = 0;
  const put = (across, ahead, up, out) => { out.copy(o).addScaledVector(to, ahead).addScaledVector(side, across); out.y = Math.max(groundHeight(out.x, out.z), o.y - 2) + up; return out; };
  return {
    group, parked: true,
    begin({ s }) {
      w = popped = 0; started = said = false; o.set(s.x, s.y, s.z); let best = Infinity; for (const a of [0, 0.4, -0.4, 0.9, -0.9, 1.5, -1.5, 2.3, -2.3, Math.PI]) { const x = s.x - Math.sin(s.h + a) * 10, z = s.z - Math.cos(s.h + a) * 10, out = Math.max(outsideTrack(x, z), -1) + Math.abs(a) * 0.35; if (out < best - 0.01) { best = out; turned = s.h + a; } }
      to.set(Math.sin(turned), 0, Math.cos(turned)); side.set(Math.cos(turned), 0, -Math.sin(turned)); eyeAt.copy(o).addScaledVector(to, -10.5).addScaledVector(side, -2.2); eyeAt.y = Math.max(groundHeight(eyeAt.x, eyeAt.z) + 2.4, o.y + 3); put(0, 12, 5.9, aim); put(0, 11.5, 0, stage); far.copy(stage).addScaledVector(to, 230).addScaledVector(side, 90); far.y += 75; ship.position.copy(far); ship.visible = true; ship.scale.setScalar(0.9); pool.lay(stage.x, stage.z); for (const q of guests) { put(q.across, q.ahead, q.high, q.g.position); q.g.rotation.y = turned + Math.PI - Math.atan2(q.across, q.ahead) * 0.6; q.g.visible = false; }
    },
    update(t, dt, k, info, see) {
      const calm = kit.calm.matches, bye = ramp(t, 30, 33.5), party = ramp(t, 17, 18) * (1 - ramp(t, 29, 30)); kit.world.streetLamps.dim(Math.max(1 - k, t < 3 ? Math.max(0.15, 1 - ramp(t, 0.3, 2.5)) : 0.15 + 0.85 * ramp(t, 32, 34))); w = (calm ? +(t > 1.5 && t < 33) : ramp(t, 1, 4) * (1 - ramp(t, 32.5, 34.5))) * k;
      const e = ramp(t, 2, 7.2), high = V(stage.x, stage.y + 14.5 + Math.sin(t * 1.6) * 0.5, stage.z); ship.position.lerpVectors(far, high, e); if (bye > 0) ship.position.lerpVectors(high, V(far.x, far.y + 90, far.z), bye ** 2.5); ship.rotation.set(Math.sin(t * 2.6) * 0.1 * party, t * (0.5 + 1.4 * party), Math.cos(t * 2.1) * 0.1 * party); pilot.lookAt(kit.camera.position.x, ship.position.y + 1, kit.camera.position.z);
      const power = ramp(t, 6.8, 7.6) * (1 - ramp(t, 29.6, 30.4)) * k; beam.visible = power > 0.02; beam.material.opacity = 0.42 * power; beam.scale.set(1.5, Math.max(1, ship.position.y - 0.9 - stage.y), 1.5); pool.visible = power > 0.02; pool.material.opacity = 0.5 * power; for (let i = 0; i < COUNT; i++) lamps.setColorAt(i, c.setHSL((i / COUNT + t * 0.25 * party) % 1, party, 0.55 + 0.1 * (1 - party)).lerp(saucer.parts.MINT, 1 - party).multiplyScalar(0.35 + 1.3 * Math.max(0, Math.cos(i / COUNT * TAU * 2 - t * 5)) ** 2)); lamps.instanceColor.needsUpdate = true;
      guests.forEach((q, i) => { const from = 8 + i * 1.9, pop = clamp((t - from) / 0.55), grow = pop <= 0 ? 0 : 1 + 0.35 * Math.sin(pop * Math.PI) * (1 - pop * 0.3) - (1 - pop) ** 2, size = Math.max(0.001, grow * (1 - ramp(t, 29.4 + i * 0.2, 30.2 + i * 0.2)) * k) * q.size; q.g.visible = pop > 0 && size > 0.002; q.g.scale.setScalar(size); const beat = calm ? 0 : Math.abs(Math.sin((t - from) * 4.2 + i)) * party; put(q.across, q.ahead, q.high + beat * 0.55, q.g.position); q.g.rotation.y = turned + Math.PI - Math.atan2(q.across, q.ahead) * 0.6 + Math.sin(t * 4.2 + i * 1.3) * 0.28 * party * (calm ? 0 : 1); });      // everyone drops in with a little bounce, then dances
      ghost.material.opacity = 0.85 * k; sheets.forEach(({ m, a, r, drop }, i) => { const u = Math.max(0, t - 15.5), fall = (drop + u * 0.11) % 1; m.visible = u > 0 && t < 30.5 && k > 0.5; put(Math.cos(a + u * 0.5) * r, 11.5 + Math.sin(a + u * 0.5) * r * 0.7, 13 * (1 - fall) + 0.3, m.position); m.rotation.set(u * 1.9 + i, u * 1.3 + a, u * 0.7); });
      if (popped < 5 && t > 8 + popped * 1.9) { kit.sound("blip", NOTES[popped], 0.5, 0.1, "triangle"); kit.sound("blip", NOTES[popped] * 1.5, 0.35, 0.04, "sine"); popped++; } if (t > 17.5 && !started) { started = true; rockets.begin({ s: { x: o.x, y: o.y, z: o.z, h: turned } }); } rockets.group.visible = started; if (started) rockets.update(t - 17.5, dt, k, info, () => {});
      if (t > 20 && !said) { said = true; kit.think("You found every single one of us. Thanks for looking around!", "Everyone", 7000); } kit.sound("hum", "ufo", 0.11 * k * e * (1 - bye), 92 + bye * 120); if (t > 21) see(); return t > 34.8;
    },
    film(camera) { blend(camera, eyeAt, aim, w); },
    light(light, k) { const on = ramp(1, 0, 1) * clamp(beam.material.opacity / 0.42); if (on < 0.02) { light.color.set("#fff"); return; } light.color.set("#9dffdc"); light.position.copy(stage); light.position.y += 7.5; light.intensity = 130 * on * k; },
    end() { kit.world.streetLamps.dim(1); kit.sound("hum", "ufo", 0, 92); kit.spotlight.color.set("#fff"); beam.material.opacity = 0; },
  };
}

// ---------- Akina's ghost: headlights behind you, then it's past, then it's gone ----------
export function rival(kit) {
  const group = new THREE.Group(), paint = new THREE.MeshStandardMaterial({ color: "#090b10", roughness: 0.35, metalness: 0.3, transparent: true }), body = kit.shadowCar(); body.traverse(o => { if (o.isMesh) { o.material = paint; o.castShadow = false; } }); body.position.set(0, 0, 0); body.rotation.set(0, 0, 0); const car = new THREE.Group(); car.rotation.order = "YXZ"; car.add(body);
  const front = [1, -1].map(s => { const l = sprite(bright("#ffe9b8", 1.5), 2.6); l.position.set(s * 0.72, 0.85, 2.55); car.add(l); return l; }), rear = [1, -1].map(s => { const l = sprite(bright("#ff2a1f", 1.5), 1.5); l.position.set(s * 0.72, 0.85, -2.5); car.add(l); return l; }), throwing = new THREE.Mesh(new THREE.PlaneGeometry(7, 18).rotateX(-Math.PI / 2), glowing("#8a7442", { map: DOT, opacity: 0.55, fog: true })); throwing.position.set(0, 0.16, 11.5); car.add(throwing); group.add(car); group.traverse(o => { o.frustumCulled = false; });
  const STEP = LENGTH / N; let at = 0, v = 0, side = 1, off = 0, shown = 0, passed = false, out = 0, h0 = null;
  return {
    group, begin({ s }) { at = s.near.i - 75 / STEP; v = Math.max(20, s.speed + 10); passed = false; out = 0; shown = 0; h0 = null; side = lane(s) > 0 ? -1 : 1; off = side * HALF * 0.55; },
    update(t, dt, k, info, see) {
      const { s } = info, gap = (at - s.near.i) * STEP; if (at < 2) { at += v * dt / STEP; return at > N || t > 4 && at < 0; } if (gap < -6) side = lane(s) > 0 ? -1 : 1; off += (side * HALF * 0.55 - off) * Math.min(1, dt * 2.2); v += (Math.max(20, Math.min(46, Math.abs(s.speed) + (gap < 8 ? 11 : 16))) - v) * Math.min(1, dt * 1.5); at += v * dt / STEP; if (at > FINISH - 30) return true;
      const i = Math.floor(at), f = at - i, p = pts[wrap(i)], q = pts[wrap(i + 1)], x = p.x + (q.x - p.x) * f + p.tz * off, z = p.z + (q.z - p.z) * f - p.tx * off, aim = pts[wrap(i + 5)], h = Math.atan2(aim.tx, aim.tz); h0 = h0 === null ? h : h0 + Math.atan2(Math.sin(h - h0), Math.cos(h - h0)) * Math.min(1, dt * 7); car.position.set(x, groundHeight(x, z), z); car.rotation.y = h0 + side * 0.03; car.rotation.x = -Math.atan((groundHeight(x + Math.sin(h0) * 2, z + Math.cos(h0) * 2) - groundHeight(x - Math.sin(h0) * 2, z - Math.cos(h0) * 2)) / 4);
      if (gap > 4 && !passed) { passed = true; kit.sound("blip", 210, 1.1, 0.09, "sawtooth", 120); } const turned = Math.abs(Math.atan2(Math.sin(h - s.h), Math.cos(h - s.h))); if (passed && (gap > 85 || gap > 34 && turned > 0.85) || t > 26) out += dt / 0.7; shown = Math.min(1, shown + dt / 0.8); const a = shown * Math.max(0, 1 - out); paint.opacity = a; body.visible = a > 0.02; for (const l of [...front, ...rear]) l.material.opacity = a; throwing.material.opacity = 0.55 * a;
      kit.sound("hum", "engine", 0.15 * a * clamp(1 - Math.abs(gap) / 70) ** 1.5, (gap > 0 ? 0.92 : 1.06) * (88 + v * 2.3)); if (out >= 1 && passed) { see(); return true; } return out >= 1;
    }, end() { kit.sound("hum", "engine", 0, 120); },
  };
}
/** Which side of the road you're on: more than 0 = left. */
const lane = s => { const p = pts[s.near.i]; return (s.x - p.x) * p.tz - (s.z - p.z) * p.tx; };
