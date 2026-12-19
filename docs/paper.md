# Algebraic Colored Lattice Fields: Exact $\mathbb{Z}[\sqrt{D}]$ Beatty Perturbations, Hyperuniformity, and Precision-Horizon Catastrophes

**A computational study of deterministic quadratic-field displacement lattices, exact nearest-lattice snapping, and IEEE-754 precision breakdown.**

> **Document & Data Map.** This manuscript synthesizes the automated experimental report in [results/research-agenda/report.html](../results/research-agenda/report.html) and [analysis-summary.json](../results/research-agenda/analysis-summary.json) (2,874 CLI runs, 42 rendered headless figures, Git SHA `47ffcd8d`, Node `v22.23.4`). Full mathematical specifications, literature positioning, and experimental design live in [algorithm-and-math.md](algorithm-and-math.md), [prior-work.md](prior-work.md), [research-agenda.md](research-agenda.md), and [cli-plan.md](cli-plan.md).

---

## Abstract

We formulate and empirically evaluate _algebraic colored lattice fields_: deterministic, aperiodic 2D displacement fields $\eta : \mathbb{R}^2 \to \mathbb{Q}(\sqrt{D})^2$ built from multi-mode Beatty fractional parts $\langle \ell_k(x)\sqrt{D}/M \rangle$ in exact arbitrary-precision `BigInt` arithmetic, coupled with a nonlinear nearest-lattice snapping map $S(x) = \operatorname{round}(x + \varepsilon\,\sigma_+(\eta(x)))$ decided by exact quadratic sign predicates. Across 2,874 headless CLI runs and a 42-figure visual atlas spanning square-free discriminants $D \in \{2, 3, 5, 7, 11, 13, 19, 29, 41\}$, we test five falsifiable hypotheses (H1–H5) contrasting this exact $\mathbb{Z}[\sqrt{D}]$ engine (`exact`) against its smooth IEEE-754 trigonometric counterpart (`trig`) and stochastic baselines:

1. **Hyperuniformity Engine Split (H1 — Partial):** In the bounded-displacement regime ($\varepsilon H_K < 0.5$), the `exact` engine preserves Class I hyperuniformity with number-variance exponent $\gamma = 1.031$ (95% bootstrap CI $[1.021, 1.041]$, $R^2 = 0.968$; high-resolution $512^2 / L = 128$ validation: $\gamma = 1.024$, matching an uncorrelated Gaussian perturbed-lattice baseline at $\gamma = 0.982$). In stark contrast, the `trig` engine is strongly anti-hyperuniform ($\gamma = 1.850$ bounded, $2.321$ large-displacement, $2.366$ at $L = 128$) due to long-wavelength smooth-sinusoid correlations. Contrary to our discriminant-ordering sub-hypothesis, $\gamma$ is nearly invariant across $D$ ($0.996$–$1.089$).
2. **Precision-Horizon Catastrophe (H2 — Partial):** IEEE-754 `Math.round` agrees identically with exact `roundQuadBig` for pan horizons $P = 2^b$ with $b \le 40$ ($p_{\text{flip}} = 0$), then exhibits a sharp catastrophe threshold at $b_c \approx 44$ (mean $0.03\%$, max $0.29\%$), rising to mean $2.85\%$ (max $16.8\%$) at $b = 52$. High-pan flip rates are nearly invariant across $D$ ($0.49\%$–$0.61\%$).
3. **Sawtooth Harmonic Floor in Spectral Shaping (H3 — Refuted):** Norm-sorted rational mode weights ($K = 16$, target spectral slope $\beta \in [-2, +1]$) fail to steer the radial power spectrum of `exact` mode, remaining pinned at $\beta \in [-0.401, -0.318]$ ($R^2 \in [0.124, 0.187]$) because the $1/m$ Fourier harmonics of the Beatty sawtooth create an irreducible broadband floor.
4. **Catastrophic Cancellation & Exact Fix (H4 — Confirmed & Fixed):** Naive float64 evaluation (`QuadField.toReal`) of the `exact` field loses up to $37.8$ bits of precision (error $2.68 \times 10^{-5}$) at $P = 2^{45}$ due to cancellation between $O(|x|)$ rational and irrational components. Our cancellation-free `exactRealQuadBig` primitive eliminates this drift completely, holding error at $1.11 \times 10^{-16}$ ($0$ bits lost) across all tested horizons $P \in [2^8, 2^{45}]$.
5. **Autocorrelation-Guided Walks (H5 — Refuted at $K = 3$):** Across 30 seeded 40-step walks ($D \in \{2, 5, 13\}$), autocorrelation-guided navigation reduces mean patch $L_2$ discrepancy by $7.7\%$ relative to step-length-matched isotropic random walks ($0.9045$ vs. $0.9804$), which is not statistically significant at $K = 3$ (paired permutation $p = 0.1778$).

Together, these results reveal a fundamental design trade-off in algebraic procedural fields: exact $\mathbb{Z}[\sqrt{D}]$ Beatty discontinuities preserve Class I hyperuniformity and admit zero-error snapping and evaluation at astronomical coordinates, but their $1/m$ sawtooth harmonics obstruct continuous inverse spectral shaping.

---

## 1. Introduction

Periodic integer lattices $\mathbb{Z}^2$ are maximally ordered and sterile; uncorrelated random point fields are isotropic and structureless. Between these extremes lie aperiodic model sets, hyperuniform perturbed lattices, and spectrally tunable procedural noise—objects that suppress long-wavelength density fluctuations while avoiding exact translational periodicity.

In computational practice, however, aperiodic constructions almost universally rely on floating-point approximations to irrational frequencies. When combined with a discontinuous geometric predicate—such as snapping a displaced point back to its nearest integer lattice site, $S(x) = \operatorname{round}(x + \varepsilon\eta(x))$—floating-point rounding interacts destructively with large coordinate offsets: as a viewport pans to large $|x|$, IEEE-754 significand truncation pushes points across half-integer Voronoi boundaries, inducing topological "snap flips" and catastrophic cancellation.

