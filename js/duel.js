// The mystery driver of Mt. Akina. Beat their time and they want a race. They look at the time you've just set, and go a few seconds faster. Win, and their car is yours.
// This file only loads when somebody is fast enough.
import * as THREE from "three";
import { bright, softDot } from "./look.js";
import { groundHeight } from "./height.js";
import { CARS } from "./car.js";
import { pts, corner, wrap, HALF, N, START, FINISH, LENGTH } from "./track.js";

const EASIER = [1, 0.65, 0.4, 0.25];                                 // how much of that gap is left after each race you lose
/** How many seconds faster than you they go. About 5 if you only just beat the time, down to 2 if you were a fifth quicker than it, because the last few seconds are the hardest to find. */
export const gap = (time, beat, lost) => Math.max(0.5, (5 - 3 * Math.min(1, Math.max(0, 1 - time / beat) / 0.2)) * EASIER[Math.min(lost, EASIER.length - 1)]);
const STEP = LENGTH / N, GRID = START - 9, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
/** When the mystery car passes each slice of road, in seconds after the green light, so that it takes exactly `time` from the start line to the finish. */
export function plan(time) {
  const run = k => {                                                   // k: how brave it is. Fast on the straights, slower where the road bends, and it can only speed up and slow down so quickly
    const v = []; for (let i = GRID; i < N; i++) v.push(Math.min(46, Math.sqrt(17 / Math.max(0.004, Math.abs(corner(i))))) * k); v[0] = 0.5; for (let i = 1; i < v.length; i++) v[i] = Math.min(v[i], Math.sqrt(v[i - 1] ** 2 + 2 * 12 * STEP)); for (let i = v.length - 2; i > 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[i + 1] ** 2 + 2 * 19 * STEP));
    const at = [0]; for (let i = 1; i < v.length; i++) at.push(at[i - 1] + STEP * 2 / (v[i] + v[i - 1])); return at;
  };
  let lo = 0.1, hi = 5; for (let i = 0; i < 40; i++) { const k = (lo + hi) / 2, at = run(k); at[FINISH - GRID] - at[START - GRID] > time ? lo = k : hi = k; } return run(hi);
}

/**
 * kit: { scene, camera, world, calm, ready, sound, fade, fmt, car(), beat(): the time this car had to beat, toTop(side), locked(), win() }
 * Goes through: talking -> black screen -> lights and race -> talking -> the prize.
 */
