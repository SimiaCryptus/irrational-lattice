# Algebraic Colored Lattice Fields (Irrational Lattice)

Deterministic, provably aperiodic "colored noise" for integer lattices: coordinates in a real quadratic number field $\mathbb{Q}(\sqrt{D})$ deform $\mathbb{Z}^2$ via exact `BigInt` Beatty gratings and snap back to the nearest integer site with zero randomness and zero floating-point rounding drift.

---

## What You're Seeing (Quick Visual Guide)

- **Quasicrystal Moiré on a Square Grid:** Bright and dark bands show the magnitude $\|\eta(x)\|_2$ of an incommensurate algebraic displacement field — shimmering, near-repeating stripes reminiscent of Penrose tilings, but constrained to $\mathbb{Z}^2$.
- **Bivariate Snap-Seam Coloring:** By default (`Visuals → 2D color map → snap distance ⊗ field`), brightness encodes field magnitude while hue encodes proximity to half-integer Voronoi boundaries where points snap to neighboring integer cells.
- **Exact Facets vs. Smooth Swells:** The default **Exact $\mathbb{Z}[\sqrt{D}]$** engine renders crisp, crystalline sawtooth ridges; switching to **Smooth trig preview** produces soft, band-limited sinusoidal waves.
- **3D FFT Spectrum & Autocorrelation Overlays:** Inside **⚙ Settings → Analysis**, a live 3D Fourier surface exposes Bragg-like frequency spikes and sawtooth harmonics, while **Tools → Autocorrelation Walk** overlays the strongest near-periodicity lag vectors directly on the canvas.
- **Live Telemetry & Aliasing Guard:** The top HUD tracks `D`, `K`, zoom `z`, and render time; **Analysis → Live Field Statistics** monitors irrational RMS and flags `Nyquist αz/u >= 1 (aliasing)` when grating frequencies exceed pixel resolution.

---

## Try These First (3 Signature Recipes)

Open **⚙ Settings** (`S` or `,`) to dial in three contrasting regimes immediately:

| Recipe | Exact UI Settings | What to Watch For |
| --- | --- | --- |
| **1. The Hyperuniformity Engine Split** | `Lattice → Algebraic Field`: `D = 5`, `Field mode = \|η(x)\|`, `K = 3`, `α = 0.080`, `ε = 0.30`; toggle `Field engine` between `Exact Z[√D]` and `Smooth trig preview` while viewing `Analysis → 3D FFT Spectrum`. | `Exact` shows crisp Beatty facets on a broadband $1/m$ harmonic floor (preserving Class I hyperuniformity); `Trig` collapses to smooth low-frequency swells that break hyperuniformity. |
| **2. High-Amplitude Snap Seams** | `Lattice → Algebraic Field`: `Exact Z[√D]`, `D = 5`, `Field mode = Snap displacement`; `Wave Parameters`: `K = 16`, `ε = 1.50`; `Visuals`: `2D color map = none`, `Color map = magma`. | Once $\varepsilon H_K \ge 0.5$, deformed lattice sites jump across multiple integer cells, carving an intricate polygonal web of exact Voronoi snap seams. |
| **3. Precision-Horizon Catastrophe** | `Lattice → Algebraic Field`: `D = 5`, `Field mode = Fractal: Precision-Horizon Catastrophe`, `Fractal iters = 14`; then try `Fractal: Metallic Weierstrass–Beatty`. | Glowing filaments trace the exact Voronoi seams where IEEE-754 float64 `Math.round` flips to the wrong integer cell past $P = 2^{44}$ lattice units. |

---

## How It Works (Intuition & Core Math)

A pure integer lattice $\mathbb{Z}^2$ is maximally ordered and sterile; random white noise destroys exact arithmetic and spatial correlation. To bridge the gap, we assign every point $x \in \mathbb{Z}^2$ a deterministic displacement $\eta(x)$ valued in the quadratic number field $K = \mathbb{Q}(\sqrt{D})$ ($D > 1$ square-free):

