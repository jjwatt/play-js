import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdir } from "node:fs/promises";
import { join, resolve } from "node:path";
import sharp from "sharp";

const OUT_DIR = resolve(import.meta.dirname, "..", "out");
export const SHARP_MAX_HEIGHT = 16_383;

/**  @import { Canvas } from "./gfx.js" */

/**
 * @typedef {'sharp' | 'libwebp'} ExportProfile
 */

/**
 * Pipes raw RGBA frame buffers into an ffmpeg process with backpressure handling.
 *
 * @param {string[]} args
 * @param {Buffer[]} frames
 * @returns {Promise<void>}
 */
function runFfmpeg(args, frames) {
    return new Promise((resolvePromise, reject) => {
        const ffmpeg = spawn("ffmpeg", args, {
            stdio: ["pipe", "ignore", "inherit"],
        });

        ffmpeg.on("error", reject);
        ffmpeg.stdin.on("error", (err) => {
            if (/** @type {NodeJS.ErrnoException} */ (err).code !== "EPIPE") {
                reject(err);
            }
        });
        ffmpeg.on("close", (code) => {
            if (code === 0) resolvePromise();
            else reject(new Error(`ffmpeg exited with code ${code}`));
        });

        (async () => {
            for (const frame of frames) {
                if (!ffmpeg.stdin.write(frame)) {
                    await once(ffmpeg.stdin, "drain");
                }
            }
            ffmpeg.stdin.end();
        })().catch(reject);
    });
}

/**
 * Exports raw RGBA frames to animated WebP using sharp (enforces 16,383px stacked height cap).
 *
 * @param {Buffer[]} frames
 * @param {number} width
 * @param {number} height
 * @param {number} fps
 * @param {number} quality
 * @param {string} outFile
 * @returns {Promise<void>}
 */
async function exportWebpSharp(frames, width, height, fps, quality, outFile) {
    const stackedHeight = height * frames.length;
    if (stackedHeight > SHARP_MAX_HEIGHT) {
        const maxFrames = Math.floor(SHARP_MAX_HEIGHT / height);
        throw new Error(
            `sharp profile height limit exceeded: ${frames.length} frames x ${height}px = ${stackedHeight}px ` +
                `(max ${maxFrames} frames at ${height}px). Use profile: 'libwebp' for longer loops.`,
        );
    }

    const delayMs = Math.round(1000 / fps);
    const stackedFrames = Buffer.concat(frames);

    await sharp(stackedFrames, {
        raw: {
            width,
            height: stackedHeight,
            channels: 4,
            pageHeight: height,
        },
    })
        .webp({
            delay: Array(frames.length).fill(delayMs),
            loop: 0,
            quality,
        })
        .toFile(outFile);
}

/**
 * Exports raw RGBA frames to animated WebP using ffmpeg's libwebp_anim encoder (no frame cap).
 *
 * @param {Buffer[]} frames
 * @param {number} width
 * @param {number} height
 * @param {number} fps
 * @param {number} quality
 * @param {string} outFile
 * @returns {Promise<void>}
 */
function exportWebpFfmpeg(frames, width, height, fps, quality, outFile) {
    return runFfmpeg(
        [
            "-y",
            "-f",
            "rawvideo",
            "-pix_fmt",
            "rgba",
            "-s",
            `${width}x${height}`,
            "-framerate",
            `${fps}`,
            "-i",
            "pipe:0",
            "-c:v",
            "libwebp_anim",
            "-loop",
            "0",
            "-q:v",
            `${quality}`,
            "-compression_level",
            "4",
            "-an",
            outFile,
        ],
        frames,
    );
}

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
 * @param {ExportProfile} [opts.profile='sharp'] - 'sharp' (constrained <=16,383px stacked height) or 'libwebp' (unconstrained)
 * @param {number} [opts.mp4Scale=2] - Integer nearest-neighbor scale factor for MP4 output
 * @param {number} [opts.webpQuality=85] - WebP quality (1-100)
 */
export async function exportLoop({
    frames,
    width,
    height,
    fps = 30,
    outBase = "demo",
    profile = "sharp",
    mp4Scale = 2,
    webpQuality = 85,
}) {
    await mkdir(OUT_DIR, { recursive: true });

    const outPath = join(OUT_DIR, outBase);

    const webpPromise =
        profile === "libwebp"
            ? exportWebpFfmpeg(
                  frames,
                  width,
                  height,
                  fps,
                  webpQuality,
                  `${outPath}.webp`,
              )
            : exportWebpSharp(
                  frames,
                  width,
                  height,
                  fps,
                  webpQuality,
                  `${outPath}.webp`,
              );

    const mp4Promise = runFfmpeg(
        [
            "-y",
            "-f",
            "rawvideo",
            "-pix_fmt",
            "rgba",
            "-s",
            `${width}x${height}`,
            "-framerate",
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
        frames,
    );

    await Promise.all([webpPromise, mp4Promise]);
}

/**
 * Saves a single canvas frame to `out/<outBase>.png`.
 *
 * @param { Canvas } canvas
 * @param {string} outBase - Output filename without extension.
 * @returns {Promise<string>} Path to the written PNG
 */
export async function savePNG(canvas, outBase) {
    await mkdir("out", { recursive: true });
    const outPath = `out/${outBase}.png`;

    await sharp(canvas.buffer, {
        raw: {
            width: canvas.width,
            height: canvas.height,
            channels: 4,
        },
    })
        .png()
        .toFile(outPath);

    console.log(`Saved ${outPath}`);
    return outPath;
}
