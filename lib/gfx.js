// =============================================================================
// Math
// =============================================================================

/** @typedef {[number, number, number]} Vec3 */

/**
 * Normalizes a value from [low, high] into [0.0, 1.0].
 *
 * @param {number} value
 * @param {number} low
 * @param {number} high
 * @returns {number}
 */
export function norm(value, low, high) {
    return (value - low) / (high - low);
}

/**
 * Linearly interpolates a normalized amount onto [low, high].
 *
 * @param {number} low
 * @param {number} high
 * @param {number} amt
 * @returns {number}
 */
export function lerp(low, high, amt) {
    return low + amt * (high - low);
}

/**
 * Maps a value from [low1, high1] onto [low2, high2].
 *
 * @param {number} value
 * @param {number} low1
 * @param {number} high1
 * @param {number} low2
 * @param {number} high2
 * @returns {number}
 */
export function mapvalue(value, low1, high1, low2, high2) {
    return lerp(low2, high2, norm(value, low1, high1));
}

/**
 * Clamps a value to the inclusive range [low, high].
 *
 * @param {number} value
 * @param {number} low
 * @param {number} high
 * @returns {number}
 */
export function clamp(value, low, high) {
    return Math.max(low, Math.min(high, value));
}

/**
 * Positive modulo: wraps any number (including negatives) into [0, max).
 *
 * @param {number} value
 * @param {number} max - Positive modulus
 * @returns {number}
 */
export function wrap(value, max) {
    return ((value % max) + max) % max;
}

// =============================================================================
// 3D Transforms & Lighting
// =============================================================================

/**
 * Rotate a 3D point around the origin in Y (Yaw) -> X (Pitch) -> Z (Roll) order.
 *
 * @param {Vec3} point
 * @param {number} angleX
 * @param {number} angleY
 * @param {number} angleZ
 * @returns {Vec3}
 */
export function rotatePoint([x, y, z], angleX, angleY, angleZ) {
    const cosY = Math.cos(angleY);
    const sinY = Math.sin(angleY);
    const xY = x * cosY + z * sinY;
    const zY = -x * sinY + z * cosY;

    const cosX = Math.cos(angleX);
    const sinX = Math.sin(angleX);
    const yX = y * cosX - zY * sinX;
    const zX = y * sinX + zY * cosX;

    const cosZ = Math.cos(angleZ);
    const sinZ = Math.sin(angleZ);
    const xZ = xY * cosZ - yX * sinZ;
    const yZ = xY * sinZ + yX * cosZ;

    return [xZ, yZ, zX];
}

/**
 * Translate a 3D point forward along +Z and project it onto 2D screen space.
 *
 * @param {Vec3} point
 * @param {number} width
 * @param {number} height
 * @param {number} focalLength
 * @param {number} zOffset
 * @returns {{ sx: number, sy: number, z: number, scale: number }}
 */
export function projectPoint([x, y, z], width, height, focalLength, zOffset) {
    const zCam = z + zOffset;
    const scale = focalLength / zCam;
    return {
        sx: width / 2 + x * scale,
        sy: height / 2 - y * scale,
        z: zCam,
        scale,
    };
}

/**
 * @typedef {{
 *   lx: number, ly: number, lz: number,
 *   hx: number, hy: number, hz: number,
 *   ambient: number,
 *   diffuse: number,
 *   specular: number,
 *   shininess: number
 * }} Light
 */

/**
 * @typedef {{
 *   ambient?: number,
 *   diffuse?: number,
 *   specular?: number,
 *   shininess?: number
 * }} LightOptions
 */

/**
 * Precompute a normalized directional light and Blinn-Phong halfway vector.
 * Direction points from the surface toward the light (X-right, Y-up, +Z toward viewer).
 *
 * @param {number} [x=-0.45]
 * @param {number} [y=0.55]
 * @param {number} [z=0.7]
 * @param {LightOptions} [options={}]
 * @returns {Light}
 */
export function createLight(x = -0.45, y = 0.55, z = 0.7, options = {}) {
    const lLen = Math.hypot(x, y, z) || 1;
    const lx = x / lLen;
    const ly = y / lLen;
    const lz = z / lLen;

    const hLen = Math.hypot(lx, ly, lz + 1) || 1;
    return {
        lx,
        ly,
        lz,
        hx: lx / hLen,
        hy: ly / hLen,
        hz: (lz + 1) / hLen,
        ambient: options.ambient ?? 0.15,
        diffuse: options.diffuse ?? 0.85,
        specular: options.specular ?? 0.85,
        shininess: options.shininess ?? 24,
    };
}

/** @type {Light | null} */
let defaultLight = null;

/**
 * Subtract two 3D vectors: a - b.
 *
 * @param {Vec3} a
 * @param {Vec3} b
 * @returns {Vec3}
 */
