import { expect, test } from "@playwright/test";
import {
  demoSelect,
  demoSweepSlider,
  installDemoCursor,
  setFftCollapsed,
  setupEpisode,
  showIntroSplash,
  showOutroSplash,
  waitForFieldReady,
  type EpisodeContext,
} from "../fixtures/demoHarness";

const NARRATION = {
  intro:
    "Beyond scalar fields, Irrational Lattice includes six algebraic and quasicrystal fractal modes built directly on Q adjoin root D.",
  snapJulia:
    "Snap Julia Basins iterates the algebraic nudge and nearest-lattice snap, coloring each pixel by locking time and terminal lattice basin.",
  galoisCarpet:
    "Galois Conjugate Carpet folds coordinates through the Minkowski embedding, coloring regions by the hyperbolic quadratic field norm.",
  beattyWeierstrass:
    "Metallic Weierstrass-Beatty sums multi-scale exact Beatty steps across powers of metallic ratios, creating jagged self-similar ridges.",
  diophantineFlame:
    "Diophantine Resonance Flame maps rational approximation resonances across the field, lighting up delicate algebraic filaments.",
  horizonAndAttractor:
    "Finally, Precision-Horizon Catastrophe and Quasicrystal Kick Attractor reveal boundary instabilities and kicked-rotor quasicrystal orbits.",
} as const;

let ep: EpisodeContext | undefined;
let rawVideoPath: string | undefined;
let passed = false;

test.beforeAll(async () => {
  ep = await setupEpisode({
    slug: "05-algebraic-quasicrystal-fractals",
    title: "Episode 5 — Algebraic & Quasicrystal Fractals",
    narrationLines: Object.values(NARRATION),
  });
});

test.beforeEach(({}, testInfo) => {
  ep?.demo.startSection(testInfo.title);
});

test.afterEach(async ({ page }, testInfo) => {
  const video = page.video();
  if (video) {
    rawVideoPath = await video.path();
  }
  passed = testInfo.status === "passed";
  ep?.demo.endSection(passed ? "passed" : "failed", testInfo.duration);
});

test.afterAll(async () => {
  await ep?.stopAll(passed, rawVideoPath);
});

test("Episode 5: Six algebraic and quasicrystal fractal generators", async ({ page }) => {
  if (!ep) throw new Error("Episode context not initialized");
  const { demo, narrator, appUrl } = ep;
  const paced = narrator.enabled;

  narrator.start();
  await installDemoCursor(page, paced);

  await showIntroSplash(page, narrator, {
    badge: "Episode 5",
    title: "Algebraic & Quasicrystal Fractals",
    subtitle:
      "Iterated snap basins, Galois carpets, Beatty–Weierstrass ridges, and quasicrystal kick attractors in ℚ(√D).",
    commands: ["Snap Julia", "Galois Carpet", "Quasicrystal Attractor"],
  });

  await page.goto(appUrl);
  await expect(page.locator("#field")).toBeVisible();
  await waitForFieldReady(page);
  await setFftCollapsed(page, true, false);

  await narrator.say(page, NARRATION.intro);

  await narrator.speakDuring(page, NARRATION.snapJulia, async () => {
    await demoSelect(page, page.locator("#mode"), "fractal:snap_julia", paced, 400);
    await waitForFieldReady(page);
    await demoSweepSlider(page, "#fractalIter", 20, paced, {
      steps: 8,
      durationMs: 450,
      pauseAfterMs: 250,
    });
  });
  await expect(page.locator("#fractalIterControl")).toBeVisible();
  await demo.capture(
    page,
    "01-fractal-snap-julia",
    "Snap Julia Basins colored by iterated locking time and terminal ℤ² basin hash.",
    { fullPage: false },
  );

  await narrator.speakDuring(page, NARRATION.galoisCarpet, async () => {
    await demoSelect(page, page.locator("#mode"), "fractal:galois_carpet", paced, 450);
    await waitForFieldReady(page);
  });
  await demo.capture(
    page,
    "02-fractal-galois-carpet",
    "Galois Conjugate Carpet driven by the Minkowski embedding and hyperbolic field norm.",
    { fullPage: false },
  );

  await narrator.speakDuring(page, NARRATION.beattyWeierstrass, async () => {
    await demoSelect(page, page.locator("#mode"), "fractal:beatty_weierstrass", paced, 450);
    await waitForFieldReady(page);
  });
  await demo.capture(
    page,
    "03-fractal-beatty-weierstrass",
    "Metallic Weierstrass–Beatty fractal built from multi-scale exact Beatty steps.",
    { fullPage: false },
  );

  await narrator.speakDuring(page, NARRATION.diophantineFlame, async () => {
    await demoSelect(page, page.locator("#cmap"), "fire", paced, 200);
    await demoSelect(page, page.locator("#mode"), "fractal:diophantine_flame", paced, 450);
    await waitForFieldReady(page);
  });
  await demo.capture(
    page,
    "04-fractal-diophantine-flame",
    "Diophantine Resonance Flame highlighting rational approximation filaments.",
    { fullPage: false },
  );

  await narrator.speakDuring(page, NARRATION.horizonAndAttractor, async () => {
    await demoSelect(page, page.locator("#mode"), "fractal:horizon_catastrophe", paced, 500);
    await waitForFieldReady(page);
    await demoSelect(page, page.locator("#cmap"), "plasma", paced, 200);
    await demoSelect(page, page.locator("#mode"), "fractal:quasicrystal_attractor", paced, 500);
    await waitForFieldReady(page);
  });
  await demo.capture(
    page,
    "05-fractal-quasicrystal-attractor",
    "Quasicrystal Kick Attractor rendered in the plasma palette.",
    { fullPage: false },
  );

  await showOutroSplash(page, narrator);
});
