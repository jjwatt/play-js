import assert from "node:assert/strict";
import { savePNG } from "./lib/export-loop.js";
import { createTextCanvas, drawText, measureText } from "./lib/font.js";
import {
    blendColor,
    blit,
    createCanvas,
    fill,
    fillRect,
    packRGBA,
    setPixel,
} from "./lib/gfx.js";

const W = 320;
const H = 200;

const BG = packRGBA(10, 12, 26);
const CYAN = packRGBA(80, 235, 255);
const MAGENTA = packRGBA(255, 80, 170);
const CYAN_HALF = packRGBA(80, 235, 255, 128);
const SHADOW = packRGBA(4, 6, 16, 190);

function verifyBlitAndText() {
    // 1. Transparent skip + opaque copy + translucent blend
    const dst = createCanvas(16, 16);
    const src = createCanvas(4, 4);
    fill(dst, BG);
    setPixel(src, 0, 0, CYAN); // opaque
    setPixel(src, 1, 0, CYAN_HALF); // translucent
    // (2, 0) stays 0 (transparent)

    blit(dst, src, 5, 5);
    assert.equal(dst.pixels[5 * dst.width + 5], CYAN);
    assert.equal(dst.pixels[5 * dst.width + 6], blendColor(BG, CYAN_HALF));
    assert.equal(dst.pixels[5 * dst.width + 7], BG);

    // 2. Sub-rectangle slice (1-pixel-wide vertical column, used by sine scrollers)
    fill(dst, BG);
    fillRect(src, 0, 0, 4, 4, MAGENTA);
    fillRect(src, 2, 0, 1, 4, CYAN);
    blit(dst, src, 8, 4, 2, 0, 1, 4);
    assert.equal(dst.pixels[4 * dst.width + 8], CYAN);
    assert.equal(dst.pixels[7 * dst.width + 8], CYAN);
    assert.equal(dst.pixels[4 * dst.width + 7], BG);
    assert.equal(dst.pixels[4 * dst.width + 9], BG);

    // 3. Negative destination clipping must shift source X without wrapping rows
    fill(dst, BG);
    blit(dst, src, -2, 6);
    assert.equal(
        dst.pixels[6 * dst.width + 0],
        CYAN,
        "src col 2 should land at dst col 0",
    );
    assert.equal(
        dst.pixels[6 * dst.width + 1],
        MAGENTA,
        "src col 3 should land at dst col 1",
    );
    assert.equal(
        dst.pixels[5 * dst.width + (dst.width - 1)],
        BG,
        "Must not wrap to previous row",
    );

    // 4. measureText sanity check
    assert.deepEqual(measureText("2027", { scale: 5, spacing: 4 }), {
        width: 4 * 40 + 3 * 4,
        height: 40,
    });
}

verifyBlitAndText();

// Visual test
const canvas = createCanvas(W, H);
fill(canvas, BG);

// Gold-to-amber vertical gradient callback for "2027"
const goldGradient = (row, totalH) => {
    const t = row / Math.max(1, totalH - 1);
    const r = 255;
    const g = Math.round(250 - t * 135);
    const b = Math.round(170 - t * 150);
    return packRGBA(r, g, b);
};

// Cyan-to-magenta gradient for the sine-wave preview strip
const neonGradient = (row, totalH) => {
    const t = row / Math.max(1, totalH - 1);
    const r = Math.round(80 + t * 175);
    const g = Math.round(240 - t * 160);
    const b = Math.round(255 - t * 75);
    return packRGBA(r, g, b);
};

// 1. Pre-rendered "2027" banner blitted centered near the top
const yearBanner = createTextCanvas("2027", goldGradient, {
    scale: 5,
    spacing: 4,
    shadowColor: SHADOW,
    shadowX: 3,
    shadowY: 3,
});
blit(canvas, yearBanner, Math.floor((W - yearBanner.width) / 2), 20);

// 2. Column-sliced sine wave preview of "HAPPY NEW YEAR!"
const waveStrip = createTextCanvas("HAPPY NEW YEAR!", neonGradient, {
    scale: 2,
    spacing: 2,
    shadowColor: SHADOW,
    shadowX: 2,
    shadowY: 2,
});
const stripStartX = Math.floor((W - waveStrip.width) / 2);
for (let col = 0; col < waveStrip.width; col++) {
    const waveY = Math.round(92 + Math.sin(col * 0.045) * 12);
    blit(
        canvas,
        waveStrip,
        stripStartX + col,
        waveY,
        col,
        0,
        1,
        waveStrip.height,
    );
}

// 3. Full glyph sheet at scale = 1 so every character can be checked at a glance
drawText(canvas, "ABCDEFGHIJKLMNOPQRSTUVWXYZ", 20, 152, CYAN);
drawText(canvas, "0123456789 !'*,.-/:?+", 20, 168, packRGBA(220, 225, 240));

await savePNG(canvas, "test-text");
console.log("test-text.js passed and wrote out/test-text.png");
