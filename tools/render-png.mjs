/* global Buffer */
// Headless PNG renderer matching render.js pixel-for-pixel using colormap.js + sharp.

import sharp from 'sharp';
import { colormaps, colormaps2d } from '../colormap.js';

/**
 * Convert a field result to an RGBA Uint8Array identical to render.js:renderField.
 *
 * @param {object} fieldResult
 * @param {object} opts
 * @returns {Uint8Array}
 */
export function fieldToRgba(fieldResult, opts = {}) {
  const { data, min, max, chan2, min2, max2, width, height } = fieldResult;
  const cmap = opts.cmap || 'viridis';
  const cmap2d = opts.cmap2d || 'none';
  const phase = opts.colorPhase || 0;
  const colorFn = colormaps[cmap] || colormaps.viridis;
  const rgba = new Uint8Array(width * height * 4);
  const range = max - min || 1;
  const use2d = cmap2d && cmap2d !== 'none' && chan2 && colormaps2d[cmap2d];

  if (use2d) {
    const color2dFn = colormaps2d[cmap2d];
    const range2 = max2 - min2 || 1;
    for (let i = 0; i < data.length; i++) {
      const v = Math.max(0, Math.min(1, (data[i] - min) / range));
      const u = Math.max(0, Math.min(1, (chan2[i] - min2) / range2));
      const [r, g, b] = color2dFn(u, v, phase);
      const o = i * 4;
      rgba[o] = r;
      rgba[o + 1] = g;
      rgba[o + 2] = b;
      rgba[o + 3] = 255;
    }
  } else {
    for (let i = 0; i < data.length; i++) {
      const t = Math.max(0, Math.min(1, (data[i] - min) / range));
      const [r, g, b] = colorFn(t, phase);
      const o = i * 4;
      rgba[o] = r;
      rgba[o + 1] = g;
      rgba[o + 2] = b;
      rgba[o + 3] = 255;
    }
  }
  return rgba;
}

/**
 * Write a field result to a PNG file via sharp.
 *
 * @param {object} fieldResult
 * @param {object} opts
 * @param {string} outPath
 */
export async function renderFieldToPng(fieldResult, opts, outPath) {
  const rgba = fieldToRgba(fieldResult, opts);
  await sharp(Buffer.from(rgba.buffer, rgba.byteOffset, rgba.byteLength), {
    raw: {
      width: fieldResult.width,
      height: fieldResult.height,
      channels: 4,
    },
  })
    .png()
    .toFile(outPath);
  return outPath;
}
