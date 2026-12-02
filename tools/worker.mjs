// Worker-thread evaluator for parallel `sweep` batches.

import { parentPort } from 'node:worker_threads';
import { performance } from 'node:perf_hooks';
import { computeField } from '../field.js';
import { computeFractalField } from '../fractals.js';
import { collectMetrics } from './metrics.mjs';

export function evaluateConfig(opts) {
  const rawMode = opts.mode || 'magnitude';
  const isFractal = rawMode.startsWith('fractal:');
  const fractalMode = isFractal ? rawMode.slice('fractal:'.length) : null;
  const fullOpts = {
    ...opts,
    mode: rawMode,
    isFractal,
    fractalMode,
    eps: opts.epsilon,
  };
  return isFractal ? computeFractalField(fullOpts) : computeField(fullOpts);
}

export function runSingleTask(task) {
  const { opts, metricsList, fftN, runId, includeTiming = true } = task;
  const metricSet = new Set(metricsList || ['basic', 'fft', 'autocorr']);
  const t0 = performance.now();
  const result = evaluateConfig(opts);
  const { metrics, acVectors, radialProfile } = collectMetrics(opts, result, metricSet, fftN || 64);
  const computeMs = performance.now() - t0;

  const row = {
    ...(runId ? { run_id: runId } : {}),
    D: opts.D,
    engine: opts.engine,
    mode: opts.mode,
    K: opts.K,
    alpha_scale: opts.alphaScale,
    epsilon: opts.epsilon,
    seed: opts.seed,
    width: result.width,
    height: result.height,
    upsample: opts.upsample,
    zoom: opts.zoom,
    pan_x: opts.panX,
    pan_y: opts.panY,
    offset_x: opts.offsetX,
    offset_y: opts.offsetY,
    norm_mode: opts.normMode,
    ...metrics,
    ...(includeTiming ? { compute_ms: Number(computeMs.toFixed(3)) } : {}),
  };

  return { row, result, acVectors, radialProfile, computeMs };
}

if (parentPort) {
  parentPort.on('message', (msg) => {
    try {
      const { id, task } = msg;
      const { row, computeMs } = runSingleTask(task);
      parentPort.postMessage({ id, ok: true, row, computeMs });
    } catch (err) {
      parentPort.postMessage({
        id: msg.id,
        ok: false,
        error: err && err.stack ? err.stack : String(err),
      });
    }
  });
}
