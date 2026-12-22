import { exportLoop } from "../lib/export-loop.js";
import { clamp, mapvalue } from "../lib/math.js";
import { packRGBA } from "../lib/palette.js";

const W = 320;
const H = 200;

const FRAMES = 60; // 2s @ 30fps

const frames = [];

for (let frame = 0; frame < FRAMES; frame++) {
    const t = (frame / FRAMES) * Math.PI * 2;
    const frameBuf = Buffer.allocUnsafe(W * H * 4);
    const pixels = new Uint32Array(frameBuf.buffer, frameBuf.byteOffset, W * H);

    // Source 1: Fixed at the center
    const centerX = W / 2;
    const centerY = H / 2;

    // Source 2: orbits around the center once per loop
    const centerX2 = W / 2 + Math.cos(t) * 60;
    const centerY2 = W / 2 + Math.sin(t) * 60;

    for (let y = 0; y < H; y++) {
        const diffY = y - centerY;
        const diffY2 = y - centerY2;
        const row = y * W;

        for (let x = 0; x < W; x++) {
            const diffX = x - centerX;
            const diffX2 = x - centerX2;

            // Distance from center
            const distance = Math.hypot(diffX, diffY);
            const distance2 = Math.hypot(diffX2, diffY2);

            // Two independent -1..+1 waves, averaged to stay in -1..+1
            const wave1 = Math.sin(distance * 0.25 - t);
            const wave2 = Math.sin(distance2 * 0.25 - t);
            const wave = (wave1 + wave2) * 0.5;

            // Map -1..+1 to 0..255 grayscale
            const gray = clamp(
                Math.round(mapvalue(wave, -1, 1, 0, 255)),
                0,
                255,
            );
            pixels[row + x] = packRGBA(gray, gray, gray);
        }
    }
    frames.push(frameBuf);
}

await exportLoop({
    frames,
    width: W,
    height: H,
    fps: 30,
    outBase: "study-01",
});