export function vec3Sub(a, b) {
    return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

/**
 * Dot product of two 3D vectors.
 *
 * @param {Vec3} a
 * @param {Vec3} b
 * @returns {number}
 */
export function vec3Dot(a, b) {
    return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

/**
 * Cross product of two 3D vectors: a x b.
 *
 * @param {Vec3} a
 * @param {Vec3} b
 * @returns {Vec3}
 */
export function vec3Cross(a, b) {
    return [
        a[1] * b[2] - a[2] * b[1],
        a[2] * b[0] - a[0] * b[2],
        a[0] * b[1] - a[1] * b[0],
    ];
}

/**
 * Return a unit-length copy of `v`, or [0, 0, 0] if `v` has zero length.
 *
 * @param {Vec3} v
 * @returns {Vec3}
 */
export function vec3Normalize(v) {
    const len = Math.hypot(v[0], v[1], v[2]);
    if (len === 0) return [0, 0, 0];
    return [v[0] / len, v[1] / len, v[2] / len];
}

/**
 * Compute the unit outward normal of a triangle with clockwise winding
 * (in camera space where +X is right, +Y is up, +Z is into the screen).
 *
 * @param {Vec3} v0
 * @param {Vec3} v1
 * @param {Vec3} v2
 * @returns {Vec3}
 */
export function faceNormal(v0, v1, v2) {
    return vec3Normalize(vec3Cross(vec3Sub(v1, v0), vec3Sub(v2, v0)));
}

/**
 * Perspective backface test for a triangle whose outward unit normal is `normal`.
 * Pass `zOffset` when `v0` is still centered around the origin (pre-projection).
 *
 * @param {Vec3} v0 - Any vertex of the triangle
 * @param {Vec3} normal - Outward face normal
 * @param {number} [zOffset=0] - Camera Z offset added along +Z
 * @returns {boolean}
 */
export function isFrontFacing(v0, normal, zOffset = 0) {
    return (
        normal[0] * v0[0] + normal[1] * v0[1] + normal[2] * (v0[2] + zOffset) <
        0
    );
}

/**
 * Compute flat Blinn-Phong shading for a face, preserving `baseColor`'s alpha channel
 * so translucent Glenz faces shade cleanly.
 *
 * @param {number} baseColor - Packed RGBA
 * @param {Vec3} normal - Outward unit normal in camera space (+Z into screen)
 * @param {Light} [light]
 * @returns {number} Packed RGBA
 */
export function shadeFace(baseColor, normal, light) {
    const l = light ?? (defaultLight ??= createLight());
    const nx = normal[0];
    const ny = normal[1];
    const nz = -normal[2]; // flip Z to match Light's +Z-toward-viewer convention

    const diff = Math.max(0, nx * l.lx + ny * l.ly + nz * l.lz);
    const spec =
        l.specular > 0
            ? Math.max(0, nx * l.hx + ny * l.hy + nz * l.hz) ** l.shininess
            : 0;

    const lit = l.ambient + l.diffuse * diff;
    const shine = spec * l.specular;

    const br = baseColor & 0xff;
    const bg = (baseColor >>> 8) & 0xff;
    const bb = (baseColor >>> 16) & 0xff;
    const ba = (baseColor >>> 24) & 0xff;

    const r = Math.min(255, (br * lit + 255 * shine) | 0);
    const g = Math.min(255, (bg * lit + 255 * shine) | 0);
    const b = Math.min(255, (bb * lit + 255 * shine) | 0);

    return packRGBA(r, g, b, ba);
}

/**
 * Convert Y (Yaw) -> X (Pitch) -> Z (Roll) Euler angles (matching `rotatePoint`)
 * into an equivalent single unit axis and angle in [0, PI].
 *
 * @param {number} angleX
 * @param {number} angleY
 * @param {number} angleZ
 * @returns {{ axis: Vec3, angle: number }}
 */
export function eulerToAxisAngle(angleX, angleY, angleZ) {
    const cx = Math.cos(angleX);
    const sx = Math.sin(angleX);
    const cy = Math.cos(angleY);
    const sy = Math.sin(angleY);
    const cz = Math.cos(angleZ);
    const sz = Math.sin(angleZ);

    // Combined 3x3 rotation matrix R = Rz * Rx * Ry
    const r00 = cz * cy - sz * sx * sy;
    const r01 = -sz * cx;
    const r02 = cz * sy + sz * sx * cy;

    const r10 = sz * cy + cz * sx * sy;
    const r11 = cz * cx;
    const r12 = sz * sy - cz * sx * cy;

    const r20 = -cx * sy;
    const r21 = sx;
    const r22 = cx * cy;

    // Trace gives cos(theta) = (r00 + r11 + r22 - 1) / 2
    const cosTheta = clamp((r00 + r11 + r22 - 1) * 0.5, -1, 1);
    const angle = Math.acos(cosTheta);

    // Near 0 degrees: already facing forward
    if (angle < 1e-6) {
        return { axis: [0, 1, 0], angle: 0 };
    }

    let ax, ay, az;

    if (Math.PI - angle < 1e-4) {
        // Near 180 degrees: skew-symmetric part approaches zero, so read the
        // axis from the largest diagonal entry of R and recover signs off-diagonal.
        if (r00 >= r11 && r00 >= r22) {
            ax = Math.sqrt(Math.max(0, (r00 + 1) * 0.5));
            ay = (r01 + r10) / (4 * ax);
            az = (r02 + r20) / (4 * ax);
        } else if (r11 >= r22) {
            ay = Math.sqrt(Math.max(0, (r11 + 1) * 0.5));
            ax = (r01 + r10) / (4 * ay);
            az = (r12 + r21) / (4 * ay);
        } else {
            az = Math.sqrt(Math.max(0, (r22 + 1) * 0.5));
            ax = (r02 + r20) / (4 * az);
            ay = (r12 + r21) / (4 * az);
        }
    } else {
        // General case: extract axis from the skew-symmetric part (R - R^T)
        ax = r21 - r12;
        ay = r02 - r20;
        az = r10 - r01;
    }

    const len = Math.hypot(ax, ay, az) || 1;
    return { axis: [ax / len, ay / len, az / len], angle };
}

/**
 * Rotate a 3D point around a unit axis by `angle` radians (Rodrigues' formula).
 *
 * @param {Vec3} point
 * @param {Vec3} axis - Unit-length rotation axis
 * @param {number} angle - Rotation angle in radians
 * @returns {Vec3}
 */
export function rotateAxisAngle([x, y, z], [ux, uy, uz], angle) {
    if (angle === 0) return [x, y, z];

    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const oneMinusC = 1 - c;

    // Cross product: axis x point
    const cx = uy * z - uz * y;
    const cy = uz * x - ux * z;
    const cz = ux * y - uy * x;

    // Dot product: axis . point
    const dot = ux * x + uy * y + uz * z;

    return [
        x * c + cx * s + ux * dot * oneMinusC,
        y * c + cy * s + uy * dot * oneMinusC,
        z * c + cz * s + uz * dot * oneMinusC,
    ];
}

// =============================================================================
// Color
// =============================================================================

/**
 * Packs 8-bit RGBA channels into a single little-endian Uint32 (0xAABBGGRR).
 *
 * @param {number} r
 * @param {number} g
 * @param {number} b
 * @param {number} [a=255]
 * @returns {number}
 */
export function packRGBA(r, g, b, a = 255) {
    return (
        (((a & 0xff) << 24) |
            ((b & 0xff) << 16) |
            ((g & 0xff) << 8) |
            (r & 0xff)) >>>
        0
    );
}

/**
 * Scales the RGB channels of a packed RGBA Uint32 by a brightness factor,
 * preserving the alpha channel.
 *
 * @param {number} rgba
 * @param {number} factor
 * @returns {number}
 */
export function shadeColor(rgba, factor) {
    const r = clamp(Math.round((rgba & 0xff) * factor), 0, 255);
    const g = clamp(Math.round(((rgba >>> 8) & 0xff) * factor), 0, 255);
    const b = clamp(Math.round(((rgba >>> 16) & 0xff) * factor), 0, 255);
    const a = (rgba >>> 24) & 0xff;
    return packRGBA(r, g, b, a);
}

/**
 * Alpha-blend a packed RGBA source color over a destination pixel.
 *
 * @param {number} dst - Existing canvas pixel (packed RGBA)
 * @param {number} src - Incoming color with alpha (packed RGBA)
 * @returns {number}
 */
export function blendColor(dst, src) {
    const sa = (src >>> 24) & 0xff;
    if (sa === 0) return dst;
    if (sa === 255) return src;

    const invA = 255 - sa;

    const sr = src & 0xff;
    const sg = (src >>> 8) & 0xff;
    const sb = (src >>> 16) & 0xff;

    const dr = dst & 0xff;
    const dg = (dst >>> 8) & 0xff;
    const db = (dst >>> 16) & 0xff;

    const r = ((sr * sa + dr * invA) / 255) | 0;
    const g = ((sg * sa + dg * invA) / 255) | 0;
    const b = ((sb * sa + db * invA) / 255) | 0;

    return packRGBA(r, g, b, 255);
}

/**
 * Return a copy of a packed RGBA color with its alpha channel replaced.
 *
 * @param {number} rgba
 * @param {number} alpha - 0..255
 * @returns {number}
 */
export function withAlpha(rgba, alpha) {
    return ((rgba & 0x00ffffff) | ((alpha & 0xff) << 24)) >>> 0;
}

// =============================================================================
// Palettes
// =============================================================================

/**
 * Builds a 256-entry palette by interpolating between sorted color stops.
 *
 * @param {Array<{ pos: number, color: [number, number, number] }>} stops
 * @returns {Uint32Array}
 */
export function gradientPalette(stops) {
    const pal = new Uint32Array(256);

    for (let i = 0; i < 256; i++) {
        const t = i / 255;
        let left = stops[0];
        let right = stops[stops.length - 1];

        for (let s = 0; s < stops.length - 1; s++) {
            if (t >= stops[s].pos && t <= stops[s + 1].pos) {
                left = stops[s];
                right = stops[s + 1];
                break;
            }
        }

        const u = right.pos === left.pos ? 0 : norm(t, left.pos, right.pos);
        const r = Math.round(lerp(left.color[0], right.color[0], u));
        const g = Math.round(lerp(left.color[1], right.color[1], u));
        const b = Math.round(lerp(left.color[2], right.color[2], u));
        pal[i] = packRGBA(r, g, b);
    }

    return pal;
}

/**
 * Builds a seamless 256-entry cosine palette: a + b * cos(2*PI * (c*t + d)).
 *
 * @param {[number, number, number]} a - bias
 * @param {[number, number, number]} b - amplitude
 * @param {[number, number, number]} c - frequency (integers wrap seamlessly)
 * @param {[number, number, number]} d - phase
 * @returns {Uint32Array}
 */
export function cosinePalette(a, b, c, d) {
    const pal = new Uint32Array(256);
    const toByte = (v) => clamp(Math.round(v * 255), 0, 255);

    for (let i = 0; i < 256; i++) {
        const t = i / 256;
        const r = a[0] + b[0] * Math.cos(Math.PI * 2 * (c[0] * t + d[0]));
        const g = a[1] + b[1] * Math.cos(Math.PI * 2 * (c[1] * t + d[1]));
        const bl = a[2] + b[2] * Math.cos(Math.PI * 2 * (c[2] * t + d[2]));
        pal[i] = packRGBA(toByte(r), toByte(g), toByte(bl));
    }

    return pal;
}

export const palettes = {
    copper() {
        return gradientPalette([
            { pos: 0.0, color: [24, 10, 4] },
            { pos: 0.25, color: [184, 88, 36] },
            { pos: 0.38, color: [255, 224, 180] },
            { pos: 0.58, color: [184, 88, 36] },
            { pos: 0.85, color: [72, 30, 12] },
            { pos: 1.0, color: [16, 6, 2] },
        ]);
    },

    fire() {
        return gradientPalette([
            { pos: 0.0, color: [0, 0, 0] },
            { pos: 0.25, color: [160, 16, 0] },
            { pos: 0.55, color: [240, 110, 0] },
            { pos: 0.85, color: [255, 225, 60] },
            { pos: 1.0, color: [255, 255, 255] },
        ]);
    },

    cyber() {
        return cosinePalette(
            [0.5, 0.5, 0.5],
            [0.5, 0.5, 0.5],
            [1.0, 1.0, 1.0],
            [0.0, 0.1, 0.2],
        );
    },

    cyberpunk() {
        return gradientPalette([
            { pos: 0.0, color: [10, 8, 28] },
            { pos: 0.3, color: [36, 14, 72] },
            { pos: 0.65, color: [225, 35, 145] },
            { pos: 0.9, color: [30, 225, 240] },
            { pos: 1.0, color: [10, 8, 28] },
        ]);
    },

    rainbow() {
        return cosinePalette(
            [0.5, 0.5, 0.5],
            [0.5, 0.5, 0.5],
            [1.0, 1.0, 1.0],
            [0.0, 0.33, 0.67],
        );
    },
};

// =============================================================================
// Textures
// =============================================================================

/**
 * Generates a classic tiling XOR texture (0-255 indexed).
 *
 * @param {number} [size=256] - Power-of-two texture width and height
 * @returns {Uint8Array}
 */
export function xorTexture(size = 256) {
    const tex = new Uint8Array(size * size);
    const scale = 256 / size;

    for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
            tex[y * size + x] = Math.floor((x ^ y) * scale) & 0xff;
        }
    }

    return tex;
}