This paper investigates **algebraic colored lattice fields**, implemented in the open **Irrational Lattice** lab (`quadratics/irrational_lattice/`), which replace floating-point irrationality with exact arbitrary-precision `BigInt` arithmetic in a real quadratic number field $K = \mathbb{Q}(\sqrt{D})$ ($D > 1$ square-free). We ask:

> _Can a deterministic, exact-arithmetic $\mathbb{Z}[\sqrt{D}]$ Beatty displacement field combined with an exact nearest-lattice quantizer serve as a provably aperiodic, hyperuniform, and spectrally tunable procedural field—and how do its hyperuniformity class, spectral tunability, and floating-point precision horizon depend on $D$, $K$, and $\varepsilon$?_

### Summary of Contributions and Hypothesis Verdicts

We execute a reproducible, five-suite headless experimental program (2,874 runs, 240.6 s wall time) and report honest empirical verdicts for all five pre-registered hypotheses from [research-agenda.md](research-agenda.md):

| ID     | Hypothesis                                                                                                  | Verdict                           | Key Empirical Finding                                                                                                                                                       |
| :----- | :---------------------------------------------------------------------------------------------------------- | :-------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **H1** | Class I hyperuniformity ($\gamma \approx 1$) for both engines under $\varepsilon H_K < 0.5$, ordered by $D$ | **Partial (Engine Split)**        | `exact` is Class I ($\gamma = 1.031$, CI $[1.021, 1.041]$; $512^2$: $\gamma = 1.024$); `trig` is anti-hyperuniform ($\gamma = 1.850$–$2.366$). Nearly invariant across $D$. |
| **H2** | Sharp precision-horizon flip threshold $b_c$ with $2^{b-53}$ growth and $D$-dependent shift                 | **Partial (Threshold Confirmed)** | Zero flips for $b \le 40$; sharp onset at $b_c \approx 44$, rising to mean $2.85\%$ (max $16.8\%$) at $b = 52$. Nearly invariant across $D$ ($0.49\%$–$0.61\%$).            |
| **H3** | Norm-sorted rational weights steer `exact` radial spectral slope $\beta \in [-2, +1]$                       | **Refuted (Harmonic Floor)**      | Achieved $\beta$ stays pinned in $[-0.401, -0.318]$ ($R^2 \le 0.187$) due to $1/m$ sawtooth harmonics.                                                                      |
| **H4** | Naive float64 `toReal` suffers $>35$-bit cancellation at large pan; BigInt reduction fixes it               | **Confirmed & Fixed**             | Naive `toReal` loses $37.8$ bits at $P = 2^{45}$; new `exactRealQuadBig` loses **$0$ bits** ($1.11 \times 10^{-16}$ error) across all horizons.                             |
| **H5** | Autocorrelation walks reduce patch $L_2$ diff by $\ge 40\%$ vs. matched isotropic walks                     | **Refuted at $K = 3$**            | Mean reduction is $7.7\%$ across 30 walks ($p = 0.1778$, not significant at $K = 3$).                                                                                       |

---

## 2. Background and Related Work

Our construction bridges five established research areas (see [prior-work.md](prior-work.md) for a full comparative matrix and annotated bibliography):

- **Aperiodic Order and Cut-and-Project Model Sets.** Meyer (1972) established the harmonic analysis of algebraic point sets; Moody (2000) and Baake & Grimm (2013) formalized cut-and-project schemes $(G, H, \tilde{L})$, where points in $\mathbb{Z}[\sqrt{D}]$ are embedded into physical and internal space via the Minkowski map $\xi \mapsto (\sigma_+(\xi), \sigma_-(\xi))$. Our `exact` engine operates directly in $\mathbb{Q}(\sqrt{D})$ and exposes the Galois conjugate $\sigma_-(\eta)$ as an explicit observable (`conjugate` mode and `galois_carpet` fractal).
- **Uniform Distribution and Sturmian/Beatty Sequences.** By Weyl equidistribution and the Erdős–Turán inequality (Kuipers & Niederreiter 1974), Kronecker sequences with badly approximable quadratic irrationals ($\sqrt{D}$, $\varphi$) achieve optimal $O((\log N)/N)$ discrepancy. Each grating $\langle \ell_k(x)\sqrt{D}/M \rangle$ in our `exact` engine is a 2D extension of a Beatty/Sturmian mechanical sequence (Lothaire 2002).
- **Perturbed Lattices and Hyperuniformity.** Torquato (2018) classifies hyperuniform point processes by the scaling of local number variance $\sigma^2(R) \sim R^\gamma$ inside a $d$-dimensional spherical window of radius $R$ (in $d = 2$, Class I hyperuniformity corresponds to $\gamma = 1$, i.e. $\sigma^2(R)/R = O(1)$, whereas Poisson random fields have $\gamma = 2$ and anti-hyperuniform/clustered fields have $\gamma > 2$). Gabrielli, Joyce & Torquato (2008), Oğuz et al. (2017), and Kim & Torquato (2018) characterize hyperuniformity in quasicrystals and stochastically perturbed lattices $x_i = R_i + u_i$. We replace stochastic $u_i$ with a deterministic $K$-mode algebraic field $\varepsilon\eta(x)$ and benchmark directly against the uncorrelated Gaussian perturbed-lattice baseline of Kim & Torquato (2018).
- **Spectrally Tunable Procedural Noise.** Sparse Gabor convolution (Lagae et al. 2009) achieves arbitrary continuous power spectra via cell-hashed PRNG kernels in floating point. Our lab explores the opposite extreme: globally deterministic, PRNG-free fields with exact algebraic predicates.
- **Computable Analysis and Exact Geometric Computation (EGC).** Because every computable function on $\mathbb{R}$ is continuous (Weihrauch 2000), nearest-integer rounding is undecidable on arbitrary computable reals. Under the EGC paradigm (Yap 1997), geometric predicates over algebraic number fields are instead decided with zero error using exact integer arithmetic (`signQuadBig`, `roundQuadBig`), deferring float conversion until final rendering.

