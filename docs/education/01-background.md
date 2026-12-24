# Background & Learning Guide: Algebraic Colored Lattice Fields

> **Who this guide is for:** Curious readers, students, and researchers opening the **Irrational Lattice** lab for the first time.
> **Prerequisites:** Basic 2D coordinates, vectors, and the idea of rounding a number to the nearest integer. Everything else — quadratic number fields, Galois conjugates, Beatty sequences, and hyperuniformity — is introduced gently below, with links to the [Mathematical Glossary](../../../../glossary/index.html).

---

## 1. Intuition & Mental Model

Imagine an ordinary sheet of graph paper — the integer grid $\mathbb{Z}^2$. Every intersection looks identical to every other intersection. That uniformity makes lattices mathematically clean, but sterile: a pure grid carries no texture and no local identity.

If you want texture, the textbook reflex is to add random noise. Randomness breaks uniformity, but it throws away exact arithmetic and replaces structure with a probability distribution.

**Algebraic Colored Lattice Fields** live in the territory between a sterile grid and random static. Think of the construction as **Penrose moiré, constrained to a square grid, built from exact integers**:

1. **Nudge every grid point deterministically.** At each site $x \in \mathbb{Z}^2$, we compute a small displacement $\eta(x)$ whose coordinates live in a _quadratic number field_ $\mathbb{Q}(\sqrt{D})$ — numbers of the form $a + b\sqrt{D}$, where $D$ is a square-free integer such as $2, 3, 5,$ or $13$.
2. **Snap back to the nearest grid point.** After nudging $x$ to $x + \varepsilon\,\eta(x)$, we round it back to the nearest integer site $S(x) = \operatorname{round}(x + \varepsilon\,\eta(x))$.

### Why This Is Unconventional

- **Zero randomness, zero periodicity:** There is no random number generator anywhere in the field engine. Because the displacement is driven by irrational $\sqrt{D}$ gratings that never align with the integer grid, the pattern is provably aperiodic — it shimmers with near-repeating bands that never lock into a true period.
- **Exact `BigInt` arithmetic all the way to the snap decision:** Standard procedural noise uses floating-point sines and cosines, which silently corrupt rounding boundaries when you pan far from the origin. In the default **Exact $\mathbb{Z}[\sqrt{D}]$** engine, every grating evaluation and nearest-lattice snap is decided in exact arbitrary-precision integer arithmetic (`BigInt`) before final pixel coloring.
- **Built-in algebraic twin (Galois conjugate):** Every displacement $a + b\sqrt{D}$ automatically comes with a shadow twin, its Galois conjugate $a - b\sqrt{D}$, which behaves like the "internal space" coordinate of a cut-and-project quasicrystal.

---

## 2. Visual Vocabulary ("What Am I Looking At?")

When the canvas loads, you are looking at a 2D slice of the displacement field evaluated over the viewport, with the HUD bar at the top and a color legend at the bottom.

| Visual Element | What It Represents | What Changes to Watch For |
| --- | --- | --- |
| **Canvas Brightness / Value** | Primary scalar observable selected in `Field mode` (by default, the displacement magnitude $\|\eta(x)\|_2$). | Long-range quasi-stripes (moiré bands) that almost repeat across the screen. |
| **Canvas Hue (2D Colormap)** | By default (`snap distance ⊗ field`), hue encodes how close each nudged point sits to a half-integer snap boundary. | Crisp color seams appear where neighboring points snap to different integer lattice cells. |
| **Sharp Ridges vs. Smooth Swells** | **Exact $\mathbb{Z}[\sqrt{D}]$** uses discontinuous sawtooth Beatty gratings; **Smooth trig** uses continuous sinusoids. | Switching engines turns crisp crystalline facets into soft, rolling interference waves. |
| **Top HUD Telemetry** | Live summary `D=5 · K=3 · z=1.00 · 12ms` (discriminant, frequency count, zoom level, render time). | Render time rises with `Grid size`, `Supersample`, and `K freqs` (especially in `exact` mode). |
| **3D FFT Spectrum** _(Analysis tab)_ | Log-magnitude 2D Fourier transform rendered as a 3D surface. | Tall isolated spikes indicate strong quasi-periodic Bragg frequencies; a raised floor reveals broadband sawtooth harmonics. |
| **Autocorrelation Vectors** _(Tools tab)_ | Overlay arrows showing the two strongest spatial lag vectors where the field almost repeats itself. | Arrows point along the dominant moiré beat directions; stepping along them jumps between similar local patches. |
| **Live Field Statistics** _(Analysis tab)_ | `D`, `√D`, `engine`, `min`, `max`, `irr RMS`, `Nyquist αz/u`, and total `sites`. | Watch `Nyquist αz/u`: when it reaches `≥ 1.000`, the lab flags `(aliasing)` because grating waves are finer than one pixel. |

