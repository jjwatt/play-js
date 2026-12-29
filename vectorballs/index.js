import { exportLoop } from "../lib/export-loop.js";
import {
    clamp,
    clearDepth,
    createCanvas,
    createMotionBlur,
    fill,
    mapvalue,
    packRGBA,
    renderMotionBlur,
} from "../lib/gfx.js";

const W = 320;
const H = 200;

const FRAMES = 1200;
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
 * Draw a 2D circle shaded as a lit 3D sphere using scanline spans.
 * When `cz` is provided, performs per-pixel depth testing against `canvas.depth`.
 *
 * @param {Canvas} canvas
 * @param {number} cx
 * @param {number} cy
 * @param {number} radius - Projected screen radius in pixels
 * @param {number} baseColor - Packed RGBA
 * @param {number} [depthShade=1] - Brightness multiplier for depth cueing
 * @param {number} [cz] - 3D camera-space Z of the sphere center (+Z into screen)
 * @param {number} [worldRadius=0] - 3D world-space radius of the sphere
 */
export function drawSphere(
    canvas,
    cx,
    cy,
    radius,
    baseColor,
    depthShade = 1,
    cz,
    worldRadius = 0,
) {
    if (radius <= 0) return;

    const { width, height, pixels, depth } = canvas;
    if (cx + radius < 0 || cx - radius >= width) return;

    const useDepth = cz !== undefined;
    const r2 = radius * radius;
    const invR = 1 / radius;

    const br = baseColor & 0xff;
    const bg = (baseColor >>> 8) & 0xff;
    const bb = (baseColor >>> 16) & 0xff;

    const minY = Math.max(0, Math.ceil(cy - radius));
    const maxY = Math.min(height - 1, Math.floor(cy + radius));

    for (let py = minY; py <= maxY; py++) {
        const dy = py - cy;
        const rem = r2 - dy * dy;
        if (rem < 0) continue;

        const halfWidth = Math.sqrt(rem);
        const x0 = Math.max(0, Math.ceil(cx - halfWidth));
        const x1 = Math.min(width - 1, Math.floor(cx + halfWidth));
        if (x0 > x1) continue;

        const ny = -dy * invR;
        const ny2 = ny * ny;
        const nyLY = ny * LY;
        const nyHY = ny * HY;
        const rowOffset = py * width;

        for (let px = x0; px <= x1; px++) {
            const nx = (px - cx) * invR;
            const z2 = 1 - nx * nx - ny2;
            const nz = z2 > 0 ? Math.sqrt(z2) : 0;

            const idx = rowOffset + px;
            if (useDepth) {
                const pz = cz - nz * worldRadius;
                if (pz >= depth[idx]) continue;
                depth[idx] = pz;
            }

            const diff = Math.max(0, nx * LX + nyLY + nz * LZ);
            const spec = Math.max(0, nx * HX + nyHY + nz * HZ) ** 24;

            const lit = (0.15 + 0.85 * diff) * depthShade;
            const shine = spec * 0.85 * depthShade;

            const r = Math.min(255, (br * lit + 255 * shine) | 0);
            const g = Math.min(255, (bg * lit + 255 * shine) | 0);
            const b = Math.min(255, (bb * lit + 255 * shine) | 0);

            pixels[idx] = packRGBA(r, g, b, 255);
        }
    }
}

const SHELL_COLORS = [
    packRGBA(255, 220, 80), // 0: core (gold)
    packRGBA(255, 80, 170), // 1: face centers (magenta)
    packRGBA(110, 130, 255), // 2: edge midpoints (indigo)
    packRGBA(80, 235, 255), // 3: corners (cyan)
];

const SHELL_RADII = [0.36, 0.26, 0.18, 0.28];

/**  @typedef {{ pos: Vec3, color: number, radius: number}} BallStyle */

/**  @type {BallStyle[]} */
const BALL_STYLES = [];
for (let x = -1; x <= 1; x++) {
    for (let y = -1; y <= 1; y++) {
        for (let z = -1; z <= 1; z++) {
            const shell = x * x + y * y + z * z;
            // const shell = (x + y + z + 3) % 3;
            BALL_STYLES.push({
                pos: [x, y, z],
                color: SHELL_COLORS[shell],
                radius: SHELL_RADII[shell],
            });
        }
    }
}

