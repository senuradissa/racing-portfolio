// Engines and gearboxes. Each car's pull is worked out from real figures: torque, gears, weight, tyre size, drag and grip. Sources are in docs/CARS.md.
/** How much quicker than real life everything happens. It's one number for every car, so the gaps between them stay real. 1 = true to life. */
export const PACE = Math.min(5, Math.max(0.5, +new URLSearchParams(globalThis.location?.search ?? "").get("pace") || 2.8));      // ?pace=3 in the address tries another one
export const KMH = 7;                            // 1 game unit a second shows as 7 km/h on the speedo
const AIR = 1.2, G = 9.81;

/*
 * torque: [rpm, newton metres] points, weight: kg with a driver, tyre: radius in metres, drag: how much air the car pushes (Cd x frontal area),
 * spin: how much of the push goes into spinning up the engine itself,
 * shift: seconds a gear change takes. PACE doesn't speed this one up, so you feel each shift at its real length. My estimates: a race gearbox is quick, a heavy GT-R box slower, and a worn truck lever slowest of all,
 * hook: the hardest it can push off the line, in g, before the driven tyres give up. grows = extra from downforce at 100 km/h
 */
export const SPEC = {
  ae86: { torque: [[1000, 70], [3000, 105], [5000, 132], [7000, 155], [9000, 167], [10000, 163], [11000, 153], [11500, 120]], ratios: [3.587, 2.022, 1.384, 1, 0.861], final: 5.125, weight: 1015, tyre: 0.289, drag: 0.68, hook: 0.68, spin: 0.0009, redline: 11000, idle: 1200, shift: 0.24 },
  rx7: { torque: [[1000, 130], [2000, 215], [3000, 265], [4000, 280], [5000, 294], [6000, 288], [6500, 275], [7500, 225], [8000, 190]], ratios: [3.483, 2.015, 1.391, 1, 0.719], final: 4.1, weight: 1335, tyre: 0.316, drag: 0.56, hook: 0.62, redline: 8000, idle: 900, shift: 0.34, limit: 250 },
  fc: { torque: [[1000, 130], [2000, 220], [3500, 275], [5000, 255], [6500, 232], [7500, 185], [8000, 155]], ratios: [3.483, 2.015, 1.391, 1, 0.762], final: 4.1, weight: 1330, tyre: 0.316, drag: 0.66, hook: 0.56, redline: 8000, idle: 900, shift: 0.4 },
  sil80: { torque: [[1000, 120], [2000, 205], [3000, 262], [4000, 275], [5000, 262], [6000, 240], [7000, 195], [7500, 165]], ratios: [3.321, 1.902, 1.308, 1, 0.759], final: 4.083, weight: 1275, tyre: 0.307, drag: 0.7, hook: 0.6, redline: 7500, idle: 950, shift: 0.45 },
  gtr: { torque: [[1000, 170], [2000, 255], [3000, 320], [4400, 353], [5500, 335], [6800, 289], [7500, 245], [8000, 210]], ratios: [3.214, 1.925, 1.302, 1, 0.752], final: 4.111, weight: 1505, tyre: 0.316, drag: 0.76, hook: 0.94, redline: 8000, idle: 950, shift: 0.45 },
  devilz: { torque: [[1000, 170], [2500, 265], [3500, 390], [4500, 590], [5500, 650], [6800, 620], [7500, 540], [8000, 430]], ratios: [3.321, 1.902, 1.308, 1, 0.759], final: 3.7, weight: 1225, tyre: 0.31, drag: 0.76, hook: 0.68, redline: 8000, idle: 1000, shift: 0.38 },
  gt86: { torque: [[1000, 130], [2000, 190], [3000, 262], [4000, 294], [4820, 303], [5600, 298], [6320, 288], [7000, 255], [7400, 220]], ratios: [3.626, 2.188, 1.541, 1.213, 1, 0.767], final: 4.1, weight: 1315, tyre: 0.318, drag: 0.66, hook: 0.64, redline: 7400, idle: 800, shift: 0.3 },
  gt86early: { torque: [[1000, 135], [2000, 172], [2700, 196], [3400, 186], [4200, 180], [5000, 193], [5800, 202], [6400, 205], [6600, 205], [7000, 200.5], [7400, 188]], ratios: [3.626, 2.188, 1.541, 1.213, 1, 0.767], final: 4.1, weight: 1305, tyre: 0.318, drag: 0.63, hook: 0.66, spin: 0.0005, redline: 7400, idle: 750, shift: 0.3 },      // the standard engine, with the well-known dip in the middle of its torque
  kei: { torque: [[1000, 45], [2500, 59], [3500, 63], [5000, 62], [5800, 60], [7000, 44]], ratios: [4.2, 2.5, 1.55, 1], final: 5.571, weight: 810, tyre: 0.268, drag: 1.1, hook: 0.5, redline: 7000, idle: 950, shift: 0.85 },
  pajero: { torque: [[1000, 215], [2000, 270], [3000, 303], [3500, 309], [4500, 298], [5000, 281], [5500, 255], [6000, 215]], ratios: [3.789, 2.057, 1.421, 1, 0.731], final: 4.3, weight: 2180, tyre: 0.388, drag: 1.15, hook: 0.62, redline: 6000, idle: 700, shift: 0.55 },
  psport: { torque: [[1000, 180], [2000, 222], [3000, 247], [4000, 255], [5000, 244], [5250, 237], [5750, 214], [6000, 195]], ratios: [2.804, 1.531, 1, 0.705], final: 4.636, weight: 1995, tyre: 0.388, drag: 1.1, hook: 0.6, redline: 6000, idle: 700, shift: 0.55 },
  altima: { torque: [[1000, 165], [2000, 205], [3000, 230], [4000, 244], [5000, 232], [6000, 207], [6400, 188]], ratios: [2.785, 1.545, 1, 0.694], final: 4.13, weight: 1455, tyre: 0.336, drag: 0.72, hook: 0.5, redline: 6400, idle: 700, shift: 0.5 },
  f1: { torque: [[4000, 380], [7000, 470], [9000, 520], [11000, 530], [13000, 500], [15000, 455]], ratios: [3.9, 2.72, 2.1, 1.72, 1.47, 1.29, 1.15, 1.0], final: 5.95, weight: 800, tyre: 0.36, drag: 1.12, hook: 1.1, grows: 0.16, spin: 0.0002, bog: 0.12, redline: 15000, idle: 4000, shift: 0.107 },
  ecolo: { torque: [[0, 640], [8200, 640], [10000, 525], [13000, 404], [18000, 292]], ratios: [1], final: 4.6, weight: 420, tyre: 0.3, drag: 0.5, hook: 2.1, grows: 0.05, spin: 0.0004, bog: 1, redline: 18000, idle: 0, shift: 0.1 },      // one electric motor and one gear. All made up: the real one does about 30 km/h
};
const along = (points, x) => { if (x <= points[0][0]) return points[0][1]; for (let i = 1; i < points.length; i++) if (x <= points[i][0]) { const [a, p] = points[i - 1], [b, q] = points[i]; return p + (q - p) * (x - a) / (b - a); } return points.at(-1)[1]; };

