import { expect, test } from "@playwright/test";
import {
  demoClick,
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
    "Even though the field never repeats, it exhibits strong quasi-periodicity. Autocorrelation analysis locates the dominant near-repeat displacement vectors.",
  analyze:
    "Clicking analyze runs a zero-padded Wiener-Khinchin FFT and extracts the two strongest off-center autocorrelation peaks in lattice units.",
  showVectors:
    "Toggling show vectors overlays both displacement arrows from the canvas center, complete with draggable handles for manual steering.",
  stepWalk:
    "Each step jumps the viewport by a signed combination of those vectors, landing on a self-similar moire neighborhood without ever repeating exactly.",
  playWalk:
    "Pressing play runs a continuous autocorrelation random walk across the infinite aperiodic plane, hopping smoothly from echo to echo.",
} as const;

let ep: EpisodeContext | undefined;
let rawVideoPath: string | undefined;
let passed = false;

test.beforeAll(async () => {
  ep = await setupEpisode({
    slug: "04-autocorrelation-walk",
    title: "Episode 4 — Autocorrelation Analysis & Self-Similar Walks",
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

test("Episode 4: Autocorrelation vector discovery and self-similar walk", async ({ page }) => {
  if (!ep) throw new Error("Episode context not initialized");
  const { demo, narrator, appUrl } = ep;
  const paced = narrator.enabled;

  narrator.start();
  await installDemoCursor(page, paced);

  await showIntroSplash(page, narrator, {
    badge: "Episode 4",
    title: "Autocorrelation Walks",
    subtitle:
      "Finding near-repeat vectors via 2D Wiener–Khinchin FFT and stepping across self-similar neighborhoods.",
    commands: ["Analyze FFT", "Show Vectors", "Self-Similar Walk"],
  });

  await page.goto(appUrl);
  await expect(page.locator("#field")).toBeVisible();
  await waitForFieldReady(page);
  await setFftCollapsed(page, true, false);

  await narrator.say(page, NARRATION.intro);

  await narrator.speakDuring(page, NARRATION.analyze, async () => {
    await demoClick(page, page.locator("#acCompute"), paced, 450);
    await waitForFieldReady(page);
  });
  await expect(page.locator("#acOut")).not.toHaveText("no vectors");
  await demo.capture(
    page,
    "01-autocorr-analyzed",
    "Top-2 autocorrelation displacement vectors computed and reported in lattice units.",
    { fullPage: false },
  );

  await narrator.speakDuring(page, NARRATION.showVectors, async () => {
    await demoClick(page, page.locator("#acShow"), paced, 450);
    await waitForFieldReady(page);
  });
  await expect(page.locator("#acShow")).toHaveText("hide vectors");
  await demo.capture(
    page,
    "02-autocorr-vectors-overlay",
    "Autocorrelation vectors (+v and −v) overlaid on the lattice field with draggable endpoint handles.",
    { fullPage: false },
  );

  await narrator.speakDuring(page, NARRATION.stepWalk, async () => {
    await demoClick(page, page.locator("#acStep"), paced, 400);
    await waitForFieldReady(page);
    await demoClick(page, page.locator("#acStep"), paced, 400);
    await waitForFieldReady(page);
  });
  await demo.capture(
    page,
    "03-manual-walk-steps",
    "Viewport stepped along autocorrelation vectors into a self-similar moiré neighborhood.",
    { fullPage: false },
  );

  await narrator.speakDuring(page, NARRATION.playWalk, async () => {
    await demoSweepSlider(page, "#acSpeed", 4.0, paced, {
      steps: 8,
      durationMs: 350,
      pauseAfterMs: 150,
    });
    await demoClick(page, page.locator("#acPlay"), paced, 150);
    if (paced) {
      await page.waitForTimeout(1600);
    } else {
      await page.waitForTimeout(300);
    }
    await demoClick(page, page.locator("#acPlay"), paced, 250);
    await waitForFieldReady(page);
  });
  await expect(page.locator("#acPlay")).toHaveText("▶ play");
  await demo.capture(
    page,
    "04-after-autocorr-walk",
    "Lattice view after running the continuous autocorrelation-driven random walk.",
    { fullPage: false },
  );

  await showOutroSplash(page, narrator);
});
