import sharp from "sharp";

const W = 320;
const H = 200;
const FRAMES = 60;

const rawFrames = [];

for (let f = 0; f < FRAMES; f++) {
    const t = (f / FRAMES) * Math.PI * 2;
    const frameBuf = Buffer.allocUnsafe(W * H * 4);
    const pixels = new Uint32Array(frameBuf.buffer);

    for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
            const v =
                Math.sin(x * 0.04 + t) +
                Math.sin(y * 0.05 + t) +
                Math.sin((x + y) * 0.03 + t);

            const r = Math.floor(128 + 127 * Math.sin(v * Math.PI));
            const g = Math.floor(128 + 127 * Math.sin(v * Math.PI + 2));
            const b = Math.floor(128 + 127 * Math.sin(v * Math.PI + 4));

            pixels[y * W + x] = (255 << 24) | (b << 16) | (g << 8) | r;
        }
    }

    rawFrames.push(frameBuf);
}

await sharp(Buffer.concat(rawFrames), {
    raw: {
        width: W,
        height: H * FRAMES,
        channels: 4,
        pageHeight: H,
    },
})
    .webp({ delay: 33, loop: 0, quality: 85 })
    .toFile("demo.webp");
