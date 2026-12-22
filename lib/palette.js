/**
 * @typedef {[number, number, number]} Vec3
 * @typedef {{ pos: number, color: Vec3 }} ColorStop
 */

/**
 * Packs 8-bit RGBA channels into a single little-endian Uint32 pixel value.
 *
 * @param {number} r - Red (0-255)
 * @param {number} g - Green (0-255)
 * @param {number} b - Blue (0-255)
 * @param {number} [a=255] - Alpha (0-255)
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
 * Clamps a normalized [0, 1] channel value and converts it to 0-255.
 *
 * @param {number} v
 * @returns {number}
 */
function toByte(v) {
    return Math.max(0, Math.min(255, Math.round(v * 255)));
}

/**
 * Generates a procedural cosine palette: color(t) = a + b * cos(2π * (c * t + d)).
 * Use integer values in `c` for seamless 0..255 wrap-around palette cycling.
 *
 * @param {Vec3} a - Bias (DC offset) per RGB channel
 * @param {Vec3} b - Amplitude per RGB channel
 * @param {Vec3} c - Frequency per RGB channel
 * @param {Vec3} d - Phase offset per RGB channel
 * @param {number} [size=256]
 * @returns {Uint32Array}
 */
export function cosinePalette(a, b, c, d, size = 256) {
    const pal = new Uint32Array(size);
    const tau = Math.PI * 2;

    for (let i = 0; i < size; i++) {
        const t = i / size;
        const r = toByte(a[0] + b[0] * Math.cos(tau * (c[0] * t + d[0])));
        const g = toByte(a[1] + b[1] * Math.cos(tau * (c[1] * t + d[1])));
        const bl = toByte(a[2] + b[2] * Math.cos(tau * (c[2] * t + d[2])));
        pal[i] = packRGBA(r, g, bl);
    }

    return pal;
}

/**
 * Generates a palette by linearly interpolating between RGB color stops.
 *
 * @param {ColorStop[]} stops - Stops with `pos` in [0, 1] and `color` as [r, g, b] (0-255)
 * @param {number} [size=256]
 * @returns {Uint32Array}
 */
export function gradientPalette(stops, size = 256) {
    const sorted = [...stops].sort((x, y) => x.pos - y.pos);
    const pal = new Uint32Array(size);

    for (let i = 0; i < size; i++) {
        const t = size > 1 ? i / (size - 1) : 0;

        let left = sorted[0];
        let right = sorted[sorted.length - 1];

        for (let s = 0; s < sorted.length - 1; s++) {
            if (t >= sorted[s].pos && t <= sorted[s + 1].pos) {
                left = sorted[s];
                right = sorted[s + 1];
                break;
            }
        }

        const span = right.pos - left.pos;
        const f =
            span > 0 ? Math.max(0, Math.min(1, (t - left.pos) / span)) : 0;

        const r = Math.round(
            left.color[0] + (right.color[0] - left.color[0]) * f,
        );
        const g = Math.round(
            left.color[1] + (right.color[1] - left.color[1]) * f,
        );
        const b = Math.round(
            left.color[2] + (right.color[2] - left.color[2]) * f,
        );

        pal[i] = packRGBA(r, g, b);
    }

    return pal;
}

/**
 * Scales the RGB brightness of a packed little-endian RGBA pixel while preserving alpha.
 *
 * @param {number} rgba - Packed Uint32 RGBA pixel
 * @param {number} factor - Brightness multiplier (0 = black, 1 = unchanged, >1 = brighten)
 * @returns {number}
 */
export function shadeColor(rgba, factor) {
    const a = rgba & 0xff000000;
    const r = Math.min(255, Math.max(0, Math.round((rgba & 0xff) * factor)));
    const g = Math.min(
        255,
        Math.max(0, Math.round(((rgba >>> 8) & 0xff) * factor)),
    );
    const b = Math.min(
        255,
        Math.max(0, Math.round(((rgba >>> 16) & 0xff) * factor)),
    );
    return (a | (b << 16) | (g << 8) | r) >>> 0;
}

/**
 * Ready-to-use 256-color demoscene palette factories.
 */
export const palettes = {
    /** Seamless full-spectrum rainbow (great for plasma and rotozoomers). */
    rainbow: () =>
        cosinePalette(
            [0.5, 0.5, 0.5],
            [0.5, 0.5, 0.5],
            [1, 1, 1],
            [0.0, 0.33, 0.67],
        ),

    /** Neon magenta-cyan-purple synthwave ramp. */
    cyber: () =>
        cosinePalette(
            [0.5, 0.5, 0.5],
            [0.5, 0.5, 0.5],
            [1, 1, 1],
            [0.8, 0.9, 0.3],
        ),
    /** High-contrast dark-indigo, hot-magenta, and electric-cyan cyberpunk ramp. */
    cyberpunk: () =>
        gradientPalette([
            { pos: 0.0, color: [6, 2, 20] }, // void indigo
            { pos: 0.28, color: [24, 6, 56] }, // deep purple shadow
            { pos: 0.52, color: [255, 0, 128] }, // hot magenta
            { pos: 0.72, color: [0, 240, 255] }, // electric cyan
            { pos: 0.82, color: [230, 250, 255] }, // specular neon core
            { pos: 0.9, color: [64, 12, 112] }, // violet falloff
            { pos: 1.0, color: [6, 2, 20] }, // seamless wrap
        ]),

    /** Classic VGA fire ramp (black -> red -> orange -> yellow -> white). */
    fire: () =>
        gradientPalette([
            { pos: 0.0, color: [0, 0, 0] },
            { pos: 0.25, color: [128, 0, 0] },
            { pos: 0.55, color: [255, 96, 0] },
            { pos: 0.85, color: [255, 224, 64] },
            { pos: 1.0, color: [255, 255, 255] },
        ]),

    /** Metallic Amiga copper bar ramp (dark -> bronze -> specular highlight -> dark). */
    copper: () =>
        gradientPalette([
            { pos: 0.0, color: [24, 8, 4] },
            { pos: 0.35, color: [184, 72, 24] },
            { pos: 0.5, color: [255, 232, 192] },
            { pos: 0.65, color: [184, 72, 24] },
            { pos: 1.0, color: [24, 8, 4] },
        ]),
};
