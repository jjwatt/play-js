import { spawn } from "node:child_process";
import { mkdir } from "node:fs/promises";
import { join, resolve } from "node:path";
import sharp from "sharp";

const OUT_DIR = resolve(import.meta.dirname, "..", "out");

/**
 * Exports an array of raw RGBA frame buffers to both an animated WebP and an X-ready MP4
 * inside the repository's root `out/` directory.
 *
 * @param {object} opts
 * @param {Buffer[]} opts.frames - Array of raw RGBA Buffers (each W * H * 4 bytes)
 * @param {number} opts.width - Frame width in pixels
 * @param {number} opts.height - Frame height in pixels
 * @param {number} [opts.fps=30] - Playback frame rate
 * @param {string} [opts.outBase='demo'] - Output filename prefix (produces out/<outBase>.webp and out/<outBase>.mp4)
 * @param {number} [opts.mp4Scale=2] - Integer nearest-neighbor scale factor for MP4 output
 * @param {number} [opts.webpQuality=85] - WebP quality (1-100)
 */
export async function exportLoop({
    frames,
    width,
    height,
    fps = 30,
    outBase = "demo",
    mp4Scale = 2,
    webpQuality = 85,
}) {
    await mkdir(OUT_DIR, { recursive: true });

    const outPath = join(OUT_DIR, outBase);
    const stackedFrames = Buffer.concat(frames);
    const delayMs = Math.round(1000 / fps);

    const webpPromise = sharp(stackedFrames, {
        raw: {
            width,
            height: height * frames.length,
            channels: 4,
            pageHeight: height,
        },
    })
        .webp({ delay: delayMs, loop: 0, quality: webpQuality })
        .toFile(`${outPath}.webp`);

    const mp4Promise = new Promise((resolvePromise, reject) => {
        const ffmpeg = spawn(
            "ffmpeg",
            [
                "-y",
                "-f",
                "rawvideo",
                "-pix_fmt",
                "rgba",
                "-s",
                `${width}x${height}`,
                "-r",
                `${fps}`,
                "-i",
                "pipe:0",
                "-vf",
                `scale=${width * mp4Scale}:${height * mp4Scale}:flags=neighbor`,
                "-c:v",
                "libx264",
                "-pix_fmt",
                "yuv420p",
                "-crf",
                "18",
                "-movflags",
                "+faststart",
                `${outPath}.mp4`,
            ],
            { stdio: ["pipe", "ignore", "inherit"] },
        );

        ffmpeg.on("error", reject);
        ffmpeg.on("close", (code) => {
            if (code === 0) resolvePromise();
            else reject(new Error(`ffmpeg exited with code ${code}`));
        });

        ffmpeg.stdin.end(stackedFrames);
    });

    await Promise.all([webpPromise, mp4Promise]);
}
