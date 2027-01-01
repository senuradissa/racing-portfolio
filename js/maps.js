// Which place are we driving in? Spa is where the projects are. ?map=akina in the address opens the mountain instead.
export const MAP = new URLSearchParams(globalThis.location?.search ?? "").get("map") === "akina" ? "akina" : "spa";
export const AKINA = MAP === "akina";
/** Opens the other map. It's a fresh page, because nearly everything is built around the shape of the road. at = a project to go straight to. */
export function openMap(map, at, extra = "") { const q = new URLSearchParams(extra); if (map === "akina") q.set("map", "akina"); if (at) q.set("at", at); const s = q.toString(); location.href = location.pathname + (s ? "?" + s : ""); }