---

## 3. Mathematical Model and Exact Algorithms

### 3.1 Quadratic Field Primitives (`algebra.js`)

For a square-free positive integer $D > 1$, elements of $K = \mathbb{Q}(\sqrt{D})$ are represented as rational pairs $\xi = (A + B\sqrt{D})/q$ with $A, B, q \in \mathbb{Z}$, $q > 0$, carrying real embedding $\sigma_+(\xi) = (A + B\sqrt{D})/q$, Galois conjugate $\sigma_-(\xi) = (A - B\sqrt{D})/q$, and algebraic norm $N_{K/\mathbb{Q}}(\xi) = (A^2 - D B^2)/q^2$. Four exact `BigInt` primitives underpin the `exact` engine:

1. **Exact floor of $n\sqrt{D}$ (`floorSqrtDBig`):** Since $D$ is square-free $> 1$, $n\sqrt{D} \in \mathbb{Z} \iff n = 0$, so
   $$\lfloor n\sqrt{D} \rfloor = \begin{cases} 0 & n = 0, \\ \operatorname{isqrt}(n^2 D) & n > 0, \\ -\operatorname{isqrt}(n^2 D) - 1 & n < 0, \end{cases}$$
   where $\operatorname{isqrt}$ is exact Newton integer square root over `BigInt`.
2. **Exact algebraic sign (`signQuadBig`):** For nonzero $A, B \in \mathbb{Z}$ of opposite signs,
   $$\operatorname{sign}(A + B\sqrt{D}) = \operatorname{sign}(A)\cdot\operatorname{sign}(A^2 - D B^2).$$
3. **Exact nearest-integer snapping (`roundQuadBig`):** Computes the unique $m \in \mathbb{Z}$ such that $(A + B\sqrt{D})/q - m \in [-\tfrac{1}{2}, \tfrac{1}{2})$, bracketing with Euclidean floor division of $A + \lfloor B\sqrt{D} \rfloor$ by $q$ and refining via exact `signQuadBig` checks on $2(A + B\sqrt{D}) - (2m \pm 1)q$.
4. **Cancellation-free float64 evaluation (`exactRealQuadBig`):** Added to resolve H4. To evaluate $(A + B\sqrt{D})/q$ when $|A|$ and $|B\sqrt{D}|$ are individually $O(|x|)$ but cancel to $O(1)$, we compute with fixed-point scale $S = 2^{53}$ entirely in `BigInt`:
   $$\operatorname{exactRealQuadBig}(A, B, q, D) = \frac{\operatorname{round}\!\big((A S + \lfloor B S \sqrt{D} \rfloor) / q\big)}{S}.$$
   Because the cancelling rational and irrational parts are summed at 53 bits of fractional precision _before_ converting to IEEE-754 `Number`, catastrophic cancellation is eliminated at arbitrary pan horizons.

### 3.2 Field Engines and Observables (`field.js`)

Let $\langle t \rangle = t - \lfloor t \rfloor - \tfrac{1}{2} \in [-\tfrac{1}{2}, \tfrac{1}{2})$ denote the centered fractional part. For mode count $K \ge 1$, bandwidth scale $\alpha_{\text{scale}} > 0$, deformation amplitude $\varepsilon \ge 0$, and seed $s$:

- **Exact $\mathbb{Z}[\sqrt{D}]$ Beatty Engine (`engine = 'exact'`):** Coordinates are quantized to rationals $(x_{\text{num}}/Q_{\text{coord}}, y_{\text{num}}/Q_{\text{coord}})$ with $Q_{\text{coord}} = 1024$ and modulus $M = Q_{\text{freq}} Q_{\text{coord}} = 2^{20}$. For each mode $k \in \{1, \dots, K\}$, four integer linear forms $n^A_{k,x}, n^A_{k,y}, n^B_{k,x}, n^B_{k,y}$ are evaluated, and exact centered fractional parts
  $$\left\langle \frac{n\sqrt{D}}{M} \right\rangle = \frac{-(2m + 1)M + 2n\sqrt{D}}{2M}, \qquad m = \left\lfloor \frac{n\sqrt{D}}{M} \right\rfloor,$$
  are summed with integer weights $w_k = \max(1, \operatorname{round}(W_{\text{scale}}/k))$ ($W_{\text{scale}} = 2520$) over common denominator $\Delta = 4 M W_{\text{scale}}$. The real embedding satisfies $|\sigma_+(\eta_j(x))| \le \tfrac{1}{2} H_K$, where $H_K = \sum_{k=1}^K 1/k$, while the individual components $A_j/\Delta$ and $B_j/\Delta$ grow linearly as $O(|x|)$.
- **Smooth Trigonometric Engine (`engine = 'trig'`):** Sums $K$ incommensurate sinusoids $\sum_{k=1}^K \frac{1}{k}\sin(2\pi \alpha_k \cdot x + \phi_{k,1})$ and $\cos(2\pi \beta_k \cdot x + \phi_{k,2})$ in float64 with frequencies seeded from $\sqrt{D}$ and $\varphi = (1+\sqrt{5})/2$.

From $\eta(x) = (a_x + b_x\sqrt{D},\; a_y + b_y\sqrt{D})$, five scalar observables are extracted: `magnitude` ($\|\sigma_+(\eta)\|_2$), `snapped` ($\|T_\varepsilon(x) - S(x)\|_2$ where $T_\varepsilon(x) = x + \varepsilon\sigma_+(\eta(x))$ and $S(x) = \operatorname{round}(T_\varepsilon(x))$), `rational` ($\|(a_x, a_y)\|_2$), `irrational` ($\sqrt{D}\|(b_x, b_y)\|_2$), and `conjugate` ($\|\sigma_-(\eta)\|_2$). Six domain-specific fractal diagnostics (`fractals.js`) further probe iterated snapping (`snap_julia`), Minkowski internal-space IFS (`galois_carpet`), multi-scale Beatty cascades (`beatty_weierstrass`), Gauss-map continued-fraction resonance (`diophantine_flame`), IEEE-754 snap divergence seams (`horizon_catastrophe`), and conjugate-coupled symplectic kicks (`quasicrystal_attractor`).

