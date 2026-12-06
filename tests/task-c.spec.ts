import { test, expect } from "@playwright/test";

/**
 * Task C — trust and polish, focused on the Quran footnote contract.
 *
 * The full Task C audit spans stats, grades, tafsir, mushaf and home order.
 * This file locks the reader rule that no raw "[n]" marker reaches the user and
 * that the note text opens from a numbered superscript. Run locally with
 * PLAYWRIGHT_BASE_URL=http://127.0.0.1:4173.
 */

test.describe.configure({ retries: 2, timeout: 90_000 });

test.describe("Task C — Quran footnotes", () => {
  test("the reader shows superscript notes, never a raw [n] marker", async ({ page }) => {
    await page.goto("/quran/1");
    await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();

    const firstNote = page.getByRole("button", { name: /^Footnote \d+$/ }).first();
    await expect(firstNote).toBeVisible();

    const mainText = (await page.locator("main").innerText()).replace(/\s+/g, " ");
    expect(mainText).not.toMatch(/\[\d+\]/);

    const number = (await firstNote.getAttribute("aria-label"))?.replace("Footnote ", "");
    await firstNote.click();
    await expect(page.getByText(`Footnote ${number}`).first()).toBeVisible();
    await expect(page.getByRole("button", { name: /^Close$/ }).first()).toBeVisible();
  });

  test("mushaf page translation is clean of inline markers", async ({ page }) => {
    await page.goto("/mushaf/page/1");
    await expect(page.getByText(/Madani Mushaf · Page 1/i).first()).toBeVisible();
    const mainText = (await page.locator("main").innerText()).replace(/\s+/g, " ");
    expect(mainText).not.toMatch(/\[\d+\]/);
  });
});
