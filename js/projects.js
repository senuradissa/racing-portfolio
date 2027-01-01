// Everything you can visit. spot = roughly where it stands, in pixels on the same Spa map as js/track.js.
import { N, nearest, pts, toWorld } from "./track.js";
import { garageAt, BOXES } from "./pitlane.js";
import { AKINA } from "./maps.js";
const SITE = "https://senuradissa.github.io/";
const GH = "https://github.com/";

export const ALL = [
  { id: "hub", title: "Home Hub", spot: [1622, 262], color: "#ffd166",
    tag: "ESP32 · Raspberry Pi · Python · C++", image: "images/home-hub.png",
    text: "A bedroom light that comes on when the door opens after dark, and a health dashboard, both running on one Raspberry Pi.\n\nThe house here works like the real thing: it notices you arriving, and turns the light off once nobody's around.",
    links: [["Light write-up", SITE + "blog/smart-light.html"], ["Dashboard write-up", SITE + "blog/health-dashboard.html"], ["Code", GH + "senuradissa/home-hub"]] },
  { id: "fpga", title: "FPGA Racing Game", spot: [1262, -4], color: "#e1263c",
    tag: "Zynq · Vivado · C · Verilog · SystemVerilog",
    text: "A top-down racing game written in C on a Zybo Z7 board, drawn to a 640×480 framebuffer and sent out over HDMI.\n\nThe big screen shows this track as a top-down game. The car on it is you.",
    links: [["Write-up", SITE + "blog/fpga-game.html"], ["Code", GH + "Carleton-University-FPGA-Dev-Club/cu-fpga-club-s26-project-fpga-custom-project"]] },
  { id: "pspi", title: "PSPi 6", spot: [962, 392], color: "#7fb2ff",
    tag: "Hardware disassembly · Raspberry Pi CM4", image: "images/pspi.jpg",
    text: "An old PSP, emptied out and rebuilt around a Raspberry Pi Compute Module 4 using othermod's custom boards.",
    links: [["Write-up", SITE + "blog/PSPi_6.html"]] },
  { id: "f1", title: "F1 Race Dashboard", spot: [-18, 934], color: "#ff8a3d",
    tag: "Raspberry Pi · Flask · OpenF1 API",
    text: "A race dashboard on a Raspberry Pi 4 that pulls session data from the OpenF1 API through a background caching thread.\n\nThe timing tower here shows your own laps.",
    links: [["Write-up", SITE + "blog/dashboard.html"], ["Code", GH + "senuradissa/Personal-F1-Session-Dashboard"]] },
  { id: "jarvis", title: "Jarvis at Home", spot: [362, 742], color: "#3ec4bc",
    tag: "Speech to text · Text to speech · Local AI models",
    text: "\"Mom, can we have Jarvis?\" \"We have Jarvis at home.\"\n\nA voice assistant that runs on local AI models.",
    links: [["Write-up", SITE + "blog/jarvis.html"], ["Code", GH + "senuradissa/Mom-we-have-Jarvis-at-home"]] },
  { id: "touge", title: "Touge Launcher", spot: [1650, 905], color: "#b26bff",
    tag: "C · PSP-1000 · Homebrew", image: "images/touge.webp", video: "images/touge.mp4",
    caption: "Running in the PPSSPP emulator, with made-up games. Car artwork drawn from a photo by Tokumeigakarinoaoshima on Wikimedia Commons, CC BY-SA 4.0.",
    text: "A game launcher I made for a real PSP-1000, with an Initial D theme. A car drives along a mountain road as you pick a game, a cup of water shows the battery, and starting a game sends the car on a downhill run.\n\nIt also has a second look with a library, plays music from the memory stick, and lets you set the processor speed for each game.",
    links: [["Code", GH + "senuradissa/touge-launcher"]] },
  { id: "bill", title: "Follow the Bill", spot: [1021, 175], color: "#5ee08a",
    tag: "Python · Flask · Gemini · Hack the Hill III",
    text: "Canadian bills, turned into something a normal person can read. It takes a real bill from Parliament and explains it in plain words, in English or French, shows who's lobbying about it, and helps you write to your MP.\n\nWe built it in a weekend at Hack the Hill III, and it won Best Use of Auth0. I did the live bills and their text, the summaries and the Listen button that reads them out.",
    links: [["Write-up", SITE + "blog/follow-the-bill.html"], ["Code", GH + "senuradissa/follow-the-bill"]] },
  { id: "nightwatch", title: "Nightwatch", spot: [1257, 625], color: "#ff6ec7",
    tag: "FastAPI · Next.js · OpenStreetMap · CUMSA Hacks",
    text: "Directions for walking home at night. Instead of only the shortest way, it finds the best-lit one.\n\nWe built it at CUMSA Hacks and came 6th. My part was finding the street lights: 91,488 of them across Ottawa, from OpenStreetMap. Every safe route is worked out from that list.",
    links: [["Write-up", SITE + "blog/nightwatch.html"], ["Code", GH + "anakafeel/Nightwatch"]] },
  { id: "ecolo", title: "Ecolo-AV", spot: [1112, 875], color: "#4f7bff",
    tag: "ROS 2 · Rust · Raspberry Pi · ESP32",
    text: "Carleton's self-driving car, and the capstone project I'm leading. By February it should drive itself from one GPS point to another and stop within a metre.\n\nI work on the car itself: its motion and GPS sensors, the computers they plug into, and the remote control's Eco and Sport modes.",
    links: [["Write-up", SITE + "blog/ecolo-av.html"], ["Code", GH + "AAV-2025-2026/ecolo-av"]] },
  { id: "snowplow", title: "Snowplow Robot", spot: [578, 370], color: "#a8e6ff",
    tag: "Arduino Due · C++ · PlatformIO · 3D printing",
    text: "A little robot that clears \"snow\" by itself. The snow is small wooden cubes, and it pushes them over a line of black tape without hitting anything on the way.\n\nA team project for a course at Carleton. I did the motors, the wheel sensors, the battery and a lot of wiring. At one point all four wheels were going backwards, but on demo day it cleared 41 cubes.",
    links: [["Write-up", SITE + "blog/snowplow.html"]] },
  { id: "about", title: "About Me", garage: 3, color: "#f4efe6",
    tag: "Computer systems engineering · Carleton University",
    text: "I'm Senura, a Sri Lankan student in Ottawa. I split my time between hardware and software, and I'm probably as much a car nerd as a tech nerd.\n\nYes, that makes me an F1 fan.",
    links: [["GitHub", GH + "senuradissa"], ["LinkedIn", "https://www.linkedin.com/in/senura-dissanayake-73113626a"], ["Full portfolio", SITE]] },
];

