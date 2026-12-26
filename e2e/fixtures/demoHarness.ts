import { createServer, type Server } from "node:http";
import { existsSync, readFileSync, statSync } from "node:fs";
import type { AddressInfo } from "node:net";
import path from "node:path";
import type { Locator, Page } from "@playwright/test";
import {
  DemoNarrator,
  DemoReport,
  createSplashHelpers,
  demoClick,
  demoSelect,
  demoType,
  installDemoCursor,
} from "../../../../packages/e2e-demo-kit/dist/index.js";

export { demoClick, demoSelect, demoType, installDemoCursor };

const PROJECT_NAME = "irrational-lattice";
const REPO_ROOT = path.resolve(import.meta.dirname, "..", "..");
const MATH_ROOT = path.resolve(REPO_ROOT, "..", "..");
const APP_ENTRY_PATH = "/experiments/irrational_lattice/index.html";
export const DEMO_ROOT = path.join(REPO_ROOT, "demo");
export const SERIES_DIR = path.join(DEMO_ROOT, "series");

const MIME_TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webp": "image/webp",
  ".jpg": "image/jpeg",
  ".wasm": "application/wasm",
  ".txt": "text/plain; charset=utf-8",
};

const splash = createSplashHelpers({
  brandLabel: "Irrational Lattice",
  repoUrl: "https://math.cognotik.com/experiments/irrational_lattice/index.html",
  installCmd: "cd experiments/irrational_lattice && python3 -m http.server 8080",
});

export const { showIntroSplash, showOutroSplash } = splash;

interface StaticServer {
  url: string;
  stop: () => Promise<void>;
}

async function startStaticAppServer(): Promise<StaticServer> {
  const server: Server = createServer((req, res) => {
    const rawUrl = req.url ?? "/";
    const pathname = decodeURIComponent(rawUrl.split("?")[0] ?? "/");
    const rel =
      pathname === "/"
        ? APP_ENTRY_PATH.replace(/^\/+/, "")
        : pathname.replace(/^\/+/, "");
    let filePath = path.resolve(MATH_ROOT, rel);

    if (
      filePath !== MATH_ROOT &&
      !filePath.startsWith(MATH_ROOT + path.sep)
    ) {
      res.writeHead(403);
      res.end("Forbidden");
      return;
    }

    if (existsSync(filePath) && statSync(filePath).isDirectory()) {
      filePath = path.join(filePath, "index.html");
    }

    if (!existsSync(filePath) || !statSync(filePath).isFile()) {
      res.writeHead(404);
      res.end(`Not found: ${pathname}`);
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] ?? "application/octet-stream";
    const body = readFileSync(filePath);
    res.writeHead(200, {
      "Content-Type": contentType,
      "Cache-Control": "no-store",
    });
    res.end(body);
  });

  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => resolve());
  });

  const addr = server.address() as AddressInfo;
  const url = `http://127.0.0.1:${addr.port}${APP_ENTRY_PATH}`;

  return {
    url,
    stop: () =>
      new Promise<void>((resolve) => {
        server.close(() => resolve());
      }),
  };
}

/**
 * Wait until any queued field computation has finished, the shared UI shell
 * has initialized, and two animation frames have painted the canvas.
 */
export async function waitForFieldReady(page: Page): Promise<void> {
  await page.waitForFunction(() => {
    const win = window as unknown as {
      ExperimentUI?: unknown;
      __IRRATIONAL_LATTICE__?: { getState: () => { pending: boolean; stats: unknown } };
    };
    const api = win.__IRRATIONAL_LATTICE__;
    if (!api || !win.ExperimentUI) return false;
    const st = api.getState();
    return st.pending === false && st.stats !== null;
  });
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  );
}

/**
 * Read the live HUD telemetry string (e.g. `D=5 · K=3 · z=1.00 · 12ms`).
 */
