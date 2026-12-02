// Headless scientific observables for the Irrational Lattice CLI.
// Computes basic statistics, radial FFT spectral slope, linear autocorrelation
// vectors, local number-variance hyperuniformity exponent, snap-seam density,
// exact-vs-float64 snap flip rate, and patch L2 similarity.

import { QuadField, roundQuadBig } from '../algebra.js';
import { makeFrequencies, etaAt, etaExactAt } from '../field.js';
import { rationalApprox } from '../rational.js';
import { computeFFT2D } from '../fft.js';
import { topAutocorrVectors } from '../autocorr.js';
import { createRng } from './rng.mjs';

/** Ordinary least-squares linear fit y = slope * x + intercept. */
function fitLine(xs, ys) {
  const n = xs.length;
  if (n < 2) return { slope: null, intercept: null, r2: null };
  let sx = 0;
  let sy = 0;
  for (let i = 0; i < n; i++) {
    sx += xs[i];
    sy += ys[i];
  }
  const mx = sx / n;
  const my = sy / n;
  let num = 0;
  let denX = 0;
  let denY = 0;
  for (let i = 0; i < n; i++) {
    const dx = xs[i] - mx;
    const dy = ys[i] - my;
    num += dx * dy;
    denX += dx * dx;
    denY += dy * dy;
  }
  if (denX === 0) return { slope: 0, intercept: my, r2: 0 };
  const slope = num / denX;
  const intercept = my - slope * mx;
  const r2 = denY > 0 ? (num * num) / (denX * denY) : 1;
  return { slope, intercept, r2 };
}

/** Basic summary statistics over a Float32Array scalar field. */
export function computeBasicStats(data) {
  const n = data.length;
  if (n === 0) return { raw_min: 0, raw_max: 0, mean: 0, std: 0 };
  let min = Infinity;
  let max = -Infinity;
  let sum = 0;
  for (let i = 0; i < n; i++) {
    const v = data[i];
    if (v < min) min = v;
    if (v > max) max = v;
    sum += v;
  }
  const mean = sum / n;
  let varSum = 0;
  for (let i = 0; i < n; i++) {
    const d = data[i] - mean;
    varSum += d * d;
  }
  return {
    raw_min: min,
    raw_max: max,
    mean,
    std: Math.sqrt(varSum / n),
  };
}

/** Radial power spectrum slope (beta) from the centered 2D FFT. */
export function computeSpectralMetrics(data, width, height, fftN = 64) {
  const fft = computeFFT2D(data, width, fftN, height);
  const { mag, N } = fft;
  const half = N / 2;
  const maxBin = Math.max(2, Math.floor(N / 4));
  const binSums = new Float64Array(maxBin + 1);
  const binCounts = new Uint32Array(maxBin + 1);

  for (let y = 0; y < N; y++) {
    const ky = y - half;
    for (let x = 0; x < N; x++) {
      const kx = x - half;
      const r = Math.round(Math.hypot(kx, ky));
      if (r >= 1 && r <= maxBin) {
        // Recover power |F|^2 from log1p(|F|).
        const amp = Math.expm1(mag[y * N + x]);
        binSums[r] += amp * amp;
        binCounts[r] += 1;
      }
    }
  }

  const logK = [];
  const logS = [];
  const radialProfile = [];
  for (let r = 1; r <= maxBin; r++) {
    if (binCounts[r] === 0) continue;
    const power = binSums[r] / binCounts[r];
    radialProfile.push({ k: r, power });
    if (power > 0) {
      logK.push(Math.log(r));
      logS.push(Math.log(power));
    }
  }
  const fit = fitLine(logK, logS);
  return {
    fft_n: N,
    spectral_slope_beta: fit.slope,
    spectral_r2: fit.r2,
    radialProfile,
  };
}

/** Top-2 linear autocorrelation displacement vectors (silent). */
export function computeAutocorrMetrics(data, width, height, zoom, fftN = 64) {
  const vecs = topAutocorrVectors(data, width, zoom, fftN, height, { verbose: false });
  const v1 = vecs[0] || null;
  const v2 = vecs[1] || null;
  return {
    vectors: vecs,
    ac_vec1_dx: v1 ? v1.dx : null,
    ac_vec1_dy: v1 ? v1.dy : null,
    ac_vec1_strength: v1 ? v1.strength : null,
    ac_vec2_dx: v2 ? v2.dx : null,
    ac_vec2_dy: v2 ? v2.dy : null,
    ac_vec2_strength: v2 ? v2.strength : null,
  };
}

