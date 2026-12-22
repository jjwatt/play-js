import { exportLoop } from "../lib/export-loop.js";
import { packRGBA, palettes } from "../lib/palette.js";
import { bakeTexture } from "../lib/texture.js";

const W = 320;
const H = 200;
const FRAMES = 240;
const FPS = 60;
const TEX_SIZE = 256;
const TEX_MASK = TEX_SIZE - 1;
const TILE_PERIOD = 64; // Texture repeats every 64px in both U and V

const FOG_R = 8;
const FOG_G = 2;
const FOG_B = 24;

// Finer 4x-tiling XOR pattern avoids giant half-screen black/cyan strobing
const rawTex = new Uint8Array(TEX_SIZE * TEX_SIZE);
for (let y = 0; y < TEX_SIZE; y++) {
    for (let x = 0; x < TEX_SIZE; x++) {
        rawTex[y * TEX_SIZE + x] = ((x ^ y) << 2) & 0xff;
    }
}
const texture = bakeTexture(rawTex, palettes.cyberpunk());

/**
 * Bilinearly samples a 256x256 packed RGBA texture and blends toward cyberpunk fog.
 *
 * @param {number} u
 * @param {number} v
 * @param {number} visibility
 * @returns {number}
 */
function sampleBilinearFog(u, v, visibility) {
    const iu = Math.floor(u);
    const iv = Math.floor(v);
    const fu = u - iu;
    const fv = v - iv;

    const u0 = iu & TEX_MASK;
    const u1 = (iu + 1) & TEX_MASK;
    const v0 = (iv & TEX_MASK) << 8;
    const v1 = ((iv + 1) & TEX_MASK) << 8;

    const c00 = texture[v0 | u0];
    const c10 = texture[v0 | u1];
    const c01 = texture[v1 | u0];
    const c11 = texture[v1 | u1];

    const w00 = (1 - fu) * (1 - fv);
    const w10 = fu * (1 - fv);
    const w01 = (1 - fu) * fv;
    const w11 = fu * fv;

    const r =
        (c00 & 0xff) * w00 +
        (c10 & 0xff) * w10 +
        (c01 & 0xff) * w01 +
        (c11 & 0xff) * w11;
    const g =
        ((c00 >>> 8) & 0xff) * w00 +
        ((c10 >>> 8) & 0xff) * w10 +
        ((c01 >>> 8) & 0xff) * w01 +
        ((c11 >>> 8) & 0xff) * w11;
    const b =
        ((c00 >>> 16) & 0xff) * w00 +
        ((c10 >>> 16) & 0xff) * w10 +
        ((c01 >>> 16) & 0xff) * w01 +
        ((c11 >>> 16) & 0xff) * w11;

    const inv = 1 - visibility;
    return packRGBA(
        Math.round(r * visibility + FOG_R * inv),
        Math.round(g * visibility + FOG_G * inv),
        Math.round(b * visibility + FOG_B * inv),
    );
}

const frames = [];

for (let f = 0; f < FRAMES; f++) {
    const progress = f / FRAMES;
    const t = progress * Math.PI * 2;

    // Slow, steady cruise forward (1 tile period per 2.5s loop) + subtle sway
    const moveDepth = progress * TILE_PERIOD;
    const moveAngle = Math.sin(t) * 8;

    // Gentle camera drift instead of a wide whip-around
    const cx = W * 0.5 + Math.cos(t) * 14;
    const cy = H * 0.5 + Math.sin(t) * 9;

    const frameBuf = Buffer.allocUnsafe(W * H * 4);
    const pixels = new Uint32Array(frameBuf.buffer, frameBuf.byteOffset, W * H);

    for (let y = 0; y < H; y++) {
        const dy = y - cy;
        const outRow = y * W;

        for (let x = 0; x < W; x++) {
            const dx = x - cx;
            const dist = Math.hypot(dx, dy);

            const u =
                ((Math.atan2(dy, dx) / Math.PI) * 0.5 + 0.5) * TEX_SIZE +
                moveAngle;
            const v = (24 * TEX_SIZE) / Math.max(dist, 1) + moveDepth;

            const fog = Math.min(1, dist / 100);
            pixels[outRow + x] = sampleBilinearFog(u, v, fog * fog);
        }
    }

    frames.push(frameBuf);
}

await exportLoop({
    frames,
    width: W,
    height: H,
    fps: FPS,
    outBase: "tunnel",
    profile: "libwebp",
});
