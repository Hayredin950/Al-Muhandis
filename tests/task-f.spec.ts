import { test, expect } from "@playwright/test";

/**
 * Task F — UI redesign checks.
 *
 * Each assertion maps to a visible piece of the redesign: the six-item desktop
 * rail, mobile bottom tabs, the omnibar, the shared page header, the three
 * Quran reading modes with a docked study panel, the sticky player, the hadith
 * sticky nav and grading table, and the narrator chain inspector.
 */

test.use({ serviceWorkers: "block" });
test.describe.configure({ retries: 2, timeout: 120_000 });

test.describe("Task F — navigation shell", () => {
  test("the desktop rail has six destinations and routes", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    const rail = page.getByRole("navigation", { name: "Primary", exact: true });
    await expect(rail).toBeVisible();
    for (const label of ["Home", "Quran", "Hadith", "Narrators", "Search", "Settings"]) {
      await expect(rail.getByRole("link", { name: label, exact: true })).toBeVisible();
    }
    await rail.getByRole("link", { name: "Quran", exact: true }).click();
    await expect(page).toHaveURL(/\/quran$/);
  });

  test("mobile has bottom tabs and a More entry", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    const tabs = page.getByRole("navigation", { name: "Primary mobile" });
    await expect(tabs).toBeVisible();
    for (const label of ["Home", "Quran", "Hadith", "Narrators"]) {
      await expect(tabs.getByRole("link", { name: label, exact: true })).toBeVisible();
    }
    await expect(tabs.getByRole("button", { name: "More", exact: true })).toBeVisible();
    await tabs.getByRole("link", { name: "Hadith", exact: true }).click();
    await expect(page).toHaveURL(/\/hadith$/);
  });

  test("the omnibar is on every desktop page and mobile search is one tap away", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/hadith");
    await expect(
      page.getByRole("textbox", { name: "Search Quran, hadith and narrators" }).first(),
    ).toBeVisible();

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/hadith");
    await expect(page.getByTestId("mobile-search-button")).toBeVisible();
  });

  test("pages share one masthead component", async ({ page }) => {
    for (const [path, title] of [
      ["/search", "Unified Search"],
      ["/settings", "Settings"],
      ["/narrators", "Narrator Web"],
    ]) {
      await page.goto(path);
      const header = page.getByTestId("page-header").first();
      await expect(header, path).toBeVisible();
      await expect(header.getByRole("heading", { name: title })).toBeVisible();
    }
  });
});

test.describe("Task F — Quran modes and player", () => {
  test("Arabic / Translation / Study switch the text", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/quran/1");
    const firstAyah = page.locator("#ayah-1");
    await expect(firstAyah).toBeVisible();
    await expect(page.getByTestId("quran-mode-switch")).toBeVisible();

    // Default: translation is shown.
    await expect(firstAyah.getByText(/In the name of All/i).first()).toBeVisible();

    await page.getByRole("tab", { name: "Arabic", exact: true }).click();
    await expect(firstAyah.getByText(/In the name of All/i)).toHaveCount(0);

    await page.getByRole("tab", { name: "Translation", exact: true }).click();
    await expect(firstAyah.getByText(/In the name of All/i).first()).toBeVisible();
  });

  test("Study docks a sourced tafsir panel on a wide screen", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/quran/1");
    await page.getByRole("tab", { name: "Study", exact: true }).click();
    const panel = page.getByTestId("study-panel");
    await expect(panel).toBeVisible();
    await expect(panel).toContainText("Study panel");
    await expect(panel).toContainText(/Classical tafsir|tafsir editions/i);

    const box = await panel.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.x).toBeGreaterThan(700);

    await panel.getByRole("button", { name: "Close study panel" }).click();
    await expect(panel).toHaveCount(0);
    await expect(page.getByRole("tab", { name: "Translation", exact: true })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });

  test("the player is sticky above the mobile tabs and beside the desktop rail", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/quran/1");
    await page.getByRole("button", { name: /Play Surah/i }).click();
    const player = page.getByTestId("audio-player");
    await expect(player).toBeVisible();
    expect(await player.evaluate((el) => getComputedStyle(el).position)).toBe("fixed");
  });
});

test.describe("Task F — hadith and narrator pages", () => {
  test("the hadith tab nav is sticky and every verdict is in a grading table", async ({
    page,
  }) => {
    await page.goto("/hadith/tirmidhi/4");
    const nav = page.getByTestId("hadith-tab-nav");
    await expect(nav).toBeVisible();
    expect(await nav.evaluate((el) => getComputedStyle(el).position)).toBe("sticky");

    const table = page.getByTestId("grading-table");
    await expect(table).toBeVisible();
    await expect(table.getByRole("columnheader", { name: "Scholar" })).toBeVisible();
    await expect(table.getByRole("columnheader", { name: "Verdict" })).toBeVisible();
    await expect(table.getByRole("columnheader", { name: "Source" })).toBeVisible();
    await expect(table.getByRole("link", { name: "Al-Albani" })).toBeVisible();
    await expect(table).toContainText("Zubair Ali Zai");
    await expect(table).toContainText("Daif");
  });

  test("published commentary is shown before any AI text", async ({ page }) => {
    await page.goto("/hadith/nawawi-40/1");
    await expect(page.getByText(/Classical Commentary \(Sharh\)/)).toBeVisible();
    await expect(page.getByText(/shown before any AI text/i)).toBeVisible();
    await expect(page.getByText(/AI Sharh \(Scholarly Explanation\)/)).toHaveCount(0);
  });

  test("the narrator chain inspector explains one recorded edge", async ({ page }) => {
    await page.goto("/narrators/2");
    const select = page.getByTestId("chain-inspector-select");
    await expect(select).toBeVisible();
    const detail = page.getByTestId("chain-inspector-detail");
    await expect(detail).toBeVisible();
    const firstText = await detail.innerText();

    const options = await select.locator("option").count();
    expect(options).toBeGreaterThan(1);
    const second = await select.locator("option").nth(1).getAttribute("value");
    await select.selectOption(second!);
    await expect(detail).not.toHaveText(firstText);
  });
});

test.describe("Task F — small screens", () => {
  test("the redesign does not introduce horizontal overflow at 390px", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    for (const path of ["/quran/1", "/hadith/tirmidhi/4"]) {
      await page.goto(path);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(overflow, path).toBeLessThanOrEqual(1);
    }
  });
});
