// The 4 a.m. delivery. In the tofu truck on Mt. Akina: get the tofu to the hotel at the bottom before sunrise, without spilling the cup of water.
// Three sports cars come screaming past on the way, and the old man driving the truck is not impressed. This file only loads on Akina, in the truck.
import * as THREE from "three";
import { bright, softDot } from "./look.js";
import { groundHeight } from "./height.js";
import { CARS } from "./car.js";
import { pts, corner, wrap, LENGTH, N, START, FINISH } from "./track.js";
import { plan } from "./duel.js";

export const SUNRISE = 225;                                        // seconds from the start line until the sun is up
const STEP = LENGTH / N, FULL = 0.8, SOME = 0.3, SLOWEST = 300;   // FULL, SOME: how much of the water has to be left for each verdict. SLOWEST: take longer than this and you'll never catch them
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), soft = (a, b, v) => { const k = clamp((v - a) / (b - a)); return k * k * (3 - 2 * k); };
const along = (list, i) => { if (i <= list[0][0]) return list[0][1]; for (let n = 1; n < list.length; n++) if (i < list[n][0]) { const [a, x] = list[n - 1], [b, y] = list[n]; return x + (y - x) * soft(a, b, i); } return list.at(-1)[1]; };
const MAN = "The old tofu man";
// Who comes past, where on the road you catch each of them again (slice numbers), and what they have to say about it
const PUNKS = [
  { id: "sil80", from: 1480, to: 1690, name: "Sil-Eighty, behind you", line: "Did I just get passed by a TOFU TRUCK?!" },
  { id: "gtr", from: 1880, to: 2100, name: "GT-R, behind you", line: "Four-wheel drive, twin turbos... and THAT just went round me?!" },
  { id: "devilz", from: 2750, to: 2960, name: "Blue Z, behind you", line: "Six hundred horsepower! SIX HUNDRED! And it's carrying TOFU!" },
];
/** How far ahead of you each one wants to be, at each point down the road. They fly past, get away, and then you reel them in. */
const gaps = (p, n) => [[330, -62 - n * 13], [480, -16 - n * 12], [620, 26 - n * 12], [860, 92 - n * 12], [p.from - 420, 92 - n * 12], [p.from, 21], [p.to, -15]];

