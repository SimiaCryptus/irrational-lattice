# Headless CLI and Automation Plan: Irrational Lattice

This document specifies an actionable, reproducible command-line interface (CLI) and headless automation harness for `quadratics/irrational_lattice/`, enabling high-throughput parameter sweeps, deterministic metric extraction, PNG rendering, and browser-parity verification without manual UI interaction.

---

## 1. Architecture & Runtime Strategy

### Browser Dependency Audit

| Source File   | Pure JS / Node-Safe Exports                                             | Browser / DOM Couplings                                                                                 | Notes                                                                             |
| ------------- | ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| `algebra.js`  | `isqrtBig`, `floorSqrtDBig`, `signQuadBig`, `roundQuadBig`, `QuadField` | **None**                                                                                                | Pure ES module (`BigInt` + `Math`)                                                |
| `field.js`    | `makeFrequencies`, `etaAt`, `etaExactAt`, `computeField`                | **None**                                                                                                | Imports only `algebra.js` & `rational.js`                                         |
| `fractals.js` | `computeFractalField`                                                   | **None**                                                                                                | Imports only `field.js`                                                           |
| `colormap.js` | `colormaps`, `colormaps2d`                                              | **None**                                                                                                | Pure RGB/HSV lookup tables                                                        |
| `fft.js`      | `computeFFT2D`                                                          | `renderFFT3D` uses `canvas.getContext('2d')`                                                            | Math export is 100% Node-safe                                                     |
| `autocorr.js` | `topAutocorrVectors`                                                    | **None** (uses `console.group`/`log`/`warn`)                                                            | Add a `quiet` option or log sink to suppress verbose stdout in batch sweeps       |
| `rational.js` | `rationalApprox`, `gcd`, `reduce`                                       | `wireRationalControls` uses `document.getElementById` & event listeners                                 | Pure helpers are Node-safe as long as `wireRationalControls` is not invoked       |
| `render.js`   | None                                                                    | `renderField` uses `canvas.getContext('2d')`, `createImageData`, `putImageData`                         | Works in Node with `canvas` (`^3.2.3`, already in root `package.json`) or `sharp` |
| `audio.js`    | None                                                                    | `window.AudioContext`, `requestAnimationFrame`, `performance.now`, `setTimeout`                         | Interactive sonification only; excluded from headless sweeps                      |
| `main.js`     | None                                                                    | Full DOM wiring, `window.location.hash`, `history.replaceState`, `rAF`, `Math.random()` in `acWalkStep` | UI controller; exercised via Playwright in `verify`                               |

### Recommended Strategy: **Hybrid (Pure Node.js Engine + Playwright Verifier)**

Because 100% of the mathematical core (`algebra.js`, `field.js`, `fractals.js`, `fft.js:computeFFT2D`, `autocorr.js:topAutocorrVectors`, `colormap.js`) is already pure ES modules with zero DOM or GPU dependencies — and the root repository already uses `"type": "module"`, Node `>=20.11.0`, `canvas`, and `sharp` — a **Hybrid** architecture is optimal:

1. **Primary execution (Pure Node.js)**: Directly imports the ES modules in Node.js (with `node:worker_threads` for multi-core sweeps) to evaluate fields, fractals, FFTs, autocorrelation vectors, and custom observables, and writes PNGs directly via `sharp` (or `canvas`).
1. **Verification & UI capture (Playwright)**: Launches headless Chromium against `index.html` (served over a local static server) only for `verify` (Node vs. browser pixel/metric parity and URL-hash round-trip checks) and optional `--ui-capture` screenshots (e.g., capturing the 3D FFT floating window).

| Axis                        | Pure Node.js                            | Playwright Only                       | **Hybrid (Recommended)**                         |
| --------------------------- | --------------------------------------- | ------------------------------------- | ------------------------------------------------ |
| **Throughput (256² sweep)** | ~50–200 runs/s across CPU cores         | ~2–10 runs/s (IPC + browser overhead) | **High** (Node for sweeps)                       |
| **Refactoring effort**      | Minimal (add pure analysis/PNG helpers) | Minimal (add `window.__LAB_API__`)    | **Low** (both are thin wrappers)                 |
| **GPU / WebGL support**     | N/A (lab is CPU-only)                   | Full                                  | Full when needed                                 |
| **UI & hash parity risk**   | Misses `main.js` DOM/hash bugs          | Zero parity risk                      | **Zero** (`verify` catches DOM/hash regressions) |

---

## 2. Code Decoupling & Refactoring Plan

All changes preserve `index.html` and the interactive UI with zero behavioral regressions:

