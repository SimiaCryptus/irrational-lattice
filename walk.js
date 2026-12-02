// Pure autocorrelation random-walk step extracted from main.js so both
// the interactive UI and the headless CLI share identical walk dynamics.

/**
 * Advance (panX, panY) by a randomly-signed subset of autocorrelation vectors.
 * Each vector is included independently with probability 0.5, with sign +/-1.
 *
 * @param {number} panX
 * @param {number} panY
 * @param {Array<{dx: number, dy: number, strength?: number}>} vectors
 * @param {() => number} [rng=Math.random]
 * @returns {{ panX: number, panY: number, dx: number, dy: number }}
 */
export function stepAutocorrWalk(panX, panY, vectors, rng = Math.random) {
  let dx = 0;
  let dy = 0;
  if (Array.isArray(vectors)) {
    for (const v of vectors) {
      const sign = rng() < 0.5 ? -1 : 1;
      if (rng() < 0.5) {
        dx += sign * v.dx;
        dy += sign * v.dy;
      }
    }
  }
  return { panX: panX + dx, panY: panY + dy, dx, dy };
}