### 3.3 Complexity

Per-pixel evaluation costs $O(W H u^2 K)$ in `trig` mode and $O(W H u^2 K \cdot M_{\text{isqrt}}(b))$ in `exact` mode, where $u \times u$ is the supersampling factor and $b = O(\log(|x| Q_{\text{coord}} Q_{\text{freq}} \sqrt{D}))$ is the `BigInt` bit length. All field, FFT, autocorrelation, and fractal routines are 100% deterministic; the sole stochastic routine is the seeded autocorrelation random walk.

---

## 4. Experimental Setup and Reproducible Harness

All experiments were executed headlessly via the Node.js CLI (`tools/cli.mjs`) orchestrated by `tools/run-research-agenda.mjs` (Node `v22.23.4`, Git SHA `47ffcd8d`, total wall time `240.6 s`). Prior to sweeping, `cli.mjs verify --checks invariants,determinism` confirmed exact arithmetic invariants and bitwise determinism.

### Experimental Suites (2,874 Total Runs)

| Suite / Probe                            | Target                  | Design & Grid                                                                                                                                                                  |   Runs   |
| :--------------------------------------- | :---------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------: |
| **Suite 1 (Baseline)**                   | Invariants & validation | $D \in \{2,3,5\}$, `exact`/`trig`, `magnitude`/`snapped`, $K=1$, $S_{\text{grid}} \in \{128, 256\}$                                                                            |    24    |
| **Suite 2 (Hyperuniformity & Spectrum)** | H1, H3                  | $D \in \{2,3,5,7,11,13,19,29\}$, `exact`/`trig`, `magnitude`/`snapped`, $K \in \{1,3,8,16\}$, $\varepsilon \in \{0.05,0.15,0.3,0.6,1.2\}$, seeds `0..2`, $S_{\text{grid}}=128$ |  1,920   |
| **Suite 3 (Precision Horizon)**          | H2                      | $P = 2^b$ ($b \in \{8,12,\dots,52\}$), $D \in \{2,3,5,7,13,19,29,41\}$, $\varepsilon \in \{0.1,0.3,1.0\}$, seeds `0..2`, $K=3$, $S_{\text{grid}}=64$, `exact`/`snapped`        |   864    |
| **Suite 4 (Autocorrelation Walks)**      | H5                      | $D \in \{2,5,13\}$, `exact`/`trig`, seeds `0..4`, $K=3$, $S_{\text{grid}}=64$, 40 steps/walk vs. step-matched isotropic walks                                                  | 30 walks |
| **Suite 5 (Aliasing & Supersampling)**   | Nyquist / $u$           | $D=5$, $K=3$, $\varepsilon=0.3$, `exact`/`trig`, `magnitude`/`snapped`, $\alpha_{\text{scale}} \in \{0.08,0.5,1.5\}$, $u \in \{1,2,4\}$, $S_{\text{grid}}=128$                 |    36    |
| **High-Res H1 & Probes**                 | H1, H3, H4              | $512^2 / L = 128$ scaling (`exact`, `trig`, Gaussian $\sigma=0.15$); H3 norm-sorted shaping ($K=16, D=5$); H4 80-bit `BigInt` oracle probe ($b \in [8, 45]$)                   |    —     |

### Metrics and Statistical Analysis

- **Local Number Variance $\sigma^2(R)$:** Point counts of $P_\varepsilon = \{x + \varepsilon\sigma_+(\eta(x)) : x \in \mathbb{Z}^2\}$ in randomly placed circular windows of radius $R \in [2, L/4]$ ($L = 128$, 400 windows/radius in the high-res study); log–log OLS slope yields $\gamma$ ($\gamma = 1$ is Class I hyperuniform).
- **Radial Power Spectrum $S(k)$:** Hann-windowed 2D FFT azimuthally averaged into radial bins; log–log OLS fit yields spectral slope $\beta$ and $R^2$.
- **Snap-Flip Rate $p_{\text{flip}}$:** Exact Hamming disagreement fraction between `roundQuadBig` and float64 `Math.round` at pan horizon $P = 2^b$.
- **Cancellation Bit-Loss:** $\max(0, 53 + \log_2 |\hat{r} - r_{\text{oracle}}|)$ against an 80-bit `BigInt` $\operatorname{isqrt}$ oracle across 32 lattice sites per horizon.
- **Uncertainty & Significance:** 1,000-replicate percentile bootstrap 95% confidence intervals; two-sided 5,000-replicate paired permutation test for H5.

---

## 5. Experimental Results

### 5.1 Visual Atlas Overview

To ground the quantitative metrics, Figures A–E in the companion report ([report.html](../results/research-agenda/report.html)) render 42 headless $256^2$ fields. Figure 1 below contrasts the two engines on `magnitude` and `snapped` modes at $D = 5$: the `exact` engine produces crisp, quasi-crystalline Beatty moiré ridges with sharp discontinuity lines, whereas `trig` produces smooth, band-limited waves whose long-wavelength crests span dozens of lattice units.

|                        `exact` · `magnitude` ($D=5$)                         |                        `trig` · `magnitude` ($D=5$)                        |                       `exact` · `snapped` ($D=5$)                        |                       `trig` · `snapped` ($D=5$)                       |
| :--------------------------------------------------------------------------: | :------------------------------------------------------------------------: | :----------------------------------------------------------------------: | :--------------------------------------------------------------------: |
| ![exact magnitude](../results/research-agenda/figures/A_exact_magnitude.webp) | ![trig magnitude](../results/research-agenda/figures/A_trig_magnitude.webp) | ![exact snapped](../results/research-agenda/figures/A_exact_snapped.webp) | ![trig snapped](../results/research-agenda/figures/A_trig_snapped.webp) |