/**
 * Generates a seamless tiling checkerboard texture (0-255 indexed).
 *
 * @param {number} [size=256] - Power-of-two texture width and height
 * @param {number} [tileSize=32] - Width/height of each checker square in pixels
 * @param {number} [low=32] - Palette index for dark squares
 * @param {number} [high=224] - Palette index for light squares
 * @returns {Uint8Array}
 */
export function checkerTexture(
    size = 256,
    tileSize = 32,
    low = 32,
    high = 224,
) {
    const tex = new Uint8Array(size * size);

    for (let y = 0; y < size; y++) {
        const ty = Math.floor(y / tileSize);
        for (let x = 0; x < size; x++) {
            const tx = Math.floor(x / tileSize);
            tex[y * size + x] = (tx + ty) & 1 ? high : low;
        }
    }

    return tex;
}

/**
 * Generates a seamlessly tiling 2D plasma texture (0-255 indexed).
 *
 * @param {number} [size=256] - Power-of-two texture width and height
 * @returns {Uint8Array}
 */
export function plasmaTexture(size = 256) {
    const tex = new Uint8Array(size * size);
    const tau = Math.PI * 2;

    for (let y = 0; y < size; y++) {
        const v = (y / size) * tau;
        for (let x = 0; x < size; x++) {
            const u = (x / size) * tau;
            const val =
                Math.sin(u * 2) +
                Math.sin(v * 2) +
                Math.sin(u + v) +
                Math.sin(u * 2 - v);

            tex[y * size + x] = Math.round(mapvalue(val, -4, 4, 0, 255)) & 0xff;
        }
    }

    return tex;
}

