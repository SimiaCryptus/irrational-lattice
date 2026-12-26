# Narrated Demo Series Plan: Irrational Lattice

> **Series Goal:** Five concise, Playwright-automated narrated episodes (`demo/series/`) walking viewers from the basic $\mathbb{Z}[\sqrt{D}]$ displacement field through spectral tuning, rational zoom, autocorrelation walks, and algebraic fractals—with every screenshot linked directly to its live configuration.

---

## Episode Overview

| Episode | Slug | Focus & Phenomena Covered | Recipes Featured | Report & Video |
| :--- | :--- | :--- | :--- | :--- |
| **Episode 1** | `01-algebraic-field-anatomy` | Mental model, `exact` vs. `trig` engine split, rational/irrational/conjugate/snapped modes (**P1**, **P2**, **P3**) | `R1`, `R2`, `R3` | [Watch Episode 1](../../demo/series/01-algebraic-field-anatomy/index.html) |
| **Episode 2** | `02-spectral-tuning-and-fields` | Discriminant $D$, mode count $K$, scale $\alpha$, amplitude $\varepsilon$, and 3D FFT sawtooth floor (**P3**, **P4**) | `R1`, `R3`, `R4` | [Watch Episode 2](../../demo/series/02-spectral-tuning-and-fields/index.html) |
| **Episode 3** | `03-colormaps-and-rational-zoom` | 1D/2D colormaps, rational $p/q$ zoom, integer offsets, and Nyquist supersampling (**P5**) | `R1`, `R5` | [Watch Episode 3](../../demo/series/03-colormaps-and-rational-zoom/index.html) |
| **Episode 4** | `04-autocorrelation-walk` | Zero-padded autocorrelation lag vectors, vector overlay, and guided lattice navigation (**H5**) | `R1`, `R2` | [Watch Episode 4](../../demo/series/04-autocorrelation-walk/index.html) |
| **Episode 5** | `05-algebraic-quasicrystal-fractals` | Precision-horizon catastrophe, Snap Julia, Galois carpet, and Beatty–Weierstrass fractals (**P6**) | `R6` | [Watch Episode 5](../../demo/series/05-algebraic-quasicrystal-fractals/index.html) |

---

## Running & Regenerating the Series

From `Math/experiments/irrational_lattice/e2e/`:

```bash
# Fast report regeneration (preserves existing video.mp4, updates screenshots + live config links)
npm run demo:series:fast

# Full narrated video + subtitle + HTML report render
npm run demo:series
```
