import { test, expect, type APIRequestContext } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

/**
 * Task N — the printed-mushaf page.
 *
 * Local run:
 *   PLAYWRIGHT_BASE_URL=http://127.0.0.1:4173 pnpm test:e2e tests/task-n.spec.ts
 *
 * Printed mode (the default) renders the pinned KFGQPC Madinah page artwork,
 * so the page geometry is the printed page's own. Text mode is the fallback
 * renderer: it typesets the QUL page line data and is asserted against the
 * same page payload the reader fetches, so a change in the source line breaks
 * fails the test instead of silently drifting.
 */

const SCREENSHOT_DIR = path.join(process.cwd(), "docs", "screenshots", "task-n");

const ARTWORK_PAGES = [1, 2, 106, 604] as const;
const TEXT_PAGES = [1, 2, 106, 604] as const;
const VIEWPORTS = [
  { width: 390, height: 1000, label: "390" },
  { width: 1440, height: 1000, label: "1440" },
] as const;

interface PageWord {
  text: string;
  textUthmani?: string;
  lineNumber: number;
  position: number;
}

interface PageVerse {
  verseKey: string;
  surahNumber: number;
  ayahNumber: number;
  surahNameArabic: string;
  words: PageWord[];
  rukuNumber?: number;
}

interface PagePayload {
  page: number;
  verses: PageVerse[];
  pageMeta?: {
    surahName?: string;
    surahNameArabic?: string;
    juzNumber?: number;
    hizbNumber?: number;
  };
}

interface ArtworkMap {
  page: number;
  viewBox: string;
  x: number;
  y: number;
  width: number;
  height: number;
  ink: { x: number; y: number; width: number; height: number } | null;
  polygons: Array<{ surahNumber: number; ayahNumber: number; path: string }>;
  source: { name: string; edition: string; licence: string; url: string };
}

async function fetchPage(request: APIRequestContext, page: number): Promise<PagePayload> {
  const response = await request.get(`/api/quran/pages/${page}`);
  expect(response.ok(), `page ${page} payload`).toBeTruthy();
  return (await response.json()) as PagePayload;
}

async function fetchArtworkMap(request: APIRequestContext, page: number): Promise<ArtworkMap> {
  const response = await request.get(`/api/quran/pages/${page}/ayah-map`);
  expect(response.ok(), `page ${page} ayah map`).toBeTruthy();
  return (await response.json()) as ArtworkMap;
}

function expectedGeometry(data: PagePayload) {
  const lines = new Set<number>();
  const surahs = new Map<number, PageVerse>();
  for (const verse of data.verses) {
    if (!surahs.has(verse.surahNumber)) surahs.set(verse.surahNumber, verse);
    for (const word of verse.words) {
      if ((word.textUthmani || word.text || "").trim()) lines.add(word.lineNumber);
    }
  }
  // Only a surah whose first verse on this page is ayah 1 begins here.
  const starts = [...surahs.values()].filter((verse) => verse.ayahNumber === 1);
  return {
    lines: [...lines].sort((a, b) => a - b),
    surahCount: starts.length,
    // A bismillah line is printed for every surah except Al-Fatihah and At-Tawbah.
    bismillahCount: starts.filter((verse) => verse.surahNumber !== 1 && verse.surahNumber !== 9)
      .length,
    firstSurah: data.pageMeta?.surahNameArabic ?? data.verses[0]?.surahNameArabic ?? "",
  };
}

test.use({ serviceWorkers: "block" });
test.describe.configure({ retries: 2, timeout: 120_000 });

test.beforeAll(() => {
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
});

for (const viewport of VIEWPORTS) {
  test.describe(`Task N — printed artwork at ${viewport.label}px`, () => {
    for (const pageNumber of ARTWORK_PAGES) {
      test(`page ${pageNumber} renders the KFGQPC artwork and its ayah hit layer`, async ({
        page,
        request,
      }) => {
        const map = await fetchArtworkMap(request, pageNumber);

        await page.setViewportSize({ width: viewport.width, height: viewport.height });
        await page.goto(`/mushaf/page/${pageNumber}`);
        const sheet = page.getByTestId(`mushaf-sheet-${pageNumber}`);
        await expect(sheet).toBeVisible({ timeout: 60_000 });
        const artwork = sheet.getByTestId(`mushaf-artwork-${pageNumber}`);
        await expect(artwork).toBeVisible({ timeout: 60_000 });

        const rendered = await artwork.evaluate((root) => {
          const svg = root.querySelector("svg");
          const image = root.querySelector("image");
          const polygons = [...root.querySelectorAll(".mushaf-ayah-polygon")];
          return {
            viewBox: svg?.getAttribute("viewBox") ?? "",
            preserve: svg?.getAttribute("preserveAspectRatio") ?? "",
            href: image?.getAttribute("href") ?? "",
            polygons: polygons.map((node) => node.getAttribute("data-testid")),
            lines: root.querySelectorAll("[data-testid^='mushaf-line-']").length,
          };
        });

        // Printed mode shows the page artwork, never a browser typeset line grid.
        expect(rendered.lines, `page ${pageNumber} line nodes in printed mode`).toBe(0);
        expect(rendered.href).toContain(`/api/quran/pages/${pageNumber}/artwork.svg`);

        // Every ayah in the hit layer is present, in the same order.
        expect(rendered.polygons).toEqual(
          map.polygons.map((row) => `mushaf-ayah-${row.surahNumber}-${row.ayahNumber}`),
        );
        expect(rendered.polygons.length).toBeGreaterThan(0);

        // Pages 3–604 use the declared page box. The opening spread (1–2)
        // declares 345×550 but fills about a fifth of it, so it is reframed
        // to its measured ink and fitted without distortion.
        if (pageNumber <= 2) {
          expect(map.ink, `page ${pageNumber} ink`).not.toBeNull();
          expect(rendered.viewBox).not.toBe(map.viewBox);
          expect(rendered.preserve).toContain("meet");
        } else {
          expect(rendered.viewBox).toBe(map.viewBox);
          expect(rendered.preserve).toBe("none");
        }

        // The footer names the printed source and the page number.
        await expect(sheet.getByTestId("mushaf-page-number")).toBeVisible();
        await expect(sheet).toContainText("KFGQPC Madinah");

        await sheet.screenshot({
          path: path.join(SCREENSHOT_DIR, `${viewport.label}-artwork-${pageNumber}.png`),
        });
      });
    }
  });
}

