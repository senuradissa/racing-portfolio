// Backfire: fuel that didn't burn in the engine goes off in the hot exhaust instead. Once with a bang when the power comes back after a gear change,
// and as a string of small pops when you lift off after a hard pull (the overrun).
import * as THREE from "three";
import { bright, softDot } from "./look.js";

/*
 * pipes: where each exhaust ends [left, up, back] in metres, before the car is scaled up.  size: how big the flame is
 * bang: [how loud, pitch of the thump, pitch of the crack].  often: how likely a gear change is to set it off.  blue: how much of the flame burns blue
 * pops: [how likely a lift is to set off the small ones, the most you can get]
 * The F1 car and the tofu truck aren't in here, so they never do it.
 */
const CARS = {
  ae86: { pipes: [[0.45, 0.2, -2.04]], size: 0.72, bang: [0.5, 150, 2300], often: 0.75, blue: 0.25, pops: [0.3, 3] },
  rx7: { pipes: [[-0.51, 0.24, -2.16]], size: 1.25, bang: [0.85, 118, 1900], often: 1, blue: 0.1, pops: [0.9, 6] },      // rotaries are famous for it: they pass a lot of unburnt fuel
  fc: { pipes: [[0.53, 0.21, -2.2], [-0.53, 0.21, -2.2]], size: 1.1, bang: [0.8, 105, 1650], often: 1, blue: 0.1, pops: [0.9, 6] },
  sil80: { pipes: [[-0.48, 0.24, -2.26]], size: 1, bang: [0.7, 112, 1700], often: 0.9, blue: 0.2, pops: [0.6, 5] },
  gtr: { pipes: [[0.5, 0.25, -2.26]], size: 1.05, bang: [0.7, 98, 1500], often: 0.85, blue: 0.3, pops: [0.5, 4] },
  devilz: { pipes: [[0.53, 0.3, -2.12]], size: 1.5, bang: [1, 82, 1400], often: 1, blue: 0.15, pops: [0.9, 6] },
  gt86early: { pipes: [[0.545, 0.318, -2], [-0.545, 0.318, -2]], size: 0.6, bang: [0.35, 135, 1700], often: 0.3, blue: 0.3, pops: [0.18, 3] },      // the standard exhaust keeps nearly all of it quiet
  gt86: { pipes: [[0.56, 0.325, -2.08], [-0.56, 0.325, -2.08]], size: 0.95, bang: [0.7, 120, 1800], often: 0.9, blue: 0.35, pops: [0.55, 4] },
};
// for the pops. Revs are a share of the redline, times are in seconds
const HIGH = 0.6, LOW = 0.45, QUICK = 0.3, between = (a, b) => a + Math.random() * (b - a);

