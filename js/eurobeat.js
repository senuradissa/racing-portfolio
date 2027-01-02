// The Mt. Akina playlist: eurobeat, played live by the browser from the notes below. Every tune and chord here is my own, not taken from any song.
/*
 * key: the note the song is built on (69 = the A above middle C). bpm: how fast.
 * Notes are written as steps of the song's minor scale: 1 is the key note, 8 is the same note an octave up, and # raises it a semitone.
 * In a tune, "8.3" = note 8 for three sixteenths, "-.4" = a rest, and | starts a new bar. Every bar adds up to 16.
 * chords: one for each bar, by the scale step it starts on. 5# is the bright, tense one that wants to go home.
 * lead: how the main synth sounds: "saws" = big and wide, "square" = hollow, "brass" = softer edges
 */
export const SONGS = [
  { name: "Inertia", key: 69, bpm: 156, lead: "saws",
    riff: ["6 7 1 3", "8.2 8.1 10.3 8.2 12.2 10.2 8.4|9.2 9.1 11.3 9.2 7.2 9.2 11.4|12.2 12.1 10.3 8.2 10.2 9.2 8.4|10.3 11.3 12.4 11.2 10.2 9.2"],
    verse: ["1 6 7 5", "5.4 8.2 8.2 7.4 5.4|6.4 8.4 7.2 6.2 5.4|7.4 9.2 9.2 8.4 7.4|5.6 4.2 5.8"],
    pre: ["6 7 5 5#", "6.4 8.4 10.8|7.4 9.4 11.8|9.4 8.4 9.4 11.4|12.8 9.4 7#.4"],
    chorus: ["6 7 1 3 6 7 5# 1", "8.3 10.3 8.2 7.2 8.2 10.4|9.3 11.3 9.2 8.2 7.2 9.4|10.3 9.3 8.2 5.4 8.2 9.2|10.3 11.3 12.6 11.2 10.2|13.3 12.3 10.2 8.4 10.2 11.2|11.3 10.3 9.2 7.4 9.2 10.2|9.3 7#.3 5.2 7#.2 9.2 11.4|10.2 9.2 8.8 -.4"] },
  { name: "Tofu Before Sunrise", key: 73, bpm: 152, lead: "brass",
    riff: ["1 7 6 7", "5.1 5.1 8.2 5.2 8.2 9.2 8.2 7.4|4.1 4.1 7.2 4.2 7.2 9.2 7.2 5.4|3.1 3.1 6.2 3.2 6.2 8.2 6.2 5.4|4.2 7.2 9.4 8.2 7.2 9.4"],
    verse: ["1 1 6 7", "8.6 7.2 8.4 5.4|3.4 5.4 4.2 3.2 1.4|6.6 5.2 6.4 8.4|7.4 5.4 4.8"],
    pre: ["4 7 3 5#", "4.4 6.4 8.6 6.2|7.4 9.4 11.6 9.2|10.4 9.4 7.4 5.4|7#.8 9.8"],
    chorus: ["1 6 3 7 1 6 7 1", "12.4 10.2 8.4 8.2 9.2 10.2|10.4 8.2 6.4 6.2 8.2 10.2|10.4 9.2 7.4 5.2 7.2 9.2|9.6 8.2 7.4 9.4|12.4 10.2 8.4 10.2 12.2 13.2|13.4 12.2 10.4 8.2 10.2 12.2|11.4 9.2 7.4 9.2 11.2 9.2|8.10 -.6"] },
  { name: "Five Hairpins", key: 64, bpm: 160, lead: "saws",
    riff: ["1 3 7 4", "8.2 12.2 8.2 12.2 11.2 10.2 9.2 10.2|10.2 12.2 10.2 14.2 12.2 10.2 9.2 7.2|9.2 11.2 9.2 14.2 11.2 9.2 8.2 7.2|8.2 11.2 13.2 11.2 10.2 9.2 8.4"],
    verse: ["1 7 4 1", "8.3 8.3 10.2 9.4 8.4|7.3 7.3 9.2 8.4 7.4|6.3 6.3 8.2 7.4 6.4|5.4 7.4 8.8"],
    pre: ["6 6 7 5#", "10.4 8.4 6.4 8.4|10.4 12.4 13.8|11.4 9.4 7.4 9.4|12.4 11.4 9.4 7#.4"],
    chorus: ["1 7 6 7 1 7 6 5#", "15.3 12.3 10.2 12.4 10.4|14.3 11.3 9.2 11.4 9.4|13.3 10.3 8.2 10.4 12.4|11.3 12.3 14.6 12.4|15.3 12.3 10.2 12.2 14.2 15.4|16.3 14.3 11.2 9.4 11.4|13.3 12.3 10.2 8.2 10.2 13.4|12.6 9.2 7#.4 9.4"] },
  { name: "Gutter Line", key: 66, bpm: 158, lead: "square",
    riff: ["1 1 6 5", "8.1 -.1 8.1 -.1 10.2 8.2 7.2 5.2 7.4|8.1 -.1 8.1 -.1 12.2 10.2 9.2 8.2 10.4|6.1 -.1 6.1 -.1 8.2 10.2 8.2 6.2 8.4|5.2 7.2 9.2 12.2 11.2 9.2 7.4"],
    verse: ["1 3 4 7", "5.2 5.2 8.4 7.2 5.2 3.4|5.2 5.2 7.4 10.2 9.2 7.4|8.2 8.2 11.4 10.2 8.2 6.4|9.4 7.4 9.8"],
    pre: ["4 5 6 7", "8.4 6.4 4.4 6.4|9.4 7.4 5.4 7.4|10.4 8.4 6.4 8.4|11.4 9.4 11.4 14.4"],
    chorus: ["1 3 7 4 6 3 7 1", "12.6 10.2 12.2 10.2 8.4|14.6 12.2 10.2 9.2 7.4|11.6 9.2 11.2 9.2 7.4|13.4 11.4 10.2 11.2 8.4|13.6 12.2 10.2 8.2 10.4|12.6 10.2 9.2 7.2 10.4|11.2 12.2 11.2 9.2 7.4 9.4|8.12 -.4"] },
  { name: "Ghost of the Downhill", key: 62, bpm: 154, lead: "brass",
    riff: ["1 6 4 5#", "15.3 12.1 10.3 12.1 15.4 12.4|13.3 10.1 8.3 10.1 13.4 10.4|11.3 13.1 15.3 13.1 11.4 8.4|12.3 9.1 7#.3 9.1 12.4 11.4"],
    verse: ["1 6 3 7", "8.8 10.4 12.4|13.6 12.2 10.8|12.8 10.4 7.4|9.6 10.2 9.8"],
    pre: ["4 4 5 5#", "11.4 13.4 11.4 8.4|11.4 13.4 15.8|12.4 14.4 12.4 9.4|12.8 14#.8"],
    chorus: ["6 7 1 1 4 7 5# 1", "13.4 12.2 13.2 15.4 13.4|14.4 13.2 14.2 16.4 14.4|15.6 14.2 12.4 10.4|12.4 10.4 8.8|11.4 13.2 15.2 13.4 11.4|14.4 11.2 14.2 16.4 14.4|16.4 14#.4 12.4 14#.4|15.12 -.4"] },
  // the tofu truck's own song: quiet while it's dark, and it wakes up with the mountain. soft: how many pieces go by before the drums come in
  { name: "Four in the Morning", key: 65, bpm: 144, lead: "brass", own: true, soft: 5, order: ["intro", "verse", "verse", "riff", "verse", "pre", "chorus", "riff", "verse", "pre", "chorus", "riff", "riff", "verse", "pre", "chorus", "chorus", "riff", "chorus"],
    riff: ["1 6 3 7", "8.4 5.2 8.2 10.4 9.4|8.4 6.2 8.2 10.6 8.2|7.4 5.2 7.2 10.4 12.4|11.6 9.2 7.8"],
    verse: ["1 1 4 5", "5.6 3.2 5.8|8.6 7.2 5.8|6.6 4.2 8.4 6.4|5.12 -.4"],
    pre: ["6 6 7 5#", "6.4 8.4 10.8|8.4 10.4 13.8|11.4 9.4 7.4 9.4|12.8 9.4 7#.4"],
    chorus: ["1 6 3 7 1 4 5# 1", "12.6 10.2 8.4 10.4|13.6 12.2 10.8|12.4 14.4 12.4 10.4|11.6 9.2 11.8|12.6 10.2 12.4 15.4|13.6 11.2 15.4 13.4|14#.4 12.4 9.4 12.4|15.12 -.4"] },
  { name: "Garage Seven", key: 67, bpm: 150, lead: "saws",
    riff: ["3 7 1 6", "10.2 12.2 14.3 12.1 10.2 12.2 14.4|9.2 11.2 14.3 11.1 9.2 11.2 14.4|8.2 10.2 12.3 10.1 8.2 10.2 12.4|13.3 12.1 10.3 8.1 10.4 12.4"],
    verse: ["3 7 6 6", "10.4 10.2 9.2 10.4 7.4|9.4 9.2 8.2 9.4 7.4|8.4 8.2 7.2 8.4 6.4|8.4 10.4 12.8"],
    pre: ["4 6 7 7", "8.4 11.4 10.4 8.4|10.4 13.4 12.4 10.4|11.4 14.4 12.4 11.4|9.4 11.4 14.8"],
    chorus: ["3 7 1 6 3 7 6 7", "14.4 12.2 10.4 12.2 14.4|16.4 14.2 11.4 9.2 11.4|15.4 12.2 10.4 12.2 15.4|13.4 12.2 10.4 8.2 10.4|14.4 15.2 17.4 15.2 14.4|16.4 14.2 11.4 14.2 16.4|15.4 13.2 12.2 10.4 13.4|14.8 11.4 9.4"] },
];
// The order the pieces come in. The first one goes round and round until the lights go out, if there are any
export const ORDER = ["intro", "riff", "riff", "verse", "verse", "pre", "chorus", "riff", "verse", "verse", "pre", "chorus", "chorus", "riff", "riff"], AHEAD = 0.2;      // AHEAD: notes are booked this many seconds early, so a slow picture can't make the music stumble
const MINOR = [0, 2, 3, 5, 7, 8, 10], hz = note => 440 * 2 ** ((note - 69) / 12);
const pitch = (key, n) => { const up = n.endsWith("#") ? 1 : 0, i = parseInt(n) - 1; return key + 12 * Math.floor(i / 7) + MINOR[i % 7] + up; };
/** Turns a piece as it's written above into notes: for each bar the bass note, the chord, and what the tune does on each sixteenth. */
export function read(song, name) {
  const [chords, tune] = song[name === "intro" ? "riff" : name]; return tune.split("|").map((bar, b) => {
    const c = chords.split(" ")[b], i = parseInt(c), low = pitch(song.key - 24, String(i)), chord = [i, i + 2, i + 4].map((n, k) => { let p = pitch(song.key, String(n)) + (k === 1 && c.endsWith("#") ? 1 : 0); while (p > 77) p -= 12; while (p < 64) p += 12; return p; });
    const at = {}; let k = 0; for (const t of bar.trim().split(" ")) { const [n, long] = t.split("."); if (n !== "-") { let p = pitch(song.key, n); at[k] = [p, +long]; } k += +long; } return { low: low < 38 ? low + 12 : low, chord, at, long: k };
  });
}

