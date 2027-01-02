// The inertia drift on Mt. Akina. In the AE86 you catch a yellow FD, pass it, and throw the car one way then the other through a right-left pair of bends. In the FD it's the other way round: an old AE86 comes flying past and does it to you.
// When it happens, the last two seconds are played again, filmed from the FD, and then you carry on from exactly where you were. This file only loads on Akina, in one of those two cars.
import * as THREE from "three";
import { bright, softDot } from "./look.js";
import { groundHeight } from "./height.js";
import { CARS } from "./car.js";
import { pts, corner, wrap, LENGTH, N } from "./track.js";
import { poseAt } from "./cameras.js";

const STEP = LENGTH / N, RATE = 120, DEG = Math.PI / 180;
// Slice numbers down the mountain: where the other car appears, where you're told to get ready, and the stretch where it counts
const MEET = 500, READY = 1075, FROM = 1135, FLIP = 1184, LEFT = 1232, TO = 1330;
const ENOUGH = 10 * DEG, WITHIN = 2.4, SLOWEST = 6.5;            // 10 degrees each way, within 2.4 seconds, at 45 km/h or more
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), soft = (a, b, v) => { const k = clamp((v - a) / (b - a)); return k * k * (3 - 2 * k); };
/** Up between a and b, down between c and d. */
const bump = (a, b, c, d, v) => soft(a, b, v) * (1 - soft(c, d, v));
/** Reads a list of [slice, value] pairs, sliding smoothly from one to the next. */
const along = (list, i) => { if (i <= list[0][0]) return list[0][1]; for (let n = 1; n < list.length; n++) if (i < list[n][0]) { const [a, x] = list[n - 1], [b, y] = list[n]; return x + (y - x) * soft(a, b, i); } return list.at(-1)[1]; };
// How far ahead of you the other car wants to be, at each point down the road. Below 0 = behind you
const GAP = { ae86: [[MEET, 95], [740, 34], [805, 20], [930, -12]], rx7: [[MEET, -95], [740, -34], [805, -18], [940, 13]] };
const YOU = "You", FD = "Yellow FD, behind you", KEEP = ["x", "y", "z", "h", "vx", "vz", "speed", "slide", "angle", "loose", "steer", "gas", "brake", "onTrack", "near"];

