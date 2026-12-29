import { exportLoop } from "../lib/export-loop.js";
import {
    clamp,
    clearDepth,
    createCanvas,
    createLight,
    createMotionBlur,
    drawSphere,
    eulerToAxisAngle,
    fill,
    mapvalue,
    packRGBA,
    projectPoint,
    renderMotionBlur,
    rotateAxisAngle,
    rotatePoint,
} from "../lib/gfx.js";

/** @import { Canvas, Light, MotionBlurOptions, Vec3 } from "../lib/gfx.js" */
/** @typedef {{ color: number, radius: number }} BallStyle */
/** @typedef {{ angleX: number, angleY: number, angleZ: number }} EulerAngles */

// =============================================================================
// Ball Styles
// =============================================================================

const SHELL_COLORS = [
    packRGBA(255, 220, 80), // 0: core (gold)
    packRGBA(255, 80, 170), // 1: face centers (magenta)
    packRGBA(110, 130, 255), // 2: edge midpoints (indigo)
    packRGBA(80, 235, 255), // 3: corners (cyan)
];

const SHELL_RADII = [0.36, 0.26, 0.18, 0.28];

/**
 * Build color and world-radius metadata for each of the 27 lattice indices,
 * classified by squared distance from the origin (0..3).
 *
 * @returns {BallStyle[]}
 */
function makeShellStyles() {
    /** @type {BallStyle[]} */
    const styles = [];
    for (let x = -1; x <= 1; x++) {
        for (let y = -1; y <= 1; y++) {
            for (let z = -1; z <= 1; z++) {
                const shell = x * x + y * y + z * z;
                styles.push({
                    color: SHELL_COLORS[shell],
                    radius: SHELL_RADII[shell],
                });
            }
        }
    }
    return styles;
}

const BALL_STYLES = makeShellStyles();

// =============================================================================
// 27-Point Shape Generators
// =============================================================================

/** @returns {Vec3[]} */
function makeCubeLattice() {
    /** @type {Vec3[]} */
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
    /** @type {Vec3[]} */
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
 * Build the X.com hollow-bar X silhouette (27 points) with subtle Z separation.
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
        const s = (i / 7) * 2 - 1;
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
        const s = (i / 8) * 2 - 1;
        pts.push([s * halfW, s * halfH, -zSep]);
    }

    return pts;
}

/**
 * Build a 3-layer extruded 3D X (27 points) with the core centered at index 13.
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
    extrudedX: makeExtrudedX(),
};

// =============================================================================
// Morphing & Rotation Presets
// =============================================================================

/**
 * Linearly interpolate between two equal-length shapes.
 *
 * @param {Vec3[]} shapeA
 * @param {Vec3[]} shapeB
 * @param {number} alpha - 0 returns shapeA, 1 returns shapeB
 * @returns {Vec3[]}
 */