/**
 * Generates a staggered brick-wall texture with mortar and subtle per-brick shading.
 *
 * @param {number} [size=256] - Power-of-two texture width and height
 * @param {number} [brickW=64] - Brick width in pixels (should divide `size`)
 * @param {number} [brickH=32] - Brick height in pixels (should divide `size`)
 * @param {number} [mortar=3] - Mortar thickness in pixels
 * @returns {Uint8Array}
 */
export function brickTexture(size = 256, brickW = 64, brickH = 32, mortar = 3) {
    const tex = new Uint8Array(size * size);
    const halfW = brickW >> 1;

    for (let y = 0; y < size; y++) {
        const row = Math.floor(y / brickH);
        const ly = y % brickH;
        const offset = row & 1 ? halfW : 0;

        for (let x = 0; x < size; x++) {
            const sx = (x + offset) % size;
            const col = Math.floor(sx / brickW);
            const lx = sx % brickW;

            if (lx < mortar || ly < mortar) {
                tex[y * size + x] = 24;
            } else {
                const hash = ((row * 73 + col * 151) ^ (row * 31)) & 31;
                const bevel = ly < mortar + 3 || lx < mortar + 3 ? 32 : 0;
                tex[y * size + x] = clamp(110 + hash + bevel, 0, 255);
            }
        }
    }

    return tex;
}

/**
 * Bakes an indexed 0-255 texture through a 256-color Uint32Array palette.
 *
 * @param {Uint8Array} indices - Indexed texture pixels
 * @param {Uint32Array} palette - 256-entry packed RGBA palette
 * @returns {Uint32Array}
 */
export function bakeTexture(indices, palette) {
    const out = new Uint32Array(indices.length);
    for (let i = 0; i < indices.length; i++) {
        out[i] = palette[indices[i]];
    }
    return out;
}

// =============================================================================
// Canvas & Raster Primitives
// =============================================================================

/**
 * @typedef {{
 *   width: number,
 *   height: number,
 *   buffer: Buffer,
 *   pixels: Uint32Array,
 *   depth: Float32Array
 * }} Canvas
 */

/**
 * Allocate an RGBA canvas paired with a per-pixel depth buffer initialized to Infinity.
 *
 * @param {number} width
 * @param {number} height
 * @returns {Canvas}
 */
export function createCanvas(width, height) {
    const buffer = Buffer.alloc(width * height * 4);
    const pixels = new Uint32Array(
        buffer.buffer,
        buffer.byteOffset,
        width * height,
    );
    const depth = new Float32Array(width * height);
    depth.fill(Infinity);
    return { width, height, buffer, pixels, depth };
}

/**
 * Reset a canvas's per-pixel depth buffer to Infinity (far plane).
 *
 * @param {Canvas} canvas
 */
export function clearDepth(canvas) {
    canvas.depth.fill(Infinity);
}

/**
 * Fill the entire canvas with a solid packed RGBA color.
 *
 * @param {Canvas} canvas
 * @param {number} color
 */
export function fill(canvas, color) {
    canvas.pixels.fill(color);
}

/**
 * Blend a semi-transparent color over the entire canvas (useful for phosphor trails).
 *
 * @param {Canvas} canvas
 * @param {number} color - Packed RGBA with alpha between 1 and 254
 */
export function blendFill(canvas, color) {
    const { pixels } = canvas;
    for (let i = 0; i < pixels.length; i++) {
        pixels[i] = blendColor(pixels[i], color);
    }
}

/**
 * Set a single clipped pixel at (x, y).
 *
 * @param {Canvas} canvas
 * @param {number} x
 * @param {number} y
 * @param {number} color
 */
export function setPixel(canvas, x, y, color) {
    const { width, height, pixels } = canvas;
    const px = Math.floor(x);
    const py = Math.floor(y);

    if (px < 0 || width <= px || py < 0 || height <= py) return;
    pixels[py * width + px] = color;
}

