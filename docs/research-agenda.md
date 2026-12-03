# Publishable Research and Experiment Agenda: Irrational Lattice

This document charts a rigorous, CLI-driven path from the interactive **Irrational Lattice** lab (`quadratics/irrational_lattice/`) to a publishable research paper. It directly connects the mathematical specification in [algorithm-and-math.md](algorithm-and-math.md), the verified literature gaps in [prior-work.md](prior-work.md), and the Hybrid Node.js/Playwright CLI in [cli-plan.md](cli-plan.md).

---

## 1. Research Thesis & Target Venues

### Central Research Thesis

Can a deterministic, exact-arithmetic displacement field over $\mathbb{Z}[\sqrt{D}]$ combined with a nonlinear nearest-lattice quantizer $S(x) = \operatorname{round}(x + \varepsilon\eta(x))$ serve as a **provably aperiodic, hyperuniform, and spectrally tunable "algebraic colored noise" primitive** — and how do its diffraction spectrum, hyperuniformity class, and floating-point precision horizon depend on the quadratic discriminant $D$, mode count $K$, and amplitude $\varepsilon$?

### Target Publication Venues

| Venue                                                                | Fit & Expectations                                                                                                                                 | Angle to Emphasize                                                                                                                              |
| -------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| _**Experimental Mathematics**_ (Taylor & Francis)                    | Rigorous computational experiments, conjectures backed by high-precision arithmetic, exact vs. numerical diagnostics                               | Exact $\mathbb{Z}[\sqrt{D}]$ Beatty snapping, Diophantine control of snap-seam catastrophe horizons, and autocorrelation-convergent conjectures |
| _**Physical Review E**_ (APS)                                        | Quantitative statistical physics, structure factor $S(k)$, number-variance $\sigma^2(R)$ scaling laws, comparison to stochastic perturbed lattices | Hyperuniformity classification (Class I/II/III) of algebraic Beatty-perturbed lattices vs. Kim & Torquato (2018) and Oğuz et al. (2017)         |
| _**ACM Transactions on Mathematical Software (TOMS)**_ or _**JOSS**_ | Reproducible software architecture, exact arithmetic algorithms, performance/accuracy benchmarks                                                   | Exact `BigInt` $\mathbb{Q}(\sqrt{D})$ field + snapping engine, precision-horizon benchmarks, and Hybrid CLI verification suite                  |
| **arXiv** (`math.NT` / `cond-mat.stat-mech` / `cs.CG`)               | Rapid dissemination as a preprint spanning number theory, statistical mechanics, and exact geometric computation                                   | Full unified paper + open reproducibility bundle                                                                                                |

---

## 2. Research Questions & Falsifiable Hypotheses

1. **RQ1 (Hyperuniformity of Algebraically Perturbed Lattices — Gap from Torquato 2018; Oğuz et al. 2017; Kim & Torquato 2018)**: Does the deformed point set $P_\varepsilon = \{x + \varepsilon\,\sigma_+(\eta(x)) : x \in \mathbb{Z}^2\}$ (and its snapped residual field) preserve Class I hyperuniformity ($\sigma^2(R) \sim R$, $S(k) \to 0$ as $k \to 0$) across both `exact` and `trig` engines, or do sawtooth harmonics in `exact` mode degrade hyperuniformity?
   - **H1**: For bounded displacement $\varepsilon H_K < \tfrac{1}{2}$, $P_\varepsilon$ is Class I hyperuniform ($\sigma^2(R) \propto R^{1}$) for both engines, with a strictly smaller prefactor for `D = 5` ($\sqrt{5}$, bounded partial quotients $= 1$) than for discriminants with larger partial quotients (e.g., `D = 7, 13, 19`).
   - _Confirm_: Log–log regression of $\sigma^2(R)$ vs. $R$ yields slope $\gamma = 1.00 \pm 0.05$ across $R \in [4, 128]$ and $S(k) \to 0$ as $k \to 0$.
   - _Refute_: $\gamma > 1.1$ (Class II/III or non-hyperuniform) or $S(0^+) > 0$ persisting as window size $L \to \infty$.
