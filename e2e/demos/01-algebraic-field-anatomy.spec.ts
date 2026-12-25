import { expect, test } from "@playwright/test";
import {
  demoSelect,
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
    "Welcome to Irrational Lattice, a deterministic colored noise field built from quadratic number fields instead of randomness.",
  overview:
    "In Q adjoin root five, each integer site receives an algebraic nudge eta of x, producing long-range moire interference on a plain square grid.",
  rational:
    "Switching Field mode to the rational part isolates the ordinary integer component a of x across the lattice.",
  irrational:
    "Now view the irrational part, b of x times root five. Keeping this component bounded away from zero is the rigidity that forbids periodicity.",
  conjugate:
    "The Galois conjugate flips the sign of root five, revealing the complementary internal-space shadow of the exact same algebraic field.",
  snapped:
    "Snap displacement measures how far each nudged point travels when projected back to the nearest integer lattice site.",
  trig:
    "Compare the exact BigInt Beatty engine against the smooth trigonometric preview, which replaces crisp cut-and-project steps with continuous gratings.",
} as const;

let ep: EpisodeContext | undefined;
let rawVideoPath: string | undefined;
let passed = false;

test.beforeAll(async () => {
  ep = await setupEpisode({
    slug: "01-algebraic-field-anatomy",
    title: "Episode 1 — Algebraic Field Anatomy in ℚ(√D)",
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

test("Episode 1: Algebraic field anatomy and exact vs trig engines", async ({ page }) => {
  if (!ep) throw new Error("Episode context not initialized");
  const { demo, narrator, appUrl } = ep;
  const paced = narrator.enabled;

  narrator.start();
  await installDemoCursor(page, paced);

  await showIntroSplash(page, narrator, {
    badge: "Episode 1",
    title: "Algebraic Field Anatomy",
    subtitle:
      "Decomposing η(x) = a(x) + b(x)√D into rational, irrational, Galois conjugate, and nearest-lattice snap views.",
    commands: ["ℚ(√5)", "Galois Conjugate", "Exact ℤ[√D]"],
  });

  await page.goto(appUrl);
  await expect(page.locator("#field")).toBeVisible();
  await waitForFieldReady(page);
  await setSettingsOpen(page, false, false);

  await narrator.say(page, NARRATION.intro);
  await narrator.say(page, NARRATION.overview);
  await demo.capture(
    page,
    "01-default-magnitude-q-sqrt5",
    "Default exact ℤ[√5] field magnitude |η(x)| with K = 3 incommensurate gratings.",
    { fullPage: false },
  );

  await narrator.speakDuring(page, NARRATION.rational, async () => {
    await setSettingsDock(page, true, paced, 180);
    const modeSelect = await ensureControlVisible(page, "#mode", paced, 120);
    await demoSelect(page, modeSelect, "rational", paced, 400);
    await waitForFieldReady(page);
  });
  await expect(page.locator("#mode")).toHaveValue("rational");
  await demo.capture(
    page,
    "02-rational-part",
    "Rational component |a(x)| isolated from the quadratic field displacement.",
    { fullPage: false },
  );

  await narrator.speakDuring(page, NARRATION.irrational, async () => {
    const modeSelect = await ensureControlVisible(page, "#mode", paced, 120);
    await demoSelect(page, modeSelect, "irrational", paced, 400);
    await waitForFieldReady(page);
  });
  await expect(page.locator("#mode")).toHaveValue("irrational");
  await demo.capture(
    page,
    "03-irrational-part",
    "Irrational component |b(x)|√5 whose nonzero lower bound enforces global aperiodicity.",
    { fullPage: false },
  );

  await narrator.speakDuring(page, NARRATION.conjugate, async () => {
    const modeSelect = await ensureControlVisible(page, "#mode", paced, 120);
    await demoSelect(page, modeSelect, "conjugate", paced, 400);
    await waitForFieldReady(page);
  });
  await expect(page.locator("#mode")).toHaveValue("conjugate");
  await demo.capture(
    page,
    "04-galois-conjugate",
    "Galois conjugate |η̄(x)| = |a(x) − b(x)√5| revealing the algebraic twin embedding.",
    { fullPage: false },
  );

  await narrator.speakDuring(page, NARRATION.snapped, async () => {
    const modeSelect = await ensureControlVisible(page, "#mode", paced, 120);
    await demoSelect(page, modeSelect, "snapped", paced, 400);
    await waitForFieldReady(page);
  });
  await expect(page.locator("#mode")).toHaveValue("snapped");
  await demo.capture(
    page,
    "05-snap-displacement",
    "Nearest-lattice snap displacement showing exact boundary transitions on ℤ².",
    { fullPage: false },
  );

  await narrator.speakDuring(page, NARRATION.trig, async () => {
    const modeSelect = await ensureControlVisible(page, "#mode", paced, 120);
    await demoSelect(page, modeSelect, "magnitude", paced, 250);
    const engineSelect = await ensureControlVisible(page, "#engine", paced, 120);
    await demoSelect(page, engineSelect, "trig", paced, 350);
    await waitForFieldReady(page);
    await setSettingsOpen(page, false, paced, 250);
  });
  await expect(page.locator("#engine")).toHaveValue("trig");
  await demo.capture(
    page,
    "06-smooth-trig-engine",
    "Smooth trigonometric preview engine contrasting continuous interference with exact Beatty steps.",
    { fullPage: false },
  );

  await showOutroSplash(page, narrator);
});