---

## 3. Control Panel Decoder

Open the settings drawer with **⚙ Settings** (or press `S` / `,`). You can dock it to the right edge (`◧`), filter controls by keyword, or double-click any slider to reset it to its default.

### Tab 1: Lattice

- **Algebraic Field**
  - `Square-free D` (`2`–`97`, default `5`): Selects the quadratic field $\mathbb{Q}(\sqrt{D})$. Changing $D$ alters the continued-fraction geometry of $\sqrt{D}$, rotating and rescaling the incommensurate gratings.
  - `Field engine` (`Exact Z[√D]` vs. `Smooth trig preview`): Switches between exact `BigInt` Beatty fractional parts (sharp, Class I hyperuniform) and floating-point sinusoids (smooth, long-wavelength correlated).
  - `Field mode`: Chooses which scalar observable is plotted:
    - `|η(x)|`: Total real displacement magnitude.
    - `Rational part |a(x)|` & `Irrational part |b(x)|√D`: Splits the displacement into its rational and irrational components (both grow linearly with pan distance in `exact` mode even though their sum stays bounded).
    - `Galois conjugate |η̄(x)|`: Plots $\|a(x) - b(x)\sqrt{D}\|_2$, exposing the algebraic shadow coordinate.
    - `Snap displacement`: Plots $\|x + \varepsilon\eta(x) - \operatorname{round}(x + \varepsilon\eta(x))\|_2$, lighting up the Voronoi cell boundaries where snapping jumps.
    - **Algebraic & Quasicrystal Fractals (6 modes):** Iterated or multi-scale diagnostics (`Snap Julia Basins`, `Galois Conjugate Carpet`, `Metallic Weierstrass–Beatty`, `Diophantine Resonance Flame`, `Precision-Horizon Catastrophe`, `Quasicrystal Kick Attractor`).
  - `Fractal iters` (`2`–`40`, default `14`): Iteration or octave depth when a fractal mode is active. Low values show coarse basin structure; high values sharpen fine boundary filaments.
  - `Normalization` (`Viewport min–max` vs. `Analytic bound`): Auto-stretches contrast to the visible viewport or locks colors to a fixed theoretical bound so you can compare amplitudes across presets.
- **Wave Parameters**
  - `K freqs` (`1`–`42`, default `3`): Number of incommensurate grating pairs summed with $1/k$ harmonic weights. `K = 1` shows a clean two-grating beat; `K ≥ 16` builds rich, dense interference.
  - `Scale α` (`0.001`–`2.0`, default `0.080`): Spatial frequency multiplier. Low $\alpha$ stretches moiré bands across the screen; high $\alpha$ packs fine detail until Nyquist aliasing appears.
  - `Amp ε` (`0.0`–`5.0`, default `0.30`): Deformation strength before snapping. Below $\varepsilon H_K < 0.5$ points stay near their home cells; above `1.0` points jump across multiple integer cells, creating dense snap-seam networks.
  - `Seed` (`0`–`1000`, default `0`): Deterministic phase offset for the gratings (not randomness — the same seed always reproduces the exact same field).
  - Every wave slider has a `⟲ sweep` button to animate that parameter continuously.
- **Grid & Resolution**
  - `Grid size` (`1`–`1024`, default `256`): Pixel resolution along the shorter canvas edge. Higher values sharpen thin seams at higher CPU cost.
  - `Supersample` (`1`–`8`, default `1`): Evaluates an $u \times u$ sub-pixel grid and averages each pixel, eliminating Nyquist moiré aliasing when $\alpha z \ge 1$.

