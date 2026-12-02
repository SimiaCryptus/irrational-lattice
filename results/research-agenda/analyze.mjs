// Statistical analysis of Suites 1-5 + baseline probes for H1-H5.
/* global console */

import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { QuadField } from '../../algebra.js';
import { makeFrequencies, etaExactAt, computeField } from '../../field.js';
import { createRng } from '../../tools/rng.mjs';
import { computePatchL2Diff, computeSpectralMetrics } from '../../tools/metrics.mjs';

const BASE = 'quadratics/irrational_lattice/results/research-agenda';

async function readJsonl(path) {
  const txt = await readFile(path, 'utf8');
  return txt
    .trim()
    .split('\n')
    .filter(Boolean)
    .map((line) => JSON.parse(line));
}

function mean(arr) {
  return arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : NaN;
}

function bootstrapCI(arr, reps = 1000, seed = 12345) {
  if (arr.length === 0) return [NaN, NaN];
  const rng = createRng(seed);
  const means = [];
  for (let r = 0; r < reps; r++) {
    let s = 0;
    for (let i = 0; i < arr.length; i++) {
      s += arr[Math.floor(rng() * arr.length)];
    }
    means.push(s / arr.length);
  }
  means.sort((a, b) => a - b);
  return [means[Math.floor(0.025 * reps)], means[Math.floor(0.975 * reps)]];
}

function pairedPermutationP(a, b, reps = 5000, seed = 999) {
  const n = Math.min(a.length, b.length);
  if (n === 0) return NaN;
  const diffs = [];
  for (let i = 0; i < n; i++) diffs.push(a[i] - b[i]);
  const obs = Math.abs(mean(diffs));
  const rng = createRng(seed);
  let extreme = 0;
  for (let r = 0; r < reps; r++) {
    let s = 0;
    for (let i = 0; i < n; i++) s += (rng() < 0.5 ? 1 : -1) * diffs[i];
    if (Math.abs(s / n) >= obs - 1e-12) extreme++;
  }
  return (extreme + 1) / (reps + 1);
}

// Gaussian perturbed lattice baseline for H1 (Kim & Torquato 2018)
function gaussianPerturbedHyperuniformity(sigmaDisp, L = 64, seed = 0) {
  const rng = createRng(seed * 7919 + 31);
  const gauss = () => {
    const u1 = Math.max(1e-12, rng());
    const u2 = rng();
    return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
  };
  const half = L / 2;
  const px = new Float64Array(L * L);
  const py = new Float64Array(L * L);
  for (let j = 0; j < L; j++) {
    for (let i = 0; i < L; i++) {
      const idx = j * L + i;
      px[idx] = i - half + sigmaDisp * gauss();
      py[idx] = j - half + sigmaDisp * gauss();
    }
  }
  const radii = [2, 3, 4, 6, 8, 12, 16];
  const logR = [];
  const logV = [];
  for (const R of radii) {
    const R2 = R * R;
    const margin = half - R - 2;
    const counts = [];
    for (let w = 0; w < 160; w++) {
      const cx = (rng() * 2 - 1) * margin;
      const cy = (rng() * 2 - 1) * margin;
      let c = 0;
      for (let k = 0; k < L * L; k++) {
        const dx = px[k] - cx;
        const dy = py[k] - cy;
        if (dx * dx + dy * dy <= R2) c++;
      }
      counts.push(c);
    }
    const m = mean(counts);
    const v = mean(counts.map((c) => (c - m) * (c - m)));
    if (v > 1e-12) {
      logR.push(Math.log(R));
      logV.push(Math.log(v));
    }
  }
  const mx = mean(logR);
  const my = mean(logV);
  let num = 0;
  let den = 0;
  for (let i = 0; i < logR.length; i++) {
    num += (logR[i] - mx) * (logV[i] - my);
    den += (logR[i] - mx) * (logR[i] - mx);
  }
  return num / den;
}

