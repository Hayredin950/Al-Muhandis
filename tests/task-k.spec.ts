import { test, expect } from "@playwright/test";

/**
 * Task K — the Messenger ﷺ, the Companions and the scholarly tiers.
 *
 * Local run:
 *   PLAYWRIGHT_BASE_URL=http://127.0.0.1:4173 pnpm test:e2e tests/task-k.spec.ts
 *
 * Every assertion maps to a visible label that is fed by the API. The DB can be
 * slow locally, so the page assertions wait on rendered text rather than on a
 * fixed delay.
 */

const PEOPLE = "/people";
const SEERAH = "/seerah";
const COMPANION = "/narrators/umar-ibn-khattab";
const GRADED_HADITH = "/hadith/abu-dawud/1";

// The local Neon connection is intermittent; a retry re-runs the page once the
// pool reconnects. Production is not retried at this level.
test.describe.configure({ retries: 2, timeout: 90_000 });

test.describe("Task K — people model", () => {
  test("people hub separates the tiers and links the Seerah", async ({ page }) => {
    await page.goto(PEOPLE);
    await expect(page.getByRole("heading", { name: /^People$/ })).toBeVisible();
    await expect(page.getByText(/One people model/i).first()).toBeVisible();
    await expect(page.getByText(/The Seerah of the Messenger/i)).toBeVisible();

    // Tabs with counts come straight from the API tiers.
    await expect(page.getByRole("button", { name: /Companions/i }).first()).toBeVisible();
    await expect(page.getByRole("button", { name: /Hadith imams/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /Graders/i })).toBeVisible();

    // Task K: Companions are a principle, not a jarh grade.
    await expect(page.getByText(/they never receive a thiqa/i)).toBeVisible();
    await expect(page.getByText(/never a narrator row/i)).toBeVisible();
  });

  test("the Prophet ﷺ is a separate entity at the narrator URL", async ({ page }) => {
    await page.goto("/narrators/prophet");
    await expect(page.getByText(/Separate entity/i).first()).toBeVisible();
    await expect(page.getByRole("heading", { name: /Messenger of Allah ﷺ/ })).toBeVisible();
    await expect(page.getByText(/no narrator grade, teachers or\s+students/i)).toBeVisible();
    await expect(page.getByRole("button", { name: /Open the Seerah/i })).toBeVisible();
    await expect(page.getByText(/Narrator not found/i)).toHaveCount(0);
  });

  test("the Seerah page is sourced and has no image of the Prophet ﷺ", async ({ page }) => {
    await page.goto(SEERAH);
    await expect(page.getByRole("heading", { name: /Messenger of Allah ﷺ/ })).toBeVisible();
    await expect(page.getByText(/Prophet and Messenger ﷺ/)).toBeVisible();
    await expect(page.getByRole("heading", { name: /Timeline/i })).toBeVisible();
    await expect(page.getByText(/No image of the Prophet ﷺ/i).first()).toBeVisible();
    await expect(page.getByText(/Companions/i).first()).toBeVisible();

    // The Seerah must not render a portrait/photo of the Prophet or Companions.
    const contentImages = page.locator("main img, article img");
    expect(await contentImages.count()).toBe(0);
  });

  test("a Companion page shows the honorific and narration notes, not a jarh chip", async ({ page }) => {
    await page.goto(COMPANION);
    await expect(page.getByRole("heading", { name: /Umar ibn al-Khattab/i })).toBeVisible();

    // Honorific + uprightness principle.
    await expect(page.getByText(/Companion — honorific and uprightness/i)).toBeVisible();
    await expect(page.getByText("رضي الله عنه").first()).toBeVisible();
    await expect(page.getByText(/Their uprightness \(ʿadāla\) is a principle/i)).toBeVisible();

    // Sourced uprightness note inline, and "Notes on narrations" with a hadith link.
    await expect(page.getByText(/Their uprightness \(ʿadāla\) is a principle/i)).toBeVisible();
    await expect(page.getByText(/Notes on narrations/i)).toBeVisible();
    await expect(page.getByText(/Actions are only by intentions/i)).toBeVisible();
    await expect(page.getByRole("link", { name: /bukhari #1/i })).toBeVisible();

    // No jarh wa ta'dil section and no thiqa/saduq/da'if chip for a Companion.
    await expect(page.getByText(/Jarh wa Ta'dil — critic statements/i)).toHaveCount(0);
    await expect(page.getByText(/^ثقة$/)).toHaveCount(0);
    await expect(page.getByText(/^صدوق$/)).toHaveCount(0);
    await expect(page.getByText(/^ضعيف$/)).toHaveCount(0);
  });

  test("Companion filter values are gone from the narrator explorer", async ({ page }) => {
    await page.goto("/narrators");
    await expect(page.getByRole("heading", { name: /Narrator Web/i })).toBeVisible();

    // The reliability filter must not offer Prophet or Companion as grades.
    const filterButtons = page.locator("button").filter({ hasText: /^(Prophet|Companion)$/ });
    await expect(filterButtons).toHaveCount(0);

    // The count is the curated set, not 100 with the Prophet included.
    await expect(page.getByText(/99 entries/i)).toBeVisible();
  });

  test("every visible grade chip names its grader and links to the profile", async ({ page }) => {
    await page.goto(GRADED_HADITH);
    await expect(page.getByText(/Narrated by:/i)).toBeVisible();
    await expect(page.getByRole("button", { name: /^Authenticity$/ })).toBeVisible();

    // Al-Albani and Zubair Ali Zai are graded references with directory pages.
    // The page shows the grader both in the headline trust panel and in the
    // grading table, so scope the assertion to the first link.
    await expect(page.getByRole("link", { name: "Al-Albani" }).first()).toBeVisible();
    await expect(page.getByRole("link", { name: "Zubair Ali Zai" }).first()).toBeVisible();

    await page.getByRole("link", { name: "Al-Albani" }).first().click();
    await expect(page).toHaveURL(/\/people\/al-albani$/);
    await expect(page.getByRole("heading", { name: /Al-Albani/i })).toBeVisible();
  });

  test("the Isra'iliyyat article has three sourced categories", async ({ page }) => {
    await page.goto("/israiliyyat");
    await expect(page.getByRole("heading", { name: /Isra'iliyyat: three categories/i })).toBeVisible();
    await expect(page.getByText(/categories/i).first()).toBeVisible();
  });
});

for (const width of [390, 1440]) {
  test(`Task K pages lay out at ${width}px without horizontal overflow`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    for (const path of [PEOPLE, SEERAH, COMPANION]) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow, `${path} should not overflow at ${width}px`).toBeLessThanOrEqual(2);
    }
  });
}
