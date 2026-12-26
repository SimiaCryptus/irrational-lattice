#!/usr/bin/env node
/* global Buffer, URL, URLSearchParams, console, process */
// Headless CLI for the Irrational Lattice lab.
// Subcommands: run | sweep | walk | render | verify

import { parseArgs } from 'node:util';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createWriteStream, existsSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { cpus, platform } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Worker } from 'node:worker_threads';
import { performance } from 'node:perf_hooks';
import http from 'node:http';

import { floorSqrtDBig, signQuadBig, roundQuadBig, exactRealQuadBig } from '../algebra.js';
import { stepAutocorrWalk } from '../walk.js';
import { createRng } from './rng.mjs';
import { computePatchL2Diff, collectMetrics } from './metrics.mjs';
import { renderFieldToPng } from './render-png.mjs';
import { evaluateConfig, runSingleTask } from './worker.mjs';
import { loadConfigInput, loadRecipesFile } from '../../../scripts/lib/experiment-cli-kit.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const LAB_DIR = resolve(__dirname, '..');
const WORKER_URL = new URL('./worker.mjs', import.meta.url);

const EXIT = {
  OK: 0,
  RUNTIME: 1,
  USAGE: 2,
  VERIFY_FAIL: 3,
  TIMEOUT: 4,
};

const VALID_ENGINES = new Set(['exact', 'trig']);
const VALID_NORM_MODES = new Set(['minmax', 'analytic']);
const VALID_FORMATS = new Set(['jsonl', 'csv', 'json']);
const VALID_MODES = new Set([
  'magnitude',
  'rational',
  'irrational',
  'conjugate',
  'snapped',
  'fractal:snap_julia',
  'fractal:galois_carpet',
  'fractal:beatty_weierstrass',
  'fractal:diophantine_flame',
  'fractal:horizon_catastrophe',
  'fractal:quasicrystal_attractor',
]);

function printHelp() {
  console.log(`Usage: node quadratics/irrational_lattice/tools/cli.mjs <subcommand> [options]

Subcommands:
  run      Evaluate a single configuration and emit summary metrics
  sweep    Execute a parameter grid from --config using worker_threads
  walk     Run a seeded autocorrelation random walk and emit trajectory rows
  render   Render a deterministic PNG via sharp (or Playwright with --ui-capture)
  verify   Run invariants, determinism, and optional Playwright parity checks

Common options:
  --D <int>             Square-free integer > 1 (default: 5)
  --engine <str>        exact | trig (default: exact)
  --mode <str>          magnitude | rational | irrational | conjugate | snapped | fractal:* (default: magnitude)
  --K <int>             Number of frequency modes (default: 3)
  --alpha <float>       Frequency scale alpha (default: 0.08)
  --eps <float>         Deformation amplitude epsilon (default: 0.30)
  --seed <int>          Phase/frequency and walk RNG seed (default: 0)
  --size <int>          Square grid size (default: 256)
  --width <int>         Explicit render width
  --height <int>        Explicit render height
  --upsample <int>      Supersampling factor 1..8 (default: 1)
  --zoom <num|p/q>      Effective zoom stride (default: 1)
  --pan-x <num|p/q>     Viewport center X (default: 0)
  --pan-y <num|p/q>     Viewport center Y (default: 0)
  --offset-x <int>      Integer lattice offset X (default: 0)
  --offset-y <int>      Integer lattice offset Y (default: 0)
  --norm-mode <str>     minmax | analytic (default: minmax)
  --fractal-iter <int>  Fractal iteration/octave count (default: 14)
  --cmap <str>          1D colormap for render (default: viridis)
  --cmap2d <str>        2D colormap for render (default: none)
  --fft-n <int>         FFT/autocorr power-of-2 size (default: 64)
  --metrics <list>      Comma-separated: basic,fft,autocorr,hyperuniformity,seam,horizon
  --config <path>       JSON config file (for run/sweep/walk/render)
  --steps <int>         Walk steps (default: 100)
  --sample-every <int>  Walk logging stride (default: 1)
  --concurrency <int>   Worker threads for sweep (default: CPU count)
  --checks <list>       For verify: invariants,determinism,browser-parity,hash-roundtrip
  --ui-capture          Use Playwright to capture full UI screenshot (render)
  --dump-raw            Write raw Float32Array binary file alongside summary (run)
  --out <path>          Output directory (default: quadratics/irrational_lattice/results/<run-id>)
  --format <str>        jsonl | csv | json (default: jsonl)
  --headless            Run Playwright headless (default: true)
  --timeout <ms>        Timeout in milliseconds (default: 30000)
  --quiet               Suppress progress output
  -h, --help            Show this help message
`);
}

