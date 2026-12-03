# Algorithm and Mathematical Formulation: Irrational Lattice

This document provides a code-grounded mathematical and algorithmic specification for the **Irrational Lattice** (`irrational-lattice`) lab in `quadratics/irrational_lattice/`. It builds on and updates the existing root prose ([README.md](../README.md) and [algorithm.md](../algorithm.md)), reconciling them against the current implementation across `algebra.js`, `field.js`, `fractals.js`, `fft.js`, `autocorr.js`, `rational.js`, `colormap.js`, `render.js`, `audio.js`, and `main.js`.

---

## 1. Overview & Problem Statement

The lab constructs and analyzes deterministic, aperiodic (or ultra-long-period) 2D displacement fields over the integer lattice $\mathbb{Z}^2$ (extended to rational/real viewport coordinates) taking values in a real quadratic number field $K = \mathbb{Q}(\sqrt{D})$, where $D > 1$ is a square-free positive integer:

$$\eta : \mathbb{R}^2 \to K^2, \qquad \eta(x) = \big(a_x(x) + b_x(x)\sqrt{D},\; a_y(x) + b_y(x)\sqrt{D}\big).$$

A deformed lattice map $T_\varepsilon(x) = x + \varepsilon\,\sigma_+(\eta(x))$ perturbs each point and snaps it back to the nearest integer lattice site $S(x) = \operatorname{round}(T_\varepsilon(x)) \in \mathbb{Z}^2$, exposing the snap residual $\|T_\varepsilon(x) - S(x)\|_2$, the Galois conjugate embedding $\sigma_-(\eta(x)) = a(x) - b(x)\sqrt{D}$, and six iterated/multiscale fractal constructions (`fractals.js`).

Two field engines are implemented in `field.js`:

1. **Exact $\mathbb{Z}[\sqrt{D}]$ engine (`engine = 'exact'`)**: builds $\eta$ from exact centered fractional parts of algebraic integers $\langle \ell_k(x)\sqrt{D}/Q \rangle$ using `BigInt` integer square roots (`algebra.js:floorSqrtDBig`) and decides nearest-lattice snapping via an exact algebraic sign test (`algebra.js:roundQuadBig`, `signQuadBig`).
1. **Smooth trigonometric preview (`engine = 'trig'`)**: sums $K$ incommensurate sinusoids whose frequencies are seeded from $\sqrt{D}$ and the golden ratio $\varphi = (1+\sqrt{5})/2$, evaluated in IEEE-754 double precision.

### System Pipeline

```mermaid
flowchart LR
  UI["UI Controls & URL Hash (main.js, rational.js)"] --> Opts["readOpts()"]
  Opts --> Dispatch{"isFractal?"}
  Dispatch -- "No" --> CF["computeField() (field.js)"]
  Dispatch -- "Yes" --> CFF["computeFractalField() (fractals.js)"]
  CF --> Eng{"engine"}
  Eng -- "exact" --> EtaE["etaExactAt() + roundQuadBig() (algebra.js)"]
  Eng -- "trig" --> EtaT["etaAt() + Math.round()"]
  EtaE --> FieldOut["Float32Array data, chan2, stats"]
  EtaT --> FieldOut
  CFF --> FieldOut
  FieldOut --> Render["renderField() (render.js, colormap.js)"]
  FieldOut --> FFT["computeFFT2D() -> renderFFT3D() (fft.js)"]
  FieldOut --> AC["topAutocorrVectors() -> acWalkStep() (autocorr.js)"]
  FieldOut --> Audio["FieldAudio (audio.js)"]
```

---

## 2. Notation & Parameter Reference