/**
 * Alpha-blend a single clipped pixel at (x, y) over the existing canvas color.
 * Opaque colors (alpha === 255) overwrite directly, transparent colors (alpha === 0) are skipped.
 *
 * @param {Canvas} canvas
 * @param {number} x
 * @param {number} y
 * @param {number} color - Packed RGBA
 */
export function blendPixel(canvas, x, y, color) {
    const sa = (color >>> 24) & 0xff;
    if (sa === 0) return;

    const { width, height, pixels } = canvas;
    const px = Math.floor(x);
    const py = Math.floor(y);

    if (px < 0 || width <= px || py < 0 || height <= py) return;
    const idx = py * width + px;
    pixels[idx] = sa === 255 ? color : blendColor(pixels[idx], color);
}

/**
 * Fill a clipped axis-aligned rectangle, supporting alpha blending.
 *
 * @param {Canvas} canvas
 * @param {number} x
 * @param {number} y
 * @param {number} w
 * @param {number} h
 * @param {number} color
 */
export function fillRect(canvas, x, y, w, h, color) {
    if (w <= 0 || h <= 0) return;

    const { width, height, pixels } = canvas;
    const x1 = clamp(Math.floor(x), 0, width);
    const x2 = clamp(Math.floor(x + w), 0, width);
    const y1 = clamp(Math.floor(y), 0, height);
    const y2 = clamp(Math.floor(y + h), 0, height);

    if (x1 >= x2 || y1 >= y2) return;

    for (let rowY = y1; rowY < y2; rowY++) {
        fillSpan(canvas, rowY * width, x1, x2 - 1, color);
    }
}

/**
 * Draw a line between (x1, y1) and (x2, y2) using Bresenham's Line Algorithm.
 *
 * @param {Canvas} canvas
 * @param {number} x1
 * @param {number} y1
 * @param {number} x2
 * @param {number} y2
 * @param {number} color
 */
export function drawLine(canvas, x1, y1, x2, y2, color) {
    if (((color >>> 24) & 0xff) === 0) return;
    if (
        !Number.isFinite(x1) ||
        !Number.isFinite(y1) ||
        !Number.isFinite(x2) ||
        !Number.isFinite(y2)
    ) {
        return;
    }

    let px1 = Math.floor(x1);
    let py1 = Math.floor(y1);
    const px2 = Math.floor(x2);
    const py2 = Math.floor(y2);

    const dx = Math.abs(px2 - px1);
    const dy = Math.abs(py2 - py1);
    const sx = px1 < px2 ? 1 : -1;
    const sy = py1 < py2 ? 1 : -1;

    let err = dx - dy;

    while (true) {
        blendPixel(canvas, px1, py1, color);
        if (px1 === px2 && py1 === py2) return;

        const e2 = 2 * err;
        if (-dy < e2) {
            err -= dy;
            px1 += sx;
        }
        if (e2 < dx) {
            err += dx;
            py1 += sy;
        }
    }
}

/**
 * Draw a 1-pixel circle outline using the Midpoint Circle Algorithm (8-way symmetry).
 *
 * @param {Canvas} canvas
 * @param {number} cx
 * @param {number} cy
 * @param {number} radius
 * @param {number} color - Packed RGBA
 */
export function drawCircle(canvas, cx, cy, radius, color) {
    if (radius <= 0 || ((color >>> 24) & 0xff) === 0) return;

    const icx = Math.round(cx);
    const icy = Math.round(cy);
    const r = Math.round(radius);
    if (r == 0) {
        blendPixel(canvas, icx, icy, color);
        return;
    }

    if (
        icx + r < 0 ||
        canvas.width <= icx - r ||
        icy + r < 0 ||
        canvas.height <= icy - r
    ) {
        return;
    }

    let x = r;
    let y = 0;
    // Integer midpoint decision for f(x - 0.5, y + 1)
    let d = 1 - r;

    while (y <= x) {
        // Primary octants (+/-x, +/-y)
        blendPixel(canvas, icx + x, icy + y, color);
        blendPixel(canvas, icx - x, icy + y, color);
        if (y !== 0) {
            blendPixel(canvas, icx + x, icy - y, color);
            blendPixel(canvas, icx - x, icy - y, color);
        }

        // Swapped octants (+/-y, +/-x)
        if (x !== y) {
            blendPixel(canvas, icx + y, icy + x, color);
            blendPixel(canvas, icx + y, icy - x, color);
            if (y !== 0) {
                blendPixel(canvas, icx - y, icy + x, color);
                blendPixel(canvas, icx - y, icy - x, color);
            }
        }
        y++;
        if (d < 0) {
            d += 2 * y + 1;
        } else {
            x--;
            d += 2 * (y - x) + 1;
        }
    }
}

/**
 * Copy a clipped rectangle from `src` to `dst` at (dx, dy), honoring source alpha.
 * Transparent pixels (alpha === 0) are skipped. Opaque pixels overwrite directly.
 * Translucent pixels blend via `blendColor`.
 *
 * @param {Canvas} dst
 * @param {Canvas} src
 * @param {number} dx - Destination X
 * @param {number} dy - Destination Y
 * @param {number} [sx=0] - Source X
 * @param {number} [sy=0] - Source Y
 * @param {number} [sw=src.width] - Source rectangle width
 * @param {number} [sh=src.height] - Source rectangle height
 */