1. **RQ2 (Exact vs. Float64 Snap-Horizon Catastrophe — Gap from Weihrauch 2000; Yap 1997)**: How does the fraction of lattice sites where IEEE-754 float64 snapping disagrees with `algebra.js:roundQuadBig` scale with pan horizon $P = 2^b$, discriminant $D$, and amplitude $\varepsilon$?
   - **H2**: The snap-flip rate $p_{\text{flip}}(b; D, \varepsilon)$ exhibits a sharp threshold near $b_c \approx 53 - \log_2(\alpha_{\text{scale}} \varepsilon H_K) - c(D)$ and follows a power-law growth $p_{\text{flip}}(b) \propto 2^{b - 53}$ in the pre-saturation regime, with the onset shifted later for badly approximable quadratic irrationals (smaller Lagrange/partial-quotient bound of $\sqrt{D}$).
   - _Confirm_: Collapsed scaling of $p_{\text{flip}}$ vs. $b - b_c$ across $D \in \{2, 3, 5, 7, 11, 13, 19, 29, 41\}$ with $R^2 > 0.98$.
   - _Refute_: Flip rate is insensitive to $D$ or grows non-monotonically without a $2^{b-53}$ scaling law.
1. **RQ3 (Inverse Spectral Tunability under Exact Beatty Harmonics — Gap from Lagae et al. 2009)**: Can rational mode weights $w_k$ in `field.js:etaExactAt` match a target spectral power-law $S(k) \propto k^\beta$ (blue $\beta > 0$, pink $\beta = -1$, brown $\beta = -2$) within a bounded error despite the $1/m$ sawtooth harmonics of $\langle n\sqrt{D}/M \rangle$?
   - **H3**: Because $1/k$-weighted `makeFrequencies` does not sort $\|\alpha_k\|$ monotonically in $k$ (`algorithm.md` Part I §2), the current default weights yield a flat/irregular radial spectrum ($\beta \approx 0$), whereas sorting linear forms by $\|\ell_k\|_2$ and solving a non-negative least-squares weight assignment over `W_SCALE` achieves target slopes $\beta \in [-2, +2]$ with radial $R^2 > 0.90$ for $K \ge 16$.
   - _Confirm_: Default weights fail to produce $\beta \approx -1$ while norm-sorted rational weights hit target $\beta$ within $\pm 0.15$.
   - _Refute_: Sawtooth aliasing from higher harmonics prevents achieving $|\beta| > 1$ regardless of rational weight choice.
1. **RQ4 (Catastrophic Cancellation & Bounded-Window Reformulation — Gap from `docs/algorithm-and-math.md` §5–6)**: Does `etaExactAt`'s linear $O(|x|)$ growth in $a(x), b(x)$ cause measurable accuracy loss in `magnitude` mode at large pan $|p| \ge 2^{20}$, and does a BigInt-reduced evaluation (`toReal` computed after subtracting the integer part, or a true bounded-window cut-and-project field) eliminate this drift?
   - **H4**: At $|p| = 2^{25}$, current `etaExactAt` float64 `toReal` loses $> 35$ bits of accuracy relative to exact `BigInt` residual evaluation, whereas subtracting $\lfloor \cdot \rfloor$ before float conversion preserves full 53-bit precision up to arbitrary pan.
   - _Confirm_: Direct bit-error measurement against arbitrary-precision `BigInt` oracle.
   - _Refute_: Float64 error remains $< 10^{-12}$ at $|p| = 2^{25}$.
1. **RQ5 (Autocorrelation Near-Periods & Continued-Fraction Convergents — Gap from Baake & Grimm 2013)**: Do the top-2 displacement vectors recovered by `autocorr.js:topAutocorrVectors` cluster around continued-fraction convergents $p_n/q_n$ of $\sqrt{D}$, and does the seeded autocorrelation walk maintain bounded patch L2 discrepancy compared to an isotropic random walk of equal step length?
   - **H5**: For $K = 1, 2$ and $\alpha_{\text{scale}} z_{\text{eff}} < 0.5$, the autocorrelation walk reduces mean patch L2 difference by $\ge 40\%$ relative to an equal-stride isotropic random walk, and peak lag norms match denominators of convergents of $\sqrt{D}$.
   - _Confirm_: Paired permutation test ($p < 0.01$) across 20 seeds and 6 discriminants.
   - _Refute_: No statistically significant reduction in patch L2 difference over isotropic walk.

---