function parseRational(val, fallback) {
  if (val === undefined || val === null || val === '') return fallback;
  if (typeof val === 'number') return Number.isFinite(val) ? val : fallback;
  const s = String(val).trim();
  if (s.includes('/')) {
    const [nStr, dStr] = s.split('/');
    const n = Number(nStr);
    const d = Number(dStr);
    if (Number.isFinite(n) && Number.isFinite(d) && d !== 0) return n / d;
    throw new Error(`Invalid rational value: ${val}`);
  }
  const num = Number(s);
  if (!Number.isFinite(num)) throw new Error(`Invalid numeric value: ${val}`);
  return num;
}

function parseIntStrict(val, name, fallback) {
  if (val === undefined || val === null || val === '') return fallback;
  const n = Number(val);
  if (!Number.isInteger(n)) throw new Error(`Expected integer for --${name}, got: ${val}`);
  return n;
}

function makeRunId() {
  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  const stamp = `${now.getUTCFullYear()}${pad(now.getUTCMonth() + 1)}${pad(now.getUTCDate())}-${pad(now.getUTCHours())}${pad(now.getUTCMinutes())}${pad(now.getUTCSeconds())}`;
  const rand = Math.floor(Math.random() * 0xffff)
    .toString(16)
    .padStart(4, '0');
  return `${stamp}-${rand}`;
}

