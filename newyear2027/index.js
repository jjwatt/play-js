import { exportLoop } from "../lib/export-loop.js";
import { createTextCanvas } from "../lib/font.js";
import {
    blit,
    createCanvas,
    createMotionBlur,
    fillRect,
    packRGBA,
    renderMotionBlur,
} from "../lib/gfx.js";

/** @import { Canvas, MotionBlurOptions } from "../lib/gfx.js" */
/** @typedef {{ x: number, y: number, phaseOffset: number, speed: number, color: number }} Star */

/**
 * Return a copy of packed RGBA color with its alpha channel replaced.
 *
 * @param {number} rgba
 * @param {number} alpha - 0..255
 * @returns {number}
 */
function withAlpha(rgba, alpha) {
    return ((rgba & 0x00ffffff) | ((alpha & 0xff) << 24)) >>> 0;
}

/**
 * Deterministic PRNG (Mulberry32) so star placement and future fireworks
 * render identically on every run.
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
 * Warm gold-to-amber vertical gradient for "2027" banner.
 *
 * @param {number} row
 * @param {number} totalH
 * @returns {number}
 */
function goldGradient(row, totalH) {
    const t = row / Math.max(1, totalH - 1);
    const r = 255;
    const g = Math.round(250 - t * 135);
    const b = Math.round(175 - t * 155);
    return packRGBA(r, g, b);
}

/**
 * Bright cyan-to-magenta vertical gradient for the sine scroller.
 *
 * @param {number} row
 * @param {number} totalH
 * @returns {number}
 */
function neonGradient(row, totalH) {
    const t = row / Math.max(1, totalH - 1);
    const r = Math.round(90 + t * 165);
    const g = Math.round(240 - t * 155);
    const b = Math.round(255 - t * 70);
    return packRGBA(r, g, b);
}

// Scene Configuration
const SCENE = {
    width: 320,
    height: 200,
    frames: 360,
    fps: 60,
    seed: 2027,
    starCount: 48,
    shadowColor: packRGBA(4, 6, 18, 200),
    banner: {
        text: "2027",
        scale: 5,
        spacing: 4,
        baseY: 28,
        bobAmp: 5,
        bobCycles: 2,
    },
    scroller: {
        text: "HAPPY NEW YEAR 2027!   *   WELCOME 2027!   *",
        scale: 2,
        spacing: 2,
        baseY: 148,
        waveAmp: 12,
        waveFreq: 0.04,
        waveCycles: 4,
    },
    /**  @type {MotionBlurOptions} */
    blur: { samples: 4, filter: "box" },
};

/**
 * Pre-render a deep midnight-blue vertical sky gradient onto an offscreen canvas.
 *
 * @param {number} width
 * @param {number} height
 * @returns {Canvas}
 */
function createSkyCanvas(width, height) {
    const sky = createCanvas(width, height);
    for (let y = 0; y < height; y++) {
        const t = y / Math.max(1, height - 1);
        const r = Math.round(6 + t * 14);
        const g = Math.round(8 + t * 16);
        const b = Math.round(24 + t * 34);
        fillRect(sky, 0, y, width, 1, packRGBA(r, g, b));
    }
    return sky;
}

/**
 * Generate a deterministic set of background stars with integer twinkle speeds.
 *
 * @param {number} count
 * @param {number} width
 * @param {number} height
 * @param {number} seed
 * @returns {Star[]}
 */
function createStars(count, width, height, seed) {
    const rand = mulberry32(seed);
    const palette = [
        packRGBA(230, 240, 255),
        packRGBA(255, 240, 195),
        packRGBA(180, 220, 255),
    ];

    /** @type {Star[]} */
    const stars = [];
    for (let i = 0; i < count; i++) {
        stars.push({
            x: Math.floor(rand() * width),
            y: Math.floor(rand() * (height - 25)),
            phaseOffset: rand() * Math.PI * 2,
            speed: 1 + Math.floor(rand() * 3), // 1, 2, or 3 cycles per loop
            color: palette[Math.floor(rand() * palette.length)],
        });
    }
    return stars;
}

const skyCanvas = createSkyCanvas(SCENE.width, SCENE.height);
const stars = createStars(
    SCENE.starCount,
    SCENE.width,
    SCENE.height,
    SCENE.seed,
);

/**
 * Copy the pre-rendered night sky and draw twinkling stars.
 *
 * @param {Canvas} target
 * @param {number} phase
 */
function drawBackdrop(target, phase) {
    target.pixels.set(skyCanvas.pixels);

    const t = phase * Math.PI * 2;
    for (const star of stars) {
        const twinkle = 0.5 + 0.5 * Math.sin(t * star.speed + star.phaseOffset);
        const alpha = Math.round(45 + twinkle * 200);
        fillRect(target, star.x, star.y, 1, 1, withAlpha(star.color, alpha));
    }
}

/**
 * Render one complete frame at normalized loop progress `phase`.
 *
 * @param {Canvas} target
 * @param {number} phase
 */
function drawScene(target, phase) {
    drawBackdrop(target, phase);
    // drawBanner(target, phase);
    // drawSineScroller(target, phase);
}

const canvas = createCanvas(SCENE.width, SCENE.height);
const blur = createMotionBlur(SCENE.width, SCENE.height);
const frames = [];

for (let frame = 0; frame < SCENE.frames; frame++) {
    renderMotionBlur(
        blur,
        canvas,
        frame,
        (target, subFrame) => {
            drawScene(target, subFrame / SCENE.frames);
        },
        SCENE.blur,
    );
    frames.push(Buffer.from(canvas.buffer));
}

await exportLoop({
    frames,
    profile: "libwebp",
    width: SCENE.width,
    height: SCENE.height,
    fps: SCENE.fps,
    outBase: "newyear2027",
});