export function buildBackfire() {
  const group = new THREE.Group(), dot = softDot([[0, 1], [0.25, 0.75], [0.6, 0.2], [1, 0]]), glow = color => new THREE.SpriteMaterial({ map: dot, color, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false });
  const white = glow(bright("#fff2c8", 5)), orange = glow(bright("#ff7a1e", 3.2)), blue = glow(bright("#4f86ff", 2.4)), pipes = [0, 1].map(() => { const g = new THREE.Group(), parts = [white, orange, orange, blue].map(m => { const s = new THREE.Sprite(m); g.add(s); return s; }); g.visible = false; group.add(g); return { g, parts }; });
  let car = null, queue = [], lit = 0, power = 0, long = 0.1, seed = 0;
  let heat = 0, need = 1.7, sinceHard = 9, off = 0, rest = 0, burst = [];      // heat = how long you've been hard on the throttle at high revs
  const quiet = () => { heat = 0; sinceHard = 9; off = 0; burst = []; };
  return {
    group,
    /** Move the flames to another car's exhausts. */
    use(id) { car = CARS[id] ?? null; queue = []; lit = 0; rest = 0; quiet(); pipes.forEach((p, i) => { const at = car?.pipes[i]; p.on = !!at; p.g.visible = false; if (at) p.g.position.set(...at); }); },
    /** A gear change has just finished with the throttle open. hard: 0-1, from the revs and the throttle. bang() makes the noise. Returns false if this one stays quiet. */
    shift(hard, bang) {
      if (!car || Math.random() > car.often * (0.45 + 0.55 * hard)) return false; const shots = Math.random() < 0.42 * hard ? 2 : 1; queue = [];
      for (let k = 0; k < shots; k++) { const strong = (k ? 0.6 : 1) * (0.6 + 0.4 * hard) * (0.85 + Math.random() * 0.3); queue.push({ wait: k * (0.075 + Math.random() * 0.05), strong }); bang(car.bang, strong, queue[k].wait); } return true;
    },
    /** Forget the last few seconds, because the car has just been swapped for the one in a replay, or back. */
    quiet,
    /**
     * The overrun. Called once a picture with the throttle and the revs. Each pop goes off at its own moment instead of being planned ahead, so they stop the instant you're back on the throttle.
     * flicker: false leaves out the flames. pop() makes the noise.
     */
    overrun(dt, gas, revs, flicker, pop) {
      if (!car || !(dt > 0)) return; rest = Math.max(0, rest - dt);
      if (gas > 0.8) { sinceHard = 0; off = 0; burst = []; heat = Math.max(0, Math.min(need, heat + (revs > HIGH ? dt : -dt))); return; }
      sinceHard += dt; if (gas > 0.2) { off = 0; burst = []; if (sinceHard > QUICK) heat = 0; return; }
      const was = off; off += dt;
      if (was < 0.05 && off >= 0.05) {                                          // off the throttle for real, not just for one picture
        const ready = heat >= need && sinceHard - off < QUICK && revs > HIGH && rest === 0, [chance, most] = car.pops; heat = 0;
        if (ready && Math.random() < chance) {
          const n = 2 + Math.floor(Math.random() * (most - 1)), gaps = Array.from({ length: n }, () => between(0.35, 1.65)), spread = between(0.75, 1.15), all = gaps.reduce((a, b) => a + b, 0), big = Math.random() < 0.35; let at = 0;
          burst = gaps.map((g, k) => { const wait = at; at += g / all * spread; return { wait, strong: k ? between(0.3, 0.6) : big ? between(0.85, 1) : between(0.45, 0.65) }; }); need = between(1.5, 2); rest = spread + between(1.5, 3);
        }
      }
      if (revs < LOW) burst = []; for (const p of burst) p.wait -= dt;
      while (burst.length && burst[0].wait <= 0) { const { strong } = burst.shift(); pop(car.bang, strong); if (flicker) { power = strong * 0.6; long = lit = 0.04 + 0.03 * strong; seed = Math.random() * 9; } }
    },
    /** Called once a picture. Returns how brightly it's lighting up the road, 0-1. */
    update(dt) {
      if (!car) return 0; for (const q of queue) { q.wait -= dt; if (q.wait <= 0 && !q.done) { q.done = true; power = q.strong; long = 0.07 + 0.05 * q.strong; lit = long; seed = Math.random() * 9; } }
      lit = Math.max(0, lit - dt); const k = lit / long, show = k > 0;
      for (const p of pipes) { p.g.visible = show && p.on; if (!p.g.visible) continue; const grow = Math.min(1, (1 - k) * 4 + 0.45), s = car.size * power * (0.55 + 0.45 * k), jump = Math.sin(seed + lit * 190) * 0.05, [core, near, far, cold] = p.parts; core.scale.setScalar(0.2 * s); core.position.z = -0.05; near.scale.set(0.34 * s, 0.28 * s, 1); near.position.set(jump * 0.4, 0, -0.16 * s * grow); far.scale.set(0.5 * s, 0.34 * s, 1); far.position.set(jump, jump * 0.4, -0.42 * s * grow); cold.scale.setScalar(0.3 * s * car.blue * 3); cold.position.z = -0.02; }
      return show && power ? k * power * Math.min(1.3, car.size) : 0;
    },
  };
}