/**
 * Local number-variance hyperuniformity exponent gamma (sigma^2(R) ~ R^gamma)
 * for the deformed integer lattice P_eps = {x + eps * sigma_+(eta(x))}.
 * In 2D: Class I hyperuniformity has gamma = 1; Poisson random has gamma = 2.
 */
export function computeHyperuniformityMetrics(opts, seedOffset = 0, hiRes = false) {
  const { D, K, alphaScale, seed, epsilon, engine = 'exact' } = opts;
  const maxL = hiRes ? 128 : 64;
  const L = Math.min(maxL, Math.max(24, Math.min(opts.width || maxL, opts.height || maxL)));
  const field = new QuadField(D);
  const params = makeFrequencies(D, K, alphaScale, seed);
  const COORD_DEN = 1024n;
  const px = new Float64Array(L * L);
  const py = new Float64Array(L * L);
  const half = L / 2;

  for (let j = 0; j < L; j++) {
    const y = j - half;
    for (let i = 0; i < L; i++) {
      const x = i - half;
      const idx = j * L + i;
      if (engine === 'exact') {
        const info = etaExactAt(BigInt(Math.round(x * 1024)), BigInt(Math.round(y * 1024)), COORD_DEN, params, field.Db);
        px[idx] = x + epsilon * info.rx;
        py[idx] = y + epsilon * info.ry;
      } else {
        const e = etaAt(x, y, params);
        px[idx] = x + epsilon * field.toReal(e[0]);
        py[idx] = y + epsilon * field.toReal(e[1]);
      }
    }
  }

  const rng = createRng((seed || 0) * 1009 + seedOffset + 17);
  const radii = (hiRes ? [2, 3, 4, 6, 8, 12, 16, 20, 24, 28, 32] : [2, 3, 4, 6, 8, 12, 16]).filter((r) => r <= L / 4);
  const numWindows = hiRes ? 400 : 160;
  const logR = [];
  const logVar = [];
  const huProfile = [];

  for (const R of radii) {
    const R2 = R * R;
    const margin = half - R - 2;
    if (margin <= 1) continue;
    const counts = new Float64Array(numWindows);
    let mean = 0;
    for (let w = 0; w < numWindows; w++) {
      const cx = (rng() * 2 - 1) * margin;
      const cy = (rng() * 2 - 1) * margin;
      let cnt = 0;
      for (let k = 0; k < L * L; k++) {
        const dx = px[k] - cx;
        const dy = py[k] - cy;
        if (dx * dx + dy * dy <= R2) cnt++;
      }
      counts[w] = cnt;
      mean += cnt;
    }
    mean /= numWindows;
    let vSum = 0;
    for (let w = 0; w < numWindows; w++) {
      const d = counts[w] - mean;
      vSum += d * d;
    }
    const variance = vSum / numWindows;
    huProfile.push({ R, variance, varOverR: variance / R });
    if (variance > 1e-12) {
      logR.push(Math.log(R));
      logVar.push(Math.log(variance));
    }
  }

  const fit = fitLine(logR, logVar);
  return {
    hu_exponent_alpha: fit.slope,
    hu_r2: fit.r2,
    huProfile,
  };
}

/**
 * Fraction of pixels near half-integer snap seams and exact-vs-float64 snap
 * disagreement rate on a deterministic subgrid.
 */