1. **Extract pure RNG & walk step (`tools/rng.mjs` or `walk.js`)**:
   - Factor the autocorrelation walk step out of `main.js:acWalkStep()` into a pure function `stepAutocorrWalk(panX, panY, vectors, rng = Math.random)` so the CLI can inject a seeded PRNG while `main.js` keeps its existing behavior.
1. **Silenceable logging in `autocorr.js:topAutocorrVectors()`**:
   - Add an optional 6th parameter `opts = { verbose: true }` (default `true` for UI backward compatibility; `false` in CLI) so batch sweeps do not flood stdout with `console.group`/`console.log`.
   - Remove the unused `import { computeFFT2D } from './fft.js';` on line 8.
1. **Deduplicate `BigInt` helpers in `fractals.js`**:
   - Import `isqrtBig`, `floorSqrtDBig`, and `signQuadBig` from `./algebra.js` instead of maintaining private copies.
1. **Add headless observables module (`tools/metrics.mjs`)**:
   - Pure Node.js module computing research metrics (radial power spectrum $S(k)$, spectral slope $\beta$, hyperuniformity number-variance $\sigma^2(R)$, snap-seam density, float64-vs-exact disagreement rate, box-counting dimension) on top of `computeField` / `computeFractalField` outputs without bloating the browser bundle.
1. **Expose a read-only Playwright hook in `main.js`** (5 lines, zero UI impact):
   - Attach `window.__IRRATIONAL_LATTICE__ = { getState: () => ({ opts: lastOpts, stats: lastResult && { rawMin: lastResult.rawMin, rawMax: lastResult.rawMax, irrRMS: lastResult.irrRMS, nyquistRatio: lastResult.nyquistRatio }, acVectors }), waitReady: ... }` so Playwright `verify` can assert exact numerical parity against the Node engine.
1. **Fix `main.js:hashToState()` `size` bug**:
   - Mirror restored `size` into `document.getElementById('sizeInput')` before `rationalControls.refresh()` so URL-hash round-trips reproduce non-256 grid sizes accurately.
1. **Packages & scripts**:
   - Zero new runtime dependencies needed for the Node CLI (`node:util` `parseArgs`, `node:worker_threads`, plus existing `sharp` / `canvas` in root `package.json`).
   - Add `playwright` as an optional `devDependency` for `verify` and UI snapshots.
   - Add convenience scripts in root `package.json` (or `quadratics/irrational_lattice/tools/`):
     - `"il:cli": "node quadratics/irrational_lattice/tools/cli.mjs"`

---

## 3. CLI Specification

### Invocation

```bash
node quadratics/irrational_lattice/tools/cli.mjs <subcommand> [options]
```

### Subcommands

1. `run` — Evaluate a single field or fractal configuration, compute spectral/autocorrelation/custom observables, and emit a JSON/JSONL/CSV summary (plus optional `.bin` / `.npy` raw `Float32Array` dump).
1. `sweep` — Execute a Cartesian grid or Latin-hypercube batch from a JSON config file across `(D, engine, mode, K, alphaScale, epsilon, seed, ...)` using `worker_threads` (`--concurrency`), streaming rows to `summary.jsonl` / `summary.csv`.
1. `walk` — Run a seeded deterministic autocorrelation random walk for `--steps` iterations, emitting per-step trajectory metrics to `timeseries.jsonl` / `.csv`.
1. `render` — Compute and write deterministic PNGs directly via `colormap.js` + `sharp` (fast path) or via Playwright `--ui-capture` (including 3D FFT subwindow and legend).
1. `verify` — Run automated parity and invariant checks: (a) Node vs. Playwright live-page numerical parity, (b) exact `BigInt` vs. float64 invariants (`roundQuadBig` bounds), (c) URL-hash serialization round-trip, and (d) determinism check.

### Flag Reference Table

