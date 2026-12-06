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

// The app registers a service worker in production builds. Playwright cannot
// intercept requests that a service worker serves, so disable it for these
// deterministic route-fixture tests.
test.use({ serviceWorkers: "block" });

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

test.describe("Task C — Quran reader translation and tafsir", () => {
  test("Amharic is a translation edition, not a tafsir tab", async ({ page }) => {
    await page.goto("/quran/1");
    const selector = page.getByTestId("translation-selector");
    await expect(selector).toBeVisible();

    await page.getByRole("button", { name: /Tafseer/i }).first().click();
    await expect(page.getByRole("button", { name: "ቁርኣን አማርኛ" })).toHaveCount(0);

    await selector.selectOption("amharic-sadiq");
    await expect(page.getByText(/በአላህ ስም/).first()).toBeVisible({ timeout: 60_000 });
    await expect(page.getByText(/Translation: Muhammad Sadiq \(QuranEnc\)/).first()).toBeVisible();

    await selector.selectOption("english-noor");
    await expect(page.getByText(/Translation: Noor International Center/).first()).toBeVisible();
  });

  test("classical tafsir has no nested scroll container", async ({ page }) => {
    await page.route(/\/api\/quran\/ayahs\/\d+\/tafsirs/, async (route) => {
      await route.fulfill({
        json: {
          verseKey: "7:1",
          tafsirs: [
            {
              id: 169,
              name: "Ibn Kathir (Abridged)",
              author: "Hafiz Ibn Kathir",
              language: "English",
              direction: "ltr",
              text: "A published tafsir passage used to verify the panel layout.",
              source: { id: "test", name: "Test source", url: "https://example.com" },
            },
          ],
          note: "Test fixture.",
        },
      });
    });
    await page.goto("/quran/7");
    await page.getByRole("button", { name: /Tafseer/i }).first().click();
    const body = page.getByTestId("classical-tafsir-body").first();
    await expect(body).toBeVisible({ timeout: 60_000 });
    const style = await body.evaluate((element) => {
      const computed = window.getComputedStyle(element);
      return { overflowY: computed.overflowY, maxHeight: computed.maxHeight };
    });
    expect(style.overflowY).not.toMatch(/auto|scroll/);
    expect(style.maxHeight).toBe("none");
  });

  test("Sa'di (EN) failure points to the Arabic edition", async ({ page }) => {
    await page.route(/\/api\/quran\/ayahs\/\d+\/tafseer/, async (route) => {
      await route.fulfill({
        status: 503,
        contentType: "application/json",
        body: JSON.stringify({ error: "AI-assisted tafsir unavailable" }),
      });
    });
    await page.goto("/quran/2");
    await page.getByRole("button", { name: /Tafseer/i }).first().click();
    await page.getByRole("button", { name: "Sa'di (EN)" }).click();
    await expect(page.getByText(/AI-assisted English rendering unavailable/i)).toBeVisible();
    await expect(page.getByRole("button", { name: /Read the Arabic Sa'di edition/i })).toBeVisible();
  });

  test("Amharic failure falls back to English and is labelled English", async ({ page }) => {
    await page.route(/\/api\/quran\/surahs\/\d+\/translation/, async (route) => {
      await route.fulfill({ status: 503, json: { error: "Translation edition unavailable" } });
    });
    await page.goto("/quran/1");
    await page.getByTestId("translation-selector").selectOption("amharic-sadiq");
    await expect(page.getByText(/Amharic edition is unavailable right now/i)).toBeVisible({
      timeout: 30_000,
    });
    await expect(page.getByText(/Translation: Noor International Center/).first()).toBeVisible();
    await expect(page.getByText(/Translation: Muhammad Sadiq/)).toHaveCount(0);
  });
});

test.describe("Task C — related verses use sourced signals", () => {
  const embeddingPayload = {
    ayahId: 1,
    verseKey: "1:1",
    related: [
      {
        id: 999,
        surahId: 2,
        surahName: "Al-Baqarah",
        ayahNumber: 255,
        arabicText: "اللَّهُ لَا إِلَٰهَ إِلَّا هُوَ",
        translation: "Allah - there is no deity except Him, the Ever-Living.",
        score: 0.82,
        signals: ["embedding"],
      },
    ],
    method: "embedding",
    embeddingModel: "test/model",
    similarityThreshold: 0.5,
    note: "Test note.",
  };

  test("shows a labelled tafsir/embedding match", async ({ page }) => {
    await page.route(/\/api\/quran\/ayahs\/\d+\/related/, async (route) => {
      await route.fulfill({ json: embeddingPayload });
    });
    await page.goto("/quran/1");
    await page.getByRole("button", { name: /Tafseer/i }).first().click();
    await expect(page.getByText(/Tafsir cross-references & similar verses/i)).toBeVisible();
    await expect(page.getByText(/Similar · 0.82/)).toBeVisible();
  });

  test("hides the panel when no signal clears the threshold", async ({ page }) => {
    await page.route(/\/api\/quran\/ayahs\/\d+\/related/, async (route) => {
      await route.fulfill({ json: { ...embeddingPayload, related: [], method: "none" } });
    });
    await page.goto("/quran/1");
    await page.getByRole("button", { name: /Tafseer/i }).first().click();
    await expect(page.getByText(/Tafsir cross-references & similar verses/i)).toHaveCount(0);
  });
});

test.describe("Task C — home order and isnad note", () => {
  test("home reads Continue Reading → Daily Ayah → Search", async ({ page }) => {
    await page.goto("/");
    const continueHeading = page.getByRole("heading", { name: "Continue Reading" });
    const dailyAyah = page.getByText("Daily Ayah", { exact: true }).first();
    const searchHeading = page.getByRole("heading", { name: "Search", exact: true });
    await expect(continueHeading).toBeVisible();
    await expect(dailyAyah).toBeVisible();
    await expect(searchHeading).toBeVisible();

    const continueBox = await continueHeading.boundingBox();
    const dailyBox = await dailyAyah.boundingBox();
    const searchBox = await searchHeading.boundingBox();
    expect(continueBox!.y).toBeLessThan(dailyBox!.y);
    expect(dailyBox!.y).toBeLessThan(searchBox!.y);

    await expect(page.getByText("Practice flashcards")).toHaveCount(0);
    await expect(page.getByText("Looking for something specific?")).toHaveCount(0);
  });

  test("About Isnād Science is one collapsible note", async ({ page }) => {
    await page.goto("/hadith/bukhari/1");
    await page.getByRole("button", { name: /Chain \(Isnad\)/i }).click();
    const note = page.getByRole("button", { name: /About Isnād Science/i });
    await expect(note).toHaveCount(1);
    await note.click();
    await expect(page.getByText(/The isnād \(chain of transmission\) is the backbone/i)).toBeVisible();
  });
});
