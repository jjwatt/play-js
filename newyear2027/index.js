import { exportLoop } from "../lib/export-loop.js";
import { createTextCanvas } from "../lib/font.js";
import {
    blit,
    createCanvas,
    createMotionBlur,
    drawLine,
    fillCircle,
    fillRect,
    packRGBA,
    renderMotionBlur,
} from "../lib/gfx.js";

/** @import { Canvas, MotionBlurOptions } from "../lib/gfx.js" */
/** @typedef {{ x: number, y: number, phaseOffset: number, speed: number, color: number }} Star */
/** @typedef {{ vx: number, vy: number, color: number, life: number, tailDur: number, twinklePhase: number }} Spark */
/** @typedef {{ startSec: number, launchDur: number, burstDur: number, startX: number, startY: number, burstX: number, burstY: number, coreColor: number, drag: number, gravity: number, sparks: Spark[] }} Firework */

// =============================================================================
// Helpers: Color, Seeded PRNG & Gradients
// =============================================================================

/**
 * Return a copy of a packed RGBA color with its alpha channel replaced.
 *
 * @param {number} rgba
 * @param {number} alpha - 0..255
 * @returns {number}
 */
function withAlpha(rgba, alpha) {
    return ((rgba & 0x00ffffff) | ((alpha & 0xff) << 24)) >>> 0;
}

/**
 * Deterministic PRNG (Mulberry32) so star placement and fireworks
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
 * Warm gold-to-amber vertical gradient for the "2027" banner.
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

// =============================================================================
// Scene Configuration
// =============================================================================

const WHITE = packRGBA(255, 255, 255);
const ROCKET_GOLD = packRGBA(255, 230, 150);

const FIREWORK_PALETTES = [
    [packRGBA(255, 225, 90), packRGBA(255, 165, 60), packRGBA(255, 250, 210)], // gold
    [packRGBA(80, 235, 255), packRGBA(110, 150, 255), packRGBA(210, 250, 255)], // cyan
    [packRGBA(255, 85, 175), packRGBA(255, 145, 215), packRGBA(255, 225, 140)], // magenta
    [packRGBA(95, 255, 175), packRGBA(185, 255, 110), packRGBA(230, 255, 240)], // mint
    [packRGBA(255, 120, 75), packRGBA(255, 200, 80), packRGBA(255, 90, 130)], // coral
];

const SCENE = {
    width: 320,
    height: 200,
    frames: 360,
    fps: 60,
    seed: 2027,
    starCount: 48,
    fireworkCount: 12,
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
        text: "HAPPY NEW YEAR TPOT!    ",
        scale: 2,
        spacing: 2,
        baseY: 148,
        waveAmp: 12,
        waveFreq: 0.04,
        waveCycles: 4,
    },
    /** @type {MotionBlurOptions} */
    blur: { samples: 1, filter: "box" },
};

const LOOP_SEC = SCENE.frames / SCENE.fps;

// =============================================================================
// Pre-rendered Assets & Deterministic Scene Data
// =============================================================================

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

/**
 * Generate deterministic firework bursts evenly distributed across the loop.
 * Each firework's total duration stays well under `LOOP_SEC` so bursts wrap seamlessly.
 *
 * @param {number} count
 * @param {number} width
 * @param {number} height
 * @param {number} seed
 * @returns {Firework[]}
 */
