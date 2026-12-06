import { test, expect } from "@playwright/test";

/**
 * Task J: merged chain graph page.
 *
 * These checks run against whatever PLAYWRIGHT_BASE_URL points at. Locally:
 *   PLAYWRIGHT_BASE_URL=http://127.0.0.1:4173 pnpm test:e2e tests/task-j.spec.ts
 */

const PAGE = "/hadith/bukhari/1/chains";

test.describe("merged chain graph", () => {
  test("renders the summary graph, computed facts, and routes table", async ({ page }) => {
    await page.goto(PAGE);
    await expect(page.getByRole("heading", { name: /Chain graph/i })).toBeVisible();
    await expect(page.getByText(/one merged directed graph for meaning group/i)).toBeVisible();

    // Group 319 is a 558-node group, so the default is a summary with a clear banner.
    await expect(page.getByText(/Showing a summary of/i)).toBeVisible();
    await expect(page.getByText(/computed from chains in this corpus/i).first()).toBeVisible();

    // Routes table is the complete fallback and must list real rows.
    await expect(page.getByRole("heading", { name: /Routes table/i })).toBeVisible();
    const rows = page.locator("table tbody tr");
    await expect(rows.first()).toBeVisible();
    expect(await rows.count()).toBeGreaterThan(0);

    // No invented data: the page states mapping confidence and the AI label.
    await expect(page.getByText(/AI-assisted answer\. Not a fatwa\./)).toBeVisible();
  });

  test("focus deep link highlights the narrator inspector", async ({ page }) => {
    await page.goto(`${PAGE}?focus=5913`);
    // Umar ibn al-Khattab, corpus id 5913.
    await expect(page.getByText("عمر بن الخطاب العدوي").first()).toBeVisible();
    await expect(page.getByRole("button", { name: /Clear path/i })).toBeVisible();
    await expect(page.getByText("Recorded rank", { exact: true })).toBeVisible();
  });

  test("book filter reports hidden routes and stays consistent", async ({ page }) => {
    await page.goto(PAGE);
    const bookFilter = page.getByRole("combobox").first();
    await bookFilter.click();
    const option = page.getByRole("option").nth(1);
    const label = (await option.textContent()) ?? "";
    await option.click();
    await expect(page.getByText(/route\(s\) hidden by the current filter|routes\? hidden/i)).toBeVisible();
    expect(label.length).toBeGreaterThan(0);
  });

  test("SVG export downloads a file", async ({ page }) => {
    await page.goto(PAGE);
    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: /^SVG$/ }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/al-muhandis-chains-group-\d+\.svg/);
  });

  for (const width of [390, 820, 1440]) {
    test(`lays out at ${width}px without a broken header`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(PAGE);
      await expect(page.getByRole("heading", { name: /Chain graph/i })).toBeVisible();
      // The graph container must have real height at every breakpoint.
      const box = await page.locator(".react-flow").boundingBox();
      expect(box).not.toBeNull();
      expect(box!.height).toBeGreaterThan(300);
      expect(box!.width).toBeGreaterThan(280);
      // Body must not overflow horizontally.
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(2);
    });
  }
});
