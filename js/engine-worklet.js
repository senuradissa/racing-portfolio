// Engines, built one bang at a time. This runs on the browser's audio thread, so it never slows the picture down.
// Each cylinder (or rotor) fires at its own point in the cycle. Every firing sends a puff of gas down an exhaust pipe, and the pipe, the silencer
// and the car's body turn that row of puffs into a note. Nothing here is a recording.

/*
 * fires: where in the cycle (two turns of the engine, 0 to 1) each cylinder goes off. beat: how loud each one is.   bank: which exhaust pipe it uses
 * puff: how long one bang lasts [rise, fall] in milliseconds, and how much of it stretches with engine speed
 * rasp: hiss of hot gas in each bang.   pipe: length of each exhaust pipe in metres.   ring: how much the pipe echoes
 * body: resonances [Hz, width, loudness].   dull, bright: how muffled the exhaust is off and on the throttle, in Hz
 * lope: how uneven the idle is.   suck: [Hz, width, loudness] of the intake.   whine: gears and belts [turns multiple, loudness]
 * turbo: [loudness, whistle Hz when slow, whistle Hz at full boost, sound when it lets go].   pops: bangs when you lift off.   drive: how hard it distorts.   level: overall loudness
 */
const ENGINES = {
  // a race-tuned four with no silencer to speak of and four open throttles: hard-edged, and it howls as the intakes join in
  ae86: { idle: 1200, redline: 11000, fires: [0, 0.25, 0.5, 0.75], beat: [1, 0.86, 0.94, 0.9], bank: [0, 1, 1, 0], puff: [0.12, 1.5, 0.55], rasp: 0.34, pipe: [0.62, 0.7], ring: 0.5, tail: [2.6, 0.22], body: [[310, 2, 0.5], [880, 2.4, 0.7], [2350, 2, 0.45]], dull: 1500, bright: 7800, lope: 0.28, suck: [620, 3, 1.5], whine: [[7.3, 0.025], [11.7, 0.012]], pops: 0.9, drive: 1.9, level: 0.56 },
  // the twin-turbo rotary: two soft-edged pulses a turn, very close together at speed, with a metallic rasp
  rx7: { idle: 900, redline: 8000, fires: [0, 0.25, 0.5, 0.75], beat: [1, 0.8, 0.97, 0.84], bank: [0, 1, 0, 1], puff: [0.05, 3.1, 0.9], rasp: 0.7, pipe: [0.95, 0.95], ring: 0.62, tail: [3.1, 0.35], body: [[190, 1.6, 0.6], [560, 2.6, 0.7], [1500, 3, 0.9], [3100, 2.4, 0.5]], dull: 1900, bright: 6800, lope: 0.75, suck: [380, 2, 0.5], whine: [[5.1, 0.012]], turbo: [0.05, 3200, 9200, "sigh"], pops: 1.2, drive: 2.6, level: 0.5 },
  // the older rotary: one big turbo, a fatter pipe, more chug and less scream
  fc: { idle: 850, redline: 8000, fires: [0, 0.25, 0.5, 0.75], beat: [1, 0.66, 0.95, 0.7], bank: [0, 0, 0, 0], puff: [0.09, 4.6, 0.95], rasp: 0.5, pipe: [1.45], ring: 0.56, tail: [3.9, 0.42], body: [[125, 1.5, 0.9], [340, 2, 0.8], [980, 2.6, 0.7], [2000, 2, 0.28]], dull: 1200, bright: 6200, lope: 1, suck: [260, 1.8, 0.5], whine: [[4.2, 0.01]], turbo: [0.055, 2100, 6400, "sigh"], pops: 1, drive: 1.6, level: 0.42 },
  // a turbo four through a big single pipe: gruff and a bit boomy, with a loud whistle and a flutter when it lets go
  sil80: { idle: 950, redline: 7500, fires: [0, 0.25, 0.5, 0.75], beat: [1, 0.72, 0.9, 0.78], bank: [0, 0, 0, 0], puff: [0.3, 4.2, 0.6], rasp: 0.3, pipe: [1.15], ring: 0.5, tail: [3.5, 0.4], body: [[92, 1.5, 1], [235, 1.9, 0.9], [610, 2, 0.95], [1250, 2, 0.35]], dull: 800, bright: 4200, lope: 0.4, suck: [330, 2, 0.55], whine: [[6.2, 0.012]], turbo: [0.085, 2600, 7600, "flutter"], pops: 0.7, drive: 1.6, level: 0.4 },
  // a straight six: three firings every turn, perfectly even, so it's smooth and deep and sings as it climbs
  gtr: { idle: 950, redline: 8000, fires: [0, 1 / 6, 2 / 6, 3 / 6, 4 / 6, 5 / 6], beat: [1, 0.94, 0.97, 0.92, 0.98, 0.95], bank: [0, 1, 0, 1, 0, 1], puff: [0.28, 3.2, 0.7], rasp: 0.16, pipe: [1.0, 1.06], ring: 0.6, tail: [3.3, 0.36], body: [[108, 1.8, 0.8], [290, 2.4, 0.9], [760, 3, 0.55], [1650, 2, 0.16]], dull: 900, bright: 3900, lope: 0.12, suck: [420, 2, 0.5], whine: [[8.1, 0.02]], turbo: [0.07, 2900, 8300, "flutter"], pops: 0.45, drive: 1.5, level: 0.6 },
  // an old big-bore straight six with two turbos and hardly any silencer: lower and rougher than the GT-R's, with a hard edge when it's angry
  devilz: { idle: 1000, redline: 8000, fires: [0, 1 / 6, 2 / 6, 3 / 6, 4 / 6, 5 / 6], beat: [1, 0.78, 0.92, 0.74, 0.96, 0.82], bank: [0, 0, 0, 1, 1, 1], puff: [0.2, 4.4, 0.7], rasp: 0.42, pipe: [1.4, 1.52], ring: 0.6, tail: [3.9, 0.3], body: [[84, 1.6, 1], [205, 2, 1], [520, 2.4, 0.8], [1380, 2.2, 0.5]], dull: 1000, bright: 5600, lope: 0.5, suck: [300, 2, 0.9], whine: [[6.6, 0.014]], turbo: [0.1, 2300, 7000, "flutter"], pops: 1.2, drive: 2.4, level: 0.44 },
  // a flat four with a turbo. Its exhaust pipes aren't the same length, so the bangs arrive unevenly: that's the boxer burble
  // the same flat four without the turbo and with its quiet standard exhaust: smoother, drier, and mostly the sound of air being pulled in
  gt86early: { idle: 750, redline: 7400, fires: [0, 0.25, 0.5, 0.75], beat: [1, 0.86, 0.96, 0.82], bank: [0, 1, 1, 0], puff: [0.2, 2.6, 0.5], rasp: 0.17, pipe: [0.92, 1.12], ring: 0.48, tail: [2.9, 0.42], body: [[118, 1.7, 0.7], [310, 2.2, 1], [820, 2.3, 0.6], [1700, 2, 0.22]], dull: 720, bright: 3900, lope: 0.3, suck: [430, 2.6, 1.5], whine: [[7.4, 0.016]], pops: 0.25, drive: 1.5, level: 0.5 },
  gt86: { idle: 800, redline: 7400, fires: [0, 0.25, 0.5, 0.75], beat: [1, 0.7, 0.94, 0.62], bank: [0, 1, 1, 0], puff: [0.18, 3.3, 0.6], rasp: 0.26, pipe: [0.78, 1.5], ring: 0.54, tail: [3.1, 0.34], body: [[105, 1.6, 0.85], [265, 2.1, 1], [700, 2.3, 0.85], [1900, 2, 0.4]], dull: 950, bright: 5200, lope: 0.6, suck: [520, 2.4, 0.9], whine: [[7.4, 0.014]], turbo: [0.08, 3000, 8600, "flutter"], pops: 0.9, drive: 1.9, level: 0.46 },
  // the older 3 litre V6: the same layout as the big Pajero's, but smaller, a bit rougher, and its silencer has seen better days
  psport: { idle: 720, redline: 6000, fires: [0, 1 / 6, 2 / 6, 3 / 6, 4 / 6, 5 / 6], beat: [1, 0.78, 0.94, 0.76, 0.97, 0.82], bank: [0, 1, 0, 1, 0, 1], puff: [0.45, 4.2, 0.6], rasp: 0.16, pipe: [1.3, 1.5], ring: 0.52, tail: [3.8, 0.36], body: [[88, 1.5, 0.95], [205, 1.9, 0.9], [490, 2.2, 0.6], [1100, 2, 0.2]], dull: 600, bright: 2900, lope: 0.26, suck: [230, 1.8, 0.8], whine: [[7.1, 0.012]], pops: 0.1, drive: 1.35, level: 0.56 },
  // a 2.5 litre four in a family car: a quiet hum that turns into a slightly strained drone when you floor it
  altima: { idle: 700, redline: 6400, fires: [0, 0.25, 0.5, 0.75], beat: [1, 0.9, 0.96, 0.88], bank: [0, 1, 1, 0], puff: [0.45, 4, 0.6], rasp: 0.1, pipe: [1.2, 1.3], ring: 0.45, tail: [4, 0.32], body: [[96, 1.6, 0.8], [230, 2, 0.95], [560, 2.3, 0.5], [1250, 2, 0.14]], dull: 480, bright: 2300, lope: 0.14, suck: [260, 2, 0.95], whine: [[8.3, 0.012]], pops: 0, drive: 1.25, level: 0.56 },
  // a big lazy V6 through a proper silencer: three soft firings a turn, smooth and low, with a bit of a growl when you put your foot down
  pajero: { idle: 700, redline: 6000, fires: [0, 1 / 6, 2 / 6, 3 / 6, 4 / 6, 5 / 6], beat: [1, 0.84, 0.95, 0.82, 0.97, 0.86], bank: [0, 1, 0, 1, 0, 1], puff: [0.5, 4.6, 0.6], rasp: 0.1, pipe: [1.5, 1.66], ring: 0.5, tail: [4.2, 0.35], body: [[78, 1.5, 0.95], [180, 1.9, 0.9], [430, 2.2, 0.5], [980, 2, 0.14]], dull: 520, bright: 2500, lope: 0.18, suck: [210, 1.8, 0.8], whine: [[6.8, 0.01]], pops: 0, drive: 1.3, level: 0.6 },
  // no engine at all: an electric motor, so it's nearly all whine, with a soft hum from the gears underneath
  ecolo: { idle: 0, redline: 18000, fires: [0, 0.25, 0.5, 0.75], beat: [1, 1, 1, 1], bank: [0, 0, 0, 0], puff: [0.3, 1.2, 0.5], rasp: 0.02, pipe: [0.3], ring: 0.1, tail: [0.5, 0.05], body: [[240, 1.5, 0.25]], dull: 500, bright: 900, lope: 0, suck: [900, 2, 0.02], whine: [[2, 0.11], [4.01, 0.3], [8.03, 0.13], [12.7, 0.04]], drive: 1, level: 0.78 },
  // three tiny cylinders and a tiny silencer: a thrummy putter with a gap you can hear
  kei: { idle: 950, redline: 7000, fires: [0, 1 / 3, 2 / 3], beat: [1, 0.7, 0.82], bank: [0, 0, 0], puff: [0.35, 3.4, 0.5], rasp: 0.3, pipe: [0.55], ring: 0.4, tail: [1.5, 0.25], body: [[150, 2, 0.8], [420, 2.5, 0.8], [1100, 2.4, 0.9]], dull: 850, bright: 3600, lope: 0.35, suck: [240, 2.5, 0.9], whine: [[9.4, 0.03], [13.1, 0.014]], pops: 0.05, drive: 1.2, level: 0.5 },
  // a 90 degree V6 with three crank pins, so the firings come in pairs: short gap, long gap. The single turbo and the electric motor whine over it
  f1: { idle: 4000, redline: 15000, fires: [0, 0.125, 1 / 3, 1 / 3 + 0.125, 2 / 3, 2 / 3 + 0.125], beat: [1, 0.9, 0.97, 0.88, 0.99, 0.9], bank: [0, 1, 0, 1, 0, 1], puff: [0.06, 1.0, 0.5], rasp: 0.3, pipe: [0.5, 0.5], ring: 0.45, tail: [1.3, 0.2], body: [[420, 2, 0.8], [1150, 2, 0.6], [2700, 2, 0.35]], dull: 2600, bright: 8200, lope: 0.06, suck: [900, 2, 0.35], whine: [[5.7, 0.05], [9.3, 0.02]], turbo: [0.07, 4200, 11000, "sigh"], pops: 1.1, drive: 1.8, level: 0.58 },
};
const SPEED = 480;                               // how fast sound travels through hot exhaust gas, metres a second