function createFireworks(count, width, height, seed) {
    const rand = mulberry32(seed + 101);
    /** @type {Firework[]} */
    const fireworks = [];

    // Spread burst anchors across the sky so consecutive bursts alternate left/right
    const xZones = [58, 258, 118, 206, 72, 242, 160, 276];

    for (let i = 0; i < count; i++) {
        const palette = FIREWORK_PALETTES[i % FIREWORK_PALETTES.length];
        const baseStart = (i / count) * LOOP_SEC;
        const startSec =
            (baseStart + (rand() - 0.5) * 0.18 + LOOP_SEC) % LOOP_SEC;

        const burstX = Math.max(
            36,
            Math.min(
                width - 36,
                xZones[i % xZones.length] + (rand() - 0.5) * 26,
            ),
        );
        const burstY = 30 + rand() * 68;
        const startX = burstX + (rand() - 0.5) * 56;
        const startY = height + 4;

        const launchDur = 0.6 + rand() * 0.22;
        const burstDur = 1.55 + rand() * 0.35;
        const drag = 1.4;
        const gravity = 26;

        // Every third firework gets a contrasting inner ring for extra variety
        const hasInnerRing = i % 3 === 0;
        const outerCount = hasInnerRing ? 42 : 52;
        const outerSpeed = 62 + rand() * 28;
        /** @type {Spark[]} */
        const sparks = [];

        for (let s = 0; s < outerCount; s++) {
            // Uniform direction on a 3D unit sphere, projected onto 2D (vx, vy)
            const cosTheta = 2 * rand() - 1;
            const sinTheta = Math.sqrt(Math.max(0, 1 - cosTheta * cosTheta));
            const phi = rand() * Math.PI * 2;
            const speed = outerSpeed * (0.78 + rand() * 0.32);

            sparks.push({
                vx: sinTheta * Math.cos(phi) * speed,
                vy: sinTheta * Math.sin(phi) * speed,
                color: palette[Math.floor(rand() * palette.length)],
                life: burstDur * (0.72 + rand() * 0.28),
                tailDur: 0.18 + rand() * 0.03,
                twinklePhase: rand() * Math.PI * 2,
            });
        }

        if (hasInnerRing) {
            const innerColor =
                FIREWORK_PALETTES[(i + 2) % FIREWORK_PALETTES.length][0];
            const innerCount = 18;
            const innerSpeed = outerSpeed * 0.52;
            for (let s = 0; s < innerCount; s++) {
                const a = (s / innerCount) * Math.PI * 2 + rand() * 0.15;
                const speed = innerSpeed * (0.9 + rand() * 0.2);
                sparks.push({
                    vx: Math.cos(a) * speed,
                    vy: Math.sin(a) * speed,
                    color: innerColor,
                    life: burstDur * (0.62 + rand() * 0.2),
                    tailDur: 0.06,
                    twinklePhase: rand() * Math.PI * 2,
                });
            }
        }

        fireworks.push({
            startSec,
            launchDur,
            burstDur,
            startX,
            startY,
            burstX,
            burstY,
            coreColor: palette[0],
            drag,
            gravity,
            sparks,
        });
    }

    return fireworks;
}

const skyCanvas = createSkyCanvas(SCENE.width, SCENE.height);
const stars = createStars(
    SCENE.starCount,
    SCENE.width,
    SCENE.height,
    SCENE.seed,
);
const fireworks = createFireworks(
    SCENE.fireworkCount,
    SCENE.width,
    SCENE.height,
    SCENE.seed,
);

const yearBanner = createTextCanvas(SCENE.banner.text, goldGradient, {
    scale: SCENE.banner.scale,
    spacing: SCENE.banner.spacing,
    shadowColor: SCENE.shadowColor,
    shadowX: 3,
    shadowY: 3,
});

const scrollerStrip = createTextCanvas(SCENE.scroller.text, neonGradient, {
    scale: SCENE.scroller.scale,
    spacing: SCENE.scroller.spacing,
    shadowColor: SCENE.shadowColor,
    shadowX: 2,
    shadowY: 2,
});

// =============================================================================
// Layer Renderers
// =============================================================================

/**
 * Copy the pre-rendered night sky and draw twinkling stars.
 *
 * @param {Canvas} target
 * @param {number} phase - Normalized loop progress (0..1)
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
 * Evaluate a rocket's position along its launch parabola at `age` seconds.
 *
 * @param {Firework} fw
 * @param {number} age
 * @returns {{ x: number, y: number }}
 */
function rocketPos(fw, age) {
    const p = age / fw.launchDur;
    const u = 1 - p;
    return {
        x: fw.startX + (fw.burstX - fw.startX) * p,
        y: fw.burstY + (fw.startY - fw.burstY) * u * u,
    };
}

/**
 * Evaluate a spark's position under exponential air drag + gravity at `tau` seconds.
 *
 * @param {Firework} fw
 * @param {Spark} spark
 * @param {number} tau
 * @returns {{ x: number, y: number }}
 */
function sparkPos(fw, spark, tau) {
    const decay = (1 - Math.exp(-fw.drag * tau)) / fw.drag;
    return {
        x: fw.burstX + spark.vx * decay,
        y: fw.burstY + spark.vy * decay + 0.5 * fw.gravity * tau * tau,
    };
}