_Figure 1: Direct side-by-side comparison of the exact $\mathbb{Z}[\sqrt{5}]$ Beatty engine vs. smooth float64 `trig` preview ($D=5, K=3, \alpha_{\text{scale}}=0.08, \varepsilon=0.30, 256^2$)._

Varying the quadratic discriminant $D \in \{2, 3, 5, 7, 13, 29\}$ alters the continued-fraction partial quotients of $\sqrt{D}$ and rotates/rescales the Beatty grating geometry, while sweeping $\varepsilon \in \{0.1, 0.3, 0.8, 1.5\}$ drives lattice points across half-integer snap seams and sweeping $K \in \{1, 3, 12, 32\}$ superimposes additional incommensurate gratings:

|                 $D=2$ (`exact` · `magnitude`)                 |                 $D=13$ (`exact` · `magnitude`)                  |           $\varepsilon=1.5$ (`exact` · `snapped`)            |             $K=32$ (`exact` · `magnitude`)             |
| :-----------------------------------------------------------: | :-------------------------------------------------------------: | :----------------------------------------------------------: | :----------------------------------------------------: |
| ![D=2](../results/research-agenda/figures/B_D2_magnitude.webp) | ![D=13](../results/research-agenda/figures/B_D13_magnitude.webp) | ![eps=1.5](../results/research-agenda/figures/C_eps_1_5.webp) | ![K=32](../results/research-agenda/figures/C_K_32.webp) |

_Figure 2: Effect of discriminant $D$, large deformation amplitude $\varepsilon = 1.5$, and high mode count $K = 32$ in the exact $\mathbb{Z}[\sqrt{D}]$ engine._

---

### 5.2 Hyperuniformity Scaling and the Engine Split (H1)

Suite 2 (1,920 runs) and the high-resolution $512^2 / L = 128$ study uncover a striking **engine split** in hyperuniformity:

| Engine       | Regime                            | $n$ | Mean $\gamma$ | 95% Bootstrap CI | Mean $R^2$ | High-Res ($L=128$) $\gamma$ | Classification                             |
| :----------- | :-------------------------------- | :-: | :-----------: | :--------------: | :--------: | :-------------------------: | :----------------------------------------- |
| **`exact`**  | Bounded ($\varepsilon H_K < 0.5$) | 192 |   **1.031**   | $[1.021, 1.041]$ |   0.968    |          **1.024**          | **Class I hyperuniform**                   |
| **`exact`**  | Large ($\varepsilon H_K \ge 0.5$) | 288 |     1.118     | $[1.090, 1.149]$ |     —      |              —              | Near-Class I / weakly degraded             |
| **`trig`**   | Bounded ($\varepsilon H_K < 0.5$) | 192 |   **1.850**   | $[1.772, 1.928]$ |   0.907    |          **2.366**          | **Non- / Anti-hyperuniform**               |
| **`trig`**   | Large ($\varepsilon H_K \ge 0.5$) | 288 |     2.321     | $[2.269, 2.373]$ |     —      |              —              | **Anti-hyperuniform**                      |
| **Gaussian** | Uncorrelated ($\sigma = 0.15$)    |  —  |       —       |        —         |     —      |          **0.982**          | **Class I baseline** (Kim & Torquato 2018) |

In the high-resolution $L = 128$ profile (Report Figure 1), $\sigma^2(R)/R$ remains completely flat across $R \in [2, 32]$ for both `exact` ($\gamma = 1.024$) and the uncorrelated Gaussian perturbed-lattice baseline ($\gamma = 0.982$), confirming Class I surface-area scaling $\sigma^2(R) \propto R$. By contrast, `trig`'s $\sigma^2(R)/R$ grows steeply with $R$ ($\gamma = 2.366$). The $512^2$ radial power spectrum (Report Figure 2) explains why: `trig` concentrates overwhelming energy at low wavenumbers ($\beta = -3.600$), producing coherent long-wavelength displacement swells that push large patches of lattice points collectively across circular window boundaries—inducing bulk-like and super-Poissonian density fluctuations. The `exact` engine, despite sharing the same nominal bandwidth $\alpha_{\text{scale}} = 0.08$, spreads its variance across high-frequency sawtooth harmonics ($\beta = -0.559$), decorrelating displacements over short spatial scales so that boundary fluctuations dominate and Class I hyperuniformity survives.

Breaking down `exact` bounded $\gamma$ by quadratic discriminant $D$ (Table 1 of the report) shows **no strong ordering by continued-fraction partial-quotient size**:

| $D$ |         $\sqrt{D}$         | Mean $\gamma$ (`exact`, bounded) | 95% Bootstrap CI |
| :-: | :------------------------: | :------------------------------: | :--------------: |
|  2  | $\sqrt{2} \approx 1.4142$  |              1.089               | $[1.050, 1.137]$ |
|  3  | $\sqrt{3} \approx 1.7321$  |              1.031               | $[1.011, 1.053]$ |
|  5  | $\sqrt{5} \approx 2.2361$  |              1.039               | $[1.007, 1.074]$ |
|  7  | $\sqrt{7} \approx 2.6458$  |              1.024               | $[1.007, 1.040]$ |
| 11  | $\sqrt{11} \approx 3.3166$ |              1.037               | $[1.016, 1.059]$ |
| 13  | $\sqrt{13} \approx 3.6056$ |              0.996               | $[0.966, 1.027]$ |
| 19  | $\sqrt{19} \approx 4.3589$ |              1.011               | $[0.987, 1.037]$ |
| 29  | $\sqrt{29} \approx 5.3852$ |              1.017               | $[0.998, 1.034]$ |

All eight discriminants cluster tightly near $\gamma \approx 1.00$–$1.04$ (with $D = 2$ slightly higher at $1.089$), refuting the sub-hypothesis that $D = 5$ uniquely minimizes the hyperuniformity exponent.

---