/** One resonance, like the ring of a pan. */
class Ring {
  constructor(hz, q, rate) { const w = 2 * Math.PI * Math.min(hz, rate * 0.45) / rate, a = Math.sin(w) / (2 * q); this.b = a / (1 + a); this.a1 = -2 * Math.cos(w) / (1 + a); this.a2 = (1 - a) / (1 + a); this.x1 = this.x2 = this.y1 = this.y2 = 0; }
  run(x) { const y = this.b * (x - this.x2) - this.a1 * this.y1 - this.a2 * this.y2; this.x2 = this.x1; this.x1 = x; this.y2 = this.y1; this.y1 = y; return y; }
}
/** A pipe: sound runs to the end, flips over and comes back a little weaker and duller. */
class Pipe {
  constructor(metres, echo, rate) { this.size = Math.max(4, Math.round(2 * metres / SPEED * rate)); this.line = new Float32Array(this.size); this.at = 0; this.echo = echo; this.soft = 0; }
  run(x) { const back = this.line[this.at]; this.soft += (back - this.soft) * 0.55; const y = x - this.soft * this.echo; this.line[this.at] = y; if (++this.at === this.size) this.at = 0; return y; }
}

class Engine {
  constructor(id, rate) {
    const e = this.e = ENGINES[id]; this.rate = rate; this.phase = 0; this.next = e.fires.slice(); this.ready = e.fires.map(() => true); this.rpm = e.idle; this.gas = 0; this.load = 0; this.boost = 0; this.cut = 0; this.loud = 0;
    const banks = e.pipe.length; this.up = new Float32Array(banks); this.down = new Float32Array(banks); this.hot = new Float32Array(banks); this.pipes = e.pipe.map(m => new Pipe(m, e.ring, rate)); this.tail = new Pipe(...e.tail, rate); this.body = e.body.map(([hz, q, g]) => [new Ring(hz, q, rate), g * q]);
    this.intake = new Ring(e.suck[0], e.suck[1], rate); this.gulp = 0; this.lp1 = this.lp2 = 0; this.dc = this.dcx = 0; this.turn = 0; this.wob = 0; this.drift = 0; this.popWait = 0; this.lifted = 99; this.pop = 0; this.spin = 0; this.air = new Ring(4200, 2.2, rate); this.letgo = 0; this.flut = 0; this.seed = 12345;
  }
  /** A random number from -1 to 1. */
  rnd() { let s = this.seed; s ^= s << 13; s ^= s >>> 17; s ^= s << 5; this.seed = s; return s / 2147483648; }
  /** to: { rpm, gas 0-1, shifting }. Adds n samples onto out. */
  run(out, n, to, volume) {
    const e = this.e, rate = this.rate, dt = 1 / rate, ease = 1 - Math.exp(-dt * 45), easeGas = 1 - Math.exp(-dt * 28), aim = to.shifting ? 0.04 : to.gas; if (aim < 0.15 && this.load > 0.5 && this.lifted > 0.25) { this.lifted = 0; this.popWait = 0.03; if (e.turbo && this.boost > 0.45) { this.letgo = 1; this.flut = 0; } }
    for (let i = 0; i < n; i++) {
      this.rpm += (to.rpm - this.rpm) * ease; this.load += (aim - this.load) * easeGas; this.loud += (volume - this.loud) * (1 - Math.exp(-dt * 30)); const load = this.load, revs = Math.max(200, this.rpm), k = Math.min(1, Math.max(0, (revs - e.idle) / (e.redline - e.idle))), calm = Math.max(0, 1 - k * 5);
      // the crank never turns perfectly evenly, and least of all at idle
      this.drift += (this.rnd() - this.drift) * 0.0006; this.wob += (this.drift * 20 - this.wob) * 0.002; const step = revs / 120 * dt * (1 + this.wob * (0.004 + 0.03 * e.lope * calm)); this.phase += step; if (this.phase >= 1) this.phase -= 1;
      for (let c = 0; c < e.fires.length; c++) {
        const at = this.next[c]; let past = this.phase - at; if (past < 0) past += 1; if (past > 0.4 && past < 0.6) this.ready[c] = true; if (past >= step * 1.5 || !this.ready[c]) continue; this.ready[c] = false;      // once per cycle
        // this cylinder fires now. Each bang is a little different from the last
        const uneven = 0.05 + e.lope * (0.1 + 0.55 * calm) * (1 - 0.6 * load), size = e.beat[c] * (1 + this.rnd() * uneven) * (0.52 + 0.48 * load + 0.4 * calm + 0.3 * k * (1 - load)), b = e.bank[c]; this.next[c] = (e.fires[c] + this.rnd() * 0.004 * (0.3 + e.lope * calm * 3) + 1) % 1;
        const part = Math.min(1, past / step); this.up[b] += size * (1 - part * 0.5); this.down[b] += size * (1 - part * 0.5); this.hot[b] += size; this.gulp += size * (0.25 + load);
      }
      const rise = Math.exp(-dt / (e.puff[0] / 1000)), slow = (1 - e.puff[2]) + e.puff[2] * Math.min(1.6, 2600 / revs), fall = Math.exp(-dt / (e.puff[1] / 1000 * slow)), hiss = this.rnd(); let x = 0;
      // crackles: unburnt fuel going off in the pipe after you lift
      this.lifted += dt; if (e.pops && this.lifted < 1.3 && load < 0.25 && k > 0.22) { this.popWait -= dt; if (this.popWait <= 0) { this.pop = (0.5 + Math.abs(this.rnd())) * e.pops * (1 - this.lifted / 1.5) * k; this.popWait = 0.025 + (this.rnd() + 1) * 0.08 * (1 + this.lifted * 2); } } this.pop *= Math.exp(-dt / 0.006);
      for (let b = 0; b < this.pipes.length; b++) { this.up[b] *= rise; this.down[b] *= fall; this.hot[b] *= fall; const puff = this.down[b] - this.up[b]; x += this.pipes[b].run(puff + hiss * e.rasp * this.hot[b] * (0.35 + 0.65 * load) + (b === 0 ? this.pop * hiss * 1.6 : 0)); }
      x = this.tail.run(x / this.pipes.length * 1.3); let y = x * 0.55; for (const [r, g] of this.body) y += r.run(x) * g;
      // the silencer: duller off the throttle, and it opens up with revs. Coasting at high revs still has to be louder than idling
      const open = 1 - Math.exp(-2 * Math.PI * Math.min(0.4, (e.dull + (e.bright - e.dull) * (load * (0.45 + 0.55 * k) + 0.16 * k * (1 - load))) / rate)); this.lp1 += (y - this.lp1) * open; this.lp2 += (this.lp1 - this.lp2) * open; y = this.lp2;
      // air rushing in: loudest with the throttle open
      this.gulp *= Math.exp(-dt / 0.0022); y += this.intake.run(this.gulp * (1 + hiss * 0.5)) * e.suck[2] * load * (0.25 + 0.75 * k) * 1.6;
      this.turn += revs / 60 * dt; if (this.turn > 1e4) this.turn -= 1e4; for (const [m, g] of e.whine) y += Math.sin(this.turn * m * 6.28318) * g * (0.3 + 0.7 * k) * (0.5 + 0.5 * load);
      y = Math.tanh(y * e.drive * (0.8 + 0.2 * load + 0.5 * calm)); this.dc = y - this.dcx + 0.9985 * this.dc; this.dcx = y; y = this.dc;
      if (e.turbo) {                               // the turbo spins up slowly, whistles, and sighs or flutters when you lift
        const [g, lo, hi, how] = e.turbo, want = load * Math.min(1, k * 1.7); this.boost += (want - this.boost) * dt * (want > this.boost ? 2.4 : 4); this.spin += (lo + (hi - lo) * this.boost) * dt; if (this.spin > 1e5) this.spin -= 1e5; y += (Math.sin(this.spin * 6.28318) * 0.6 + this.air.run(hiss) * 0.9) * g * this.boost * this.boost * 2.2;
        if (this.letgo > 0.002) { this.letgo *= Math.exp(-dt / (how === "flutter" ? 0.2 : 0.13)); this.flut += dt * (34 - 12 * (1 - this.letgo)); const gate = how === "flutter" ? Math.max(0, Math.sin(this.flut * 6.28318)) ** 2 * 1.5 : 1; y += this.air.run(hiss) * this.letgo * gate * g * 7; }
      }
      out[i] += y * e.level * (0.76 + 0.24 * load) * (0.78 + 0.22 * k + 0.1 * calm) * this.loud;
    }
  }
}

