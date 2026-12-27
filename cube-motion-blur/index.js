import { exportLoop, savePNG } from "../lib/export-loop.js";
import {
    clamp,
    createCanvas,
    drawLine,
    fill,
    mapvalue,
    packRGBA,
    shadeColor,
} from "../lib/gfx.js";

const W = 320;
const H = 200;

const FRAMES = 240;
const FPS = 60;

const FOCAL_LENGTH = 200;
const Z_OFFSET = 4;
const MIN_Z = Z_OFFSET - Math.SQRT2;
const MAX_Z = Z_OFFSET + Math.SQRT2;

const BG_COLOR = packRGBA(14, 16, 26);
const LINE_COLOR = packRGBA(80, 235, 255);
const FADE_COLOR = packRGBA(14, 16, 26, 25);

const WARMUP = 45;

/** @typedef {[number, number, number]} Vec3 */
// 8 corners of a unit cube centered at (0, 0, 0)
/**  @type {Vec3[]} */
const VERTICES = [
    [-1, -1, -1], // 0: back-bottom-left
    [1, -1, -1], // 1: back-bottom-right
    [1, 1, -1], // 2: back-top-right
    [-1, 1, -1], // 3: back-top-left
    [-1, -1, 1], // 4: front-bottom-left
    [1, -1, 1], // 5: front-bottom-right
    [1, 1, 1], // 6: front-top-right
    [-1, 1, 1], // 7: front-top-left
];

// 12 edges as pairs of indices into VERTICES
/**  @type {[number, number][]} */
const EDGES = [
    [0, 1],
    [1, 2],
    [2, 3],
    [3, 0], // back face
    [4, 5],
    [5, 6],
    [6, 7],
    [7, 4], // front face
    [0, 4],
    [1, 5],
    [2, 6],
    [3, 7], // connecting edges
];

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

/** Translate a 3D point forward along Z and project it onto 2D screen space.
 *
 * @param {Vec3} point
 * @returns {{ sx: number, sy: number, z: number}}
 */
function projectPoint([x, y, z]) {
    // 1. Push the point in front of the camera using Z_OFFSET
    const zCam = z + Z_OFFSET;
    // 2. Apply perspective division with FOCAL_LENGTH and center on (W/2, H/2)
    //    Remember to flip Y so +Y points upward on screen.
    const scale = FOCAL_LENGTH / zCam;
    const sx = W / 2 + x * scale;
    const sy = H / 2 - y * scale;

    return { sx, sy, z: zCam };
}

const frames = [];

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

function experimentalRot(t) {
    const angleX = t;
    const angleY = Math.cos(t);
    const angleZ = Math.cos(t) + Math.PI / 4;
    return { angleX, angleY, angleZ };
}

function drawCube(target, t) {
    const { angleX, angleY, angleZ } = zeroGravityTumble(t);

    const projected = VERTICES.map((vertex) =>
        projectPoint(rotatePoint(vertex, angleX, angleY, angleZ)),
    );

    // Pair each edge with its average depth and sort back-to-front (largest Z first).
    const sortedEdges = EDGES.map(([i, j]) => {
        const a = projected[i];
        const b = projected[j];
        return { a, b, avgZ: (a.z + b.z) * 0.5 };
    }).sort((e1, e2) => e2.avgZ - e1.avgZ);

    // Shade by depth and draw from back to front
    for (const { a, b, avgZ } of sortedEdges) {
        const brightness = clamp(
            mapvalue(avgZ, MIN_Z, MAX_Z, 1.0, 0.25),
            0.25,
            1.0,
        );
        const color = shadeColor(LINE_COLOR, brightness);
        drawLine(target, a.sx, a.sy, b.sx, b.sy, color);
    }
}

const SAMPLES = 32;
const SHUTTER = 2.0;

const canvas = createCanvas(W, H);

// temporary canvas for each sub-frame snapshot
const scratch = createCanvas(W, H);

// running R, G, B totals for every pixel
const acc = new Float32Array(W * H * 3);

for (let frame = 0; frame < FRAMES; frame++) {
    acc.fill(0);
    let totalWeight = 0;

    for (let s = 0; s < SAMPLES; s++) {
        const u = (s + 0.5) / SAMPLES; // 0..1 across the shutter
        const weight = 1 - Math.abs(u * 2 - 1); // peaks at 1.0 in the middle, tapers to 0 at edges
        totalWeight += weight;

        const subFrame = frame + (u - 0.5) * SHUTTER;
        const t = (subFrame / FRAMES) * Math.PI * 2;

        fill(scratch, BG_COLOR);
        drawCube(scratch, t);

        for (let i = 0; i < scratch.pixels.length; i++) {
            const p = scratch.pixels[i];
            const j = i * 3;
            acc[j] += (p & 0xff) * weight; // R
            acc[j + 1] += ((p >>> 8) & 0xff) * weight; // G
            acc[j + 2] += ((p >>> 16) & 0xff) * weight; // B
        }
    }

    const invWeight = 1 / totalWeight;
    // Divide totals by SAMPLES to get the avg pixel color.
    for (let i = 0; i < canvas.pixels.length; i++) {
        const j = i * 3;
        canvas.pixels[i] = packRGBA(
            (acc[j] * invWeight + 0.5) | 0,
            (acc[j + 1] * invWeight + 0.5) | 0,
            (acc[j + 2] * invWeight + 0.5) | 0,
        );
    }
    frames.push(Buffer.from(canvas.buffer));
}

// await savePNG(canvas, "cube-motion-blur");
await exportLoop({
    frames,
    profile: "libwebp",
    width: W,
    height: H,
    fps: FPS,
    outBase: "cube-motion-blur",
});