## 3. Experimental Program (CLI-Driven Studies)

All suites below run via `node quadratics/irrational_lattice/tools/cli.mjs` ([cli-plan.md](cli-plan.md)).

### Suite 1: Baseline & Validation Suite

- **Goal**: Verify exact arithmetic invariants (`roundQuadBig`, `signQuadBig`), reproduce classical 1D/2D Sturmian diffraction peaks (Lothaire 2002; Baake & Grimm 2013), and validate `computeFFT2D` / `topAutocorrVectors` against analytic single-mode ($K=1$) sinusoids and Beatty chains.
- **Variables**: $K = 1$, $D \in \{2, 3, 5\}$, `engine` $\in \{\text{exact}, \text{trig}\}$, `mode` $\in \{\text{magnitude}, \text{snapped}\}$, $S_{\text{grid}} \in \{128, 256, 512\}$.
- **Controls**: `seed = 0`, `upsample = 1`, `zoom = 1/1`, `pan = (0, 0)`.
- **Seeds**: 1 (deterministic) + 10 random pan offsets for invariance check.
- **Metrics**: Peak frequency error $|\hat{f} - \alpha_1|$, analytic bound compliance, Node vs. Playwright max abs diff ($< 10^{-6}$).
- **Compute budget**: $< 10\text{ s}$ on 1 core.

### Suite 2: Hyperuniformity & Spectral Phase Diagram (Tests H1 & H3)

- **Goal**: Map the $(D, K, \varepsilon)$ regime diagram for `exact` vs. `trig` engines and measure structure factor $S(k)$, number variance $\sigma^2(R)$, and radial spectral slope $\beta$.
- **Variables**: $D \in \{2, 3, 5, 7, 11, 13, 19, 29\}$, $K \in \{1, 3, 8, 16, 32\}$, $\varepsilon \in \{0.05, 0.15, 0.30, 0.60, 1.20\}$, `engine` $\in \{\text{exact}, \text{trig}\}$, `mode` $\in \{\text{magnitude}, \text{snapped}\}$.
- **Controls**: $S_{\text{grid}} = 512$, $\alpha_{\text{scale}} = 0.08$, `fftN = 512`, `upsample = 1`.
- **Seeds**: 5 seeds (`0..4`) per cell (2,400 runs total).
- **Metrics**: Number-variance exponent $\gamma$, low-$k$ structure factor $S(k_{\min})$, radial spectral slope $\beta$, spectral $R^2$, seam density.
- **Compute budget**: ~3–5 min on 8 cores.

### Suite 3: Precision-Horizon Catastrophe Scaling (Tests H2 & H4)

- **Goal**: Measure exact-vs-float64 snap-flip rate $p_{\text{flip}}(b)$ and `toReal` bit-loss across pan horizons $P = 2^b$.
- **Variables**: $b \in \{8, 12, 16, 20, 24, 28, 32, 36, 40, 44, 48, 52\}$, $D \in \{2, 3, 5, 7, 13, 19, 29, 41\}$, $\varepsilon \in \{0.1, 0.3, 1.0\}$.
- **Controls**: $K = 3$, $\alpha_{\text{scale}} = 0.08$, $S_{\text{grid}} = 256$, `mode = 'snapped'`.
- **Seeds**: 5 seeds (`0..4`) per cell (1,440 runs).
- **Metrics**: `exact_vs_float_flip_rate`, first flip bit $b_c$, max/RMS `toReal` bit-error against `BigInt` oracle.
- **Compute budget**: ~2 min on 8 cores.

### Suite 4: Ablations & Comparative Baselines (Tests H1, H3, H5)

- **Goal**: Benchmark the Irrational Lattice against three literature baselines:
  1. **Uncorrelated Gaussian perturbed lattice** (Kim & Torquato 2018) matched to the same RMS displacement $\varepsilon \cdot \text{RMS}(\eta)$.
  1. **Sparse Gabor noise** (Lagae et al. 2009) matched to the same radial spectral bandwidth $\alpha_{\text{scale}}$.
  1. **Isotropic random walk** matched to the same step-norm distribution as `acWalkStep`.
