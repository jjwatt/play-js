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

// 3s @ 30fps
const FRAMES = 180;
const FPS = 60;

const FOCAL_LENGTH = 200;
const Z_OFFSET = 4;

const BG_COLOR = packRGBA(14, 16, 26);
const LINE_COLOR = packRGBA(80, 235, 255);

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
 * @param {[number, number, number]} point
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

    // 2. Rotate around X (computer new y, z from updated y, z)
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

for (let frame = 0; frame < FRAMES; frame++) {
    // 1. Compute seamless loop angle t on [0, 2*PI) and drive angleX, angleY, angleZ
    const t = (frame / FRAMES) * Math.PI * 2;
    const angleX = t + 0.4;
    const angleY = 0.55 + Math.sin(t) * 0.35;
    const angleZ = Math.cos(t) * 0.2;
    // 2. Allocated a fresh canvas for this frame and clear it with BG_COLOR
    const canvas = createCanvas(W, H);
    fill(canvas, BG_COLOR);

    // 3. Transform and project all 8 vertices into an array of { sx, sy, z }
    const projected = VERTICES.map((vertex) =>
        projectPoint(rotatePoint(vertex, angleX, angleY, angleZ)),
    );
    // 4. Loop through EDGES:
    //    - Look up the two projected endpoints
    //    - Optional: compute avgZ and use mapvalue + shadeColor for depth cueing
    //    - Call drawLine(canvas, a.sx, a.sy, b.sx, b.sy, color)
    for (const [i, j] of EDGES) {
        const a = projected[i];
        const b = projected[j];
        drawLine(canvas, a.sx, a.sy, b.sx, b.sy, LINE_COLOR);
    }

    frames.push(canvas.buffer);
}

await exportLoop({
    frames,
    profile: "libwebp",
    width: W,
    height: H,
    fps: FPS,
    outBase: "cube",
});
