// How the body sits over its wheels. It only changes what you see: the physics in car.js never looks at any of this.
// Every car was measured to find out how far its body can move before a tyre would show through the bodywork.

/*
 * front, rear: [the most that corner can squash, how quickly the wheel tucks inwards as it does, the most it tucks, how much it leans in].  Metres, before the car is scaled up
 * bottom: [how far the body drops, how far the tail dips] when the suspension runs out. That's the pose that puts the floor exactly on the road
 */
const STANCE = {
  ae86: { front: [0.08, 1.5, 0.07, 1], rear: [0.115, 1.5, 0.05, 0], bottom: [0.065, 0.041] },
  rx7: { front: [0.06, 2.5, 0.09, 0], rear: [0.11, 2.5, 0.05, 0], bottom: [0.08, 0.024] },
  fc: { front: [0.08, 2.5, 0.09, 1], rear: [0.1, 1.5, 0.09, 0], bottom: [0.055, 0.009] },
  sil80: { front: [0.09, 0.8, 0.03, 1], rear: [0.145, 0.8, 0.05, 1], bottom: [0.08, 0.046] },
  gtr: { front: [0.09, 1.2, 0.07, 1], rear: [0.135, 1.2, 0.07, 1], bottom: [0.075, 0.049] },
  devilz: { front: [0.07, 2, 0.09, 1], rear: [0.12, 1.6, 0.07, 1], bottom: [0.07, 0.047] },
  gt86early: { front: [0.08, 1.5, 0.05, 1], rear: [0.1, 1.5, 0.05, 1], bottom: [0.06, 0.03] },
  gt86: { front: [0.08, 1.5, 0.07, 1], rear: [0.11, 1.5, 0.06, 1], bottom: [0.06, 0.03] },
  ecolo: { front: [0.035, 0, 0, 0], rear: [0.035, 0, 0, 0], bottom: [0.025, 0] },
  pajero: { front: [0.085, 0, 0, 0], rear: [0.085, 0, 0, 0], bottom: [0.075, 0.02] },
  psport: { front: [0.085, 0, 0, 0], rear: [0.085, 0, 0, 0], bottom: [0.075, 0.02] },
  altima: { front: [0.06, 1, 0.03, 0], rear: [0.07, 1, 0.03, 0], bottom: [0.055, 0.02] },
  kei: { front: [0.13, 0, 0, 0], rear: [0.18, 0, 0, 0], bottom: [0.115, 0.064] },
  f1: { front: [0.075, 0, 0, 0], rear: [0.13, 0, 0, 0], bottom: [0.03, 0] },
};
// how far the body can sink at the front and rear wheels before a tyre would show, with the wheels exactly where they belong
const FREE = { ae86: [0.01, 0.013], rx7: [0.008, 0.012], fc: [0.012, 0.05], sil80: [0.07, 0.05], gtr: [0.035, 0.05], devilz: [0.032, 0.05], gt86: [0.03, 0.045], gt86early: [0.03, 0.045], kei: [0.13, 0.17], f1: [0.075, 0.13], ecolo: [0.035, 0.035], pajero: [0.075, 0.075], psport: [0.075, 0.075], altima: [0.04, 0.045] };
const SQUASH = 0.012;                            // tyres flatten a little under a big hit
const between = (v, a, b) => Math.max(a, Math.min(b, v)), ramp = (a, b, v) => { const t = between((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/**
 * Poses the body and wheels. squash and clearance come from the suspension: when squash passes clearance, the floor is on the road and the sparks start.
 * dive = nose down, lean = left side up (radians), already smoothed. lift = extra drop from elsewhere, in metres.
 */
export function pose(id, model, squash, clearance, dive, lean, extra = 0) {
  const c = STANCE[id], room = w => FREE[id][w.front ? 0 : 1], { body, wheels } = model, q = squash / clearance, used = q <= 0 ? 0 : 1 - (1 - Math.min(1, q)) ** 1.5, deep = ramp(0.45, 1, q);      // used: 0 = level, 1 = nothing left. It slows down towards the end, like a rubber stop
  const drop = q < 0 ? 0.045 * Math.tanh(q * 1.3) : c.bottom[0] * used, calm = 1 - 0.85 * deep; let down = drop + extra * (1 - deep), nose = dive * calm - c.bottom[1] * deep, roll = lean * calm;
  // Braking, accelerating and leaning tip the car over the wheels that are pressed down, so the other end rises instead of the body sinking onto its tyres
  let over = 0; for (const w of wheels) { w.home ??= w.pivot.position.clone(); over = Math.max(over, dive * calm * w.home.z - roll * w.home.x - room(w)); } down -= over * (1 - deep);
  // no corner may go past its limit. If one would, the whole pose is eased back, softly
  let most = 0; for (const w of wheels) { const need = down + nose * w.home.z - roll * w.home.x, [limit] = w.front ? c.front : c.rear; most = Math.max(most, need / limit); }
  if (most > 0.7) { const k = (0.7 + 0.3 * Math.tanh((most - 0.7) / 0.3)) / most, free = 1 - deep, scale = k * free + Math.min(1, 1 / most) * deep; down *= scale; nose *= scale; roll *= scale; }
  body.position.y = -down - SQUASH * deep; body.rotation.x = nose; body.rotation.z = roll;
  for (const w of wheels) {                     // only a big bump (the bottom of Eau Rouge) squashes the car far enough that a wheel has to move inwards to stay behind the bodywork
    const [, rate, max, camber] = w.front ? c.front : c.rear, squashed = Math.max(0, down + nose * w.home.z - roll * w.home.x), tuck = Math.min(max, Math.max(0, squashed - room(w) * 0.9) * rate), side = Math.sign(w.home.x);
    w.pivot.rotation.order = "ZYX"; w.pivot.position.set(w.home.x - side * tuck, w.home.y - SQUASH * deep, w.home.z); w.pivot.rotation.z = side * tuck * camber;
  }
}

// ---------- porpoising ----------
/**
 * Why F1 cars bounce at high speed. Air rushing under the floor sucks the car down. The closer the floor gets to the road, the harder it pulls,
 * until the gap is so small that the air can't get through. Then the suction lets go, the springs push the car back up, and it all starts again.
 * Nobody tells it to bounce: that comes out of the spring, the suction and the small delay before the air reacts.
 */
const AIR = { gap: 0.043, spring: 1100, damping: 6, suck: 16, stall: 0.026, edge: 0.0025, left: 0.2, delay: 0.035 };
export function buildBounce() {
  let drop = 0, before = 0, speed = 0, pull = 0;
  return {
    /** hold: 1 = flat out in a straight line, less in corners, 0 under braking or in the air. */
    step(dt, kmh, hold) {
      before = drop; const gap = AIR.gap - drop, sealed = 1 / (1 + Math.exp((AIR.stall - gap) / AIR.edge)), want = AIR.suck * Math.max(0, kmh / 300) ** 2 * hold * AIR.gap / Math.max(0.004, gap) * (AIR.left + (1 - AIR.left) * sealed);
      pull += (want - pull) * Math.min(1, dt / AIR.delay); speed += (pull - AIR.spring * drop - AIR.damping * speed) * dt; drop += speed * dt;
    },
    reset() { drop = before = speed = pull = 0; },
    /** How far the body is pulled down, part-way between the last two steps. */
    at: k => Math.min(0.0415, Math.max(-0.01, (before + (drop - before) * k) * 1.45)),
    /** 0-1: how hard the floor is brushing the road. */
    get touch() { return Math.max(0, Math.min(1, (drop * 1.45 - 0.0375) / 0.006)); },
  };
}