test.describe("Task N — text fallback", () => {
  for (const pageNumber of TEXT_PAGES) {
    test(`page ${pageNumber} matches the source line breaks in text mode`, async ({
      page,
      request,
    }) => {
      const data = await fetchPage(request, pageNumber);
      const expected = expectedGeometry(data);

      await page.setViewportSize({ width: 1440, height: 1000 });
      await page.goto(`/mushaf/page/${pageNumber}`);
      const sheet = page.getByTestId(`mushaf-sheet-${pageNumber}`);
      await expect(sheet).toBeVisible({ timeout: 60_000 });

      // Switch the page from the default printed artwork to the text renderer.
      await page.getByRole("button", { name: "Text", exact: true }).click();
      await expect(page.getByTestId(`mushaf-artwork-${pageNumber}`)).toHaveCount(0);
      await expect(sheet.locator("[data-testid^='mushaf-line-']").first()).toBeVisible();

      const geometry = await sheet.evaluate((root) => {
        const lineNodes = [...root.querySelectorAll<HTMLElement>("[data-testid^='mushaf-line-']")];
        return {
          lines: lineNodes.map((node) => Number(node.dataset.line)),
          banners: root.querySelectorAll("[data-testid='surah-banner']").length,
          bismillah: root.querySelectorAll("[data-testid='bismillah-line']").length,
          blanks: root.querySelectorAll(".mushaf-blank-line").length,
          singleWord: lineNodes.filter(
            (node) => node.querySelectorAll(".mushaf-word").length <= 1,
          ).length,
          overflow: lineNodes.filter((node) => node.scrollWidth > node.clientWidth + 2).length,
          header: root.querySelector(".border-b")?.textContent?.replace(/\s+/g, " ").trim() ?? "",
        };
      });

      // The rendered lines are exactly the source lines, in order.
      expect(geometry.lines, `page ${pageNumber} line numbers`).toEqual(expected.lines);

      // A banner sits at every surah start, and a bismillah line at every
      // surah except Al-Fatihah and At-Tawbah.
      expect(geometry.banners, `page ${pageNumber} banners`).toBe(expected.surahCount);
      expect(geometry.bismillah, `page ${pageNumber} bismillah lines`).toBe(
        expected.bismillahCount,
      );

      // The 15-line Madani grid is fully reserved.
      expect(
        geometry.lines.length + geometry.blanks,
        `page ${pageNumber} 15-line grid`,
      ).toBe(15);

      // No line is a lone orphan and no line is clipped.
      expect(geometry.singleWord, `page ${pageNumber} single-word lines`).toBe(0);
      expect(geometry.overflow, `page ${pageNumber} overflowing lines`).toBe(0);

      // The running header names the page's first surah and its juz/hizb.
      expect(geometry.header).toContain("Juz");
      expect(geometry.header).toContain("Hizb");
      if (expected.firstSurah) expect(geometry.header).toContain(expected.firstSurah);

      await sheet.screenshot({
        path: path.join(SCREENSHOT_DIR, `1440-text-${pageNumber}.png`),
      });
    });
  }
});

