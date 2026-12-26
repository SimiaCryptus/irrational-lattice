# Phenomena Catalog: Algebraic Colored Lattice Fields

> **Grounded in CLI Evidence:** Every phenomenon below (`P1`–`P6`) maps directly to a verified configuration in [recipes.json](./recipes.json) and [paper.md](../paper.md), with clickable live links into the interactive lab.

---

## 1. Phenomena Overview Matrix

| ID & Name | Regime Category | Key Parameters | Visual Signature | Core Concept Illustrated | Live Link & Lab |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **P1: Exact $\mathbb{Z}[\sqrt{5}]$ Class I Hyperuniform Baseline** | Hyperuniform quasicrystalline | `D=5, exact, magnitude, K=3, α=0.08, ε=0.30` | Crisp faceted Beatty moiré ridges with subtle snap-seam tinting | Exact `BigInt` Beatty gratings preserve Class I $\sigma^2(R) \propto R$ | [Launch R1](../../index.html#D=5&engine=exact&mode=magnitude&K=3&alpha=0.08&eps=0.3&cmap2d=snap) · [Lab 1](./04-ui-experiments.md#lab-1-the-hyperuniformity-engine-split) |
| **P2: Smooth Trig Engine Split** | Anti-hyperuniform smooth | `D=5, trig, magnitude, K=3, α=0.08, ε=0.30` | Soft, rolling low-frequency interference swells | Long-wavelength sinusoidal correlations destroy hyperuniformity ($\gamma = 2.37$) | [Launch R2](../../index.html#D=5&engine=trig&mode=magnitude&K=3&alpha=0.08&eps=0.3&cmap2d=snap) · [Lab 1](./04-ui-experiments.md#lab-1-the-hyperuniformity-engine-split) |
| **P3: Large-Amplitude Voronoi Snap Seams** | Nonlinear quantizer transitions | `D=5, exact, snapped, ε=1.50` | Dense geometric mosaic of sharp Voronoi boundary ridges | Multi-cell nearest-lattice snapping via exact `roundQuadBig` | [Launch R3](../../index.html#D=5&engine=exact&mode=snapped&K=3&alpha=0.08&eps=1.5&cmap2d=snap) · [Lab 2](./04-ui-experiments.md#lab-2-driving-points-across-voronoi-snap-seams) |
| **P4: High-Mode Sawtooth Harmonic Floor** | Broadband algebraic interference | `D=13, exact, magnitude, K=16, α=0.25` | Intricate multi-grating crystalline tapestry; flat FFT floor | $1/m$ sawtooth harmonics pin spectral slope near $\beta \approx -0.35$ | [Launch R4](../../index.html#D=13&engine=exact&mode=magnitude&K=16&alpha=0.25&eps=0.3&cmap2d=none) · [Lab 3](./04-ui-experiments.md#lab-3-discriminant-geometry-and-the-sawtooth-floor) |
| **P5: Nyquist Aliasing & 4x Supersampling Rescue** | Sampling boundary / anti-aliasing | `D=5, exact, snapped, α=1.50, u=1` vs. `u=4` | Coarse false moiré interference at $u=1$ dissolving into clean texture at $u=4$ | Nyquist diagnostic $\mathcal{N} = \alpha z / u$ and box-filter supersampling | [Launch R5](../../index.html#D=5&engine=exact&mode=snapped&K=3&alpha=1.5&eps=0.3&upsample=4&cmap2d=snap) · [Lab 4](./04-ui-experiments.md#lab-4-breaking-and-rescuing-nyquist-sampling) |
| **P6: Precision-Horizon Catastrophe** | IEEE-754 numerical breakdown | `D=5, exact, fractal:horizon_catastrophe, iter=14` | Glowing divergence bands mapping float64 vs. exact `BigInt` snap flips | Catastrophic rounding failure past $b_c \approx 44$ (up to $16.8\%$ flips at $2^{52}$) | [Launch R6](../../index.html#D=5&engine=exact&mode=fractal%3Ahorizon_catastrophe&fractalIter=14&K=3&alpha=0.08&eps=0.3&cmap2d=none) · [Lab 5](./04-ui-experiments.md#lab-5-exploring-algebraic-fractals-and-precision-horizons) |

---

## 2. Detailed Phenomenon Profiles

### P1: Exact $\mathbb{Z}[\sqrt{5}]$ Class I Hyperuniform Baseline

- **What You See:** Sharp, intersecting quasi-periodic bands that almost repeat across the viewport without ever locking into a true period. With the default `snap` 2D colormap, hue gently highlights where displaced sites sit close to half-integer Voronoi boundaries.
- **Live Configuration (`R1`):** [Open R1 in Irrational Lattice](../../index.html#D=5&engine=exact&mode=magnitude&K=3&alpha=0.08&eps=0.3&cmap2d=snap)
- **Quantitative Signature:** Across Suite 2 bounded runs ($\varepsilon H_K < 0.5$), `exact` yields local number-variance exponent $\gamma = 1.031$ (95% CI $[1.021, 1.041]$; high-resolution $512^2$ check: $\gamma = 1.024$), matching an uncorrelated Gaussian perturbed-lattice baseline ($\gamma = 0.982$) with broadband radial spectral slope $\beta = -0.559$.
- **Why It Happens:** Each exact Beatty grating $\langle \ell_k(x)\sqrt{5}/M \rangle$ is a discontinuous sawtooth whose $1/m$ Fourier harmonics decorrelate displacements over short distances, preventing bulk-scale density pileups so $\sigma^2(R) \propto R$ (Class I hyperuniformity).
- **Nearby Regimes:** Switching `Field engine` to `Smooth trig preview` immediately triggers **P2**; raising `Amp ε` past `1.0` opens **P3**.

---

### P2: Smooth Trig Engine Split (Anti-Hyperuniform)

- **What You See:** Flip `Field engine` from `Exact Z[√D]` to `Smooth trig preview` at identical $(D, K, \alpha, \varepsilon)$. The crisp crystalline facets melt into soft, rolling interference swells spanning dozens of lattice units.
- **Live Configuration (`R2`):** [Open R2 in Irrational Lattice](../../index.html#D=5&engine=trig&mode=magnitude&K=3&alpha=0.08&eps=0.3&cmap2d=snap)
- **Quantitative Signature:** Number-variance exponent jumps to $\gamma = 1.850$ (bounded) and $\gamma = 2.366$ (high-res $L = 128$), while radial power spectrum steepens to $\beta = -3.600$.
- **Why It Happens:** Band-limited sinusoids concentrate overwhelming variance at low wavenumbers. Large patches of lattice points drift in unison across circular window boundaries, producing super-Poissonian bulk fluctuations ($\gamma > 2$).
- **Nearby Regimes:** Opening the **3D FFT Spectrum** in the Analysis tab lets you visually compare `trig`'s tall isolated Bragg spikes against `exact`'s broadband harmonic floor.

---

### P3: Large-Amplitude Voronoi Snap-Seam Network

- **What You See:** Switch `Field mode` to `Snap displacement` and push `Amp ε` to `1.50`. A dense, crisp network of bright ridges carves the plane into irregular tiles, tracing every locus where neighboring points cross a half-integer threshold and snap to different integer lattice cells.
- **Live Configuration (`R3`):** [Open R3 in Irrational Lattice](../../index.html#D=5&engine=exact&mode=snapped&K=3&alpha=0.08&eps=1.5&cmap2d=snap)
- **Quantitative Signature:** Exact residual $\|T_\varepsilon(x) - S(x)\|_2$ stays strictly within $[0, \sqrt{2}/2 \approx 0.7071]$. Even in this large-displacement regime ($\varepsilon H_K \ge 0.5$), `exact` remains near-Class I ($\gamma = 1.118$) whereas `trig` climbs to $\gamma = 2.321$.
- **Why It Happens:** Nearest-integer rounding $S(x) = \operatorname{round}(x + \varepsilon\eta(x))$ is decided by exact quadratic sign checks (`roundQuadBig`). Increasing $\varepsilon$ causes trajectories to cross multiple Voronoi walls, multiplying the density of seam curves.
- **Nearby Regimes:** Lowering $\varepsilon$ below `0.25` eliminates multi-cell jumps, leaving smooth intra-cell gradients.

---

### P4: High-Mode Sawtooth Harmonic Floor

- **What You See:** Setting $D = 13$, $K = 16$, and $\alpha = 0.25$ layers 16 incommensurate $\mathbb{Z}[\sqrt{13}]$ gratings into a rich, quasi-isotropic crystalline fabric. In the 3D FFT view, instead of a steep power-law drop-off, energy spreads across a broad elevated floor.
- **Live Configuration (`R4`):** [Open R4 in Irrational Lattice](../../index.html#D=13&engine=exact&mode=magnitude&K=16&alpha=0.25&eps=0.3&cmap2d=none)
- **Quantitative Signature:** Even when mode weights $w_k$ are tuned for target slopes $\beta_{\text{target}} \in [-2, +1]$, the achieved radial slope stays pinned in $[-0.401, -0.318]$ ($R^2 \le 0.187$), while $D = 13$ preserves Class I hyperuniformity ($\gamma = 0.996$).
- **Why It Happens:** Every Beatty fractional part carries a $1/m$ sawtooth Fourier series whose harmonics fold across the plane and alias back over the pixel Nyquist limit, creating an irreducible broadband floor.
- **Nearby Regimes:** Varying $D \in \{2, 3, 5, 7, 11, 13, 19, 29\}$ rotates the underlying grating geometry while keeping $\gamma$ tightly clustered in $[0.996, 1.089]$.

---

### P5: Nyquist Aliasing & 4x Supersampling Rescue

- **What You See:** Push `Scale α` to `1.50` at `Upsample = 1`. The HUD flags `Nyquist αz/u = 1.500 (aliasing)`, and coarse, artificial moiré bands dominate the canvas. Raise `Supersample` to `4`: the Nyquist ratio drops to `0.375` and the false moiré vanishes into crisp fine-grained structure.
- **Live Configuration (`R5`):** [Open R5 in Irrational Lattice](../../index.html#D=5&engine=exact&mode=snapped&K=3&alpha=1.5&eps=0.3&upsample=4&cmap2d=snap)
- **Quantitative Signature:** Raising $u$ from $1 \to 4$ lowers `exact` magnitude `std` from `0.1530` to `0.0424` and drops `trig` false snap-seam fraction from `28.8%` to `1.43%`.
- **Why It Happens:** When spatial grating frequency exceeds one cycle per two pixels ($\mathcal{N} = \alpha z / u \ge 1$), point sampling folds high frequencies down into low-frequency beats. Averaging an $u \times u$ sub-pixel box suppresses fold-back.
- **Nearby Regimes:** Zooming out (`zoom > 1`) increases $\mathcal{N}$ linearly, triggering the exact same aliasing threshold unless `Supersample` is increased.

---

### P6: Precision-Horizon Catastrophe & Algebraic Fractals

- **What You See:** Select `Precision-Horizon Catastrophe` (`fractal:horizon_catastrophe`) from `Field mode`. Bright bands and filigreed seams illuminate the exact coordinate regions where IEEE-754 float64 `Math.round` disagrees with exact `BigInt` `roundQuadBig`.
- **Live Configuration (`R6`):** [Open R6 in Irrational Lattice](../../index.html#D=5&engine=exact&mode=fractal%3Ahorizon_catastrophe&fractalIter=14&K=3&alpha=0.08&eps=0.3&cmap2d=none)
- **Quantitative Signature:** In Suite 3 (864 runs), float64 agrees with `BigInt` for $P \le 2^{40}$ ($p_{\text{flip}} = 0$), crosses a sharp catastrophe threshold at $b_c \approx 44$ (mean $0.03\%$), and reaches mean $2.85\%$ (max $16.8\%$) mis-snapped sites at $P = 2^{52}$. Meanwhile, `exactRealQuadBig` eliminates naive float64 cancellation ($37.8$ bits lost at $2^{45} \to 0$ bits lost).
- **Why It Happens:** As coordinates grow toward $2^{53}$, IEEE-754 double precision runs out of significand bits to distinguish points near half-integer Voronoi walls, causing topological snap flips that exact integer arithmetic avoids completely.
- **Nearby Regimes:** Explore the five sibling fractal modes (`Snap Julia Basins`, `Galois Conjugate Carpet`, `Metallic Weierstrass–Beatty`, `Diophantine Resonance Flame`, and `Quasicrystal Kick Attractor`) to probe iterated snapping and Galois internal space.