- **Variables**: $D \in \{2, 5, 13\}$, $K \in \{3, 16\}$, $\varepsilon \in \{0.15, 0.45\}$, walk length `steps = 200`.
- **Seeds**: 20 seeds (`0..19`).
- **Metrics**: $\sigma^2(R)$ scaling, radial $S(k)$ MSE against target color, walk `patch_l2_diff`, compute ms/megapixel.
- **Compute budget**: ~2 min on 8 cores.

### Suite 5: Finite-Size Scaling, Supersampling & Fractal Dimension Probes

- **Goal**: Quantify spatial aliasing across Nyquist ratio $\mathcal{N} = \alpha_{\text{scale}} z_{\text{eff}} / u$ ($u \in \{1, 2, 4, 8\}$), grid-size convergence ($S_{\text{grid}} \in \{128, 256, 512, 1024\}$), and box-counting dimension $D_{\text{box}}$ of `snap_julia` and `beatty_weierstrass` (checking the `algorithm.md` Part III §3 prediction $D_{\text{box}} = 3 - H$).
- **Variables**: $u \in \{1, 2, 4, 8\}$, $\alpha_{\text{scale}} \in \{0.08, 0.5, 1.5\}$, $H \in \{0.25, 0.55, 0.85\}$ (for `beatty_weierstrass`), `fractalIter` $\in \{8, 12, 20\}$.
- **Seeds**: 5 seeds.
- **Metrics**: Aliasing energy ratio, $D_{\text{box}}$ (with linear-fit CI), compute scaling.
- **Compute budget**: ~4 min on 8 cores.

---

## 4. Metrics, Statistical Analysis & Figure Plan

### Quantitative Metrics (to implement in `tools/metrics.mjs`)

1. **Radial Structure Factor $S(k)$**: Azimuthally averaged $|\hat{\rho}(k)|^2 / N_{\text{pts}}$ over logarithmically spaced radial bins, using the unwindowed discrete point set $P_\varepsilon$ for point-process hyperuniformity and Hann-windowed 2D FFT for scalar fields.
1. **Local Number Variance $\sigma^2(R)$**: Variance of point counts inside $M = 1000$ randomly placed circular windows of radius $R \in [2, L/4]$ (Torquato 2018), fitted to $\sigma^2(R) \sim c\,R^{\gamma}$.
1. **Radial Spectral Slope $\beta$ & Goodness of Fit**: Ordinary least-squares fit of $\log S(k) = \beta \log k + c$ over $k \in [k_{\min}, k_{\text{Nyq}}/2]$, reporting $R^2$ and residual normality.
1. **Snap-Seam Density & Exact-vs-Float Flip Rate**: Fraction of pixels within $\delta = 10^{-2}$ of a half-integer seam, and exact Hamming disagreement rate between `roundQuadBig` and IEEE-754 `Math.round`.
1. **Patch L2 Self-Similarity**: Normalized L2 distance between the $W \times H$ field at walk step $t$ and step $0$.

### Statistical Methodology

- **Uncertainty quantification**: 1,000-replicate percentile bootstrap 95% confidence intervals across seeds for $\gamma$, $\beta$, $p_{\text{flip}}$, and `patch_l2_diff`.
- **Hypothesis testing**: Two-sided paired permutation tests (10,000 permutations) for baseline comparisons (H1, H5), with Benjamini–Hochberg FDR correction ($\alpha = 0.05$) across discriminant families.
- **Scaling-law rigor**: Fit power laws over at least 1.5 decades with residual diagnostics and sensitivity checks against windowing and finite-size cutoffs ($S_{\text{grid}} = 256, 512, 1024$).

### Planned Paper Figures & Tables

| Artifact     | Content                                                                                                                         | CLI Dataset Source                   |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------ |
| **Figure 1** | System schematic & 4-panel visual comparison (`exact` vs. `trig`, `magnitude` vs. `snapped` vs. `conjugate`, $D=5$)             | `cli.mjs render` (Suite 1)           |
| **Figure 2** | Hyperuniformity scaling: $\sigma^2(R)/R$ vs. $R$ and radial $S(k)$ for `exact`, `trig`, and Gaussian perturbed-lattice baseline | `cli.mjs sweep` (Suites 2 & 4)       |
| **Figure 3** | Precision-horizon catastrophe: $p_{\text{flip}}(b)$ collapse across 8 discriminants $D$ + `horizon_catastrophe` inset           | `cli.mjs sweep` + `render` (Suite 3) |
| **Figure 4** | Inverse spectral shaping: achieved vs. target $\beta \in [-2, +2]$ for default vs. norm-sorted rational weights vs. Gabor noise | `cli.mjs sweep` (Suites 2 & 4)       |
| **Figure 5** | Autocorrelation walk self-similarity & continued-fraction convergent alignment                                                  | `cli.mjs walk` (Suite 4)             |
| **Table 1**  | Summary comparison across $D \in \{2, 3, 5, 7, 11, 13, 19, 29\}$: partial-quotient bound, $\gamma$, $b_c$, runtime ms           | Suites 2 & 3                         |

