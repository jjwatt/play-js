import sharp from "sharp";
import { exportLoop } from "../lib/export-loop.js";
import { palettes } from "../lib/palette.js";

const W = 320;
const H = 200;
const FRAMES = 60;

const palette = palettes.rainbow();
const frames = [];

for (let f = 0; f < FRAMES; f++) {
    const t = (f / FRAMES) * Math.PI * 2;
    const frameBuf = Buffer.allocUnsafe(W * H * 4);
    const pixels = new Uint32Array(frameBuf.buffer);

    for (let y = 0; y < H; y++) {
        const sinY = Math.sin(y * 0.05 + t);
        const rowOffset = y * W;

        for (let x = 0; x < W; x++) {
            const v =
                Math.sin(x * 0.04 + t) + sinY + Math.sin((x + y) * 0.03 + t);

            pixels[rowOffset + x] = palette[Math.floor(v * 128) & 255];
        }
    }

    frames.push(frameBuf);
}

await exportLoop({
    sharp,
    frames,
    width: W,
    height: H,
    fps: 30,
    outBase: "plasma2",
});