export function computeSeamAndFlipMetrics(opts, result) {
  const { D, K, alphaScale, seed, epsilon, width, height, zoom = 1, panX = 0, panY = 0, offsetX = 0, offsetY = 0 } = opts;

  // Seam fraction from the computed field if mode is 'snapped', otherwise from subgrid.
  let seamFraction = 0;
  if (opts.mode === 'snapped' && result && result.data) {
    const thresh = 0.48; // close to half-integer boundary (>= 0.48 along an axis or diagonal)
    let near = 0;
    for (let i = 0; i < result.data.length; i++) {
      if (result.data[i] >= thresh) near++;
    }
    seamFraction = result.data.length > 0 ? near / result.data.length : 0;
  }

  // Exact BigInt vs. float64 snap flip rate on a 32x32 subgrid.
  const sub = Math.min(32, width, height);
  const field = new QuadField(D);
  const params = makeFrequencies(D, K, alphaScale, seed);
  const COORD_DEN = 1024n;
  const epsRat = rationalApprox(epsilon, 1000);
  const epsNumBig = BigInt(epsRat.num);
  const epsDenBig = BigInt(epsRat.den);
  let flips = 0;
  let total = 0;
  let subNear = 0;

  for (let sj = 0; sj < sub; sj++) {
    const j = Math.floor(((sj + 0.5) * height) / sub);
    const yo = (j - height / 2) * zoom + panY + offsetY;
    const yNum = BigInt(Math.round(yo * 1024));
    for (let si = 0; si < sub; si++) {
      const i = Math.floor(((si + 0.5) * width) / sub);
      const xo = (i - width / 2) * zoom + panX + offsetX;
      const xNum = BigInt(Math.round(xo * 1024));

      const exactInfo = etaExactAt(xNum, yNum, COORD_DEN, params, field.Db);
      const { numAx, numBx, numAy, numBy, denBig, pair } = exactInfo;
      const totDen = COORD_DEN * epsDenBig * denBig;
      const totAx = xNum * epsDenBig * denBig + COORD_DEN * epsNumBig * numAx;
      const totBx = COORD_DEN * epsNumBig * numBx;
      const totAy = yNum * epsDenBig * denBig + COORD_DEN * epsNumBig * numAy;
      const totBy = COORD_DEN * epsNumBig * numBy;

      const snapX = Number(roundQuadBig(totAx, totBx, totDen, field.Db));
      const snapY = Number(roundQuadBig(totAy, totBy, totDen, field.Db));

      const rx = field.toReal(pair[0]);
      const ry = field.toReal(pair[1]);
      const fx = xo + epsilon * rx;
      const fy = yo + epsilon * ry;
      const floatSnapX = Math.round(fx);
      const floatSnapY = Math.round(fy);

      if (snapX !== floatSnapX || snapY !== floatSnapY) flips++;
      if (Math.abs(fx - floatSnapX) >= 0.48 || Math.abs(fy - floatSnapY) >= 0.48) subNear++;
      total++;
    }
  }

  if (opts.mode !== 'snapped') {
    seamFraction = total > 0 ? subNear / total : 0;
  }

  return {
    seam_fraction: seamFraction,
    exact_vs_float_flip_rate: total > 0 ? flips / total : 0,
  };
}

/** Normalized L2 distance between two equal-length scalar fields. */
export function computePatchL2Diff(a, b) {
  if (!a || !b || a.length !== b.length || a.length === 0) return null;
  let sum = 0;
  for (let i = 0; i < a.length; i++) {
    const d = a[i] - b[i];
    sum += d * d;
  }
  return Math.sqrt(sum / a.length);
}

/** Assemble requested metric groups into a single flat summary object. */
export function collectMetrics(opts, result, metricSet, fftN = 64) {
  const out = {
    ...computeBasicStats(result.data),
    irr_rms: result.irrRMS ?? 0,
    nyquist_ratio: result.nyquistRatio ?? (opts.alphaScale * (opts.zoom || 1)) / (opts.upsample || 1),
  };

  let acVectors = null;
  let radialProfile = null;

  if (metricSet.has('fft')) {
    const spec = computeSpectralMetrics(result.data, result.width, result.height, fftN);
    out.fft_n = spec.fft_n;
    out.spectral_slope_beta = spec.spectral_slope_beta;
    out.spectral_r2 = spec.spectral_r2;
    radialProfile = spec.radialProfile;
  }

  if (metricSet.has('autocorr')) {
    const ac = computeAutocorrMetrics(result.data, result.width, result.height, opts.zoom || 1, fftN);
    acVectors = ac.vectors;
    out.ac_vec1_dx = ac.ac_vec1_dx;
    out.ac_vec1_dy = ac.ac_vec1_dy;
    out.ac_vec1_strength = ac.ac_vec1_strength;
    out.ac_vec2_dx = ac.ac_vec2_dx;
    out.ac_vec2_dy = ac.ac_vec2_dy;
    out.ac_vec2_strength = ac.ac_vec2_strength;
  }

  if (metricSet.has('hyperuniformity')) {
    const hu = computeHyperuniformityMetrics(opts);
    out.hu_exponent_alpha = hu.hu_exponent_alpha;
    out.hu_r2 = hu.hu_r2;
  }

  if (metricSet.has('seam') || metricSet.has('horizon')) {
    const sf = computeSeamAndFlipMetrics(opts, result);
    out.seam_fraction = sf.seam_fraction;
    out.exact_vs_float_flip_rate = sf.exact_vs_float_flip_rate;
  }

  return { metrics: out, acVectors, radialProfile };
}
