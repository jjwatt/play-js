import { createCanvas, fillRect } from "./gfx.js";

/** @import { Canvas } from "./gfx.js" */

/**
 * Color specification for text: either a single packed RGBA value
 * or a function mapping (scanlineRow, totalPixelHeight) -> packed RGBA.
 *
 * @typedef {number | ((row: number, height: number) => number)} TextColor
 */

/**
 * @typedef {object} TextOptions
 * @property {number} [scale=1] - Integer pixel scale per glyph bit
 * @property {number} [spacing=0] - Extra pixels between characters (after scaling)
 * @property {number} [shadowColor=0] - Optional packed RGBA drop shadow (0 = disabled)
 * @property {number} [shadowX] - Horizontal shadow offset in pixels
 * @property {number} [shadowY] - Vertical shadow offset in pixels
 * @property {number} [outlineColor=0] - Optional packed RGBA outline (0 = disable)
 * @property {number} [outlineWidth=1] - Outline thickness in pixels
 */

export const GLYPH_SIZE = 8;

/**
 * Compact 8x8 bold arcade bitmap font (7x7 active pixels inside an 8x8 cell).
 * Each byte is one row, bit 7 = leftmost pixel.
 *
 * @type {Record<string, number[]>}
 */
export const FONT_8X8 = {
    " ": [0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00],
    "!": [0x30, 0x30, 0x30, 0x30, 0x30, 0x00, 0x30, 0x00],
    "'": [0x30, 0x30, 0x60, 0x00, 0x00, 0x00, 0x00, 0x00],
    "*": [0x00, 0x6c, 0x38, 0xfe, 0x38, 0x6c, 0x00, 0x00],
    "+": [0x00, 0x30, 0x30, 0xfc, 0x30, 0x30, 0x00, 0x00],
    ",": [0x00, 0x00, 0x00, 0x00, 0x00, 0x30, 0x30, 0x60],
    "-": [0x00, 0x00, 0x00, 0xfc, 0x00, 0x00, 0x00, 0x00],
    ".": [0x00, 0x00, 0x00, 0x00, 0x00, 0x30, 0x30, 0x00],
    "/": [0x06, 0x0c, 0x18, 0x30, 0x60, 0xc0, 0x80, 0x00],
    ":": [0x00, 0x30, 0x30, 0x00, 0x00, 0x30, 0x30, 0x00],
    "?": [0x7c, 0xc6, 0x0c, 0x18, 0x18, 0x00, 0x18, 0x00],

    0: [0x7c, 0xc6, 0xce, 0xd6, 0xe6, 0xc6, 0x7c, 0x00],
    1: [0x30, 0x70, 0x30, 0x30, 0x30, 0x30, 0xfc, 0x00],
    2: [0x7c, 0xc6, 0x06, 0x3c, 0x60, 0xc0, 0xfe, 0x00],
    3: [0x7c, 0xc6, 0x06, 0x3c, 0x06, 0xc6, 0x7c, 0x00],
    4: [0x0c, 0x1c, 0x3c, 0x6c, 0xfe, 0x0c, 0x0c, 0x00],
    5: [0xfe, 0xc0, 0xfc, 0x06, 0x06, 0xc6, 0x7c, 0x00],
    6: [0x7c, 0xc0, 0xfc, 0xc6, 0xc6, 0xc6, 0x7c, 0x00],
    7: [0xfe, 0x06, 0x0c, 0x18, 0x30, 0x30, 0x30, 0x00],
    8: [0x7c, 0xc6, 0xc6, 0x7c, 0xc6, 0xc6, 0x7c, 0x00],
    9: [0x7c, 0xc6, 0xc6, 0x7e, 0x06, 0x0c, 0x78, 0x00],

    A: [0x38, 0x6c, 0xc6, 0xc6, 0xfe, 0xc6, 0xc6, 0x00],
    B: [0xfc, 0xc6, 0xc6, 0xfc, 0xc6, 0xc6, 0xfc, 0x00],
    C: [0x7c, 0xc6, 0xc0, 0xc0, 0xc0, 0xc6, 0x7c, 0x00],
    D: [0xf8, 0xcc, 0xc6, 0xc6, 0xc6, 0xcc, 0xf8, 0x00],
    E: [0xfe, 0xc0, 0xc0, 0xfc, 0xc0, 0xc0, 0xfe, 0x00],
    F: [0xfe, 0xc0, 0xc0, 0xfc, 0xc0, 0xc0, 0xc0, 0x00],
    G: [0x7c, 0xc6, 0xc0, 0xde, 0xc6, 0xc6, 0x7e, 0x00],
    H: [0xc6, 0xc6, 0xc6, 0xfe, 0xc6, 0xc6, 0xc6, 0x00],
    I: [0xfc, 0x30, 0x30, 0x30, 0x30, 0x30, 0xfc, 0x00],
    J: [0x3e, 0x0c, 0x0c, 0x0c, 0xcc, 0xcc, 0x78, 0x00],
    K: [0xc6, 0xcc, 0xd8, 0xf0, 0xd8, 0xcc, 0xc6, 0x00],
    L: [0xc0, 0xc0, 0xc0, 0xc0, 0xc0, 0xc0, 0xfe, 0x00],
    M: [0xc6, 0xee, 0xfe, 0xd6, 0xc6, 0xc6, 0xc6, 0x00],
    N: [0xc6, 0xe6, 0xf6, 0xde, 0xce, 0xc6, 0xc6, 0x00],
    O: [0x7c, 0xc6, 0xc6, 0xc6, 0xc6, 0xc6, 0x7c, 0x00],
    P: [0xfc, 0xc6, 0xc6, 0xfc, 0xc0, 0xc0, 0xc0, 0x00],
    Q: [0x7c, 0xc6, 0xc6, 0xc6, 0xde, 0xcc, 0x76, 0x00],
    R: [0xfc, 0xc6, 0xc6, 0xfc, 0xd8, 0xcc, 0xc6, 0x00],
    S: [0x7c, 0xc6, 0xc0, 0x7c, 0x06, 0xc6, 0x7c, 0x00],
    T: [0xfc, 0x30, 0x30, 0x30, 0x30, 0x30, 0x30, 0x00],
    U: [0xc6, 0xc6, 0xc6, 0xc6, 0xc6, 0xc6, 0x7c, 0x00],
    V: [0xc6, 0xc6, 0xc6, 0xc6, 0x6c, 0x38, 0x10, 0x00],
    W: [0xc6, 0xc6, 0xc6, 0xd6, 0xfe, 0xee, 0xc6, 0x00],
    X: [0xc6, 0xc6, 0x6c, 0x38, 0x6c, 0xc6, 0xc6, 0x00],
    Y: [0xcc, 0xcc, 0x78, 0x30, 0x30, 0x30, 0x30, 0x00],
    Z: [0xfe, 0x06, 0x0c, 0x38, 0x60, 0xc0, 0xfe, 0x00],
};

