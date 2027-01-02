// All the sound, made from scratch with the browser's own audio tools. There are no sound files.
// The engines are built from single firing pulses in engine-worklet.js. The simpler voices below are the older ones: an engine as one note with a mix
// of harmonics. They're only used in a browser that can't run the new ones.
import { settings } from "./settings.js";
import { buildBand } from "./eurobeat.js";

const VOICES = {
  // harmonics = loudness of each multiple of the engine's cycle. A 4-cylinder fires 4 times a cycle, a V6 fires 6 times
  // a race-tuned four that screams to 11,000
  ae86: { harmonics: { 1: 0.1, 2: 0.4, 3: 0.1, 4: 1, 6: 0.6, 8: 0.75, 10: 0.25, 12: 0.45, 16: 0.25, 20: 0.14 }, open: 4600, growl: 2.2, level: 0.3 },
  // a rotary has no pistons: two soft-edged pulses a turn with a rasp on top
  rx7: { harmonics: { 1: 0.3, 2: 0.35, 3: 0.2, 4: 1, 5: 0.25, 7: 0.2, 8: 0.85, 12: 0.6, 16: 0.5, 20: 0.35, 24: 0.3, 32: 0.2 }, open: 4200, growl: 3, level: 0.27, turbo: 0.05 },
  // the older rotary: the same buzz, a little deeper
  fc: { harmonics: { 1: 0.35, 2: 0.45, 3: 0.2, 4: 1, 5: 0.2, 6: 0.25, 8: 0.7, 12: 0.5, 16: 0.38, 20: 0.22, 24: 0.18 }, open: 3600, growl: 2.8, level: 0.27, turbo: 0.045 },
  // a turbo four: gruff down low, with a loud whistle
  sil80: { harmonics: { 1: 0.16, 2: 0.55, 3: 0.14, 4: 1, 6: 0.5, 8: 0.5, 10: 0.18, 12: 0.25, 16: 0.12 }, open: 2900, growl: 2.5, level: 0.3, turbo: 0.1 },
  // a straight six: smooth, deep, with a turbo whistling over it
  gtr: { harmonics: { 1: 0.06, 3: 0.55, 6: 1, 9: 0.3, 12: 0.6, 18: 0.35, 24: 0.16 }, open: 2800, growl: 1.9, level: 0.3, turbo: 0.09 },
  // three tiny cylinders doing their best
  devilz: { harmonics: { 1: 0.1, 3: 0.8, 6: 1, 9: 0.45, 12: 0.5, 18: 0.25, 24: 0.1 }, open: 2400, growl: 2.6, level: 0.32, turbo: 0.11 },
  gt86early: { harmonics: { 1: 0.15, 2: 0.5, 3: 0.18, 4: 1, 5: 0.15, 6: 0.45, 8: 0.4, 12: 0.18, 16: 0.08 }, open: 2600, growl: 1.9, level: 0.3 },
  gt86: { harmonics: { 1: 0.3, 2: 0.7, 3: 0.35, 4: 1, 5: 0.3, 6: 0.6, 8: 0.5, 12: 0.25, 16: 0.12 }, open: 3000, growl: 2.3, level: 0.3, turbo: 0.09 },
  ecolo: { harmonics: { 2: 0.3, 4: 1, 8: 0.35, 12: 0.15 }, open: 5200, growl: 0.8, level: 0.14 },
  psport: { harmonics: { 1: 0.07, 3: 0.65, 6: 1, 9: 0.3, 12: 0.45, 18: 0.18 }, open: 2100, growl: 1.5, level: 0.26 },
  altima: { harmonics: { 1: 0.06, 2: 0.4, 4: 1, 6: 0.3, 8: 0.35, 12: 0.14 }, open: 1800, growl: 1.2, level: 0.25 },
  pajero: { harmonics: { 1: 0.05, 3: 0.6, 6: 1, 9: 0.25, 12: 0.4, 18: 0.15 }, open: 1900, growl: 1.3, level: 0.26 },
  kei: { harmonics: { 1: 0.25, 2: 0.2, 3: 1, 4: 0.3, 6: 0.6, 9: 0.45, 12: 0.2, 15: 0.15 }, open: 1500, growl: 1.2, level: 0.3 },
  // a turbo V6: lower and throatier than the old V10s, with the turbo singing over it
  f1: { harmonics: { 1: 0.05, 3: 0.7, 6: 1, 9: 0.45, 12: 0.6, 15: 0.2, 18: 0.35, 24: 0.2, 30: 0.1 }, open: 5200, growl: 2, level: 0.24, turbo: 0.12 },
};
const VOLUME = 0.55;

