import { exportLoop } from "../lib/export-loop.js";
import {
    createCanvas,
    createLight,
    createMotionBlur,
    drawLine,
    faceNormal,
    fill,
    fillTriangle,
    isFrontFacing,
    packRGBA,
    projectPoint,
    renderMotionBlur,
    rotatePoint,
    shadeFace,
} from "../lib/gfx.js";

/** @import { Canvas, Light, MotionBlurOptions, Vec3 } from "../lib/gfx.js" */
/** @typedef {{ indices: [number, number, number], color: number }} Face */
/** @typedef {{ vertices: Vec3[], faces: Face[] }} Mesh */

// =============================================================================
// Color & Mesh Builders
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
 * Base cube corners and CW-wound quad faces (outward normals in +Z-into-screen space).
 *
 * @param {number} size - Half-extent of the cube
 * @returns {{ vertices: Vec3[], quads: [number, number, number, number][] }}
 */
function cubeTopology(size) {
    const s = size;
    /** @type {Vec3[]} */
    const vertices = [
        [-s, -s, -s], // 0: front-bottom-left
        [-s, s, -s], // 1: front-top-left
        [s, s, -s], // 2: front-top-right
        [s, -s, -s], // 3: front-bottom-right
        [-s, -s, s], // 4: back-bottom-left
        [-s, s, s], // 5: back-top-left
        [s, s, s], // 6: back-top-right
        [s, -s, s], // 7: back-bottom-right
    ];

    /** @type {[number, number, number, number][]} */
    const quads = [
        [0, 1, 2, 3], // front  (z = -s)
        [7, 6, 5, 4], // back   (z = +s)
        [4, 5, 1, 0], // left   (x = -s)
        [3, 2, 6, 7], // right  (x = +s)
        [1, 5, 6, 2], // top    (y = +s)
        [4, 0, 3, 7], // bottom (y = -s)
    ];

    return { vertices, quads };
}

/**
 * Build a 12-triangle cube mesh (2 triangles per face).
 *
 * @param {number} size
 * @param {number[]} faceColors - 6 packed RGBA colors
 * @returns {Mesh}
 */
function makeCubeMesh(size, faceColors) {
    const { vertices, quads } = cubeTopology(size);
    /** @type {Face[]} */
    const faces = [];

    quads.forEach(([a, b, c, d], i) => {
        const color = faceColors[i % faceColors.length];
        faces.push({ indices: [a, b, c], color });
        faces.push({ indices: [a, c, d], color });
    });

    return { vertices, faces };
}

/**
 * Build a classic 24-triangle Amiga Glenz cube (4 alternating wedges per face).
 *
 * @param {number} size
 * @param {number} colorA - Primary glass color (packed RGBA)
 * @param {number} colorB - Alternating wedge color (packed RGBA)
 * @returns {Mesh}
 */
function makeGlenzCubeMesh(size, colorA, colorB) {
    const { vertices, quads } = cubeTopology(size);
    /** @type {Face[]} */
    const faces = [];

    for (const [a, b, c, d] of quads) {
        const centerIdx = vertices.length;
        const va = vertices[a];
        const vb = vertices[b];
        const vc = vertices[c];
        const vd = vertices[d];
        vertices.push([
            (va[0] + vb[0] + vc[0] + vd[0]) * 0.25,
            (va[1] + vb[1] + vc[1] + vd[1]) * 0.25,
            (va[2] + vb[2] + vc[2] + vd[2]) * 0.25,
        ]);

        faces.push({ indices: [a, b, centerIdx], color: colorA });
        faces.push({ indices: [b, c, centerIdx], color: colorB });
        faces.push({ indices: [c, d, centerIdx], color: colorA });
        faces.push({ indices: [d, a, centerIdx], color: colorB });
    }

    return { vertices, faces };
}

const CUBE_FACE_COLORS = [
    packRGBA(80, 235, 255), // front (cyan)
    packRGBA(255, 80, 170), // back (magenta)
    packRGBA(110, 130, 255), // left (indigo)
    packRGBA(255, 220, 80), // right (gold)
    packRGBA(90, 255, 180), // top (mint)
    packRGBA(255, 130, 80), // bottom (coral)
];

const MESHES = {
    cube: makeCubeMesh(1.05, CUBE_FACE_COLORS),
    glenzCube: makeGlenzCubeMesh(
        1.05,
        packRGBA(80, 225, 255),
        packRGBA(235, 245, 255),
    ),
};

