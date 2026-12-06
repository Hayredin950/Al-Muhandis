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

test.describe("Task C — one source of truth", () => {
  test("home and Hadith page show the same corpus total", async ({ page, request }) => {
    const status = await (await request.get("/api/status")).json();
    const summary = await (await request.get("/api/hadith/summary")).json();
    expect(summary.totalHadiths).toBe(status.content.hadiths);

    const formatted = Number(status.content.hadiths).toLocaleString("en-US");
    await page.goto("/");
    await expect(page.getByText(formatted, { exact: false }).first()).toBeVisible();
    await page.goto("/hadith");
    await expect(
      page.getByText(new RegExp(`${formatted.replace(/,/g, ",")}\\s+prophetic traditions`)),
    ).toBeVisible();
  });

  test("consensus collections are labelled at collection level, never Unknown", async ({ page }) => {
    await page.goto("/hadith");
    const bukhari = page.getByRole("link", { name: /Sahih al-Bukhari/i }).first();
    await expect(bukhari).toBeVisible();
    await expect(bukhari.getByText(/Collection-level: authentic by scholarly consensus/i)).toBeVisible();
    await expect(bukhari.getByText(/^Unknown$/)).toHaveCount(0);

    const muslim = page.getByRole("link", { name: /Sahih Muslim/i }).first();
    await expect(muslim.getByText(/Collection-level: authentic by scholarly consensus/i)).toBeVisible();
  });

  test("mushaf juz comes from the page and matches the surah list", async ({ page }) => {
    await page.goto("/mushaf/page/50");
    await expect(page.getByText(/Madani Mushaf · Page 50/i).first()).toBeVisible();
    await expect(page.getByText(/^Juz 3$/).first()).toBeVisible();
    await expect(page.getByText(/Ali 'Imran/i).first()).toBeVisible();

    await page.goto("/mushaf/page/151");
    await expect(page.getByText(/Madani Mushaf · Page 151/i).first()).toBeVisible();
    await expect(page.getByText(/^Juz 8$/).first()).toBeVisible();
    await expect(page.getByText(/Al-A'raf/i).first()).toBeVisible();
  });

  test("disputed Sunan Abu Dawud verdicts name each grader", async ({ page }) => {
    for (const number of [10, 19]) {
      await page.goto(`/hadith/abu-dawud/${number}`);
      await expect(page.getByText(/Disputed/i).first()).toBeVisible();
      await expect(page.getByRole("link", { name: "Al-Albani" })).toBeVisible();
      await expect(page.getByText(/Muhammad Muhyi Al-Din Abdul Hamid/i).first()).toBeVisible();
      await expect(page.getByText(/Munkar/i).first()).toBeVisible();
      await expect(page.getByText(/Daif/i).first()).toBeVisible();
    }
  });
});
