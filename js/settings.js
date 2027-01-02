// Your choices, remembered by the browser. Volumes go from 0 to 1.
const START = { engine: 1, effects: 1, music: 0.8, chime: 0.4, shake: true, stories: true }, KEY = "settings";
export const settings = { ...START };
try { const saved = JSON.parse(localStorage.getItem(KEY)) ?? {}; if (saved.chime === false) saved.chime = 0; for (const k in START) if (typeof saved[k] === typeof START[k]) settings[k] = typeof START[k] === "number" ? Math.min(1, Math.max(0, saved[k])) : saved[k]; } catch {}
export function change(name, value) { settings[name] = value; try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch {} }

/**
 * Builds the settings window. rows: [label, kind, options]
 * kind "slider": { get, set }.   kind "choice": { names, get, set } where get gives the number of the one that's on.
 */
export function buildSettings(box, rows) {
  const list = box.querySelector("#settings-list"), refresh = [];
  for (const [label, kind, o] of rows) {
    const row = document.createElement("div"), name = document.createElement("span"), id = "set-" + label.toLowerCase().replace(/\W+/g, "-"); row.className = "row"; name.textContent = label; name.id = id; row.append(name);
    if (kind === "slider") {
      const s = document.createElement("input"), n = document.createElement("output"); Object.assign(s, { type: "range", min: 0, max: 100, step: 5 }); s.setAttribute("aria-labelledby", id); const show = () => { s.value = Math.round(o.get() * 100); n.textContent = s.value + "%"; }; s.oninput = () => { o.set(s.value / 100); show(); }; row.append(s, n); refresh.push(show);
    } else {
      const group = document.createElement("div"); group.className = "choice"; group.setAttribute("role", "group"); group.setAttribute("aria-labelledby", id); o.names.forEach((text, i) => { const b = document.createElement("button"); b.type = "button"; b.textContent = text; b.onclick = () => { o.set(i); for (const f of refresh) f(); }; group.append(b); }); row.append(group);
      refresh.push(() => [...group.children].forEach((b, i) => b.setAttribute("aria-pressed", i === o.get())));
    }
    list.append(row);
  }
  box.querySelector(".close").onclick = () => box.close(); box.addEventListener("click", e => { if (e.target === box) box.close(); }); box.addEventListener("keydown", e => { if (e.code === "KeyO") { box.close(); e.preventDefault(); } e.stopPropagation(); });
  return { open() { for (const f of refresh) f(); box.showModal(); list.querySelector("input, button").focus(); } };
}
