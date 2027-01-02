import { exportLoop } from "../lib/export-loop.js";
import { createCanvas, fill, fillRect, packRGBA, wrap } from "../lib/gfx.js";

/**  @import { Canvas } from "../lib/gfx.js" */
/**  @typedef {{ x: number, y: number }} Star */
/**  @typedef {{ count: number, loops: number, size: number, color: number, stars: Star[]}} StarLayer */

// Scene Configuration
const SCENE = {
    width: 320,
    height: 200,
    frames: 360,
    fps: 60,
    bgColor: packRGBA(6, 8, 18),
};

/**
 * Tiny deterministic PRNG so star positions stay identical on every run.
 *
 * @param {number} seed
 * @returns {() => number}
 */
function mulberry32(seed) {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

/**
 * Build three depth layers (far -> mid -> near) with random starting positions.
 *
 * @param {number} width
 * @param {number} height
 * @param {number} seed
 * @returns {StarLayer[]}
 */
function createStarfield(width, height, seed) {
    const rand = mulberry32(seed);
    const configs = [
        { count: 55, loops: 1, size: 1, color: packRGBA(85, 100, 145) }, // far
        { count: 35, loops: 2, size: 1, color: packRGBA(165, 185, 225) }, // mid
        { count: 20, loops: 4, size: 2, color: packRGBA(245, 248, 255) }, // near
    ];

    // Map each config to a StarLayer by populating `stars` with `config.count`
    // objects of the form { x: rand() * width, y: Math.floor(rand() * height) }.
    return configs.map((cfg) => ({
        ...cfg,
        stars: Array.from({ length: cfg.count }, (_, i) => {
            return {
                x: rand() * width,
                y: Math.floor(rand() * height),
            };
        }),
    }));
}

/**  Draw all star layers from back (far) to front (near) at normalized loop `phase`.
 *
 * @param {Canvas} target
 * @param {StarLayer[]} layers
 * @param {number} phase - 0..1
 */
function drawStarfield(target, layers, phase) {
    // TODO: For each layer in `layers`:
    // - Compute horizontal scroll distance: offset = phase * target.width * layer.loops
    // - For each star in `layer.stars`:
    //     * Compute wrapped X (right-to-left): x = wrap(star.x - offset, target.width)
    //     * Draw the star with fillRect(target, Math.floor(x), star.y, layer.size, layer.size, layer.color)
}

const starLayers = createStarfield(SCENE.width, SCENE.height, 1337);

// Main Render Loop

const canvas = createCanvas(SCENE.width, SCENE.height);
const frames = [];

for (let frame = 0; frame < SCENE.frames; frame++) {
    const phase = frame / SCENE.frames;
    fill(canvas, SCENE.bgColor);
    drawStarfield(canvas, starLayers, phase);
    frames.push(Buffer.from(canvas.buffer));
}

await exportLoop({
    frames,
    profile: "libwebp",
    width: SCENE.width,
    height: SCENE.height,
    fps: SCENE.fps,
    outBase: "cracktro",
});