export function blit(
    dst,
    src,
    dx,
    dy,
    sx = 0,
    sy = 0,
    sw = src.width,
    sh = src.height,
) {
    let destX = Math.floor(dx);
    let destY = Math.floor(dy);
    let srcX = Math.floor(sx);
    let srcY = Math.floor(sy);
    let w = Math.floor(sw);
    let h = Math.floor(sh);

    // Clip against source bounds
    if (srcX < 0) {
        w += srcX;
        destX -= srcX;
        srcX = 0;
    }
    if (srcY < 0) {
        h += srcY;
        destY -= srcY;
        srcY = 0;
    }
    if (src.width < srcX + w) w = src.width - srcX;
    if (src.height < srcY + h) h = src.height - srcY;

    // Clip against destination bounds
    if (destX < 0) {
        w += destX;
        srcX -= destX;
        destX = 0;
    }
    if (destY < 0) {
        h += destY;
        srcY -= destY;
        destY = 0;
    }
    if (dst.width < destX + w) w = dst.width - destX;
    if (dst.height < destY + h) h = dst.height - destY;

    if (w <= 0 || h <= 0) return;

    const srcPixels = src.pixels;
    const dstPixels = dst.pixels;
    const srcW = src.width;
    const dstW = dst.width;

    for (let row = 0; row < h; row++) {
        let sIdx = (srcY + row) * srcW + srcX;
        let dIdx = (destY + row) * dstW + destX;

        for (let col = 0; col < w; col++) {
            const color = srcPixels[sIdx++];
            const sa = (color >>> 24) & 0xff;
            if (sa === 255) {
                dstPixels[dIdx] = color;
            } else if (0 < sa) {
                dstPixels[dIdx] = blendColor(dstPixels[dIdx], color);
            }
            dIdx++;
        }
    }
}

/**
 * Fill a horizontal span of pixels, supporting alpha blending.
 *
 * @param {Canvas} canvas
 * @param {number} rowOffset - py * width
 * @param {number} x0 - Start index (inclusive)
 * @param {number} x1 - End index (inclusive)
 * @param {number} color - Packed RGBA
 */
export function fillSpan(canvas, rowOffset, x0, x1, color) {
    if (x1 < x0) return;
    const sa = (color >>> 24) & 0xff;
    if (sa === 0) return;

    const { pixels } = canvas;
    if (sa === 255) {
        pixels.fill(color, rowOffset + x0, rowOffset + x1 + 1);
    } else {
        const start = rowOffset + x0;
        const end = rowOffset + x1;
        for (let idx = start; idx <= end; idx++) {
            pixels[idx] = blendColor(pixels[idx], color);
        }
    }
}

/**
 * Draw a filled circle scanline by scanline, clipped to the canvas bounds.
 *
 * @param {Canvas} canvas
 * @param {number} cx
 * @param {number} cy
 * @param {number} radius
 * @param {number} color - Packed RGBA
 */
export function fillCircle(canvas, cx, cy, radius, color) {
    if (radius <= 0) return;

    const { width, height, pixels } = canvas;
    if (cx + radius < 0 || cx - radius >= width) return;

    const r2 = radius * radius;
    const minY = Math.max(0, Math.ceil(cy - radius));
    const maxY = Math.min(height - 1, Math.floor(cy + radius));

    for (let py = minY; py <= maxY; py++) {
        const dy = py - cy;
        const rem = r2 - dy * dy;
        if (rem < 0) continue;

        const halfWidth = Math.sqrt(rem);
        const x0 = Math.max(0, Math.ceil(cx - halfWidth));
        const x1 = Math.min(width - 1, Math.floor(cx + halfWidth));

        fillSpan(canvas, py * width, x0, x1, color);
    }
}

/**
 * Draw a filled 2D triangle using scanline spans and pixel-center sampling.
 * Watertight along shared edges (no gaps or double-blended seams) and supports alpha via `fillSpan`.
 *
 * @param {Canvas} canvas
 * @param {number} x0
 * @param {number} y0
 * @param {number} x1
 * @param {number} y1
 * @param {number} x2
 * @param {number} y2
 * @param {number} color - Packed RGBA
 */
export function fillTriangle(canvas, x0, y0, x1, y1, x2, y2, color) {
    if (((color >>> 24) & 0xff) === 0) return;
    if (!Number.isFinite(x0 + y0 + x1 + y1 + x2 + y2)) return;

    // TODO 2: Sort the three vertices top-to-bottom so y0 <= y1 <= y2.
    //         Make sure each swap moves both x and y together.
    if (y1 < y0) {
        // Swap x0, x1 and y0, y1
        [x0, x1] = [x1, x0];
        [y0, y1] = [y1, y0];
    }
    if (y2 < y1) {
        // Swap x1, x2 and y1, y2
        [x1, x2] = [x2, x1];
        [y1, y2] = [y2, y1];
    }
    if (y1 < y0) {
        // Swap x0, x1 and y0, y1
        [x0, x1] = [x1, x0];
        [y0, y1] = [y1, y0];
    }

    // Zero height degenerate triangle.
    if (y2 === y0) return;

    const { width, height } = canvas;

    // Compute the long edge's inverse slope: dx per unit dy from (x0, y0) to (x2, y2).
    const dxLong = (x2 - x0) / (y2 - y0);

    // Top half (y0 -> y1), only if y1 > y0:
    if (y0 < y1) {
        //   - Compute the upper short edge slope from (x0, y0) to (x1, y1).
        const dxTop = (x1 - x0) / (y1 - y0);
        //   - Find clipped scanline range [minY, maxY] for pixel centers in [y0, y1).
        const minY = Math.max(0, Math.ceil(y0 - 0.5));
        const maxY = Math.min(height - 1, Math.ceil(y1 - 0.5) - 1);
        //   - For each scanline py:
        for (let py = minY; py <= maxY; py++) {
            //       * Sample at y = py + 0.5 to get xa (long edge) and xb (top edge).
            //       * Order left/right since the long edge can be on either side.
            //       * Convert to clipped integer pixel bounds [left, right] for centers in [xMin, xMax).
            //       * Call fillSpan(canvas, py * width, left, right, color).
            const dy = py + 0.5 - y0;
            const xa = x0 + dy * dxLong;
            const xb = x0 + dy * dxTop;
            const left = Math.max(0, Math.ceil(Math.min(xa, xb) - 0.5));
            const right = Math.min(
                width - 1,
                Math.ceil(Math.max(xa, xb) - 0.5) - 1,
            );
            fillSpan(canvas, py * width, left, right, color);
        }
    }

    // Bottom half (y1 -> y2), only if y2 > y1:
    if (y1 < y2) {
        //   - Compute the lower short edge slope from (x1, y1) to (x2, y2).
        const dxBot = (x2 - x1) / (y2 - y1);
        const minY = Math.max(0, Math.ceil(y1 - 0.5));
        const maxY = Math.min(height - 1, Math.ceil(y2 - 0.5) - 1);
        //   - Same scanline loop over pixel centers in [y1, y2), stepping
        //     xa from (x0, y0) along the long edge and xb from (x1, y1) along the bottom edge.
        for (let py = minY; py <= maxY; py++) {
            const y = py + 0.5;
            const xa = x0 + (y - y0) * dxLong;
            const xb = x1 + (y - y1) * dxBot;

            const left = Math.max(0, Math.ceil(Math.min(xa, xb) - 0.5));
            const right = Math.min(
                width - 1,
                Math.ceil(Math.max(xa, xb) - 0.5) - 1,
            );
            fillSpan(canvas, py * width, left, right, color);
        }
    }
}

