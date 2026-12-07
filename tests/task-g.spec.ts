import { test, expect } from "@playwright/test";

/**
 * Task G — content audit.
 *
 * Each check maps to a user-visible fix: the Weak Hadith Encyclopedia names a
 * verdict and a source for every entry and shows the missing Weak count; the
 * Sources page credits Quran.com, the Fawaz dataset, QUL and Aladhan; the
 * Topics page no longer prints estimated counts or "Most Studied"; the Islamic
 * calendar is labelled neutrally and can be switched off; and Settings shows the
 * real AI provider instead of a hardcoded model name.
 */

test.use({ serviceWorkers: "block" });
test.describe.configure({ retries: 2, timeout: 120_000 });

test.describe("Task G — Weak Hadith Encyclopedia", () => {
  test("the stats row includes a Weak count next to the other verdicts", async ({ page }) => {
    await page.goto("/hadith/weak");
    const stats = page.getByTestId("weak-stats");
    await expect(stats).toBeVisible();
    await expect(stats).toContainText("Total");
    await expect(stats).toContainText("Fabricated");
    await expect(stats).toContainText("Very Weak");
    await expect(stats).toContainText("Weak");
    await expect(stats).toContainText("No Basis");
  });

  test("every expanded entry shows a verdict and a source reference", async ({ page }) => {
    await page.goto("/hadith/weak");
    const entries = page.getByTestId("weak-entry");
    await expect(entries.first()).toBeVisible();

    // Open the first three entries and confirm each shows a source line.
    const count = Math.min(3, await entries.count());
    for (let i = 0; i < count; i += 1) {
      const entry = entries.nth(i);
      await entry.getByRole("button").first().click();
      await expect(entry.getByText(/Verdict & source/i)).toBeVisible();
    }
  });

  test("a known entry names its work and number", async ({ page }) => {
    await page.goto("/hadith/weak");
    // "Seek knowledge even unto China" cites Silsilah al-Ḍaʿīfah #416.
    await page.getByText(/Seek knowledge even unto China/i).first().click();
    await expect(page.getByText(/Silsilah al-Ḍaʿīfah #416/i)).toBeVisible();
  });
});

test.describe("Task G — Sources & Credits", () => {
  test("the page credits Quran.com, Fawaz, QUL and Aladhan", async ({ page }) => {
    await page.goto("/sources");
    await expect(page.getByRole("heading", { name: /Sources & Credits/i })).toBeVisible();
    for (const name of ["Quran.com", "Fawaz Ahmed hadith dataset", "Quranic Universal Library (QUL)", "Aladhan"]) {
      await expect(page.getByText(name, { exact: true }).first()).toBeVisible();
    }
    // Tafsir editions are still listed.
    await expect(page.getByRole("heading", { name: /Tafsir editions/i })).toBeVisible();
  });
});

test.describe("Task G — Topics without estimates", () => {
  test("the Topics page has no 'Most Studied' and no estimated counts", async ({ page }) => {
    await page.goto("/topics");
    await expect(page.getByRole("heading", { name: /Topics & Scholars/i })).toBeVisible();
    const main = page.locator("main");
    const text = await main.innerText();
    expect(text).not.toMatch(/Most Studied/i);
    expect(text).not.toMatch(/~\s*\d[\d,]*\s*hadiths/i);
  });
});

test.describe("Task G — neutral calendar and opt-out", () => {
  test("the home calendar is labelled neutrally and can be switched off", async ({ page }) => {
    await page.goto("/");
    const calendar = page.getByTestId("home-calendar");
    await expect(calendar).toBeVisible();
    await expect(page.getByText(/Dates in the Islamic Calendar/i)).toBeVisible();
    await expect(page.getByText(/Calendar dates, not religious obligations/i)).toBeVisible();

    await page.goto("/settings");
    const toggle = page.getByTestId("calendar-toggle");
    await expect(toggle).toBeVisible();
    await expect(toggle).toHaveAttribute("aria-pressed", "true");
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-pressed", "false");

    await page.goto("/");
    await expect(page.getByTestId("home-calendar")).toHaveCount(0);
  });
});

test.describe("Task G — real AI providers in Settings", () => {
  test("Settings matches the API's real provider and model, never a hardcoded one", async ({
    page,
  }) => {
    const status = (await (await page.request.get("/api/status")).json()) as {
      aiProviders?: { chat?: { target?: { provider?: string; model?: string } } };
    };
    const provider = status.aiProviders?.chat?.target?.provider;
    const model = status.aiProviders?.chat?.target?.model;

    await page.goto("/settings");
    const chat = page.getByTestId("ai-chat");
    await expect(chat).toBeVisible();

    if (provider) {
      await expect(chat).toContainText(new RegExp(provider, "i"));
      if (model) await expect(chat).toContainText(model);
    } else {
      await expect(chat).toContainText(/Not configured/i);
    }

    await expect(page.getByText(/GPT-5 Mini/i)).toHaveCount(0);
    await expect(page.getByText(/Provider order/i)).toBeVisible();
  });
});