/** kit: { scene, light, calm, ready, sound, smoke, think, tell, lapTime() } */
export function buildKansei(kit) {
  const DOT = softDot([[0, 1], [0.3, 0.5], [0.65, 0.12], [1, 0]]), made = {}, scratch = new THREE.Vector3();
  const lamp = (car, color, size, x, y, z) => { const l = new THREE.Sprite(new THREE.SpriteMaterial({ map: DOT, color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); l.scale.setScalar(size); l.position.set(x, y, z); car.add(l); };
  function other(id) {
    if (made[id]) return made[id]; const body = CARS[id].build(), car = new THREE.Group(); car.rotation.order = "YXZ"; body.car.traverse(o => { o.frustumCulled = false; }); car.add(body.car); body.popups?.open(1);
    for (const x of [-0.72, 0.72]) { lamp(car, bright("#ffe9b8", 1.4), 1.5, x, 0.92, 2.15); lamp(car, bright("#ff2a1f", 1.2), 0.9, x, 0.85, -2.25); } return made[id] = { car, wheels: body.wheels };
  }
  // the big words, and the lines rushing in behind them
  const box = document.createElement("div"); box.id = "kansei"; box.hidden = true; box.innerHTML = '<i></i><u lang="ja" aria-hidden="true">慣性ドリフト</u><p role="status"><b></b><em></em></p>'; document.body.append(box); let wordsTimer;
  function words(ms, big = "NANI?!", small = "KANSEI DORIFTO?!", jp = "慣性ドリフト") { clearTimeout(wordsTimer); box.hidden = false; box.querySelector("b").textContent = big; box.querySelector("em").textContent = small; box.querySelector("u").textContent = jp; box.classList.toggle("long", jp.length > 6); box.classList.toggle("one", !small); void box.offsetWidth; box.classList.add("show"); kit.sound("slam"); kit.sound("music", "drop"); wordsTimer = setTimeout(quiet, ms); }
  function quiet() { clearTimeout(wordsTimer); box.classList.remove("show"); box.hidden = true; }

  let phase = "off", id = null, it = null, j = 0, v = 0, off = 0, yaw = null, was = null, pos = null, lastI = 0, stuck = 0, spin = 0, leave = 0, goal = 0, told = new Set(), rec = [], clip = null, ramp = 1, after = -1, side = 0, sideAt = -9, flip = 0, last = 0, hit = false, caught = -1, clock = 0, trail = null, memory = null, zoom = 50;
  const once = (key, job) => { if (!told.has(key)) { told.add(key); job(); } }, mine86 = () => id === "ae86";
  function cancel() { if (phase === "off") return; kit.sound("music", "muffle", false); if (it) { kit.scene.remove(it.car); it.car.visible = true; } phase = "off"; rec = []; clip = null; ramp = 1; kit.light.intensity = 0; kit.light.color.set("#fff"); kit.sound("hum", "engine", 0, 200); quiet(); document.body.classList.remove("filming"); }

  /** Where the other car is: a spot along the road, a bit to one side, and how far its nose points away from where it's going. */
  function spot(slip) {
    const i = Math.floor(j), k = j - i, p = pts[wrap(i)], q = pts[wrap(i + 1)], aim = pts[wrap(i + 4)], x = p.x + (q.x - p.x) * k + p.tz * off, z = p.z + (q.z - p.z) * k - p.tx * off, want = Math.atan2(aim.tx, aim.tz);
    yaw = yaw === null ? want : yaw + Math.atan2(Math.sin(want - yaw), Math.cos(want - yaw)) * Math.min(1, 9 / RATE); return { x, y: groundHeight(x, z), z, h: yaw + slip, vx: Math.sin(yaw) * v, vz: Math.cos(yaw) * v, speed: v, slip };
  }
  function show(p, dt) {
    const { car, wheels } = it; car.position.set(p.x, p.y, p.z); car.rotation.y = p.h; const s = Math.sin(p.h) * 1.5, c = Math.cos(p.h) * 1.5; car.rotation.x = -Math.atan((groundHeight(p.x + s, p.z + c) - groundHeight(p.x - s, p.z - c)) / 3); car.rotation.z = Math.atan((groundHeight(p.x + c, p.z - s) - groundHeight(p.x - c, p.z + s)) / 3);
    spin += p.speed * dt / 0.5; for (const w of wheels) { w.roll.rotation.x = spin; w.pivot.rotation.y = w.front ? clamp(-p.slip * 0.9, -0.65, 0.65) : 0; }      // the front wheels point where it's going, not where the nose points
    if (Math.abs(p.slip) > 0.3) for (const o of [-1, 1]) kit.smoke(p.x - Math.sin(p.h) * 1.6 + Math.cos(p.h) * o, p.y, p.z - Math.cos(p.h) * 1.6 - Math.sin(p.h) * o, p.vx, p.vz, Math.min(1, Math.abs(p.slip) * 1.4), dt);
  }
  const mix = (a, b, k) => { const o = { ...b }; for (const f of KEEP) if (typeof a[f] === "number") o[f] = a[f] + (b[f] - a[f]) * k; if ("slip" in a) o.slip = a.slip + (b.slip - a.slip) * k; o.h = a.h + Math.atan2(Math.sin(b.h - a.h), Math.cos(b.h - a.h)) * k; return o; };
  /** Play the last couple of seconds again, from the FD. */
  function roll() { const from = Math.max(0, flip - Math.round(0.85 * RATE)); it.car.visible = !mine86(); clip = { at: from, flip, end: rec.length - 1.01, slammed: false, slow: clamp((rec.length - flip) / RATE / 3.6, 0.26, 0.7) }; phase = "clip"; kit.sound("music", "cut"); zoom = 50; document.body.classList.add("filming"); kit.sound("whoosh"); if (trail) { trail.at = trail.now - (rec.length - flip) / RATE; memory = trail; } }

  return {
    get on() { return phase !== "off"; }, get playing() { return phase === "clip"; }, cancel, words,
    /** What the replay needs to show it again: when it happened in the lap, and where the other car was. */
    get memory() { return memory; }, forget() { memory = null; },
    async begin(car, still) {
      if (phase !== "off") return; id = car; phase = "loading"; const o = other(car === "ae86" ? "rx7" : "ae86"); if (!o.warm) { await kit.ready(o.car); o.warm = true; } if (phase !== "loading") return; if (!still()) { phase = "off"; return; }
      it = o; phase = "waiting"; kit.tell(car === "ae86" ? "There's a yellow FD further down. Go and catch it" : "Somebody's coming down behind you. Watch your mirrors"); told = new Set(); rec = []; memory = trail = null; lastI = -1; stuck = leave = 0; side = 0; hit = false; caught = after = -1; yaw = was = pos = null; ramp = 1; clock = 0;
    },
    /** One physics step, 120 times a second. */
    tick(dt, s) {
      if (phase === "off" || phase === "loading" || phase === "clip") return; const i = s.near.i, p = pts[i]; if (lastI >= 0 && Math.abs(i - lastI) > 40) return cancel(); lastI = i;      // you were put somewhere else
      const me = i + ((s.x - p.x) * p.tx + (s.z - p.z) * p.tz) / STEP, along0 = s.vx * p.tx + s.vz * p.tz, mine = (s.x - p.x) * p.tz - (s.z - p.z) * p.tx; clock += dt;
      if (phase === "waiting") { if (i < MEET || i > MEET + 60) { if (i > MEET + 60) cancel(); return; } phase = "road"; j = me + GAP[id][0][1] / STEP; v = Math.max(8, along0); off = 1.6; kit.scene.add(it.car); }
      stuck = Math.abs(s.speed) < 3 ? stuck + dt : 0; if (stuck > 6) return cancel();

      // ---------- where it drives ----------
      if (phase === "bye") leave += (mine86() ? -13 : 19) * dt; goal = along(GAP[id], me) + leave; const gap = (j - me) * STEP; if (phase === "bye" && Math.abs(gap) > (mine86() ? 65 : 130)) return cancel();
      let want = clamp(along0 + (goal - gap) * 1.7, 0, 50); if (!mine86() && gap > -4) want = Math.max(want, 11); v += clamp(want - v, -32 * dt, 24 * dt); j = Math.min(N - 20, j + v * dt / STEP);      // the AE86 doesn't wait for you if you stop
      const bend = corner(Math.round(j)), show86 = mine86() ? 0 : 1; let to = Math.abs(gap) < 9 ? (mine > 0 ? -2.7 : 2.7) : gap < 0 ? mine * 0.5 : 1.4, slip = clamp(bend * 3.2, -0.2, 0.2);
      if (show86) { const a = bump(1138, 1160, 1172, 1190, j), b = bump(1178, 1198, 1222, 1250, j); slip = slip * (1 - Math.max(a, b)) - 0.66 * a + 0.82 * b; to = to * (1 - Math.max(a, b)) + 1.7 * a - 1.7 * b; }      // in with the nose thrown right, then the weight swings it all the way over to the left
      off += (to - off) * Math.min(1, dt * 2.2); was = pos; pos = spot(slip);
      const t = kit.lapTime(); if (t !== null) { trail ??= { from: t, path: [] }; trail.now = t; while (trail.path.length / 4 * 0.1 <= t - trail.from) trail.path.push(...[pos.x, pos.y, pos.z, pos.h].map(q => Math.round(q * 100) / 100)); } else trail = null;

      // ---------- what gets said ----------
      if (Math.max(i, j) > READY && (mine86() ? gap < 0 : gap > 0)) once("hush", () => kit.sound("music", "muffle", true));      // the music holds its breath
      if (mine86()) { if (gap < 32) once("see", () => kit.think("A yellow FD. I can take it.", YOU, 3000)); if (gap < -8 && i > 820) once("passed", () => kit.think("An old eighty-six just passed ME?!", FD, 3400)); if (i > READY && gap < 0) once("ready", () => { kit.think("That's way too fast! You'll never make that corner!", FD, 3200); kit.tell("Flick it right, then throw it left!"); }); }
      else { if (gap > -42) once("see", () => kit.think("Headlights? They're catching up fast...", YOU, 3000)); if (gap > 5) once("passed", () => kit.think("An old eighty-six?! Passing ME?", YOU, 3000)); if (j > READY && gap > 0) once("ready", () => kit.think("That's way too fast! It's going to hit the barrier!", YOU, 3200)); }
      if (phase === "bye" && after >= 0 && (after += dt) > 1.1) { after = -1; kit.think(...(mine86() ? ["It swung out the wrong way first... and used its own weight. In THAT old thing?!", FD, 5200] : ["It used its own weight to swing round... Who IS that driver?", YOU, 5200])); }
      if (phase !== "road" || i < FROM - 60 && j < FROM - 60) return;

      // ---------- did it happen? ----------
      const me2 = {}; for (const k of KEEP) me2[k] = s[k]; rec.push({ me: me2, it: pos }); if (rec.length > 6 * RATE) { rec.shift(); flip--; }
      if (!mine86()) { if (j >= FLIP) once("flip", () => { flip = rec.length - 1; }); if (j < LEFT) return; if (gap > 3 && gap < 50 && i > FROM - 30 && told.has("flip")) { return roll(); } phase = "bye"; after = 0; kit.sound("music", "muffle", false); return; }
      if (caught >= 0) { caught += dt; if (caught > 0.6) roll(); return; }
      if (Math.sign(s.angle) !== Math.sign(last)) flip = rec.length - 1; last = s.angle; if (s.wall > 0.3) { side = 0; hit = true; }
      if (i >= FROM && gap < 0 && !s.air && s.onTrack && s.speed > SLOWEST && Math.abs(s.angle) > ENOUGH) { const way = Math.sign(s.angle); if (side && way !== side && clock - sideAt < WITHIN) { caught = 0; } side = way; sideAt = clock; }
      if (i > TO && caught < 0) { phase = "bye"; kit.sound("music", "muffle", false); kit.think(hit ? "Told you. Straight into the barrier." : "Hah! Just an old car after all.", FD, 3600); }
    },
    /** While the clip plays, this moves it on. Returns where your car was at that moment, or null when it's over. */
    play(dt) {
      const c = clip; if (c.at >= c.end) { phase = "bye"; after = 0; ramp = 0; clip = null; it.car.visible = true; document.body.classList.remove("filming"); quiet(); return null; }
      c.at = Math.min(c.end, c.at + dt * RATE * this.speed); if (!c.slammed && c.at >= c.flip) { c.slammed = true; words(4000); } const n = Math.floor(c.at), k = c.at - n, a = rec[n], b = rec[n + 1]; c.me = mix(a.me, b.me, k); c.it = mix(a.it, b.it, k); return c.me;
    },
    /** How fast time runs: slow while the clip plays, slower still at the big moment, and back up to normal as you take over again. */
    get speed() { return clip ? clip.at < clip.flip ? 0.7 : clip.slow : 1; }, pace(dt) { if (ramp >= 1) return 1; ramp = Math.min(1, ramp + dt / 1.1); return 0.3 + 0.7 * ramp * ramp; },
    /** Once a picture. part: how far between two physics steps we are. */
    draw(dt, part) {
      if (!it || phase === "off" || !(dt > 0) && phase !== "clip") return; if (phase === "clip") { if (!clip.it) return; show(clip.it, dt); } else if (pos && it.car.parent) show(was ? mix(was, pos, part) : pos, dt); else return;
    },
    /** Lights, and the other car's engine. s: your car, as drawn. */
    light(s) {
      if (!it?.car.parent || phase === "off") return; const fd = mine86() ? it.car.position : s, h = mine86() ? it.car.rotation.y : s.h, clipOn = phase === "clip", behind = !mine86() ? it.car.position : fd, lit = clipOn ? 1 : goal < 0 || !mine86() ? 1 : 0, near = Math.hypot(it.car.position.x - s.x, it.car.position.z - s.z);
      const from = clipOn ? fd : behind, a = clipOn ? h : it.car.rotation.y; kit.light.color.set("#fff0c8"); kit.light.position.set(from.x + Math.sin(a) * 5, from.y + 1.9, from.z + Math.cos(a) * 5); kit.light.intensity = (clipOn ? mine86() ? 24 : 9 : 30) * lit * clamp((95 - near) / 30);
      kit.sound("hum", "engine", clipOn ? 0.03 : 0.085 * clamp(1 - near / 70) ** 1.5, 130 + (v % 9) * 16 + v * 7);
    },
    film(camera) {
      if (phase !== "clip" || !clip.it) return; const fd = mine86() ? clip.it : clip.me, car = mine86() ? clip.me : clip.it, sin = Math.sin(fd.h), cos = Math.cos(fd.h), t = clip.at / RATE, sway = kit.calm.matches ? 0 : 1, tall = camera.aspect < 1 ? 1.5 : 1;
      const x = fd.x + sin * 1.5, z = fd.z + cos * 1.5; camera.position.set(x + Math.sin(t * 9) * 0.03 * sway, Math.max(fd.y + 1.25, groundHeight(x, z) + 0.9) + Math.sin(t * 13) * 0.025 * sway, z); scratch.set(car.x, car.y + (clip.slammed ? 0.1 : 0.5), car.z); camera.lookAt(scratch);
      const d = camera.position.distanceTo(scratch), want = clamp(2 * Math.atan((clip.slammed ? 2.7 : 4.2) / d) / DEG, 16, 52) * tall; zoom += (want - zoom) * 0.12; camera.fov = zoom; camera.updateProjectionMatrix();
    },
    /** The replay of your best run: puts the other car back where it was, and shows the words again. t: seconds into the lap, m: the memory. Returns how fast time should run. */
    again(t, m, dt) {
      const o = other(id = m.you); it = o; const end = m.from + m.path.length / 4 * 0.1 - 0.2; if (t < m.from || t > end) { kit.scene.remove(o.car); return 1; } if (!o.car.parent) kit.scene.add(o.car);
      const p = poseAt({ path: m.path, gap: 0.1 }, t - m.from); show({ ...p, y: groundHeight(p.x, p.z), speed: Math.hypot(p.vx, p.vz), slip: Math.atan2(Math.sin(p.h - Math.atan2(p.vx, p.vz)), Math.cos(p.h - Math.atan2(p.vx, p.vz))) }, dt); if (t >= m.at && t - dt < m.at) words(2600); return 1 - 0.65 * bump(m.at - 0.5, m.at - 0.2, m.at + 0.5, m.at + 0.9, t);
    },
    stop() { if (phase === "off" && it) { kit.scene.remove(it.car); quiet(); } },
  };
}