// H4: Exact BigInt residual vs naive float64 toReal bit-error probe at panX = 2^b
function probeH4Cancellation() {
  const D = 5;
  const field = new QuadField(D);
  const params = makeFrequencies(D, 3, 0.08, 0);
  const COORD_DEN = 1024n;
  const rows = [];
  for (const b of [8, 16, 20, 25, 30, 35, 40, 45]) {
    const pan = 2 ** b;
    let maxErr = 0;
    let maxBitLoss = 0;
    for (let i = 0; i < 32; i++) {
      const xo = pan + i;
      const xNum = BigInt(Math.round(xo * 1024));
      const yNum = 0n;
      const info = etaExactAt(xNum, yNum, COORD_DEN, params, field.Db);
      const naiveReal = field.toReal(info.pair[0]);
      // Exact value computed from each mode's fractional part directly (zero cancellation):
      // Re-compute using BigInt scaled by 2^53:
      const SCALE = 1n << 53n;
      const { numAx, numBx, denBig } = info;
      // Approximate numBx * sqrt(D) to 53 extra bits via isqrt(numBx^2 * D * 2^106):
      const nb = numBx < 0n ? -numBx : numBx;
      const prod = nb * nb * field.Db * (SCALE * SCALE);
      // BigInt isqrt
      let x = 1n << BigInt((prod.toString(2).length + 1) >> 1);
      while (true) {
        const y = (x + prod / x) >> 1n;
        if (y >= x) break;
        x = y;
      }
      const signedBxSqrt = numBx >= 0n ? x : -x;
      const exactScaled = numAx * SCALE + signedBxSqrt;
      const exactReal = Number(exactScaled / denBig) / Number(SCALE);
      const err = Math.abs(naiveReal - exactReal);
      if (err > maxErr) maxErr = err;
      const bitsLost = err > 0 ? Math.max(0, 53 + Math.log2(err)) : 0;
      if (bitsLost > maxBitLoss) maxBitLoss = bitsLost;
    }
    rows.push({ b, maxErr, maxBitLoss: Number(maxBitLoss.toFixed(1)) });
  }
  return rows;
}

// H3: Compare default 1/k weights vs norm-sorted power-law weights in exact mode
function probeH3SpectralShaping() {
  const results = [];
  for (const targetBeta of [-2, -1, 0, 1]) {
    const D = 5;
    const K = 16;
    const alphaScale = 0.25;
    const baseParams = makeFrequencies(D, K, alphaScale, 0);
    // Sort formsA/formsB by Euclidean norm so mode index correlates with spatial frequency
    const idx = Array.from({ length: K }, (_, i) => i);
    idx.sort((a, b) => {
      const na = Math.hypot(Number(baseParams.formsA[a][0]), Number(baseParams.formsA[a][1]));
      const nb = Math.hypot(Number(baseParams.formsA[b][0]), Number(baseParams.formsA[b][1]));
      return na - nb;
    });
    const sortedFormsA = idx.map((i) => baseParams.formsA[i]);
    const sortedFormsB = idx.map((i) => baseParams.formsB[i]);
    const sortedPh = idx.map((i) => baseParams.phaseInt[i]);
    const W_SCALE = 2520n;
    const norms = sortedFormsA.map((f) => Math.max(1, Math.hypot(Number(f[0]), Number(f[1]))));
    const maxN = Math.max(...norms);
    const weightsBig = norms.map((n) => {
      const amp = Math.pow(n / maxN, targetBeta / 2);
      return BigInt(Math.max(1, Math.round(amp * Number(W_SCALE))));
    });
    const customParams = { ...baseParams, formsA: sortedFormsA, formsB: sortedFormsB, phaseInt: sortedPh, weightsBig };
    const field = new QuadField(D);
    const W = 128;
    const data = new Float32Array(W * W);
    for (let j = 0; j < W; j++) {
      const yNum = BigInt((j - W / 2) * 1024);
      for (let i = 0; i < W; i++) {
        const xNum = BigInt((i - W / 2) * 1024);
        const info = etaExactAt(xNum, yNum, 1024n, customParams, field.Db);
        data[j * W + i] = Math.hypot(field.toReal(info.pair[0]), field.toReal(info.pair[1]));
      }
    }
    const spec = computeSpectralMetrics(data, W, W, 128);
    results.push({ targetBeta, achievedBeta: Number(spec.spectral_slope_beta.toFixed(3)), r2: Number(spec.spectral_r2.toFixed(3)) });
  }
  return results;
}

