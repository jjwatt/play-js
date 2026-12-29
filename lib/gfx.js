// =============================================================================
// Math
// =============================================================================

/**  @typedef {[number, number, number]} Vec3 */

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

/**  @typedef {{ width: number, height: number, buffer: Buffer, pixels: Uint32Array, depth: Float32Array }} Canvas */

/**  Create a canvas object and return it.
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

/**  Fill canvas with color.
 *
 * @param {Canvas} canvas
 * @param {number} color
 */
export function fill(canvas, color) {
    canvas.pixels.fill(color);
}

/**  Fill rect with color.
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
        const row = rowY * width;
        pixels.fill(color, row + x1, row + x2);
    }
}

/**  Draw a single pixel at x, y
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

    if (!(0 <= px && px < width && 0 <= py && py < height)) return;
    pixels[py * width + px] = color;
}

/**  Draw a line between (x1, y1) and (x2, y2) using Bresenham's Line Algorithm
 *
 * @param {Canvas} canvas
 * @param {number} x1
 * @param {number} y1
 * @param {number} x2
 * @param {number} y2
 * @param {number} color
 */
export function drawLine(canvas, x1, y1, x2, y2, color) {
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
    let px2 = Math.floor(x2);
    let py2 = Math.floor(y2);

    const dx = Math.abs(px2 - px1);
    const dy = Math.abs(py2 - py1);
    const sx = px1 < px2 ? 1 : -1;
    const sy = py1 < py2 ? 1 : -1;

    // Initialize the combined error term (err)
    let err = dx - dy;

    while (true) {
        setPixel(canvas, px1, py1, color);
        // Stop once the current point reaches the end point
        if (px1 === px2 && py1 === py2) return;
        // Snapshot 2 * err so both checks below read the same value
        const e2 = 2 * err;
        // If horizontal step is due, adjust err and advance x
        if (-dy < e2) {
            err -= dy;
            px1 += sx;
        }
        // If vertical step is due, adjust err and advance y
        if (e2 < dx) {
            err += dx;
            py1 += sy;
        }
    }
}

/**
 * Alpha-blend a packed RGBA source color over a destination pixel
 *
 * @param {number} dst - Existing camera pixel (packed RGBA)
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
 * Blend a semi-transparent color over the entire canvas (useful for motion trails).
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
 * Normalize the accumulated RGB sums and write the averaged result to `target`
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
 * Render a single motion-blurred frame by sampling drawSubFrame across a centered shutter window.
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

/**
 * Translate a 3D point forward along Z and project it onto 2D screen space.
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
 * Draw a filled circle clipped to the canvas bounds.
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
    if (cx + radius < 0 || width <= cx - radius) return;
    const r2 = radius * radius;

    const minY = Math.max(0, Math.ceil(cy - radius));
    const maxY = Math.min(height - 1, Math.ceil(cy + radius));

    for (let py = minY; py <= maxY; py++) {
        const dy = py - cy;
        const rem = r2 - dy * dy;
        if (rem < 0) continue;

        const halfWidth = Math.sqrt(rem);
        const x0 = Math.max(0, Math.ceil(cx - halfWidth));
        const x1 = Math.min(width - 1, Math.floor(cx + halfWidth));

        if (x0 <= x1) {
            const rowOffset = py * width;
            pixels.fill(color, rowOffset + x0, rowOffset + x1 + 1);
        }
    }
}