---

## 5. Theoretical & Analytical Extensions

To elevate the paper beyond empirical sweeps:

1. **Exact Aperiodicity & Rigidity Theorem for the `exact` Engine**: Formally prove that for square-free $D > 1$ and linearly independent integer forms $\ell_k$, the exact Beatty displacement $\eta_{\text{exact}} : \mathbb{Z}^2 \to \mathbb{Q}(\sqrt{D})^2$ has no nonzero period $\tau \in \mathbb{Z}^2$, and characterize the exact condition under which $S(x + \tau) = S(x)$ fails for all $\tau \neq 0$.
1. **Bounded-Window Reformulation in $\mathbb{Z}[\sqrt{D}]$**: Derive a mathematically clean variant of `etaExactAt` whose Galois conjugate $\sigma_-(\eta(x))$ remains uniformly bounded (a true cut-and-project acceptance window) rather than growing as $O(|x|)$, eliminating both the float64 cancellation and the `analyticMax` discrepancy identified in [algorithm-and-math.md](algorithm-and-math.md).
1. **Analytical Pre-Saturation Formula for $p_{\text{flip}}(b; D, \varepsilon)$**: Connect the snap-flip probability to the Diophantine approximation constant (Lagrange spectrum / Markov constant) of $\sqrt{D}$ and the measure of the $2^{b-53}$-neighborhood of the half-integer snap seams.
1. **Fourier Series of Multi-Mode Beatty Gratings**: Derive the exact closed-form Bragg-peak amplitudes of $\sum_k w_k \langle \ell_k(x)\sqrt{D}/M \rangle$ via the sawtooth Fourier expansion $\langle t \rangle = -\frac{1}{\pi}\sum_{m=1}^\infty \frac{\sin(2\pi m t)}{m}$, explaining the harmonic floor in H3.

---

## 6. Paper Blueprint

### Working Title Candidates

1. _Algebraic Colored Lattice Fields: Exact $\mathbb{Z}[\sqrt{D}]$ Beatty Perturbations, Nearest-Lattice Snapping, and Precision-Horizon Catastrophes_
1. _Exact Arithmetic on Perturbed Lattices: Hyperuniformity, Spectral Shaping, and Floating-Point Breakdown in $\mathbb{Q}(\sqrt{D})$_
1. _Deterministic Colored Noise from Quadratic Number Fields: A Computational Study of Exact Beatty-Snapped Lattices_

### Draft Abstract Pitch

> We introduce and analyze _algebraic colored lattice fields_: deterministic, aperiodic 2D displacement fields $\eta : \mathbb{Z}^2 \to \mathbb{Q}(\sqrt{D})^2$ constructed from multi-mode Beatty fractional parts $\langle \ell_k(x)\sqrt{D}/M \rangle$ in exact arbitrary-precision integer arithmetic, coupled with a nearest-lattice snapping map $S(x) = \operatorname{round}(x + \varepsilon\eta(x))$ decided via exact quadratic sign predicates. Bridging cut-and-project quasicrystals, perturbed-lattice hyperuniformity, and exact geometric computation, we contrast this exact $\mathbb{Z}[\sqrt{D}]$ formulation against its smooth floating-point trigonometric counterpart and stochastic perturbed-lattice baselines. Through systematic headless parameter sweeps across square-free discriminants $D \in [2, 97]$, we quantify (i) Class I hyperuniformity scaling of the deformed lattice, (ii) inverse spectral tunability under exact sawtooth harmonics, and (iii) the precision-horizon catastrophe where IEEE-754 rounding diverges from exact algebraic snapping along half-integer seams. Finally, we identify a linear-growth cancellation pathology in naive fractional-part embeddings and propose a bounded-window $\mathbb{Z}[\sqrt{D}]$ reformulation, accompanied by an open, reproducible Node.js/Playwright experimental suite.