function getGitMeta() {
  try {
    const commit = execSync('git rev-parse HEAD', { cwd: LAB_DIR, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    const status = execSync('git status --porcelain', { cwd: LAB_DIR, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    return { gitCommit: commit, gitDirty: status.length > 0 };
  } catch {
    return { gitCommit: null, gitDirty: null };
  }
}

function csvEscape(v) {
  if (v === null || v === undefined) return '';
  const s = String(v);
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function rowsToCsv(rows) {
  if (rows.length === 0) return '';
  const keys = Object.keys(rows[0]);
  const lines = [keys.join(',')];
  for (const r of rows) {
    lines.push(keys.map((k) => csvEscape(r[k])).join(','));
  }
  return lines.join('\n') + '\n';
}

function percentile(sorted, p) {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length));
  return sorted[idx];
}

function buildOpts(values, configDefaults = {}) {
  const D = parseIntStrict(values.D, 'D', configDefaults.D !== undefined ? Number(configDefaults.D) : 5);
  const engine = values.engine ?? configDefaults.engine ?? 'exact';
  const mode = values.mode ?? configDefaults.mode ?? 'magnitude';
  const K = parseIntStrict(values.K, 'K', configDefaults.K ?? 3);
  const alphaScale = parseRational(values.alpha, configDefaults.alphaScale ?? configDefaults.alpha ?? 0.08);
  const epsilon = parseRational(values.eps, configDefaults.epsilon ?? configDefaults.eps ?? 0.3);
  const seed = parseIntStrict(values.seed, 'seed', configDefaults.seed ?? 0);
  const size = parseIntStrict(values.size, 'size', configDefaults.size ?? 256);
  const width = parseIntStrict(values.width, 'width', configDefaults.width ?? size);
  const height = parseIntStrict(values.height, 'height', configDefaults.height ?? size);
  const upsample = parseIntStrict(values.upsample, 'upsample', configDefaults.upsample ?? 1);
  const zoom = parseRational(values.zoom, parseRational(configDefaults.zoom, 1));
  const panX = parseRational(values['pan-x'], parseRational(configDefaults.panX, 0));
  const panY = parseRational(values['pan-y'], parseRational(configDefaults.panY, 0));
  const offsetX = parseIntStrict(values['offset-x'], 'offset-x', configDefaults.offsetX ?? 0);
  const offsetY = parseIntStrict(values['offset-y'], 'offset-y', configDefaults.offsetY ?? 0);
  const normMode = values['norm-mode'] ?? configDefaults.normMode ?? 'minmax';
  const fractalIter = parseIntStrict(values['fractal-iter'], 'fractal-iter', configDefaults.fractalIter ?? 14);
  const cmap = values.cmap ?? configDefaults.cmap ?? 'viridis';
  const cmap2d = values.cmap2d ?? configDefaults.cmap2d ?? 'none';

  if (D < 2) throw new Error(`--D must be an integer >= 2, got ${D}`);
  if (!VALID_ENGINES.has(engine)) throw new Error(`Invalid --engine: ${engine}`);
  if (!VALID_MODES.has(mode)) throw new Error(`Invalid --mode: ${mode}`);
  if (K < 1) throw new Error(`--K must be >= 1, got ${K}`);
  if (width < 1 || height < 1) throw new Error(`Invalid dimensions: ${width}x${height}`);
  if (upsample < 1 || upsample > 8) throw new Error(`--upsample must be in [1, 8], got ${upsample}`);
  if (!VALID_NORM_MODES.has(normMode)) throw new Error(`Invalid --norm-mode: ${normMode}`);

  return {
    D,
    engine,
    mode,
    K,
    alphaScale,
    epsilon,
    eps: epsilon,
    seed,
    size,
    width,
    height,
    upsample,
    zoom,
    panX,
    panY,
    offsetX,
    offsetY,
    normMode,
    fractalIter,
    cmap,
    cmap2d,
  };
}

function parseMetricsList(val, configDefaults = {}) {
  if (val) return val.split(',').map((s) => s.trim()).filter(Boolean);
  if (Array.isArray(configDefaults.metrics)) return configDefaults.metrics;
  return ['basic', 'fft', 'autocorr'];
}

async function writeRunMeta(outDir, meta) {
  await writeFile(join(outDir, 'run-meta.json'), JSON.stringify(meta, null, 2) + '\n', 'utf8');
}

async function cmdRun(values, rawArgs) {
  const runId = makeRunId();
  const loadedCfg = values.config ? loadConfigInput(values.config) : null;
  const configDefaults = loadedCfg ? (loadedCfg.params?.defaults || loadedCfg.params || {}) : {};
  const opts = buildOpts(values, configDefaults);
  const format = values.format || 'jsonl';
  if (!VALID_FORMATS.has(format)) throw new Error(`Invalid --format: ${format}`);
  const fftN = parseIntStrict(values['fft-n'], 'fft-n', configDefaults.fftN ?? 64);
  const metricsList = parseMetricsList(values.metrics, configDefaults);
  const outDir = resolve(values.out || join(LAB_DIR, 'results', runId));
  await mkdir(outDir, { recursive: true });

  const t0 = performance.now();
  // Keep summary.json deterministic (wall-clock timing & runId go to run-meta.json).
  const includeTiming = format !== 'json';
  const { row, result, computeMs } = runSingleTask({
    opts,
    metricsList,
    fftN,
    runId: includeTiming ? runId : null,
    includeTiming,
  });

  const ext = format === 'csv' ? 'csv' : format === 'json' ? 'json' : 'jsonl';
  const summaryPath = join(outDir, `summary.${ext}`);
  if (format === 'json') {
    await writeFile(summaryPath, JSON.stringify(row, null, 2) + '\n', 'utf8');
  } else if (format === 'csv') {
    await writeFile(summaryPath, rowsToCsv([row]), 'utf8');
  } else {
    await writeFile(summaryPath, JSON.stringify(row) + '\n', 'utf8');
  }

  if (values['dump-raw']) {
    const rawBuf = Buffer.from(result.data.buffer, result.data.byteOffset, result.data.byteLength);
    await writeFile(join(outDir, 'field.f32.bin'), rawBuf);
  }

  const wallTimeMs = Number((performance.now() - t0).toFixed(3));
  await writeRunMeta(outDir, {
    runId,
    subcommand: 'run',
    timestamp: new Date().toISOString(),
    ...getGitMeta(),
    nodeVersion: process.version,
    platform: platform(),
    cpuCount: cpus().length,
    cliArgs: rawArgs,
    opts,
    metricsList,
    fftN,
    computeMs: Number(computeMs.toFixed(3)),
    wallTimeMs,
  });

  if (!values.quiet) {
    console.log(`[run] wrote ${summaryPath} (${wallTimeMs.toFixed(1)} ms)`);
  }
}

function expandGrid(defaults, grid) {
  const keys = Object.keys(grid || {});
  if (keys.length === 0) return [defaults];
  let combos = [{ ...defaults }];
  for (const key of keys) {
    const vals = Array.isArray(grid[key]) ? grid[key] : [grid[key]];
    const next = [];
    for (const base of combos) {
      for (const v of vals) {
        next.push({ ...base, [key]: v });
      }
    }
    combos = next;
  }
  return combos;
}

async function cmdSweep(values, rawArgs) {
  if (!values.config) throw new Error('sweep requires --config <path-to-sweep.json>');
  const runId = makeRunId();
  const config = JSON.parse(await readFile(values.config, 'utf8'));
  const format = values.format || 'jsonl';
  if (!VALID_FORMATS.has(format)) throw new Error(`Invalid --format: ${format}`);
  const concurrency = Math.max(1, parseIntStrict(values.concurrency, 'concurrency', cpus().length));
  const fftN = parseIntStrict(values['fft-n'], 'fft-n', config.defaults?.fftN ?? 64);
  const metricsList = parseMetricsList(values.metrics, config.defaults || {});
  const outDir = resolve(values.out || join(LAB_DIR, 'results', runId));
  await mkdir(outDir, { recursive: true });
  await writeFile(join(outDir, 'config.json'), JSON.stringify(config, null, 2) + '\n', 'utf8');

  const rawCombos = expandGrid(config.defaults || {}, config.grid || {});
  const tasks = rawCombos.map((c, idx) => ({
    id: idx,
    task: {
      opts: buildOpts(values, c),
      metricsList,
      fftN,
      runId,
      includeTiming: true,
    },
  }));

  const t0 = performance.now();
  const rows = new Array(tasks.length);
  const timings = [];
  const workerCount = Math.min(concurrency, tasks.length);

  if (workerCount <= 1) {
    for (const item of tasks) {
      const { row, computeMs } = runSingleTask(item.task);
      rows[item.id] = row;
      timings.push(computeMs);
    }
  } else {
    await new Promise((resolveAll, rejectAll) => {
      let nextIdx = 0;
      let done = 0;
      let failed = false;
      const workers = [];

      const cleanup = async () => {
        await Promise.all(workers.map((w) => w.terminate().catch(() => {})));
      };

      const dispatch = (worker) => {
        if (nextIdx >= tasks.length) return;
        const item = tasks[nextIdx++];
        worker.postMessage(item);
      };

      for (let i = 0; i < workerCount; i++) {
        const w = new Worker(WORKER_URL);
        workers.push(w);
        w.on('message', async (msg) => {
          if (failed) return;
          if (!msg.ok) {
            failed = true;
            await cleanup();
            rejectAll(new Error(msg.error));
            return;
          }
          rows[msg.id] = msg.row;
          timings.push(msg.computeMs);
          done++;
          if (done === tasks.length) {
            await cleanup();
            resolveAll();
          } else {
            dispatch(w);
          }
        });
        w.on('error', async (err) => {
          if (failed) return;
          failed = true;
          await cleanup();
          rejectAll(err);
        });
        dispatch(w);
      }
    });
  }

  const ext = format === 'csv' ? 'csv' : format === 'json' ? 'json' : 'jsonl';
  const summaryPath = join(outDir, `summary.${ext}`);
  if (format === 'json') {
    await writeFile(summaryPath, JSON.stringify(rows, null, 2) + '\n', 'utf8');
  } else if (format === 'csv') {
    await writeFile(summaryPath, rowsToCsv(rows), 'utf8');
  } else {
    const stream = createWriteStream(summaryPath, { encoding: 'utf8' });
    for (const r of rows) stream.write(JSON.stringify(r) + '\n');
    await new Promise((res, rej) => {
      stream.end();
      stream.on('finish', res);
      stream.on('error', rej);
    });
  }

  timings.sort((a, b) => a - b);
  const wallTimeMs = Number((performance.now() - t0).toFixed(3));
  await writeRunMeta(outDir, {
    runId,
    subcommand: 'sweep',
    experiment: config.experiment || null,
    timestamp: new Date().toISOString(),
    ...getGitMeta(),
    nodeVersion: process.version,
    platform: platform(),
    cpuCount: cpus().length,
    concurrency: workerCount,
    totalRuns: rows.length,
    cliArgs: rawArgs,
    timingMs: {
      p50: Number(percentile(timings, 50).toFixed(3)),
      p95: Number(percentile(timings, 95).toFixed(3)),
    },
    wallTimeMs,
  });

  if (!values.quiet) {
    console.log(`[sweep] ${rows.length} runs completed in ${wallTimeMs.toFixed(1)} ms -> ${summaryPath}`);
  }
}

async function cmdWalk(values, rawArgs) {
  const runId = makeRunId();
  const config = values.config ? JSON.parse(await readFile(values.config, 'utf8')) : {};
  const opts = buildOpts(values, config.defaults || config);
  const steps = parseIntStrict(values.steps, 'steps', config.steps ?? 100);
  const sampleEvery = Math.max(1, parseIntStrict(values['sample-every'], 'sample-every', config.sampleEvery ?? 1));
  const fftN = parseIntStrict(values['fft-n'], 'fft-n', config.defaults?.fftN ?? 64);
  const format = values.format || 'jsonl';
  if (!VALID_FORMATS.has(format)) throw new Error(`Invalid --format: ${format}`);
  const outDir = resolve(values.out || join(LAB_DIR, 'results', runId));
  await mkdir(outDir, { recursive: true });

  const t0 = performance.now();
  const rng = createRng(opts.seed);
  const metricSet = new Set(['basic', 'autocorr']);

  let panX = opts.panX;
  let panY = opts.panY;
  let baseData = null;
  let acVectors = null;
  const rows = [];

  for (let step = 0; step < steps; step++) {
    let stepDx = 0;
    let stepDy = 0;
    if (step > 0 && acVectors && acVectors.length > 0) {
      const next = stepAutocorrWalk(panX, panY, acVectors, rng);
      panX = next.panX;
      panY = next.panY;
      stepDx = next.dx;
      stepDy = next.dy;
    }

    const stepOpts = { ...opts, panX, panY };
    const result = evaluateConfig(stepOpts);
    if (step === 0) {
      baseData = new Float32Array(result.data);
      const { acVectors: vecs } = collectMetrics(stepOpts, result, metricSet, fftN);
      acVectors = vecs || [];
    }

    if (step % sampleEvery === 0) {
      const { metrics } = collectMetrics(stepOpts, result, new Set(['basic', 'autocorr']), fftN);
      rows.push({
        step,
        pan_x: panX,
        pan_y: panY,
        step_dx: stepDx,
        step_dy: stepDy,
        raw_min: metrics.raw_min,
        raw_max: metrics.raw_max,
        mean: metrics.mean,
        std: metrics.std,
        irr_rms: metrics.irr_rms,
        ac_vec1_strength: metrics.ac_vec1_strength,
        patch_l2_diff: step === 0 ? 0 : computePatchL2Diff(result.data, baseData),
      });
    }
  }

  const ext = format === 'csv' ? 'csv' : format === 'json' ? 'json' : 'jsonl';
  const outPath = join(outDir, `timeseries.${ext}`);
  if (format === 'json') {
    await writeFile(outPath, JSON.stringify(rows, null, 2) + '\n', 'utf8');
  } else if (format === 'csv') {
    await writeFile(outPath, rowsToCsv(rows), 'utf8');
  } else {
    await writeFile(outPath, rows.map((r) => JSON.stringify(r)).join('\n') + '\n', 'utf8');
  }

  const wallTimeMs = Number((performance.now() - t0).toFixed(3));
  await writeRunMeta(outDir, {
    runId,
    subcommand: 'walk',
    timestamp: new Date().toISOString(),
    ...getGitMeta(),
    nodeVersion: process.version,
    platform: platform(),
    cpuCount: cpus().length,
    cliArgs: rawArgs,
    opts,
    steps,
    sampleEvery,
    acVectors,
    wallTimeMs,
  });

  if (!values.quiet) {
    console.log(`[walk] ${steps} steps (${rows.length} rows) in ${wallTimeMs.toFixed(1)} ms -> ${outPath}`);
  }
}

async function startStaticServer(rootDir) {
  const mime = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.mjs': 'application/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.png': 'image/png',
  };
  const server = http.createServer(async (req, res) => {
    try {
      const reqPath = decodeURIComponent((req.url || '/').split('?')[0]);
      const rel = reqPath === '/' ? 'index.html' : reqPath.replace(/^\/+/, '');
      const fullPath = resolve(rootDir, rel);
      if (!fullPath.startsWith(rootDir) || !existsSync(fullPath)) {
        res.writeHead(404);
        res.end('Not Found');
        return;
      }
      const data = await readFile(fullPath);
      const ext = fullPath.slice(fullPath.lastIndexOf('.'));
      res.writeHead(200, { 'Content-Type': mime[ext] || 'application/octet-stream' });
      res.end(data);
    } catch (err) {
      res.writeHead(500);
      res.end(String(err));
    }
  });
  await new Promise((res) => server.listen(0, '127.0.0.1', res));
  const { port } = server.address();
  return { server, url: `http://127.0.0.1:${port}` };
}

async function loadPlaywright() {
  try {
    return await import('playwright');
  } catch {
    throw new Error(
      'Playwright is not installed. Install it with `npm install -D playwright && npx playwright install chromium` to use --ui-capture or browser-parity checks.'
    );
  }
}

async function cmdRender(values, rawArgs) {
  const runId = makeRunId();
  const config = values.config ? JSON.parse(await readFile(values.config, 'utf8')) : {};
  const opts = buildOpts(values, config.defaults || config);
  const outDir = resolve(values.out || join(LAB_DIR, 'results', runId));
  await mkdir(outDir, { recursive: true });

  const t0 = performance.now();
  const safeMode = opts.mode.replace(/:/g, '_');
  const fileName = `irrational_lattice_D${opts.D}_${opts.engine}_${safeMode}_K${opts.K}_seed${opts.seed}.png`;
  const pngPath = join(outDir, fileName);

  if (values['ui-capture']) {
    const { chromium } = await loadPlaywright();
    const { server, url } = await startStaticServer(LAB_DIR);
    const timeout = parseIntStrict(values.timeout, 'timeout', 30000);
    const browser = await chromium.launch({ headless: values.headless !== false });
    try {
      const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
      const hash = new URLSearchParams({
        D: String(opts.D),
        engine: opts.engine,
        mode: opts.mode,
        K: String(opts.K),
        alpha: String(opts.alphaScale),
        eps: String(opts.epsilon),
        size: String(opts.size),
        upsample: String(opts.upsample),
        normMode: opts.normMode,
        cmap: opts.cmap,
        cmap2d: opts.cmap2d,
        seed: String(opts.seed),
        panX: String(opts.panX),
        panY: String(opts.panY),
        zoom: String(opts.zoom),
        offsetX: String(opts.offsetX),
        offsetY: String(opts.offsetY),
      });
      await page.goto(`${url}/index.html#${hash.toString()}`, { waitUntil: 'networkidle', timeout });
      await page.waitForFunction(
        () =>
          globalThis.__IRRATIONAL_LATTICE__ &&
          globalThis.__IRRATIONAL_LATTICE__.getState().stats !== null &&
          !globalThis.__IRRATIONAL_LATTICE__.getState().pending,
        { timeout }
      );
      await page.screenshot({ path: pngPath, fullPage: false });
    } finally {
      await browser.close();
      server.close();
    }
  } else {
    const result = evaluateConfig(opts);
    await renderFieldToPng(result, opts, pngPath);
  }

  const wallTimeMs = Number((performance.now() - t0).toFixed(3));
  await writeRunMeta(outDir, {
    runId,
    subcommand: 'render',
    uiCapture: Boolean(values['ui-capture']),
    timestamp: new Date().toISOString(),
    ...getGitMeta(),
    nodeVersion: process.version,
    platform: platform(),
    cliArgs: rawArgs,
    opts,
    outputPng: pngPath,
    wallTimeMs,
  });

  if (!values.quiet) {
    console.log(`[render] wrote ${pngPath} (${wallTimeMs.toFixed(1)} ms)`);
  }
}

function assert(cond, msg) {
  if (!cond) {
    const err = new Error(`Verification failed: ${msg}`);
    err.isVerifyFailure = true;
    throw err;
  }
}

async function cmdVerify(values) {
  const checks = (values.checks || 'invariants,determinism')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const timeout = parseIntStrict(values.timeout, 'timeout', 30000);
  const results = [];

  if (checks.includes('invariants')) {
    // 1. Exact quadratic arithmetic invariants
    assert(floorSqrtDBig(0, 5) === 0n, 'floorSqrtDBig(0, 5) === 0n');
    assert(floorSqrtDBig(1, 5) === 2n, 'floorSqrtDBig(1, 5) === 2n');
    assert(floorSqrtDBig(-1, 5) === -3n, 'floorSqrtDBig(-1, 5) === -3n');
    assert(signQuadBig(-2, 1, 5) === 1, 'signQuadBig(-2 + sqrt(5)) === +1');
    assert(signQuadBig(-3, 1, 5) === -1, 'signQuadBig(-3 + sqrt(5)) === -1');
    assert(roundQuadBig(0, 1, 1, 5) === 2n, 'roundQuadBig(sqrt(5)) === 2n');
    assert(roundQuadBig(1, 1, 2, 5) === 2n, 'roundQuadBig((1+sqrt(5))/2) === 2n');
    // Cancellation-free exactRealQuadBig at 2^45 scale:
    const bigN = 1n << 45n;
    const bigF = floorSqrtDBig(bigN, 5n);
    const bigFrac = exactRealQuadBig(-bigF, bigN, 1n, 5n);
    assert(bigFrac >= 0 && bigFrac < 1, `exactRealQuadBig fractional part in [0,1) at 2^45 (got ${bigFrac})`);

    // 2. Snapped residual bounds [0, sqrt(2)/2] for both engines
    for (const engine of ['exact', 'trig']) {
      const opts = buildOpts({ D: '5', engine, mode: 'snapped', size: '64' });
      const res = evaluateConfig(opts);
      assert(res.rawMin >= 0, `${engine} snapped rawMin >= 0 (got ${res.rawMin})`);
      assert(
        res.rawMax <= Math.SQRT1_2 + 1e-6,
        `${engine} snapped rawMax <= sqrt(2)/2 (got ${res.rawMax})`
      );
      assert(Math.abs(res.nyquistRatio - opts.alphaScale * opts.zoom) < 1e-12, `${engine} nyquistRatio matches`);
    }

    // 3. Fractal modes produce finite outputs
    for (const fm of [
      'fractal:snap_julia',
      'fractal:galois_carpet',
      'fractal:beatty_weierstrass',
      'fractal:diophantine_flame',
      'fractal:horizon_catastrophe',
      'fractal:quasicrystal_attractor',
    ]) {
      const opts = buildOpts({ D: '5', mode: fm, size: '32', 'fractal-iter': '6' });
      const res = evaluateConfig(opts);
      assert(Number.isFinite(res.rawMin) && Number.isFinite(res.rawMax), `${fm} finite min/max`);
    }
    results.push({ check: 'invariants', status: 'pass' });
  }

  if (checks.includes('determinism')) {
    for (const engine of ['exact', 'trig']) {
      const opts = buildOpts({ D: '5', engine, mode: 'snapped', size: '64', seed: '7' });
      const a = runSingleTask({ opts, metricsList: ['basic', 'fft', 'autocorr', 'seam'], fftN: 64, includeTiming: false });
      const b = runSingleTask({ opts, metricsList: ['basic', 'fft', 'autocorr', 'seam'], fftN: 64, includeTiming: false });
      assert(JSON.stringify(a.row) === JSON.stringify(b.row), `${engine} summary JSON determinism`);
      assert(Buffer.compare(Buffer.from(a.result.data.buffer), Buffer.from(b.result.data.buffer)) === 0, `${engine} Float32Array bit determinism`);
    }
    const r1 = createRng(42);
    const r2 = createRng(42);
    const vecs = [{ dx: 3.5, dy: -2.1 }, { dx: 1.2, dy: 4.4 }];
    let p1 = { panX: 0, panY: 0 };
    let p2 = { panX: 0, panY: 0 };
    for (let i = 0; i < 25; i++) {
      p1 = stepAutocorrWalk(p1.panX, p1.panY, vecs, r1);
      p2 = stepAutocorrWalk(p2.panX, p2.panY, vecs, r2);
    }
    assert(p1.panX === p2.panX && p1.panY === p2.panY, 'seeded walk determinism');
    results.push({ check: 'determinism', status: 'pass' });
  }

  if (checks.includes('browser-parity') || checks.includes('hash-roundtrip')) {
    const { chromium } = await loadPlaywright();
    const { server, url } = await startStaticServer(LAB_DIR);
    const browser = await chromium.launch({ headless: values.headless !== false });
    try {
      const page = await browser.newPage({ viewport: { width: 1024, height: 768 } });
      if (checks.includes('browser-parity')) {
        await page.goto(`${url}/index.html#D=5&engine=exact&mode=snapped&K=3&alpha=0.08&eps=0.3&size=64&upsample=1&seed=0&panX=0/1&panY=0/1&zoom=1/1`, {
          waitUntil: 'networkidle',
          timeout,
        });
        await page.waitForFunction(
          () =>
            globalThis.__IRRATIONAL_LATTICE__ &&
            globalThis.__IRRATIONAL_LATTICE__.getState().stats !== null &&
            !globalThis.__IRRATIONAL_LATTICE__.getState().pending,
          { timeout }
        );
        const state = await page.evaluate(() => globalThis.__IRRATIONAL_LATTICE__.getState());
        const nodeRes = evaluateConfig(state.opts);
        const diffMin = Math.abs(nodeRes.rawMin - state.stats.rawMin);
        const diffMax = Math.abs(nodeRes.rawMax - state.stats.rawMax);
        assert(diffMin < 1e-6 && diffMax < 1e-6, `browser-parity min/max diff (${diffMin}, ${diffMax})`);
        results.push({ check: 'browser-parity', status: 'pass' });
      }
      if (checks.includes('hash-roundtrip')) {
        await page.goto(`${url}/index.html#D=13&engine=trig&mode=conjugate&K=5&size=96&panX=17/4&panY=-9/8&zoom=11/10`, {
          waitUntil: 'networkidle',
          timeout,
        });
        await page.waitForFunction(
          () =>
            globalThis.__IRRATIONAL_LATTICE__ &&
            globalThis.__IRRATIONAL_LATTICE__.getState().stats !== null &&
            !globalThis.__IRRATIONAL_LATTICE__.getState().pending,
          { timeout }
        );
        const state = await page.evaluate(() => globalThis.__IRRATIONAL_LATTICE__.getState());
        assert(state.opts.D === 13, `hash-roundtrip D === 13 (got ${state.opts.D})`);
        assert(state.opts.size === 96, `hash-roundtrip size === 96 (got ${state.opts.size})`);
        assert(Math.abs(state.opts.panX - 17 / 4) < 1e-6, `hash-roundtrip panX`);
        results.push({ check: 'hash-roundtrip', status: 'pass' });
      }
    } finally {
      await browser.close();
      server.close();
    }
  }

  if (values.recipes) {
    const catalog = loadRecipesFile(values.recipes);
    const recipeResults = [];
    for (const r of catalog.recipes) {
      const p = r.envelope?.params || {};
      const rOpts = buildOpts({ size: '64' }, { ...p, size: 64, upsample: Math.min(Number(p.upsample ?? 1), 2) });
      const a = runSingleTask({ opts: rOpts, metricsList: ['basic'], fftN: 64, includeTiming: false });
      const b = runSingleTask({ opts: rOpts, metricsList: ['basic'], fftN: 64, includeTiming: false });
      assert(JSON.stringify(a.row) === JSON.stringify(b.row), `recipe ${r.id} determinism`);
      assert(
        Number.isFinite(a.result.rawMin) && Number.isFinite(a.result.rawMax),
        `recipe ${r.id} finite range`
      );
      recipeResults.push({ id: r.id, status: 'pass', rawMin: a.result.rawMin, rawMax: a.result.rawMax });
    }
    results.push({ check: 'recipes', status: 'pass', count: recipeResults.length, recipes: recipeResults });
  }

  if (!values.quiet) {
    console.log(JSON.stringify({ ok: true, results }, null, 2));
  }
}

async function main() {
  const argv = process.argv.slice(2);
  if (argv.length === 0 || argv[0] === '-h' || argv[0] === '--help') {
    printHelp();
    process.exit(EXIT.OK);
  }

  const subcommand = argv[0];
  let parsed;
  try {
    parsed = parseArgs({
      args: argv.slice(1),
      options: {
        D: { type: 'string' },
        engine: { type: 'string' },
        mode: { type: 'string' },
        K: { type: 'string' },
        alpha: { type: 'string' },
        eps: { type: 'string' },
        seed: { type: 'string' },
        size: { type: 'string' },
        width: { type: 'string' },
        height: { type: 'string' },
        upsample: { type: 'string' },
        zoom: { type: 'string' },
        'pan-x': { type: 'string' },
        'pan-y': { type: 'string' },
        'offset-x': { type: 'string' },
        'offset-y': { type: 'string' },
        'norm-mode': { type: 'string' },
        'fractal-iter': { type: 'string' },
        cmap: { type: 'string' },
        cmap2d: { type: 'string' },
        'fft-n': { type: 'string' },
        metrics: { type: 'string' },
        config: { type: 'string' },
        steps: { type: 'string' },
        'sample-every': { type: 'string' },
        concurrency: { type: 'string' },
        checks: { type: 'string' },
        recipes: { type: 'string' },
        'ui-capture': { type: 'boolean', default: false },
        'dump-raw': { type: 'boolean', default: false },
        out: { type: 'string' },
        format: { type: 'string' },
        headless: { type: 'boolean', default: true },
        timeout: { type: 'string' },
        quiet: { type: 'boolean', default: false },
        help: { type: 'boolean', short: 'h', default: false },
      },
      strict: true,
    });
  } catch (err) {
    console.error(`[cli] Argument error: ${err.message}`);
    process.exit(EXIT.USAGE);
  }

  if (parsed.values.help) {
    printHelp();
    process.exit(EXIT.OK);
  }

  try {
    switch (subcommand) {
      case 'run':
        await cmdRun(parsed.values, argv);
        break;
      case 'sweep':
        await cmdSweep(parsed.values, argv);
        break;
      case 'walk':
        await cmdWalk(parsed.values, argv);
        break;
      case 'render':
        await cmdRender(parsed.values, argv);
        break;
      case 'verify':
        await cmdVerify(parsed.values);
        break;
      default:
        console.error(`[cli] Unknown subcommand: ${subcommand}`);
        printHelp();
        process.exit(EXIT.USAGE);
    }
    process.exit(EXIT.OK);
  } catch (err) {
    if (err && err.isVerifyFailure) {
      console.error(`[verify] FAIL: ${err.message}`);
      process.exit(EXIT.VERIFY_FAIL);
    }
    if (err && err.name === 'TimeoutError') {
      console.error(`[cli] Timeout: ${err.message}`);
      process.exit(EXIT.TIMEOUT);
    }
    if (err && /Invalid --|Expected integer|requires --config|--D must|--K must|--upsample must/.test(err.message)) {
      console.error(`[cli] Usage error: ${err.message}`);
      process.exit(EXIT.USAGE);
    }
    console.error(`[cli] Error: ${err && err.stack ? err.stack : err}`);
    process.exit(EXIT.RUNTIME);
  }
}

main();