/** Plays one engine at a time. When you change car the old one fades out while the new one fades in. */
registerProcessor("engine", class extends AudioWorkletProcessor {
  constructor(o) {
    super(); this.on = new Map(); this.now = null; this.to = { rpm: 1000, gas: 0, shifting: false }; const first = o?.processorOptions; if (first?.car) { this.now = first.car; this.script = first.script; }
    this.port.onmessage = ({ data }) => { if ("car" in data) this.now = ENGINES[data.car] ? data.car : null; for (const k in data) if (typeof data[k] !== "number" || Number.isFinite(data[k])) this.to[k] = data[k]; };
  }
  process(_, [[out]]) {
    if (this.script) { const t = currentTime, a = this.script; let i = 0; while (i < a.length - 2 && a[i + 1][0] <= t) i++; const [t0, r0, g0, s0] = a[i], [t1, r1, g1] = a[Math.min(a.length - 1, i + 1)], k = t1 > t0 ? Math.min(1, Math.max(0, (t - t0) / (t1 - t0))) : 0; this.to = { rpm: r0 + (r1 - r0) * k, gas: g0 + (g1 - g0) * k, shifting: !!s0 }; }      // a fixed script of revs, used for testing
    if (this.now && !this.on.has(this.now)) this.on.set(this.now, new Engine(this.now, sampleRate));
    for (const [id, engine] of this.on) { const live = id === this.now; if (!live && engine.loud < 0.001) { this.on.delete(id); continue; } engine.run(out, out.length, live ? this.to : { ...this.to, gas: 0 }, live ? 1 : 0); }
    return true;
  }
});
