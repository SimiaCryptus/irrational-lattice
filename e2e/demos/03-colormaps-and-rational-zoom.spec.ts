import { expect, test } from "@playwright/test";
import {
  demoClick,
  demoPanCanvas,
  demoSelect,
  demoSweepSlider,
  demoZoomCanvas,
  ensureControlVisible,
  installDemoCursor,
  setSettingsDock,
  setSettingsOpen,
  setupEpisode,
  showIntroSplash,
  showOutroSplash,
  waitForFieldReady,
  type EpisodeContext,
} from "../fixtures/demoHarness";

const NARRATION = {
  intro:
    "Two-dimensional colormaps encode two algebraic channels at once, pairing hue with field magnitude to expose hidden snap boundaries.",
  cmap2d:
    "Switching from snap distance to rational tensor irrational highlights where integer and root-D components reinforce or cancel.",
  cmap1d:
    "You can also switch to a pure one-dimensional palette like magma or twilight and enable smooth color cycling without recomputing the field.",
  zoomAndPan:
    "Drag directly on the canvas to pan and scroll to zoom into the rational lattice. Coordinates stay encoded as exact fractions in the URL hash.",
  offsetAndReset:
    "Integer offset buttons step the lattice origin cleanly, and Reset view returns immediately to the canonical origin.",
} as const;

let ep: EpisodeContext | undefined;
let rawVideoPath: string | undefined;
let passed = false;

test.beforeAll(async () => {
  ep = await setupEpisode({
    slug: "03-colormaps-and-rational-zoom",
    title: "Episode 3 — 2D Colormaps & Rational Lattice Navigation",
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

test("Episode 3: 2D colormaps, color cycling, pan, and rational zoom", async ({ page }) => {
  if (!ep) throw new Error("Episode context not initialized");
  const { demo, narrator, appUrl } = ep;
  const paced = narrator.enabled;

  narrator.start();
  await installDemoCursor(page, paced);

  await showIntroSplash(page, narrator, {
    badge: "Episode 3",
    title: "Colormaps & Rational Zoom",
    subtitle:
      "Exploring 2D hue-value encodings, live color cycling, and exact rational pan/zoom navigation.",
    commands: ["2D Hue ⊗ Value", "Color Cycle", "Rational Pan/Zoom"],
  });

  await page.goto(appUrl);
  await expect(page.locator("#field")).toBeVisible();
  await waitForFieldReady(page);
  await setSettingsOpen(page, false, false);

  await narrator.say(page, NARRATION.intro);
  await demo.capture(
    page,
    "01-snap-2d-colormap",
    "Default 2D colormap pairing snap distance with field magnitude.",
    { fullPage: false },
  );

  await narrator.speakDuring(page, NARRATION.cmap2d, async () => {
    await setSettingsDock(page, true, paced, 160);
    const cmap2d = await ensureControlVisible(page, "#cmap2d", paced, 150);
    await demoSelect(page, cmap2d, "rational_irrational", paced, 450);
    await waitForFieldReady(page);
    await demoSelect(page, cmap2d, "conj_mag", paced, 450);
    await waitForFieldReady(page);
  });
  await expect(page.locator("#cmap2d")).toHaveValue("conj_mag");
  await demo.capture(
    page,
    "02-conjugate-2d-colormap",
    "Galois conjugate ⊗ field 2D colormap revealing dual-embedding structure.",
    { fullPage: false },
  );

  await narrator.speakDuring(page, NARRATION.cmap1d, async () => {
    const cmap2d = await ensureControlVisible(page, "#cmap2d", paced, 120);
    await demoSelect(page, cmap2d, "none", paced, 250);
    const cmap1d = await ensureControlVisible(page, "#cmap", paced, 120);
    await demoSelect(page, cmap1d, "magma", paced, 300);
    await demoSweepSlider(page, "#cycle", 0.55, paced, {
      steps: 10,
      durationMs: 500,
      pauseAfterMs: 500,
    });
    await demoSweepSlider(page, "#cycle", 0, paced, {
      steps: 6,
      durationMs: 250,
      pauseAfterMs: 150,
    });
  });
  await expect(page.locator("#cmap")).toHaveValue("magma");
  await demo.capture(
    page,
    "03-magma-1d-colormap",
    "1D magma palette after live color cycling on the cached field.",
    { fullPage: false },
  );

  await narrator.speakDuring(page, NARRATION.zoomAndPan, async () => {
    const cmap2d = await ensureControlVisible(page, "#cmap2d", paced, 120);
    await demoSelect(page, cmap2d, "snap", paced, 200);
    await setSettingsOpen(page, false, paced, 200);
    await demoZoomCanvas(page, 0.5, 0.5, 6, paced, 250);
    await demoPanCanvas(page, 0.55, 0.5, 0.35, 0.38, paced, 300);
  });
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          (window as unknown as {
            __IRRATIONAL_LATTICE__: { getState: () => { hash: string } };
          }).__IRRATIONAL_LATTICE__.getState().hash,
      ),
    )
    .toContain("zoom=");
  await demo.capture(
    page,
    "04-zoomed-and-panned",
    "Zoomed and panned viewport with exact rational coordinates persisted in the URL hash.",
    { fullPage: false },
  );

  await narrator.speakDuring(page, NARRATION.offsetAndReset, async () => {
    await setSettingsDock(page, true, paced, 160);
    const offsetXPlus = await ensureControlVisible(page, "#offsetXPlus", paced, 150);
    await demoClick(page, offsetXPlus, paced, 250);
    const offsetYPlus = await ensureControlVisible(page, "#offsetYPlus", paced, 100);
    await demoClick(page, offsetYPlus, paced, 250);
    await waitForFieldReady(page);
    await demoClick(page, page.locator("#resetView"), paced, 350);
    await waitForFieldReady(page);
  });
  await expect(page.locator("#offsetOut")).toHaveText("1, 1");
  await demo.capture(
    page,
    "05-offset-and-reset",
    "Integer offset stepped to (1, 1) and viewport returned to the origin via Reset view.",
    { fullPage: false },
  );

  await showOutroSplash(page, narrator);
});
