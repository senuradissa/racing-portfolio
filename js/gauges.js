// The gauge in the corner: a different one for each car. Everything that never moves (numbers, ticks, rings) is drawn once and kept as a picture,
// so each frame only has to copy that picture and draw the needles on top.
const W = 250, H = 196, FONT = '"Segoe UI", system-ui, sans-serif', TAU = Math.PI * 2;
const START = Math.PI * 0.75, SWEEP = Math.PI * 1.5;                 // dials run from bottom left, over the top, to bottom right
const on = (k, a = START, s = SWEEP) => a + s * Math.max(0, Math.min(1, k));

const write = (g, text, x, y, size, color, weight = 700, align = "center") => { g.fillStyle = color; g.font = `${weight} ${size}px ${FONT}`; g.textAlign = align; g.textBaseline = "middle"; g.fillText(text, x, y); };
function plate(g, x, y, r, face, rim) { const q = g.createRadialGradient(x, y - r * 0.3, r * 0.1, x, y, r); q.addColorStop(0, face[0]); q.addColorStop(1, face[1]); g.fillStyle = rim; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); g.fillStyle = q; g.beginPath(); g.arc(x, y, r - 3, 0, TAU); g.fill(); }
/** The fixed part of a dial. o: { x, y, r, max, step, small, red, ink, redInk, label(v), size, a0, sweep } */
function dial(g, o) {
  const a = v => on(v / o.max, o.a0, o.sweep), ring = o.r - 9; if (o.red < o.max) { g.strokeStyle = o.redInk; g.lineWidth = 5; g.beginPath(); g.arc(o.x, o.y, ring - 1, a(o.red), a(o.max)); g.stroke(); }
  for (let v = 0; v <= o.max + 1e-6; v += o.small) { const big = Math.abs(v / o.step - Math.round(v / o.step)) < 1e-6, t = a(v), c = Math.cos(t), s = Math.sin(t), long = big ? o.r * 0.13 : o.r * 0.065; g.strokeStyle = v >= o.red - 1e-6 ? o.redInk : o.ink; g.lineWidth = big ? 2.4 : 1.2; g.beginPath(); g.moveTo(o.x + c * (ring + 2), o.y + s * (ring + 2)); g.lineTo(o.x + c * (ring + 2 - long), o.y + s * (ring + 2 - long)); g.stroke(); if (big && o.size) write(g, o.label ? o.label(v) : String(Math.round(v)), o.x + c * (ring - long - o.size * 0.72), o.y + s * (ring - long - o.size * 0.72), o.size, v >= o.red - 1e-6 ? o.redInk : o.ink, 800); }
}
function needle(g, x, y, r, t, color, hub = 7, thick = 3.2) { const c = Math.cos(t), s = Math.sin(t); g.fillStyle = color; g.beginPath(); g.moveTo(x + c * r, y + s * r); g.lineTo(x - s * thick - c * r * 0.2, y + c * thick - s * r * 0.2); g.lineTo(x + s * thick - c * r * 0.2, y - c * thick - s * r * 0.2); g.fill(); g.fillStyle = "#1b1d23"; g.beginPath(); g.arc(x, y, hub, 0, TAU); g.fill(); g.strokeStyle = "#4b505c"; g.lineWidth = 1.5; g.stroke(); }
const round = (g, x, y, w, h, r, fill) => { g.fillStyle = fill; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };

const FACES = {
  // one huge rev counter, with speed and gear in a small window
  ae86: {
    still(g) { plate(g, 152, 98, 96, ["#1d1f26", "#0b0c10"], "#8d929e"); dial(g, { x: 152, y: 98, r: 94, max: 12, step: 1, small: 0.5, red: 11, ink: "#f4efe6", redInk: "#ff3b30", size: 15 }); write(g, "x1000 r/min", 152, 62, 9, "#a7acb8", 600); round(g, 120, 124, 64, 32, 5, "#050608"); write(g, "km/h", 152, 164, 9, "#a7acb8", 600); round(g, 12, 134, 50, 54, 8, "rgba(12,13,17,.88)"); write(g, "GEAR", 37, 144, 9, "#a7acb8", 600); },
    move(g, d) { const t = on(d.rpm / 12000); write(g, d.kmh, 152, 141, 27, "#ffb347", 800); write(g, d.gear, 37, 168, 32, d.rpm > 10300 ? "#ff3b30" : "#f4efe6", 800); needle(g, 152, 98, 76, t, "#ff6a2b", 9, 3.8); if (d.rpm > 10300) { g.fillStyle = "#ff3b30"; g.beginPath(); g.arc(152, 78, 4.5, 0, TAU); g.fill(); } },
  },
  // rev counter in the middle and bigger than the rest, like the real one. A buzzer warns you near the redline
  rx7: {
    still(g) { plate(g, 39, 155, 38, ["#1b1c21", "#0c0d10"], "#4d505c"); plate(g, 211, 155, 38, ["#1b1c21", "#0c0d10"], "#4d505c"); dial(g, { x: 39, y: 155, r: 36, max: 300, step: 100, small: 50, red: 999, ink: "#e8e4da", size: 0 }); write(g, "SPEED", 39, 172, 8, "#a7acb8", 600); write(g, "GEAR", 211, 133, 8, "#a7acb8", 600); plate(g, 125, 86, 84, ["#1f2026", "#0b0c0f"], "#5a5e6a"); dial(g, { x: 125, y: 86, r: 82, max: 9, step: 1, small: 0.5, red: 8, ink: "#f4efe6", redInk: "#ff3b30", size: 17 }); write(g, "x1000 r/min", 125, 56, 9, "#a7acb8", 600); write(g, "km/h", 125, 153, 9, "#a7acb8", 600); },
    move(g, d) { const hot = d.rpm > 7200; write(g, d.gear, 213, 158, 36, hot ? "#ff3b30" : "#ffcf33", 800); needle(g, 39, 155, 27, on(d.kmh / 300), "#ffcf33", 4, 2); write(g, d.kmh, 125, 133, 29, "#f4efe6", 800); needle(g, 125, 86, 64, on(d.rpm / 9000), "#ff4b2b", 8, 3.4); if (hot) { g.fillStyle = "#ff3b30"; g.beginPath(); g.arc(125, 69, 4.5, 0, TAU); g.fill(); } },
  },
  // a tall rev counter on the right, a small boost gauge tucked in on the left
  fc: {
    still(g) { plate(g, 42, 62, 40, ["#1a1b20", "#0b0c0f"], "#5a5e6a"); plate(g, 158, 100, 90, ["#1e1f25", "#0a0b0e"], "#a9adb8"); dial(g, { x: 158, y: 100, r: 88, max: 9, step: 1, small: 0.25, red: 8, ink: "#ffb36b", redInk: "#ff3b30", size: 16 }); dial(g, { x: 42, y: 62, r: 38, max: 2, step: 1, small: 0.25, red: 1.6, ink: "#ffb36b", redInk: "#ff3b30", size: 10, label: v => String(v - 1) }); write(g, "BOOST", 42, 86, 8, "#ffb36b"); write(g, "x1000 r/min", 158, 66, 9, "#c98d55", 600); write(g, "km/h", 158, 170, 9, "#c98d55", 600); round(g, 12, 128, 58, 58, 8, "rgba(11,12,15,.9)"); write(g, "GEAR", 41, 139, 9, "#c98d55", 600); },
    move(g, d) { write(g, d.gear, 41, 165, 34, d.rpm > 7300 ? "#ff3b30" : "#fff1de", 800); write(g, d.kmh, 158, 147, 31, "#fff1de", 800); needle(g, 42, 62, 27, on(d.boost / 2), "#ff6a3d", 4, 2); needle(g, 158, 100, 70, on(d.rpm / 9000), "#ff6a3d", 8, 3.4); },
  },
  // two matching dials, glowing blue to go with the paint
  sil80: {
    still(g) { for (const x of [64, 186]) plate(g, x, 108, 62, ["#121a2b", "#070a12"], "#3f6fc4"); dial(g, { x: 64, y: 108, r: 60, max: 9, step: 1, small: 0.5, red: 7.5, ink: "#9cc4ff", redInk: "#ff4b5c", size: 13 }); dial(g, { x: 186, y: 108, r: 60, max: 280, step: 40, small: 20, red: 999, ink: "#9cc4ff", size: 11 }); write(g, "x1000", 64, 86, 8, "#6f97d8", 600); write(g, "km/h", 186, 158, 9, "#6f97d8", 600); round(g, 105, 148, 40, 42, 7, "#070a12"); },
    move(g, d) { write(g, d.gear, 125, 170, 34, d.rpm > 6900 ? "#ff4b5c" : "#ffffff", 800); write(g, d.kmh, 186, 140, 24, "#ffffff", 800); needle(g, 64, 108, 46, on(d.rpm / 9000), "#ff4b5c", 6, 2.8); needle(g, 186, 108, 46, on(d.kmh / 280), "#ff4b5c", 6, 2.6); },
  },
  // speed and revs side by side, with the boost gauge above
  gtr: {
    still(g) { for (const x of [61, 189]) plate(g, x, 132, 60, ["#1c1f24", "#0b0d10"], "#4d525e"); plate(g, 125, 40, 37, ["#16181d", "#0a0b0e"], "#8d929e"); dial(g, { x: 61, y: 132, r: 58, max: 10, step: 2, small: 1, red: 8, ink: "#f4efe6", redInk: "#ff3b30", size: 14 }); dial(g, { x: 189, y: 132, r: 58, max: 320, step: 80, small: 40, red: 999, ink: "#f4efe6", size: 12 }); dial(g, { x: 125, y: 40, r: 35, max: 2, step: 1, small: 0.5, red: 1.5, ink: "#9fe3ff", redInk: "#ff3b30", size: 10, label: v => String(v - 1) }); write(g, "BOOST", 125, 62, 8, "#9fe3ff", 700); write(g, "x1000", 61, 112, 8, "#a7acb8", 600); write(g, "km/h", 189, 181, 7, "#a7acb8", 600); round(g, 107, 148, 36, 44, 7, "#0b0d10"); },
    move(g, d) { write(g, d.gear, 125, 171, 34, "#ff5a3c", 800); write(g, d.kmh, 189, 168, 18, "#f4efe6", 800); needle(g, 61, 132, 45, on(d.rpm / 10000), "#ff5a3c", 6, 2.8); needle(g, 189, 126, 42, on(d.kmh / 320), "#ff5a3c", 5, 2.4); needle(g, 125, 40, 25, on(d.boost / 2), "#9fe3ff", 3.5, 1.8); },
  },
  // old-fashioned deep-set dials: a big speedometer that goes a long way round, the rev counter beside it, and a boost gauge
  devilz: {
    still(g) { plate(g, 74, 112, 72, ["#15171d", "#050609"], "#8b919d"); plate(g, 196, 132, 52, ["#15171d", "#050609"], "#8b919d"); plate(g, 176, 40, 36, ["#15171d", "#050609"], "#8b919d"); dial(g, { x: 74, y: 112, r: 70, max: 10, step: 1, small: 0.5, red: 8, ink: "#e9f0e2", redInk: "#ff3b30", size: 14 }); dial(g, { x: 196, y: 132, r: 50, max: 360, step: 60, small: 30, red: 999, ink: "#e9f0e2", size: 9 }); dial(g, { x: 176, y: 40, r: 34, max: 3, step: 1, small: 0.5, red: 2.5, ink: "#8fb4ff", redInk: "#ff3b30", size: 10, label: v => String(v - 1) }); write(g, "BOOST", 176, 62, 8, "#8fb4ff", 700); write(g, "x1000", 74, 84, 8, "#9aa39a", 600); write(g, "km/h", 196, 175, 6, "#9aa39a", 600); },
    move(g, d) { write(g, d.gear, 74, 152, 34, d.rpm > 7300 ? "#ff3b30" : "#ffffff", 800); write(g, d.kmh, 196, 164, 14, "#ffffff", 800); needle(g, 176, 40, 24, on(d.boost / 2.4), "#ff5a3c", 3.5, 1.8); needle(g, 74, 112, 54, on(d.rpm / 10000), "#ff5a3c", 7, 3); needle(g, 196, 132, 38, on(d.kmh / 360), "#ff5a3c", 4.5, 2.2); },
  },
  // one big rev counter in the middle with a digital speed inside it, like the real car, and a small boost gauge on the side
  gt86: {
    still(g) { plate(g, 118, 98, 92, ["#1b1c21", "#08090b"], "#a11820"); dial(g, { x: 118, y: 98, r: 88, max: 9, step: 1, small: 0.25, red: 7.4, ink: "#f4efe6", redInk: "#ff2f2f", size: 17 }); write(g, "x1000 r/min", 118, 60, 9, "#a7acb8", 600); round(g, 91, 126, 54, 30, 5, "#050608"); write(g, "km/h", 118, 168, 9, "#a7acb8", 600); plate(g, 217, 42, 32, ["#1b1c21", "#08090b"], "#a11820"); dial(g, { x: 217, y: 42, r: 30, max: 2, step: 1, small: 0.25, red: 1.7, ink: "#ffb4a8", redInk: "#ff2f2f", size: 9, label: v => String(v - 1) }); write(g, "BOOST", 217, 62, 7, "#ffb4a8", 700); round(g, 200, 128, 46, 56, 8, "rgba(11,12,15,.9)"); write(g, "GEAR", 223, 139, 9, "#a7acb8", 600); },
    move(g, d) { const hot = d.rpm > 6900; write(g, d.gear, 223, 165, 34, hot ? "#ff2f2f" : "#ffffff", 800); write(g, d.kmh, 118, 142, 25, "#ffffff", 800); needle(g, 217, 42, 21, on(d.boost / 2), "#ff2f2f", 3, 1.7); needle(g, 118, 98, 68, on(d.rpm / 9000), "#ff2f2f", 8, 3.2); if (hot) { g.fillStyle = "#ff2f2f"; g.beginPath(); g.arc(118, 78, 4.5, 0, TAU); g.fill(); } },
  },
  // the standard GT86's three dials: a small speedometer, a big plain rev counter with a digital speed in it, and fuel and water temperature on the right
  gt86early: {
    still(g) { for (const x of [35, 215]) plate(g, x, 158, 33, ["#17181c", "#08090b"], "#565b66"); dial(g, { x: 35, y: 158, r: 31, max: 260, step: 130, small: 26, red: 999, ink: "#e9ebef", size: 0 }); write(g, "km/h", 35, 177, 7, "#a7acb8", 600); write(g, "GEAR", 215, 140, 7, "#a7acb8", 600); plate(g, 125, 82, 76, ["#1a1b1f", "#08090b"], "#8d929e"); dial(g, { x: 125, y: 82, r: 73, max: 9, step: 1, small: 0.5, red: 7.4, ink: "#f4f5f7", redInk: "#e8332b", size: 15 }); write(g, "x1000 r/min", 125, 60, 7, "#a7acb8", 600); round(g, 105, 105, 40, 24, 4, "#2a1408"); write(g, "km/h", 125, 138, 7, "#a7acb8", 600); },
    move(g, d) { write(g, d.gear, 215, 161, 26, d.rpm > 7000 ? "#e8332b" : "#f4f5f7", 800); write(g, d.kmh, 125, 118, 19, "#ff9d4d", 800); needle(g, 35, 158, 22, on(d.kmh / 260), "#e8332b", 3.5, 1.7); needle(g, 125, 82, 55, on(d.rpm / 9000), "#e8332b", 7, 3); if (d.rpm > 7000) { g.fillStyle = "#e8332b"; g.beginPath(); g.arc(125, 68, 3.5, 0, TAU); g.fill(); } },
  },
  // a plain little speedometer, and a cup of water you really don't want to spill
  kei: {
    still(g) { plate(g, 170, 112, 78, ["#f6f2e4", "#ddd6c0"], "#6c6a62"); dial(g, { x: 170, y: 112, r: 76, max: 140, step: 20, small: 10, red: 120, ink: "#26241f", redInk: "#c8332b", size: 14 }); write(g, "km/h", 170, 88, 10, "#6c6a62", 700); round(g, 152, 143, 36, 23, 4, "#26241f"); write(g, "GEAR", 150, 180, 8, "#6c6a62", 700); },
    move(g, d) { write(g, d.gear, 172, 179, 17, "#26241f", 800); write(g, d.kmh, 170, 155, 18, "#f6f2e4", 800); needle(g, 170, 112, 58, on(d.kmh / 140), "#c8332b", 6, 2.6); cup(g, d.water); if (d.water.gold) { g.fillStyle = "#ffcf4a"; g.beginPath(); g.moveTo(35, 74); g.lineTo(57, 74); g.lineTo(53, 92); g.lineTo(39, 92); g.closePath(); g.fill(); g.strokeStyle = "#8a6412"; g.lineWidth = 1.5; g.stroke(); g.fillStyle = "#fff3c4"; g.fillRect(39, 77, 3, 11); } },      // the golden cup: one perfect delivery
  },
  // plain white numbers on black, and the three little off-road dials that sat on top of the dashboard
  psport: {
    still(g) { for (const [i, x] of [52, 125, 198].entries()) { plate(g, x, 30, 25, ["#14151a", "#06070a"], "#7c828f"); write(g, ["IN", "ALT", "VOLT"][i], x, 46, 7, "#9aa0ac", 600); } for (const x of [66, 184]) plate(g, x, 126, 57, ["#17181d", "#08090c"], "#7c828f"); dial(g, { x: 66, y: 126, r: 55, max: 7, step: 1, small: 0.5, red: 6, ink: "#f4f4ee", redInk: "#ff3b30", size: 13 }); dial(g, { x: 184, y: 126, r: 55, max: 200, step: 40, small: 10, red: 999, ink: "#f4f4ee", size: 11 }); write(g, "x1000", 66, 163, 8, "#9aa0ac", 600); write(g, "km/h", 184, 174, 7, "#9aa0ac", 600); },
    move(g, d) { write(g, d.gear === "R" || d.gear === "N" ? d.gear : "D" + d.gear, 125, 168, 21, "#7dff9a", 800); write(g, d.kmh, 184, 161, 18, "#ffffff", 800); needle(g, 52, 32, 15, on(0.45 + 0.03 * Math.sin(d.time * 0.4)), "#ff8a3a", 2.4, 1.3); needle(g, 125, 32, 15, on(0.3 + 0.2 * Math.sin(d.time * 0.05)), "#ff8a3a", 2.4, 1.3); needle(g, 198, 32, 15, on(0.55 + 0.12 * Math.min(1, d.rpm / 2500)), "#ff8a3a", 2.4, 1.3); needle(g, 66, 126, 42, on(d.rpm / 7000), "#ff4b2b", 5, 2.5); needle(g, 184, 126, 42, on(d.kmh / 200), "#ff4b2b", 5, 2.5); },
  },
  // three deep round tubes, with the speedometer biggest in the middle and an orange glow
  altima: {
    still(g) { plate(g, 30, 146, 29, ["#15161b", "#050609"], "#a4a9b4"); plate(g, 220, 146, 29, ["#15161b", "#050609"], "#a4a9b4"); plate(g, 125, 108, 65, ["#1b1c22", "#08090c"], "#a4a9b4"); dial(g, { x: 125, y: 108, r: 62, max: 220, step: 40, small: 10, red: 999, ink: "#ffb37a", size: 11 }); dial(g, { x: 30, y: 146, r: 27, max: 8, step: 2, small: 1, red: 6.4, ink: "#ffb37a", redInk: "#ff3b30", size: 8 }); write(g, "km/h", 125, 86, 8, "#b98a63", 600); write(g, "x1000", 30, 165, 6, "#b98a63", 600); write(g, "GEAR", 220, 130, 7, "#b98a63", 600); },
    move(g, d) { write(g, d.gear === "R" || d.gear === "N" ? d.gear : "D" + d.gear, 220, 151, 20, "#ff8a3a", 800); write(g, d.kmh, 125, 149, 22, "#ffe3cc", 800); needle(g, 125, 108, 48, on(d.kmh / 220), "#ff5a2c", 6, 2.8); needle(g, 30, 146, 20, on(d.rpm / 8000), "#ff5a2c", 4, 2); },
  },
  // two big round dials with a little screen between them, like a sensible family car
  pajero: {
    still(g) { for (const x of [62, 188]) plate(g, x, 112, 60, ["#1d2027", "#0a0b0f"], "#9aa0ac"); dial(g, { x: 62, y: 112, r: 58, max: 8, step: 1, small: 0.5, red: 6, ink: "#eef2f6", redInk: "#ff3b30", size: 14 }); dial(g, { x: 188, y: 112, r: 58, max: 220, step: 40, small: 10, red: 999, ink: "#eef2f6", size: 11 }); write(g, "x1000", 62, 150, 8, "#8d93a3", 600); write(g, "km/h", 188, 162, 7, "#8d93a3", 600); round(g, 106, 152, 38, 36, 7, "#1a0d08"); },
    move(g, d) { write(g, d.gear === "R" || d.gear === "N" ? d.gear : "D", 120, 171, 20, "#ff9a4a", 800); write(g, d.gear === "R" || d.gear === "N" ? "" : d.gear, 136, 173, 14, "#ff9a4a", 700); write(g, d.kmh, 188, 148, 19, "#ffffff", 800); needle(g, 62, 112, 45, on(d.rpm / 8000), "#ff5a3c", 5, 2.6); needle(g, 188, 112, 45, on(d.kmh / 220), "#ff5a3c", 5, 2.6); },
  },
  // a tablet stuck to the dashboard: speed, how hard the motor is working, and a battery that never goes down
  ecolo: {
    still(g) { round(g, 8, 24, 234, 162, 16, "#0c1118"); round(g, 16, 32, 218, 146, 10, "#05080d"); write(g, "km/h", 125, 128, 11, "#7fb2ff", 600); write(g, "ECOLO-AV", 62, 46, 10, "#8d93a3", 700); round(g, 196, 40, 26, 12, 3, "#3dff7c"); round(g, 222, 43, 3, 6, 1, "#3dff7c"); write(g, "POWER", 47, 166, 9, "#8d93a3", 600); },
    move(g, d) { write(g, d.kmh, 125, 96, 62, "#f4f8ff", 800); write(g, d.gear === "R" || d.gear === "N" ? d.gear : "D", 212, 74, 26, "#3dff7c", 800); round(g, 26, 142, 198, 9, 4, "#1a2230"); const k = Math.min(1, d.rpm / 18000); if (k > 0.03) round(g, 26, 142, 198 * k, 9, 4, k > 0.85 ? "#ff5a3c" : "#4f9bff");
      if (!d.auto) return write(g, "SELF-DRIVING: NOPE", 168, 166, 9, "#ffd166", 700);      // until you take the guided tour, when it really does drive itself
      const glow = 0.65 + 0.35 * Math.sin(d.time * 4); write(g, "SELF-DRIVING: ENGAGED", 166, 166, 9, "#3dff7c", 700); g.globalAlpha = glow; g.strokeStyle = "#3dff7c"; g.lineWidth = 2; g.beginPath(); g.roundRect(16, 32, 218, 146, 10); g.stroke(); g.globalAlpha = 1;
    },
  },
  // like the screen on a steering wheel: shift lights along the top and the gear as big as it can be
  f1: {
    still(g) { g.fillStyle = "#17191f"; g.beginPath(); g.roundRect(6, 22, 238, 166, 30); g.fill(); g.strokeStyle = "#383c47"; g.lineWidth = 2; g.stroke(); round(g, 26, 56, 198, 112, 8, "#04050a"); for (const [x, y, c] of [[16, 84, "#e1263c"], [16, 112, "#ffd166"], [16, 140, "#3ec4bc"], [234, 84, "#3dff7c"], [234, 112, "#7fb2ff"], [234, 140, "#ff8a3d"]]) { g.fillStyle = c; g.beginPath(); g.arc(x, y, 5, 0, TAU); g.fill(); } write(g, "km/h", 54, 128, 10, "#8d93a3", 600); write(g, "rpm", 196, 128, 10, "#8d93a3", 600); round(g, 36, 150, 178, 8, 4, "#20232d"); },
    move(g, d) { const k = Math.max(0, (d.rpm - 8500) / 4700), lit = Math.round(Math.min(1, k) * 15), flash = k >= 1 && d.time % 0.12 < 0.06; for (let i = 0; i < 15; i++) { g.fillStyle = i < lit && !flash ? i < 5 ? "#2dff6a" : i < 10 ? "#ff3030" : "#4d7dff" : "#262a34"; g.beginPath(); g.arc(34 + i * 13, 40, 5, 0, TAU); g.fill(); } write(g, d.gear, 125, 104, 84, "#f4efe6", 800); write(g, d.kmh, 54, 104, 27, "#f4efe6", 800); write(g, (d.rpm / 1000).toFixed(1), 196, 104, 24, "#ffd166", 800); round(g, 36, 150, Math.max(8, 178 * Math.min(1, d.rpm / 15000)), 8, 4, d.rpm > 12600 ? "#4d7dff" : "#2dff6a"); },
  },
};
function cup(g, w) {                         // w: { tilt, wave, level, drops }
  const x = 46, top = 106, bottom = 184, a = 30, b = 22, surface = bottom - (bottom - top) * w.level, half = a - (a - b) * (surface - top) / (bottom - top), tip = Math.tan(w.tilt) * half;
  g.save(); g.beginPath(); g.moveTo(x - a, top); g.lineTo(x + a, top); g.lineTo(x + b, bottom); g.lineTo(x - b, bottom); g.closePath(); g.fillStyle = "rgba(220,238,255,.16)"; g.fill(); g.clip();
  g.fillStyle = "#4fb4ff"; g.beginPath(); g.moveTo(x - a, surface - tip + w.wave); g.quadraticCurveTo(x, surface - w.wave * 2.4, x + a, surface + tip + w.wave); g.lineTo(x + a, bottom + 4); g.lineTo(x - a, bottom + 4); g.fill(); g.restore();
  g.strokeStyle = "#f4f8ff"; g.lineWidth = 2.6; g.beginPath(); g.moveTo(x - a, top); g.lineTo(x - b, bottom); g.lineTo(x + b, bottom); g.lineTo(x + a, top); g.stroke(); g.fillStyle = "#7cc8ff"; for (const p of w.drops) { g.beginPath(); g.arc(p.x, p.y, 2.6, 0, TAU); g.fill(); }
}