| CLI Flag                             | Maps to (`docs/algorithm-and-math.md`)          | Type & Default                                  | Notes                                               |
| ------------------------------------ | ----------------------------------------------- | ----------------------------------------------- | --------------------------------------------------- |
| `--D`                                | $D$ (`field.js:D`)                              | int, default `5`                                | Square-free integer $> 1$                           |
| `--engine`                           | `engine` (`field.js:engine`)                    | `'exact' \| 'trig'`, default `'exact'`          | Field evaluation engine                             |
| `--mode`                             | `mode` (`main.js:mode`)                         | string, default `'magnitude'`                   | One of 5 field modes or 6 `fractal:*` modes         |
| `--K`                                | $K$ (`field.js:K`)                              | int, default `3`                                | Number of frequency modes                           |
| `--alpha`                            | $\alpha_{\text{scale}}$ (`field.js:alphaScale`) | float, default `0.08`                           | Frequency scale                                     |
| `--eps`                              | $\varepsilon$ (`field.js:epsilon`)              | float, default `0.30`                           | Deformation amplitude                               |
| `--seed`                             | $s$ (`field.js:seed`)                           | int, default `0`                                | Phase/frequency seed (also seeds walk PRNG)         |
| `--size`, `--width`, `--height`      | $S_{\text{grid}}, W, H$                         | int, default `256`                              | Square `--size` or rectangular `--width`/`--height` |
| `--upsample`                         | $u$ (`field.js:upsample`)                       | int `[1..8]`, default `1`                       | $u \times u$ supersampling factor                   |
| `--zoom`                             | $z_{\text{eff}}$ (`field.js:zoom`)              | float or `p/q`, default `1`                     | Supports exact rational syntax `11/10`              |
| `--pan-x`, `--pan-y`                 | $p_x, p_y$ (`field.js:panX,panY`)               | float or `p/q`, default `0`                     | Viewport center pan                                 |
| `--offset-x`, `--offset-y`           | $o_x, o_y$ (`field.js:offsetX,offsetY`)         | int, default `0`                                | Integer lattice offset                              |
| `--norm-mode`                        | `normMode` (`field.js:normMode`)                | `'minmax' \| 'analytic'`, default `'minmax'`    | Normalization scheme                                |
| `--fractal-iter`                     | $M_{\text{iter}}$ (`fractals.js:fractalIter`)   | int, default `14`                               | Fractal iteration / octave count                    |
| `--cmap`, `--cmap2d`                 | `cmap`, `cmap2d` (`render.js`)                  | string, defaults `'viridis'`, `'none'`          | 1D and 2D colormap for `render`                     |
| `--fft-n`                            | `maxN` (`fft.js`, `autocorr.js`)                | power-of-2 int, default `64`                    | FFT/autocorr grid size (allow up to `256` in CLI)   |
| `--metrics`                          | `tools/metrics.mjs`                             | comma-list, default `'basic,fft,autocorr'`      | Add `hyperuniformity,seam,horizon`                  |
| `--config`                           | JSON config path                                | string                                          | Overrides defaults; CLI flags override config       |
| `--steps`, `--sample-every`          | `walk` subcommand                               | int, defaults `100`, `1`                        | Walk length and logging cadence                     |
| `--concurrency`                      | `sweep` worker pool                             | int, default `os.cpus().length`                 | Parallel worker threads                             |
| `--out`                              | Output directory / file                         | string, default `./results/<run-id>`            | Destination for data and PNGs                       |
| `--format`                           | Output format                                   | `'jsonl' \| 'csv' \| 'json'`, default `'jsonl'` | Tabular/structured output format                    |
| `--headless`, `--timeout`, `--quiet` | Execution controls                              | bool `true`, ms `30000`, bool `false`           | Playwright mode, per-run timeout, log suppression   |

### Example `sweep` Config Schema (`sweep.json`)

```json
{
  "experiment": "exact-vs-trig-hyperuniformity",
  "defaults": {
    "size": 256,
    "upsample": 1,
    "zoom": "1/1",
    "normMode": "minmax",
    "fftN": 256,
    "metrics": ["basic", "fft", "autocorr", "hyperuniformity", "seam"]
  },
  "grid": {
    "D": [2, 3, 5, 7, 11, 13],
    "engine": ["exact", "trig"],
    "mode": ["magnitude", "snapped"],
    "K": [3, 8, 16],
    "alphaScale": [0.04, 0.08, 0.25],
    "epsilon": [0.1, 0.3, 0.75],
    "seed": [0, 1, 2, 3, 4]
  }
}
```

### Standard Exit Codes

| Code | Meaning                                                          |
| ---- | ---------------------------------------------------------------- |
| `0`  | Success (all runs / parity checks passed)                        |
| `1`  | Runtime or I/O error                                             |
| `2`  | Invalid CLI arguments or config schema validation failure        |
| `3`  | Verification / invariant assertion failure (`verify` subcommand) |
| `4`  | Timeout exceeded (`--timeout`)                                   |

---

## 4. Determinism, Reproducibility & Observability

1. **PRNG injection**: All field, fractal, FFT, and autocorrelation routines are already strictly deterministic. For `walk` (and any stochastic perturbed-lattice baseline in `docs/research-agenda.md`), inject a 32-bit **Mulberry32** PRNG seeded from `--seed` so `walk` trajectories and Monte Carlo baselines are bit-for-bit reproducible.
1. **Wall-clock independence**: The CLI never relies on `requestAnimationFrame` or frame-delta `dt`. Sweeps and walks advance in exact discrete step indices $t = 0, 1, \dots, T-1$.
1. **Run manifest (`run-meta.json`)**: Every CLI invocation writes a sidecar `run-meta.json` containing:
   - `runId`, ISO-8601 `timestamp`, `gitCommit` (and `gitDirty` flag),
   - `nodeVersion`, `platform`, `cpuCount`, and `playwrightVersion` (when used),
   - exact resolved `cliArgs` and `config` payload,
   - `wallTimeMs` and per-run timing percentiles (`p50`, `p95`).

