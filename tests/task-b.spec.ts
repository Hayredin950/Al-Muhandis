import { test, expect } from "@playwright/test";

/**
 * Task B — mushaf page correctness and book feel.
 *
 * The page header, surah banner and juz/hizb must come from the page's first
 * verse, not from the last surah picked in the sidebar. Page state lives in the
 * URL; the 15-line printed edition is not claimed, so the sheet names its
 * Quran.com source.
 */

test.use({ serviceWorkers: "block" });
test.describe.configure({ retries: 2, timeout: 120_000 });

const PAGE = (n: number) => `/mushaf/page/${n}`;

test.describe("Task B — page metadata", () => {
  test("the first and last verse of each checked page are correct", async ({ request }) => {
    const expected = [
      { page: 1, first: "1:1", surah: "Al-Fatihah", juz: 1, starts: true },
      { page: 2, first: "2:1", surah: "Al-Baqarah", juz: 1, starts: true },
      { page: 151, first: "7:1", surah: "Al-A'raf", juz: 8, starts: true },
      { page: 604, first: "112:1", last: "114:6", surah: "Al-Ikhlas", juz: 30, ends: true },
    ];

    for (const item of expected) {
      const response = await request.get(`/api/quran/pages/${item.page}`);
      expect(response.ok(), `page ${item.page}`).toBeTruthy();
      const data = (await response.json()) as {
        pageMeta: {
          firstVerseKey: string;
          lastVerseKey: string;
          surahName: string;
          juzNumber: number;
          startsSurah: boolean;
          endsSurah: boolean;
        };
      };
      const meta = data.pageMeta;
      expect(meta.firstVerseKey, `page ${item.page} first verse`).toBe(item.first);
      expect(meta.surahName, `page ${item.page} surah`).toBe(item.surah);
      expect(meta.juzNumber, `page ${item.page} juz`).toBe(item.juz);
      if (item.starts) expect(meta.startsSurah).toBe(true);
      if (item.last) expect(meta.lastVerseKey).toBe(item.last);
      if (item.ends) expect(meta.endsSurah).toBe(true);
    }
  });

  test("every surah exposes its verified start page", async ({ request }) => {
    const response = await request.get("/api/quran/surahs");
    expect(response.ok()).toBeTruthy();
    const surahs = (await response.json()) as Array<{ number: number; startPage?: number }>;
    expect(surahs).toHaveLength(114);
    const byNumber = new Map(surahs.map((surah) => [surah.number, surah.startPage]));
    expect(byNumber.get(1)).toBe(1);
    expect(byNumber.get(2)).toBe(2);
    expect(byNumber.get(7)).toBe(151);
    expect(byNumber.get(114)).toBe(604);
    expect(surahs.every((surah) => (surah.startPage ?? 0) >= 1 && (surah.startPage ?? 0) <= 604)).toBe(true);
  });
});

test.describe("Task B — page reader", () => {
  test("page 1 is Al-Fatihah and the sheet is labelled by source", async ({ page }) => {
    await page.goto(PAGE(1));
    await expect(page.getByTestId("mushaf-sheet-1")).toBeVisible();
    await expect(page.getByTestId("mushaf-sheet-1")).toContainText("Al-Fatihah");
    await expect(page.getByTestId("mushaf-sheet-1")).toContainText("Page 1 of 604");
    await expect(page.getByText(/Quran\.com page layout/i).first()).toBeVisible();
    await expect(page.getByText(/Juz 1/).first()).toBeVisible();

    // Translation is a toggle and off by default in page mode.
    await expect(page.getByText(/Translation · Page 1/)).toHaveCount(0);
  });

  test("page 2 starts Al-Baqarah with a bismillah and a working translation toggle", async ({
    page,
  }) => {
    await page.goto(PAGE(2));
    const sheet = page.getByTestId("mushaf-sheet-2");
    await expect(sheet).toBeVisible();
    await expect(sheet).toContainText("Al-Baqarah");
    await expect(sheet).toContainText("بِسْمِ اللَّهِ");
    await expect(page.getByText(/Juz 1/).first()).toBeVisible();

    await page.getByRole("button", { name: "Translation", exact: true }).click();
    await expect(page.getByText(/Translation · Page 2/)).toBeVisible();
    await page.getByRole("button", { name: "Translation", exact: true }).click();
    await expect(page.getByText(/Translation · Page 2/)).toHaveCount(0);
  });

  test("Al-A'raf starts on its verified page and page 604 ends with An-Nas", async ({
    page,
  }) => {
    await page.goto(PAGE(151));
    await expect(page.getByTestId("mushaf-sheet-151")).toContainText("Al-A'raf");
    await expect(page.getByText(/Juz 8/).first()).toBeVisible();

    await page.goto(PAGE(604));
    const sheet = page.getByTestId("mushaf-sheet-604");
    await expect(sheet).toContainText("An-Nas");
    await expect(sheet).toContainText("Page 604 of 604");
    await expect(page.getByText(/Juz 30/).first()).toBeVisible();
  });

  test("the URL is the page state and next/previous update it", async ({ page }) => {
    // Below the spread breakpoint so one page turn is one page.
    await page.setViewportSize({ width: 1024, height: 800 });
    await page.goto(PAGE(1));
    await page.getByRole("button", { name: /Next page/i }).click();
    await expect(page).toHaveURL(/\/mushaf\/page\/2$/);
    await expect(page.getByTestId("mushaf-sheet-2")).toContainText("Al-Baqarah");

    await page.getByRole("button", { name: /Previous page/i }).click();
    await expect(page).toHaveURL(/\/mushaf\/page\/1$/);

    const input = page.locator('input[inputmode="numeric"]').first();
    await input.fill("151");
    await input.press("Enter");
    await expect(page).toHaveURL(/\/mushaf\/page\/151$/);
  });

  test("choosing a surah in page mode jumps to its start page", async ({ page }) => {
    await page.goto(PAGE(1));
    const sidebar = page.getByText("Surah Index");
    await expect(sidebar).toBeVisible();
    await page.getByRole("button", { name: /Al-A'raf/ }).first().click();
    await expect(page).toHaveURL(/\/mushaf\/page\/151$/);
    await expect(page.getByTestId("mushaf-sheet-151")).toContainText("Al-A'raf");
  });

  test("bare /mushaf resumes the last page left in page mode", async ({ page }) => {
    await page.goto(PAGE(151));
    await expect(page.getByTestId("mushaf-sheet-151")).toBeVisible();
    await page.goto("/mushaf");
    await expect(page).toHaveURL(/\/mushaf\/page\/151$/);
    await expect(page.getByTestId("mushaf-sheet-151")).toBeVisible();
  });

  test("a wide screen opens a two-page spread; a phone stays single-page", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(PAGE(1));
    await expect(page.getByTestId("mushaf-sheet-1")).toBeVisible();
    await expect(page.getByTestId("mushaf-sheet-2")).toBeVisible();

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(PAGE(1));
    await expect(page.getByTestId("mushaf-sheet-1")).toBeVisible();
    await expect(page.getByTestId("mushaf-sheet-2")).toHaveCount(0);
  });
});