function build(c) {
  const turns = c.ratios.map(r => r * c.final / c.tyre / 3.6 * 60 / (2 * Math.PI));            // engine rpm for every km/h, in each gear
  const d = {
    ...c, gears: turns.map(t => c.redline / t),                                               // each gear's top speed in km/h
    rpm: (gear, kmh) => kmh * turns[gear],
    /** How hard the car pulls at full throttle, in metres per second squared. Below zero means the air is winning. */
    pull(gear, kmh) {
      const rpm = kmh * turns[gear], v = kmh / 3.6, air = (AIR / 2 * c.drag * v * v + 0.013 * c.weight * G) / c.weight; if (rpm > c.redline || kmh > (c.limit ?? 999)) return -air - 0.6;       // rev limiter: no power until the revs drop
      const slip = gear === 0 ? Math.max(rpm, c.redline * 0.5) : rpm;                          // in first, the clutch slips to keep the revs up. In any other gear a slow engine just bogs down
      const bog = gear === 0 ? 1 : Math.min(1, (c.bog ?? 0.75) + rpm / (c.redline * 0.3)), spin = 1 + 0.045 + (c.spin ?? 0.0014) * (c.ratios[gear] * c.final) ** 2;        // some of the push goes into spinning up the engine and wheels
      const push = along(c.torque, slip) * bog * 0.88 * c.ratios[gear] * c.final / c.tyre / (c.weight * spin), hold = (c.hook + (c.grows ?? 0.01) * (kmh / 100) ** 2) * G; return Math.min(push, hold) - air;
    },
  };
  // the best moment to change up: when the next gear would pull harder, or just before the limiter
  d.up = d.gears.map((top, g) => { if (g === d.gears.length - 1) return Infinity; let k = top * 0.5; while (k < top * 0.985 && d.pull(g, k) >= d.pull(g + 1, k)) k += 0.5; return k; });
  d.top = (() => { let best = 0; for (let g = 0; g < d.gears.length; g++) for (let k = 20; k <= d.gears[g] && k <= (c.limit ?? 999); k += 0.5) if (d.pull(g, k) > 0) best = Math.max(best, k); return best; })();
  return d;
}
export const DRIVE = Object.fromEntries(Object.entries(SPEC).map(([id, c]) => [id, build(c)]));
/** The gear an automatic would choose. It waits a little before changing back down, so it never hunts between two gears. */
export function autoGear(d, gear, kmh) { if (kmh > d.up[gear]) return gear + 1; if (gear > 0 && kmh < d.up[gear - 1] * 0.8) return gear - 1; return gear; }
/** Real-life time to reach a speed from a standstill, for checking against road tests. */
export function timeTo(d, kmh, pause = d.shift) { let t = 0, v = 0, g = 0, wait = 0; while (v < kmh && t < 200) { const n = v > d.up[g] ? g + 1 : g; if (n !== g) { g = n; wait = pause; } const a = wait > 0 ? -0.3 : d.pull(g, v); wait -= 0.005; v = Math.max(0, v + a * 3.6 * 0.005); t += 0.005; } return t; }