export function buildDuel(kit) {
  const box = document.getElementById("story"), who = box.querySelector("b"), words = box.querySelector("span"), whole = box.querySelector("p"), SIDE = 0.48;
  const group = new THREE.Group(), body = CARS.ecolo.build(), paint = new THREE.MeshStandardMaterial({ color: "#07080c", roughness: 0.3, metalness: 0.4, transparent: true }), DOT = softDot([[0, 1], [0.3, 0.5], [0.65, 0.12], [1, 0]]);
  body.car.traverse(o => { if (o.isMesh) { o.material = paint; o.castShadow = false; } o.frustumCulled = false; }); const car = new THREE.Group(); car.rotation.order = "YXZ"; car.add(body.car); group.add(car);
  const light = (color, size, x, y, z) => { const l = new THREE.Sprite(new THREE.SpriteMaterial({ map: DOT, color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); l.scale.setScalar(size); l.position.set(x, y, z); car.add(l); return l; }, lamps = [light(bright("#ffe9b8", 1.5), 2, 0.57, 1.13, 1.75), light(bright("#ffe9b8", 1.5), 2, -0.57, 1.13, 1.75), light(bright("#ff2a1f", 1.5), 1.3, 0.55, 1.3, -2.05), light(bright("#ff2a1f", 1.5), 1.3, -0.55, 1.3, -2.05), light(bright("#4f9bff", 2), 1, 0, 2.62, -0.5)];      // the blue one is a clue
  let phase = "off", t = 0, lines = [], n = 0, typed = 0, after = null, holding = false, at = [], i = 0, clock = 0, h = null, off = 0, target = 0, shown = 1, result = null; const lost = {};      // races lost in each car

  function talk(list, next, hold = true) { lines = list; n = 0; after = next; holding = hold; phase = "talk"; line(); }
  function line() { t = typed = 0; who.textContent = lines[n][0]; whole.textContent = lines[n].join(": "); words.textContent = ""; box.hidden = false; box.classList.remove("thought"); box.classList.toggle("quiet", !holding); requestAnimationFrame(() => box.classList.add("show")); }
  function next() { if (phase !== "talk") return; if (typed < lines[n][1].length) { typed = 1e4; words.textContent = lines[n][1]; return; } if (++n < lines.length) return line(); hush(); const go = after; after = null; phase = "off"; go?.(); }
  function hush() { if (box.classList.contains("thought")) return; box.classList.remove("show"); box.hidden = true; }
  const gone = () => { kit.scene.remove(group); kit.sound("hum", "engine", 0, 200); };
  /** Call the whole thing off. Once you've won, nothing can take it away. */
  function cancel() { if (phase === "off" && !holding || result === "won") return; phase = "off"; holding = false; lines = []; after = null; hush(); gone(); kit.fade(0); }
  // while they're talking, every key only moves the conversation on. Escape says no
  const key = e => { if (!holding || phase !== "talk" && e.code === "KeyP") return; if (phase !== "talk") { e.preventDefault(); e.stopImmediatePropagation(); return; } if (e.type === "keydown") { if (e.code === "Escape" && result === null) cancel(); else if (!e.repeat) next(); } e.preventDefault(); e.stopImmediatePropagation(); };
  addEventListener("keydown", key, true); box.addEventListener("pointerdown", e => { e.stopPropagation(); next(); });

  function place() {
    while (i < at.length - 2 && at[i + 1] < clock) i++; const k = clamp((clock - at[i]) / (at[i + 1] - at[i])), j = GRID + i, p = pts[wrap(j)], q = pts[wrap(j + 1)], x = p.x + (q.x - p.x) * k + p.tz * off, z = p.z + (q.z - p.z) * k - p.tx * off, aim = pts[wrap(j + 4)], want = Math.atan2(aim.tx, aim.tz); return { j: j + k, x, z, want };
  }
  return {
    get on() { return phase !== "off"; }, get holding() { return holding; }, get racing() { return phase === "race"; }, cancel,
    /** You've just been quick enough. time: yours. */
    begin(time) {
      const tries = lost[kit.car()] ?? 0; target = Math.round((time - gap(time, kit.beat(), tries)) * 1000) / 1000; result = null; talk([["???", tries ? `${kit.fmt(time)}. Back again? I like that.` : `${kit.fmt(time)}. So you're the one who beat my time.`], ["???", `I can do ${kit.fmt(target)}. Come back up to the top, and let's settle this properly.`]], async () => {
        phase = "black"; t = 0; holding = true; at = plan(target); i = 0; clock = 0; h = null; off = -SIDE * HALF; shown = 1; await kit.ready(group); if (phase !== "black") return; while (t < 0.75) await new Promise(r => setTimeout(r, 30)); if (phase !== "black") return;
        kit.toTop(SIDE * HALF); kit.scene.add(group); phase = "race"; holding = false; t = 0;
      });
    },
    /** You crossed the finish line. Returns true if this was the race. */
    finished() {
      if (phase !== "race") return false; result = "won"; lost[kit.car()] = 0; kit.prepare().catch(() => {}); kit.sound("chime", true);
      talk([["???", "...No way."], ["???", "I've never lost on this mountain. Fine. A deal's a deal."], ["???", "The car's yours. Take good care of it."]], () => { phase = "prize"; t = 0; holding = true; }); return true;
    },
    update(dt, s) {
      if (phase === "off" || !(dt > 0)) return; t += dt;
      if (phase === "talk") { const text = lines[n][1]; if (typed < text.length) { typed = kit.calm.matches ? 1e4 : typed + dt * 38; words.textContent = text.slice(0, Math.floor(typed)); } if (t > 2 + text.length * 0.07) { typed = 1e4; next(); } }
      if (phase === "black") kit.fade(clamp(t / 0.7)); if (phase === "race" && t < 1.2) kit.fade(1 - clamp(t / 0.9));
      if (phase === "prize") { kit.fade(t < 1 ? clamp(t / 0.8) : 1 - clamp((t - 1.3) / 0.9)); if (t >= 1 && result === "won") { result = "given"; gone(); kit.win(); if (phase !== "prize") return; } if (t > 2.3) { kit.fade(0); talk([["Ecolo-AV", "Hello. I'm a capstone project. I have no idea how I got up here."]], () => { holding = false; }, false); } return; }
      if (!group.parent) return;
      if (!kit.locked()) clock += dt; const p = place(), gap = (p.j - s.near.i) * STEP, mine = (s.x - pts[s.near.i].x) * pts[s.near.i].tz - (s.z - pts[s.near.i].z) * pts[s.near.i].tx; if (Math.abs(gap) < 12 && clock > 2) off += ((mine > 0 ? -1 : 1) * SIDE * HALF - off) * Math.min(1, dt * 1.6);      // it gives you room
      h = h === null ? p.want : h + Math.atan2(Math.sin(p.want - h), Math.cos(p.want - h)) * Math.min(1, dt * 8); car.position.set(p.x, groundHeight(p.x, p.z), p.z); car.rotation.y = h; car.rotation.x = -Math.atan((groundHeight(p.x + Math.sin(h) * 1.5, p.z + Math.cos(h) * 1.5) - groundHeight(p.x - Math.sin(h) * 1.5, p.z - Math.cos(h) * 1.5)) / 3);
      const close = Math.hypot(p.x - s.x, p.z - s.z), ended = p.j > N - 12 ? 0 : 1; shown += ((close < 3.4 ? 0.3 : 1) * ended - shown) * Math.min(1, dt * 6); paint.opacity = shown; for (const l of lamps) l.material.opacity = shown; const v = clock > 0 ? STEP / Math.max(0.01, at[i + 1] - at[i]) : 0; kit.sound("hum", "engine", 0.07 * shown * clamp(1 - Math.abs(gap) / 60) ** 1.5, 180 + v * 17);      // you can drive through it, and it turns see-through when you do
      if (phase === "race" && p.j >= FINISH) { result = "lost"; lost[kit.car()] = (lost[kit.car()] ?? 0) + 1; kit.sound("blip", 330, 0.5, 0.1, "triangle", 165); talk([["???", "Too slow."], ["???", `Set me another good time and you'll get another go. I might even take it a little easier.`]], () => { gone(); }, false); }
    },
  };
}
