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
const LIGHT_PANEL = packRGBA(145, 165, 195);
const MID_BAND = packRGBA(75, 95, 135);
const CYAN = packRGBA(80, 235, 255);
const MAGENTA = packRGBA(255, 80, 170);
const CYAN_HALF = packRGBA(80, 235, 255, 128);
const OUTLINE = packRGBA(18, 12, 34);
const SHADOW = packRGBA(10, 12, 26, 120);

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

    // 5. Outline padding and 4-sided pixel coverage
    const outlined = createTextCanvas("H", CYAN, {
        scale: 1,
        outlineColor: MAGENTA,
        outlineWidth: 1,
    });
    assert.equal(outlined.width, 10, "8px glyph + 1px outline on left & right");
    assert.equal(
        outlined.height,
        10,
        "8px glyph + 1px outline on top & bottom",
    );
    assert.equal(
        outlined.pixels[1 * outlined.width + 1],
        CYAN,
        "Main glyph pixel at (1, 1)",
    );
    assert.equal(
        outlined.pixels[0 * outlined.width + 1],
        MAGENTA,
        "Top outline pixel",
    );
    assert.equal(
        outlined.pixels[1 * outlined.width + 0],
        MAGENTA,
        "Left outline pixel",
    );
    assert.equal(
        outlined.pixels[0 * outlined.width + 0],
        MAGENTA,
        "Top-left corner outline",
    );
    assert.equal(
        outlined.pixels[8 * outlined.width + 1],
        MAGENTA,
        "Bottom outline pixel",
    );
    assert.equal(
        outlined.pixels[1 * outlined.width + 8],
        MAGENTA,
        "Right outline pixel",
    );
    assert.equal(
        outlined.pixels[1 * outlined.width + 4],
        0,
        "Interior gap stays transparent",
    );

    // 6. Outline + larger drop shadow uses Math.max(outline, shadow) on right & bottom
    const both = createTextCanvas("H", CYAN, {
        scale: 1,
        outlineColor: MAGENTA,
        outlineWidth: 1,
        shadowColor: SHADOW,
        shadowX: 3,
        shadowY: 2,
    });
    assert.equal(both.width, 1 + 8 + 3);
    assert.equal(both.height, 1 + 8 + 2);
}

verifyBlitAndText();

// Visual test
const canvas = createCanvas(W, H);
fill(canvas, BG);

// Light panel behind text and a bright band behind the sine wave so dark outlines pop
fillRect(canvas, 20, 12, W - 40, 62, LIGHT_PANEL);
fillRect(canvas, 0, 96, W, 28, MID_BAND);

// Gold-to-amber
const goldGradient = (
    /** @type {number} */ row,
    /** @type {number} */ totalH,
) => {
    const t = row / Math.max(1, totalH - 1);
    const r = 255;
    const g = Math.round(250 - t * 135);
    const b = Math.round(170 - t * 150);
    return packRGBA(r, g, b);
};

const neonGradient = (
    /** @type {number} */ row,
    /** @type {number} */ totalH,
) => {
    const t = row / Math.max(1, totalH - 1);
    const r = Math.round(80 + t * 175);
    const g = Math.round(240 - t * 160);
    const b = Math.round(255 - t * 75);
    return packRGBA(r, g, b);
};

const banner = createTextCanvas("TEST", goldGradient, {
    scale: 5,
    spacing: 4,
    outlineColor: OUTLINE,
    outlineWidth: 2,
    shadowColor: SHADOW,
    shadowX: 5,
    shadowY: 5,
});
blit(canvas, banner, Math.floor((W - banner.width) / 2), 20);

const waveStrip = createTextCanvas("SINE WAVE", neonGradient, {
    scale: 2,
    spacing: 2,
    outlineColor: OUTLINE,
    outlineWidth: 1,
    shadowColor: SHADOW,
    shadowX: 2,
    shadowY: 2,
});
const stripStartX = Math.floor((W - waveStrip.width) / 2);
for (let col = 0; col < waveStrip.width; col++) {
    const waveY = Math.round(102 + Math.sin(col * 0.045) * 12);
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

drawText(canvas, "ABCDEFGHIJKLMNOPQRSTUVWXYZ", 20, 154, CYAN);
drawText(canvas, "0123456789 !'*,.-/:?+", 20, 170, packRGBA(220, 225, 240));

await savePNG(canvas, "test-text");
console.log("test-text.js passed and wrote out/test-text.png");