### 5.3 Precision-Horizon Catastrophe (H2)

Suite 3 (864 runs across 8 discriminants, 3 amplitudes, and 3 seeds) measures the exact Hamming disagreement rate $p_{\text{flip}}(b)$ between `algebra.js:roundQuadBig` and IEEE-754 float64 `Math.round` at pan horizons $P = 2^b$:

| Horizon $P = 2^b$  | Mean $p_{\text{flip}}$ |  95% Bootstrap CI  | Max $p_{\text{flip}}$ (across $D, \varepsilon$) |
| :----------------: | :--------------------: | :----------------: | :---------------------------------------------: |
| $2^8 \dots 2^{40}$ |        $0.0000$        | $[0.0000, 0.0000]$ |                    $0.0000$                     |
|      $2^{44}$      |        $0.0003$        | $[0.0001, 0.0004]$ |                    $0.0029$                     |
|      $2^{48}$      |        $0.0035$        | $[0.0024, 0.0048]$ |                    $0.0166$                     |
|      $2^{52}$      |        $0.0285$        | $[0.0192, 0.0382]$ |                    $0.1680$                     |

The results confirm a sharp catastrophe threshold at **$b_c \approx 44$**: below $2^{40}$ lattice units, IEEE-754 double precision retains enough mantissa bits to resolve every half-integer snap boundary in the $64^2$ test patch without a single flip. Above $b_c \approx 44$, the mean flip rate grows by roughly an order of magnitude every 4 bits ($\sim 11\times$ from $b=44$ to $b=48$, and $\sim 8\times$ from $b=48$ to $b=52$), consistent with a $2^{b-53}$ pre-saturation scaling law as the float64 ULP approaches the distance to half-integer Voronoi seams. At $P = 2^{52}$ (where float64 ULP equals $1.0$), up to $16.8\%$ of lattice sites snap to the wrong integer cell.

However, high-pan mean flip rates ($b \ge 32$) vary only between $0.49\%$ and $0.61\%$ across $D \in \{2, 3, 5, 7, 13, 19, 29, 41\}$, showing that the onset threshold is governed primarily by the IEEE-754 significand budget and displacement amplitude rather than the continued-fraction constant of $\sqrt{D}$.

---

### 5.4 Inverse Spectral Shaping and the Sawtooth Harmonic Floor (H3)

Testing H3 at $D = 5$, $K = 16$, $\alpha_{\text{scale}} = 0.25$ ($128^2$ grid), we sorted integer linear forms $\ell_k$ by Euclidean norm $\|\ell_k\|_2$ and assigned rational weights $w_k = \max(1, \operatorname{round}(W_{\text{scale}}(\|\ell_k\|/\|\ell_{\max}\|)^{\beta_{\text{target}}/2}))$:

| Target Slope $\beta_{\text{target}}$ | Achieved Slope $\beta$ | Radial Fit $R^2$ |
| :----------------------------------: | :--------------------: | :--------------: |
|            $-2.0$ (brown)            |        $-0.401$        |     $0.187$      |
|            $-1.0$ (pink)             |        $-0.377$        |     $0.168$      |
|            $0.0$ (white)             |        $-0.349$        |     $0.146$      |
|            $+1.0$ (blue)             |        $-0.318$        |     $0.124$      |

**H3 is decisively refuted.** Across a 3-unit swing in target slope ($\beta_{\text{target}} \in [-2, +1]$), the achieved radial slope shifts by only $0.083$ (from $-0.401$ to $-0.318$) with poor power-law linearity ($R^2 \le 0.187$). The mechanism is analytical: each exact Beatty grating has the sawtooth Fourier series
$$\langle t \rangle = -\frac{1}{\pi}\sum_{m=1}^{\infty} \frac{\sin(2\pi m t)}{m},$$
whose $m$-th harmonic folds energy onto wavevector $m\ell_k\sqrt{D}/M$ with power decaying as $m^{-2}$ (and aliasing back across the pixel Nyquist boundary). Consequently, even when fundamental weights $w_k$ strongly favor low or high $\|\ell_k\|$, the superposition of $1/m$ harmonics and their aliased reflections pins the azimuthally averaged spectrum near a shallow negative floor ($\beta \approx -0.35$). Achieving steep colored spectra ($\beta \le -1$ or $\beta \ge +1$) therefore requires smooth kernels (such as `trig` or Gabor convolution) rather than raw sawtooth gratings.

---

### 5.5 Catastrophic Cancellation and the `exactRealQuadBig` Fix (H4)

In `field.js:etaExactAt`, the exact fractional-part sum stores $\eta_j(x) = (A_j + B_j\sqrt{D})/\Delta$ where $|A_j|/\Delta$ and $|B_j\sqrt{D}|/\Delta$ each grow linearly as $O(|x|)$ while their sum remains $O(1)$. Probing $D = 5, K = 3, \alpha_{\text{scale}} = 0.08$ over 32 lattice sites at pan horizons $P = 2^b$ against an 80-bit `BigInt` $\operatorname{isqrt}$ oracle confirms catastrophic cancellation in naive float64 `QuadField.toReal` and verifies that `exactRealQuadBig` eliminates it completely:

| Pan Horizon $P$ | Naive `toReal` Max Err | Naive Bits Lost (of 53) | Fixed `exactRealQuadBig` Max Err | Fixed Bits Lost |
| :-------------: | :--------------------: | :---------------------: | :------------------------------: | :-------------: |
|      $2^8$      | $4.44 \times 10^{-16}$ |          $2.0$          |      $1.11 \times 10^{-16}$      |      **0**      |
|    $2^{16}$     | $1.24 \times 10^{-13}$ |         $10.1$          |      $1.11 \times 10^{-16}$      |      **0**      |
|    $2^{20}$     | $1.65 \times 10^{-12}$ |         $13.9$          |      $1.11 \times 10^{-16}$      |      **0**      |
|    $2^{25}$     | $4.36 \times 10^{-11}$ |         $18.6$          |      $1.11 \times 10^{-16}$      |      **0**      |
|    $2^{30}$     | $2.01 \times 10^{-9}$  |         $24.1$          |      $1.11 \times 10^{-16}$      |      **0**      |
|    $2^{35}$     | $6.17 \times 10^{-8}$  |         $29.0$          |      $1.11 \times 10^{-16}$      |      **0**      |
|    $2^{40}$     | $1.56 \times 10^{-6}$  |         $33.7$          |      $1.11 \times 10^{-16}$      |      **0**      |
|    $2^{45}$     | $2.68 \times 10^{-5}$  |         $37.8$          |      $1.11 \times 10^{-16}$      |      **0**      |