/**
 * Render all active rockets, detonation flashes, and fading spark trails.
 *
 * @param {Canvas} target
 * @param {number} phase - Normalized loop progress (0..1)
 */
function drawFireworks(target, phase) {
    const timeSec = phase * LOOP_SEC;

    for (const fw of fireworks) {
        const age =
            (((timeSec - fw.startSec) % LOOP_SEC) + LOOP_SEC) % LOOP_SEC;
        if (age >= fw.launchDur + fw.burstDur) continue;

        // Phase 1: Rising rocket with glowing tail
        if (age < fw.launchDur) {
            const head = rocketPos(fw, age);
            const tail = rocketPos(fw, Math.max(0, age - 0.085));
            drawLine(
                target,
                tail.x,
                tail.y,
                head.x,
                head.y,
                withAlpha(ROCKET_GOLD, 165),
            );
            fillRect(
                target,
                Math.round(head.x) - 1,
                Math.round(head.y) - 1,
                2,
                2,
                WHITE,
            );
            continue;
        }

        // Phase 2: Detonation flash + expanding spark cloud
        const tau = age - fw.launchDur;

        if (tau < 0.14) {
            const flash = 1 - tau / 0.14;
            fillCircle(
                target,
                fw.burstX,
                fw.burstY,
                5 + (1 - flash) * 18,
                withAlpha(fw.coreColor, Math.round(flash * 75)),
            );
            fillCircle(
                target,
                fw.burstX,
                fw.burstY,
                1.5 + flash * 3,
                withAlpha(WHITE, Math.round(flash * 210)),
            );
        }

        for (const spark of fw.sparks) {
            if (tau >= spark.life) continue;

            const progress = tau / spark.life;
            const fade = (1 - progress) * (1 - progress);

            // Subtle late-life glitter/crackle as embers burn out
            const sparkle =
                progress > 0.62
                    ? Math.sin(tau * 42 + spark.twinklePhase) > -0.1
                        ? 1
                        : 0.2
                    : 1;

            const intensity = fade * sparkle;
            const trailAlpha = Math.round(intensity * 175);
            const headAlpha = Math.round(intensity * 255);
            if (headAlpha <= 2) continue;

            const head = sparkPos(fw, spark, tau);
            const tail = sparkPos(fw, spark, Math.max(0, tau - spark.tailDur));

            drawLine(
                target,
                tail.x,
                tail.y,
                head.x,
                head.y,
                withAlpha(spark.color, trailAlpha),
            );

            // White-hot tip right after burst, settling into the spark's color
            const tipColor = progress < 0.15 ? WHITE : spark.color;
            const tipSize = progress < 0.22 ? 2 : 1;
            const hx = Math.round(head.x);
            const hy = Math.round(head.y);
            fillRect(
                target,
                hx,
                hy,
                tipSize,
                tipSize,
                withAlpha(tipColor, headAlpha),
            );
        }
    }
}

/**
 * Blit the centered "2027" banner with a smooth vertical sine bob.
 *
 * @param {Canvas} target
 * @param {number} phase
 */
function drawBanner(target, phase) {
    const t = phase * Math.PI * 2;
    const x = Math.floor((target.width - yearBanner.width) / 2);
    const y = Math.round(
        SCENE.banner.baseY +
            Math.sin(t * SCENE.banner.bobCycles) * SCENE.banner.bobAmp,
    );
    blit(target, yearBanner, x, y);
}

/**
 * Render the column-sliced sine scroller across the full screen width.
 *
 * @param {Canvas} target
 * @param {number} phase
 */
function drawSineScroller(target, phase) {
    const stripW = scrollerStrip.width;
    const scrollX = phase * stripW;
    const wavePhase = phase * Math.PI * 2 * SCENE.scroller.waveCycles;

    for (let x = 0; x < target.width; x++) {
        const srcX = ((Math.floor(scrollX + x) % stripW) + stripW) % stripW;
        const y = Math.round(
            SCENE.scroller.baseY +
                Math.sin(x * SCENE.scroller.waveFreq + wavePhase) *
                    SCENE.scroller.waveAmp,
        );
        blit(target, scrollerStrip, x, y, srcX, 0, 1, scrollerStrip.height);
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
    drawFireworks(target, phase);
    drawBanner(target, phase);
    drawSineScroller(target, phase);
}

// =============================================================================
// Main Render Loop
// =============================================================================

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