/**
 * Measure the pixel width and height of a single-line string (excluding shadow).
 *
 * @param {string} text
 * @param {{ scale?: number, spacing?: number }} [options]
 * @returns {{ width: number, height: number }}
 */
export function measureText(text, { scale = 1, spacing = 0 } = {}) {
    const s = Math.max(1, Math.floor(scale));
    if (text.length === 0) return { width: 0, height: GLYPH_SIZE * s };

    const advance = GLYPH_SIZE * s + spacing;
    return {
        width: text.length * advance - spacing,
        height: GLYPH_SIZE * s,
    };
}

/**
 * Render a single-line string onto `canvas` at (x, y).
 * Lowercase letters are automatically uppercased to match `FONT_8X8`.
 *
 * @param {Canvas} canvas
 * @param {string} text
 * @param {number} x
 * @param {number} y
 * @param {TextColor} color
 * @param {TextOptions} [options]
 */
export function drawText(canvas, text, x, y, color, options = {}) {
    const scale = Math.max(1, Math.floor(options.scale ?? 1));
    const spacing = options.spacing ?? 0;
    const shadowColor = options.shadowColor ?? 0;

    // Optional drop-shadow pass first
    if (((shadowColor >>> 24) & 0xff) > 0) {
        const sx = options.shadowX ?? Math.max(1, Math.floor(scale / 2));
        const sy = options.shadowY ?? Math.max(1, Math.floor(scale / 2));
        drawText(canvas, text, x + sx, y + sy, shadowColor, {
            scale,
            spacing,
        });
    }

    const outlineColor = options.outlineColor ?? 0;

    if (((outlineColor >>> 24) & 0xff) > 0) {
        const w = Math.max(1, Math.floor(options.outlineWidth ?? 1));
        for (let oy = -w; oy <= w; oy++) {
            for (let ox = -w; ox <= w; ox++) {
                if (oy === 0 && ox === 0) continue;
                drawText(canvas, text, x + ox, y + oy, outlineColor, {
                    scale,
                    spacing,
                });
            }
        }
    }

    const upper = text.toUpperCase();
    const advance = GLYPH_SIZE * scale + spacing;
    const totalH = GLYPH_SIZE * scale;
    const isRowFn = typeof color === "function";
    const baseX = Math.floor(x);
    const baseY = Math.floor(y);

    for (let i = 0; i < upper.length; i++) {
        const glyph = FONT_8X8[upper[i]] ?? FONT_8X8[" "];
        const charX = baseX + i * advance;

        for (let gy = 0; gy < GLYPH_SIZE; gy++) {
            const rowBits = glyph[gy];
            if (rowBits === 0) continue;

            if (isRowFn) {
                for (let sy = 0; sy < scale; sy++) {
                    const localY = gy * scale + sy;
                    const rowColor = color(localY, totalH);
                    for (let gx = 0; gx < GLYPH_SIZE; gx++) {
                        if ((rowBits & (0x80 >>> gx)) !== 0) {
                            fillRect(
                                canvas,
                                charX + gx * scale,
                                baseY + localY,
                                scale,
                                1,
                                rowColor,
                            );
                        }
                    }
                }
            } else {
                for (let gx = 0; gx < GLYPH_SIZE; gx++) {
                    if ((rowBits & (0x80 >>> gx)) !== 0) {
                        fillRect(
                            canvas,
                            charX + gx * scale,
                            baseY + gy * scale,
                            scale,
                            scale,
                            color,
                        );
                    }
                }
            }
        }
    }
}

