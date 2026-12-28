import { exportLoop } from "../lib/export-loop.js";
import { createCanvas, fill, fillCircle, packRGBA } from "../lib/gfx.js";

const W = 320;
const H = 200;

const FRAMES = 180;
const FPS = 60;

const FOCAL_LENGTH = 200;
const Z_OFFSET = 4;

// Precomputed normalized light (top-left-front) and Blinn-Phong halfway vector
const lLen = Math.hypot(-0.45, 0.55, 0.7);
const LX = -0.45 / lLen;
const LY = 0.55 / lLen;
const LZ = 0.7 / lLen;

const hLen = Math.hypot(LX, LY, LZ + 1);
const HX = LX / hLen;
const HY = LY / hLen;
const HZ = (LZ + 1) / hLen;

/**  @import { Canvas, Vec3 } from "../lib/gfx.js" */

/**
 * Draw a 2D circle shaded as a lit 3D sphere with a specular highlight.
 *
 * @param {Canvas} canvas
 * @param {number} cx
 * @param {number} cy
 * @param {number} radius
 * @param {number} baseColor - Packed RGBA
 * @param {number} [depthShade=1] - Brightness multiplier for depth cueing
 */
export function drawSphere(canvas, cx, cy, radius, baseColor, depthShade = 1) {
    if (radius <= 0) return;

    const { width, height, pixels } = canvas;
    const invR = 1 / radius;

    const br = baseColor & 0xff;
    const bg = (baseColor >>> 8) & 0xff;
    const bb = (baseColor >>> 16) & 0xff;

    const minX = Math.max(0, Math.floor(cx - radius));
    const maxX = Math.min(width - 1, Math.ceil(cx + radius));
    const minY = Math.max(0, Math.floor(cy - radius));
    const maxY = Math.min(height - 1, Math.ceil(cy + radius));

    for (let py = minY; py <= maxY; py++) {
        const ny = -(py - cy) * invR;
        const ny2 = ny * ny;
        const rowOffset = py * width;

        for (let px = minX; px <= maxX; px++) {
            const nx = (px - cx) * invR;
            const d2 = nx * nx + ny2;
            if (d2 > 1) continue;

            const nz = Math.sqrt(1 - d2);

            const diff = Math.max(0, nx * LX + ny * LY + nz * LZ);
            const spec = Math.max(0, nx * HX + ny * HY + nz * HZ) ** 24;

            const lit = (0.15 + 0.85 * diff) * depthShade;
            const shine = spec * 0.85 * depthShade;

            const r = Math.min(255, (br * lit + 255 * shine) | 0);
            const g = Math.min(255, (bg * lit + 255 * shine) | 0);
            const b = Math.min(255, (bb * lit + 255 * shine) | 0);

            pixels[rowOffset + px] = packRGBA(r, g, b, 255);
        }
    }
}

/**  @type {Vec3[]} */
const POINTS = [];
for (let x = -1; x <= 1; x++) {
    for (let y = -1; y <= 1; y++) {
        for (let z = -1; z <= 1; z++) {
            POINTS.push([x, y, z]);
        }
    }
}

export function drawVectorBalls(target, t) {}

const BG_COLOR = packRGBA(14, 16, 26);
const LINE_COLOR = packRGBA(80, 235, 255);
const CX = W / 2;
const CY = H / 2;

const canvas = createCanvas(W, H);
fill(canvas, BG_COLOR);
const frames = [];

for (let frame = 0; frame < FRAMES; frame++) {
    const t = (frame / FRAMES) * Math.PI * 2;
    fillCircle(canvas, CX, CY, H / 2, LINE_COLOR);
    frames.push(Buffer.from(canvas.buffer));
}

await exportLoop({
    frames,
    profile: "libwebp",
    width: W,
    height: H,
    fps: FPS,
    outBase: "vectorballs",
});