// =============================================================================
// Scene Configuration & Rendering
// =============================================================================

const SCENE = {
    width: 320,
    height: 200,
    frames: 360,
    fps: 60,
    focalLength: 210,
    zOffset: 4.5,
    bgColor: packRGBA(14, 16, 26),
    gridColor: packRGBA(36, 44, 72),
    /** @type {"solid" | "glenz"} */
    mode: "glenz",
    mesh: MESHES.glenzCube,
    backAlpha: 95,
    frontAlpha: 145,
    light: createLight(-0.45, 0.55, 0.7, {
        ambient: 0.2,
        diffuse: 0.8,
        specular: 0.65,
        shininess: 20,
    }),
    /** @type {MotionBlurOptions} */
    blur: { samples: 16, filter: "box" },
};

/**
 * Draw a subtle static grid behind the polyhedron so translucent faces clearly reveal it.
 *
 * @param {Canvas} target
 */
function drawBackdrop(target) {
    fill(target, SCENE.bgColor);
    const step = 20;
    for (let x = step; x < target.width; x += step) {
        drawLine(target, x, 0, x, target.height - 1, SCENE.gridColor);
    }
    for (let y = step; y < target.height; y += step) {
        drawLine(target, 0, y, target.width - 1, y, SCENE.gridColor);
    }
}

/**
 * Render a convex triangle mesh in either opaque flat-shaded mode or two-pass Glenz mode.
 *
 * @param {Canvas} target
 * @param {Mesh} mesh
 * @param {number} phase - Normalized loop progress (subFrame / frames)
 */
function drawMesh(target, mesh, phase) {
    const t = phase * Math.PI * 2;
    const angleX = t + 0.4;
    const angleY = t * 2 + 0.7;
    const angleZ = t + 0.2;

    // 1. Transform and project every vertex once
    const rotated = mesh.vertices.map((v) =>
        rotatePoint(v, angleX, angleY, angleZ),
    );
    const projected = rotated.map((v) =>
        projectPoint(
            v,
            target.width,
            target.height,
            SCENE.focalLength,
            SCENE.zOffset,
        ),
    );

    // 2. Partition triangles into back-facing and front-facing lists
    /** @type {Array<{ indices: [number, number, number], color: number, normal: Vec3 }>} */
    const backFaces = [];
    /** @type {Array<{ indices: [number, number, number], color: number, normal: Vec3 }>} */
    const frontFaces = [];

    for (const face of mesh.faces) {
        const [i0, i1, i2] = face.indices;
        const v0 = rotated[i0];
        const normal = faceNormal(v0, rotated[i1], rotated[i2]);

        if (isFrontFacing(v0, normal, SCENE.zOffset)) {
            frontFaces.push({ indices: face.indices, color: face.color, normal });
        } else if (SCENE.mode === "glenz") {
            backFaces.push({ indices: face.indices, color: face.color, normal });
        }
    }

    /**
     * @param {{ indices: [number, number, number], color: number, normal: Vec3 }} tri
     * @param {number} alpha
     * @param {boolean} flipNormal
     */
    const drawTri = (tri, alpha, flipNormal) => {
        const [i0, i1, i2] = tri.indices;
        const p0 = projected[i0];
        const p1 = projected[i1];
        const p2 = projected[i2];
        /** @type {Vec3} */
        const n = flipNormal
            ? [-tri.normal[0], -tri.normal[1], -tri.normal[2]]
            : tri.normal;
        const shaded = shadeFace(withAlpha(tri.color, alpha), n, SCENE.light);

        fillTriangle(target, p0.sx, p0.sy, p1.sx, p1.sy, p2.sx, p2.sy, shaded);
    };

    // 3. Pass 1 (Glenz only): inner walls of back faces
    if (SCENE.mode === "glenz") {
        for (const tri of backFaces) {
            drawTri(tri, SCENE.backAlpha, true);
        }
    }

    // 4. Pass 2: front faces
    const frontAlpha = SCENE.mode === "glenz" ? SCENE.frontAlpha : 255;
    for (const tri of frontFaces) {
        drawTri(tri, frontAlpha, false);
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
            drawBackdrop(target);
            drawMesh(target, SCENE.mesh, subFrame / SCENE.frames);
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
    outBase: "glenz",
});
