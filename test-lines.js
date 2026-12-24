import { savePNG } from "./lib/export-loop.js";
import { createCanvas, drawLine, fill, packRGBA, palettes } from "./lib/gfx.js";

const canvas = createCanvas(320, 200);
const cx = canvas.width / 2;
const cy = canvas.height / 2;

fill(canvas, packRGBA(18, 20, 30));

// 1. Starburst covering all 8 octants (radius 220 extends past all four edges)
const palette = palettes.rainbow();
const rays = 36;
const radius = 220;

for (let i = 0; i < rays; i++) {
    const angle = (i / rays) * Math.PI * 2;
    const x2 = cx + Math.cos(angle) * radius;
    const y2 = cy + Math.sin(angle) * radius;
    const color = palette[Math.floor((i / rays) * 256)];

    drawLine(canvas, cx, cy, x2, y2, color);
}

// 2. Backwards horizontal and vertical lines clipped on both ends
const white = packRGBA(255, 255, 255);
drawLine(canvas, canvas.width + 40, cy, -40, cy, white);
drawLine(canvas, cx, canvas.height + 40, cx, -40, white);

// 3. Completely off-screen line (should draw nothing and not wrap)
drawLine(canvas, -60, -20, -10, canvas.height + 20, packRGBA(255, 0, 0));

// 4. Zero-length line (checks that the loop terminates cleanly on a single pixel)
drawLine(canvas, cx, cy, cx, cy, packRGBA(255, 255, 0));

await savePNG(canvas, "line-test");