export async function readTelemetry(page: Page): Promise<string> {
  return (await page.locator("#telemetry").textContent())?.trim() ?? "";
}

/**
 * Return whether the centralized Settings popup is currently open.
 */
export async function isSettingsOpen(page: Page): Promise<boolean> {
  return page.locator("#settings-popup").evaluate((el) => !(el as HTMLElement).hidden);
}

/**
 * Open or close the centralized Settings popup via the HUD / close buttons.
 */
export async function setSettingsOpen(
  page: Page,
  open: boolean,
  paced: boolean,
  pauseAfterMs = 220,
): Promise<void> {
  const currentlyOpen = await isSettingsOpen(page);
  if (currentlyOpen === open) return;
  if (open) {
    await demoClick(page, page.locator("#btn-settings"), paced, pauseAfterMs);
  } else {
    await demoClick(page, page.locator("#btn-close-settings"), paced, pauseAfterMs);
  }
  await waitForFieldReady(page);
}

/**
 * Dock or undock the Settings popup to the right side of the stage.
 * Opens the Settings popup first if `docked` is true and it is currently closed.
 */
export async function setSettingsDock(
  page: Page,
  docked: boolean,
  paced: boolean,
  pauseAfterMs = 220,
): Promise<void> {
  if (docked && !(await isSettingsOpen(page))) {
    await setSettingsOpen(page, true, paced, Math.min(pauseAfterMs, 160));
  }
  const currentDock = await page
    .locator("#app")
    .evaluate((el) => (el as HTMLElement).dataset.dock ?? "float");
  const isDocked = currentDock === "right" || currentDock === "left";
  if (isDocked !== docked) {
    await demoClick(page, page.locator("#btn-dock"), paced, pauseAfterMs);
    await waitForFieldReady(page);
  }
}

/**
 * Switch to a Settings tab (`lattice`, `tools`, `analysis`, `vis`, `about`,
 * or full IDs like `tab-analysis`). Opens Settings first if closed.
 */