function blendShapes(shapeA, shapeB, alpha) {
    /** @type {Vec3[]} */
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
 * @param {number} phase - Loop progress (wraps cleanly into [0, 1) for negative sub-frames)
 * @param {number} [hold=0.45] - Fraction of each slot spent holding before morphing
 * @returns {Vec3[]}
 */
function sampleSequence(shapes, phase, hold = 0.45) {
    if (shapes.length === 1) return shapes[0];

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

/**
 * Compute how strongly the formation should face the camera (0 = full tumble,
 * 1 = unrotated front view) so `targetShape` stays readable during its hold.
 *
 * @param {Vec3[][]} shapes
 * @param {number} phase - Loop progress (wraps cleanly into [0, 1) for negative sub-frames)
 * @param {number} hold - Fraction of each slot spent holding before morphing
 * @param {Vec3[] | null} targetShape
 * @returns {number}
 */
function sampleFaceAmount(shapes, phase, hold, targetShape) {
    if (!targetShape) return 0;

    const targetIdx = shapes.indexOf(targetShape);
    if (targetIdx === -1) return 0;
    if (shapes.length === 1) return 1;

    const wrapped = ((phase % 1) + 1) % 1;
    const slot = wrapped * shapes.length;
    const idx = Math.floor(slot);
    const local = slot - idx;
    const nextIdx = (idx + 1) % shapes.length;

    if (local <= hold) {
        return idx === targetIdx ? 1 : 0;
    }

    const u = (local - hold) / (1 - hold);
    const eased = u * u * (3 - 2 * u); // smoothstep

    if (idx === targetIdx) return 1 - eased; // morphing out of target: 1 -> 0
    if (nextIdx === targetIdx) return eased; // morphing into target:   0 -> 1
    return 0;
}

/** @type {Record<string, (t: number) => EulerAngles>} */
const ROTATIONS = {
    /** Continuous spin around Y with gentle pitch/roll wobble. */
    demosceneFloat(t) {
        return {
            angleX: 0.55 + Math.sin(t) * 0.35,
            angleY: t + 0.4,
            angleZ: Math.cos(t) * 0.2,
        };
    },

    /** Multi-axis tumble showing every face of the formation. */
    zeroGravityTumble(t) {
        return {
            angleX: t + 0.4,
            angleY: t * 2 + 0.7,
            angleZ: t + 0.2,
        };
    },

    /** Fixed isometric pitch rotating cleanly around Y. */
    isometricTurntable(t) {
        return {
            angleX: 0.615,
            angleY: t + Math.PI / 4,
            angleZ: 0,
        };
    },
};

// =============================================================================
// Scene Configuration & Rendering
// =============================================================================

const SCENE = {
    width: 320,
    height: 200,
    frames: 1200,
    fps: 60,
    focalLength: 200,
    zOffset: 4.5,
    maxDist: Math.sqrt(3),
    bgColor: packRGBA(14, 16, 26),
    light: createLight(-0.45, 0.55, 0.7),
    hold: 0.45,
    rotation: ROTATIONS.zeroGravityTumble,
    /** @type {MotionBlurOptions} */
    blur: { samples: 24, filter: "box" },
    faceShape: SHAPES.x,
    sway: { x: 0.12, y: 0.25 }, // set both to 0 for a static hold
    // Swap to [SHAPES.torus] for a single shape, or blendShapes(SHAPES.cube, SHAPES.sphere, 0.5) for a hybrid
    sequence: [
        SHAPES.x,
        SHAPES.cube,
        SHAPES.sphere,
        SHAPES.torus,
        SHAPES.helix,
    ],
};

const MIN_Z = SCENE.zOffset - SCENE.maxDist;
const MAX_Z = SCENE.zOffset + SCENE.maxDist;

/**
 * Render all vector balls for loop progress `phase` onto `target`.
 *
 * @param {Canvas} target
 * @param {number} phase - Normalized loop progress (subFrame / frames)
 */
function drawVectorBalls(target, phase) {
    const t = phase * Math.PI * 2;
    const slotT = t * SCENE.sequence.length;
    const { angleX, angleY, angleZ } = SCENE.rotation(slotT);
    const positions = sampleSequence(SCENE.sequence, phase, SCENE.hold);
    const face = sampleFaceAmount(
        SCENE.sequence,
        phase,
        SCENE.hold,
        SCENE.faceShape,
    );

    const swayX = Math.sin(slotT) * SCENE.sway.x * face;
    const swayY = Math.sin(slotT * 2) * SCENE.sway.y * face;

    /** @type {(pos: Vec3) => Vec3} */
    let rotate;
    if (face === 0) {
        rotate = (pos) => rotatePoint(pos, angleX, angleY, angleZ);
    } else if (face === 1) {
        rotate = (pos) => rotatePoint(pos, swayX, swayY, 0);
    } else {
        const { axis, angle } = eulerToAxisAngle(angleX, angleY, angleZ);
        const scaledAngle = angle * (1 - face);
        rotate = (pos) =>
            rotatePoint(
                rotateAxisAngle(pos, axis, scaledAngle),
                swayX,
                swayY,
                0,
            );
    }

    const projected = positions
        .map((pos, i) => {
            const rotated = rotate(pos);
            const p = projectPoint(
                rotated,
                target.width,
                target.height,
                SCENE.focalLength,
                SCENE.zOffset,
            );
            const { color, radius } = BALL_STYLES[i];
            return { ...p, color, radius };
        })
        .sort((a, b) => a.z - b.z);

    for (const ball of projected) {
        const sr = ball.radius * ball.scale;
        const depthShade = clamp(
            mapvalue(ball.z, MIN_Z, MAX_Z, 1.0, 0.35),
            0.35,
            1.0,
        );
        drawSphere(target, ball.sx, ball.sy, sr, ball.color, {
            depthShade,
            cz: ball.z,
            worldRadius: ball.radius,
            light: SCENE.light,
        });
    }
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
            fill(target, SCENE.bgColor);
            clearDepth(target);
            drawVectorBalls(target, subFrame / SCENE.frames);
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
    outBase: "vectorballs",
});
