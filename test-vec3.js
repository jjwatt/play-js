import assert from "node:assert/strict";
import {
    createLight,
    faceNormal,
    isFrontFacing,
    packRGBA,
    shadeFace,
} from "./lib/gfx.js";

function assertVec3Close(actual, expected, eps = 1e-6) {
    assert.equal(actual.length, expected.length);
    for (let i = 0; i < 3; i++) {
        assert.ok(
            Math.abs(actual[i] - expected[i]) <= eps,
            `Component ${i}: expected ${expected[i]}, got ${actual[i]}`,
        );
    }
}

// 1. CW front face at z = -1 should have outward normal (0, 0, -1)
const frontN = faceNormal([-1, -1, -1], [-1, 1, -1], [1, 1, -1]);
assertVec3Close(frontN, [0, 0, -1]);
assert.equal(isFrontFacing([-1, -1, -1], frontN, 4.5), true);

// 2. CW back face at z = +1 should have outward normal (0, 0, +1) and be culled
const backN = faceNormal([1, -1, 1], [1, 1, 1], [-1, 1, 1]);
assertVec3Close(backN, [0, 0, 1]);
assert.equal(isFrontFacing([1, -1, 1], backN, 4.5), false);

// 3. Perspective culling: side face at x = +1 tilting slightly toward -Z
//    has nz < 0, yet faces away from the camera at (0, 0, 0)
assert.equal(isFrontFacing([1, 0, 0], [0.99, 0, -0.14], 4.5), false);

// 4. Lighting matches top-left-front convention and preserves alpha
const light = createLight(-0.45, 0.55, 0.7, { specular: 0 });
const base = packRGBA(100, 200, 250, 128);
const litFront = shadeFace(base, [0, 0, -1], light);
const litBack = shadeFace(base, [0, 0, 1], light);

assert.equal((litFront >>> 24) & 0xff, 128, "Alpha must be preserved");
assert.ok(
    (litFront & 0xff) > (litBack & 0xff),
    "Front face should be brighter than back face",
);

console.log("test-vec3.js passed");