/** Builds every sound on an audio context. set() is called once a frame with what the car is doing. */
export function makeSounds(ctx, choose = () => "new", titled) {
  const gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; g.connect(to); return g; };
  const limiter = ctx.createDynamicsCompressor(); limiter.threshold.value = -14; limiter.ratio.value = 8; limiter.connect(ctx.destination);      // stops loud moments from crackling
  const all = gain(VOLUME, limiter), motor = gain(1, all), out = gain(1, all);           // motor = engines and turbos, out = every other sound. Each has its own volume slider
  const hiss = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), data = hiss.getChannelData(0); for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  /** Noise through a filter: a high narrow one squeals, a low one rumbles, a wide one is wind. */
  const noise = (type, hz, q) => { const n = ctx.createBufferSource(); n.buffer = hiss; n.loop = true; n.start(0, Math.random()); const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = hz; f.Q.value = q; n.connect(f); const g = gain(0, out); f.connect(g); return { f, g }; };
  const wind = noise("bandpass", 500, 0.5), squeal = noise("bandpass", 1050, 14), squeal2 = noise("bandpass", 1620, 18), rumble = noise("lowpass", 130, 1), scrape = noise("bandpass", 3400, 1.2);

  // the engine: two slightly different copies of the note, roughened up, then muffled when you lift off
  const engines = {};
  for (const [id, v] of Object.entries(VOICES)) {
    const size = 48, real = new Float32Array(size), imag = new Float32Array(size); for (const [n, a] of Object.entries(v.harmonics)) imag[n] = a;
    const wave = ctx.createPeriodicWave(real, imag), rough = ctx.createWaveShaper(), curve = new Float32Array(1024); for (let i = 0; i < 1024; i++) curve[i] = Math.tanh((i / 511.5 - 1) * v.growl * 1.5); rough.curve = curve;
    const muffler = ctx.createBiquadFilter(); muffler.type = "lowpass"; muffler.Q.value = 0.8; const level = gain(0, motor); rough.connect(muffler); muffler.connect(level);
    const notes = [0, 9].map(cents => { const o = ctx.createOscillator(); o.setPeriodicWave(wave); o.detune.value = cents; o.connect(gain(0.5, rough)); o.start(); return o; });
    engines[id] = { ...v, notes, muffler, level };
  }
  let pulses = null, told = null; const pulseLevel = gain(0.86, motor); ctx.audioWorklet?.addModule(new URL("./engine-worklet.js", import.meta.url)).then(() => { pulses = new AudioWorkletNode(ctx, "engine", { numberOfInputs: 0, outputChannelCount: [1] }); pulses.connect(pulseLevel); }).catch(() => {});
  const to = (param, value, time = 0.04) => { if (Number.isFinite(value)) param.setTargetAtTime(value, ctx.currentTime, time); };      // the browser throws an error at anything that isn't a number, so skip those
  const tone = (hz, length, loud, type = "square", end = hz, bus = out) => { const o = ctx.createOscillator(), g = gain(0, bus), t = ctx.currentTime; o.type = type; o.frequency.setValueAtTime(hz, t); o.frequency.exponentialRampToValueAtTime(end, t + length); g.gain.setValueAtTime(loud, t); g.gain.exponentialRampToValueAtTime(0.0001, t + length); o.connect(g); o.start(t); o.stop(t + length); };
  const whistle = ctx.createOscillator(), air = gain(0, motor); whistle.type = "sine"; whistle.connect(air); whistle.start(); let boost = 0;
  const buzzer = ctx.createOscillator(), buzz = gain(0, motor); buzzer.type = "square"; buzzer.frequency.value = 2050; buzzer.connect(buzz); buzzer.start();
  let bumped = false;

  // ---------- things that hit the road ----------
  /** One thump: a low knock that drops in pitch, with a slap of noise on top. pan: -1 left to 1 right. */
  function thump({ hz, fall = 0.5, length, loud, slap = 0, slapHz = 1200, pan = 0, at = 0 }) {
    const t = ctx.currentTime + at, side = ctx.createStereoPanner(); side.pan.value = pan; side.connect(out); const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(hz, t); o.frequency.exponentialRampToValueAtTime(hz * fall, t + length); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(loud, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t + length); o.connect(g); g.connect(side); o.start(t); o.stop(t + length + 0.01);
    if (slap) { const n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), q = ctx.createGain(); n.buffer = hiss; f.type = "bandpass"; f.frequency.value = slapHz; f.Q.value = 0.9; q.gain.setValueAtTime(slap, t); q.gain.exponentialRampToValueAtTime(0.0001, t + length * 0.6); n.connect(f); f.connect(q); q.connect(side); n.start(t, Math.random() * 1.8, length); }
  }
  // how a kerb feels in each car: [pitch, length, knock, slap, slap pitch]
  const KERB = { f1: [132, 0.05, 0.5, 0.42, 2300], kei: [62, 0.1, 0.3, 0.05, 500], gtr: [84, 0.075, 0.42, 0.14, 1000] }, ROAD_CAR = [92, 0.07, 0.42, 0.16, 1100];

  // ---------- the AE86's speed chime ----------
  // Japanese cars had to have one until 1986: a little hammer hit two metal bars, one after the other, above about 105 km/h. Each bar rings with
  // overtones that don't line up, which is what makes it sound like metal. The notes and the timing are my best guess, as I found no measurements.
  // It has its own slider in the settings, so the effects slider doesn't change it.
  // The notes are high because the engine is quiet up there, so the chime can be heard without being loud.
  // Each bar also keeps ringing until after the next hit. A short ding sounds quiet however hard it's hit.
  const chimeOut = gain(0, all), BARS = [2093, 1661], GAP = 0.5; let chiming = false, nextHit = 0, bar = 0;
  function strike(hz, t) { for (const [times, loud, ring] of [[1, 1, 2.6], [2.76, 0.42, 1.3], [5.4, 0.12, 0.25]]) { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = hz * times; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(loud, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + ring); o.connect(g); g.connect(chimeOut); o.start(t); o.stop(t + ring + 0.02); } }
  function speedChime(kmh, close, gas, volume) {
    const was = chiming; chiming = kmh > (was ? 101 : 105); to(chimeOut.gain, chiming ? (close ? 1.15 : 1) * (0.07 + 0.085 * gas) * volume ** 2 : 0, chiming ? 0.03 : 0.12);      // louder on the gas, or the engine drowns it out. It stays on until 101, so it can't flicker at the limit
    if (!chiming) return; const now = ctx.currentTime; if (!was || nextHit < now - 0.3) { nextHit = now + 0.02; bar = 0; } while (nextHit < now + 0.05) { strike(BARS[bar], nextHit); bar = 1 - bar; nextHit += GAP; }
  }

  const hums = {}, stage = gain(0, all); let band = null;
  return {
    skims: true,
    /** c: car id, rpm, gas 0-1, kmh, speed, slide 0-1, grass, scrape 0-1, wall 0-1, shifting, skim 0-1 = the F1 car's floor brushing the road, close = the bonnet camera */
    set(c) {
      const fresh = pulses && !c.silent && choose(c.car) === "new"; if (pulses) { const car = fresh ? c.car : null; if (fresh || told !== car) pulses.port.postMessage({ car, rpm: c.rpm, gas: c.gas, shifting: c.shifting }); told = car; }
      speedChime(c.car === "ae86" && c.chime !== 0 ? c.kmh : 0, c.close, c.gas, c.chime ?? 0.4);
      for (const [id, e] of Object.entries(engines)) {
        if (id !== c.car || fresh || c.silent) { to(e.level.gain, 0); continue; }
        for (const n of e.notes) to(n.frequency, c.rpm / 120, 0.02);                          // one engine cycle takes two turns
        to(e.muffler.frequency, 350 + c.rpm * 0.1 + c.gas * e.open, 0.05); to(e.level.gain, (c.shifting ? 0.25 : 1) * (0.32 + 0.68 * c.gas) * VOICES[id].level, 0.03);
      }
      to(buzz.gain, c.car === "rx7" && c.rpm > 7200 ? 0.045 : 0, 0.004);                       // the RX-7's redline warning
      const t = fresh ? 0 : VOICES[c.car]?.turbo || 0, want = c.gas * Math.min(1, c.rpm / 5500); boost += (want - boost) * (want > boost ? 0.05 : 0.2); if (t && c.shifting && boost > 0.5) { tone(2600, 0.18, t * 1.3, "sawtooth", 700, motor); boost *= 0.4; }       // the whoosh when you change gear
      to(whistle.frequency, 2200 + boost * 5200, 0.05); to(air.gain, t * boost * boost * 0.5, 0.05);
      const v = Math.min(1, c.speed / 44); to(wind.g.gain, v * v * 0.28); to(wind.f.frequency, 350 + v * 900);
      const s = c.grass ? 0 : c.slide; to(squeal.g.gain, s * 1.5, 0.06); to(squeal2.g.gain, s * 0.9, 0.06); to(squeal.f.frequency, 900 + v * 320 + Math.random() * 60); to(squeal2.f.frequency, 1450 + v * 420 + Math.random() * 80);
      to(rumble.g.gain, c.grass ? Math.min(1, c.speed / 12) * 1.1 : 0); to(scrape.g.gain, Math.max(c.scrape * 0.7, c.wall > 0.2 ? c.wall * 0.5 : 0, (c.skim || 0) * 0.16), c.skim ? 0.008 : 0.02);
      if (c.wall > 0.3 && !bumped) tone(120, 0.22, Math.min(0.9, c.wall * 1.2), "sine", 38); bumped = c.wall > 0.12;       // a thump, once per hit
    },
    /** A tyre crossing one ridge of a kerb. side: 1 = left. hard: 0-1, from the speed. */
    kerb(car, side, hard) { const [hz, length, knock, slap, slapHz] = KERB[car] ?? ROAD_CAR, k = 0.45 + 0.55 * hard, vary = 0.94 + Math.random() * 0.12; thump({ hz: hz * vary, length, loud: knock * k, slap: slap * k, slapHz: slapHz * vary, pan: -side * 0.55 }); },
    /** The floor hitting the road. hard: 0-1. A deep knock, a slap, and a smaller echo as the body bounces back. */
    bottom(car, hard) {
      const [hz, length, slap, slapHz] = { f1: [82, 0.14, 0.5, 2100], kei: [50, 0.3, 0.16, 520] }[car] ?? [60, 0.22, 0.3, 850], k = 0.35 + 0.65 * hard;
      thump({ hz, fall: 0.5, length, loud: 0.85 * k, slap: slap * k, slapHz }); thump({ hz: hz * 1.5, fall: 0.6, length: length * 0.5, loud: 0.22 * k, slap: slap * 0.4 * k, slapHz: slapHz * 0.8, at: length * 0.75 });
    },
    /** Exhaust backfire: a deep thump, a sharp crack on top, and a few crackles as the last of the fuel burns. bang comes from backfire.js */
    backfire([loud, low, high], strong, wait = 0) {
      const k = loud * strong, vary = 0.92 + Math.random() * 0.16; thump({ hz: low * vary, fall: 0.42, length: 0.13, loud: 0.62 * k, slap: 1.25 * k, slapHz: high * vary, at: wait }); thump({ hz: high * 0.5 * vary, fall: 0.3, length: 0.035, loud: 0.3 * k, slap: 0.9 * k, slapHz: high * 2.1, at: wait });
      for (let n = 0, t = wait + 0.05; n < 3; n++) { t += 0.022 + Math.random() * 0.04; if (Math.random() < 0.65 * strong) thump({ hz: low * 1.9, fall: 0.5, length: 0.03, loud: 0.13 * k, slap: 0.5 * k * (1 - n * 0.22), slapHz: high * (1.1 + Math.random() * 0.7), at: t }); }
    },
    /** One small pop from the exhaust when you lift off. A lighter, drier version of the bang, and never quite the same twice. */
    pop([loud, low, high], strong) { const k = (0.37 + 1.11 * loud) * strong ** 0.7, vary = 0.8 + Math.random() * 0.45; thump({ hz: low * 1.35 * vary, fall: 0.45, length: 0.055 + 0.03 * strong, loud: 0.34 * k, slap: 0.75 * k, slapHz: high * 0.85 * vary }); },
    /** One plain note, for the easter eggs. end: the pitch it slides to. */
    blip(hz, length, loud, type = "sine", end = hz) { tone(hz, length, loud, type, end); },
    /** A firework going off some way away: a soft boom, then crackles. */
    firework(strong, wait) { thump({ hz: 74, fall: 0.5, length: 0.5, loud: 0.5 * strong, slap: 0.5 * strong, slapHz: 420, at: wait }); for (let n = 0, t = wait + 0.25; n < 9; n++) { t += 0.03 + Math.random() * 0.07; thump({ hz: 900, fall: 0.5, length: 0.03, loud: 0.02, slap: 0.28 * strong * (1 - n / 12), slapHz: 2600 + Math.random() * 2200, at: t, pan: Math.random() - 0.5 }); } },
    /** A steady sound that an easter egg keeps going: "ufo" or "engine". Made the first time it's needed. level 0 = silent. */
    hum(kind, level, hz) {
      const h = hums[kind] ??= (() => { const f = ctx.createBiquadFilter(), g = gain(0, out), sway = ctx.createOscillator(), deep = gain(kind === "ufo" ? 9 : 0, f.detune); f.type = "lowpass"; f.frequency.value = kind === "ufo" ? 700 : 1100; f.connect(g); sway.frequency.value = 5.5; sway.connect(deep); sway.start(); const notes = (kind === "ufo" ? [1, 1.498, 2.01] : [1, 0.5, 1.51]).map(k => { const o = ctx.createOscillator(); o.type = kind === "ufo" ? "triangle" : "sawtooth"; o.connect(f); if (kind === "ufo") { const bend = gain(7, o.detune); sway.connect(bend); } o.start(); return [o, k]; }); return { g, notes }; })();
      to(h.g.gain, level, 0.08); for (const [o, k] of h.notes) to(o.frequency, hz * k, 0.06);
    },
    /** Time slowing down: a rush of air and a falling note. */
    whoosh() { thump({ hz: 150, fall: 0.3, length: 0.55, loud: 0.3, slap: 0.55, slapHz: 900 }); tone(520, 0.5, 0.05, "sine", 90); },
    /** The big moment: a deep hit, a crash on top, and a stab of brass that doesn't quite agree with itself. */
    slam() { thump({ hz: 92, fall: 0.35, length: 0.7, loud: 0.9, slap: 0.9, slapHz: 1500 }); thump({ hz: 46, fall: 0.6, length: 1.1, loud: 0.7, at: 0.02 }); for (const [hz, loud] of [[155.6, 0.075], [233.1, 0.06], [246.9, 0.045], [370, 0.04], [466.2, 0.03]]) tone(hz, 1.3, loud, "sawtooth", hz * 0.985); },
    /** A car hitting a guardrail: a thud, crumpling metal and bits of glass. */
    crash() { thump({ hz: 70, fall: 0.4, length: 0.5, loud: 0.9, slap: 1.1, slapHz: 700 }); for (let n = 0; n < 7; n++) thump({ hz: 190 + Math.random() * 260, fall: 0.6, length: 0.1, loud: 0.16, slap: 0.5, slapHz: 1800 + Math.random() * 3600, at: 0.03 + n * 0.045 + Math.random() * 0.03, pan: Math.random() - 0.5 }); },
    light() { tone(440, 0.22, 0.16); }, go() { tone(880, 0.7, 0.2); },
    chime(best) { (best ? [660, 880, 1320] : [660, 880]).forEach((hz, i) => setTimeout(() => tone(hz, 0.35, 0.14, "triangle"), i * 110)); },
    volume(v) { to(all.gain, v * VOLUME, 0.05); },
    /** The two sliders, 0 to 1. Squared, because that's closer to how loudness feels. */
    levels(engine, effects, music = 0) { const loud = !band || !music ? 1 : band.loud ? 0.6 : 0.88; to(motor.gain, engine ** 2 * loud, 0.03 / loud ** 4); to(out.gain, effects ** 2, 0.03); to(stage.gain, music ** 2 * 0.95, 0.05); if (music > 0) band?.tick(); },      // the engine makes room for the big part of the song
    /** The playlist on Akina. what: start, go, muffle, cut or drop (see eurobeat.js). */
    music(what, ...more) { band ??= buildBand(ctx, stage, hiss, titled); band[what](...more); }, get song() { return band?.playing ?? ""; },
  };
}