// H5: Compare Suite 4 autocorrelation walks against matched isotropic random walks
async function analyzeH5Walks() {
  const acMeans = [];
  const isoMeans = [];
  const perConfig = [];
  for (const D of [2, 5, 13]) {
    for (const eng of ['exact', 'trig']) {
      const acVals = [];
      const isoVals = [];
      for (const s of [0, 1, 2, 3, 4]) {
        const rows = await readJsonl(join(BASE, `suite4/walk_D${D}_${eng}_s${s}/timeseries.jsonl`));
        const stepDiffs = rows.slice(1).map((r) => r.patch_l2_diff);
        const acMean = mean(stepDiffs);
        acVals.push(acMean);
        acMeans.push(acMean);

        // Matched isotropic walk using same step norms
        const rng = createRng(s * 313 + D * 17 + (eng === 'exact' ? 1 : 2));
        const baseOpts = { D, engine: eng, mode: 'magnitude', K: 3, alphaScale: 0.08, epsilon: 0.3, seed: s, width: 64, height: 64, upsample: 1, zoom: 1, panX: 0, panY: 0, offsetX: 0, offsetY: 0, normMode: 'minmax' };
        const baseField = computeField(baseOpts).data;
        let px = 0;
        let py = 0;
        const isoDiffs = [];
        for (let t = 1; t < rows.length; t++) {
          const stepLen = Math.hypot(rows[t].step_dx, rows[t].step_dy);
          if (stepLen > 0) {
            const ang = rng() * 2 * Math.PI;
            px += stepLen * Math.cos(ang);
            py += stepLen * Math.sin(ang);
          }
          const cur = computeField({ ...baseOpts, panX: px, panY: py }).data;
          isoDiffs.push(computePatchL2Diff(cur, baseField));
        }
        const isoMean = mean(isoDiffs);
        isoVals.push(isoMean);
        isoMeans.push(isoMean);
      }
      perConfig.push({
        D,
        engine: eng,
        acMeanL2: Number(mean(acVals).toFixed(4)),
        isoMeanL2: Number(mean(isoVals).toFixed(4)),
        reductionPct: Number((((mean(isoVals) - mean(acVals)) / mean(isoVals)) * 100).toFixed(1)),
      });
    }
  }
  return {
    perConfig,
    overallAcMean: Number(mean(acMeans).toFixed(4)),
    overallIsoMean: Number(mean(isoMeans).toFixed(4)),
    overallReductionPct: Number((((mean(isoMeans) - mean(acMeans)) / mean(isoMeans)) * 100).toFixed(1)),
    pValue: Number(pairedPermutationP(isoMeans, acMeans).toFixed(4)),
  };
}