---

## 5. Data Output Schema

### Per-Run Summary Row (`summary.jsonl` / `summary.csv`)

```json
{
  "run_id": "20261201-180000-a1b2",
  "D": 5,
  "engine": "exact",
  "mode": "snapped",
  "K": 3,
  "alpha_scale": 0.08,
  "epsilon": 0.3,
  "seed": 0,
  "width": 256,
  "height": 256,
  "upsample": 1,
  "zoom": 1.0,
  "pan_x": 0.0,
  "pan_y": 0.0,
  "raw_min": 0.000412,
  "raw_max": 0.706981,
  "mean": 0.38214,
  "std": 0.14102,
  "irr_rms": 128.41,
  "nyquist_ratio": 0.08,
  "ac_vec1_dx": 14.0,
  "ac_vec1_dy": -6.0,
  "ac_vec1_strength": 0.0124,
  "ac_vec2_dx": 6.0,
  "ac_vec2_dy": 14.0,
  "ac_vec2_strength": 0.0119,
  "spectral_slope_beta": -1.42,
  "hu_exponent_alpha": 1.85,
  "seam_fraction": 0.0431,
  "exact_vs_float_flip_rate": 0.0012,
  "compute_ms": 18.4
}
```

### Walk Time-Series Row (`timeseries.jsonl` / `timeseries.csv`)

Fields: `step`, `pan_x`, `pan_y`, `step_dx`, `step_dy`, `raw_min`, `raw_max`, `mean`, `std`, `irr_rms`, `ac_vec1_strength`, `patch_l2_diff` (L2 similarity between step $t$ and step $0$ viewport).

### Batch Directory Layout & `.gitignore`

```text
quadratics/irrational_lattice/results/
└── <run-id>/
    ├── run-meta.json
    ├── config.json
    ├── summary.jsonl          # or summary.csv
    ├── timeseries.jsonl       # for walk runs
    ├── spectra/               # optional radial S(k) CSVs
    └── figures/               # deterministic PNG renders
```

Add `quadratics/irrational_lattice/results/` to the repository `.gitignore` so large sweep dumps and PNG artifacts are never committed accidentally.

---

## 6. Implementation & Verification Checklist

### Phased Build Steps

1. **Phase 1 (MVP single-run CLI)**: Add `quiet` option to `autocorr.js`, deduplicate `BigInt` helpers in `fractals.js`, implement `tools/cli.mjs` supporting `run` and `render` (via `sharp`) with `run-meta.json`.
1. **Phase 2 (Parallel sweep & walk runner)**: Implement `sweep` with `worker_threads` pooling, `tools/rng.mjs` (Mulberry32), `walk` time-series output, and `tools/metrics.mjs` (radial $S(k)$, number variance $\sigma^2(R)$, seam & horizon divergence metrics).
1. **Phase 3 (Playwright parity & UI harness)**: Expose `window.__IRRATIONAL_LATTICE__` in `main.js`, fix `hashToState` `size` restoration, and implement `verify` + `--ui-capture` in Playwright.

### Smoke-Test Commands & Expected Assertions

```bash
# 1. Determinism check: two identical runs must produce byte-identical JSON
node quadratics/irrational_lattice/tools/cli.mjs run --D 5 --engine exact --mode snapped --size 128 --out /tmp/il_r1 --format json
node quadratics/irrational_lattice/tools/cli.mjs run --D 5 --engine exact --mode snapped --size 128 --out /tmp/il_r2 --format json
diff -u /tmp/il_r1/summary.json /tmp/il_r2/summary.json

# 2. Analytic invariant check: snapped residual must satisfy 0 <= raw_min <= raw_max <= sqrt(2)/2
node quadratics/irrational_lattice/tools/cli.mjs verify --checks invariants,determinism

# 3. Node vs. Playwright browser parity check (requires local static server or auto-spawn)
node quadratics/irrational_lattice/tools/cli.mjs verify --checks browser-parity,hash-roundtrip --timeout 30000
```

Expected performance budget (single CPU core, Node 22):

- `trig` engine, $256^2$, $K = 3$, $u = 1$: $< 25\text{ ms}$/run.
- `exact` engine, $256^2$, $K = 3$, $u = 1$: $< 150\text{ ms}$/run.
- 1,000-run parameter sweep across 8 cores: $< 30\text{ s}$ total wall time.
