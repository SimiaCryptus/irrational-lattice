# Hands-On UI Experiments: Irrational Lattice

> **How to use these labs:** Each lab follows **Predict → Observe → Explain → Go Further** and opens directly to a verified configuration link. Open **⚙ Settings** (`S`) and dock it (`◧`) to inspect live telemetry and the 3D FFT while you experiment.

---

## Lab 1: The Hyperuniformity Engine Split

**Start here:** [Open R1 (Exact Z[√5])](../../index.html#D=5&engine=exact&mode=magnitude&K=3&alpha=0.08&eps=0.3&cmap2d=snap)

1. **Predict:** Both engines use the exact same discriminant $D = 5$, mode count $K = 3$, and scale $\alpha = 0.08$. Will switching from `Exact Z[√D]` to `Smooth trig preview` change only local sharpness, or will it alter long-range density fluctuations too?
2. **Observe:** Open **Analysis → 3D FFT Spectrum**, note the elevated broadband floor of `exact`, then switch `Field engine` to `Smooth trig preview` (or click [Open R2](../../index.html#D=5&engine=trig&mode=magnitude&K=3&alpha=0.08&eps=0.3&cmap2d=snap)). Watch the crisp faceted bands melt into huge rolling swells while the 3D FFT collapses into a few sharp low-frequency spikes.
3. **Explain:** `exact` uses discontinuous sawtooth Beatty gratings whose $1/m$ harmonics decorrelate long-range displacements, preserving Class I hyperuniformity ($\gamma = 1.031$). `trig` concentrates energy at low wavenumbers ($\beta = -3.60$), driving collective density swells ($\gamma = 2.366$).
4. **Go Further:** Switch `Field mode` to `Galois conjugate |η̄(x)|` in `exact` mode and pan across the canvas to watch the algebraic shadow coordinate grow linearly while `|η(x)|` stays bounded.

---

## Lab 2: Driving Points Across Voronoi Snap Seams

**Start here:** [Open R3 (Snapped ε=1.5)](../../index.html#D=5&engine=exact&mode=snapped&K=3&alpha=0.08&eps=1.5&cmap2d=snap)

1. **Predict:** As you sweep `Amp ε` from `0.10` up to `2.00` in `Snap displacement` mode, will the maximum value ever exceed $\sqrt{2}/2 \approx 0.707$?
2. **Observe:** Drag `Amp ε` downward to `0.15` and slowly back up to `2.00` (or press `⟲ sweep` next to `Amp ε`). Notice how the bright Voronoi seam network proliferates, while `max` in **Analysis → Live Field Statistics** stays bounded at $\le 0.7071$.
3. **Explain:** Every displaced point $T_\varepsilon(x)$ is snapped to its nearest integer lattice site $S(x) \in \mathbb{Z}^2$; the maximum Euclidean distance to the nearest corner of a unit square is half the diagonal, $\sqrt{2}/2$.
4. **Go Further:** Switch `2D colormap` between `snap distance ⊗ field` and `rational ⊗ irrational` to see how rational and irrational components trade dominance across each seam.

---

## Lab 3: Discriminant Geometry and the Sawtooth Floor

**Start here:** [Open R4 (D=13, K=16)](../../index.html#D=13&engine=exact&mode=magnitude&K=16&alpha=0.25&eps=0.3&cmap2d=none)

1. **Predict:** Changing `Square-free D` from `5` (golden ratio $\varphi$) to `2` ($\sqrt{2}$), `13`, or `29` changes the continued fraction of $\sqrt{D}$. Does it also make the field look qualitatively more periodic or chaotic?
2. **Observe:** Cycle `Square-free D` across `2`, `3`, `5`, `13`, and `29` at `K = 16`. The orientation and spacing of the crystalline bands rotate dramatically, yet the overall visual density and 3D FFT broadband floor remain remarkably consistent.
3. **Explain:** Multi-mode superposition ($K = 16$) averages over single-frequency Diophantine differences, keeping the hyperuniformity exponent tightly clustered ($\gamma \in [0.996, 1.089]$) and pinning the radial spectral slope near $\beta \approx -0.35$.
4. **Go Further:** Lower `K freqs` to `1` and cycle `D` again—with only a single grating pair, the individual continued-fraction slope of $\sqrt{D}$ becomes unmistakable.

---

## Lab 4: Breaking and Rescuing Nyquist Sampling

**Start here:** [Open R5 (α=1.5, 4x Supersample)](../../index.html#D=5&engine=exact&mode=snapped&K=3&alpha=1.5&eps=0.3&upsample=4&cmap2d=snap)

1. **Predict:** What happens to the pattern when you drop `Supersample` from `4` back down to `1` at `Scale α = 1.50`?
2. **Observe:** Lower `Supersample` to `1`. Check **Live Field Statistics**: `Nyquist αz/u` jumps to `1.500 (aliasing)` and false coarse moiré bands appear. Raise `Supersample` to `2` and then `4` to watch the aliased beats collapse back into clean micro-structure.
3. **Explain:** When $\mathcal{N} = \alpha z / u \ge 1$, the underlying grating oscillates faster than the pixel grid can resolve, folding high-frequency energy into low-frequency illusions.
4. **Go Further:** Open **Tools → Rational Zoom & Offset**, set `Zoom step` to `11/10`, and scroll out until `Nyquist αz/u` crosses `1.000`, then rescue the view with `Supersample`.

---

## Lab 5: Exploring Algebraic Fractals and Precision Horizons

**Start here:** [Open R6 (Precision-Horizon Catastrophe)](../../index.html#D=5&engine=exact&mode=fractal%3Ahorizon_catastrophe&fractalIter=14&K=3&alpha=0.08&eps=0.3&cmap2d=none)

1. **Predict:** If you increase `Fractal iters` from `6` to `24` in `Precision-Horizon Catastrophe` mode, do the divergence seams sharpen or disappear?
2. **Observe:** Sweep `Fractal iters` from `4` to `24`. Fine nested bands of float64-vs-`BigInt` disagreement emerge along the Voronoi boundaries. Then sample the sibling fractal modes: `Snap Julia Basins`, `Galois Conjugate Carpet`, and `Metallic Weierstrass–Beatty`.
3. **Explain:** Near the IEEE-754 precision horizon ($P \ge 2^{44}$), significand truncation flips rounding decisions along exact algebraic boundaries; `roundQuadBig` eliminates these flips completely.
4. **Go Further:** Return to `magnitude` mode, open **Tools → Autocorrelation Walk**, click `analyze`, enable `show vectors`, and press `▶ play` to watch the viewport step along its dominant near-periodicity lag vectors.
