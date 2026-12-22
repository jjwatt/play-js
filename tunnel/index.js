import sharp from "sharp";
import { exportLoop } from "../lib/export-loop.js";
import { palettes, shadeColor } from "../lib/palette.js";
import { bakeTexture, xorTexture } from "../lib/texture.js";

const W = 320;
const H = 200;
const FRAMES = 60;
const TEX_SIZE = 256;
const TEX_MASK = TEX_SIZE - 1;

// Pre-bake a 256x256 procedural texture through a demoscene palette.
// Try swapping xorTexture + cyber for brickTexture + copper or checkerTexture + rainbow.
const texture = bakeTexture(xorTexture(TEX_SIZE), palettes.cyber());

// Oversized 2x lookup tables allow shifting the tunnel center smoothly per frame.
const LUT_W = W * 2;
const LUT_H = H * 2;
const depthTable = new Uint8Array(LUT_W * LUT_H);
const angleTable = new Uint8Array(LUT_W * LUT_H);
const shadeTable = new Float32Array(LUT_W * LUT_H);

for (let y = 0; y < LUT_H; y++) {
    const dy = y - H;
    const row = y * LUT_W;

    for (let x = 0; x < LUT_W; x++) {
        const dx = x - W;
        const dist = Math.hypot(dx, dy);
        const idx = row + x;

        // Perspective depth (1 / dist) and normalized polar angle [0..255]
        depthTable[idx] =
            Math.floor((32 * TEX_SIZE) / Math.max(dist, 1)) & TEX_MASK;
        angleTable[idx] =
            Math.floor(
                ((Math.atan2(dy, dx) / Math.PI) * 0.5 + 0.5) * TEX_SIZE,
            ) & TEX_MASK;

        // Exponential depth fog hides the vanishing-point aliasing singularity
        const fog = Math.min(1, dist / 95);
        shadeTable[idx] = fog * fog;
    }
}

const frames = [];

for (let f = 0; f < FRAMES; f++) {
    const progress = f / FRAMES;
    const t = progress * Math.PI * 2;

    // Seamless forward flight (1 full texture cycle) + gentle sinusoidal twist
    const moveDepth = Math.round(progress * TEX_SIZE);
    const moveAngle = Math.round(Math.sin(t) * 40);

    // Orbit the tunnel center inside the 2x LUT bounds
    const shiftX = Math.round(W / 2 + Math.cos(t) * (W / 4));
    const shiftY = Math.round(H / 2 + Math.sin(t * 2) * (H / 5));

    const frameBuf = Buffer.allocUnsafe(W * H * 4);
    const pixels = new Uint32Array(frameBuf.buffer, frameBuf.byteOffset, W * H);

    for (let y = 0; y < H; y++) {
        const lutRow = (y + shiftY) * LUT_W + shiftX;
        const outRow = y * W;

        for (let x = 0; x < W; x++) {
            const lutIdx = lutRow + x;
            const u = (angleTable[lutIdx] + moveAngle) & TEX_MASK;
            const v = (depthTable[lutIdx] + moveDepth) & TEX_MASK;

            const color = texture[(v << 8) | u];
            pixels[outRow + x] = shadeColor(color, shadeTable[lutIdx]);
        }
    }

    frames.push(frameBuf);
}

await exportLoop({
    sharp,
    frames,
    width: W,
    height: H,
    fps: 30,
    outBase: "tunnel",
});
