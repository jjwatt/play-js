import assert from "node:assert/strict";
import { savePNG } from "./lib/export-loop.js";
import {
    blendColor,
    createCanvas,
    drawLine,
    fill,
    fillRect,
    packRGBA,
} from "./lib/gfx.js";

const W = 320;
const H = 200;

const BG = packRGBA(14, 16, 26);
const LIGHT_BAR = packRGBA(220, 225, 235);
const CYAN = packRGBA(80, 235, 255);
const MAGENTA = packRGBA(255, 80, 170);
const GOLD_HALF = packRGBA(255, 220, 80, 128);
const CYAN_HALF = packRGBA(80, 235, 255, 128);
const MAGENTA_HALF = packRGBA(255, 80, 170, 128);
const INVISIBLE = packRGBA(255, 255, 255, 0);

function verifyLines() {
    const c = createCanvas(32, 32);
    const expected = blendColor(BG, CYAN_HALF);

    // 1. Every pixel on a single blended line should be blended exactly once
    fill(c, BG);
    drawLine(c, 2, 2, 29, 25, CYAN_HALF);

    let touched = 0;
    for (let i = 0; i < c.pixels.length; i++) {
        const p = c.pixels[i];
        if (p === expected) {
            touched++;
        } else {
            assert.equal(p, BG, `Unexpected pixel value at index ${i}`);
        }
    }
    assert.ok(touched > 0, "Blended line should modify at least one pixel");

    // 2. Alpha = 0 and non-finite endpoints should be no-ops
    fill(c, BG);
    drawLine(c, 0, 0, 31, 31, INVISIBLE);
    drawLine(c, Number.NaN, 0, 10, 10, CYAN);
    drawLine(c, 0, Number.POSITIVE_INFINITY, 10, 10, CYAN);
    for (let i = 0; i < c.pixels.length; i++) {
        assert.equal(c.pixels[i], BG);
    }

    // 3. Clipping past the left edge must not wrap onto the previous row
    fill(c, BG);
    drawLine(c, -10, 10, 5, 10, MAGENTA);
    assert.equal(c.pixels[10 * c.width + 0], MAGENTA);
    assert.equal(c.pixels[10 * c.width + 5], MAGENTA);
    assert.equal(c.pixels[9 * c.width + (c.width - 1)], BG);
}

verifyLines();

const canvas = createCanvas(W, H);
fill(canvas, BG);

// Light backdrop strip on the right to make alpha blending visible
fillRect(canvas, 200, 16, 80, H - 32, LIGHT_BAR);

// Opaque starburst on the left
const leftCx = 90;
const leftCy = H / 2;
for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    drawLine(
        canvas,
        leftCx,
        leftCy,
        leftCx + Math.cos(a) * 150,
        leftCy + Math.sin(a) * 150,
        i % 2 === 0 ? CYAN : MAGENTA,
    );
}

// Blended starburst on the right
const rightCx = 230;
const rightCy = H / 2;
for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    drawLine(
        canvas,
        rightCx,
        rightCy,
        rightCx + Math.cos(a) * 130,
        rightCy + Math.sin(a) * 130,
        i % 2 === 0 ? CYAN_HALF : MAGENTA_HALF,
    );
}

// Translucent crosshatch in the middle
for (let offset = -36; offset <= 36; offset += 12) {
    drawLine(canvas, 130 + offset, 25, 195 + offset, 175, GOLD_HALF);
    drawLine(canvas, 195 + offset, 25, 130 + offset, 175, GOLD_HALF);
}

drawLine(canvas, 0, 0, W - 1, H - 1, INVISIBLE);

await savePNG(canvas, "test-lines");
console.log("test-lines.js passed and wrote out/test-lines.png");