/**  @returns {Vec3[]} */
function makeCubeLattice() {
    /**  @type {Vec3[]} */
    const pts = [];
    for (let x = -1; x <= 1; x++) {
        for (let y = -1; y <= 1; y++) {
            for (let z = -1; z <= 1; z++) {
                pts.push([x, y, z]);
            }
        }
    }
    return pts;
}

/**
 * Evenly distribute points on a sphere using the golden angle.
 *
 * @param {number} count
 * @param {number} [radius=1.45]
 * @returns {Vec3[]}
 */
function makeFibonacciSphere(count, radius = 1.45) {
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));
    /**  @type {Vec3[]} */
    const pts = [];
    for (let i = 0; i < count; i++) {
        const y = 1 - ((i + 0.5) / count) * 2;
        const ringR = Math.sqrt(1 - y * y);
        const theta = i * goldenAngle;
        pts.push([
            Math.cos(theta) * ringR * radius,
            y * radius,
            Math.sin(theta) * ringR * radius,
        ]);
    }
    return pts;
}

/**
 * Build a 3D torus out of `rings` cross-sections of `segments` balls (9 x 3 = 27).
 *
 * @param {number} [rings=9]
 * @param {number} [segments=3]
 * @param {number} [majorR=1.15]
 * @param {number} [minorR=0.45]
 * @returns {Vec3[]}
 */
function makeTorus(rings = 9, segments = 3, majorR = 1.15, minorR = 0.45) {
    /** @type {Vec3[]} */
    const pts = [];
    for (let r = 0; r < rings; r++) {
        const u = (r / rings) * Math.PI * 2;
        const cosU = Math.cos(u);
        const sinU = Math.sin(u);
        for (let s = 0; s < segments; s++) {
            const v = (s / segments) * Math.PI * 2;
            const ringDist = majorR + minorR * Math.cos(v);
            pts.push([ringDist * cosU, minorR * Math.sin(v), ringDist * sinU]);
        }
    }
    return pts;
}

/**
 * Two intertwined spiral strands running vertically along Y.
 *
 * @param {number} count
 * @param {number} [radius=0.85]
 * @param {number} [height=2.4]
 * @param {number} [turns=1.5]
 * @returns {Vec3[]}
 */
function makeDoubleHelix(count, radius = 0.85, height = 2.4, turns = 1.5) {
    /** @type {Vec3[]} */
    const pts = [];
    for (let i = 0; i < count; i++) {
        const f = i / (count - 1);
        const y = (f - 0.5) * height;
        const strand = i % 2;
        const theta = f * Math.PI * 2 * turns + strand * Math.PI;
        pts.push([Math.cos(theta) * radius, y, Math.sin(theta) * radius]);
    }
    return pts;
}

/**
 * Build the X.com hollow-bar X silhouette (27 points).
 * Uses Y-up, X-right coordinates with subtle Z separation between strokes.
 *
 * @param {number} [halfW=0.95]
 * @param {number} [halfH=1.15]
 * @param {number} [gap=0.26] - Half-width of the hollow diagonal bar
 * @param {number} [zSep=0.22] - Z offset separating the two strokes
 * @returns {Vec3[]}
 */
function makeXLogo(halfW = 0.95, halfH = 1.15, gap = 0.26, zSep = 0.22) {
    /** @type {Vec3[]} */
    const pts = [];

    // Hollow "\" bar: 8 points per rail (16 points)
    for (let i = 0; i < 8; i++) {
        const s = (i / 7) * 2 - 1; // -1 (top-left) to +1 (bottom-right)
        const x = s * halfW;
        const y = -s * halfH;
        pts.push([x - gap, y, zSep]);
        pts.push([x + gap, y, zSep]);
    }

    // Top and bottom caps closing the hollow bar (2 points)
    pts.push([-halfW, halfH, zSep]);
    pts.push([halfW, -halfH, zSep]);

    // Thin "/" slash passing behind the hollow bar (9 points)
    for (let i = 0; i < 9; i++) {
        const s = (i / 8) * 2 - 1; // -1 (bottom-left) to +1 (top-right)
        pts.push([s * halfW, s * halfH, -zSep]);
    }

    return pts;
}

/**
 * Build a 3-layer extruded 3D X (27 points).
 *
 * @param {number} [outer=1.15]
 * @param {number} [inner=0.6]
 * @param {number} [depth=0.5]
 * @returns {Vec3[]}
 */