export async function selectSettingsTab(
  page: Page,
  tabId: string,
  paced: boolean,
  pauseAfterMs = 200,
): Promise<void> {
  if (!(await isSettingsOpen(page))) {
    await setSettingsOpen(page, true, paced, Math.min(pauseAfterMs, 160));
  }
  const fullId = tabId.startsWith("tab-") ? tabId : `tab-${tabId}`;
  const tab = page.locator(`#${fullId}`);
  const selected = await tab.getAttribute("aria-selected");
  if (selected !== "true") {
    await demoClick(page, tab, paced, pauseAfterMs);
    await page.evaluate(
      () =>
        new Promise<void>((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        ),
    );
  }
}

/**
 * Ensure a collapsible `<details class="exp-section">` is expanded.
 * Accepts either a `data-section-id` value (e.g. `"algebra"`) or a CSS selector.
 */
export async function expandSection(
  page: Page,
  sectionIdOrSelector: string,
  paced: boolean,
  pauseAfterMs = 180,
): Promise<void> {
  const selector = sectionIdOrSelector.includes("[") || sectionIdOrSelector.includes(".")
    ? sectionIdOrSelector
    : `details.exp-section[data-section-id="${sectionIdOrSelector}"]`;
  const details = page.locator(selector).first();
  const isOpen = await details.evaluate((el) => (el as HTMLDetailsElement).open);
  if (!isOpen) {
    await demoClick(
      page,
      details.locator("> summary.exp-section-summary"),
      paced,
      pauseAfterMs,
    );
  }
}

/**
 * Ensure a control inside `#settings-popup` is reachable and visible:
 * opens Settings if closed, switches to its enclosing tab, expands any
 * collapsed `<details class="exp-section">`, and scrolls it into view.
 */
export async function ensureControlVisible(
  page: Page,
  target: string | Locator,
  paced: boolean,
  pauseAfterMs = 160,
): Promise<Locator> {
  const locator = typeof target === "string" ? page.locator(target) : target;
  const ancestry = await locator.evaluate((el) => {
    const popup = el.closest("#settings-popup");
    if (!popup) return null;
    const panel = el.closest<HTMLElement>('[role="tabpanel"]');
    const section = el.closest<HTMLDetailsElement>("details.exp-section");
    return {
      tabId: panel?.getAttribute("aria-labelledby") ?? null,
      sectionId: section?.dataset.sectionId ?? null,
    };
  });

  if (ancestry) {
    if (!(await isSettingsOpen(page))) {
      await setSettingsOpen(page, true, paced, pauseAfterMs);
    }
    if (ancestry.tabId) {
      await selectSettingsTab(page, ancestry.tabId, paced, pauseAfterMs);
    }
    if (ancestry.sectionId) {
      await expandSection(page, ancestry.sectionId, paced, pauseAfterMs);
    }
  }
  await locator.scrollIntoViewIfNeeded();
  return locator;
}

/**
 * Smoothly animate a range slider (`<input type="range">`) to `targetValue`,
 * moving the visible cursor along the track when `paced` is true.
 */
export async function demoSweepSlider(
  page: Page,
  selector: string,
  targetValue: number,
  paced: boolean,
  options: { steps?: number; durationMs?: number; pauseAfterMs?: number } = {},
): Promise<void> {
  const { steps = 16, durationMs = 650, pauseAfterMs = 250 } = options;
  const slider = await ensureControlVisible(page, selector, paced, 140);

  const meta = await slider.evaluate((el) => {
    const input = el as HTMLInputElement;
    return {
      min: parseFloat(input.min || "0"),
      max: parseFloat(input.max || "1"),
      cur: parseFloat(input.value || "0"),
    };
  });

  if (!paced) {
    await slider.evaluate((el, val) => {
      const input = el as HTMLInputElement;
      input.value = String(val);
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.dispatchEvent(new Event("change", { bubbles: true }));
    }, targetValue);
    await waitForFieldReady(page);
    return;
  }

  const box = await slider.boundingBox();
  const fracFor = (v: number) =>
    meta.max === meta.min
      ? 0.5
      : Math.max(0, Math.min(1, (v - meta.min) / (meta.max - meta.min)));

  if (box) {
    const startX = box.x + 8 + (box.width - 16) * fracFor(meta.cur);
    const y = box.y + box.height / 2;
    await page.mouse.move(startX, y, { steps: 12 });
    await page.waitForTimeout(80);
  }

  const stepDelay = Math.max(20, Math.round(durationMs / steps));
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const val = meta.cur + (targetValue - meta.cur) * t;
    if (box) {
      const x = box.x + 8 + (box.width - 16) * fracFor(val);
      const y = box.y + box.height / 2;
      await page.mouse.move(x, y, { steps: 1 });
    }
    await slider.evaluate((el, v) => {
      const input = el as HTMLInputElement;
      input.value = String(v);
      input.dispatchEvent(new Event("input", { bubbles: true }));
    }, val);
    await page.waitForTimeout(stepDelay);
  }

  await slider.evaluate((el, v) => {
    const input = el as HTMLInputElement;
    input.value = String(v);
    input.dispatchEvent(new Event("change", { bubbles: true }));
  }, targetValue);
  await waitForFieldReady(page);
  await page.waitForTimeout(pauseAfterMs);
}

/**
 * Smoothly drag across `#field` to pan the rational lattice viewport.
 */
