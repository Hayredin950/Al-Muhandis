import { expect, test } from "@playwright/test";

/**
 * Task H acceptance: canonical routing, deep links and global search.
 * Every check maps to a line in the Task H spec and a row in docs/STATUS.md.
 */

// The local Neon connection is intermittent; retry the page, not the app.
test.describe.configure({ retries: 2, timeout: 90_000 });

test.describe("canonical routes and legacy redirects", () => {
  test("/surah/2 redirects to /quran/2", async ({ page }) => {
    await page.goto("/surah/2");
    await expect(page).toHaveURL(/\/quran\/2$/);
    await expect(page.getByRole("heading", { name: /Al-Baqarah/i }).first()).toBeVisible();
  });

  test("/surah/2/255 redirects to /quran/2/255", async ({ page }) => {
    await page.goto("/surah/2/255");
    await expect(page).toHaveURL(/\/quran\/2\/255$/);
  });

  test("/quran/2:255 redirects to /quran/2/255", async ({ page }) => {
    await page.goto("/quran/2:255");
    await expect(page).toHaveURL(/\/quran\/2\/255$/);
  });
});

test.describe("deep links", () => {
  test("/quran/2/255 highlights the verse and opens the study panel", async ({ page }) => {
    await page.goto("/quran/2/255");
    const ayah = page.locator("#ayah-255");
    await expect(ayah).toBeVisible();
    await expect(ayah).toHaveAttribute("aria-current", "true");
    await expect(ayah.getByTitle("Collapse")).toBeVisible();
  });

  test("a range highlights every ayah in it", async ({ page }) => {
    await page.goto("/quran/2/255-257");
    for (const n of [255, 256, 257]) {
      await expect(page.locator(`#ayah-${n}`)).toHaveAttribute("aria-current", "true");
    }
  });

  test("a pasted deep link survives a hard refresh", async ({ page }) => {
    await page.goto("/quran/2/255");
    await expect(page.locator("#ayah-255")).toHaveAttribute("aria-current", "true");
    await page.reload();
    await expect(page.locator("#ayah-255")).toHaveAttribute("aria-current", "true");
  });

  test("/quran/2/999 shows a friendly nearest-reference page", async ({ page }) => {
    await page.goto("/quran/2/999");
    await expect(page.getByRole("heading", { name: /could not find/i })).toBeVisible();
    await expect(page.getByText(/has 286 verses/i)).toBeVisible();
    await expect(page.getByRole("link", { name: /Al-Baqarah 2:286/i })).toHaveAttribute(
      "href",
      "/quran/2/286",
    );
    await expect(page.getByLabel("Search from the not-found page")).toBeVisible();
  });

  test("an unknown surah shows a nearest-reference page", async ({ page }) => {
    await page.goto("/quran/999");
    await expect(page.getByRole("heading", { name: /could not find/i })).toBeVisible();
  });

  test("/hadith/bukhari/1 opens that hadith", async ({ page }) => {
    const response = await page.goto("/hadith/bukhari/1");
    expect(response?.status()).toBe(200);
    await expect(page.getByText(/Sahih al-Bukhari/i).first()).toBeVisible();
    await expect(page.getByText(/#\s*1\b/).first()).toBeVisible();
  });

  test("/mushaf/page/50 resolves to page 50", async ({ page }) => {
    await page.goto("/mushaf/page/50");
    await expect(page.getByText(/Page\s*50\b/i).first()).toBeVisible();
  });
});

test.describe("global header search", () => {
  test("scope chip follows the page: /quran/2 → Quran", async ({ page }) => {
    await page.goto("/quran/2");
    await expect(page.getByTestId("search-scope").first()).toHaveText("Quran");
  });

  test("scope chip follows the page: /hadith/bukhari → Hadith", async ({ page }) => {
    await page.goto("/hadith/bukhari");
    await expect(page.getByTestId("search-scope").first()).toHaveText("Hadith");
  });

  test("scope chip follows the page: / → All", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByTestId("search-scope").first()).toHaveText("All");
  });

  test("scope chip follows the page: /narrators → Narrators", async ({ page }) => {
    await page.goto("/narrators");
    await expect(page.getByTestId("search-scope").first()).toHaveText("Narrators");
  });

  test("Enter opens the shareable /search?q= URL", async ({ page }) => {
    await page.goto("/");
    const input = page.getByTestId("global-search-input").first();
    await input.fill("mercy");
    await input.press("Enter");
    await expect(page).toHaveURL(/\/search\?q=mercy/);
  });

  test("instant jump understands a Quran reference", async ({ page }) => {
    await page.goto("/");
    await page.getByTestId("global-search-input").first().fill("2:255");
    await expect(page.getByText("Jump to reference")).toBeVisible();
    await page.getByText("Jump to reference").click();
    await expect(page).toHaveURL(/\/quran\/2\/255$/);
  });

  test("Ctrl/Cmd+K focuses the header search", async ({ page }) => {
    await page.goto("/");
    // Wait for hydration so the global keydown listener is attached.
    await expect(page.getByTestId("global-search-input").first()).toBeVisible();
    await page.keyboard.press("Control+K");
    await expect(page.getByTestId("global-search-input").first()).toBeFocused();
  });

  test("phones get a full-screen search overlay", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await page.getByTestId("mobile-search-button").click();
    await expect(page.getByTestId("global-search-input").first()).toBeVisible();
    await expect(page.getByTestId("search-scope").first()).toBeVisible();
  });
});

test.describe("citations resolve", () => {
  test("every Ask Scholar citation URL returns 200 and is canonical", async ({ page, request }) => {
    const response = await request.post("/api/rag/query", {
      data: { query: "mercy", stream: false, limit: 3 },
    });
    expect(response.ok()).toBeTruthy();
    const payload = (await response.json()) as {
      citations?: Array<{ url?: string }>;
    };
    const urls = (payload.citations ?? [])
      .map((citation) => citation.url)
      .filter((url): url is string => Boolean(url));
    expect(urls.length).toBeGreaterThan(0);

    for (const url of urls) {
      expect(url).toMatch(/^\/(quran\/\d+(?:\/\d+)?|hadith\/[\w-]+\/\d+|hadith\/hadeethenc\/\d+)$/);
      const head = await request.get(url);
      expect(head.status(), `${url} should resolve`).toBe(200);
    }
  });
});
