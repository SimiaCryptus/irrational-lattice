# CLI & Discovery Log: Algebraic Colored Lattice Fields

> **Reproducibility Anchor:** Every phenomenon in [03-phenomena-catalog.md](./03-phenomena-catalog.md) and every entry in [recipes.json](./recipes.json) was verified via `tools/cli.mjs` (Node.js exact `BigInt` $\mathbb{Z}[\sqrt{D}]$ and IEEE-754 `trig` engines, 2,874 runs across 5 automated suites in [paper.md](../paper.md)).

---

## 1. Headless CLI Quick Reference

All commands run from `Math/experiments/irrational_lattice/`:

```bash
# Verify exact arithmetic invariants, bitwise determinism, and all curated recipes
node tools/cli.mjs verify --recipes docs/education/recipes.json

# Run a single configuration (accepts flags, JSON envelope, or #hash URL)
node tools/cli.mjs run --D 5 --engine exact --mode magnitude --K 3 --alpha 0.08 --eps 0.30 --size 128

# Run directly from a share URL or config envelope
node tools/cli.mjs run --config "#D=13&engine=exact&mode=magnitude&K=16&alpha=0.25&eps=0.3" --size 128

# Execute a parallel parameter sweep across worker threads
node tools/cli.mjs sweep --config results/research-agenda/configs/suite2.json --concurrency 4

# Run a seeded 40-step autocorrelation walk
node tools/cli.mjs walk --D 5 --engine exact --K 3 --steps 40 --seed 0

# Render a deterministic PNG snapshot
node tools/cli.mjs render --D 5 --engine exact --mode snapped --eps 1.5 --size 256
```

---

## 2. Discovery Methodology & Sweep Summary

Five structured experimental suites (2,874 total runs) probed hyperuniformity, precision horizons, spectral shaping, cancellation bit-loss, autocorrelation walks, and spatial aliasing:

| Suite | Target | Parameter Grid | Key Finding |
| :--- | :--- | :--- | :--- |
| **Suite 1 (Baseline)** | Invariants & validation | $D \in \{2, 3, 5\}$, `exact` / `trig`, `magnitude` / `snapped`, $K=1$ | Exact `roundQuadBig` satisfies $[0, \sqrt{2}/2]$ snap bounds and bitwise determinism. |
| **Suite 2 (Hyperuniformity)** | H1 & H3 (1,920 runs) | $D \in \{2..29\}$, `exact` / `trig`, $K \in \{1, 3, 8, 16\}$, $\varepsilon \in \{0.05..1.2\}$ | Sharp engine split: `exact` is Class I hyperuniform ($\gamma = 1.031$), while `trig` is anti-hyperuniform ($\gamma = 1.850$–$2.366$). |
| **Suite 3 (Precision Horizon)** | H2 (864 runs) | Pan $P = 2^b$ ($b \in \{8..52\}$), $D \in \{2..41\}$, $\varepsilon \in \{0.1, 0.3, 1.0\}$ | Zero IEEE-754 snap flips for $b \le 40$; sharp catastrophe onset at $b_c \approx 44$, reaching up to $16.8\%$ flips at $b = 52$. |
| **Suite 4 (Autocorrelation Walks)** | H5 (30 walks) | $D \in \{2, 5, 13\}$, `exact` / `trig`, 40 steps vs. isotropic control | $7.7\%$ mean $L_2$ discrepancy reduction at $K = 3$ ($p = 0.1778$, not significant). |
| **Suite 5 (Aliasing & Supersampling)** | Nyquist $\mathcal{N} = \alpha z / u$ | $D=5, K=3, \alpha \in \{0.08, 0.5, 1.5\}, u \in \{1, 2, 4\}$ | $4\times$ supersampling reduces aliased `std` from $0.153$ to $0.042$ (`exact`) and drops false snap seams from $28.8\%$ to $1.43\%$ (`trig`). |

---

## 3. Confirmed Recipe Catalog

All six canonical configurations are stored in [recipes.json](./recipes.json) and verified by `node tools/cli.mjs verify --recipes docs/education/recipes.json`:

| Recipe ID | Phenomenon | Key Parameters | Quantitative Signature | Live Experiment |
| :--- | :--- | :--- | :--- | :--- |
| **R1** | [P1: Exact Hyperuniform Baseline](./03-phenomena-catalog.md#p1-exact-z5-class-i-hyperuniform-baseline) | `D=5, exact, magnitude, K=3, α=0.08, ε=0.30` | $\gamma = 1.031$ ($L=128$: $1.024$), $\beta = -0.559$ | [Open R1](../../index.html#D=5&engine=exact&mode=magnitude&K=3&alpha=0.08&eps=0.3&cmap2d=snap) |
| **R2** | [P2: Smooth Trig Engine Split](./03-phenomena-catalog.md#p2-smooth-trig-engine-split-anti-hyperuniform) | `D=5, trig, magnitude, K=3, α=0.08, ε=0.30` | $\gamma = 1.850$ ($L=128$: $2.366$), $\beta = -3.600$ | [Open R2](../../index.html#D=5&engine=trig&mode=magnitude&K=3&alpha=0.08&eps=0.3&cmap2d=snap) |
| **R3** | [P3: Large-Amplitude Snap Seams](./03-phenomena-catalog.md#p3-large-amplitude-voronoi-snap-seam-network) | `D=5, exact, snapped, K=3, α=0.08, ε=1.50` | $\gamma = 1.118$, residual in $[0, \sqrt{2}/2]$ | [Open R3](../../index.html#D=5&engine=exact&mode=snapped&K=3&alpha=0.08&eps=1.5&cmap2d=snap) |
| **R4** | [P4: Sawtooth Harmonic Floor](./03-phenomena-catalog.md#p4-high-mode-sawtooth-harmonic-floor) | `D=13, exact, magnitude, K=16, α=0.25, ε=0.30` | $\beta \in [-0.401, -0.318]$, $\gamma_{D=13} = 0.996$ | [Open R4](../../index.html#D=13&engine=exact&mode=magnitude&K=16&alpha=0.25&eps=0.3&cmap2d=none) |
| **R5** | [P5: Nyquist Aliasing & 4x Rescue](./03-phenomena-catalog.md#p5-nyquist-aliasing--4x-supersampling-rescue) | `D=5, exact, snapped, α=1.50, upsample=4` | $\mathcal{N}: 1.50 \to 0.38$, `std`: $0.153 \to 0.042$ | [Open R5](../../index.html#D=5&engine=exact&mode=snapped&K=3&alpha=1.5&eps=0.3&upsample=4&cmap2d=snap) |
| **R6** | [P6: Precision-Horizon Catastrophe](./03-phenomena-catalog.md#p6-precision-horizon-catastrophe--algebraic-fractals) | `D=5, exact, fractal:horizon_catastrophe, iter=14` | $b_c \approx 44$, up to $16.8\%$ flips at $P = 2^{52}$ | [Open R6](../../index.html#D=5&engine=exact&mode=fractal%3Ahorizon_catastrophe&fractalIter=14&K=3&alpha=0.08&eps=0.3&cmap2d=none) |