export async function demoPanCanvas(
  page: Page,
  fromFx: number,
  fromFy: number,
  toFx: number,
  toFy: number,
  paced: boolean,
  pauseAfterMs = 300,
): Promise<void> {
  const box = await page.locator("#field").boundingBox();
  if (!box) throw new Error("#field canvas not visible");
  const x0 = box.x + box.width * fromFx;
  const y0 = box.y + box.height * fromFy;
  const x1 = box.x + box.width * toFx;
  const y1 = box.y + box.height * toFy;

  await page.mouse.move(x0, y0, { steps: paced ? 14 : 1 });
  await page.mouse.down();
  await page.mouse.move(x1, y1, { steps: paced ? 24 : 4 });
  await page.mouse.up();
  await waitForFieldReady(page);
  if (paced) {
    await page.waitForTimeout(pauseAfterMs);
  }
}

/**
 * Zoom into or out of `#field` at normalized point `(fx, fy)` using wheel notches.
 */
export async function demoZoomCanvas(
  page: Page,
  fx: number,
  fy: number,
  notches: number,
  paced: boolean,
  pauseAfterMs = 300,
): Promise<void> {
  const box = await page.locator("#field").boundingBox();
  if (!box) throw new Error("#field canvas not visible");
  const x = box.x + box.width * fx;
  const y = box.y + box.height * fy;

  await page.mouse.move(x, y, { steps: paced ? 12 : 1 });
  const count = Math.abs(notches);
  const deltaY = notches > 0 ? -120 : 120;
  for (let i = 0; i < count; i++) {
    await page.mouse.wheel(0, deltaY);
    if (paced) {
      await page.waitForTimeout(110);
    }
  }
  await waitForFieldReady(page);
  if (paced) {
    await page.waitForTimeout(pauseAfterMs);
  }
}

/**
 * Collapse or expand the 3D FFT section inside the Analysis tab.
 */
export async function setFftCollapsed(
  page: Page,
  collapsed: boolean,
  paced: boolean,
  pauseAfterMs = 250,
): Promise<void> {
  const isCollapsed = await page
    .locator("#fftWindow")
    .evaluate((el) => el.classList.contains("collapsed"));
  if (isCollapsed !== collapsed) {
    await ensureControlVisible(page, "#fftCollapse", paced, 140);
    await demoClick(page, page.locator("#fftCollapse"), paced, pauseAfterMs);
    await waitForFieldReady(page);
  }
}

export interface EpisodeContext {
  slug: string;
  title: string;
  appUrl: string;
  demo: DemoReport;
  narrator: DemoNarrator;
  stopAll: (passed: boolean, rawVideoPath?: string) => Promise<void>;
}

export async function setupEpisode(options: {
  slug: string;
  title: string;
  narrationLines: readonly string[];
}): Promise<EpisodeContext> {
  const episodeDir = path.join(SERIES_DIR, options.slug);
  const demo = new DemoReport({
    demoDir: episodeDir,
    demoRoot: DEMO_ROOT,
    title: options.title,
    projectName: PROJECT_NAME,
    experimentHref: "../../../index.html",
    companionHref: "../../../../../companion/irrational-lattice/index.html",
  });
  const narrator = new DemoNarrator({
    onSpeak: (text) => demo.logNarration(text),
  });

  demo.init();
  await narrator.prerender(options.narrationLines);

  if (process.env.DEMO_THEME?.trim()) {
    demo.setTheme(process.env.DEMO_THEME.trim());
  }

  const server = await startStaticAppServer();

  return {
    slug: options.slug,
    title: options.title,
    appUrl: server.url,
    demo,
    narrator,
    stopAll: async (passed: boolean, rawVideoPath?: string) => {
      try {
        if (passed && narrator.enabled && rawVideoPath) {
          const composed = narrator.composeVideo(
            rawVideoPath,
            demo.demoDir,
            "video",
          );
          demo.setVideo({
            videoRelPath: path.basename(composed.videoPath),
            srtRelPath: path.basename(composed.srtPath),
            vttRelPath: path.basename(composed.vttPath),
            ttsProvider: composed.provider,
            durationSec: composed.durationSec,
            cueCount: composed.cueCount,
          });
        }
      } finally {
        narrator.cleanup();
        demo.write();
        await server.stop();
      }
    },
  };
}