/**
 * Fill a horizontal span with perspective-correct depth testing against `canvas.depth`.
 * Linearly interpolates `1 / z` across [xL, xR) evaluated at pixel centers `px + 0.5`.
 *
 * @param {Canvas} canvas
 * @param {number} py - Integer scanline row
 * @param {number} xa - First edge X intersection
 * @param {number} iza - Reciprocal depth (1 / z) at xa
 * @param {number} xb - Second edge X intersection
 * @param {number} izb - Reciprocal depth (1 / z) at xb
 * @param {number} color - Packed RGBA
 */
function fillSpanDepth(canvas, py, xa, iza, xb, izb, color) {
    const { width, pixels, depth } = canvas;

    let xL = xa;
    let izL = iza;
    let xR = xb;
    let izR = izb;
    if (xL > xR) {
        xL = xb;
        izL = izb;
        xR = xa;
        izR = iza;
    }

    const left = Math.max(0, Math.ceil(xL - 0.5));
    const right = Math.min(width - 1, Math.ceil(xR - 0.5) - 1);
    if (left > right) return;

    const spanW = xR - xL;
    const dizDx = spanW > 1e-9 ? (izR - izL) / spanW : 0;
    // Sub-pixel correction: step from edge xL to the exact center of the first pixel
    let iz = izL + (left + 0.5 - xL) * dizDx;

    const sa = (color >>> 24) & 0xff;
    const rowOffset = py * width;

    if (sa === 255) {
        for (let px = left; px <= right; px++) {
            const pz = 1 / iz;
            const idx = rowOffset + px;
            if (pz < depth[idx]) {
                depth[idx] = pz;
                pixels[idx] = color;
            }
            iz += dizDx;
        }
    } else {
        for (let px = left; px <= right; px++) {
            const pz = 1 / iz;
            const idx = rowOffset + px;
            if (pz < depth[idx]) {
                depth[idx] = pz;
                pixels[idx] = blendColor(pixels[idx], color);
            }
            iz += dizDx;
        }
    }
}

/**
 * Draw a filled 2D triangle with perspective-correct per-pixel Z-buffering against `canvas.depth`.
 * Expects positive camera-space depths (+Z into screen, matching `projectPoint` and `drawSphere`).
 *
 * @param {Canvas} canvas
 * @param {number} x0
 * @param {number} y0
 * @param {number} z0
 * @param {number} x1
 * @param {number} y1
 * @param {number} z1
 * @param {number} x2
 * @param {number} y2
 * @param {number} z2
 * @param {number} color - Packed RGBA
 */
export function fillTriangleDepth(
    canvas,
    x0,
    y0,
    z0,
    x1,
    y1,
    z1,
    x2,
    y2,
    z2,
    color,
) {
    if (((color >>> 24) & 0xff) === 0) return;
    if (!Number.isFinite(x0 + y0 + z0 + x1 + y1 + z1 + x2 + y2 + z2)) return;
    if (z0 <= 0 || z1 <= 0 || z2 <= 0) return;

    // Sort vertices top-to-bottom so y0 <= y1 <= y2, carrying x and z together
    if (y1 < y0) {
        [x0, x1] = [x1, x0];
        [y0, y1] = [y1, y0];
        [z0, z1] = [z1, z0];
    }
    if (y2 < y1) {
        [x1, x2] = [x2, x1];
        [y1, y2] = [y2, y1];
        [z1, z2] = [z2, z1];
    }
    if (y1 < y0) {
        [x0, x1] = [x1, x0];
        [y0, y1] = [y1, y0];
        [z0, z1] = [z1, z0];
    }

    if (y2 === y0) return;

    const { height } = canvas;
    const iz0 = 1 / z0;
    const iz1 = 1 / z1;
    const iz2 = 1 / z2;

    const invDyLong = 1 / (y2 - y0);
    const dxLong = (x2 - x0) * invDyLong;
    const dizLong = (iz2 - iz0) * invDyLong;

    // Top half: y0 -> y1
    if (y1 > y0) {
        const invDyTop = 1 / (y1 - y0);
        const dxTop = (x1 - x0) * invDyTop;
        const dizTop = (iz1 - iz0) * invDyTop;
        const minY = Math.max(0, Math.ceil(y0 - 0.5));
        const maxY = Math.min(height - 1, Math.ceil(y1 - 0.5) - 1);

        for (let py = minY; py <= maxY; py++) {
            const dy = py + 0.5 - y0;
            fillSpanDepth(
                canvas,
                py,
                x0 + dy * dxLong,
                iz0 + dy * dizLong,
                x0 + dy * dxTop,
                iz0 + dy * dizTop,
                color,
            );
        }
    }

    // Bottom half: y1 -> y2
    if (y2 > y1) {
        const invDyBot = 1 / (y2 - y1);
        const dxBot = (x2 - x1) * invDyBot;
        const dizBot = (iz2 - iz1) * invDyBot;
        const minY = Math.max(0, Math.ceil(y1 - 0.5));
        const maxY = Math.min(height - 1, Math.ceil(y2 - 0.5) - 1);

        for (let py = minY; py <= maxY; py++) {
            const y = py + 0.5;
            const dyLong = y - y0;
            const dyBot = y - y1;
            fillSpanDepth(
                canvas,
                py,
                x0 + dyLong * dxLong,
                iz0 + dyLong * dizLong,
                x1 + dyBot * dxBot,
                iz1 + dyBot * dizBot,
                color,
            );
        }
    }
}

