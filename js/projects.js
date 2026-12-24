// Everything you can visit. x/z = where the landmark stands, zx/zz = where to park, a = which way it faces.
const SITE = "https://senuradissa.github.io/";
const GH = "https://github.com/";

export const PLACES = [
  { id: "hub", title: "Home Hub", x: -55, z: 28, a: 0, zx: -55, zz: 41, color: "#ffd166",
    tag: "ESP32 · Raspberry Pi · Python · C++", image: "images/home-hub.png",
    text: "A bedroom light that comes on when the door opens after dark, and a health dashboard, both running on one Raspberry Pi.\n\nThe house here works like the real thing: it notices you arriving, and turns the light off once nobody's around.",
    links: [["Light write-up", SITE + "blog/smart-light.html"], ["Dashboard write-up", SITE + "blog/health-dashboard.html"], ["Code", GH + "senuradissa/home-hub"]] },
  { id: "fpga", title: "FPGA Racing Game", x: 46, z: 26, a: 0, zx: 46, zz: 38, color: "#e1263c",
    tag: "Zynq · Vivado · C · Verilog · SystemVerilog",
    text: "A top-down racing game written in C on a Zybo Z7 board, drawn to a 640×480 framebuffer and sent out over HDMI.\n\nThe big screen shows this island as a top-down game. The car on it is you.",
    links: [["Write-up", SITE + "blog/fpga-game.html"], ["Code", GH + "Carleton-University-FPGA-Dev-Club/cu-fpga-club-s26-project-fpga-custom-project"]] },
  { id: "pspi", title: "PSPi 6", x: 36, z: -30, a: 0, zx: 36, zz: -17, color: "#7fb2ff",
    tag: "Hardware disassembly · Raspberry Pi CM4", image: "images/pspi.jpg",
    text: "An old PSP, emptied out and rebuilt around a Raspberry Pi Compute Module 4 using othermod's custom boards.",
    links: [["Write-up", SITE + "blog/PSPi_6.html"]] },
  { id: "f1", title: "F1 Race Dashboard", x: 14, z: 46, a: 0, zx: 14, zz: 55, color: "#ff8a3d",
    tag: "Raspberry Pi · Flask · OpenF1 API",
    text: "A race dashboard on a Raspberry Pi 4 that pulls session data from the OpenF1 API through a background caching thread.\n\nThe timing tower here shows your own laps.",
    links: [["Write-up", SITE + "blog/dashboard.html"], ["Code", GH + "senuradissa/Personal-F1-Session-Dashboard"]] },
  { id: "jarvis", title: "Jarvis at Home", x: -72, z: -22, a: 0, zx: -72, zz: -10, color: "#3ec4bc",
    tag: "Speech to text · Text to speech · Local AI models",
    text: "\"Mom, can we have Jarvis?\" \"We have Jarvis at home.\"\n\nA voice assistant that runs on local AI models.",
    links: [["Write-up", SITE + "blog/jarvis.html"], ["Code", GH + "senuradissa/Mom-we-have-Jarvis-at-home"]] },
  { id: "about", title: "About Me", x: 6, z: 6, a: 0, zx: 6, zz: 17, color: "#f4efe6",
    tag: "Computer systems engineering · Carleton University",
    text: "I'm Senura, a Sri Lankan student in Ottawa. I split my time between hardware and software, and I'm probably as much a car nerd as a tech nerd.\n\nYes, that makes me an F1 fan.",
    links: [["GitHub", GH + "senuradissa"], ["LinkedIn", "https://www.linkedin.com/in/senura-dissanayake-73113626a"], ["Full portfolio", SITE]] },
];
