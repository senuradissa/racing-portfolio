// A story for each of these cars, on the way down Mt. Akina: the GT-R, the Devil Z, the white FC, the Sil-Eighty and Dad's three.
// Lines marked "show" are short quotes from Initial D or Wangan Midnight, as fan wikis and quote pages give them. The rest are mine. This file only loads on Akina, in one of those cars.
import * as THREE from "three";
import { bright, softDot } from "./look.js";
import { groundHeight } from "./height.js";
import { CARS } from "./car.js";
import { buildHatch } from "./garage.js";
import { pts, corner, wrap, LENGTH, N, START, FINISH } from "./track.js";
import { plan } from "./duel.js";

const STEP = LENGTH / N, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), soft = (a, b, v) => { const k = clamp((v - a) / (b - a)); return k * k * (3 - 2 * k); };
const along = (list, i) => { if (i <= list[0][0]) return list[0][1]; for (let n = 1; n < list.length; n++) if (i < list[n][0]) { const [a, x] = list[n - 1], [b, y] = list[n]; return x + (y - x) * soft(a, b, i); } return list.at(-1)[1]; };
export const STORY = { ae86: "attack", gtr: "vision", devilz: "devil", fc: "comet", sil80: "blind", pajero: "trip", psport: "trip", altima: "trip" };