test.describe("Task N — page furniture", () => {
  test("page 1 has the printed frame, footer page number and no text-only legend", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto("/mushaf/page/1");
    const sheet = page.getByTestId("mushaf-sheet-1");
    await expect(sheet).toBeVisible({ timeout: 60_000 });
    await expect(sheet.getByTestId("mushaf-artwork-1")).toBeVisible({ timeout: 60_000 });

    await expect(sheet.getByTestId("mushaf-page-number")).toContainText("١");
    // The opening spread carries our original ornamental frame plus the
    // shell outline; pages 3+ use the artwork's own printed geometry.
    await expect(sheet.getByTestId("mushaf-frame")).toBeVisible();
    const outline = await sheet.evaluate((node) => getComputedStyle(node).outlineStyle);
    expect(outline).not.toBe("none");
    // The tajweed legend is a text-mode affordance only.
    expect(await sheet.getByText("Tajweed", { exact: true }).count()).toBe(0);
  });

  test("the ornamental frame is limited to the opening spread", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto("/mushaf/page/106");
    const sheet = page.getByTestId("mushaf-sheet-106");
    await expect(sheet).toBeVisible({ timeout: 60_000 });
    await expect(sheet.getByTestId("mushaf-artwork-106")).toBeVisible({ timeout: 60_000 });
    await expect(sheet.getByTestId("mushaf-frame")).toHaveCount(0);
  });

  test("the page has paper, sepia and night themes and recolours the artwork", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto("/mushaf/page/604");
    const sheet = page.getByTestId("mushaf-sheet-604");
    await expect(sheet).toBeVisible({ timeout: 60_000 });
    await expect(sheet).toHaveAttribute("data-paper-theme", "paper");
    const svg = sheet.getByTestId("mushaf-artwork-604").locator("svg");

    await page.getByRole("button", { name: "Night", exact: true }).click();
    await expect(sheet).toHaveAttribute("data-paper-theme", "night");
    await expect(svg).toHaveAttribute("style", /invert/);

    await page.getByRole("button", { name: "Sepia", exact: true }).click();
    await expect(sheet).toHaveAttribute("data-paper-theme", "sepia");
    await expect(svg).toHaveAttribute("style", /sepia/);
  });

  test("the controls stay on one row and are never covered by the header", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto("/mushaf/page/604");
    await expect(page.getByTestId("mushaf-sheet-604")).toBeVisible({ timeout: 60_000 });

    const toolbar = page.locator("div.flex-nowrap").first();
    await expect(toolbar).toBeVisible();
    expect(await toolbar.evaluate((node) => getComputedStyle(node).flexWrap)).toBe("nowrap");

    const covered = await toolbar.evaluate((node) => {
      const rect = node.getBoundingClientRect();
      const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
      return hit != null && !node.contains(hit);
    });
    expect(covered).toBe(false);

    // Printed is the default renderer; Text is the fallback toggle.
    await expect(page.getByRole("button", { name: "Printed", exact: true })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(page.getByRole("button", { name: "Text", exact: true })).toHaveAttribute(
      "aria-pressed",
      "false",
    );

    // The old layout banner is gone; attribution and licence live in the popover.
    await expect(page.getByText(/QURAN\.COM PAGE LAYOUT/i)).toHaveCount(0);
    await page.getByRole("button", { name: "Page layout source" }).click();
    const dialog = page.getByRole("dialog", { name: "Page layout details" });
    await expect(dialog).toContainText(/King Fahd Glorious Qur'an Printing Complex/i);
    await expect(dialog).toContainText(/KFGQPC permits free use/i);
    await expect(dialog).toContainText(/Printed mode shows the KFGQPC vector page artwork/i);
    await expect(dialog).toContainText(/original Al-Muhandis ornament/i);
  });

  test("a wide screen opens a real two-page spread", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto("/mushaf/page/604");
    await expect(page.getByTestId("mushaf-sheet-604")).toBeVisible({ timeout: 60_000 });

    // Spread is on by default at xl; the odd page sits on the right.
    await expect(page.getByTestId("mushaf-sheet-603")).toBeVisible({ timeout: 60_000 });
    await page.getByRole("button", { name: "Spread", exact: true }).click();
    await expect(page.getByTestId("mushaf-sheet-603")).toHaveCount(0, { timeout: 30_000 });
    await expect(page.getByTestId("mushaf-sheet-604")).toBeVisible();
  });

  test("tapping a printed ayah opens the docked study panel, not a line injection", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto("/mushaf/page/1");
    await expect(page.getByTestId("mushaf-artwork-1")).toBeVisible({ timeout: 60_000 });
    const polygonsBefore = await page
      .getByTestId("mushaf-artwork-1")
      .locator(".mushaf-ayah-polygon")
      .count();

    await page.getByTestId("mushaf-ayah-1-1").click();
    const panel = page.getByTestId("ayah-study-panel");
    await expect(panel).toBeVisible();
    const box = await panel.boundingBox();
    expect(box?.width ?? 0).toBeGreaterThan(300);
    // The panel is a fixed right-hand drawer: flush with the viewport edge.
    expect(Math.round((box!.x ?? 0) + (box!.width ?? 0))).toBe(1440);

    // Opening it never re-typesets the page or injects translation lines.
    const polygonsAfter = await page
      .getByTestId("mushaf-artwork-1")
      .locator(".mushaf-ayah-polygon")
      .count();
    expect(polygonsAfter).toBe(polygonsBefore);
    expect(
      await page.getByTestId("mushaf-sheet-1").locator("[data-testid^='mushaf-line-']").count(),
    ).toBe(0);
  });
});
