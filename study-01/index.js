import { exportLoop } from "../lib/export-loop.js";
import { clamp, mapvalue } from "../lib/math.js";
import { packRGBA, palettes } from "../lib/palette.js";

const W = 320;
const H = 200;

const FRAMES = 60; // 2s @ 30fps
const ARMS = 3;

const palette = palettes.cyberpunk();
const frames = [];

for (let frame = 0; frame < FRAMES; frame++) {
    const t = (frame / FRAMES) * Math.PI * 2;

    const shift = Math.round((frame / FRAMES) * 256);
    const frameBuf = Buffer.allocUnsafe(W * H * 4);
    const pixels = new Uint32Array(frameBuf.buffer, frameBuf.byteOffset, W * H);

    // Fixed at the center
    const centerX = W / 2;
    const centerY = H / 2;

    const k = mapvalue(Math.sin(t), -1, 1, 0.1, 0.85);

    for (let y = 0; y < H; y++) {
        const dy = y - centerY;
        const row = y * W;

        for (let x = 0; x < W; x++) {
            const dx = x - centerX;

            // Polar coordinate from center
            const distance = Math.hypot(dx, dy);
            const angle = Math.atan2(dy, dx); // -PI..+PI

            // Twist the rings into a spiral by adding the angle to the phase
            const wave = Math.sin(distance * 0.25 + angle * ARMS - t);

            // Logarithmic spiral
            // const wave = Math.sin(
            //     Math.log(distance - 1) * 8 + angle * ARMS + t,
            // );

            // domain warping
            // const petals = Math.sin(angle * 6 + t) * 10;
            // const wave = Math.sin((distance + petals) * 0.25 - t);

            // Breathe the frequency (dynamic k)
            // const wave = Math.sin(distance * k + angle * ARMS - t);

            // Map -1..+1 to 0..255 grayscale
            const gray = clamp(
                Math.round(mapvalue(wave, -1, 1, 0, 255)),
                0,
                255,
            );
            const colorIndex = Math.round(mapvalue(wave, -1, 1, 0, 255));
            pixels[row + x] = palette[(colorIndex + shift) & 255];
            // pixels[row + x] = palette[gray];
            // pixels[row + x] = packRGBA(gray, gray, gray);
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
