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

            tex[y * size + x] = Math.round(((val + 4) / 8) * 255) & 0xff;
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
                // Deterministic per-brick variation + simple top-edge highlight
                const hash = ((row * 73 + col * 151) ^ (row * 31)) & 31;
                const bevel = ly < mortar + 3 || lx < mortar + 3 ? 32 : 0;
                tex[y * size + x] = Math.min(255, 110 + hash + bevel);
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