$$\eta(x) = \big(a_x(x) + b_x(x)\sqrt{D},\; a_y(x) + b_y(x)\sqrt{D}\big), \qquad \bar{\eta}(x) = a(x) - b(x)\sqrt{D}.$$

In the **Exact $\mathbb{Z}[\sqrt{D}]$** engine (`field.js:etaExactAt`, `algebra.js`), each of $K$ incommensurate grating pairs evaluates an exact centered Beatty fractional part using arbitrary-precision `BigInt` integer square roots (`floorSqrtDBig`):

$$\left\langle \frac{n\sqrt{D}}{M} \right\rangle = \frac{-(2m + 1)M + 2n\sqrt{D}}{2M} \in \left[-\frac{1}{2}, \frac{1}{2}\right), \qquad m = \left\lfloor \frac{n\sqrt{D}}{M} \right\rfloor.$$

Points are then deformed and snapped back to the nearest integer site via an exact algebraic sign test (`roundQuadBig`, `signQuadBig`):

$$S(x) = \operatorname{round}\!\big(x + \varepsilon\,\sigma_+(\eta(x))\big) \in \mathbb{Z}^2.$$

Because the irrational component $b(x)\sqrt{D}$ is incommensurate with $\mathbb{Z}^2$, no nonzero translation can cancel the displacement everywhere, killing exact periodicity while keeping every snap predicate integer-exact. For an accessible walkthrough with 5 hands-on browser labs, see the [Background & Learning Guide](./docs/education/01-background.md); for full code-to-theory equations and complexity analysis, see [docs/algorithm-and-math.md](./docs/algorithm-and-math.md).

---

## Working Results & Key Findings

Across **2,874 reproducible headless CLI runs** and a 42-figure visual atlas spanning $D \in \{2, 3, 5, 7, 11, 13, 19, 29, 41\}$ (synthesized in [docs/paper.md](./docs/paper.md) and [results/research-agenda/report.html](./results/research-agenda/report.html)), we tested five pre-registered hypotheses (H1–H5):

| `exact` · `magnitude` ($D=5$) | `trig` · `magnitude` ($D=5$) | `horizon_catastrophe` ($D=5$) |
| :---: | :---: | :---: |
| ![Crisp quasicrystalline Beatty moiré ridges produced by the exact Z[sqrt(5)] engine at D=5, K=3, alpha=0.08](./results/research-agenda/figures/A_exact_magnitude.webp) | ![Smooth long-wavelength sinusoidal waves produced by the floating-point trig preview at D=5, K=3, alpha=0.08](./results/research-agenda/figures/A_trig_magnitude.webp) | ![Glowing Voronoi snap-flip filaments showing where IEEE-754 float64 diverges from exact Q(sqrt(5)) rounding past pan horizon 2^44](./results/research-agenda/figures/E_fractal_horizon_catastrophe.webp) |

