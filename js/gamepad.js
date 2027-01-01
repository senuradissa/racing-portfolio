// Controllers. The browser can't tell us when a button is pressed, so every frame we look at the pad and compare it with last time.
const DEAD = 0.14;                           // sticks never rest at exactly 0, so ignore the first bit
const curve = v => { const a = Math.max(0, Math.abs(v) - DEAD) / (1 - DEAD); return Math.sign(v) * a ** 1.5; };      // gentle near the middle, full at the edge
const B = { a: 0, b: 1, x: 2, y: 3, lb: 4, rb: 5, lt: 6, rt: 7, view: 8, menu: 9, rs: 11, up: 12, down: 13, left: 14, right: 15 };

/** actions: what each button does, by name. Returns {drive, read(), rumble(), connected}. */
export function buildPad(actions) {
  const drive = { gas: 0, brake: 0, left: 0, right: 0, drift: 0, look: 0 }, stick = { x: 0, y: 0 }; let before = [], muted = [], connected = false, buzzed = 0, device = null;
  const rest = () => { for (const k in drive) drive[k] = 0; stick.x = stick.y = 0; };
  return {
    drive, stick, get connected() { return connected; }, get kind() { return /playstation|dualsense|dualshock|054c/i.test(device?.id || "") ? "ps" : "xbox"; },
    read() {
      device = null; for (const p of navigator.getGamepads?.() || []) if (p && p.connected && p.mapping === "standard") { device = p; break; }
      if (!device) { if (connected) { connected = false; rest(); before = []; actions.change?.(false); } return; }
      if (!connected) { connected = true; before = device.buttons.map(b => b.pressed); actions.change?.(true); }
      const down = n => device.buttons[n]?.pressed || false, value = n => { const v = device.buttons[n]?.value || 0; return v > 0.04 ? v : 0; }, held = n => down(n) && !muted[n], steer = held(B.left) ? -1 : held(B.right) ? 1 : curve(device.axes[0] || 0);
      const inMenu = actions.menuOpen(); muted = device.buttons.map((b, n) => b.pressed && (inMenu || muted[n] || false));      // a button pressed in a menu does nothing to the car until you let go of it
      if (inMenu) rest(); else Object.assign(drive, { gas: value(B.rt), brake: value(B.lt), left: Math.max(0, -steer), right: Math.max(0, steer), drift: held(B.a) ? 1 : 0, look: down(B.rs) ? 1 : 0 });
      const still = inMenu || down(B.rs); stick.x = still ? 0 : curve(device.axes[2] || 0); stick.y = still ? 0 : curve(device.axes[3] || 0);      // the right stick looks around, unless it's pressed in
      for (const [name, n] of Object.entries(B)) if (down(n) && !before[n]) actions.press(name); else if (!down(n) && before[n]) actions.release?.(name);
      before = device.buttons.map(b => b.pressed);
    },
    /** A short shake. strong and weak are 0 to 1. */
    rumble(strong, weak, ms) { const now = performance.now(); if (!device || now < buzzed) return; buzzed = now + ms * 0.8; try { device.vibrationActuator?.playEffect?.("dual-rumble", { duration: ms, strongMagnitude: Math.min(1, strong), weakMagnitude: Math.min(1, weak) })?.catch?.(() => {}); } catch {} },
  };
}