| Symbol                              | Code Identifier & Source                                        | Domain / Units                             | Default & UI Range                                            | Mathematical / Operational Meaning                                           |
| ----------------------------------- | --------------------------------------------------------------- | ------------------------------------------ | ------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| $D$                                 | `D` (`index.html#D`, `field.js:computeField`)                   | Square-free integer $> 1$                  | `5`; dropdown of 27 square-free values in $[2, 97]$           | Discriminant parameter defining $K = \mathbb{Q}(\sqrt{D})$                   |
| $\text{engine}$                     | `engine` (`index.html#engine`, `field.js:computeField`)         | `{'exact', 'trig'}`                        | `'exact'` in UI (`'trig'` fallback in `computeField`)         | Exact `BigInt` $\mathbb{Z}[\sqrt{D}]$ Beatty engine vs. float64 trig preview |
| $\text{mode}$                       | `mode` (`index.html#mode`, `main.js:readOpts`)                  | 5 field modes + 6 `fractal:*` modes        | `'magnitude'`                                                 | Scalar observable extracted from $\eta$ or fractal kernel                    |
| $K$                                 | `K` (`index.html#K`, `field.js:makeFrequencies`)                | $\mathbb{Z}_{>0}$                          | `3`; range `[1, 42]`, step `1`                                | Number of frequency modes / grating pairs                                    |
| $\alpha_{\text{scale}}$             | `alphaScale` (`index.html#alpha`, `field.js:makeFrequencies`)   | $\mathbb{R}_{>0}$ (cycles / lattice unit)  | `0.08`; range `[0.001, 2.0]`, step `0.001`                    | Bandwidth scaling of frequencies $\alpha_k, \beta_k$                         |
| $\varepsilon$                       | `epsilon` / `eps` (`index.html#eps`, `field.js`, `fractals.js`) | $\mathbb{R}_{\ge 0}$ (lattice units)       | `0.30`; range `[0.0, 5.0]`, step `0.01`                       | Deformation amplitude in $T_\varepsilon(x) = x + \varepsilon\,\eta(x)$       |
| $s$                                 | `seed` (`index.html#seed`, `field.js:makeFrequencies`)          | $\mathbb{Z}_{\ge 0}$                       | `0`; range `[0, 1000]`, step `1`                              | Deterministic phase/frequency offset seed                                    |
| $S_{\text{grid}}$                   | `size` / `sizeInput` (`index.html#sizeInput`, `rational.js`)    | $\mathbb{Z}_{>0}$ (pixels)                 | `256`; slider `[1, 1024]`, clamped `[1, 4096]`                | Smaller render dimension ($\min(W, H)$)                                      |
| $W, H$                              | `width`, `height` (`main.js:fitCanvas`)                         | $\mathbb{Z}_{>0}$ (pixels)                 | Aspect-scaled from $S_{\text{grid}}$                          | Actual pixel dimensions of computed field                                    |
| $u$                                 | `upsample` (`index.html#upsample`, `field.js`, `fractals.js`)   | $\mathbb{Z} \cap [1, 8]$                   | `1`; range `[1, 8]`, step `1`                                 | $u \times u$ supersampling factor per pixel                                  |
| $z$                                 | `view.zoom` (`main.js`)                                         | $\mathbb{R}_{>0}$ (lattice units / ref px) | `1`; clamped `[0.001, 1000]`                                  | Viewport zoom at reference size `REF_SIZE = 512`                             |
| $z_{\text{eff}}$                    | `effectiveZoom()` (`main.js:59`)                                | $\mathbb{R}_{>0}$ (lattice units / px)     | $z \cdot 512 / \min(W, H)$                                    | Effective sampling stride per field pixel                                    |
| $p/q$                               | `zoomNum` / `zoomDen` (`rational.js`)                           | $\mathbb{Q}_{>1}$, $p,q \in [1, 10^5]$     | `11/10` (`zoomStep` slider `[1.001, 4.0]`)                    | Rational zoom granularity per wheel notch                                    |
| $(p_x, p_y)$                        | `panX`, `panY` (`main.js:view`)                                 | $\mathbb{R}^2$ (lattice units)             | `(0, 0)`                                                      | Continuous viewport center pan                                               |
| $(o_x, o_y)$                        | `offsetX`, `offsetY` (`main.js:offset`)                         | $\mathbb{Z}^2$ (lattice units)             | `(0, 0)`                                                      | Discrete integer lattice paging offset                                       |
| $\text{normMode}$                   | `normMode` (`index.html#normMode`, `field.js`)                  | `{'minmax', 'analytic'}`                   | `'minmax'`                                                    | Viewport min–max vs. analytic-bound normalization                            |
| $M_{\text{iter}}$                   | `fractalIter` (`index.html#fractalIter`, `fractals.js`)         | $\mathbb{Z} \cap [2, 40]$                  | `14`; range `[2, 40]`, step `1`                               | Iteration / octave count for fractal modes                                   |
| $\text{cmap}, \text{cmap2d}$        | `cmap`, `cmap2d` (`colormap.js`, `render.js`)                   | 10 1D maps; 5 2D options                   | `'viridis'`, `'snap'`                                         | 1D or 2D (`hue` $\otimes$ `value`) colormap selection                        |
| $\varphi, \rho$                     | `phi`, `PHI`, `PLASTIC` (`field.js`, `fractals.js`)             | Constants                                  | $\varphi = \frac{1+\sqrt{5}}{2}$, $\rho \approx 1.3247179572$ | Golden ratio and plastic constant                                            |
| $Q_{\text{freq}}, Q_{\text{coord}}$ | `Q_FREQ`, `COORD_DEN` (`field.js:25,246`)                       | Fixed `BigInt` constants                   | `1024n`, `1024n`                                              | Denominators for exact linear forms and coordinates                          |
| $W_{\text{scale}}$                  | `W_SCALE` (`field.js:32`)                                       | Fixed `BigInt` constant                    | `2520n` ($\operatorname{lcm}(1,\dots,10)$)                    | Common denominator for $1/k$ harmonic weights                                |

