// "Show me around": the car drives itself from project to project. It uses the same pedals and steering wheel as you do, so the driving itself isn't special.
import { PLACES } from "./projects.js";
import { nearest, pts, HALF, N } from "./track.js";
import { pit, nearPit } from "./pitlane.js";

// The order you'd pass them in, starting in the pits with About Me
const ORDER = ["about", "snowplow", "bill", "fpga", "hub", "pspi", "nightwatch", "touge", "ecolo", "jarvis", "f1"];
export const STOPS = ORDER.map(id => PLACES.find(p => p.id === id)).filter(Boolean);
const PIT_IN = 2946, PIT_OUT = 318, FASTEST = 29;
const soft = t => { const k = Math.max(0, Math.min(1, t)); return k * k * (3 - 2 * k); };

/** Works out the road ahead as a list of spots, and how fast it's sensible to pass each one. cornering and brakes = what this car can do. */
function plan(s, stop, cornering, brakes) {
  const SLOW_DOWN = Math.min(7.5, brakes * 0.42);
  const way = [], inLane = s.inPit || nearPit(s.x, s.z).dist < 9 && nearest(s.x, s.z).dist > HALF + 2, goal = nearest(stop.zx, stop.zz).i, toPits = stop.garage !== undefined; let i, side = 0;
  const here = nearest(s.x, s.z), p0 = pts[here.i]; i = here.i + 4;
  if (inLane) { for (let j = nearPit(s.x, s.z).j + 5; j < pit.length; j++) way.push({ x: pit[j].x, z: pit[j].z, most: 9.5 }); i = PIT_OUT + 4; } else side = (s.x - p0.x) * p0.tz - (s.z - p0.z) * p0.tx;
  const end = toPits ? PIT_IN : goal, long = ((end - i) % N + N) % N, off = toPits ? 0 : (stop.zx - pts[goal].x) * pts[goal].tz - (stop.zz - pts[goal].z) * pts[goal].tx;      // off = how far to the left of the road the ring is
  for (let k = 0; k <= long; k++) { const p = pts[(i + k) % N], out = side * (1 - soft(k / 34)) + off * soft((k - (long - 38)) / 34), wide = Math.abs(out) > HALF - 0.5; way.push({ x: p.x + p.tz * out, z: p.z - p.tx * out, most: wide ? 12 : FASTEST }); }
  if (toPits) { const g = nearPit(stop.zx, stop.zz), to = g.j, q = pit[to], right = (stop.zz - q.z) * q.tx - (stop.zx - q.x) * q.tz; for (let j = 1; j <= to; j++) { const p = pit[j], r = right * soft((j - (to - 22)) / 19); way.push({ x: p.x - p.tz * r, z: p.z + p.tx * r, most: 9.5 }); } }
  // bends first, then work backwards so there's always room to slow down
  const gap = way.map((p, k) => k ? Math.hypot(p.x - way[k - 1].x, p.z - way[k - 1].z) : 0), turn = k => { const a = way[Math.max(0, k - 5)], b = way[k], c = way[Math.min(way.length - 1, k + 5)], h1 = Math.atan2(b.x - a.x, b.z - a.z), h2 = Math.atan2(c.x - b.x, c.z - b.z); return Math.abs(Math.atan2(Math.sin(h2 - h1), Math.cos(h2 - h1))) / Math.max(1, Math.hypot(c.x - a.x, c.z - a.z) / 2); };
  way.forEach((p, k) => { p.v = Math.min(p.most, k > 4 && k < way.length - 5 ? Math.sqrt(0.55 * cornering / Math.max(0.002, turn(k))) : p.most); }); way[way.length - 1].v = 0; for (let k = way.length - 2; k >= 0; k--) way[k].v = Math.min(way[k].v, Math.sqrt(way[k + 1].v ** 2 + 2 * SLOW_DOWN * gap[k + 1]));
  return way;
}

export function buildGuide({ cornering, brakes, place, arrive, show }) {
  const g = { on: false, at: 0, state: "off", drive: { gas: 0, brake: 0, left: 0, right: 0, drift: 0 } }; let way = [], k = 0, still = 0, since = 0;
  const head = () => { way = null; k = 0; still = since = 0; g.state = "driving"; show(g); };
  Object.assign(g, {
    start() { g.on = true; g.hop(0); },
    /** Skip straight to the stretch of road just before a stop. */
    hop(n) { g.at = n; const stop = STOPS[n]; place(stop.garage !== undefined ? PIT_IN - 70 : nearest(stop.zx, stop.zz).i - 120); head(); },
    /** From a stop, drive on to the next one. On the road, skip ahead. */
    next() { if (g.at >= STOPS.length - 1) return false; if (g.state === "stopped") { g.at++; head(); } else g.hop(g.at + 1); return true; },
    previous() { g.hop(Math.max(0, g.at - 1)); }, stop() { g.on = false; g.state = "off"; show(g); },
    /** Called every step: sets the pedals and the wheel. */
    steer(s, dt) {
      const d = g.drive; d.gas = d.brake = d.left = d.right = 0; if (g.state !== "driving") { if (s.speed > 0.7) d.brake = 0.6; since = Math.abs(s.speed) < 0.6 ? since + dt : 0; if (g.state === "arriving" && since > 0.45) { g.state = "stopped"; show(g); arrive(STOPS[g.at]); } return d; }
      way ??= plan(s, STOPS[g.at], cornering(), brakes()); let best = Infinity; for (let j = k; j < Math.min(way.length, k + 30); j++) { const q = (way[j].x - s.x) ** 2 + (way[j].z - s.z) ** 2; if (q < best) { best = q; k = j; } }
      const v = Math.abs(s.speed), aim = way[Math.min(way.length - 1, k + Math.round(4 + v * 0.42))], left = way.length - 1 - k; let turn = Math.atan2(aim.x - s.x, aim.z - s.z) - s.h; turn = Math.atan2(Math.sin(turn), Math.cos(turn)); if (left > 2) { d.left = Math.max(0, Math.min(1, turn * 2.6)); d.right = Math.max(0, Math.min(1, -turn * 2.6)); }
      const want = way[Math.min(way.length - 1, k + 1)].v; d.gas = Math.max(0, Math.min(1, (Math.max(want, left > 3 ? 2.2 : 0) - s.speed) * 0.45)); d.brake = s.speed > want + 0.6 && s.speed > 0.9 ? Math.min(1, (s.speed - want) * 0.3) : 0;
      if (left <= 2 || (left < 8 && v < 0.6)) { g.state = "arriving"; since = 0; d.gas = 0; }
      still = v < 0.8 ? still + dt : 0; if (still > 5) g.hop(g.at);                          // stuck on something: pick the car up and try again
      return d;
    },
  });
  return g;
}
