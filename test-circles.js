import assert from "node:assert/strict";
import { savePNG } from "./lib/export-loop.js";
import {
    blendColor,
    createCanvas,
    drawCircle,
    fill,
    fillCircle,
    fillRect,
    packRGBA,
} from "./lib/gfx.js";

const W = 320;
const H = 200;

const BG = packRGBA(14, 16, 26);
const LIGHT_BOX = packRGBA(215, 220, 230);
const CYAN = packRGBA(80, 235, 255);
const MAGENTA = packRGBA(255, 80, 170);
const GOLD = packRGBA(255, 220, 80);
const CYAN_HALF = packRGBA(80, 235, 255, 128);
const MAGENTA_HALF = packRGBA(255, 80, 170, 128);
const GOLD_HALF = packRGBA(255, 220, 80, 128);
const INVISIBLE = packRGBA(255, 255, 255, 0);

function verifyCirclesAndFills() {
    const c = createCanvas(64, 64);
    const cx = 32;
    const cy = 32;
    const expectedHalf = blendColor(BG, CYAN_HALF);

    // 1. Transparent fillCircle and drawCircle must be no-ops
    fill(c, BG);
    fillCircle(c, cx, cy, 15, INVISIBLE);
    drawCircle(c, cx, cy, 15, INVISIBLE);
    for (let i = 0; i < c.pixels.length; i++) {
        assert.equal(c.pixels[i], BG, "Invisible draw should be a no-op");
    }

    // 2. Translucent fillCircle blend verification
    fill(c, BG);
    fillCircle(c, cx, cy, 10, CYAN_HALF);
    assert.equal(c.pixels[cy * c.width + cx], expectedHalf);

    // 3. Translucent fillRect blend verification
    fill(c, BG);
    fillRect(c, 10, 10, 20, 20, CYAN_HALF);
    assert.equal(c.pixels[15 * c.width + 15], expectedHalf);
    assert.equal(c.pixels[0], BG);

    // 4. Overlapping blended fills compounding properly
    fill(c, BG);
    fillCircle(c, cx, cy, 12, CYAN_HALF);
    fillCircle(c, cx, cy, 12, CYAN_HALF);
    const expectedDouble = blendColor(expectedHalf, CYAN_HALF);
    assert.equal(
        c.pixels[cy * c.width + cx],
        expectedDouble,
        "Two 50% layers should compound",
    );

    // 5. Bounds clipping doesn't wrap rows
    fill(c, BG);
    fillCircle(c, -5, 10, 10, MAGENTA_HALF);
    assert.equal(
        c.pixels[9 * c.width + (c.width - 1)],
        BG,
        "Must not wrap onto previous line",
    );
}

verifyCirclesAndFills();

const canvas = createCanvas(W, H);
fill(canvas, BG);

// Light backdrop on the right half so translucent shapes show contrast
fillRect(canvas, 175, 20, 125, H - 40, LIGHT_BOX);

// Top-left: concentric opaque drawCircle rings
for (const r of [1, 3, 6, 12, 20, 30, 42]) {
    drawCircle(canvas, 65, 65, r, CYAN);
}

// Bottom-left: fillCircle with golden rim
fillCircle(canvas, 65, 148, 26, MAGENTA);
drawCircle(canvas, 65, 148, 26, GOLD);

// Center: Blended overlapping translucent filled circles
fillCircle(canvas, 170, 95, 36, CYAN_HALF);
fillCircle(canvas, 205, 95, 36, MAGENTA_HALF);
fillCircle(canvas, 187, 125, 36, GOLD_HALF);

// Center-top: Blended translucent rectangles
fillRect(canvas, 140, 25, 45, 35, CYAN_HALF);
fillRect(canvas, 160, 35, 45, 35, MAGENTA_HALF);

// Concentric translucent rings on the far right
for (const r of [10, 18, 26, 34]) {
    drawCircle(canvas, 262, 100, r, CYAN_HALF);
}

// Boundary clipping: straddling corners and edges
fillCircle(canvas, 0, 0, 22, GOLD_HALF);
drawCircle(canvas, W - 1, 0, 28, CYAN_HALF);
fillCircle(canvas, W - 1, H - 1, 24, MAGENTA_HALF);
drawCircle(canvas, 145, H - 1, 26, GOLD_HALF);

await savePNG(canvas, "test-circles");
console.log("test-circles.js passed and wrote out/test-circles.png");