---

## 3. Mathematical Formulation

### 3.1 Quadratic Number Field & Exact Arithmetic (`algebra.js`)

For a square-free integer $D > 1$, elements of $K = \mathbb{Q}(\sqrt{D})$ are written $\xi = a + b\sqrt{D}$ with $a, b \in \mathbb{Q}$. The field carries two real embeddings and the algebraic norm:

$$\sigma_+(\xi) = a + b\sqrt{D}, \qquad \sigma_-(\xi) = \bar{\xi} = a - b\sqrt{D}, \qquad N_{K/\mathbb{Q}}(\xi) = \sigma_+(\xi)\sigma_-(\xi) = a^2 - D b^2.$$

Representing $\xi = (A + B\sqrt{D}) / q$ with $A, B, q \in \mathbb{Z}$, $q > 0$, `algebra.js` implements three exact primitives over arbitrary-precision `BigInt`:

1. **Exact floor of $n\sqrt{D}$** (`floorSqrtDBig(n, D)`): Since $D$ is square-free $> 1$, $n\sqrt{D} \in \mathbb{Z} \iff n = 0$. Therefore:
   $$\lfloor n\sqrt{D} \rfloor = \begin{cases} 0 & n = 0, \\ \operatorname{isqrt}(n^2 D) & n > 0, \\ -\operatorname{isqrt}(n^2 D) - 1 & n < 0. \end{cases}$$
   For any integer modulus $M > 0$, `field.js:floorDivSqrtD` uses the identity $\lfloor \lfloor z \rfloor / M \rfloor = \lfloor z / M \rfloor$ with Euclidean floor division.
1. **Exact sign test** (`signQuadBig(A, B, D)`): For $A, B \in \mathbb{Z}$ with opposite signs,
   $$\operatorname{sign}(A + B\sqrt{D}) = \operatorname{sign}(A)\cdot\operatorname{sign}(A^2 - D B^2).$$
1. **Exact nearest-integer rounding** (`roundQuadBig(A, B, q, D)`): Finds the unique $m \in \mathbb{Z}$ satisfying
   $$\frac{A + B\sqrt{D}}{q} - m \in \left[-\tfrac{1}{2}, \tfrac{1}{2}\right),$$
   verified by the exact `signQuadBig` inequalities $2(A + B\sqrt{D}) - (2m + 1)q < 0$ and $2(A + B\sqrt{D}) - (2m - 1)q \ge 0$ (round half toward $+\infty$).

### 3.2 Sampling Geometry (`field.js:computeField`, `main.js`)

Let $\langle t \rangle = t - \lfloor t \rfloor - \tfrac{1}{2} \in [-\tfrac{1}{2}, \tfrac{1}{2})$ denote the centered fractional part (`fractCentered`). For pixel $(i, j) \in \{0, \dots, W-1\} \times \{0, \dots, H-1\}$ and supersample indices $(s_x, s_y) \in \{0, \dots, u-1\}^2$, the sample coordinate is:

$$x_1(i, s_x) = \left(i + \delta(s_x) - \frac{W}{2}\right) z_{\text{eff}} + p_x + o_x, \qquad x_2(j, s_y) = \left(j + \delta(s_y) - \frac{H}{2}\right) z_{\text{eff}} + p_y + o_y,$$

where $\delta(s) = (s + \tfrac{1}{2})/u - \tfrac{1}{2}$ for $u > 1$ and $0$ for $u = 1$, and $z_{\text{eff}} = z \cdot 512 / \min(W, H)$. The pixel value is the $u \times u$ box average over the subsamples.

### 3.3 Frequency & Linear-Form Generation (`field.js:makeFrequencies`)

For $k = 1, \dots, K$, the `trig` engine defines frequencies $\alpha_k, \beta_k \in [-\alpha_{\text{scale}}/2, \alpha_{\text{scale}}/2)^2$, phases $\phi_k \in [-\pi, \pi)^2$, and $1/k$ harmonic weights:

$$ \begin{aligned}
\alpha_k &= \alpha_{\text{scale}}\big(\langle k\sqrt{D} + 0.137 s\rangle,\; \langle k\varphi + 0.241 s\rangle\big), \\
\beta_k &= \alpha_{\text{scale}}\big(\langle k\sqrt{D}\varphi + 0.353 s\rangle,\; \langle (k+1)\sqrt{D} - 0.467 s\rangle\big), \\
\phi_k &= 2\pi\big(\langle 0.6180339\,k + 0.1 s\rangle,\; \langle 0.7548776\,k + 0.2 s\rangle\big), \qquad r_k = s_k = \frac{1}{k}.
\end{aligned}$$

