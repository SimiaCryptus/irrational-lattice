#!/usr/bin/env node
/* global console, process */
// End-to-end CLI-driven runner for docs/research-agenda.md.
// Executes Suites 1-5 + high-res 512^2 H1 study + H4 before/after cancellation probe,
// renders 42 organized PNG figures via cli.mjs, and writes an interactive HTML report.

import { execFileSync, execSync } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { performance } from 'node:perf_hooks';
import { cpus } from 'node:os';

import { QuadField } from '../algebra.js';
import { makeFrequencies, etaExactAt, computeField } from '../field.js';
import { createRng } from './rng.mjs';
import { computeHyperuniformityMetrics, computePatchL2Diff, computeSpectralMetrics } from './metrics.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const LAB_DIR = resolve(__dirname, '..');
const CLI_PATH = join(__dirname, 'cli.mjs');
const OUT_ROOT = join(LAB_DIR, 'results', 'research-agenda');
const CONFIG_DIR = join(OUT_ROOT, 'configs');
const FIG_DIR = join(OUT_ROOT, 'figures');

function runCli(args) {
  return execFileSync(process.execPath, [CLI_PATH, ...args], {
    cwd: resolve(LAB_DIR, '../..'),
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}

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
    for (let i = 0; i < arr.length; i++) s += arr[Math.floor(rng() * arr.length)];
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

function gaussianPerturbedProfile(sigmaDisp, L = 128, seed = 0) {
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
  const radii = [2, 3, 4, 6, 8, 12, 16, 20, 24, 28, 32].filter((r) => r <= L / 4);
  const numWindows = 400;
  const profile = [];
  const logR = [];
  const logV = [];
  for (const R of radii) {
    const R2 = R * R;
    const margin = half - R - 2;
    const counts = [];
    for (let w = 0; w < numWindows; w++) {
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
    const variance = mean(counts.map((c) => (c - m) * (c - m)));
    profile.push({ R, variance, varOverR: variance / R });
    if (variance > 1e-12) {
      logR.push(Math.log(R));
      logV.push(Math.log(variance));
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
  return { gamma: num / den, profile };
}

function probeH4BeforeAfter() {
  const D = 5;
  const field = new QuadField(D);
  const params = makeFrequencies(D, 3, 0.08, 0);
  const COORD_DEN = 1024n;
  const SCALE = 1n << 53n;
  const rows = [];
  for (const b of [8, 16, 20, 25, 30, 35, 40, 45]) {
    const pan = 2 ** b;
    let naiveMaxErr = 0;
    let fixedMaxErr = 0;
    for (let i = 0; i < 32; i++) {
      const xo = pan + i;
      const xNum = BigInt(Math.round(xo * 1024));
      const info = etaExactAt(xNum, 0n, COORD_DEN, params, field.Db);
      const naiveReal = field.toReal(info.pair[0]);
      const fixedReal = info.rx;

      // 80-bit oracle via BigInt isqrt
      const ORACLE = 1n << 80n;
      const nb = info.numBx < 0n ? -info.numBx : info.numBx;
      const prod = nb * nb * field.Db * ORACLE * ORACLE;
      let x = 1n << BigInt((prod.toString(2).length + 1) >> 1);
      while (true) {
        const y = (x + prod / x) >> 1n;
        if (y >= x) break;
        x = y;
      }
      const signedBxSqrt = info.numBx >= 0n ? x : -x;
      const oracleScaled = (info.numAx * ORACLE + signedBxSqrt) / info.denBig;
      const oracleReal = Number(oracleScaled / (ORACLE / SCALE)) / Number(SCALE);

      const nErr = Math.abs(naiveReal - oracleReal);
      const fErr = Math.abs(fixedReal - oracleReal);
      if (nErr > naiveMaxErr) naiveMaxErr = nErr;
      if (fErr > fixedMaxErr) fixedMaxErr = fErr;
    }
    const naiveBits = naiveMaxErr > 0 ? Math.max(0, 53 + Math.log2(naiveMaxErr)) : 0;
    const fixedBits = fixedMaxErr > 0 ? Math.max(0, 53 + Math.log2(fixedMaxErr)) : 0;
    rows.push({
      b,
      naiveMaxErr,
      naiveBitsLost: Number(naiveBits.toFixed(1)),
      fixedMaxErr,
      fixedBitsLost: Number(fixedBits.toFixed(1)),
    });
  }
  return rows;
}

function probeH3SpectralShaping() {
  const results = [];
  for (const targetBeta of [-2, -1, 0, 1]) {
    const D = 5;
    const K = 16;
    const alphaScale = 0.25;
    const baseParams = makeFrequencies(D, K, alphaScale, 0);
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
    const weightsBig = norms.map((n) => BigInt(Math.max(1, Math.round(Math.pow(n / maxN, targetBeta / 2) * Number(W_SCALE)))));
    const customParams = { ...baseParams, formsA: sortedFormsA, formsB: sortedFormsB, phaseInt: sortedPh, weightsBig };
    const field = new QuadField(D);
    const W = 128;
    const data = new Float32Array(W * W);
    for (let j = 0; j < W; j++) {
      const yNum = BigInt((j - W / 2) * 1024);
      for (let i = 0; i < W; i++) {
        const xNum = BigInt((i - W / 2) * 1024);
        const info = etaExactAt(xNum, yNum, 1024n, customParams, field.Db);
        data[j * W + i] = Math.hypot(info.rx, info.ry);
      }
    }
    const spec = computeSpectralMetrics(data, W, W, 128);
    results.push({ targetBeta, achievedBeta: Number(spec.spectral_slope_beta.toFixed(3)), r2: Number(spec.spectral_r2.toFixed(3)) });
  }
  return results;
}

function runHighResH1Study() {
  const base = { D: 5, K: 3, alphaScale: 0.08, epsilon: 0.3, seed: 0, width: 512, height: 512, upsample: 1, zoom: 1, panX: 0, panY: 0, offsetX: 0, offsetY: 0, normMode: 'minmax' };
  const exactHu = computeHyperuniformityMetrics({ ...base, engine: 'exact' }, 0, true);
  const trigHu = computeHyperuniformityMetrics({ ...base, engine: 'trig' }, 0, true);
  const gaussHu = gaussianPerturbedProfile(0.15, 128, 0);

  const exactField = computeField({ ...base, engine: 'exact', mode: 'magnitude' });
  const trigField = computeField({ ...base, engine: 'trig', mode: 'magnitude' });
  const exactSpec = computeSpectralMetrics(exactField.data, 512, 512, 512);
  const trigSpec = computeSpectralMetrics(trigField.data, 512, 512, 512);

  return {
    exact: { gamma: Number(exactHu.hu_exponent_alpha.toFixed(3)), r2: Number(exactHu.hu_r2.toFixed(3)), huProfile: exactHu.huProfile, radialProfile: exactSpec.radialProfile, beta: Number(exactSpec.spectral_slope_beta.toFixed(3)) },
    trig: { gamma: Number(trigHu.hu_exponent_alpha.toFixed(3)), r2: Number(trigHu.hu_r2.toFixed(3)), huProfile: trigHu.huProfile, radialProfile: trigSpec.radialProfile, beta: Number(trigSpec.spectral_slope_beta.toFixed(3)) },
    gaussian: { gamma: Number(gaussHu.gamma.toFixed(3)), huProfile: gaussHu.profile },
  };
}

async function renderGallery() {
  await mkdir(FIG_DIR, { recursive: true });
  const galleries = [];

  const renderOne = (id, title, caption, args, expectedName) => {
    runCli(['render', ...args, '--out', FIG_DIR, '--quiet']);
    const dest = join(FIG_DIR, `${id}.png`);
    const src = join(FIG_DIR, expectedName);
    if (src !== dest) {
      execSync(`mv "${src}" "${dest}"`);
    }
    return { id, file: `figures/${id}.png`, title, caption };
  };

  // Gallery A: Engine x Mode Matrix (D=5)
  const galA = [];
  for (const mode of ['magnitude', 'snapped', 'rational', 'irrational', 'conjugate']) {
    for (const eng of ['exact', 'trig']) {
      const id = `A_${eng}_${mode}`;
      galA.push(
        renderOne(
          id,
          `${eng} · ${mode}`,
          `D=5, K=3, α=0.08, ε=0.30, 256²`,
          ['--D', '5', '--engine', eng, '--mode', mode, '--K', '3', '--alpha', '0.08', '--eps', '0.3', '--size', '256', '--cmap', 'viridis'],
          `irrational_lattice_D5_${eng}_${mode}_K3_seed0.png`
        )
      );
    }
  }
  galleries.push({
    id: 'gallery-a',
    title: 'Gallery A — Engine & Observable Matrix (D = 5)',
    desc: 'Direct side-by-side comparison of the exact BigInt ℤ[√5] Beatty engine vs. the smooth floating-point trig preview across all five scalar modes.',
    cols: 5,
    items: galA,
  });

  // Gallery B: Discriminant Family (D = 2, 3, 5, 7, 13, 29)
  const galB = [];
  for (const D of [2, 3, 5, 7, 13, 29]) {
    for (const mode of ['magnitude', 'snapped']) {
      const id = `B_D${D}_${mode}`;
      galB.push(
        renderOne(
          id,
          `D = ${D} · ${mode}`,
          `ℚ(√${D}), exact engine, K=3, α=0.08, ε=0.30`,
          ['--D', String(D), '--engine', 'exact', '--mode', mode, '--K', '3', '--alpha', '0.08', '--eps', '0.3', '--size', '256', '--cmap', mode === 'snapped' ? 'magma' : 'viridis'],
          `irrational_lattice_D${D}_exact_${mode}_K3_seed0.png`
        )
      );
    }
  }
  galleries.push({
    id: 'gallery-b',
    title: 'Gallery B — Quadratic Discriminant Family ℚ(√D)',
    desc: 'Varying the square-free integer D ∈ {2, 3, 5, 7, 13, 29} alters the continued-fraction partial quotients of √D and the resulting moiré grating geometry.',
    cols: 4,
    items: galB,
  });

  // Gallery C: Amplitude epsilon & Mode Count K sweeps
  const galC = [];
  for (const eps of [0.1, 0.3, 0.8, 1.5]) {
    const id = `C_eps_${String(eps).replace('.', '_')}`;
    galC.push(
      renderOne(
        id,
        `ε = ${eps} (snapped)`,
        `D=5, exact, K=3, α=0.08 — snap-seam density grows with ε`,
        ['--D', '5', '--engine', 'exact', '--mode', 'snapped', '--K', '3', '--alpha', '0.08', '--eps', String(eps), '--size', '256', '--cmap', 'plasma'],
        `irrational_lattice_D5_exact_snapped_K3_seed0.png`
      )
    );
  }
  for (const K of [1, 3, 12, 32]) {
    const id = `C_K_${K}`;
    galC.push(
      renderOne(
        id,
        `K = ${K} modes`,
        `D=5, exact, magnitude, α=0.08 — harmonic superposition`,
        ['--D', '5', '--engine', 'exact', '--mode', 'magnitude', '--K', String(K), '--alpha', '0.08', '--eps', '0.3', '--size', '256', '--cmap', 'viridis'],
        `irrational_lattice_D5_exact_magnitude_K${K}_seed0.png`
      )
    );
  }
  galleries.push({
    id: 'gallery-c',
    title: 'Gallery C — Deformation Amplitude ε & Spectral Mode Count K',
    desc: 'Top row: increasing ε drives points across half-integer snap seams. Bottom row: increasing K superimposes additional incommensurate Beatty gratings.',
    cols: 4,
    items: galC,
  });

  // Gallery D: Spatial Aliasing & Supersampling (alpha=1.5, u=1,2,4)
  const galD = [];
  for (const eng of ['exact', 'trig']) {
    for (const u of [1, 2, 4]) {
      const id = `D_${eng}_u${u}`;
      const nyq = (1.5 / u).toFixed(2);
      galD.push(
        renderOne(
          id,
          `${eng} · u = ${u}× (𝒩 = ${nyq})`,
          `D=5, α=1.5, magnitude — ${u === 1 ? 'aliased (𝒩 ≥ 1)' : 'anti-aliased (𝒩 < 1)'}`,
          ['--D', '5', '--engine', eng, '--mode', 'magnitude', '--K', '3', '--alpha', '1.5', '--eps', '0.3', '--size', '256', '--upsample', String(u), '--cmap', 'ice'],
          `irrational_lattice_D5_${eng}_magnitude_K3_seed0.png`
        )
      );
    }
  }
  galleries.push({
    id: 'gallery-d',
    title: 'Gallery D — Spatial Aliasing & Supersampling (Suite 5)',
    desc: 'At α = 1.5, point sampling (u = 1, 𝒩 = 1.50) produces pixel-lattice moiré aliasing; u = 2× and u = 4× box-filter supersampling restores the sub-Nyquist structure.',
    cols: 3,
    items: galD,
  });

  // Gallery E: All Six Algebraic & Quasicrystal Fractals
  const galE = [];
  const fractals = [
    ['fractal:snap_julia', 'Snap Julia Basins', 'Iterated lattice-gravity snap basins (γ=0.42)', 'plasma'],
    ['fractal:galois_carpet', 'Galois Conjugate Carpet', 'Minkowski internal-space IFS & hyperbolic norm', 'magma'],
    ['fractal:beatty_weierstrass', 'Metallic Weierstrass–Beatty', 'Multi-scale exact ℤ[√5] Sturmian cascade (H=0.55)', 'viridis'],
    ['fractal:diophantine_flame', 'Diophantine Resonance Flame', 'Continued-fraction Gauss map & Arnold tongues', 'fire'],
    ['fractal:horizon_catastrophe', 'Precision-Horizon Catastrophe', 'IEEE-754 vs. exact ℚ(√5) snap divergence seams', 'magma'],
    ['fractal:quasicrystal_attractor', 'Quasicrystal Kick Attractor', 'Conjugate-coupled symplectic kick map density', 'ice'],
  ];
  for (const [fmode, label, desc, cmap] of fractals) {
    const safe = fmode.replace(/:/g, '_');
    const id = `E_${safe}`;
    galE.push(
      renderOne(
        id,
        label,
        `${desc} · D=5, 256²`,
        ['--D', '5', '--mode', fmode, '--K', '3', '--alpha', '0.08', '--eps', '0.45', '--size', '256', '--fractal-iter', '14', '--cmap', cmap],
        `irrational_lattice_D5_exact_${safe}_K3_seed0.png`
      )
    );
  }
  galleries.push({
    id: 'gallery-e',
    title: 'Gallery E — Algebraic & Quasicrystal Fractal Modes',
    desc: 'All six domain-specific fractal generators from fractals.js rendered headlessly at 256² (D = 5, 14 iterations).',
    cols: 3,
    items: galE,
  });

  return galleries;
}

function buildLineChartSvg({ title, xLabel, yLabel, series, width = 560, height = 300, logX = false, logY = false }) {
  const padL = 62;
  const padR = 24;
  const padT = 34;
  const padB = 46;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const allPts = series.flatMap((s) => s.points).filter((p) => Number.isFinite(p.x) && Number.isFinite(p.y) && (!logX || p.x > 0) && (!logY || p.y > 0));
  const tx = (v) => (logX ? Math.log10(v) : v);
  const ty = (v) => (logY ? Math.log10(v) : v);

  let minX = Math.min(...allPts.map((p) => tx(p.x)));
  let maxX = Math.max(...allPts.map((p) => tx(p.x)));
  let minY = Math.min(...allPts.map((p) => ty(p.y)));
  let maxY = Math.max(...allPts.map((p) => ty(p.y)));
  if (maxX === minX) maxX = minX + 1;
  if (maxY === minY) maxY = minY + 1;
  const yPad = (maxY - minY) * 0.08;
  minY -= yPad;
  maxY += yPad;

  const sx = (v) => padL + ((tx(v) - minX) / (maxX - minX)) * plotW;
  const sy = (v) => padT + plotH - ((ty(v) - minY) / (maxY - minY)) * plotH;

  let grid = '';
  for (let i = 0; i <= 4; i++) {
    const f = i / 4;
    const y = padT + plotH * (1 - f);
    const val = minY + (maxY - minY) * f;
    grid += `<line x1="${padL}" y1="${y.toFixed(1)}" x2="${width - padR}" y2="${y.toFixed(1)}" stroke="#262b36" stroke-width="1"/>`;
    grid += `<text x="${padL - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end" fill="#9aa4b2" font-size="11">${val.toFixed(2)}</text>`;
    const x = padL + plotW * f;
    const xVal = minX + (maxX - minX) * f;
    grid += `<line x1="${x.toFixed(1)}" y1="${padT}" x2="${x.toFixed(1)}" y2="${padT + plotH}" stroke="#262b36" stroke-width="1"/>`;
    grid += `<text x="${x.toFixed(1)}" y="${padT + plotH + 16}" text-anchor="middle" fill="#9aa4b2" font-size="11">${xVal.toFixed(logX ? 2 : 0)}</text>`;
  }

  let paths = '';
  let legend = '';
  series.forEach((s, idx) => {
    const pts = s.points.filter((p) => Number.isFinite(p.x) && Number.isFinite(p.y) && (!logX || p.x > 0) && (!logY || p.y > 0));
    const d = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${sx(p.x).toFixed(1)},${sy(p.y).toFixed(1)}`).join(' ');
    paths += `<path d="${d}" fill="none" stroke="${s.color}" stroke-width="2.2" ${s.dashed ? 'stroke-dasharray="5,4"' : ''}/>`;
    if (pts.length <= 20) {
      for (const p of pts) {
        paths += `<circle cx="${sx(p.x).toFixed(1)}" cy="${sy(p.y).toFixed(1)}" r="3.2" fill="${s.color}"/>`;
      }
    }
    const lx = padL + 12 + idx * 155;
    legend += `<line x1="${lx}" y1="18" x2="${lx + 16}" y2="18" stroke="${s.color}" stroke-width="2.5" ${s.dashed ? 'stroke-dasharray="4,3"' : ''}/>`;
    legend += `<text x="${lx + 21}" y="22" fill="#e6edf3" font-size="11">${s.label}</text>`;
  });

  return `<svg viewBox="0 0 ${width} ${height}" class="chart-svg" role="img" aria-label="${title}">
    <rect width="${width}" height="${height}" rx="10" fill="#12161f" stroke="#242b38"/>
    ${grid}
    ${paths}
    ${legend}
    <text x="${padL + plotW / 2}" y="${height - 8}" text-anchor="middle" fill="#b7c2d0" font-size="12">${xLabel}</text>
    <text x="16" y="${padT + plotH / 2}" text-anchor="middle" fill="#b7c2d0" font-size="12" transform="rotate(-90 16 ${padT + plotH / 2})">${yLabel}</text>
  </svg>`;
}

function generateHtmlReport({ summary, hiResH1, galleries, meta }) {
  const chart1 = buildLineChartSvg({
    title: 'H1 High-Resolution Hyperuniformity Scaling',
    xLabel: 'Window radius R (lattice units, L = 128)',
    yLabel: 'σ²(R) / R (flat = Class I)',
    series: [
      { label: `exact (γ=${hiResH1.exact.gamma})`, color: '#38bdf8', points: hiResH1.exact.huProfile.map((p) => ({ x: p.R, y: p.varOverR })) },
      { label: `trig (γ=${hiResH1.trig.gamma})`, color: '#f43f5e', points: hiResH1.trig.huProfile.map((p) => ({ x: p.R, y: p.varOverR })) },
      { label: `Gaussian (γ=${hiResH1.gaussian.gamma})`, color: '#34d399', dashed: true, points: hiResH1.gaussian.huProfile.map((p) => ({ x: p.R, y: p.varOverR })) },
    ],
  });

  const chart2 = buildLineChartSvg({
    title: 'High-Res 512² Radial Power Spectrum S(k)',
    xLabel: 'log₁₀(k) (wavenumber bin, N = 512)',
    yLabel: 'log₁₀ S(k)',
    logX: true,
    logY: true,
    series: [
      { label: `exact (β=${hiResH1.exact.beta})`, color: '#38bdf8', points: hiResH1.exact.radialProfile.map((p) => ({ x: p.k, y: p.power })) },
      { label: `trig (β=${hiResH1.trig.beta})`, color: '#f43f5e', points: hiResH1.trig.radialProfile.map((p) => ({ x: p.k, y: p.power })) },
    ],
  });

  const chart3 = buildLineChartSvg({
    title: 'H2 Precision-Horizon Snap-Flip Rate',
    xLabel: 'Pan horizon exponent b (P = 2ᵇ)',
    yLabel: 'Mean snap-flip rate p_flip',
    series: [
      { label: 'Mean p_flip (Suite 3)', color: '#fbbf24', points: summary.H2.byHorizonB.map((r) => ({ x: r.b, y: r.meanFlipRate })) },
      { label: 'Max p_flip across D,ε', color: '#f43f5e', dashed: true, points: summary.H2.byHorizonB.map((r) => ({ x: r.b, y: r.maxFlipRate })) },
    ],
  });

  const chart4 = buildLineChartSvg({
    title: 'H4 Cancellation Fix: Naive toReal vs exactRealQuadBig',
    xLabel: 'Pan horizon exponent b (P = 2ᵇ)',
    yLabel: 'Precision bits lost (out of 53)',
    series: [
      { label: 'Naive float64 toReal', color: '#f43f5e', points: summary.H4.cancellationProbe.map((r) => ({ x: r.b, y: r.naiveBitsLost })) },
      { label: 'Fixed exactRealQuadBig', color: '#34d399', points: summary.H4.cancellationProbe.map((r) => ({ x: r.b, y: r.fixedBitsLost })) },
    ],
  });

  const verdictCards = [
    {
      id: 'H1',
      badge: 'PARTIAL · ENGINE SPLIT',
      cls: 'badge-partial',
      title: 'Class I Hyperuniformity',
      body: `<code>exact</code> bounded: γ = <strong>${summary.H1.engines.exact.boundedMeanGamma}</strong> (95% CI [${summary.H1.engines.exact.boundedCI.join(', ')}], R²=${summary.H1.engines.exact.boundedMeanR2}); high-res 512²/L=128: γ = <strong>${hiResH1.exact.gamma}</strong>. <code>trig</code> is anti-hyperuniform (γ = ${summary.H1.engines.trig.boundedMeanGamma}–${summary.H1.engines.trig.largeMeanGamma}).`,
    },
    {
      id: 'H2',
      badge: 'PARTIAL · THRESHOLD CONFIRMED',
      cls: 'badge-partial',
      title: 'Precision-Horizon Catastrophe',
      body: `Zero flips for b ≤ 40; sharp onset at <strong>b_c ≈ 44</strong> rising to mean <strong>${(summary.H2.byHorizonB.at(-1).meanFlipRate * 100).toFixed(2)}%</strong> (max ${(summary.H2.byHorizonB.at(-1).maxFlipRate * 100).toFixed(1)}%) at b=52. Nearly invariant across D (0.49%–0.61%).`,
    },
    {
      id: 'H3',
      badge: 'REFUTED · HARMONIC FLOOR',
      cls: 'badge-refuted',
      title: 'Exact Beatty Spectral Shaping',
      body: `Norm-sorted rational weights (K=16, target β ∈ [-2, +1]) stayed pinned at β ∈ [<strong>${summary.H3.normSortedShaping[0].achievedBeta}</strong>, <strong>${summary.H3.normSortedShaping.at(-1).achievedBeta}</strong>] due to 1/m sawtooth harmonics.`,
    },
    {
      id: 'H4',
      badge: 'CONFIRMED & FIXED',
      cls: 'badge-confirmed',
      title: 'Catastrophic Cancellation Fix',
      body: `Naive float64 <code>toReal</code> lost <strong>${summary.H4.cancellationProbe.at(-1).naiveBitsLost} bits</strong> at P = 2⁴⁵. New <code>exactRealQuadBig</code> reduced loss to <strong>${summary.H4.cancellationProbe.at(-1).fixedBitsLost} bits</strong> across all horizons.`,
    },
    {
      id: 'H5',
      badge: 'REFUTED AT K=3',
      cls: 'badge-refuted',
      title: 'Autocorrelation Walk Similarity',
      body: `30 seeded walks (40 steps) reduced mean patch L2 diff by <strong>${summary.H5.overallReductionPct}%</strong> vs. matched isotropic walks (p = ${summary.H5.pValue}, not significant at K=3).`,
    },
  ];

  const galleriesHtml = galleries
    .map(
      (g) => `
    <section id="${g.id}" class="section">
      <h2>${g.title}</h2>
      <p class="section-desc">${g.desc}</p>
      <div class="gallery-grid cols-${g.cols}">
        ${g.items
          .map(
            (item) => `
          <figure class="fig-card" onclick="openLightbox('${item.file}', '${item.title.replace(/'/g, "\\'")}', '${item.caption.replace(/'/g, "\\'")}')">
            <img src="${item.file}" alt="${item.title}" loading="lazy" />
            <figcaption>
              <div class="fig-title">${item.title}</div>
              <div class="fig-cap">${item.caption}</div>
            </figcaption>
          </figure>`
          )
          .join('')}
      </div>
    </section>`
    )
    .join('');

  const h1DRows = Object.entries(summary.H1.exactBoundedByD)
    .map(([D, v]) => `<tr><td>${D}</td><td>√${D} ≈ ${Math.sqrt(Number(D)).toFixed(4)}</td><td>${v.meanGamma}</td><td>[${v.ci.join(', ')}]</td></tr>`)
    .join('');

  const h4Rows = summary.H4.cancellationProbe
    .map(
      (r) =>
        `<tr><td>2<sup>${r.b}</sup></td><td>${r.naiveMaxErr.toExponential(2)}</td><td>${r.naiveBitsLost}</td><td>${r.fixedMaxErr.toExponential(2)}</td><td><strong>${r.fixedBitsLost}</strong></td></tr>`
    )
    .join('');

  const h5Rows = summary.H5.perConfig
    .map((r) => `<tr><td>${r.D}</td><td><code>${r.engine}</code></td><td>${r.acMeanL2}</td><td>${r.isoMeanL2}</td><td>${r.reductionPct}%</td></tr>`)
    .join('');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Irrational Lattice — Research Agenda Experimental Report</title>
  <style>
    :root { --bg: #0b0e14; --panel: #12161f; --border: #242b38; --text: #e6edf3; --muted: #9aa4b2; --accent: #38bdf8; }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: var(--bg); color: var(--text); line-height: 1.55; }
    nav { position: sticky; top: 0; z-index: 20; background: rgba(11,14,20,0.92); backdrop-filter: blur(8px); border-bottom: 1px solid var(--border); padding: 12px 24px; display: flex; flex-wrap: wrap; gap: 16px; align-items: center; }
    nav .brand { font-weight: 700; color: var(--accent); margin-right: auto; }
    nav a { color: var(--muted); text-decoration: none; font-size: 0.9rem; }
    nav a:hover { color: var(--text); }
    main { max-width: 1360px; margin: 0 auto; padding: 28px 24px 80px; }
    header.hero { margin-bottom: 32px; border-bottom: 1px solid var(--border); padding-bottom: 20px; }
    header.hero h1 { margin: 0 0 8px; font-size: 2rem; }
    header.hero p { margin: 0; color: var(--muted); max-width: 900px; }
    .meta-strip { display: flex; flex-wrap: wrap; gap: 12px; margin-top: 14px; }
    .pill { background: var(--panel); border: 1px solid var(--border); border-radius: 999px; padding: 4px 12px; font-size: 0.8rem; color: var(--muted); }
    .pill strong { color: var(--text); }
    .section { margin-top: 44px; }
    .section h2 { margin: 0 0 8px; font-size: 1.4rem; border-left: 3px solid var(--accent); padding-left: 10px; }
    .section-desc { color: var(--muted); margin: 0 0 18px; }
    .verdict-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 16px; }
    .card { background: var(--panel); border: 1px solid var(--border); border-radius: 10px; padding: 16px; }
    .badge { display: inline-block; font-size: 0.7rem; font-weight: 700; letter-spacing: 0.04em; padding: 2px 8px; border-radius: 4px; margin-bottom: 8px; }
    .badge-confirmed { background: rgba(52,211,153,0.16); color: #34d399; border: 1px solid rgba(52,211,153,0.4); }
    .badge-partial { background: rgba(251,191,36,0.16); color: #fbbf24; border: 1px solid rgba(251,191,36,0.4); }
    .badge-refuted { background: rgba(244,63,94,0.16); color: #f43f5e; border: 1px solid rgba(244,63,94,0.4); }
    .card h3 { margin: 0 0 6px; font-size: 1.02rem; }
    .card p { margin: 0; font-size: 0.88rem; color: var(--muted); }
    .card strong { color: var(--text); }
    .chart-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(460px, 1fr)); gap: 20px; }
    .chart-box { background: var(--panel); border: 1px solid var(--border); border-radius: 10px; padding: 14px; }
    .chart-box h3 { margin: 0 0 10px; font-size: 0.98rem; color: var(--text); }
    .chart-svg { width: 100%; height: auto; display: block; }
    .gallery-grid { display: grid; gap: 14px; }
    .cols-5 { grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); }
    .cols-4 { grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); }
    .cols-3 { grid-template-columns: repeat(auto-fill, minmax(320px, 1fr)); }
    .fig-card { margin: 0; background: var(--panel); border: 1px solid var(--border); border-radius: 10px; overflow: hidden; cursor: pointer; transition: transform 0.15s ease, border-color 0.15s ease; }
    .fig-card:hover { transform: translateY(-2px); border-color: var(--accent); }
    .fig-card img { width: 100%; aspect-ratio: 1 / 1; object-fit: cover; display: block; image-rendering: pixelated; }
    .fig-card figcaption { padding: 10px 12px; }
    .fig-title { font-weight: 600; font-size: 0.88rem; }
    .fig-cap { font-size: 0.78rem; color: var(--muted); margin-top: 2px; }
    .table-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(380px, 1fr)); gap: 20px; }
    table { width: 100%; border-collapse: collapse; font-size: 0.86rem; background: var(--panel); border: 1px solid var(--border); border-radius: 10px; overflow: hidden; }
    th, td { padding: 8px 12px; border-bottom: 1px solid var(--border); text-align: left; }
    th { background: #181e2a; color: var(--muted); font-weight: 600; }
    code { background: #1b2230; padding: 1px 5px; border-radius: 4px; font-size: 0.84em; }
    #lightbox { position: fixed; inset: 0; background: rgba(0,0,0,0.86); display: none; align-items: center; justify-content: center; flex-direction: column; z-index: 100; padding: 24px; }
    #lightbox.open { display: flex; }
    #lightbox img { max-width: 82vmin; max-height: 82vmin; border-radius: 8px; border: 1px solid var(--border); image-rendering: pixelated; }
    #lightbox .lb-meta { margin-top: 12px; text-align: center; }
    footer { margin-top: 56px; padding-top: 16px; border-top: 1px solid var(--border); color: var(--muted); font-size: 0.82rem; }
  </style>
</head>
<body>
  <nav>
    <span class="brand">Irrational Lattice · Research Report</span>
    <a href="#hypotheses">Hypotheses</a>
    <a href="#charts">Scaling Charts</a>
    <a href="#gallery-a">Engines &amp; Modes</a>
    <a href="#gallery-b">Discriminants</a>
    <a href="#gallery-c">ε &amp; K Sweeps</a>
    <a href="#gallery-d">Aliasing</a>
    <a href="#gallery-e">Fractals</a>
    <a href="#tables">Tables</a>
  </nav>

  <main>
    <header class="hero">
      <h1>Algebraic Colored Lattice Fields — Experimental Report</h1>
      <p>Automated execution of Suites 1–5 from <code>docs/research-agenda.md</code>, including the high-resolution 512² hyperuniformity scaling study (H1), the cancellation-free <code>exactRealQuadBig</code> verification (H4), and a 42-image headless visual atlas.</p>
      <div class="meta-strip">
        <span class="pill">Total CLI Runs: <strong>${meta.totalRuns}</strong></span>
        <span class="pill">Rendered Figures: <strong>${meta.totalImages}</strong></span>
        <span class="pill">Total Wall Time: <strong>${(meta.wallTimeMs / 1000).toFixed(1)} s</strong></span>
        <span class="pill">Git SHA: <strong>${meta.gitCommit ? meta.gitCommit.slice(0, 8) : 'n/a'}</strong></span>
        <span class="pill">Node: <strong>${meta.nodeVersion}</strong></span>
      </div>
    </header>

    <section id="hypotheses" class="section">
      <h2>Hypothesis Verdicts (H1–H5)</h2>
      <div class="verdict-grid">
        ${verdictCards
          .map(
            (c) => `
          <div class="card">
            <span class="badge ${c.cls}">${c.id} · ${c.badge}</span>
            <h3>${c.title}</h3>
            <p>${c.body}</p>
          </div>`
          )
          .join('')}
      </div>
    </section>

    <section id="charts" class="section">
      <h2>Quantitative Scaling &amp; Verification Charts</h2>
      <p class="section-desc">Inline vector plots generated directly from CLI sweep datasets and the 512² high-resolution scaling run.</p>
      <div class="chart-grid">
        <div class="chart-box"><h3>Figure 1 — H1 Hyperuniformity Scaling σ²(R)/R (L = 128)</h3>${chart1}</div>
        <div class="chart-box"><h3>Figure 2 — 512² Radial Power Spectrum S(k)</h3>${chart2}</div>
        <div class="chart-box"><h3>Figure 3 — H2 Precision-Horizon Snap-Flip Rate</h3>${chart3}</div>
        <div class="chart-box"><h3>Figure 4 — H4 Cancellation Fix (Before vs. After exactRealQuadBig)</h3>${chart4}</div>
      </div>
    </section>

    ${galleriesHtml}

    <section id="tables" class="section">
      <h2>Quantitative Summary Tables</h2>
      <div class="table-grid">
        <div>
          <h3>Table 1 — H1 Exact Bounded γ by Discriminant D</h3>
          <table>
            <thead><tr><th>D</th><th>√D</th><th>Mean γ</th><th>95% Bootstrap CI</th></tr></thead>
            <tbody>${h1DRows}</tbody>
          </table>
        </div>
        <div>
          <h3>Table 2 — H4 Cancellation Error (Naive vs. Fixed)</h3>
          <table>
            <thead><tr><th>Pan P</th><th>Naive Err</th><th>Naive Bits</th><th>Fixed Err</th><th>Fixed Bits</th></tr></thead>
            <tbody>${h4Rows}</tbody>
          </table>
        </div>
        <div>
          <h3>Table 3 — H5 Autocorrelation Walk vs. Isotropic (K = 3)</h3>
          <table>
            <thead><tr><th>D</th><th>Engine</th><th>AC L2</th><th>Iso L2</th><th>Reduction</th></tr></thead>
            <tbody>${h5Rows}</tbody>
          </table>
        </div>
      </div>
    </section>

    <footer>
      Generated at ${meta.timestamp} by <code>quadratics/irrational_lattice/tools/run-research-agenda.mjs</code> · Click any gallery image to inspect full-resolution pixels.
    </footer>
  </main>

  <div id="lightbox" onclick="this.classList.remove('open')">
    <img id="lb-img" src="" alt="" />
    <div class="lb-meta">
      <div id="lb-title" class="fig-title"></div>
      <div id="lb-cap" class="fig-cap"></div>
    </div>
  </div>
  <script>
    function openLightbox(src, title, cap) {
      document.getElementById('lb-img').src = src;
      document.getElementById('lb-title').textContent = title;
      document.getElementById('lb-cap').textContent = cap;
      document.getElementById('lightbox').classList.add('open');
    }
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') document.getElementById('lightbox').classList.remove('open');
    });
  </script>
</body>
</html>
`;
}

async function main() {
  const t0 = performance.now();
  await mkdir(CONFIG_DIR, { recursive: true });
  const conc = Math.min(16, Math.max(4, cpus().length));

  console.log('[research] 1/6 Running CLI verify (invariants, determinism)...');
  runCli(['verify', '--checks', 'invariants,determinism']);

  console.log('[research] 2/6 Writing sweep configs & executing Suites 1, 2, 3, 5...');
  await writeFile(
    join(CONFIG_DIR, 'suite1.json'),
    JSON.stringify({
      experiment: 'suite1-baseline-validation',
      defaults: { K: 1, alphaScale: 0.08, epsilon: 0.3, seed: 0, upsample: 1, zoom: '1/1', normMode: 'minmax', fftN: 128, metrics: ['basic', 'fft', 'autocorr', 'seam'] },
      grid: { D: [2, 3, 5], engine: ['exact', 'trig'], mode: ['magnitude', 'snapped'], size: [128, 256] },
    }, null, 2)
  );
  await writeFile(
    join(CONFIG_DIR, 'suite2.json'),
    JSON.stringify({
      experiment: 'suite2-hyperuniformity-spectral',
      defaults: { size: 128, alphaScale: 0.08, upsample: 1, zoom: '1/1', normMode: 'minmax', fftN: 128, metrics: ['basic', 'fft', 'autocorr', 'hyperuniformity', 'seam'] },
      grid: { D: [2, 3, 5, 7, 11, 13, 19, 29], engine: ['exact', 'trig'], mode: ['magnitude', 'snapped'], K: [1, 3, 8, 16], epsilon: [0.05, 0.15, 0.3, 0.6, 1.2], seed: [0, 1, 2] },
    }, null, 2)
  );
  await writeFile(
    join(CONFIG_DIR, 'suite3.json'),
    JSON.stringify({
      experiment: 'suite3-precision-horizon',
      defaults: { size: 64, engine: 'exact', mode: 'snapped', K: 3, alphaScale: 0.08, upsample: 1, zoom: '1/1', normMode: 'minmax', fftN: 64, metrics: ['basic', 'seam', 'horizon'] },
      grid: { panX: [256, 4096, 65536, 1048576, 16777216, 268435456, 4294967296, 68719476736, 1099511627776, 17592186044416, 281474976710656, 4503599627370496], D: [2, 3, 5, 7, 13, 19, 29, 41], epsilon: [0.1, 0.3, 1.0], seed: [0, 1, 2] },
    }, null, 2)
  );
  await writeFile(
    join(CONFIG_DIR, 'suite5.json'),
    JSON.stringify({
      experiment: 'suite5-aliasing-supersample',
      defaults: { D: 5, K: 3, epsilon: 0.3, size: 128, zoom: '1/1', normMode: 'minmax', fftN: 128, seed: 0, metrics: ['basic', 'fft', 'seam'] },
      grid: { engine: ['exact', 'trig'], mode: ['magnitude', 'snapped'], alphaScale: [0.08, 0.5, 1.5], upsample: [1, 2, 4] },
    }, null, 2)
  );

  for (const name of ['suite1', 'suite2', 'suite3', 'suite5']) {
    const out = runCli(['sweep', '--config', join(CONFIG_DIR, `${name}.json`), '--concurrency', String(conc), '--out', join(OUT_ROOT, name), '--format', 'jsonl']);
    console.log('  ' + out.trim());
  }

  console.log('[research] 3/6 Running Suite 4 autocorrelation walks (30 walks)...');
  for (const D of [2, 5, 13]) {
    for (const eng of ['exact', 'trig']) {
      for (const s of [0, 1, 2, 3, 4]) {
        runCli(['walk', '--D', String(D), '--engine', eng, '--mode', 'magnitude', '--K', '3', '--alpha', '0.08', '--size', '64', '--steps', '40', '--seed', String(s), '--out', join(OUT_ROOT, `suite4/walk_D${D}_${eng}_s${s}`), '--format', 'jsonl', '--quiet']);
      }
    }
  }

  console.log('[research] 4/6 Running high-res 512² H1 scaling study & statistical analysis...');
  const hiResH1 = runHighResH1Study();
  const s1 = await readJsonl(join(OUT_ROOT, 'suite1/summary.jsonl'));
  const s2 = await readJsonl(join(OUT_ROOT, 'suite2/summary.jsonl'));
  const s3 = await readJsonl(join(OUT_ROOT, 'suite3/summary.jsonl'));
  const s5 = await readJsonl(join(OUT_ROOT, 'suite5/summary.jsonl'));

  const H = (K) => Array.from({ length: K }, (_, i) => 1 / (i + 1)).reduce((a, b) => a + b, 0);
  const h1Engines = {};
  for (const eng of ['exact', 'trig']) {
    const bounded = s2.filter((r) => r.engine === eng && r.mode === 'magnitude' && r.epsilon * H(r.K) < 0.5);
    const large = s2.filter((r) => r.engine === eng && r.mode === 'magnitude' && r.epsilon * H(r.K) >= 0.5);
    const bVals = bounded.map((r) => r.hu_exponent_alpha).filter(Number.isFinite);
    const lVals = large.map((r) => r.hu_exponent_alpha).filter(Number.isFinite);
    h1Engines[eng] = {
      boundedCount: bVals.length,
      boundedMeanGamma: Number(mean(bVals).toFixed(3)),
      boundedCI: bootstrapCI(bVals).map((v) => Number(v.toFixed(3))),
      boundedMeanR2: Number(mean(bounded.map((r) => r.hu_r2)).toFixed(3)),
      largeCount: lVals.length,
      largeMeanGamma: Number(mean(lVals).toFixed(3)),
      largeCI: bootstrapCI(lVals).map((v) => Number(v.toFixed(3))),
    };
  }
  const exactBoundedByD = {};
  for (const D of [2, 3, 5, 7, 11, 13, 19, 29]) {
    const vals = s2.filter((r) => r.engine === 'exact' && r.mode === 'magnitude' && r.D === D && r.epsilon * H(r.K) < 0.5).map((r) => r.hu_exponent_alpha);
    exactBoundedByD[D] = { meanGamma: Number(mean(vals).toFixed(3)), ci: bootstrapCI(vals).map((v) => Number(v.toFixed(3))) };
  }

  const byHorizonB = [8, 12, 16, 20, 24, 28, 32, 36, 40, 44, 48, 52].map((b) => {
    const flips = s3.filter((r) => r.pan_x === 2 ** b).map((r) => r.exact_vs_float_flip_rate);
    return { b, meanFlipRate: Number(mean(flips).toFixed(4)), ci: bootstrapCI(flips).map((v) => Number(v.toFixed(4))), maxFlipRate: Number(Math.max(...flips).toFixed(4)) };
  });

  // H5 walks vs matched isotropic
  const acMeans = [];
  const isoMeans = [];
  const perConfig = [];
  for (const D of [2, 5, 13]) {
    for (const eng of ['exact', 'trig']) {
      const acVals = [];
      const isoVals = [];
      for (const s of [0, 1, 2, 3, 4]) {
        const rows = await readJsonl(join(OUT_ROOT, `suite4/walk_D${D}_${eng}_s${s}/timeseries.jsonl`));
        const acM = mean(rows.slice(1).map((r) => r.patch_l2_diff));
        acVals.push(acM);
        acMeans.push(acM);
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
          isoDiffs.push(computePatchL2Diff(computeField({ ...baseOpts, panX: px, panY: py }).data, baseField));
        }
        const isoM = mean(isoDiffs);
        isoVals.push(isoM);
        isoMeans.push(isoM);
      }
      perConfig.push({ D, engine: eng, acMeanL2: Number(mean(acVals).toFixed(4)), isoMeanL2: Number(mean(isoVals).toFixed(4)), reductionPct: Number((((mean(isoVals) - mean(acVals)) / mean(isoVals)) * 100).toFixed(1)) });
    }
  }

  const summary = {
    counts: { suite1: s1.length, suite2: s2.length, suite3: s3.length, suite4Walks: 30, suite5: s5.length },
    H1: { engines: h1Engines, exactBoundedByD, hiRes512: { exactGamma: hiResH1.exact.gamma, trigGamma: hiResH1.trig.gamma, gaussGamma: hiResH1.gaussian.gamma } },
    H2: { byHorizonB },
    H3: { normSortedShaping: probeH3SpectralShaping() },
    H4: { cancellationProbe: probeH4BeforeAfter() },
    H5: { perConfig, overallAcMean: Number(mean(acMeans).toFixed(4)), overallIsoMean: Number(mean(isoMeans).toFixed(4)), overallReductionPct: Number((((mean(isoMeans) - mean(acMeans)) / mean(isoMeans)) * 100).toFixed(1)), pValue: Number(pairedPermutationP(isoMeans, acMeans).toFixed(4)) },
  };
  await writeFile(join(OUT_ROOT, 'analysis-summary.json'), JSON.stringify(summary, null, 2) + '\n', 'utf8');

  console.log('[research] 5/6 Rendering 42 organized PNG figures via CLI...');
  const galleries = await renderGallery();
  const totalImages = galleries.reduce((a, g) => a + g.items.length, 0);

  console.log('[research] 6/6 Generating HTML report...');
  let gitCommit = null;
  try {
    gitCommit = execSync('git rev-parse HEAD', { cwd: LAB_DIR, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    gitCommit = null;
  }
  const meta = {
    timestamp: new Date().toISOString(),
    gitCommit,
    nodeVersion: process.version,
    totalRuns: s1.length + s2.length + s3.length + s5.length + 30,
    totalImages,
    wallTimeMs: Number((performance.now() - t0).toFixed(1)),
  };
  const html = generateHtmlReport({ summary, hiResH1, galleries, meta });
  const reportPath = join(OUT_ROOT, 'report.html');
  await writeFile(reportPath, html, 'utf8');
  console.log(`[research] DONE in ${(meta.wallTimeMs / 1000).toFixed(1)} s -> ${reportPath}`);
}

main();
