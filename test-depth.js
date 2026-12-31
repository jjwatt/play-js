import assert from "node:assert/strict";
import { savePNG } from "./lib/export-loop.js";
import {
    clearDepth,
    createCanvas,
    drawSphere,
    fill,
    fillTriangleDepth,
    packRGBA,
} from "./lib/gfx.js";

const W = 320;
const H = 200;

const BG = packRGBA(14, 16, 26);
const CYAN = packRGBA(80, 235, 255);
const MAGENTA = packRGBA(255, 80, 170);
const GOLD = packRGBA(255, 220, 80);

function verifyDepth() {
    const c = createCanvas(64, 64);

    // 1. Draw-order independence: draw closer triangle FIRST, farther triangle SECOND
    fill(c, BG);
    clearDepth(c);
    fillTriangleDepth(c, 10, 10, 3, 50, 10, 3, 30, 50, 3, CYAN);
    fillTriangleDepth(c, 30, 10, 6, 10, 50, 6, 50, 50, 6, MAGENTA);

    assert.equal(c.pixels[30 * c.width + 30], CYAN, "Closer triangle must win");
    assert.ok(Math.abs(c.depth[30 * c.width + 30] - 3) < 1e-5);
    assert.equal(
        c.pixels[45 * c.width + 15],
        MAGENTA,
        "Exposed back triangle must draw",
    );
    assert.ok(Math.abs(c.depth[45 * c.width + 15] - 6) < 1e-5);

    // 2. Perspective-correct 1/z check (naive linear z would yield ~5.075 instead of ~3.249)
    fill(c, BG);
    clearDepth(c);
    fillTriangleDepth(c, 10, 10, 2, 50, 10, 8, 10, 50, 2, CYAN);
    const expectedInvZ = 0.5 + ((30.5 - 10) / 40) * (0.125 - 0.5);
    const expectedZ = 1 / expectedInvZ;
    assert.ok(
        Math.abs(c.depth[15 * c.width + 30] - expectedZ) < 1e-5,
        `Expected perspective z=${expectedZ}, got ${c.depth[15 * c.width + 30]}`,
    );

    // 3. Two tilted triangles slicing through each other
    fill(c, BG);
    clearDepth(c);
    fillTriangleDepth(c, 10, 10, 2, 50, 30, 8, 10, 50, 2, CYAN);
    fillTriangleDepth(c, 50, 10, 2, 50, 50, 2, 10, 30, 8, MAGENTA);
    assert.equal(
        c.pixels[30 * c.width + 20],
        CYAN,
        "Left side should belong to cyan",
    );
    assert.equal(
        c.pixels[30 * c.width + 40],
        MAGENTA,
        "Right side should belong to magenta",
    );

    // 4. Interop with drawSphere: sphere centered at z=4.5 with worldRadius=1 pokes out to z=3.5
    fill(c, BG);
    clearDepth(c);
    fillTriangleDepth(c, 10, 10, 4.5, 50, 10, 4.5, 30, 50, 4.5, CYAN);
    drawSphere(c, 30, 25, 12, MAGENTA, { cz: 4.5, worldRadius: 1.0 });
    assert.ok(
        Math.abs(c.depth[25 * c.width + 30] - 3.5) < 1e-5,
        "Sphere front cap should poke in front of triangle",
    );
    assert.equal(
        c.pixels[12 * c.width + 15],
        CYAN,
        "Triangle outside sphere stays visible",
    );
}

verifyDepth();

// Visual check: left = intersecting triangles, right = sphere piercing a tilted triangle
const canvas = createCanvas(W, H);
fill(canvas, BG);
clearDepth(canvas);

// Left: two intersecting triangles forming a crisp vertical seam
fillTriangleDepth(canvas, 25, 30, 2.0, 145, 100, 7.0, 25, 170, 2.0, CYAN);
fillTriangleDepth(canvas, 145, 30, 2.0, 145, 170, 2.0, 25, 100, 7.0, MAGENTA);

// Right: sphere intersecting a tilted triangle (front half sticks out, back half is occluded)
fillTriangleDepth(canvas, 185, 40, 3.2, 300, 65, 5.8, 205, 170, 3.8, GOLD);
drawSphere(canvas, 240, 100, 36, CYAN, { cz: 4.5, worldRadius: 1.1 });

await savePNG(canvas, "test-depth");
console.log("test-depth.js passed and wrote out/test-depth.png");