/** The switch: browsers only allow sound after a key press or a tap, so nothing is built until then. */
export function buildSound(changed, titled) {
  let ctx = null, sounds = null, on = true; try { on = localStorage.getItem("sound") !== "off"; } catch {}
  let moaned = false; const safely = job => { try { job(); } catch (e) { if (!moaned) console.warn("A sound was skipped", e); moaned = true; } };      // a sound that goes wrong must never stop the picture
  const wake = () => { if (!on) return; if (!ctx) { try { ctx = new AudioContext(); sounds = makeSounds(ctx, undefined, titled); } catch { on = false; changed(on); return; } } if (ctx.state === "suspended") ctx.resume(); };
  for (const n of ["keydown", "pointerdown"]) addEventListener(n, wake);
  document.addEventListener("visibilitychange", () => { if (ctx) document.hidden ? ctx.suspend() : on && ctx.resume(); });
  changed(on);
  return {
    wake,
    toggle() { on = !on; try { localStorage.setItem("sound", on ? "on" : "off"); } catch {} if (on) wake(); else ctx?.suspend(); changed(on); },
    set(c, quiet) { if (!sounds || !on) return; safely(() => { sounds.volume(quiet ? 0 : 1); if (!quiet) sounds.levels(settings.engine, settings.effects, settings.music); if (quiet) return; const clean = { ...c, chime: settings.chime }; for (const k in clean) if (typeof clean[k] === "number" && !Number.isFinite(clean[k])) clean[k] = 0; sounds.set(clean); }); },
    play(name, ...more) { if (sounds && on) safely(() => sounds[name](...more)); },
    /** The song that's on, or "". */
    get song() { return sounds?.song ?? ""; },
    get state() { return ctx ? ctx.state : "none"; },
  };
}