For the `exact` engine, let $S_{\text{int}} = \max(1, \operatorname{round}(\alpha_{\text{scale}} Q_{\text{freq}}))$ with $Q_{\text{freq}} = 1024$. Integer linear-form coefficients $(c^A_{k,1}, c^A_{k,2}), (c^B_{k,1}, c^B_{k,2}) \in \mathbb{Z}^2 \setminus \{(0,0)\}$ are quantized from centered fractional parts of multiples of $\sqrt{D}$ (replacing any zero entry by $\pm 1$), integer phase offsets are $\psi_k = (17k + 31s,\; 29k + 47s)$, and integer weights are $w_k = \max(1, \operatorname{round}(W_{\text{scale}} / k))$ with $W_{\text{scale}} = 2520$.

### 3.4 Displacement Field $\eta(x)$

#### Smooth Trigonometric Engine (`field.js:etaAt`)

With $\theta^A_k = 2\pi\,\alpha_k \cdot x + \phi_{k,1}$ and $\theta^B_k = 2\pi\,\beta_k \cdot x + \phi_{k,2}$:

$$\begin{aligned}
a_x(x) &= \sum_{k=1}^K \frac{1}{k}\sin\theta^A_k, & b_x(x) &= \sum_{k=1}^K \frac{1}{k}\cos\theta^B_k, \\
a_y(x) &= \sum_{k=1}^K \frac{1}{k}\cos(\theta^A_k + 0.5), & b_y(x) &= \sum_{k=1}^K \frac{1}{k}\sin(\theta^B_k + 0.5).
\end{aligned}$$

The real and conjugate embeddings are $r_\bullet = a_\bullet + b_\bullet\sqrt{D}$ and $c_\bullet = a_\bullet - b_\bullet\sqrt{D}$.

#### Exact $\mathbb{Z}[\sqrt{D}]$ Beatty Engine (`field.js:etaExactAt`)

Coordinates are quantized to rationals $x = (x_{\text{num}}/Q_{\text{coord}},\, y_{\text{num}}/Q_{\text{coord}})$ with $Q_{\text{coord}} = 1024$ and modulus $M = Q_{\text{freq}} Q_{\text{coord}} = 2^{20}$. For each mode $k$, four integer linear forms are evaluated:

$$\begin{aligned}
n^A_{k,x} &= c^A_{k,1} x_{\text{num}} + c^A_{k,2} y_{\text{num}} + \psi_{k,1} Q_{\text{coord}}, &
n^A_{k,y} &= -c^A_{k,2} x_{\text{num}} + c^A_{k,1} y_{\text{num}} + (\psi_{k,1} + 7) Q_{\text{coord}}, \\
n^B_{k,x} &= c^B_{k,1} x_{\text{num}} + c^B_{k,2} y_{\text{num}} + \psi_{k,2} Q_{\text{coord}}, &
n^B_{k,y} &= -c^B_{k,2} x_{\text{num}} + c^B_{k,1} y_{\text{num}} + (\psi_{k,2} + 13) Q_{\text{coord}}.
\end{aligned}$$

Writing $m = \lfloor n\sqrt{D}/M \rfloor$, the centered fractional part is an exact element of $\mathbb{Q}(\sqrt{D})$:

$$\left\langle \frac{n\sqrt{D}}{M} \right\rangle = \frac{-(2m+1)M + 2n\sqrt{D}}{2M} \in \left[-\tfrac{1}{2}, \tfrac{1}{2}\right).$$

Summing the $A$ and $B$ gratings with weights $w_k$ over the common denominator $\Delta = 4 M W_{\text{scale}}$ yields:

$$\eta_j(x) = \frac{A_j + B_j\sqrt{D}}{\Delta}, \qquad A_j = -\sum_{k=1}^K w_k M \big((2m^A_{k,j}+1) + (2m^B_{k,j}+1)\big), \qquad B_j = 2\sum_{k=1}^K w_k (n^A_{k,j} + n^B_{k,j}),$$

for $j \in \{x, y\}$. Thus $\sigma_+(\eta_j(x)) = \frac{1}{2 W_{\text{scale}}} \sum_{k=1}^K w_k \big(\langle n^A_{k,j}\sqrt{D}/M\rangle + \langle n^B_{k,j}\sqrt{D}/M\rangle\big) \in [-H_K/2, H_K/2]$ (up to the $W_{\text{scale}}$ rounding of $1/k$).

### 3.5 Scalar Observables, Snap Map, and Bounds (`field.js:computeField`)

For each sample, the primary scalar $v$ is selected by `mode`:

| Mode | Formula | Analytic Bound (`normMode = 'analytic'`) |
| --- | --- | --- |
| `magnitude` | $\|(r_x, r_y)\|_2$ | $\sqrt{2}\,H_K(1 + \sqrt{D})$ |
| `rational` | $\|(a_x, a_y)\|_2$ | $\sqrt{2}\,H_K$ |
| `irrational` | $\sqrt{D}\,\|(b_x, b_y)\|_2$ | $\sqrt{2}\,H_K\sqrt{D}$ |
| `conjugate` | $\|(c_x, c_y)\|_2$ | $\sqrt{2}\,H_K(1 + \sqrt{D})$ |
| `snapped` | $\|T_\varepsilon(x) - S(x)\|_2$ | $\sqrt{2}/2$ |

where $H_K = \sum_{k=1}^K 1/k$. In `exact` mode, `snapped` approximates $\varepsilon \approx p_\varepsilon / q_\varepsilon$ (`rationalApprox(epsilon, 1000)`), forms the exact total coordinate over $\Delta_{\text{tot}} = Q_{\text{coord}}\,q_\varepsilon\,\Delta$, computes $S_j(x) = \text{roundQuadBig}(\text{totA}_j, \text{totB}_j, \Delta_{\text{tot}}, D)$, and converts only the final residual $(T_{\varepsilon,j} - S_j)$ to float64 before taking `Math.hypot`.

Secondary channel (`cmap2d`): `snap` (snap residual), `rational_irrational` ($\|a\|_2$), `conj_mag` ($\|c\|_2$), or `xy_phase` ($(\operatorname{atan2}(r_y, r_x) + \pi)/(2\pi)$).

Diagnostics:

1. **Irrational RMS**: $\text{irrRMS} = \sqrt{\frac{1}{WH u^2}\sum (b_x^2 + b_y^2)}$.
1. **Nyquist ratio**: $\mathcal{N} = \alpha_{\text{scale}} z_{\text{eff}} / u$; values $\mathcal{N} \ge 1$ flag spatial aliasing.

### 3.6 Auxiliary Spectral, Autocorrelation, and Fractal Formulations