function makeExtrudedX(outer = 1.15, inner = 0.6, depth = 0.5) {
    /** @type {Vec3[]} */
    const pts = [];
    /** @type {[number, number][]} */
    const layer = [
        [-outer, outer],
        [outer, outer],
        [-inner, inner],
        [inner, inner],
        [0, 0],
        [-inner, -inner],
        [inner, -inner],
        [-outer, -outer],
        [outer, -outer],
    ];

    for (const z of [-depth, 0, depth]) {
        for (const [x, y] of layer) {
            pts.push([x, y, z]);
        }
    }

    return pts;
}

const SHAPES = {
    cube: makeCubeLattice(),
    sphere: makeFibonacciSphere(BALL_STYLES.length),
    torus: makeTorus(9, 3),
    helix: makeDoubleHelix(BALL_STYLES.length),
    x: makeXLogo(),
};

// Pick one shape:
// const SEQUENCE = [SHAPES.torus];

// Or compose a hybrid shape:
// const ROUNDED_CUBE = blendShapes(SHAPES.cube, SHAPES.sphere, 0.5);
// const SEQUENCE = [SHAPES.cube, ROUNDED_CUBE];

// Or cycle through all four:
const SEQUENCE = [
    SHAPES.x,
    SHAPES.cube,
    SHAPES.sphere,
    SHAPES.torus,
    SHAPES.helix,
];

/**
 * Linerarly interpolate between two equal-length shapes.
 *
 * @param {Vec3[]} shapeA
 * @param {Vec3[]} shapeB
 * @param {number} alpha - 0 returns shapeA, 1 returns shapeB
 * @returns {Vec3[]}
 */
function blendShapes(shapeA, shapeB, alpha) {
    /**  @type {Vec3[]} */
    const out = [];
    for (let i = 0; i < shapeA.length; i++) {
        const [ax, ay, az] = shapeA[i];
        const [bx, by, bz] = shapeB[i];
        out.push([
            ax + (bx - ax) * alpha,
            ay + (by - ay) * alpha,
            az + (bz - az) * alpha,
        ]);
    }
    return out;
}

/**
 * Sample a cyclic sequence of shapes at normalized loop progress `phase`.
 * If `shapes` has only one entry, returns it directly with no morphing.
 *
 * @param {Vec3[][]} shapes
 * @param {number} phase - Loop progress (any real number; wraps cleanly into [0, 1))
 * @param {number} [hold=0.45] - Fraction of each slot spent holding the shape before morphing
 * @returns {Vec3[]}
 */
function sampleSequence(shapes, phase, hold = 0.45) {
    if (shapes.length === 1) return shapes[0];

    // Safe modulo so negative sub-frames on frame 0 wrap to the end of the loop
    const wrapped = ((phase % 1) + 1) % 1;
    const slot = wrapped * shapes.length;
    const idx = Math.floor(slot);
    const local = slot - idx;

    if (local <= hold) return shapes[idx];

    const u = (local - hold) / (1 - hold);
    const eased = u * u * (3 - 2 * u); // smoothstep
    const nextIdx = (idx + 1) % shapes.length;
    return blendShapes(shapes[idx], shapes[nextIdx], eased);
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
 * Render all vector balls for loop progress `phase` onto `target`.
 *
 * @param {Canvas} target
 * @param {number} phase - Normalized loop progress (subFrame / FRAMES)
 */
function drawVectorBalls(target, phase) {
    const t = phase * Math.PI * 2;
    const { angleX, angleY, angleZ } = zeroGravityTumble(t * SEQUENCE.length);
    const positions = sampleSequence(SEQUENCE, phase, 0.45);

    // Optional front-to-back sort for faster early-Z rejection (no longer needed for correctness)
    const projected = positions
        .map((pos, i) => {
            const p = projectPoint(rotatePoint(pos, angleX, angleY, angleZ));
            const { color, radius } = BALL_STYLES[i];
            return { ...p, color, radius };
        })
        .sort((p1, p2) => p1.z - p2.z);

    for (const ball of projected) {
        const sr = ball.radius * ball.scale;
        const depthShade = clamp(
            mapvalue(ball.z, MIN_Z, MAX_Z, 1.0, 0.35),
            0.35,
            1.0,
        );
        drawSphere(
            target,
            ball.sx,
            ball.sy,
            sr,
            ball.color,
            depthShade,
            ball.z,
            ball.radius,
        );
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
            fill(target, BG_COLOR);
            clearDepth(target);
            drawVectorBalls(target, subFrame / FRAMES);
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