Naive `toReal` loses precision linearly at $\approx 1$ bit per doubling of $P$, reaching $37.8$ bits lost at $P = 2^{45}$. Replacing it with `exactRealQuadBig` in `etaExactAt` restores full IEEE-754 machine precision ($1.11 \times 10^{-16} = 2^{-53}$, $0$ bits lost) across every horizon tested.

---

### 5.6 Autocorrelation-Guided Random Walks (H5)

Suite 4 compared 30 seeded 40-step autocorrelation-guided walks (`topAutocorrVectors` $\to$ `acWalkStep`) against isotropic random walks matched to the exact per-step Euclidean norm distribution ($K = 3, \alpha_{\text{scale}} = 0.08, \varepsilon = 0.30, 64^2$):

|     $D$     |       Engine       | Autocorrelation Walk Mean $L_2$ | Isotropic Walk Mean $L_2$ |        Reduction        |
| :---------: | :----------------: | :-----------------------------: | :-----------------------: | :---------------------: |
|      2      |      `exact`       |             0.2177              |          0.2221           |          2.0%           |
|      2      |       `trig`       |             1.1661              |          1.1879           |          1.8%           |
|      5      |      `exact`       |             0.2091              |          0.2138           |          2.2%           |
|      5      |       `trig`       |             1.6494              |          1.6571           |          0.5%           |
|     13      |      `exact`       |             0.2103              |          0.2161           |          2.7%           |
|     13      |       `trig`       |             1.9743              |          2.3851           |          17.2%          |
| **Overall** | **All (30 walks)** |           **0.9045**            |        **0.9804**         | **7.7% ($p = 0.1778$)** |

**H5 is refuted at $K = 3$.** While every configuration shows a small positive reduction, the overall $7.7\%$ improvement does not reach statistical significance ($p = 0.1778$) and falls far short of the $40\%$ target. With $K = 3$ incommensurate 2D grating pairs (six independent spatial wavevectors), no single pair of short-lag autocorrelation vectors can simultaneously align all six phases; only in the smoother `trig` field at $D = 13$ does a dominant low-frequency beat produce a noticeable ($17.2\%$) reduction. Notably, `exact` walks have $\sim 7\times$ smaller absolute patch $L_2$ variance than `trig` walks simply because the `exact` magnitude field has smaller dynamic range ($\approx [0, 1.1]$ vs. $[0, 6.2]$).

---

### 5.7 Spatial Aliasing, Supersampling, and Algebraic Fractals (Suite 5 & Gallery E)

Suite 5 (36 runs at $D = 5, K = 3, \varepsilon = 0.30, 128^2$) verifies the Nyquist diagnostic $\mathcal{N} = \alpha_{\text{scale}} z_{\text{eff}} / u$. At $\alpha_{\text{scale}} = 1.5$ and point sampling ($u = 1, \mathcal{N} = 1.50 \ge 1$), pixel-lattice moiré aliasing inflates the apparent field standard deviation (`exact` magnitude `std = 0.1530`, `trig` magnitude `std = 1.1688`). Box-filter supersampling to $u = 2$ ($\mathcal{N} = 0.75$) and $u = 4$ ($\mathcal{N} = 0.38$) suppresses aliased high-frequency fold-back, compressing `std` to `0.0710` / `0.0424` (`exact`) and `0.7595` / `0.7101` (`trig`) and eliminating false snap seams (`trig` `snapped` `seam_fraction` drops from $28.8\%$ at $u = 1$ to $1.43\%$ at $u = 4$).

|        `exact` · $u=1\times$ ($\mathcal{N}=1.50$)         |        `exact` · $u=4\times$ ($\mathcal{N}=0.38$)         |                          `horizon_catastrophe` ($D=5$)                           |                          `beatty_weierstrass` ($D=5$)                          |
| :-------------------------------------------------------: | :-------------------------------------------------------: | :------------------------------------------------------------------------------: | :----------------------------------------------------------------------------: |
| ![u=1](../results/research-agenda/figures/D_exact_u1.webp) | ![u=4](../results/research-agenda/figures/D_exact_u4.webp) | ![horizon](../results/research-agenda/figures/E_fractal_horizon_catastrophe.webp) | ![beatty](../results/research-agenda/figures/E_fractal_beatty_weierstrass.webp) |

_Figure 3: Left pair: spatial aliasing at $\alpha_{\text{scale}} = 1.5, u = 1$ vs. $u = 4\times$ supersampling. Right pair: headless $256^2$ renders of `horizon_catastrophe` (IEEE-754 vs. exact $\mathbb{Q}(\sqrt{5})$ snap divergence seams) and `beatty_weierstrass` (multi-scale exact $\mathbb{Z}[\sqrt{5}]$ Sturmian cascade, $H = 0.55$)._

---

## 6. Discussion

Taken together, our five studies clarify what exact quadratic-field arithmetic actually buys—and where its mathematical limits lie:

