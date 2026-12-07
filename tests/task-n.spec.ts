import { test, expect, type APIRequestContext } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

/**
 * Task N — the printed-mushaf page.
 *
 * Local run:
 *   PLAYWRIGHT_BASE_URL=http://127.0.0.1:4173 pnpm test:e2e tests/task-n.spec.ts
 *
 * Every geometric assertion is derived from the same page payload the reader
 * renders (`/api/quran/pages/:page`), so a change in the source line breaks or
 * in the sheet layout fails the test instead of silently drifting.
 */

const SCREENSHOT_DIR = path.join(process.cwd(), "docs", "screenshots", "task-n");

const PAGES = [1, 2, 582, 602, 604] as const;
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

async function fetchPage(request: APIRequestContext, page: number): Promise<PagePayload> {
  const response = await request.get(`/api/quran/pages/${page}`);
  expect(response.ok(), `page ${page} payload`).toBeTruthy();
  return (await response.json()) as PagePayload;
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
  return {
    lines: [...lines].sort((a, b) => a - b),
    surahCount: surahs.size,
    // A bismillah line is printed for every surah except Al-Fatihah and At-Tawbah.
    bismillahCount: [...surahs.keys()].filter((n) => n !== 1 && n !== 9).length,
    firstSurah: data.pageMeta?.surahNameArabic ?? data.verses[0]?.surahNameArabic ?? "",
  };
}

test.use({ serviceWorkers: "block" });
test.describe.configure({ retries: 2, timeout: 120_000 });

test.beforeAll(() => {
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
});

for (const viewport of VIEWPORTS) {
  test.describe(`Task N — page geometry at ${viewport.label}px`, () => {
    for (const pageNumber of PAGES) {
      test(`page ${pageNumber} matches the source line breaks`, async ({ page, request }) => {
        const data = await fetchPage(request, pageNumber);
        const expected = expectedGeometry(data);

        await page.setViewportSize({ width: viewport.width, height: viewport.height });
        await page.goto(`/mushaf/page/${pageNumber}`);
        const sheet = page.getByTestId(`mushaf-sheet-${pageNumber}`);
        await expect(sheet).toBeVisible({ timeout: 60_000 });

        const geometry = await sheet.evaluate((root) => {
          const lineNodes = [...root.querySelectorAll<HTMLElement>("[data-testid^='mushaf-line-']")];
          const banners = root.querySelectorAll("[data-testid='surah-banner']").length;
          const bismillah = root.querySelectorAll("[data-testid='bismillah-line']").length;
          const blanks = root.querySelectorAll(".mushaf-blank-line").length;
          return {
            lines: lineNodes.map((node) => Number(node.dataset.line)),
            banners,
            bismillah,
            blanks,
            singleWord: lineNodes.filter((node) => node.querySelectorAll(".mushaf-word").length <= 1)
              .length,
            overflow: lineNodes.filter((node) => node.scrollWidth > node.clientWidth + 2).length,
            header: root.querySelector(".border-b")?.textContent?.replace(/\s+/g, " ").trim() ?? "",
          };
        });

        // The rendered lines are exactly the source lines, in order.
        expect(geometry.lines, `page ${pageNumber} line numbers`).toEqual(expected.lines);
        expect(geometry.lines.length).toBe(expected.lines.length);

        // A banner sits at every surah start, and a bismillah line at every
        // surah except Al-Fatihah and At-Tawbah.
        expect(geometry.banners, `page ${pageNumber} banners`).toBe(expected.surahCount);
        expect(geometry.bismillah, `page ${pageNumber} bismillah lines`).toBe(
          expected.bismillahCount,
        );

        // The 15-line Madani grid is fully reserved: the 15 slots are either a
        // text line or a blank slot that can host a surah banner/bismillah.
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
          path: path.join(SCREENSHOT_DIR, `${viewport.label}-page-${pageNumber}.png`),
        });
      });
    }
  });
}

test.describe("Task N — page furniture", () => {
  test("page 1 carries the tajweed legend, an ornament frame and a footer page number", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto("/mushaf/page/1");
    const sheet = page.getByTestId("mushaf-sheet-1");
    await expect(sheet).toBeVisible({ timeout: 60_000 });

    await expect(sheet.getByText("Tajweed", { exact: true })).toBeVisible();
    await expect(sheet.getByTestId("mushaf-page-number")).toContainText("١");
    // The ornate frame is an outline on the first two pages.
    const outline = await sheet.evaluate((node) => getComputedStyle(node).outlineStyle);
    expect(outline).not.toBe("none");
  });

  test("the page has paper, sepia and night themes and recolours the sheet", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto("/mushaf/page/604");
    const sheet = page.getByTestId("mushaf-sheet-604");
    await expect(sheet).toBeVisible({ timeout: 60_000 });
    await expect(sheet).toHaveAttribute("data-paper-theme", "paper");

    await page.getByRole("button", { name: "Night", exact: true }).click();
    await expect(sheet).toHaveAttribute("data-paper-theme", "night");

    await page.getByRole("button", { name: "Sepia", exact: true }).click();
    await expect(sheet).toHaveAttribute("data-paper-theme", "sepia");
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

    // The old layout banner is gone; attribution lives in the info popover.
    await expect(page.getByText(/QURAN\.COM PAGE LAYOUT/i)).toHaveCount(0);
    await page.getByRole("button", { name: "Page layout source" }).click();
    await expect(page.getByRole("dialog", { name: "Page layout details" })).toContainText(
      /Line breaks come from the source page data/i,
    );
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

  test("an ayah opens in the docked study panel, not between the lines", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto("/mushaf/page/1");
    await expect(page.getByTestId("mushaf-sheet-1")).toBeVisible({ timeout: 60_000 });
    const linesBefore = await page
      .getByTestId("mushaf-sheet-1")
      .locator("[data-testid^='mushaf-line-']")
      .count();

    await page.getByTestId("mushaf-line-2").locator(".mushaf-word").first().click();
    const panel = page.getByTestId("ayah-study-panel");
    await expect(panel).toBeVisible();
    const box = await panel.boundingBox();
    expect(box?.width ?? 0).toBeGreaterThan(300);
    // The panel is a fixed right-hand drawer: flush with the viewport edge.
    expect(Math.round((box!.x ?? 0) + (box!.width ?? 0))).toBe(1440);
    // Opening it never injects translation between the printed lines.
    const linesAfter = await page
      .getByTestId("mushaf-sheet-1")
      .locator("[data-testid^='mushaf-line-']")
      .count();
    expect(linesAfter).toBe(linesBefore);
  });
});