/**
 * @typedef {{
 *   depthShade?: number,
 *   cz?: number,
 *   worldRadius?: number,
 *   light?: Light
 * }} SphereOptions
 */

/**
 * Draw a 2D circle shaded as a lit 3D sphere using scanline spans.
 * When `options.cz` is provided, tests and writes per-pixel depth against `canvas.depth`.
 *
 * @param {Canvas} canvas
 * @param {number} cx
 * @param {number} cy
 * @param {number} radius - Projected screen radius in pixels
 * @param {number} baseColor - Packed RGBA
 * @param {SphereOptions} [options={}]
 */
export function drawSphere(canvas, cx, cy, radius, baseColor, options = {}) {
    if (radius <= 0) return;

    const { width, height, pixels, depth } = canvas;
    if (cx + radius < 0 || cx - radius >= width) return;

    const depthShade = options.depthShade ?? 1;
    const cz = options.cz;
    const worldRadius = options.worldRadius ?? 0;
    const useDepth = cz !== undefined;
    const light = options.light ?? (defaultLight ??= createLight());

    const { lx, ly, lz, hx, hy, hz, ambient, diffuse, specular, shininess } =
        light;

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
        const nyLY = ny * ly;
        const nyHY = ny * hy;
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

            const diff = Math.max(0, nx * lx + nyLY + nz * lz);
            const spec = Math.max(0, nx * hx + nyHY + nz * hz) ** shininess;

            const lit = (ambient + diffuse * diff) * depthShade;
            const shine = spec * specular * depthShade;

            const r = Math.min(255, (br * lit + 255 * shine) | 0);
            const g = Math.min(255, (bg * lit + 255 * shine) | 0);
            const b = Math.min(255, (bb * lit + 255 * shine) | 0);

            pixels[idx] = packRGBA(r, g, b, 255);
        }
    }
}

// =============================================================================
// Accumulation & Motion Blur
// =============================================================================

/**
 * @typedef {{
 *   width: number,
 *   height: number,
 *   data: Float32Array,
 *   totalWeight: number
 * }} Accumulator
 */

/**
 * Allocate an RGB accumulation buffer for averaging multiple frames.
 *
 * @param {number} width
 * @param {number} height
 * @returns {Accumulator}
 */
export function createAccumulator(width, height) {
    return {
        width,
        height,
        data: new Float32Array(width * height * 3),
        totalWeight: 0,
    };
}

/**
 * Reset accumulated totals and weight back to zero.
 *
 * @param {Accumulator} acc
 */
export function clearAccumulator(acc) {
    acc.data.fill(0);
    acc.totalWeight = 0;
}

/**
 * Add a canvas's RGB values into the accumulator with an optional weight.
 *
 * @param {Accumulator} acc
 * @param {Canvas} canvas
 * @param {number} [weight=1]
 */
export function accumulate(acc, canvas, weight = 1) {
    const { pixels } = canvas;
    const { data } = acc;

    for (let i = 0; i < pixels.length; i++) {
        const p = pixels[i];
        const j = i * 3;
        data[j] += (p & 0xff) * weight;
        data[j + 1] += ((p >>> 8) & 0xff) * weight;
        data[j + 2] += ((p >>> 16) & 0xff) * weight;
    }

    acc.totalWeight += weight;
}

/**
 * Normalize the accumulated RGB sums and write the averaged result to `target`.
 *
 * @param {Accumulator} acc
 * @param {Canvas} target
 */
export function resolveAccumulator(acc, target) {
    if (acc.totalWeight === 0) return;

    const invWeight = 1 / acc.totalWeight;
    const { data } = acc;
    const { pixels } = target;

    for (let i = 0; i < pixels.length; i++) {
        const j = i * 3;
        pixels[i] = packRGBA(
            (data[j] * invWeight + 0.5) | 0,
            (data[j + 1] * invWeight + 0.5) | 0,
            (data[j + 2] * invWeight + 0.5) | 0,
        );
    }
}

/**
 * @typedef {{ scratch: Canvas, acc: Accumulator }} MotionBlur
 */

/**
 * @typedef {{
 *   samples?: number,
 *   shutter?: number,
 *   filter?: "box" | "tent"
 * }} MotionBlurOptions
 */

/**
 * Allocate reusable scratch and accumulation buffers for motion blur.
 *
 * @param {number} width
 * @param {number} height
 * @returns {MotionBlur}
 */
export function createMotionBlur(width, height) {
    return {
        scratch: createCanvas(width, height),
        acc: createAccumulator(width, height),
    };
}

/**
 * Render a single motion-blurred frame by sampling `drawSubFrame` across a centered shutter window.
 *
 * @param {MotionBlur} blur
 * @param {Canvas} target - Output canvas for the resolved frame
 * @param {number} frame - Base frame index
 * @param {(canvas: Canvas, subFrame: number) => void} drawSubFrame
 * @param {MotionBlurOptions} [options={}]
 */
export function renderMotionBlur(
    blur,
    target,
    frame,
    drawSubFrame,
    options = {},
) {
    const filter = options.filter ?? "box";
    const samples = options.samples ?? 16;
    const shutter = options.shutter ?? (filter === "tent" ? 2.0 : 1.0);

    clearAccumulator(blur.acc);

    for (let s = 0; s < samples; s++) {
        const u = (s + 0.5) / samples;
        const weight = filter === "tent" ? 1 - Math.abs(u * 2 - 1) : 1;
        const subFrame = frame + (u - 0.5) * shutter;

        drawSubFrame(blur.scratch, subFrame);
        accumulate(blur.acc, blur.scratch, weight);
    }

    resolveAccumulator(blur.acc, target);
}