### Section-by-Section Outline

1. **Introduction**: Motivation (sterile lattices vs. structureless noise), summary of exact $\mathbb{Z}[\sqrt{D}]$ snapping primitive, and main contributions.
1. **Background & Related Work**: Cut-and-project model sets, perturbed-lattice hyperuniformity, procedural colored noise, and computable analysis / EGC.
1. **Mathematical Model & Exact Algorithms**: Quadratic field primitives (`algebra.js`), `exact` vs. `trig` engines, snap residual, bounded-window reformulation, and complexity.
1. **Experimental Setup & Reproducible Harness**: Hybrid Node.js/Playwright CLI, parity checks, observables ($S(k)$, $\sigma^2(R)$, $p_{\text{flip}}$), and baselines.
1. **Results**: Hyperuniformity phase diagrams (H1), precision-horizon collapse (H2, H4), spectral shaping vs. Gabor noise (H3), and autocorrelation-walk self-similarity (H5).
1. **Analysis & Discussion**: Role of continued-fraction partial quotients of $\sqrt{D}$, sawtooth harmonic trade-offs, and implications for exact vs. floating-point scientific computing.
1. **Limitations & Future Work**: Extension to cubic/higher-degree number fields, 3D lattices, and GPU-accelerated exact integer arithmetic.
1. **Reproducibility Statement**: Exact git SHA, CLI commands, sweep JSONs, and open data/figure generation scripts.

---

## 7. Threats to Validity, Risks & Execution Roadmap

### Risks & Mitigations

| Risk / Threat to Validity                                                         | Mitigation                                                                                                                                                                                          |
| --------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Spatial aliasing masquerading as moiré or spectral structure**                  | Enforce Nyquist ratio $\mathcal{N} = \alpha_{\text{scale}} z_{\text{eff}} / u < 0.5$ in all primary suites; test $u \in \{1, 2, 4, 8\}$ explicitly in Suite 5.                                      |
| **Conflating float64 seeding (`makeFrequencies`) with pure exactness**            | Document clearly that `formsA/B` are fixed integer parameters; optionally add a pure-integer form generator as an ablation in Suite 4.                                                              |
| **Windowing / finite-size artifacts in $S(k)$ and $\sigma^2(R)$**                 | Validate across $S_{\text{grid}} \in \{256, 512, 1024\}$ and compare windowed FFT against exact unwindowed discrete point-set structure factor.                                                     |
| **Cancellation bug in `exact` mode distorting `magnitude` / `conjugate` metrics** | Measure and report it directly in Suite 3 (H4), and evaluate both the current implementation and the fixed `BigInt`-reduced variant.                                                                |
| **Lack of distinctiveness from standard 1D/2D cut-and-project sets**              | Anchor novelty in the _multi-mode snapped residual_, _inverse spectral weighting_, and _exact-vs-IEEE-754 snap-horizon scaling_, benchmarked against Kim & Torquato (2018) and Lagae et al. (2009). |

### Phased Execution Roadmap

1. **Phase 1 — CLI & Validation (Weeks 1–2)**: Implement `tools/cli.mjs` (`run`, `render`, `verify`), `tools/metrics.mjs`, and Playwright parity tests; fix `hashToState` `size` bug and deduplicate `fractals.js` helpers; pass Suite 1.
1. **Phase 2 — Pilot Sweeps & Cancellation Fix (Weeks 3–4)**: Run pilot grids of Suites 2–4; test H4 and implement the bounded-window / cancellation-free `toReal` evaluation; refine norm-sorted spectral weights for H3.
1. **Phase 3 — Full Experiments & Theory (Weeks 5–7)**: Execute full multi-seed Suites 2–5 across 8+ cores; complete analytical proofs (aperiodicity theorem, sawtooth Bragg amplitudes, pre-saturation $p_{\text{flip}}$ bound).
1. **Phase 4 — Figures, Writing & Reproducibility Package (Weeks 8–10)**: Generate publication-ready Figures 1–5 and Table 1 directly from CLI outputs; draft manuscript; package `run-meta.json` and one-command reproduction script for arXiv and journal submission.