1. **The Hyperuniformity–Tunability Trade-Off (H1 vs. H3):** The same property of the `exact` engine that _preserves_ Class I hyperuniformity—discontinuous sawtooth jumps whose $1/m$ harmonics rapidly decorrelate long-wavelength displacements—is the exact property that _prevents_ continuous inverse spectral shaping. Conversely, `trig` allows smooth spectral shaping but destroys hyperuniformity ($\gamma \approx 1.85$–$2.37$) via long-wavelength correlations.
2. **Exact Predicates vs. Cancellation-Free Evaluation (H2 vs. H4):** Exact geometric computation in $\mathbb{Q}(\sqrt{D})$ requires _both_ exact integer predicates (`roundQuadBig` to prevent topological snap flips past $b_c \approx 44$) and cancellation-free evaluation (`exactRealQuadBig` to prevent 37.8-bit floating-point drift in continuous observables when algebraic terms cancel). Solving only the predicate leaves continuous metrics corrupted at modest pan ($P \ge 2^{16}$).
3. **Engine Architecture Dominates Discriminant Arithmetic:** Across both H1 ($\gamma \in [0.996, 1.089]$) and H2 (high-pan $p_{\text{flip}} \in [0.49\%, 0.61\%]$), variation across square-free discriminants $D \in [2, 41]$ is an order of magnitude smaller than the structural gap between `exact` and `trig` or between naive and cancellation-free evaluation. Multi-mode superposition ($K \ge 3$) averages out single-frequency Diophantine extremal effects.

---

## 7. Limitations and Future Work

1. **Bounded-Window $\mathbb{Z}[\sqrt{D}]$ Reformulation:** While `exactRealQuadBig` fixes float64 cancellation in `magnitude` mode, the individual components $a(x), b(x)$ and Galois conjugate $\sigma_-(\eta(x))$ in `etaExactAt` still grow linearly as $O(|x|)$. Constructing a true bounded-window cut-and-project displacement field (where $\sigma_-(\eta(x))$ stays uniformly bounded) remains open.
2. **Low-$K$ Regime for H5 and Convergent Alignment:** Suite 4 tested H5 only at $K = 3$; testing $K = 1, 2$ and directly measuring alignment between recovered autocorrelation lags and continued-fraction convergents $p_n/q_n$ of $\sqrt{D}$ is a natural follow-up.
3. **Direct Gabor Baseline & Fractal Dimension Fits:** Benchmarking compute throughput (ms/megapixel) and spectral MSE directly against sparse Gabor convolution (Lagae et al. 2009), and measuring box-counting dimensions $D_{\text{box}}$ of `beatty_weierstrass` against the theoretical $3 - H$ prediction across $H \in \{0.25, 0.55, 0.85\}$, remain for a subsequent revision.
4. **Analytical Proofs & Higher-Degree Extensions:** Formalizing the aperiodicity theorem for multi-mode Beatty gratings, deriving a closed-form pre-saturation bound for $p_{\text{flip}}(b)$, and extending exact predicates to cubic fields $\mathbb{Q}(\rho)$ and 3D lattices.

---

## 8. Reproducibility

All results, tables, charts, and 42 PNG figures in this paper are reproduced in a single command from the repository root (`Node v22.23.4`, Git SHA `47ffcd8d`, wall time `240.6 s`):

```bash
node quadratics/irrational_lattice/tools/run-research-agenda.mjs
```

- **Interactive HTML Report:** [results/research-agenda/report.html](../results/research-agenda/report.html)
- **Machine-Readable Summary:** [results/research-agenda/analysis-summary.json](../results/research-agenda/analysis-summary.json)
- **Raw Sweep Datasets:** `results/research-agenda/suite{1,2,3,4,5}/` and `results/research-agenda/configs/`
- **Rendered Visual Atlas (42 PNGs):** `results/research-agenda/figures/`

---

## References

1. **Baake, M., & Grimm, U. (2013).** _Aperiodic Order: Volume 1, A Mathematical Invitation_. Encyclopedia of Mathematics and its Applications, Vol. 149, Cambridge University Press. DOI: `10.1017/CBO9781139025256`.
2. **Gabrielli, A., Joyce, M., & Torquato, S. (2008).** Tilings of space and superhomogeneous point processes. _Physical Review E_, 77, 031125. DOI: `10.1103/PhysRevE.77.031125`.
3. **Kim, J., & Torquato, S. (2018).** Effect of imperfections on the hyperuniformity of many-body systems. _Physical Review B_, 97, 054105. DOI: `10.1103/PhysRevB.97.054105`.
4. **Kuipers, L., & Niederreiter, H. (1974).** _Uniform Distribution of Sequences_. Wiley-Interscience (republished by Dover Publications).
5. **Lagae, A., Lefebvre, S., Drettakis, G., & Dutré, P. (2009).** Procedural Noise using Sparse Gabor Convolution. _ACM Transactions on Graphics (SIGGRAPH 2009)_, 28(3). DOI: `10.1145/1531326.1531360`.
6. **Lothaire, M. (2002).** _Algebraic Combinatorics on Words_ (Ch. 2: _"Sturmian Words"_ by J. Berstel & P. Séébold). Encyclopedia of Mathematics and its Applications, Vol. 90, Cambridge University Press. DOI: `10.1017/CBO9781107326019`.
7. **Meyer, Y. (1972).** _Algebraic Numbers and Harmonic Analysis_. North-Holland.
8. **Moody, R. V. (2000).** Model sets: A survey. arXiv:`math/0002020`.
9. **Oğuz, E. C., Socolar, J. E. S., Steinhardt, P. J., & Torquato, S. (2017).** Hyperuniformity of quasicrystals. _Physical Review B_, 95, 054119. DOI: `10.1103/PhysRevB.95.054119`.
10. **Torquato, S. (2018).** Hyperuniform states of matter. _Physics Reports_, 745, 1–95. DOI: `10.1016/j.physrep.2018.03.001`.
11. **Weihrauch, K. (2000).** _Computable Analysis: An Introduction_. Springer, Berlin, Heidelberg. DOI: `10.1007/978-3-642-56999-9`.
12. **Yap, C.-K. (1997).** Towards exact geometric computation. _Computational Geometry: Theory and Applications_, 7(1–2), 3–23. DOI: `10.1016/0925-7721(95)00040-2`.