export function buildGauge(canvas) {
  const g = canvas.getContext("2d"), still = document.createElement("canvas"); let id = null, scale = 0, face = null, lastDrawn = -1;
  const water = { tilt: 0, speed: 0, wave: 0, level: 0.8, drops: [] };
  const prepare = () => { scale = Math.min(3, devicePixelRatio || 1) * Math.min(1.25, Math.max(0.5, canvas.clientWidth / W || 1)); for (const c of [canvas, still]) { c.width = Math.round(W * scale); c.height = Math.round(H * scale); } const q = still.getContext("2d"); q.scale(scale, scale); face.still(q); };
  return {
    use(car) { id = car; lastDrawn = -1; face = FACES[car]; Object.assign(water, { tilt: 0, speed: 0, wave: 0, level: 0.8, drops: [] }); prepare(); }, resize() { if (face) prepare(); }, water,
    /** d: { rpm, kmh, gear, boost, time }. sideways = how hard the car is cornering, along = speeding up or braking (units per second squared) */
    draw(d, dt, sideways, along) {
      if (id === "kei" && dt > 0) {            // the water is a weight on a spring: cornering pushes it up one side, then it rocks back
        const h = Math.min(dt, 0.05); water.speed += (-70 * water.tilt - 3.2 * water.speed + sideways * 2.6) * h; water.tilt += water.speed * h; if (Math.abs(water.tilt) > 0.95) { water.tilt = Math.sign(water.tilt) * 0.95; water.speed *= -0.3; } water.wave += (Math.sin(d.time * 21) * Math.min(3, Math.abs(along) * 0.12 + Math.abs(water.speed) * 0.35) - water.wave) * Math.min(1, h * 14);
        if (water.careful) { const over = Math.abs(water.tilt) - 0.42; if (over > 0 && water.level > 0.3) { water.level = Math.max(0.3, water.level - (0.05 + over * 1.5) * h); if (Math.random() < h * 14) water.drops.push({ x: 46 - Math.sign(water.tilt) * 31, y: 104, vx: -Math.sign(water.tilt) * (20 + Math.random() * 40), vy: -50 - Math.random() * 40 }); } }      // on a delivery it spills sooner, but a little at a time
        else if (Math.abs(water.tilt) > 0.62 && water.level > 0.3 && Math.random() < h * 16) { const s = Math.sign(water.tilt); water.level -= 0.012; water.drops.push({ x: 46 - s * 31, y: 104, vx: -s * (20 + Math.random() * 40), vy: -50 - Math.random() * 40 }); }      // spilled some
        for (const p of water.drops) { p.vy += 320 * h; p.x += p.vx * h; p.y += p.vy * h; } water.drops = water.drops.filter(p => p.y < H + 6); if (d.kmh < 2 && !water.careful) water.level = Math.min(0.8, water.level + h * 0.12);       // stop for a refill
        d.water = water;
      } else d.water = water;
      if (d.time - lastDrawn < 1 / 45 && d.time >= lastDrawn) return; lastDrawn = d.time;
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, canvas.width, canvas.height); g.drawImage(still, 0, 0); g.scale(scale, scale); face.move(g, d);
    },
  };
}