/**
 * Pre-render text onto a tightly sized transparent offscreen Canvas,
 * ready to be blitted whole (banner) or sliced column-by-column (sine scroller).
 *
 * @param {string} text
 * @param {TextColor} color
 * @param {TextOptions} [options]
 * @returns {Canvas}
 */
export function createTextCanvas(text, color, options = {}) {
    const scale = Math.max(1, Math.floor(options.scale ?? 1));
    const spacing = options.spacing ?? 0;
    const hasShadow = (((options.shadowColor ?? 0) >>> 24) & 0xff) > 0;
    const shadowX = hasShadow
        ? Math.max(0, options.shadowX ?? Math.max(1, Math.floor(scale / 2)))
        : 0;
    const shadowY = hasShadow
        ? Math.max(0, options.shadowY ?? Math.max(1, Math.floor(scale / 2)))
        : 0;

    // Measure how far the outline sticks out (all 4 sides)
    const hasOutline = (((options.outlineColor ?? 0) >>> 24) & 0xff) > 0;
    const outline = hasOutline
        ? Math.max(1, Math.floor(options.outlineWidth ?? 1))
        : 0;

    // Combine into 4 margins
    const padLeft = outline;
    const padTop = outline;
    const padRight = Math.max(outline, shadowX);
    const padBottom = Math.max(outline, shadowY);

    const { width, height } = measureText(text, { scale, spacing });
    const sprite = createCanvas(
        Math.max(1, padLeft + width + padRight),
        padTop + height + padBottom,
    );

    // Draw shifted by (padLeft, padTop) so top/left outline stays inside the canvas
    drawText(sprite, text, padLeft, padTop, color, options);
    return sprite;
}
