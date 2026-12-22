import { exportLoop } from "../lib/export-loop.js";
import { packRGBA } from "../lib/palette.js";

const W = 320;
const H = 200;

const FRAMES = 60; // 2s @ 30fps

const frames = [];

for (let frame = 0; frame < FRAMES; frame++) {
    const t = (frame / FRAMES) * Math.PI * 2;
    const frameBuf = Buffer.allocUnsafe(W * H * 4);
    const pixels = new Uint32Array(frameBuf.buffer, frameBuf.byteOffset, W * H);

    const centerX = W / 2;
    const centerY = H / 2;

    for (let y = 0; y < H; y++) {
        const diffY = y - centerY;
        const row = y * W;

        for (let x = 0; x < W; x++) {
            const diffX = x - centerX;

            // Distance from center
            const distance = Math.hypot(diffX, diffY);

            // Turn distance into a -1..+1 wave moving outward.
            const wave = Math.sin(distance * 0.25 - t);

            // Map -1..+1 to 0..255 grayscale
            const gray = Math.round((wave * 0.5 + 0.5) * 255);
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