/** kit: { lights(on): are your headlights on? Or switch them, shout(big, small, japanese): the big words, scene, ready, sound, smoke, sparks, think, tell, calm } */
export function buildTales(kit) {
  const DOT = softDot([[0, 1], [0.3, 0.5], [0.65, 0.12], [1, 0]]), made = {}, veil = document.createElement("div"); veil.id = "vision"; document.body.append(veil); let tint = "";
  /** Colours the edges of the screen. Each colour is a small picture, painted once: letting the browser work it out on the spot causes a stutter. */
  const shades = {}, shade = (color, clear) => shades[color + clear] ??= (() => { const c = document.createElement("canvas"), g = c.getContext("2d"); c.width = c.height = 128; const q = g.createRadialGradient(64, 64, 0, 64, 64, 113); q.addColorStop(0, color + "00"); if (clear > 0) q.addColorStop(clear / 100 * 0.57, color + "00"); q.addColorStop(1, color + "ff"); if (clear < 0) { g.globalAlpha = 0.5; g.fillStyle = color; g.fillRect(0, 0, 128, 128); g.globalAlpha = 1; } g.fillStyle = q; g.fillRect(0, 0, 128, 128); return `url(${c.toDataURL()})`; })();
  const mood = (color, k, clear = 38) => { if (k > 0 && tint !== color + clear) { tint = color + clear; veil.style.backgroundImage = shade(color, clear); } veil.style.opacity = k; };
  const lamp = (car, color, size, x, y, z) => { const l = new THREE.Sprite(new THREE.SpriteMaterial({ map: DOT, color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); l.scale.setScalar(size); l.position.set(x, y, z); car.add(l); };
  /** Another car. look: "real", "ghost" (see-through light) or "shadow" (pure black). Built once, then reused. */
  function actor(id, look, color = "#9fc4ff", front = "#ffe9b8") {
    const key = id + look + color, a = made[key] ??= (() => {
      const body = id === "hatch" ? buildHatch() : CARS[id].build(), car = new THREE.Group(); car.rotation.order = "YXZ"; body.popups?.open(1); const skin = look === "ghost" ? new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.13, blending: THREE.AdditiveBlending, depthWrite: false }) : look === "shadow" ? new THREE.MeshStandardMaterial({ color: "#030306", roughness: 0.35, metalness: 0.3 }) : null;
      body.car.traverse(o => { o.frustumCulled = false; if (o.isMesh && skin) { o.material = skin; o.castShadow = false; } }); car.add(body.car); for (const x of [-0.7, 0.7]) { lamp(car, bright(front, look === "ghost" ? 0.8 : 1.4), 1.5, x, 0.9, 2.15); lamp(car, bright("#ff2a1f", look === "ghost" ? 0.8 : 1.3), 1, x, 0.9, -2.25); } return { car, wheels: body.wheels, skin };
    })(); return Object.assign(a, { on: false, j: 0, v: 0, off: 0, h: null, slip: 0, x: undefined });
  }
  const put = (a, j, v, off) => { Object.assign(a, { on: true, j, v, off, h: null, slip: 0, x: undefined, z: undefined, free: null }); a.car.visible = true; kit.scene.add(a.car); }, away = a => { if (a) { a.on = false; kit.scene.remove(a.car); } };
  /** Move it one step along the road: how fast, how far to one side, and how far its nose points away from where it's going. */
  function roll(a, dt, want, side, slip, quick = 2.4) {
    a.v += clamp(want - a.v, -34 * dt, 26 * dt); a.j = clamp(a.j + a.v * dt / STEP, 2, N - 8); a.off += (side - a.off) * Math.min(1, dt * quick); a.slip += (slip - a.slip) * Math.min(1, dt * 7);
    const i = Math.floor(a.j), k = a.j - i, p = pts[wrap(i)], q = pts[wrap(i + 1)], aim = pts[wrap(i + 4)], way = Math.atan2(aim.tx, aim.tz); a.h = a.h === null ? way : a.h + Math.atan2(Math.sin(way - a.h), Math.cos(way - a.h)) * Math.min(1, dt * 9); a.px = a.x; a.pz = a.z; a.x = p.x + (q.x - p.x) * k + p.tz * a.off; a.z = p.z + (q.z - p.z) * k - p.tx * a.off; a.px ??= a.x; a.pz ??= a.z;
  }
  const drift = (j, v) => clamp(corner(Math.round(j)) * 4.2 * clamp(v / 14), -0.36, 0.36);

  // ---------- the stories. Each one returns tick(dt, m), called 120 times a second. m: where you are and what you're doing ----------
  const STORIES = {
    /** The GT-R sees another night on this road: Nakazato's race with the eighty-six, and how it ended. */
    vision(t) {
      const R = actor("gtr", "ghost", "#4f74d8"), eight = actor("ae86", "ghost", "#e8f0ff"), WHO = "Nakazato, from another night"; t.cast = [R, eight]; let spun = 0, crash = 0;
      return (dt, m) => {
        if (m.i > 850 && m.i < 1900) t.once("start", () => { put(R, m.me + 62, m.v + 4, 1.4); put(eight, m.me + 50, m.v + 4, -1); t.mood = ["#5d7fd0", 0.55]; t.later(0.6, () => kit.think("Can you keep up with my R?!", WHO, 4200)); }); if (!R.on) return;      // show
        if (m.i > 1230) t.once("battle", () => kit.think("Yes! This is what I was looking for! The way my heart's pounding! This is a battle!!", WHO, 5600));      // show
        if (m.i > 1640) t.once("alive", () => kit.think("I'm so glad to be alive!", WHO, 3600));      // show
        const end = 2112; if (!crash) { const gap = (R.j - m.me) * STEP, goal = along([[850, 42], [1300, 24], [2000, 22]], m.i), v = clamp(m.v + (goal - gap) * 1.4, 7, 40); roll(R, dt, v, along([[2020, 1.2], [2060, 2.4], [2085, 3.4]], R.j), drift(R.j, v)); const lead = along([[1700, -7], [2040, -5], [2078, 5]], R.j), g2 = (eight.j - R.j) * STEP; roll(eight, dt, clamp(R.v + (lead - g2) * 2.2, 5, 44), along([[1700, -0.8], [2026, 0.5], [2045, -4.1], [2085, -3.8], [2110, 0]], eight.j), drift(eight.j, R.v) * 1.25);      // it goes round the inside, wheels in the gutter
          if (R.j > 2052) t.once("brat", () => kit.think("Don't screw around with me, you brat!", WHO, 3000)); if (R.j >= end - 22 && eight.j > R.j) { crash = 0.001; t.slow = 0.4; } }      // show
        else {
          crash += dt; spun = soft(0, 1.15, crash) * 4.1; roll(R, dt, 15 * (1 - soft(0.35, 1.1, crash)), 4.5, 0, 4); R.slip = spun; roll(eight, dt, 26, 0, drift(eight.j, 20)); if (crash < 1) for (const o of [-1, 1]) kit.smoke(R.x + o, R.car.position.y, R.z, 2, 2, 0.9, dt);
          if (crash > 0.62) t.once("bang", () => { kit.sound("crash"); t.mood = ["#ffffff", 0.9]; }); if (crash > 0.62 && crash < 0.95) kit.sparks(R.x, R.car.position.y + 0.6, R.z, 6, 6, 900, dt, 0.6); if (crash > 1) t.slow = 1; const gone = soft(1.5, 2.6, crash); R.skin.opacity = eight.skin.opacity = 0.13 * (1 - gone); t.mood = ["#5d7fd0", 0.55 * (1 - gone)];
          if (crash > 2.6) { away(R); away(eight); R.skin.opacity = eight.skin.opacity = 0.13; t.mood = ["#000000", 0]; t.later(0.8, () => kit.think("...So that's where the R lost. Not tonight.", "You", 4400)); t.done = true; }
        }
      };
    },
    /** The Devil Z tests you. Lift off and it gets closer. Keep your foot down and it lets go. */
    devil(t) {
      const Z = actor("devilz", "shadow", "#000000", "#ff5a3c"); t.cast = [Z]; let brave = 0, near = 0, gap = -60, flick = 0;
      return (dt, m) => {
        if (m.i > 420) t.once("breath", () => { kit.think("The engine's breathing. That's not a figure of speech.", "You", 4200); kit.sound("music", "muffle", true); }); if (m.i < 420) return; flick -= dt; if (flick < 0) { t.dim = Math.random() < 0.28 + 0.4 * near ? 0.08 + Math.random() * 0.4 : 1; flick = kit.calm.matches ? 9 : 0.05 + Math.random() * (t.dim < 1 ? 0.1 : 0.9 - 0.6 * near); } if (kit.calm.matches) t.dim = 1;
        if (m.i > 700) t.once("shadow", () => { put(Z, m.me - 75, m.v, 0); t.later(1.2, () => kit.think("She may be a devil, but I still love her.", "A voice in the car", 4600)); }); if (!Z.on) return;      // show
        const flat = m.gas > 0.85; brave += flat ? dt : -dt * 0.35; brave = Math.max(0, brave); gap += (flat ? -2.2 : 11) * dt; gap = clamp(gap, -58, 2.2); const now = (Z.j - m.me) * STEP; roll(Z, dt, clamp(m.v + (gap - now) * 1.6, 0, 48), gap > -9 ? (m.mine > 0 ? -2.6 : 2.6) : m.mine * 0.6, drift(Z.j, Z.v)); near += (soft(-45, -3, gap) - near) * Math.min(1, dt * 3); t.mood = ["#a00812", kit.calm.matches ? 0.5 * near : near * (0.6 + 0.3 * Math.sin(m.clock * 9))];
        if (gap > -12) t.once("close", () => kit.think("You can refuse as much as you want, but I am like you, Devil Z!", "A voice in the car", 4800)); if (m.i > 1100) t.once("tip", () => kit.tell("Keep your foot down and it'll let go"));      // show
        if (brave > 11 && m.i > 1250 || m.i > 2700) { const won = brave > 11; away(Z); t.dim = 1; t.mood = ["#000000", 0]; kit.sound("music", "muffle", false); kit.sound("slam"); kit.think(won ? "This is my Z now." : "It's gone. It'll be back. It always comes back.", won ? "A voice in the car" : "You", 4800); t.done = true; }      // the first one: show
      };
    },
    /** The White Comet: everyone gets out of the way, and then there's nobody left to chase but yourself. */
    comet(t) {
      const slow = [actor("gt86", "real"), actor("sil80", "real")], me2 = actor("fc", "ghost", "#dfeaff", "#ffffff"), at = plan(160), pace = i => { const k = clamp(Math.round(i) - (START - 9), 0, at.length - 2); return STEP / Math.max(0.01, at[k + 1] - at[k]); }; t.cast = [...slow, me2]; let close = 0, tail = [], drop = 0;
      const sprites = t.extra ??= Array.from({ length: 22 }, () => { const q = new THREE.Sprite(new THREE.SpriteMaterial({ map: DOT, color: bright("#bcd4ff", 0.8), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); q.visible = false; return q; });
      const shout = [["It's the White Comet! Pull over, PULL OVER!", "Red GT86, pulling over"], ["Akagi's White Comet?! Here?! Don't scratch it, don't scratch it...", "Blue Sil-Eighty, pulling over"]];
      return (dt, m) => {
        [[560, 0], [930, 1]].forEach(([from, n]) => { if (m.i > from && m.i < from + 60) t.once("car" + n, () => put(slow[n], m.me + 70 / STEP * 0.9, 9, 1.4)); const c = slow[n]; if (!c.on) return; const gap = (c.j - m.me) * STEP; roll(c, dt, gap > 34 ? 8 : gap > 14 ? 4.5 : 1.5, gap > 36 ? 1.4 : -3.9, 0, 1.3); if (gap < 30) t.once("shout" + n, () => kit.think(...shout[n], 4200)); if (gap < -45) away(c); });
        if (m.i > 1290 && m.i < 1900) t.once("ghost", () => { put(me2, m.me + 30 / STEP, m.v + 5, 0); t.mood = ["#7f9fe0", 0.4]; for (const q of sprites) kit.scene.add(q); kit.think("There's only one car left worth chasing. My own perfect line.", "You", 4800); kit.tell("Stay close to the comet"); }); if (!me2.on) return;
        const gap = (me2.j - m.me) * STEP; roll(me2, dt, clamp(pace(me2.j), m.v - 9, m.v + 9) + (gap < 7 ? (7 - gap) * 3 : gap > 42 ? (42 - gap) * 2 : 0), clamp(corner(Math.round(me2.j) + 8) * 34, -2.6, 2.6), drift(me2.j, me2.v)); close += gap < 17 ? dt : 0; drop += me2.v * dt; if (drop > 1.5) { drop = 0; tail.unshift([me2.x, me2.car.position.y + 0.75, me2.z]); tail.length = Math.min(tail.length, 22); } sprites.forEach((q, n) => { const p = tail[n]; q.visible = !!p; if (p) { q.position.set(...p); q.scale.setScalar(2.1 * (1 - n / 23)); q.material.opacity = 0.75 * (1 - n / 23); } });
        const won = close > 7; if (won || m.i > 3050) { away(me2); for (const q of sprites) { q.visible = false; kit.scene.remove(q); } t.mood = ["#000000", 0]; if (won) { kit.sound("chime", true); kit.think("There will be a changing of the guard one day. Even I can't win forever!", "Ryosuke", 6000); } else kit.think("Still faster than me. Good. I'd be bored otherwise.", "You", 4600); t.done = true; }      // the first one: show
      };
    },
    /**
     * The AE86's blind attack, twice, like in the show. A yellow Civic blocks every move, because it can see your headlights in its mirrors. So switch them off.
     * Later it takes the lead back, and it won't be fooled again. Then, right at the last corner, a cat runs across the road.
     */
    attack(t) {
      const C = actor("hatch", "real"), THEM = "Yellow Civic, in front", LATER = 2830, CAT = 3384; t.cast = [C]; let part = 1, dark = 0, side = 0, lost = false, cat = null, run = 0, past = 0, beaten = false; t.extra ??= [];
      const kitten = () => { const g = new THREE.Group(), fur = new THREE.MeshStandardMaterial({ color: "#c98a45", roughness: 0.9 }), eye = new THREE.MeshBasicMaterial({ color: bright("#c8ff8a", 2) }), add = (geo, x, y, z, m = fur) => { const q = new THREE.Mesh(geo, m); q.position.set(x, y, z); g.add(q); return q; }; add(new THREE.SphereGeometry(0.2, 12, 8).scale(0.8, 0.85, 1.7), 0, 0.3, 0); add(new THREE.SphereGeometry(0.15, 12, 8), 0, 0.48, 0.36); for (const s of [-1, 1]) { add(new THREE.ConeGeometry(0.05, 0.11, 4), s * 0.08, 0.63, 0.35); add(new THREE.SphereGeometry(0.025, 6, 5), s * 0.06, 0.5, 0.49, eye); for (const z of [-0.2, 0.22]) add(new THREE.CylinderGeometry(0.03, 0.03, 0.26, 6), s * 0.08, 0.13, z); } add(new THREE.CylinderGeometry(0.025, 0.035, 0.45, 6), 0, 0.5, -0.38).rotation.x = -0.7; g.scale.setScalar(2); return g; };
      const attacked = () => { t.slow = 0.35; past = 0.001; kit.lights(true); kit.shout("BLIND ATTACK!", "", "ブラインドアタック"); };
      return (dt, m) => {
        if (m.i > 1405 && m.i < 1700) t.once("come", () => { put(C, m.me + 66 / STEP, m.v * 0.85, 0); kit.think("A yellow Civic... and it's not letting anyone past.", "You", 3600); }); if (!C.on) return;
        const gap = (C.j - m.me) * STEP, off = !kit.lights(); dark = off ? dark + dt : 0; if (past) { past += dt; if (past > 0.85) t.slow = 1; if (past > 8) past = 0; } const block = clamp(m.mine * 1.05, -3.1, 3.1);
        if (part === 1) {                                                // the first time: it has no idea
          const gone = dark > 0.55; if (gap < 15 && m.i < 2000) t.once("block", () => { kit.think("Every time I move, it moves! It can see my lights in its mirrors...", "You", 4200); t.later(2.4, () => { if (part === 1 && kit.lights()) kit.tell(kit.touch ? "Shut your pop-up lights, from the menu" : "Press L to shut your lights and disappear"); }); });
          if (gone && !lost) { side = m.mine > 0.3 ? -2.9 : m.mine < -0.3 ? 2.9 : Math.sign(corner(Math.round(C.j) + 20) || 1) * -2.9; if (gap < 30) t.once("lost", () => kit.think("The Eight-Six is gone?! Where are its lights?!", THEM, 2600)); } lost = gone && gap < 30; if (lost && gap < 3.5) t.once("hear", () => kit.think("That sound... that's not MY engine. Where is it?!", THEM, 2600));
          t.mood = ["#000000", lost ? 0.45 : 0]; roll(C, dt, lost ? clamp(m.v - (gap > 4 ? 6 : 3.2), 5, 36) : clamp(m.v + (along([[1405, 56], [1560, 8]], m.i) - gap) * 1.8, 0, 46), lost ? side : block, drift(C.j, C.v), lost ? 2 : 4.5);
          if (gap < -3) { beaten = off; part = 2; t.mood = ["#000000", 0]; if (off) { attacked(); t.later(2.2, () => kit.think("It was right NEXT to me! With its lights OFF! Who DOES that?!", "Yellow Civic, behind you", 4600)); } } if (m.i > LATER) part = 3;
        } else if (part === 2) {                                         // it follows you through the five hairpins, then takes the lead back
          const goal = along([[2600, -13], [LATER, 9]], m.i); roll(C, dt, clamp(m.v + (goal - gap) * 1.5, 0, 48), Math.abs(gap) < 9 ? (m.mine > 0 ? -2.8 : 2.8) : m.mine * 0.4, drift(C.j, C.v)); if (gap > 4) { part = 3; t.once("back", () => kit.think("Nice trick. Now give me my road back.", THEM, 3600)); }
        } else if (part === 3) {                                         // the second time: it knows. But it doesn't know about the cat
          if (m.i > LATER + 90 && gap > 0) t.once("again", () => { kit.think(beaten ? "One more time." : "It's still blocking me. I have to disappear.", "You", 2800); if (kit.lights()) kit.tell(kit.touch ? "Shut your pop-up lights again" : "Press L. Lights off, one more time"); }); if (dark > 0.55 && gap < 20 && m.i > LATER + 90) t.once("knows", () => kit.think("Lights off again? I know you're there. I won't fall for it twice!", THEM, 3800)); t.mood = ["#000000", off ? 0.45 : 0];
          if (!cat && m.i > CAT - 34 && gap > 0) { cat = t.cat ??= kitten(); if (!t.extra.includes(cat)) t.extra.push(cat); run = 0; kit.scene.add(cat); } const scared = cat && run > 0.3;
          roll(C, dt, scared ? 3.5 : clamp(m.v + (8 - gap) * 1.8, 0, 46), scared ? 3.6 : block, scared ? 0.4 : drift(C.j, C.v), scared ? 6 : 4.5); if (scared) t.once("cat", () => kit.think("A CAT?!", THEM, 2200));
          if (gap < -3) { part = 4; t.mood = ["#000000", 0]; if (off) attacked(); t.later(off ? 2.2 : 0.3, () => kit.think(off ? "I had that. I HAD that! ...Was that a CAT?!" : "...Thanks, cat.", off ? "Yellow Civic, behind you" : "You", 4600)); }
        } else { roll(C, dt, clamp(m.v - 7, 0, 40), m.mine > 0 ? -2.8 : 2.8, drift(C.j, C.v)); if (gap < -58) away(C); }
        if (cat) { run += dt; const p = pts[wrap(CAT)], x = 6 - run * 6.2; cat.visible = run < 2.2; cat.position.set(p.x + p.tz * x, groundHeight(p.x + p.tz * x, p.z - p.tx * x) + Math.abs(Math.sin(run * 16)) * 0.18, p.z - p.tx * x); cat.rotation.y = Math.atan2(-p.tz, p.tx); }
      };
    },
    /** The blind attack. Somewhere on the way down the lights go out, somewhere different every time, and your co-driver has to get you through. */
    blind(t) {
      const chase = actor("ae86", "real"); t.cast = [chase]; const spots = [[940, 1390], [1590, 1890], [2110, 2640], [2710, 3100]], where = Math.floor(Math.random() * spots.length), [from, to] = spots[where], SAY = "Sayuki, next to you", calls = []; let bumped = false;
      for (let i = from; i < to + 40; i++) { const k = corner(i); if (Math.abs(k) < 0.02) continue; const a = i, side = Math.sign(k); let turn = 0, most = 0; while (Math.sign(corner(i)) === side && Math.abs(corner(i)) > 0.012 && i < to + 120) { turn += Math.abs(corner(i)) * STEP * 57.3; most = Math.max(most, Math.abs(corner(i))); i++; } if (turn > 30) calls.push({ at: a, text: `${side > 0 ? "LEFT" : "RIGHT"}${turn > 125 ? ", hairpin! Brake, brake, BRAKE!" : turn > 75 ? "! Tight one!" : ", easy. Keep it in."}` }); }
      return (dt, m) => {
        if (m.i > from - 330) t.once("behind", () => { put(chase, m.me - 60, m.v, 0); kit.think("The Eight-Six behind us is a monster!", "Mako, driving", 3800); });      // show
        if (m.i > from - 120) t.once("weight", () => kit.think("You're giving me a 49 kilo handicap!", "Mako, driving", 3200));      // show
        if (chase.on) { const gap = (chase.j - m.me) * STEP; roll(chase, dt, clamp(m.v + ((m.i > to ? -60 : -15) - gap) * 1.2, 0, 46), m.mine * 0.5, drift(chase.j, chase.v) * 1.2); if (m.i > to && gap < -55) away(chase); }
        if (m.i > from - 30 && m.i < to) { t.once("off", () => { kit.sound("blip", 300, 0.25, 0.1, "square", 60); kit.think("Lights OFF! Just listen to me and turn when I say!", SAY, 2600); }); t.dim += (0.02 - t.dim) * Math.min(1, dt * 14); t.mood = ["#000000", 0.96, -45]; }
        for (const c of calls) if (m.i > from && m.me + m.v * 1.15 / STEP > c.at && m.me < c.at + 10) t.once("c" + c.at, () => kit.think(c.text, SAY, 1900)); if (m.wall > 0.3 && m.i > from && m.i < to && !bumped) { bumped = true; kit.think("MAKO! That was a WALL!", SAY, 2200); }
        if (m.i >= to) { t.dim = 1; t.mood = ["#000000", 0]; t.once("on", () => kit.think(bumped ? "We're alive! Never let me do that again. ...Again?" : "Perfect! Nobody knows this road like us! ...Wait. This isn't Usui.", SAY, 5200)); if (!chase.on) t.done = true; }
      };
    },
    /** The family trip. Get everyone to the bottom with the snacks still in the box, before it's too late for the toilet. */
    trip(t, id) {
      const KID = "From the back seat", DAD = "Dad"; let snacks = 1, last = null, spilt = 0; t.cast = []; const first = { pajero: "Can we go OFF the road? It's a Pajero!", psport: "Why does this one smell like the year 2000?", altima: "Can I sit in the front? It's got a SPOILER." }[id];
      t.finish = time => { const late = time > 215, mess = snacks < 0.35, line = mess && late ? "No snacks left. And... we need a new seat cover." : mess ? "We made it! There are chips in my hair. There are chips EVERYWHERE." : late ? "The snacks are fine. I am not fine. Nobody look at me." : "WE'RE HERE! And I saved you the last one, Dad."; kit.think(line, KID, 6500); setTimeout(() => kit.tell(`Snacks left: ${Math.round(snacks * 100)}%${late ? ", and a bit too late" : mess ? "" : ". Best trip ever"}`), 2600); };
      return (dt, m) => {
        const say = (at, key, text, who, ms = 3600) => { if (m.i > at && m.i < at + 160) t.once(key, () => kit.think(text, who, ms)); }; say(130, "go", "Seatbelts on? Snacks in the box? Okay. Let's go.", DAD, 4200); say(430, "first", first, KID, 4200); say(760, "yet1", "Are we there yet?", KID, 2600); say(900, "no1", "No.", DAD, 2200); say(1330, "yet2", "Are we there NOW?", KID, 2600); say(1470, "no2", "It has been ONE minute.", DAD, 3000); say(2290, "toilet", "...I need to pee.", KID, 3400); say(2420, "bottom", "There's one at the bottom. Hold on. HOLD ON.", DAD, 4200); say(2900, "fast", "Dad. Dad. DAD. Faster. But also SMOOTHER.", KID, 4200);
        const turn = last === null ? 0 : Math.atan2(Math.sin(m.h - last), Math.cos(m.h - last)) / dt; last = m.h; const g = Math.abs(turn * m.v), over = Math.max(0, g - 10) * 0.013 + (m.wall > 0.3 ? 0.35 : 0); t.g = (t.g ?? 0) + (over - (t.g ?? 0)) * Math.min(1, dt * 5); snacks = clamp(snacks - t.g * dt); spilt += t.g * dt;
        if (m.wall > 0.3) t.once("juice", () => kit.think("MY JUICE!", KID, 2200)); else if (spilt > 0.25) t.once("chips", () => kit.think("The chips! The chips are ESCAPING!", KID, 3000)); t.snacks = snacks;
      };
    },
  };

  let humming = false, tale = null, run = null, clock = 0, waits = [], lastI = -1, state = "off";
  function cancel() { if (state === "off") return; if (tale) { for (const a of tale.cast ?? []) { away(a); if (a.skin?.transparent) a.skin.opacity = 0.13; } for (const q of tale.extra ?? []) kit.scene.remove(q); } if (tale && !tale.done) kit.sound("music", "muffle", false); tale = run = null; waits = []; state = "off"; mood("#000000", 0); }
  return {
    get on() { return state !== "off" && !tale?.done; }, cancel, get snacks() { return tale?.snacks ?? null; },
    /** How bright your headlights are allowed to be, and how fast time runs. */
    get dim() { return tale?.dim ?? 1; }, get slow() { return tale?.slow ?? 1; },
    async begin(id) {
      cancel(); state = "loading"; const told = new Set(), t = { dim: 1, slow: 1, mood: ["#000000", 0], done: false, once(key, job) { if (!told.has(key)) { told.add(key); job(); } }, later(s, job) { waits.push([clock + s, job]); } }; const go = STORIES[STORY[id]](t, id);
      for (const a of t.cast) if (!a.warm) { await kit.ready(a.car); a.warm = true; } if (state !== "loading") return; tale = t; run = go; lastI = -1; state = "on"; t.id = id;
    },
    tick(dt, s, gas) {
      if (state !== "on") return; clock += dt; for (const w of waits.filter(w => w[0] <= clock)) { waits.splice(waits.indexOf(w), 1); w[1](); } const i = s.near.i; if (lastI >= 0 && Math.abs(i - lastI) > 60) return cancel(); lastI = i; if (tale.done) return;
      const p = pts[i]; run(dt, { i, me: i + ((s.x - p.x) * p.tx + (s.z - p.z) * p.tz) / STEP, v: Math.max(0, s.vx * p.tx + s.vz * p.tz), mine: (s.x - p.x) * p.tz - (s.z - p.z) * p.tx, gas, wall: s.wall, h: s.h, clock });
    },
    /** You've reached the bottom. */
    finish(time) { if (state === "on" && tale.finish) { tale.finish(time); tale.done = true; } },
    draw(dt, part, s) {
      if (state !== "on") return; mood(...tale.mood); let loud = 0, v = 0; for (const a of tale.cast) if (a.on && a.x !== undefined) {
        const x = a.px + (a.x - a.px) * part, z = a.pz + (a.z - a.pz) * part, h = a.h + a.slip, sin = Math.sin(h) * 1.5, cos = Math.cos(h) * 1.5; a.car.position.set(x, groundHeight(x, z), z); a.car.rotation.set(-Math.atan((groundHeight(x + sin, z + cos) - groundHeight(x - sin, z - cos)) / 3), h, Math.atan((groundHeight(x + cos, z - sin) - groundHeight(x - cos, z + sin)) / 3)); a.turn = (a.turn ?? 0) + a.v * dt * 2; for (const w of a.wheels) { w.roll.rotation.x = a.turn; w.pivot.rotation.y = w.front ? clamp(-a.slip, -0.6, 0.6) : 0; }
        const l = clamp(1 - Math.hypot(x - s.x, z - s.z) / 65) ** 1.5; if (l > loud) { loud = l; v = a.v; }
      } if (tale.cast.some(a => a.on) || humming) kit.sound("hum", "engine", 0.07 * loud, 140 + (v % 8) * 18 + v * 8); humming = tale.cast.some(a => a.on);      // leave it alone otherwise: in the AE86 the inertia drift uses it first
    },
  };
}
