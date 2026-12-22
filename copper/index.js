import { exportLoop } from "../lib/export-loop.js";
import {
    gradientPalette,
    packRGBA,
    palettes,
    shadeColor,
} from "../lib/palette.js";

const W = 320;
const H = 200;
const FRAMES = 240; // 4.0s seamless loop at 60fps
const FPS = 60;

/**
 * Builds a 256-entry cylindrical metallic bar palette from a base RGB color.
 * Off-center specular highlight (0.38) gives an overhead-lit 3D tube look.
 *
 * @param {[number, number, number]} base
 * @returns {Uint32Array}
 */
function metallicPalette([r, g, b]) {
    return gradientPalette([
        {
            pos: 0.0,
            color: [
                Math.round(r * 0.12),
                Math.round(g * 0.12),
                Math.round(b * 0.12),
            ],
        },
        { pos: 0.25, color: [r, g, b] },
        {
            pos: 0.38,
            color: [
                Math.min(255, Math.round(r * 0.35 + 215)),
                Math.min(255, Math.round(g * 0.35 + 215)),
                Math.min(255, Math.round(b * 0.35 + 215)),
            ],
        },
        { pos: 0.58, color: [r, g, b] },
        {
            pos: 0.85,
            color: [
                Math.round(r * 0.35),
                Math.round(g * 0.35),
                Math.round(b * 0.35),
            ],
        },
        {
            pos: 1.0,
            color: [
                Math.round(r * 0.08),
                Math.round(g * 0.08),
                Math.round(b * 0.08),
            ],
        },
    ]);
}

// Subtle deep-navy vertical raster sky (precomputed once per scanline)
const bgScanlines = new Uint32Array(H);
for (let y = 0; y < H; y++) {
    const t = y / (H - 1);
    // Slight horizon glow near the center
    const glow = Math.exp(-Math.pow((t - 0.5) * 3.2, 2));
    const r = Math.round(4 + glow * 10);
    const g = Math.round(6 + glow * 14);
    const b = Math.round(16 + glow * 32);
    bgScanlines[y] = packRGBA(r, g, b);
}

// Deterministic LCG for a reproducible 3-layer parallax starfield
let seed = 0x51a7f1ed;
function nextRand() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 0x100000000;
}

/**
 * @typedef {{ x: number, y: number, wraps: number, color: number }} Star
 */

/** @type {Star[]} */
const stars = [];
const starLayers = [
    { count: 45, wraps: 1, color: packRGBA(90, 105, 145) },
    { count: 35, wraps: 2, color: packRGBA(155, 175, 220) },
    { count: 20, wraps: 3, color: packRGBA(235, 245, 255) },
];

for (const layer of starLayers) {
    for (let i = 0; i < layer.count; i++) {
        stars.push({
            x: nextRand() * W,
            y: Math.floor(nextRand() * H),
            wraps: layer.wraps,
            color: layer.color,
        });
    }
}

// 8 copper bars: classic bronze lead + Amiga metallic rainbow suite
const barPalettes = [
    palettes.copper(),
    metallicPalette([215, 45, 75]), // crimson
    metallicPalette([235, 145, 30]), // gold
    metallicPalette([45, 195, 120]), // emerald
    metallicPalette([30, 185, 235]), // cyan
    metallicPalette([70, 105, 240]), // cobalt
    metallicPalette([185, 65, 235]), // violet
    metallicPalette([235, 65, 175]), // magenta
];

const BAR_COUNT = barPalettes.length;
const BASE_BAR_HEIGHT = 22;
const CENTER_Y = H * 0.5;
const AMPLITUDE_Y = 66;

const frames = [];

for (let f = 0; f < FRAMES; f++) {
    const progress = f / FRAMES;
    const t = progress * Math.PI * 2;

    const frameBuf = Buffer.allocUnsafe(W * H * 4);
    const pixels = new Uint32Array(frameBuf.buffer, frameBuf.byteOffset, W * H);

    // 1. Fill raster background (one native TypedArray.fill per scanline)
    for (let y = 0; y < H; y++) {
        pixels.fill(bgScanlines[y], y * W, (y + 1) * W);
    }

    // 2. Draw seamless 3-layer parallax starfield
    for (let i = 0; i < stars.length; i++) {
        const s = stars[i];
        const sx = Math.floor((s.x - progress * W * s.wraps + W * s.wraps) % W);
        pixels[s.y * W + sx] = s.color;
    }

    // 3. Compute bar positions & depths, then Z-sort back-to-front (painter's algorithm)
    const activeBars = [];
    for (let i = 0; i < BAR_COUNT; i++) {
        // 2 full revolutions per 4s loop; staggered phase creates a smooth ribbon
        const phase = t * 2 + i * 0.42;
        const z = Math.cos(phase); // -1 (back) to +1 (front)
        const y =
            CENTER_Y +
            Math.sin(phase) * AMPLITUDE_Y +
            Math.sin(t + i * 0.25) * 10; // slow secondary drift

        const height = Math.round(
            BASE_BAR_HEIGHT * (0.72 + 0.28 * ((z + 1) * 0.5)),
        );
        const brightness = 0.42 + 0.58 * ((z + 1) * 0.5);

        activeBars.push({
            palette: barPalettes[i],
            top: Math.round(y - height * 0.5),
            height,
            z,
            brightness,
        });
    }

    activeBars.sort((a, b) => a.z - b.z);

    // 4. Rasterize each bar scanline-by-scanline
    for (let b = 0; b < activeBars.length; b++) {
        const bar = activeBars[b];
        const lastRow = bar.height - 1;

        for (let dy = 0; dy < bar.height; dy++) {
            const y = bar.top + dy;
            if (y < 0 || y >= H) continue;

            const palIdx = Math.round((dy / lastRow) * 255);
            const color = shadeColor(bar.palette[palIdx], bar.brightness);
            pixels.fill(color, y * W, (y + 1) * W);
        }
    }

    // CRT Scanline pass: dim every odd row
    for (let y = 1; y < H; y += 2) {
        const rowStart = y * W;
        const rowEnd = rowStart + W;
        for (let i = rowStart; i < rowEnd; i++) {
            pixels[i] = shadeColor(pixels[i], 0.75);
        }
    }
    frames.push(frameBuf);
}

await exportLoop({
    frames,
    width: W,
    height: H,
    fps: FPS,
    outBase: "copper",
    profile: "libwebp",
});
