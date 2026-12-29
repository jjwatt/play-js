import { exportLoop } from "../lib/export-loop.js";
import {
    clamp,
    createCanvas,
    createMotionBlur,
    fill,
    mapvalue,
    packRGBA,
    renderMotionBlur,
} from "../lib/gfx.js";

const W = 320;
const H = 200;

const FRAMES = 180;
const FPS = 60;

const FOCAL_LENGTH = 200;
const Z_OFFSET = 4.5;
const BALL_RADIUS = 0.26;
const BG_COLOR = packRGBA(14, 16, 26);
const BALL_COLOR = packRGBA(80, 235, 255);
const CX = W / 2;
const CY = H / 2;

const MAX_DIST = Math.sqrt(3);
const MIN_Z = Z_OFFSET - MAX_DIST;
const MAX_Z = Z_OFFSET + MAX_DIST;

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
    if (cx + radius < 0 || width <= cx - radius) return;

    const r2 = radius * radius;
    const invR = 1 / radius;

    const br = baseColor & 0xff;
    const bg = (baseColor >>> 8) & 0xff;
    const bb = (baseColor >>> 16) & 0xff;

    const minY = Math.max(0, Math.ceil(cy - radius));
    const maxY = Math.min(height - 1, Math.ceil(cy + radius));

    for (let py = minY; py <= maxY; py++) {
        const dy = py - cy;
        const rem = r2 - dy * dy;
        if (rem < 0) continue;

        const halfWidth = Math.sqrt(rem);
        const x0 = Math.max(0, Math.ceil(cx - halfWidth));
        const x1 = Math.min(width - 1, Math.floor(cx + halfWidth));
        if (x1 < x0) continue;

        const ny = -dy * invR;
        const ny2 = ny * ny;
        const nyLY = ny * LY;
        const nyHY = ny * HY;
        const rowOffset = py * width;

        for (let px = x0; px <= x1; px++) {
            const nx = (px - cx) * invR;
            const z2 = 1 - nx * nx - ny2;
            const nz = 0 < z2 ? Math.sqrt(z2) : 0;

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

const SHELL_COLORS = [
    packRGBA(255, 220, 80), // 0: core (gold)
    packRGBA(255, 80, 170), // 1: face centers (magenta)
    packRGBA(110, 130, 255), // 2: edge midpoints (indigo)
    packRGBA(80, 235, 255), // 3: corners (cyan)
];

/**  @typedef {{ pos: Vec3, color: number }} Ball */

/**  @type {Ball[]} */
const BALLS = [];
for (let x = -1; x <= 1; x++) {
    for (let y = -1; y <= 1; y++) {
        for (let z = -1; z <= 1; z++) {
            const shell = x * x + y * y + z * z;
            // const shell = (x + y + z + 3) % 3;
            BALLS.push({
                pos: [x, y, z],
                color: SHELL_COLORS[shell],
            });
        }
    }
}

/**  Rotate a 3D point around the origin.
 *
 * @param {Vec3} point
 * @param {number} angleX
 * @param {number} angleY
 * @param {number} angleZ
 * @returns {Vec3}
 */
function rotatePoint([x, y, z], angleX, angleY, angleZ) {
    // 1. Rotate around Y (compute new x, z from current x, z)
    const cosY = Math.cos(angleY);
    const sinY = Math.sin(angleY);
    const xY = x * cosY + z * sinY;
    const zY = -x * sinY + z * cosY;

    // 2. Rotate around X (compute new y, z from updated y, z)
    const cosX = Math.cos(angleX);
    const sinX = Math.sin(angleX);
    const yX = y * cosX - zY * sinX;
    const zX = y * sinX + zY * cosX;

    // 3. Optional: Rotate around Z (compute new x, y from updated x, y)
    const cosZ = Math.cos(angleZ);
    const sinZ = Math.sin(angleZ);
    const xZ = xY * cosZ - yX * sinZ;
    const yZ = xY * sinZ + yX * cosZ;
    return [xZ, yZ, zX];
}
/**  Rotation Preset: Continuous spin around Y.
 *
 * @param {number} t
 * @returns {{angleX: number, angleY: number, angleZ: number }}*/
function demosceneFloat(t) {
    const angleY = t + 0.4;
    const angleX = 0.55 + Math.sin(t) * 0.35;
    const angleZ = Math.cos(t) * 0.2;
    return { angleX, angleY, angleZ };
}

/**  Rotation Preset: Cube shows every face.
 *
 * @param {number} t
 * @returns {{angleX: number, angleY: number, angleZ: number }}*/
function zeroGravityTumble(t) {
    const angleX = t + 0.4;
    const angleY = t * 2 + 0.7;
    const angleZ = t + 0.2;
    return { angleX, angleY, angleZ };
}

/**  Rotation Preset: True isometric tilt.
 *
 * @param {number} t
 * @returns {{angleX: number, angleY: number, angleZ: number }}*/
function isometricTurnTable(t) {
    const angleX = 0.615;
    const angleY = t + Math.PI / 4;
    const angleZ = 0;
    return { angleX, angleY, angleZ };
}

/**
 * Translate a 3D point forward along Z and project it onto 2D screen space.
 *
 * @param {Vec3} point
 * @returns {{ sx: number, sy: number, z: number, scale: number }}
 */
function projectPoint([x, y, z]) {
    const zCam = z + Z_OFFSET;
    const scale = FOCAL_LENGTH / zCam;
    const sx = W / 2 + x * scale;
    const sy = H / 2 - y * scale;

    return { sx, sy, z: zCam, scale };
}

/**
 * Render all vector balls for angle `t` onto `target`
 *
 * @param {Canvas} target
 * @param {number} t
 */
function drawVectorBalls(target, t) {
    const { angleX, angleY, angleZ } = demosceneFloat(t);

    const projected = BALLS.map(({ pos, color }) => {
        const p = projectPoint(rotatePoint(pos, angleX, angleY, angleZ));
        return { ...p, color };
    }).sort((p1, p2) => p2.z - p1.z);

    for (const ball of projected) {
        const sr = BALL_RADIUS * ball.scale;
        const depthShade = clamp(
            mapvalue(ball.z, MIN_Z, MAX_Z, 1.0, 0.35),
            0.35,
            1.0,
        );
        drawSphere(target, ball.sx, ball.sy, sr, ball.color, depthShade);
    }
}

const canvas = createCanvas(W, H);
const blur = createMotionBlur(W, H);
const frames = [];

for (let frame = 0; frame < FRAMES; frame++) {
    renderMotionBlur(
        blur,
        canvas,
        frame,
        (target, subFrame) => {
            const t = (subFrame / FRAMES) * Math.PI * 2;
            fill(target, BG_COLOR);
            drawVectorBalls(target, t);
        },
        { samples: 24, filter: "box" },
    );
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