/** The night turning into morning. to(k): 0 = night, 1 = the sun is up. */
function buildDawn(scene, sky, light) {
  const a = pts[2500], b = pts[FINISH], sun = new THREE.Vector3(b.x - a.x, 0, b.z - a.z).normalize(), geo = new THREE.SphereGeometry(872, 48, 32), p = geo.attributes.position, col = [], c = new THREE.Color(), v = new THREE.Vector3();      // it comes up over the valley, ahead of you on the last part of the road
  const [gold, rose, lilac, blue] = ["#ffb060", "#e88a80", "#8478a8", "#3f5f9c"].map(x => new THREE.Color(x)); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); const up = Math.max(0, v.y), near = 0.5 + 0.5 * (v.x * sun.x + v.z * sun.z) / Math.max(0.05, Math.hypot(v.x, v.z)); c.copy(rose).lerp(gold, near ** 3); c.lerp(lilac, soft(0.02, 0.26, up + (1 - near) * 0.12)); c.lerp(blue, soft(0.2, 0.75, up)); col.push(c.r, c.g, c.b); }
  geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); const dome = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, transparent: true, opacity: 0, depthWrite: false }));
  const disc = new THREE.Sprite(new THREE.SpriteMaterial({ map: softDot([[0, 1], [0.1, 1], [0.14, 0.4], [0.4, 0.12], [1, 0]]), color: bright("#ffd9a0", 2.2), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); disc.scale.setScalar(420);
  const group = new THREE.Group(); group.add(dome, disc); const hemi = scene.children.find(o => o.isHemisphereLight), { moon } = light, hills = []; sky.traverse(o => { if (o.isMesh && !o.material.vertexColors) hills.push(o.material); if (o.isSprite) hills.moon = o.material; });
  const night = { fog: scene.fog.color.clone(), sky: hemi.color.clone(), ground: hemi.groundColor.clone(), soft: hemi.intensity, beam: moon.color.clone(), hard: moon.intensity, shine: scene.environmentIntensity, hills: hills.map(m => m.color.clone()), moon: hills.moon?.color.clone() }, day = { fog: new THREE.Color("#8d7388"), sky: new THREE.Color("#ffd8c4"), ground: new THREE.Color("#4d4150"), beam: new THREE.Color("#ffb882"), hills: new THREE.Color("#6b5a80") };
  return { group, sun, to(k) {
    const on = k > 0.001; if (on && !group.parent) sky.add(group); if (!on) group.removeFromParent(); dome.material.opacity = k; disc.position.set(sun.x * 800, -95 + 165 * soft(0.45, 1, k), sun.z * 800); disc.material.opacity = soft(0.3, 0.8, k);
    scene.fog.color.lerpColors(night.fog, day.fog, k); hemi.color.lerpColors(night.sky, day.sky, k); hemi.groundColor.lerpColors(night.ground, day.ground, k); hemi.intensity = night.soft * (1 + 1.1 * k); moon.color.lerpColors(night.beam, day.beam, k); moon.intensity = night.hard * (1 + 0.45 * k); scene.environmentIntensity = night.shine * (1 + 0.8 * k);
    hills.forEach((m, i) => m.color.lerpColors(night.hills[i], day.hills, k * 0.85)); if (hills.moon) hills.moon.color.copy(night.moon).multiplyScalar(1 - 0.9 * k);
  } };
}

/** kit: { scene, sky, light, ready, sound, smoke, think, tell, water, lapTime(), won() } */
export function buildDelivery(kit) {
  const DOT = softDot([[0, 1], [0.3, 0.5], [0.65, 0.12], [1, 0]]), dawn = buildDawn(kit.scene, kit.sky, kit.light); let floor = null, cars = null, warm = false;
  const lamp = (car, color, size, x, y, z) => { const l = new THREE.Sprite(new THREE.SpriteMaterial({ map: DOT, color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); l.scale.setScalar(size); l.position.set(x, y, z); car.add(l); };
  function build() {
    const at = plan(SLOWEST); floor = i => { const k = clamp(Math.round(i) - (START - 9), 0, at.length - 2); return STEP / Math.max(0.01, at[k + 1] - at[k]); };
    cars = PUNKS.map((p, n) => { const body = CARS[p.id].build(), car = new THREE.Group(); car.rotation.order = "YXZ"; car.add(body.car); body.popups?.open(1); for (const x of [-0.72, 0.72]) { lamp(car, bright("#ffe9b8", 1.4), 1.5, x, 0.9, 2.2); lamp(car, bright("#ff2a1f", 1.3), 1, x, 0.95, -2.3); } return { ...p, n, car, wheels: body.wheels, gaps: gaps(p, n) }; });
  }
  let phase = "off", told = new Set(), t = 0, lastI = -1, spin = 0, passed = 0, lastPass = 0, dark = 0;
  const once = (key, job) => { if (!told.has(key)) { told.add(key); job(); } }, left = () => clamp((kit.water.level - 0.3) / 0.5);
  function cancel() { if (phase === "off") return; phase = "off"; for (const c of cars ?? []) { kit.scene.remove(c.car); c.on = false; } kit.water.careful = false; dark = 0; dawn.to(0); kit.sound("hum", "engine", 0, 200); }

  /** One step for one of the sports cars. */
  function drive(c, dt, me, speed, mine) {
    if (phase === "done") c.leave += -12 * dt; const gap = (c.j - me) * STEP, goal = along(c.gaps, me) + c.leave; if (gap < 0 && c.was >= 0 && me > 1200) { passed++; lastPass = t; kit.think(c.line, c.name, 4600); } c.was = gap; if (me > c.to) c.leave -= 11 * dt; if (me > 1200 && gap < -62) { kit.scene.remove(c.car); c.on = false; return; }
    const want = clamp(Math.max(speed + (goal - gap) * 1.5, gap > 0 && me > 700 ? floor(c.j) : 0), 0, 46); c.v += clamp(want - c.v, -30 * dt, 22 * dt); c.j = Math.min(N - 20, c.j + c.v * dt / STEP);
    const side = Math.abs(gap) < 9 ? (mine > 0 ? -2.6 : 2.6) : c.n % 2 ? -1.2 : 1.2, bend = corner(Math.round(c.j)), slip = clamp(bend * 4.5 * clamp(c.v / 14), -0.34, 0.34); c.off += (side - c.off) * Math.min(1, dt * 2.4); c.slip += (slip - c.slip) * Math.min(1, dt * 5);
    const i = Math.floor(c.j), k = c.j - i, p = pts[wrap(i)], q = pts[wrap(i + 1)], aim = pts[wrap(i + 4)], way = Math.atan2(aim.tx, aim.tz); c.h = c.h === null ? way : c.h + Math.atan2(Math.sin(way - c.h), Math.cos(way - c.h)) * Math.min(1, dt * 9); c.px = c.x; c.pz = c.z; c.x = p.x + (q.x - p.x) * k + p.tz * c.off; c.z = p.z + (q.z - p.z) * k - p.tx * c.off; c.px ??= c.x; c.pz ??= c.z;
  }
  return {
    get on() { return phase !== "off"; }, get busy() { return phase === "done" && t - dark < 6; }, get dawn() { return dawn; }, cancel,
    async begin() {
      if (phase !== "off") return; phase = "loading"; told = new Set(); t = 0; lastI = -1; passed = 0; dark = 0; kit.water.level = 0.8; kit.water.careful = true; kit.think("The hotel at the bottom needs this before sunrise. And don't spill the water.", "The tofu shop, 4 a.m.", 6000);
      try { if (!cars) build(); if (!warm) { for (const c of cars) await kit.ready(c.car); await kit.ready(dawn.group); warm = true; } } catch (e) { console.warn("the sports cars stayed at home", e); cars = []; } if (phase !== "loading") return; phase = "road"; for (const c of cars) Object.assign(c, { on: false, gone: false, leave: 0 });
    },
    /** One physics step. */
    tick(dt, s) {
      if (phase === "off" || phase === "loading") return; const i = s.near.i; if (lastI >= 0 && Math.abs(i - lastI) > 60) return cancel(); lastI = i; t += dt; const p = pts[i], me = i + ((s.x - p.x) * p.tx + (s.z - p.z) * p.tz) / STEP, speed = s.vx * p.tx + s.vz * p.tz, mine = (s.x - p.x) * p.tz - (s.z - p.z) * p.tx;
      if (phase === "road" && s.wall > 0.35) kit.water.level = Math.max(0.3, kit.water.level - 0.1 * dt * s.wall);      // and it doesn't like barriers
      if (phase === "road" && i > 330 && i < 420) once("come", () => { for (const c of cars) { Object.assign(c, { on: true, j: me + c.gaps[0][1] / STEP, v: Math.max(9, speed), off: 1.2, slip: 0, h: null, x: undefined, z: undefined, was: -1, leave: 0 }); if (c.j < 4) c.j = 4; kit.scene.add(c.car); } });
      for (const c of cars) if (c.on) drive(c, dt, me, speed, mine); if (phase !== "road") return; const first = cars[0];
      if (first?.on && me < 1000) { const gap = (first.j - me) * STEP; if (gap > -40) once("hear", () => kit.think("Hm? What's that racket...", MAN, 2600)); if (gap > 4) once("punks", () => kit.think("Look at these punks! Littering my mountain with that horrible noise! Some of us are WORKING!", MAN, 6000)); }
      if (me > 900) once("hunt", () => kit.think("...Hmph. I suppose the tofu can take a LITTLE hurrying.", MAN, 4200)); if (passed === cars.length && passed && t - lastPass > 5.5) once("bed", () => kit.think("Hmph. Go home and go to bed.", MAN, 3600));
      const sun = kit.lapTime(); if (sun !== null) { if (sun > SUNRISE - 45) once("soon", () => kit.tell("The sky's getting light...")); if (sun > SUNRISE) once("up", () => kit.tell("The sun's up. You're late")); }
    },
    /** You've reached the bottom. Returns true if this was a delivery. */
    finish(time) {
      if (phase !== "road") return false; phase = "done"; dark = t; kit.water.careful = false; const water = left(), late = time > SUNRISE, full = water >= FULL, gold = full && !late;
      kit.think(late ? full ? "Not a drop spilled. But breakfast was an hour ago." : "Breakfast was an hour ago. And where's the rest of the water?" : full ? (water > 0.97 ? "Not a single drop..." : "Barely a drop out of place...") + " Just like the old days." : water > SOME ? "Hm. Some of it's on the floor. Still edible." : "...This is soup.", "The hotel owner", 6000);
      if (gold) setTimeout(() => { kit.won(); kit.tell("A perfect delivery! The golden cup is yours"); }, 2600); else setTimeout(() => kit.tell(late ? "Get there before the sun's up" : `${Math.round(water * 100)}% of the water left. Go easier in the bends`), 2600); return true;
    },
    /** Once a picture. part: how far between two physics steps we are. s: the truck. */
    draw(dt, part, s) {
      if (phase === "off" || !cars) return; const sun = kit.lapTime(); if (sun !== null && phase === "road") this.sky = sun / SUNRISE; else if (phase !== "done") this.sky = 0; dawn.to(soft(0.3, 1.02, this.sky ?? 0)); let loud = 0, hz = 200; spin += dt * 24;
      for (const c of cars) if (c.on && c.x !== undefined) {
        const x = c.px + (c.x - c.px) * part, z = c.pz + (c.z - c.pz) * part, h = c.h + c.slip, sin = Math.sin(h) * 1.5, cos = Math.cos(h) * 1.5; c.car.position.set(x, groundHeight(x, z), z); c.car.rotation.set(-Math.atan((groundHeight(x + sin, z + cos) - groundHeight(x - sin, z - cos)) / 3), h, Math.atan((groundHeight(x + cos, z - sin) - groundHeight(x - cos, z + sin)) / 3));
        for (const w of c.wheels) { w.roll.rotation.x = spin; w.pivot.rotation.y = w.front ? clamp(-c.slip, -0.6, 0.6) : 0; } const far = Math.hypot(x - s.x, z - s.z), l = clamp(1 - far / 75) ** 1.4; if (l > loud) { loud = l; hz = 150 + (c.v % 7) * 24 + c.v * 9 + c.n * 30; }
        if (dt > 0 && Math.abs(c.slip) > 0.16) for (const o of [-1, 1]) kit.smoke(x - sin * 1.05 + Math.cos(h) * o, c.car.position.y, z - cos * 1.05 - Math.sin(h) * o, Math.sin(c.h) * c.v, Math.cos(c.h) * c.v, 0.35, dt);
      }
      kit.sound("hum", "engine", 0.13 * loud, hz);
    },
  };
}
