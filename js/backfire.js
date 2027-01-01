// Backfire: when the power comes back after a gear change, fuel that didn't burn in the engine goes off in the hot exhaust instead.
import * as THREE from "three";
import { bright, softDot } from "./look.js";

/*
 * pipes: where each exhaust ends [left, up, back] in metres, before the car is scaled up.  size: how big the flame is
 * bang: [how loud, pitch of the thump, pitch of the crack].  often: how likely a gear change is to set it off.  blue: how much of the flame burns blue
 * The F1 car and the tofu truck aren't in here, so they never do it.
 */
const CARS = {
  ae86: { pipes: [[0.45, 0.2, -2.04]], size: 0.72, bang: [0.5, 150, 2300], often: 0.75, blue: 0.25 },
  rx7: { pipes: [[-0.51, 0.24, -2.16]], size: 1.25, bang: [0.85, 118, 1900], often: 1, blue: 0.1 },      // rotaries are famous for it: they pass a lot of unburnt fuel
  fc: { pipes: [[0.53, 0.21, -2.2], [-0.53, 0.21, -2.2]], size: 1.1, bang: [0.8, 105, 1650], often: 1, blue: 0.1 },
  sil80: { pipes: [[-0.48, 0.24, -2.26]], size: 1, bang: [0.7, 112, 1700], often: 0.9, blue: 0.2 },
  gtr: { pipes: [[0.5, 0.25, -2.26]], size: 1.05, bang: [0.7, 98, 1500], often: 0.85, blue: 0.3 },
  devilz: { pipes: [[0.53, 0.3, -2.12]], size: 1.5, bang: [1, 82, 1400], often: 1, blue: 0.15 },
  gt86: { pipes: [[0.56, 0.325, -2.08], [-0.56, 0.325, -2.08]], size: 0.95, bang: [0.7, 120, 1800], often: 0.9, blue: 0.35 },
};

export function buildBackfire() {
  const group = new THREE.Group(), dot = softDot([[0, 1], [0.25, 0.75], [0.6, 0.2], [1, 0]]), glow = color => new THREE.SpriteMaterial({ map: dot, color, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false });
  const white = glow(bright("#fff2c8", 5)), orange = glow(bright("#ff7a1e", 3.2)), blue = glow(bright("#4f86ff", 2.4)), pipes = [0, 1].map(() => { const g = new THREE.Group(), parts = [white, orange, orange, blue].map(m => { const s = new THREE.Sprite(m); g.add(s); return s; }); g.visible = false; group.add(g); return { g, parts }; });
  let car = null, queue = [], lit = 0, power = 0, long = 0.1, seed = 0;
  return {
    group,
    /** Move the flames to another car's exhausts. */
    use(id) { car = CARS[id] ?? null; queue = []; lit = 0; pipes.forEach((p, i) => { const at = car?.pipes[i]; p.on = !!at; p.g.visible = false; if (at) p.g.position.set(...at); }); },
    /** A gear change has just finished with the throttle open. hard: 0-1, from the revs and the throttle. bang() makes the noise. Returns false if this one stays quiet. */
    shift(hard, bang) {
      if (!car || Math.random() > car.often * (0.45 + 0.55 * hard)) return false; const shots = Math.random() < 0.42 * hard ? 2 : 1; queue = [];
      for (let k = 0; k < shots; k++) { const strong = (k ? 0.6 : 1) * (0.6 + 0.4 * hard) * (0.85 + Math.random() * 0.3); queue.push({ wait: k * (0.075 + Math.random() * 0.05), strong }); bang(car.bang, strong, queue[k].wait); } return true;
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
