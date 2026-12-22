import { spawn } from "node:child_process";
import sharp from "sharp";

const W = 320;
const H = 200;
const FRAMES = 60;
const FPS = 30;
const DELAY_MS = Math.round(1000 / FPS);

const rawFrames = [];

for (let f = 0; f < FRAMES; f++) {
    const t = (f / FRAMES) * Math.PI * 2; // Seamless loop phase
    const frameBuf = Buffer.allocUnsafe(W * H * 4);
    const pixels = new Uint32Array(frameBuf.buffer); // Little-endian ABGR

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

const stackedFrames = Buffer.concat(rawFrames);

// 1. Export animated WebP (for Discord, Slack, Mastodon, GitHub, etc.)
await sharp(stackedFrames, {
    raw: {
        width: W,
        height: H * FRAMES,
        channels: 4,
        pageHeight: H,
    },
})
    .webp({ delay: DELAY_MS, loop: 0, quality: 85 })
    .toFile("plasma.webp");

// 2. Export X-compatible H.264 MP4 (scaled 2x with crisp nearest-neighbor pixels)
await new Promise((resolve, reject) => {
    const ffmpeg = spawn(
        "ffmpeg",
        [
            "-y",
            "-f",
            "rawvideo",
            "-pix_fmt",
            "rgba",
            "-s",
            `${W}x${H}`,
            "-r",
            `${FPS}`,
            "-i",
            "pipe:0",
            "-vf",
            `scale=${W * 2}:${H * 2}:flags=neighbor`,
            "-c:v",
            "libx264",
            "-pix_fmt",
            "yuv420p",
            "-crf",
            "18",
            "-movflags",
            "+faststart",
            "plasma.mp4",
        ],
        { stdio: ["pipe", "ignore", "inherit"] },
    );

    ffmpeg.on("error", reject);
    ffmpeg.on("close", (code) => {
        if (code === 0) resolve();
        else reject(new Error(`ffmpeg exited with code ${code}`));
    });

    ffmpeg.stdin.end(stackedFrames);
});
