import assert from "node:assert/strict";
import { savePNG } from "./lib/export-loop.js";
import {
    blendColor,
    createCanvas,
    fill,
    fillRect,
    fillTriangle,
    packRGBA,
} from "./lib/gfx.js";

const W = 320;
const H = 200;

const BG = packRGBA(14, 16, 26);
const LIGHT_BOX = packRGBA(215, 220, 230);
const CYAN = packRGBA(80, 235, 255);
const MAGENTA = packRGBA(255, 80, 170);
const GOLD = packRGBA(255, 220, 80);
const INDIGO = packRGBA(110, 130, 255);
const CYAN_HALF = packRGBA(80, 235, 255, 128);
const MAGENTA_HALF = packRGBA(255, 80, 170, 128);
const GOLD_HALF = packRGBA(255, 220, 80, 128);
const INVISIBLE = packRGBA(255, 255, 255, 0);

function verifyTriangles() {
    const c = createCanvas(64, 64);
    const expected = blendColor(BG, CYAN_HALF);

    // 1. Watertight shared diagonal: two 50%-alpha triangles forming [10..50) x [10..50)
    //    Every pixel inside must be blended ONCE (no cracks, no double-blended diagonal seam).
    fill(c, BG);
    fillTriangle(c, 10, 10, 50, 10, 50, 50, CYAN_HALF);
    fillTriangle(c, 10, 10, 50, 50, 10, 50, CYAN_HALF);

    for (let y = 0; y < c.height; y++) {
        for (let x = 0; x < c.width; x++) {
            const inside = x >= 10 && x < 50 && y >= 10 && y < 50;
            assert.equal(
                c.pixels[y * c.width + x],
                inside ? expected : BG,
                `Mismatch at (${x}, ${y})`,
            );
        }
    }

    // 2. General triangle with fractional middle vertex y1 = 23.3:
    //    Every touched pixel must be blended once (no double-drawn split scanline).
    fill(c, BG);
    fillTriangle(c, 30.2, 5.1, 55.7, 23.3, 12.4, 54.8, CYAN_HALF);
    let touched = 0;
    for (let i = 0; i < c.pixels.length; i++) {
        const p = c.pixels[i];
        if (p === expected) touched++;
        else assert.equal(p, BG, `Double-blended or corrupt pixel at ${i}`);
    }
    assert.ok(touched > 0, "Expected general triangle to draw pixels");

    // 3. Degenerate, invisible, and non-finite triangles are no-ops
    fill(c, BG);
    fillTriangle(c, 10, 20, 30, 20, 50, 20, CYAN); // zero height
    fillTriangle(c, 20, 10, 20, 30, 20, 50, CYAN); // zero width
    fillTriangle(c, 10, 10, 40, 10, 25, 40, INVISIBLE);
    fillTriangle(c, Number.NaN, 10, 40, 10, 25, 40, CYAN);
    for (let i = 0; i < c.pixels.length; i++) {
        assert.equal(c.pixels[i], BG);
    }

    // 4. Left-edge clipping must not wrap onto the previous row
    fill(c, BG);
    fillTriangle(c, -20, 20, 10, 10, 10, 30, MAGENTA_HALF);
    assert.equal(c.pixels[19 * c.width + (c.width - 1)], BG);
}

verifyTriangles();

const canvas = createCanvas(W, H);
fill(canvas, BG);
fillRect(canvas, 170, 20, 130, H - 40, LIGHT_BOX);

// Left: opaque pinwheel (6 triangles sharing a center vertex and radial edges)
const cx = 82;
const cy = 100;
const r = 64;
const fanColors = [CYAN, MAGENTA, GOLD, INDIGO, CYAN, MAGENTA];
for (let i = 0; i < 6; i++) {
    const a0 = (i / 6) * Math.PI * 2 - 0.2;
    const a1 = ((i + 1) / 6) * Math.PI * 2 - 0.2;
    fillTriangle(
        canvas,
        cx,
        cy,
        cx + Math.cos(a0) * r,
        cy + Math.sin(a0) * r,
        cx + Math.cos(a1) * r,
        cy + Math.sin(a1) * r,
        fanColors[i],
    );
}

// Right: translucent 2-triangle diamond (should look completely uniform—no center seam)
fillTriangle(canvas, 210, 40, 260, 100, 160, 100, CYAN_HALF);
fillTriangle(canvas, 160, 100, 260, 100, 210, 160, CYAN_HALF);

// Overlapping translucent triangles (Glenz preview!)
fillTriangle(canvas, 195, 55, 290, 85, 225, 165, MAGENTA_HALF);
fillTriangle(canvas, 255, 35, 295, 145, 180, 125, GOLD_HALF);

// Clipped triangles crossing all four borders
fillTriangle(canvas, -25, -10, 35, 15, 5, 45, GOLD_HALF);
fillTriangle(canvas, W - 20, H - 30, W + 30, H - 10, W - 5, H + 25, CYAN_HALF);

await savePNG(canvas, "test-triangles");
console.log("test-triangles.js passed and wrote out/test-triangles.png");