/** out: where the music goes. hiss: a buffer of noise, for the drums. titled: called with a song's name when it starts. */
export function buildBand(ctx, out, hiss, titled = () => {}) {
  let order = ORDER, song = null, pieces = {}, place = 0, n = 0, next = 0, step = 0.1, bus = null, door = null, echo = null, waiting = false, hero = 0, last = -1, bag = [], muffled = false;
  const env = (to, t, loud, long, attack = 0.004) => { const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(loud, t + attack); g.gain.setTargetAtTime(0, t + Math.max(attack, long * 0.7), long * 0.16); g.connect(to); return g; };
  const wave = (to, note, t, long, cents = 0, type = "sawtooth") => { const o = ctx.createOscillator(); o.type = type; o.frequency.value = hz(note); o.detune.value = cents; o.connect(to); o.start(t); o.stop(t + long * 1.6 + 0.05); return o; };
  const drum = (t, type, freq, loud, long) => { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = hiss; f.type = type; f.frequency.value = freq; g.gain.setValueAtTime(loud, t); g.gain.exponentialRampToValueAtTime(0.0001, t + long); s.connect(f); f.connect(g); g.connect(bus); s.start(t, Math.random() * 1.5 % Math.max(0.01, hiss.duration - long - 0.05), long + 0.02); };
  const kick = t => { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(170, t); o.frequency.exponentialRampToValueAtTime(48, t + 0.09); g.gain.setValueAtTime(0.85, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22); o.connect(g); g.connect(bus); o.start(t); o.stop(t + 0.24); drum(t, "highpass", 3000, 0.12, 0.015); };
  const snare = (t, loud) => { drum(t, "bandpass", 1900, loud, 0.16); drum(t, "highpass", 5000, loud * 0.4, 0.09); const g = env(bus, t, loud * 0.35, 0.07), o = ctx.createOscillator(); o.type = "triangle"; o.frequency.value = 200; o.connect(g); o.start(t); o.stop(t + 0.16); };
  /** One note of the tune. big: the whole synth, otherwise a thinner one that stands in for a singer. */
  function lead(note, t, long, steps, big) {
    const kind = song.lead, soft = kind === "brass", g = env(bus, t, big ? 0.145 : 0.11, long, soft ? 0.018 : 0.006); g.connect(echo); let to = g; if (soft || !big) { to = ctx.createBiquadFilter(); to.type = "lowpass"; to.Q.value = 1; to.frequency.setValueAtTime(big ? 1800 : 1400, t); to.frequency.linearRampToValueAtTime(big ? 6500 : 3200, t + 0.05); to.connect(g); }
    for (const d of big ? [-11, 0, 11] : [-5, 5]) { const o = wave(to, note, t, long, d, kind === "square" && d === 0 ? "square" : "sawtooth"); if (steps > 3) { o.detune.setValueAtTime(d, t + step * 2); for (let q = 2; q < steps; q += 0.5) o.detune.linearRampToValueAtTime(d + (q * 2 % 2 ? 20 : -20), t + step * q); } } if (big) wave(to, note - 12, t, long, 0, "square");      // long notes get a wobble
  }
  /** Everything that starts on one sixteenth. */
  function play(t) {
    const name = order[place], calm = place < (song.soft ?? 0), bar = pieces[name][Math.floor(n / 16) % pieces[name].length], k = n % 16, thin = name === "intro", full = (name === "chorus" || name === "riff") && !calm, roll = name === "pre" && n >= 32;
    if (n === 0 && !thin && (full || place === 1)) drum(t, "highpass", 4000, 0.36, 1.5);      // a crash
    if (calm && !thin) { if (k % 8 === 0) kick(t); if (k === 12) drum(t, "bandpass", 1900, 0.12, 0.12); } else if (!thin) { if (k % 4 === 0) kick(t); if (k % 8 === 4) snare(t, full ? 0.4 : 0.3); if (roll && (k % 2 === 0 || n >= 48)) snare(t, 0.06 + (n - 32) * 0.004); } else if (k === 0) kick(t); if (k % 4 === 2) drum(t, "highpass", 7500, full ? 0.16 : 0.1, 0.07); else if (full && k % 2) drum(t, "highpass", 9000, 0.055, 0.03);
    if (k % 4) { const g = env(bus, t, thin ? 0.15 : 0.25, step * 0.85), f = ctx.createBiquadFilter(); f.type = "lowpass"; f.Q.value = 5; f.frequency.setValueAtTime(1500, t); f.frequency.exponentialRampToValueAtTime(320, t + step); f.connect(g); wave(f, bar.low + (k % 4 === 2 ? 12 : 0), t, step); wave(f, bar.low - 12, t, step, 0, "square"); }      // the gallop: bass on every step except the kick's
    if (name === "pre" ? k === 0 : [0, 3, 6, 10, 12].includes(k)) { const long = step * (name === "pre" ? 15 : 1.7), g = env(bus, t, name === "pre" ? 0.032 : full ? 0.045 : 0.035, long, name === "pre" ? 0.1 : 0.004); for (const c of bar.chord) for (const d of [-9, 9]) wave(g, c, t, long, d); }
    const hit = bar.at[k]; if (hit && !thin) lead(hit[0], t, step * hit[1] * 0.92, hit[1], full);
  }
  const level = () => (hero > 0 ? 1.05 : 0.8);
  function stop(seconds) { if (!song) return; const b = bus, e = echo, t = ctx.currentTime; b.gain.cancelScheduledValues(t); b.gain.setTargetAtTime(0, t, seconds / 4); song = null; if (ctx.resume && !ctx.startRendering) setTimeout(() => { b.disconnect(); e.disconnect(); }, seconds * 1000 + 1500); }
  function begin(i, at = 0) {
    stop(0.25); last = i; song = SONGS[i]; order = song.order ?? ORDER; pieces = {}; for (const p of new Set(order)) pieces[p] = read(song, p); place = at; n = 0; step = 60 / song.bpm / 4; next = ctx.currentTime + 0.03; muffled = false;
    bus = ctx.createGain(); bus.gain.value = level(); door = ctx.createBiquadFilter(); door.type = "lowpass"; door.frequency.value = 17000; bus.connect(door); door.connect(out); echo = ctx.createDelay(1); echo.delayTime.value = step * 3; const back = ctx.createGain(), wet = ctx.createGain(); back.gain.value = 0.34; wet.gain.value = 0.28; echo.connect(back); back.connect(echo); echo.connect(wet); wet.connect(bus); titled(song.name);
  }
  /** The next song, in a random order that gets through all of them before any comes round again. */
  const pick = () => { if (!bag.length) { bag = SONGS.map((_, i) => i).filter(i => !SONGS[i].own).sort(() => Math.random() - 0.5); if (bag[0] === last) bag.push(bag.shift()); } return bag.shift(); };
  return {
    get playing() { return song?.name ?? ""; }, get piece() { return song ? order[place] : ""; }, get loud() { return hero > 0; },
    /** A different song. wait: stay on the intro until go(). */
    start(wait = false) { let i = pick(); if (i === last) i = pick(); hero = 0; waiting = wait; begin(i); },
    /** One song in particular. */
    only(name, wait = true) { hero = 0; waiting = wait; begin(SONGS.findIndex(s => s.name === name)); },
    /** The lights are out: straight into it. */
    go() { if (!song || !waiting) return; waiting = false; place = 1; n = 0; next = Math.max(next - step, ctx.currentTime + 0.01); },
    /** Like hearing it from inside another car, while something's about to happen. */
    muffle(on) { if (!song || on === muffled) return; muffled = on; const f = door.frequency, t = ctx.currentTime; f.cancelScheduledValues(t); f.setValueAtTime(on ? 17000 : 380, t); f.exponentialRampToValueAtTime(on ? 380 : 17000, t + (on ? 2.5 : 0.6)); },
    /** Sudden silence, with air rushing in. */
    cut() { stop(0.05); const t = ctx.currentTime, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = hiss; f.type = "bandpass"; f.Q.value = 1.5; f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(5200, t + 1.15); g.gain.setValueAtTime(0.001, t); g.gain.exponentialRampToValueAtTime(0.3, t + 1.1); g.gain.linearRampToValueAtTime(0, t + 1.18); s.connect(f); f.connect(g); g.connect(out); s.start(t, 0, 1.3); next = t + 6; },
    /** The big moment: the inertia drift's own song, from its chorus, and loud for the first eight bars. Then the playlist carries on from there. */
    drop() { bag = bag.filter(i => i !== 0); hero = 8 * 16; waiting = false; begin(0, ORDER.indexOf("chorus")); },
    /** Called once a picture: books the notes for the next moment. If the pictures stop, so does the music. */
    tick() {
      const t = ctx.currentTime; if (!song) { if (t > next) this.start(); return; } if (next < t) next = t + 0.02;
      while (song && next < t + AHEAD) {
        play(next); next += step; if (hero && !--hero) bus.gain.setTargetAtTime(level(), next, 0.8);
        if (++n >= pieces[order[place]].length * 16) { n = 0; if (!waiting && ++place >= order.length) { stop(1.5); next = t + 2; } }
      }
    },
  };
}
