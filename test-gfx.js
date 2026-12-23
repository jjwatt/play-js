import { savePNG } from "./lib/export-loop.js";
import { createCanvas, fill, fillRect, packRGBA } from "./lib/gfx.js";

const canvas = createCanvas(320, 200);

fill(canvas, packRGBA(18, 20, 30));

// Center box
fillRect(canvas, 110, 60, 100, 80, packRGBA(235, 145, 30));

// Clipping checks: top-left, bottom-right, and fully off-screen
fillRect(canvas, -20, -15, 50, 40, packRGBA(45, 195, 120));
fillRect(canvas, 290, 175, 60, 50, packRGBA(30, 185, 235));
fillRect(canvas, -80, 40, 30, 30, packRGBA(255, 0, 0));

await savePNG(canvas, "rect-test");
