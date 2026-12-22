/**
 * Normalizes a value from [low, high] into [0.0, 1.0].
 *
 * @param {number} value
 * @param {number} low
 * @param {number} high
 * @returns {number}
 */
export function norm(value, low, high) {
    return (value - low) / (high - low);
}

/**
 * Linerarly interpolates a normalized amount onto [low, high].
 *
 * @param {number} low
 * @param {number} high
 * @param {number} amt
 * @returns {number}
 */
export function lerp(low, high, amt) {
    return low + amt * (high - low);
}

/**  Maps a value from [low1, high1] onto [low2, high2].
 *
 * @param {number} value
 * @param {number} low1
 * @param {number} high1
 * @param {number} low2
 * @param {number} high2
 * @returns {number}
 */
export function mapvalue(value, low1, high1, low2, high2) {
    return lerp(low2, high2, norm(value, low1, high1));
}

/**
 * Clamps a value to the inclusive range [low, high].
 *
 * @param {number} value
 * @param {number} low
 * @param {number} high
 * @returns {number}
 */
export function clamp(value, low, high) {
    return Math.max(low, Math.min(high, value));
}