1. **2D FFT (`fft.js:computeFFT2D`)**: Block-average downsamples the $W \times H$ field to $N \times N$ where $N = 2^{\lfloor \log_2 \min(W, H, 64) \rfloor}$, subtracts the mean $\bar{f}$, multiplies by a separable 2D Hann window $w(x, y) = \tfrac{1}{4}(1 - \cos\frac{2\pi x}{N-1})(1 - \cos\frac{2\pi y}{N-1})$, applies a radix-2 Cooley–Tukey 2D FFT, and returns $\operatorname{fftshift}(\log(1 + |F|))$.
1. **Linear Autocorrelation (`autocorr.js:topAutocorrVectors`)**: Block-average downsamples to $N \times N$, subtracts $\bar{f}$, zero-pads into the top-left quadrant of an $M \times M$ buffer ($M = 2N$), computes $R = \mathcal{F}^{-1}(|\mathcal{F}(f_{\text{pad}})|^2) / (M^2 N^2)$, extracts central lags $\tau \in [-N/2, N/2)^2$, selects $3\times 3$ local maxima with $R > 0$ and $\|\tau\|_2 \ge 2$, greedily deduplicates up to 2 vectors with antipodal radius $\max(2, 0.08 N)$, and scales to lattice units $(\tau_x \frac{W}{N} z_{\text{eff}},\, \tau_y \frac{H}{N} z_{\text{eff}})$.
1. **Autocorrelation Random Walk (`main.js:acWalkStep`)**: Updates $(p_x, p_y) \leftarrow (p_x, p_y) + \sum_{i} \xi_i \sigma_i v_i$ where $\xi_i \sim \operatorname{Bernoulli}(1/2)$ and $\sigma_i \sim \operatorname{Uniform}\{-1, +1\}$ independently via `Math.random()`.
1. **Six Fractal Generators (`fractals.js:computeFractalField`)**:
   1. `snap_julia`: Iterates $n_k = z_k + \varepsilon r(z_k)$, $z_{k+1} = n_k - \gamma(n_k - \operatorname{round}(n_k))$ ($\gamma = 0.42$, $M_{\text{iter}}$ steps, lock threshold $\|n_k - \operatorname{round}(n_k)\|^2 < 10^{-5}$). Outputs smoothed locking time + $0.15\ln(1+\sum|N_x+N_y|) - 2\|z-\operatorname{round}(z)\|_2$ and a golden-ratio hash of the terminal basin $(m, n) \in \mathbb{Z}^2$.
   1. `galois_carpet`: Iterates $z_{k+1} = \min(\sqrt{D}, \varphi^2)\,\langle z_k + \varepsilon r(z_k)\rangle + 0.35\,\bar{r}(z_k)$, tracking minimum hyperbolic norm product $|N_x N_y|$, exponential seam orbit trap, and fraction of hits with $\|\bar{r}\|_2 < 1.25$.
   1. `beatty_weierstrass`: Sums $m = 0, \dots, \min(M_{\text{iter}}, 12)-1$ octaves rotated by $2\pi/\varphi$ and scaled by $\lambda = \sqrt{D}$ with gain $\lambda^{-H}$ ($H = 0.55$), using exact `BigInt` $\lfloor n\sqrt{D}\rfloor$ on integers $n_j = \operatorname{round}(32 u_j)$ to form Sturmian ridges $0.5 - ||\langle n_1\sqrt{D}\rangle| - |\langle n_2\sqrt{D}\rangle||$.
   1. `diophantine_flame`: Evaluates $t_0 = (\{|(a_x + 0.01 x_1)/(b_x\sqrt{D} + 10^{-7})|\}, \{|(a_y + 0.01 x_2)/(b_y\sqrt{D} + 10^{-7})|\})$ and iterates the 2D Gauss map $t_{n+1} = \{1/t_n\}$ for $M_{\text{iter}}$ steps, accumulating a Brjuno-like sum $\sum 0.5(0.72)^n \ln(1 + a_{n,x} + a_{n,y})$ and a noble-number score ($\#\{n : a_{n,x}, a_{n,y} \le D\}/M_{\text{iter}}$).
   1. `horizon_catastrophe`: Quantizes $(x + \varepsilon a, \varepsilon b)$ at denominator $Q = 2^{20}$, computes the exact snap via `exactSignQuad`, then sweeps simulated pan horizons $P = 2^b$ for $b \in \{8, 10, \dots, 52\}$ to measure the earliest flip bit and disagreement fraction between IEEE-754 float64 and exact $\mathbb{Q}(\sqrt{D})$ snapping.
   1. `quasicrystal_attractor`: Launches 64 low-discrepancy seeds (golden/plastic) for $\max(4000, \lfloor 6 WH / 64 \rfloor)$ steps of the coupled conjugate kick map $x' = x + \varepsilon r_x + 0.15\varepsilon \bar{r}_y$, $y' = y + \varepsilon \bar{r}_y(x', y) - 0.15\varepsilon r_x(x', y)$ wrapped toroidally onto the viewport, accumulating a log-normalized 2D density histogram.

---

## 4. Algorithmic Specification

### Initialization & Field Evaluation (`field.js:computeField`)

```text
function computeField(opts):
  field <- QuadField(opts.D)
  params <- makeFrequencies(opts.D, opts.K, opts.alphaScale, opts.seed)
  epsRat <- rationalApprox(opts.epsilon, 1000)
  out <- Float32Array(W * H)
  chan2 <- (cmap2d != 'none') ? Float32Array(W * H) : null

  for j = 0 .. H-1:
    for i = 0 .. W-1:
      vSum <- 0; v2Sum <- 0
      for sy = 0 .. u-1, sx = 0 .. u-1:
        (xo, yo) <- ((i + delta(sx) - W/2) * z_eff + panX + offsetX,
                     (j + delta(sy) - H/2) * z_eff + panY + offsetY)
        if engine == 'exact':
          exactInfo <- etaExactAt(BigInt(round(xo * 1024)), BigInt(round(yo * 1024)), 1024n, params, field.Db)
          e <- exactInfo.pair
        else:
          e <- etaAt(xo, yo, params)
        compute rx, ry = toReal(e), cx, cy = conj(e)
        irrSumSq += bx^2 + by^2
        vSum += scalarByMode(mode, e, rx, ry, cx, cy, exactInfo)
        if chan2: v2Sum += scalarByCmap2d(cmap2d, ...)
      out[j*W + i] <- vSum / u^2
      update minV, maxV (and chan2, min2, max2)

  compute analyticMin, analyticMax from H_K, D, mode
  return { data: out, min, max, rawMin, rawMax, analyticMin, analyticMax,
           irrRMS, nyquistRatio, chan2, min2, max2, width: W, height: H }
```

### Exact Nearest-Integer Snapping (`algebra.js:roundQuadBig`)

```text
function roundQuadBig(numA, numB, den, D):
  f <- floorSqrtDBig(numB, D)             // Newton BigInt isqrt(numB^2 * D)
  sum <- numA + f
  m <- EuclideanFloorDiv(sum, den)        // Initial integer bracket
  while signQuadBig(2*numA - (2*m + 1)*den, 2*numB, D) >= 0:
    m <- m + 1
  while signQuadBig(2*numA - (2*m - 1)*den, 2*numB, D) < 0:
    m <- m - 1
  return m
```

### Main Interactive Loop (`main.js`)

1. `fitCanvas()` computes aspect-matched `(W, H)` from `size` and viewport CSS bounds.
1. `hashToState()` parses `#key=val` URL parameters (supporting `p/q` rationals for `panX`, `panY`, `zoom`).
1. `regenerate()` debounces via `requestAnimationFrame`, calls `evaluateSelectedField(opts)` (`computeField` or `computeFractalField`), renders via `renderField`, updates stats, recomputes the 3D FFT (`updateFFT`), draws autocorrelation vector overlays (`drawAcVectors`), and updates `FieldAudio` if active.
1. `animate()` runs continuously at display refresh rate, advancing `colorPhase` (`rerenderColor` without field recomputation), parameter sweeps (`stepSweeps`), and autocorrelation walk steps (`acWalkStep`).

---

## 5. Complexity & Numerical Properties

### Time and Space Complexity

| Stage | Time Complexity | Space Complexity | Notes |
| --- | --- | --- | --- |
| `computeField` (`trig`) | $O(W H u^2 K)$ | $O(W H)$ (`Float32Array`) | 4 trig calls per mode per subsample |
| `computeField` (`exact`) | $O(W H u^2 K \cdot M_{\text{isqrt}}(b))$ | $O(W H)$ + small `BigInt` temporaries | 4 `isqrtBig` calls per mode per subsample; bit-length $b = O(\log(|x| Q_{\text{coord}} Q_{\text{freq}} \sqrt{D}))$, Newton converges in $O(\log b)$ steps |
| `computeFractalField` (per-pixel) | $O(W H u^2 M_{\text{iter}} K)$ | $O(W H)$ | `beatty_weierstrass` is $O(W H u^2 M_{\text{iter}} M_{\text{isqrt}})$ (independent of $K$) |
| `computeQuasicrystalAttractor` | $O(\max(2.56\times 10^5, 6 WH) \cdot K)$ | $O(W H)$ | 64 seeds, 2 `etaAt` calls per step |
| `computeFFT2D` | $O(WH + N^2 \log N)$ | $O(N^2)$ (`Float64Array`) | $N \le 64$; block-average dominates for large $W, H$ |
| `topAutocorrVectors` | $O(WH + M^2 \log M)$ | $O(M^2)$ (`Float64Array`) | $M = 2N \le 128$ |
| `renderField` | $O(W H)$ | $O(W H)$ (`ImageData`) | 4 bytes per pixel |

### Precision, Stability & Determinism

1. **Determinism**: `computeField`, `computeFractalField`, `computeFFT2D`, `topAutocorrVectors`, and `renderField` are **100% deterministic** — they never call `Math.random()`. The sole source of nondeterminism in the entire codebase is `main.js:acWalkStep()` (lines 765, 767), which uses `Math.random()` for the autocorrelation random walk.
1. **Float32 truncation**: Output fields (`data`, `chan2`) are stored in `Float32Array` (24-bit mantissa), whereas internal trig/FFT/autocorrelation calculations use `Float64Array` / JS `Number`.
1. **Catastrophic cancellation in `exact` mode at large $|x|$**: In `field.js:etaExactAt()`, `numAx` and `numBx` individually grow as $O(|x|)$, while their combination $A_x + B_x\sqrt{D}$ is $O(1)$ (a weighted sum of centered fractional parts in $[-1/2, 1/2)$). Converting `ax = Number(numAx) / Number(denBig)` and `bx = Number(numBx) / Number(denBig)` to float64 and then evaluating `field.toReal(e[0]) = ax + bx * sqrtD` loses $\sim \log_2(|x| Q_{\text{freq}})$ bits of precision in `magnitude` mode! By contrast, `snapped` mode performs `roundQuadBig` entirely in `BigInt` before subtracting `snapX * totDen`, avoiding cancellation in the snap decision.
1. **Unbounded growth of `rational`, `irrational`, `conjugate`, and `irrRMS` in `exact` mode**: Because $b_j \propto \sum w_k (n^A_{k,j} + n^B_{k,j}) / (M W_{\text{scale}})$ grows linearly with $|x|$, the components $|a(x)|$, $|b(x)|\sqrt{D}$, the Galois conjugate $|a(x) - b(x)\sqrt{D}| \approx 2|b(x)|\sqrt{D}$, and `irrRMS` all diverge as $O(|x|)$ in `exact` mode rather than staying bounded.
1. **Effective periodicity of `trig` mode**: Because IEEE-754 `Math.sqrt(D)` is a dyadic rational, all `trig` frequencies are dyadic rationals, making the computed `trig` field strictly periodic with period $\gtrsim 2^{50}$ lattice units.

---

## 6. Implementation Notes & Discrepancies

### Reconciliations with Existing Prose (`README.md` & `algorithm.md`)

Many recommendations from [algorithm.md](../algorithm.md) Part II §11 have already been implemented in the current codebase, making parts of `algorithm.md` Parts I–II historical:

1. **Exact engine (`field.js:etaExactAt`, `algebra.js`)**: Implemented and set as the UI default (`index.html#engine`), though `computeField()` still falls back to `'trig'` if `opts.engine` is omitted.
1. **Galois conjugate mode**: `QuadField.conj` is now actively used for `mode = 'conjugate'` and `cmap2d = 'conj_mag'`.
1. **Supersampling & Nyquist diagnostic**: `upsample` now properly supersamples on a $u \times u$ subgrid and box-averages (fixing the stride-multiplication bug described in `algorithm.md` Part I §4), and `nyquistRatio` is computed and displayed.
1. **Windowed FFT & linear autocorrelation**: `fft.js:computeFFT2D` now block-averages, removes the mean, and applies a 2D Hann window; `autocorr.js:topAutocorrVectors` now zero-pads to $M = 2N$ for linear autocorrelation.
1. **Analytic normalization & rational URL hash**: `normMode = 'analytic'` is implemented, `rational.js:rationalApprox` now checks best semiconvergents, and `main.js:stateToHash` encodes `panX`, `panY`, `zoom` as exact rationals `p/q` (`maxDen = 1000000`).

### Remaining Code-to-Prose Discrepancies & Edge Cases

1. **Exact-mode `analyticMax` mismatch (`field.js:386–405`)**: `analyticMax` is derived for the `trig` engine ($\sqrt{2} H_K (1 + \sqrt{D})$ for `magnitude`). In `exact` mode, $|r_j| \le \tfrac{1}{2} H_K$, so `analyticMax` overestimates `magnitude` by $\approx 2(1+\sqrt{D})$ while underestimating the linearly growing `rational`, `irrational`, and `conjugate` modes at large $|x|$.
1. **Grating combination comment vs. code (`field.js:168–175`)**: The comment states *"Fold second grating B into the rational/irrational pair via multiplication in Q(sqrt(D))"*, but the code adds grating B linearly to `numAx, numBx, numAy, numBy`.
1. **Float64 seeding of exact forms (`field.js:53–59`)**: The integer coefficients `formsA, formsB` for the `exact` engine are still generated using float64 `Math.sqrt(D)` and `Math.round`, and `weightsBig` rounds `2520 / k` for $k > 10$.
1. **Coordinate & $\varepsilon$ quantization in `exact` mode (`field.js:246–250, 273–274`)**: `xo, yo` are rounded to $1/1024$ (`COORD_DEN = 1024n`) and `epsilon` is approximated with `maxDen = 1000`, so `exact` mode evaluates on a $2^{-10}$ rational lattice rather than arbitrary user rationals.
1. **Fractal equations vs. `algorithm.md` Part III (`fractals.js`)**:
   - `pixelSnapJulia` rounds the nudged point $n = z + \varepsilon r(z)$ rather than $z_n$, and blends `smoothIter`, `normAccum`, and `seamResidual`.
   - `pixelGaloisCarpet` caps scale at $\min(\sqrt{D}, \varphi^2)$, damps $\bar{r}$ by $0.35$, and uses $|N_x N_y|$ (product) rather than $N_x + N_y$.
   - `pixelBeattyCascade` uses $\sqrt{D}$ on both axes (not $\varphi$ on axis 2) discretized to $1/32$ cells.
   - `pixelDiophantineFlame` adds $0.01 x_j$ to the numerator and decays weights by $0.72^n$ (not $2^{-n}$).
   - `pixelHorizonCatastrophe` sweeps $b \in \{8, 10, \dots, 52\}$ (step 2) and perturbs only a single `sin`/`cos` term instead of re-evaluating full `etaAt(x + P)`.
   - `computeQuasicrystalAttractor` uses a cross-coupled kick ($\pm 0.15\varepsilon$) and colors channel 2 by an EMA of $\operatorname{atan}(N_x + N_y)/\pi + 0.5$ rather than $\ln|\det D\Phi|$.
   - All fractal modes ignore the `engine` selector (using `etaAt` except `beatty_weierstrass` and the reference snap in `horizon_catastrophe`), and `fractals.js` duplicates `isqrtBig`/`exactFloorNSqrtD`/`exactSignQuad` from `algebra.js`.
1. **URL hash `size` restoration bug (`main.js:119–121, 851`)**: `hashToState()` writes `size` to the hidden `<input id="size">` rather than `#sizeInput`; `rationalControls.refresh()` then overwrites `#size` with `#sizeInput`'s default (`256`).
1. **Minor hygiene items**: `autocorr.js:8` has an unused `import { computeFFT2D }`; `main.js:723` calls `computeField(opts)` instead of `evaluateSelectedField(opts)` in the autocorrelation fallback.
$$