### Tab 2: Tools

- **Rational Zoom & Offset**
  - `Zoom step` (`1.001`–`4.0`, rational `p/q` default `11/10`): Sets the exact rational zoom multiplier per scroll notch or `⟲ in` / `⟲ out` sweep.
  - `Integer offset` (`x-`, `x+`, `y-`, `y+`): Pages the viewport by exact integer lattice steps so you can test translation aperiodicity directly.
- **Autocorrelation Walk**
  - `analyze`: Computes the top two near-periodicity lag vectors of the current patch via zero-padded linear autocorrelation.
  - `step` / `▶ play` / `Walk speed`: Takes a random walk using those lag vectors as step basis; `show vectors` draws the arrows directly on the canvas.
- **Audio Sonification**
  - `▶ play audio`: Turns the field into sound using either `scan (additive drone)` (sweeping columns across oscillators at `Scan rate`) or `sample (waveform loop)`.
- **Export**
  - `⭳ Export PNG`: Saves the current canvas as a lossless PNG image.

### Tab 3: Analysis

- **Live Field Statistics**: Displays `D`, `√D`, active `engine`, raw `min`/`max`, `irr RMS` (root-mean-square of the irrational coefficient $b(x)$), `Nyquist αz/u`, and `sites`.
- **3D FFT Spectrum**: Interactive 3D heightfield of $\log(1 + |\mathcal{F}(f)|)$ with `Rotate`, `Tilt`, and `Height` sliders plus manual refresh (`⟳`).

### Tab 4: Visuals

- **Colormaps & Cycling**
  - `Color map`: 10 single-channel palettes (`viridis`, `magma`, `grayscale`, `twilight`, `rainbow`, `disco`, `neon`, `fire`, `ice`, `plasma`).
  - `2D color map`: Pairs primary brightness with a second algebraic channel (`snap distance ⊗ field`, `rational ⊗ irrational`, `Galois conjugate ⊗ field`, `xy phase ⊗ field`, or `none`).
  - `Color cycle` (`0.0`–`2.0`): Rotates the palette phase smoothly in real time without recomputing the field.
- **Color Theme**: Switches the UI chrome theme.

---

## 4. Gentle Math Behind the Canvas

### Quadratic Number Fields & Galois Conjugation

Pick a square-free integer $D > 1$ (meaning no perfect square divides $D$, such as $D = 5$). The [quadratic number field](../../../../glossary/index.html) $\mathbb{Q}(\sqrt{D})$ consists of all numbers

$$\xi = a + b\sqrt{D}, \qquad a, b \in \mathbb{Q}.$$

Every such number has two natural real values — its **real embedding** $\sigma_+(\xi) = a + b\sqrt{D}$ and its **Galois conjugate** $\sigma_-(\xi) = \bar{\xi} = a - b\sqrt{D}$ — whose product is the rational **algebraic norm** $N(\xi) = a^2 - D b^2$. In cut-and-project [quasicrystal](../../../../glossary/index.html) theory, $\sigma_+$ gives the physical position and $\sigma_-$ tracks the hidden "internal space" coordinate.

### Exact Beatty Gratings & Zero-Error Snapping

To build a bounded, aperiodic wave without sines or cosines, the `exact` engine uses centered fractional parts of multiples of $\sqrt{D}$ — a 2D generalization of a **Beatty (Sturmian) sequence**:

$$\left\langle \frac{n\sqrt{D}}{M} \right\rangle = \frac{n\sqrt{D}}{M} - \left\lfloor \frac{n\sqrt{D}}{M} \right\rfloor - \frac{1}{2} \in \left[-\frac{1}{2}, \frac{1}{2}\right).$$

Because $D$ is square-free, $\lfloor n\sqrt{D} \rfloor$ is computed exactly from an integer square root $\operatorname{isqrt}(n^2 D)$ in `BigInt`. Summing $K$ such gratings with $1/k$ harmonic weights produces the displacement $\eta(x)$, and snapping computes