- **Hyperuniformity Engine Split (H1 — Partial):** In the bounded regime ($\varepsilon H_K < 0.5$), the `exact` Beatty engine preserves **Class I hyperuniformity** ($\gamma = 1.031$, 95% CI $[1.021, 1.041]$; $512^2$ validation $\gamma = 1.024$, matching an uncorrelated Gaussian perturbed lattice at $\gamma = 0.982$). By contrast, `trig` is strongly **anti-hyperuniform** ($\gamma = 1.850$–$2.366$) due to long-wavelength smooth-sinusoid correlations. Unexpectedly, $\gamma$ is nearly invariant across discriminants $D$ ($0.996$–$1.089$).
- **Precision-Horizon Catastrophe (H2 — Partial):** IEEE-754 `Math.round` matches exact `roundQuadBig` with zero flips for pan horizons $P \le 2^{40}$, then hits a sharp catastrophe threshold at **$b_c \approx 44$**, rising to mean $2.85\%$ (max $16.8\%$) wrong snaps at $P = 2^{52}$.
- **Sawtooth Harmonic Floor (H3 — Refuted):** Norm-sorted rational mode weights ($K = 16$) cannot steer the `exact` radial spectral slope ($\beta$ stays pinned in $[-0.401, -0.318]$, $R^2 \le 0.187$) because $1/m$ Beatty sawtooth harmonics create an irreducible broadband floor — revealing a fundamental trade-off between Class I hyperuniformity and continuous spectral shaping.
- **Catastrophic Cancellation Fixed (H4 — Confirmed & Fixed):** Naive float64 evaluation (`QuadField.toReal`) loses up to $37.8$ bits of precision at $P = 2^{45}$; our fixed-point `BigInt` primitive `exactRealQuadBig` holds error at machine epsilon ($1.11 \times 10^{-16}$, **$0$ bits lost**) across all tested horizons.
- **Autocorrelation-Guided Walks (H5 — Refuted at $K = 3$):** Across 30 seeded 40-step walks, autocorrelation-guided navigation reduces mean patch $L_2$ discrepancy by $7.7\%$ vs. step-matched isotropic walks ($p = 0.1778$, not significant at $K = 3$).

---

## Documentation & Exploration Map

| Resource | Depth | What You'll Find |
| --- | --- | --- |
| [Background & Learning Guide](./docs/education/01-background.md) | Layer 1 (Beginner) | Intuition, Visual Vocabulary, `.exp-settings-popup` Control Decoder, gentle math, and 5 Predict → Observe → Explain browser labs. |
| [Narrated Demo Video Series](./demo/series/index.html) | Layer 1 (Visual) | Five narrated walkthrough episodes covering field anatomy, spectral tuning, rational zoom, autocorrelation walks, and algebraic fractals. |
| [Algorithm & Mathematical Spec](./docs/algorithm-and-math.md) | Layer 2 (Technical) | Exact equations, `BigInt` primitives, full parameter table, complexity bounds, and code-to-prose discrepancy audit. |
| [Prior & Related Work](./docs/prior-work.md) | Layer 2 (Literature) | Verified bibliography and comparative matrix across quasicrystals, Beatty sequences, hyperuniformity, Gabor noise, and exact geometric computation. |
| [Headless CLI Plan](./docs/cli-plan.md) | Layer 2 (Tooling) | Hybrid Node.js + Playwright CLI design, subcommand schemas, and determinism verification. |
| [Research Agenda](./docs/research-agenda.md) | Layer 3 (Design) | Pre-registered hypotheses (H1–H5), experimental suites, and statistical methodology. |
| [Research Paper Draft](./docs/paper.md) | Layer 3 (Findings) | Complete empirical manuscript with honest verdicts, bootstrap CIs, and visual atlas. |
| [Automated Experimental Report](./results/research-agenda/report.html) | Layer 3 (Data) | Interactive HTML report with 42 headless figures and [analysis-summary.json](./results/research-agenda/analysis-summary.json). |
| [Original Design Notes](./algorithm.md) | Archive | Historical algorithm notes and fractal design provenance (reconciled in `docs/algorithm-and-math.md`). |
| [Mathematical Glossary](../../glossary/index.html) | Reference | Site-wide definitions for quadratic fields, Galois conjugation, quasicrystals, hyperuniformity, and Fourier analysis. |

---

## Running Locally / Headless CLI

Serve the `Math/` directory with any static server and open `experiments/irrational_lattice/index.html`, or run the pure Node.js headless CLI directly from `experiments/irrational_lattice/`:

```bash
# Verify exact BigInt invariants and bitwise determinism
node tools/cli.mjs verify --checks invariants,determinism

# Evaluate a single configuration and emit JSON metrics
node tools/cli.mjs run --D 5 --engine exact --mode magnitude --K 3 --alpha 0.08 --eps 0.30 --size 128

# Reproduce all 5 research suites (2,874 runs + 42 figures + HTML report)
node tools/run-research-agenda.mjs
```