/** The ones you can drive to on this map. Everything is at Spa, and Touge Launcher is also waiting at the bottom of Akina. */
export const PLACES = AKINA ? ALL.filter(p => p.id === "touge") : ALL;

// Stand each one the same distance from the track, facing it, with its parking ring in between.
const AWAY = 30, PARK = 17;
for (const p of PLACES) {
  if (AKINA) { const t = pts[N - 62], side = -1, nx = t.tz * side, nz = -t.tx * side; Object.assign(p, { x: t.x + nx * 25, z: t.z + nz * 25, a: Math.atan2(-nx, -nz), zx: t.x + nx * 9, zz: t.z + nz * 9 }); continue; }
  if (p.garage !== undefined) {              // in the pits: the building is the garage, the ring is its pit box
    const g = garageAt(p.garage), at = r => [g.x - g.tz * r, g.z + g.tx * r], [x, z] = at(BOXES + 0.35), [zx, zz] = at(6.6); Object.assign(p, { x, z, a: Math.atan2(g.tz, -g.tx), zx, zz }); continue;
  }
  const s = toWorld(p.spot), t = pts[nearest(s.x, s.z).i], d = Math.hypot(s.x - t.x, s.z - t.z), nx = (s.x - t.x) / d, nz = (s.z - t.z) / d;
  Object.assign(p, { x: t.x + nx * AWAY, z: t.z + nz * AWAY, a: Math.atan2(-nx, -nz), zx: t.x + nx * (AWAY - PARK), zz: t.z + nz * (AWAY - PARK) });
}