$$S(x) = \operatorname{round}\!\big(x + \varepsilon\,\sigma_+(\eta(x))\big) \in \mathbb{Z}^2.$$

Deciding whether a rational-plus-$\sqrt{D}$ number lies above or below a half-integer boundary reduces to checking the sign of $A + B\sqrt{D}$ — which for opposite-sign integers $A, B$ is decided exactly by the integer sign of $A^2 - D B^2$. No floating-point rounding ever touches the snap decision.

### Hyperuniformity & The Sawtooth Trade-Off

How evenly distributed is the perturbed point set $P_\varepsilon = \{x + \varepsilon\,\sigma_+(\eta(x)) : x \in \mathbb{Z}^2\}$? In statistical physics, **hyperuniformity** measures how the variance $\sigma^2(R)$ of the number of points inside a disk of radius $R$ grows with $R$:

- **Poisson random points:** $\sigma^2(R) \propto R^2$ (bulk-like fluctuations, exponent $\gamma = 2$).
- **Class I hyperuniform (crystals & bounded perturbed lattices):** $\sigma^2(R) \propto R^1$ (fluctuations only live on the disk's perimeter, $\gamma = 1$).
- **Anti-hyperuniform (clustered / long-wavelength swells):** $\sigma^2(R) \propto R^\gamma$ with $\gamma > 2$.

Our empirical study ([docs/paper.md](../paper.md)) uncovered a striking split between the two engines:

- The **`exact` Beatty engine** preserves Class I hyperuniformity ($\gamma \approx 1.03$ when $\varepsilon H_K < 0.5$) because its sharp sawtooth jumps decorrelate long-wavelength displacements.
- The **`trig` engine** is strongly **anti-hyperuniform** ($\gamma \approx 1.85$–$2.37$) because smooth sinusoids create coherent long-wavelength swells that push whole patches of points across disk boundaries together.
- The flip side is **spectral tunability**: the same $1/m$ Fourier harmonics of the Beatty sawtooth that protect hyperuniformity also create a broadband harmonic floor ($\beta \approx -0.35$) that resists smooth inverse spectral shaping.

---

## 5. Hands-On Browser Labs

Try these five short experiments directly in the live canvas. Before changing each control, make a prediction, observe what happens, and check the explanation.

### Lab 1: Sharp Quasicrystal Ridges vs. Smooth Sinusoid Swells

- **Goal:** See the structural divide between the exact Beatty engine and the smooth trig engine (Hypothesis H1 & H3 in [docs/paper.md](../paper.md)).
- **Setup:** Click **↺ Defaults** in the settings footer (`D = 5`, `K = 3`, `Scale α = 0.080`, `Amp ε = 0.30`, `Field mode = |η(x)|`, `Field engine = Exact Z[√D]`). Open the **Analysis** tab so you can watch the **3D FFT Spectrum**.
- **Predict:** When you switch `Field engine` from `Exact Z[√D]` to `Smooth trig preview`, will the 3D Fourier spectrum become _sharper_ (fewer peaks, flatter floor) or _noisier_?
- **Observe:** Toggle `Lattice → Algebraic Field → Field engine` back and forth between `Exact Z[√D]` and `Smooth trig preview`.
  - In `Exact Z[√D]`, the canvas shows crisp, faceted moiré bands and the 3D FFT shows a cluster of sharp peaks sitting on a textured broadband floor.
  - In `Smooth trig preview`, the canvas melts into soft rolling waves and the 3D FFT collapses to a handful of isolated low-frequency spikes with an almost flat zero floor.
- **Explain:** Each Beatty grating is a discontinuous sawtooth wave whose Fourier series decays slowly as $1/m$, spreading harmonic energy across the whole spectrum. That high-frequency spread keeps `exact` Class I hyperuniform ($\gamma = 1.031$) while pinning its spectral slope near $\beta \approx -0.35$; `trig` concentrates energy at low wavenumbers ($\beta = -3.60$), destroying hyperuniformity ($\gamma = 2.366$).
- **Go Further:** Switch `Field mode` to `Snap displacement` and repeat the toggle to see how sharp Voronoi snap boundaries behave in both engines.

### Lab 2: Pushing Points Across Snap Seams ($\varepsilon$ and $K$)

- **Goal:** Watch the nonlinear nearest-lattice quantizer transition from gentle nudges to tangled cell-crossing webs.
- **Setup:** Stay in `Exact Z[√D]`, `D = 5`, `Scale α = 0.080`. Set `Lattice → Algebraic Field → Field mode` to `Snap displacement`, and `Visuals → Colormaps & Cycling → 2D color map` to `none (use 1D map)` with `magma` so snap seams stand out cleanly.
- **Predict:** At `Amp ε = 0.05`, almost no point moves far enough to cross a half-integer boundary. What happens as you push `Amp ε` past `0.30` up to `1.50`?
- **Observe:** Drag `Lattice → Wave Parameters → Amp ε` slowly from `0.05` → `0.30` → `0.80` → `1.50` (or click its `⟲ sweep` button). Notice bright seam lines multiplying and slicing the moiré into intricate polygonal tiles. Now raise `K freqs` from `3` to `16` and `32`.
- **Explain:** The maximum displacement scales with $\varepsilon H_K$, where $H_K = \sum_{k=1}^K 1/k$. Once $\varepsilon H_K \ge 0.5$, sites routinely cross half-integer boundaries and snap to neighboring integer cells, creating sharp discontinuities in the residual $\|T_\varepsilon(x) - S(x)\|_2$.
- **Go Further:** Switch `Visuals → 2D color map` back to `snap distance ⊗ field` and `Field mode` to `|η(x)|` to see both the magnitude and the snap seams superimposed.

### Lab 3: Quadratic Fields $D$ and the Galois Conjugate Shadow

- **Goal:** Compare different quadratic number fields $\mathbb{Q}(\sqrt{D})$ and inspect the hidden conjugate coordinate $\bar{\eta}(x) = a(x) - b(x)\sqrt{D}$.
- **Setup:** Reset to defaults (`Exact Z[√D]`, `K = 3`, `Scale α = 0.080`, `Amp ε = 0.30`).
- **Predict:** Does changing `Square-free D` from `2` (silver-ratio family) to `5` (golden-ratio family) to `13` and `29` change the qualitative style of the moiré, or mainly its angle and beat spacing? And what happens to `Galois conjugate |η̄(x)|` as you pan away from the origin?
- **Observe:**
  1. Cycle `Lattice → Algebraic Field → Square-free D` through `2`, `5`, `13`, and `29`. Each discriminant rotates and rescales the moiré lattice, while preserving the same crisp quasicrystal character.
  2. Switch `Field mode` to `Galois conjugate |η̄(x)|` and drag the canvas far off-center (or click `Tools → Rational Zoom & Offset → Integer offset` buttons). Notice the smooth radial gradient dominating the field and `Analysis → Live Field Statistics → irr RMS` growing steadily.
- **Explain:** In `exact` mode, $a(x)$ and $b(x)\sqrt{D}$ individually grow linearly as $O(|x|)$ while cancelling to $O(1)$ in $\sigma_+(\eta) = a + b\sqrt{D}$. In the Galois conjugate $\sigma_-(\eta) = a - b\sqrt{D}$, they _add_ instead of cancelling, revealing why naive floating-point subtraction loses precision at large pan (H4 in [docs/paper.md](../paper.md)).
- **Go Further:** Try `Visuals → 2D color map → Galois conjugate ⊗ field` in `Smooth trig preview` mode (where both $a$ and $b$ stay bounded) to see a true bounded conjugate color overlay.

### Lab 4: Spatial Aliasing & the Nyquist Horizon

- **Goal:** Trigger pixel-lattice aliasing intentionally and eliminate it with sub-pixel supersampling (Suite 5 of [docs/paper.md](../paper.md)).
- **Setup:** Reset to defaults (`Exact Z[√D]`, `D = 5`, `K = 3`, `Amp ε = 0.30`, `Supersample = 1`). Open `Analysis → Live Field Statistics` to monitor `Nyquist αz/u`.
- **Predict:** If you push `Scale α` to `1.500`, the grating waves oscillate faster than the pixel spacing ($\mathcal{N} = \alpha z_{\text{eff}} / u \ge 1$). What false pattern will appear, and how will `Supersample` change it?
- **Observe:**
  1. Set `Lattice → Wave Parameters → Scale α` to `1.500`. Check `Analysis → Live Field Statistics`: `Nyquist αz/u` crosses `1.000` and displays `(aliasing)`, while false low-frequency beat artifacts appear on screen.
  2. Open `Lattice → Grid & Resolution` and raise `Supersample` from `1` to `2` and then `4`. Watch `Nyquist αz/u` drop below `1.000`, the `(aliasing)` warning vanish, and the false moiré wash away into a smooth, finely averaged texture.
- **Explain:** Point-sampling a high-frequency grating folds energy above the pixel Nyquist frequency back into fake low-frequency stripes. Box-averaging over an $u \times u$ sub-pixel grid suppresses high-frequency fold-back (in Suite 5, raising $u$ from $1$ to $4$ cuts `exact` apparent standard deviation by more than $3\times$ and drops false `trig` snap seams from $28.8\%$ to $1.43\%$).
- **Go Further:** Try zooming out with the scroll wheel at `Scale α = 0.250` until `Nyquist αz/u` crosses `1.000` — zooming out raises $z_{\text{eff}}$ and hits the same Nyquist wall.

### Lab 5: Precision-Horizon Catastrophes & Algebraic Fractals

- **Goal:** Visualize where IEEE-754 floating-point arithmetic breaks down at astronomical coordinates, and explore the lab's exact-arithmetic fractals (Hypothesis H2 in [docs/paper.md](../paper.md)).
- **Setup:** Open `Lattice → Algebraic Field → Field mode` and scroll to the **Algebraic & Quasicrystal Fractals** group.
- **Predict:** As a simulated viewport pans to $P = 2^{44}, 2^{48}, 2^{52}$ lattice units, where will IEEE-754 `Math.round` disagree with exact $\mathbb{Q}(\sqrt{D})$ rounding — uniformly everywhere, or along delicate geometric seams?
- **Observe:**
  1. Select `Fractal: Precision-Horizon Catastrophe`. Glowing filament seams appear precisely where points lie dangerously close to half-integer Voronoi boundaries and flip to the wrong integer cell once float64 mantissa bits run out (past $b_c \approx 44$, reaching up to $16.8\%$ wrong snaps at $2^{52}$).
  2. Switch to `Fractal: Metallic Weierstrass–Beatty` and sweep `Fractal iters` from `2` to `12`. Watch crisp multi-scale Sturmian ridges stack into a self-similar fractal relief built purely from exact `BigInt` $\lfloor n\sqrt{D} \rfloor$ arithmetic.
  3. Try `Fractal: Snap Julia Basins` and drag `Amp ε` between `0.25` and `0.85` to watch integer-lattice attraction basins fracture into fractal boundaries.
- **Explain:** Nearest-integer rounding is discontinuous, so tiny ULP rounding errors in IEEE-754 double precision induce discrete topological snap flips along Voronoi seams. Exact algebraic predicates (`roundQuadBig` and `signQuadBig`) eliminate those flips at every coordinate horizon.
- **Go Further:** Open `Tools → Audio Sonification`, click `▶ play audio`, and slowly pan across `Fractal: Metallic Weierstrass–Beatty` to hear its multi-scale Sturmian spectrum as an additive drone.

---

## 6. Where to Go Next

- **Overview & Quick Recipes:** [README.md](../../README.md)
- **Full Mathematical Specification & Code Mapping:** [docs/algorithm-and-math.md](../algorithm-and-math.md)
- **Literature Review & Comparative Positioning:** [docs/prior-work.md](../prior-work.md)
- **Empirical Research Paper (2,874 Runs, H1–H5):** [docs/paper.md](../paper.md) and the interactive [Experimental Report](../../results/research-agenda/report.html)
- **Narrated Video Walkthroughs:** [Demo Series Hub](../../demo/series/index.html)
- **Terminology Reference:** [Mathematical Glossary](../../../../glossary/index.html)