async function main() {
  const s1 = await readJsonl(join(BASE, 'suite1/summary.jsonl'));
  const s2 = await readJsonl(join(BASE, 'suite2/summary.jsonl'));
  const s3 = await readJsonl(join(BASE, 'suite3/summary.jsonl'));
  const s5 = await readJsonl(join(BASE, 'suite5/summary.jsonl'));

  // H1: Hyperuniformity exponent by engine and bounded-displacement regime (eps * H_K < 0.5)
  const H = (K) => Array.from({ length: K }, (_, i) => 1 / (i + 1)).reduce((a, b) => a + b, 0);
  const h1Summary = {};
  for (const eng of ['exact', 'trig']) {
    const bounded = s2.filter((r) => r.engine === eng && r.mode === 'magnitude' && r.epsilon * H(r.K) < 0.5);
    const large = s2.filter((r) => r.engine === eng && r.mode === 'magnitude' && r.epsilon * H(r.K) >= 0.5);
    const bVals = bounded.map((r) => r.hu_exponent_alpha).filter(Number.isFinite);
    const lVals = large.map((r) => r.hu_exponent_alpha).filter(Number.isFinite);
    h1Summary[eng] = {
      boundedCount: bVals.length,
      boundedMeanGamma: Number(mean(bVals).toFixed(3)),
      boundedCI: bootstrapCI(bVals).map((v) => Number(v.toFixed(3))),
      boundedMeanR2: Number(mean(bounded.map((r) => r.hu_r2)).toFixed(3)),
      largeCount: lVals.length,
      largeMeanGamma: Number(mean(lVals).toFixed(3)),
      largeCI: bootstrapCI(lVals).map((v) => Number(v.toFixed(3))),
    };
  }
  // H1 per-D breakdown (exact, bounded)
  const h1ByD = {};
  for (const D of [2, 3, 5, 7, 11, 13, 19, 29]) {
    const rows = s2.filter((r) => r.engine === 'exact' && r.mode === 'magnitude' && r.D === D && r.epsilon * H(r.K) < 0.5);
    const vals = rows.map((r) => r.hu_exponent_alpha);
    h1ByD[D] = { meanGamma: Number(mean(vals).toFixed(3)), ci: bootstrapCI(vals).map((v) => Number(v.toFixed(3))) };
  }
  const gaussBaselineSmall = [0, 1, 2, 3, 4].map((s) => gaussianPerturbedHyperuniformity(0.15, 64, s));
  const gaussBaselineLarge = [0, 1, 2, 3, 4].map((s) => gaussianPerturbedHyperuniformity(0.8, 64, s));

  // H2: Precision-horizon flip rate vs log2(panX)
  const h2ByB = [];
  for (const b of [8, 12, 16, 20, 24, 28, 32, 36, 40, 44, 48, 52]) {
    const pan = 2 ** b;
    const rows = s3.filter((r) => r.pan_x === pan);
    const flips = rows.map((r) => r.exact_vs_float_flip_rate);
    h2ByB.push({
      b,
      meanFlipRate: Number(mean(flips).toFixed(4)),
      ci: bootstrapCI(flips).map((v) => Number(v.toFixed(4))),
      maxFlipRate: Number(Math.max(...flips).toFixed(4)),
    });
  }
  const h2ByD = [];
  for (const D of [2, 3, 5, 7, 13, 19, 29, 41]) {
    const rows = s3.filter((r) => r.D === D && r.pan_x >= 2 ** 32);
    h2ByD.push({
      D,
      meanFlipRateHighPan: Number(mean(rows.map((r) => r.exact_vs_float_flip_rate)).toFixed(4)),
    });
  }

  // H3: Default spectral slopes in Suite 2
  const h3Default = {};
  for (const eng of ['exact', 'trig']) {
    for (const mode of ['magnitude', 'snapped']) {
      const rows = s2.filter((r) => r.engine === eng && r.mode === mode && r.K >= 8);
      h3Default[`${eng}_${mode}`] = {
        meanBeta: Number(mean(rows.map((r) => r.spectral_slope_beta)).toFixed(3)),
        meanR2: Number(mean(rows.map((r) => r.spectral_r2)).toFixed(3)),
      };
    }
  }
  const h3Shaped = probeH3SpectralShaping();
  const h4Cancellation = probeH4Cancellation();
  const h5Walks = await analyzeH5Walks();

  // Suite 5 aliasing summary
  const s5Summary = s5.map((r) => ({
    engine: r.engine,
    mode: r.mode,
    alpha: r.alpha_scale,
    upsample: r.upsample,
    nyquist: r.nyquist_ratio,
    std: Number(r.std.toFixed(4)),
    beta: Number(r.spectral_slope_beta.toFixed(3)),
  }));

  console.log(
    JSON.stringify(
      {
        counts: { suite1: s1.length, suite2: s2.length, suite3: s3.length, suite5: s5.length },
        H1: {
          engines: h1Summary,
          exactBoundedByD: h1ByD,
          gaussianBaseline: {
            sigma015_meanGamma: Number(mean(gaussBaselineSmall).toFixed(3)),
            sigma080_meanGamma: Number(mean(gaussBaselineLarge).toFixed(3)),
          },
        },
        H2: { byHorizonB: h2ByB, byD_highPan: h2ByD },
        H3: { defaultWeights: h3Default, normSortedShaping: h3Shaped },
        H4: { cancellationProbe: h4Cancellation },
        H5: h5Walks,
        Suite5_sample: s5Summary.filter((r) => r.alpha === 1.5),
      },
      null,
      2
    )
  );
}

main();
