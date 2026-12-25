import { expect, test } from "@playwright/test";
import {
  demoSelect,
  demoSweepSlider,
  ensureControlVisible,
  installDemoCursor,
  selectSettingsTab,
  setFftCollapsed,
  setSettingsDock,
  setupEpisode,
  showIntroSplash,
  showOutroSplash,
  waitForFieldReady,
  type EpisodeContext,
} from "../fixtures/demoHarness";

const NARRATION = {
  intro:
    "Because the field is built from algebraic gratings, its spectrum is a design surface. Notice the live 3D Fourier spectrum floating on the right.",
  changeD:
    "Changing the square-free integer D switches the quadratic number field. Moving from root five to root two reshapes the incommensurate grating geometry.",
  higherD:
    "Jumping to D equals thirteen introduces a different quadratic irrational, altering both the spatial moire rhythm and the Bragg peak positions.",
  sweepK:
    "Increasing K adds more algebraic frequencies to the sum. Watch the 3D FFT window populate with sharp pure-point spectral peaks.",
  sweepAlpha:
    "Tuning the frequency scale alpha stretches or compresses the interference bands, shifting the Bragg peaks radially outward in frequency space.",
  fftInspect:
    "You can rotate and tilt the 3D FFT surface directly to inspect peak symmetry and spectral weight in real time.",
} as const;

let ep: EpisodeContext | undefined;
let rawVideoPath: string | undefined;
let passed = false;

test.beforeAll(async () => {
  ep = await setupEpisode({
    slug: "02-spectral-tuning-and-fields",
    title: "Episode 2 — Spectral Tuning & 3D FFT Bragg Peaks",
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

test("Episode 2: Quadratic fields, K/alpha tuning, and 3D FFT spectrum", async ({ page }) => {
  if (!ep) throw new Error("Episode context not initialized");
  const { demo, narrator, appUrl } = ep;
  const paced = narrator.enabled;

  narrator.start();
  await installDemoCursor(page, paced);

  await showIntroSplash(page, narrator, {
    badge: "Episode 2",
    title: "Spectral Tuning & 3D FFT",
    subtitle:
      "Dialing square-free D, frequency count K, and scale α while inspecting live pure-point Bragg peaks.",
    commands: ["D = 2, 5, 13", "K Frequencies", "3D FFT"],
  });

  await page.goto(appUrl);
  await expect(page.locator("#field")).toBeVisible();
  await waitForFieldReady(page);
  await setSettingsDock(page, true, false);
  await selectSettingsTab(page, "analysis", false);
  await setFftCollapsed(page, false, false);
  await expect(page.locator("#fftCanvas")).toBeVisible();

  await narrator.say(page, NARRATION.intro);
  await demo.capture(
    page,
    "01-initial-fft-d5",
    "Default D = 5 field alongside the live 3D FFT spectrum in the docked Analysis panel.",
    { fullPage: false },
  );

  await narrator.speakDuring(page, NARRATION.changeD, async () => {
    const dSelect = await ensureControlVisible(page, "#D", paced, 150);
    await demoSelect(page, dSelect, "2", paced, 450);
    await waitForFieldReady(page);
  });
  await expect(page.locator("#D")).toHaveValue("2");
  await demo.capture(
    page,
    "02-field-d2",
    "Switching to ℚ(√2) reshapes the incommensurate grating geometry.",
    { fullPage: false },
  );

  await narrator.speakDuring(page, NARRATION.higherD, async () => {
    const dSelect = await ensureControlVisible(page, "#D", paced, 150);
    await demoSelect(page, dSelect, "13", paced, 450);
    await waitForFieldReady(page);
  });
  await expect(page.locator("#D")).toHaveValue("13");
  await demo.capture(
    page,
    "03-field-d13",
    "Higher square-free integer D = 13 yields a distinct moiré interference pattern.",
    { fullPage: false },
  );

  await narrator.speakDuring(page, NARRATION.sweepK, async () => {
    const dSelect = await ensureControlVisible(page, "#D", paced, 150);
    await demoSelect(page, dSelect, "5", paced, 250);
    await demoSweepSlider(page, "#K", 12, paced, {
      steps: 12,
      durationMs: 750,
      pauseAfterMs: 250,
    });
    await selectSettingsTab(page, "analysis", paced, 250);
  });
  await expect(page.locator("#kOut")).toHaveText("12");
  await demo.capture(
    page,
    "04-high-k-bragg-peaks",
    "Increasing K to 12 enriches both spatial texture and pure-point 3D FFT Bragg peaks.",
    { fullPage: false },
  );

  await narrator.speakDuring(page, NARRATION.sweepAlpha, async () => {
    await demoSweepSlider(page, "#alpha", 0.22, paced, {
      steps: 14,
      durationMs: 750,
      pauseAfterMs: 250,
    });
    await selectSettingsTab(page, "analysis", paced, 250);
  });
  await demo.capture(
    page,
    "05-alpha-scale-shift",
    "Raising frequency scale α shifts Bragg peaks outward in the 3D FFT spectrum.",
    { fullPage: false },
  );

  await narrator.speakDuring(page, NARRATION.fftInspect, async () => {
    await selectSettingsTab(page, "analysis", paced, 150);
    await demoSweepSlider(page, "#fftRot", 135, paced, {
      steps: 14,
      durationMs: 650,
      pauseAfterMs: 150,
    });
    await demoSweepSlider(page, "#fftTilt", 35, paced, {
      steps: 10,
      durationMs: 500,
      pauseAfterMs: 250,
    });
  });
  await demo.capture(
    page,
    "06-fft-rotated-view",
    "Rotated and tilted 3D FFT surface highlighting symmetric algebraic Bragg peaks.",
    { fullPage: false },
  );

  await showOutroSplash(page, narrator);
});
