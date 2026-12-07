import { test, expect, type Page } from "@playwright/test";
import {
  guardAiResponse,
  stripPersonaEcho,
  stripRawLatex,
  stripScriptureArabic,
  verifyQuote,
  type AiQuote,
} from "../artifacts/api-server/src/lib/ai-safety";

/**
 * Task D — AI safety and sharh rules.
 *
 * The pure checks lock the output filter; the route-fixture checks lock the
 * hadith UI contract (request-only loading, database quotes, sourced-only fiqh,
 * one disclaimer). Direct API checks prove the backend refuses to invent fiqh.
 */

test.use({ serviceWorkers: "block" });
test.describe.configure({ retries: 1, timeout: 90_000 });

const DISCLAIMER =
  "AI-assisted answer. Not a fatwa. Verify with the cited sources.";

const CANONICAL: AiQuote = {
  kind: "hadith",
  key: "bukhari:1",
  arabicText: "إِنَّمَا الأَعْمَالُ بِالنِّيَّاتِ",
  translation: "Actions are judged by intentions.",
  source: "Sahih al-Bukhari",
  url: "/hadith/bukhari/1",
};

test.describe("Task D — output filter", () => {
  test("removes a leaked persona block", () => {
    const leaked = [
      "You are an expert Islamic scholar and educator with comprehensive knowledge of:",
      "- The Holy Quran",
      "Guidelines for your responses:",
      "1. Always cite sources",
      "",
      "The narration teaches sincerity.",
    ].join("\n");

    const result = stripPersonaEcho(leaked);
    expect(result.changed).toBe(true);
    expect(result.text).toBe("The narration teaches sincerity.");
    expect(result.text).not.toMatch(/You are an expert/i);
  });

  test("removes raw LaTeX delimiters and commands", () => {
    const result = stripRawLatex(
      "Inline \\(x^2\\) and display \\[y = \\frac{1}{2}\\] plus $$z$$.",
    );
    expect(result.changed).toBe(true);
    expect(result.text).not.toMatch(/\\[()[\]]|\$\$|\$/);
    expect(result.text).not.toMatch(/\\frac/);
    expect(result.text).toContain("x^2");
    expect(result.text).toContain("1/2");
  });

  test("drops verse-length Arabic but keeps a one-word term", () => {
    const result = stripScriptureArabic(
      "The verse إِنَّمَا الأَعْمَالُ بِالنِّيَّاتِ is central. The term تقوى is a gloss.",
    );
    expect(result.changed).toBe(true);
    expect(result.text).not.toContain("إِنَّمَا الأَعْمَالُ");
    expect(result.text).toContain("تقوى");
    expect(result.text).toContain("[Arabic text removed");
  });

  test("a tampered verse is rejected and replaced with the database text", () => {
    const tampered: AiQuote = {
      ...CANONICAL,
      translation: "Actions are judged by wealth.",
    };
    const result = verifyQuote(tampered, CANONICAL);
    expect(result.ok).toBe(false);
    expect(result.mismatches).toContain("translation");
    expect(result.quote.translation).toBe(CANONICAL.translation);
  });

  test("guard combines every rule and reports what changed", () => {
    const result = guardAiResponse(
      [
        "You are Al-Muhandis, a careful Islamic study assistant.",
        "",
        "## Meaning",
        "The verse إِنَّمَا الأَعْمَالُ بِالنِّيَّاتِ is central.",
        "Use \\(x\\) here.",
        'A long quote: "Actions are judged by intentions and every person will have what he intended, so let every one of you be sincere."',
      ].join("\n"),
    );

    expect(result.checks.personaRemoved).toBe(true);
    expect(result.checks.scriptureRemoved).toBe(true);
    expect(result.checks.latexRemoved).toBe(true);
    expect(result.checks.longQuotesRemoved).toBe(true);
    expect(result.text).not.toMatch(/You are Al-Muhandis/i);
    expect(result.text).not.toContain("إِنَّمَا الأَعْمَالُ");
    expect(result.text).not.toMatch(/\\[()]/);
  });
});

const HADITH_FIXTURE = {
  id: "1",
  hadithNumber: "1",
  arabicText: CANONICAL.arabicText,
  translation: CANONICAL.translation,
  narrator: "Umar ibn al-Khattab",
  grade: "Sahih",
  collectionId: "bukhari",
  collectionName: "Sahih al-Bukhari",
  topics: [],
  isnadChain: {
    narrators: [],
    overallGrade: "Sahih",
    defects: [],
    isnadPresent: true,
    chainCompanionOnly: false,
    isnadText: "حدثنا الحميدي",
  },
};

async function mockHadith(page: Page, overrides: Partial<typeof HADITH_FIXTURE> = {}) {
  await page.route(
    (url) => decodeURIComponent(url.pathname).endsWith("/api/hadith/bukhari:1"),
    async (route) => {
      await route.fulfill({ json: { ...HADITH_FIXTURE, ...overrides } });
    },
  );
}

test.describe("Task D — hadith AI surfaces", () => {
  test("AI sharh loads only on request and renders a database quote", async ({ page }) => {
    await mockHadith(page);

    let sharhCalls = 0;
    await page.route(/\/api\/ai\/hadith-sharh\/1$/, async (route) => {
      sharhCalls += 1;
      await route.fulfill({
        json: {
          hadithId: 1,
          body: "## Meaning\n\nThis narration teaches **sincerity**.\n\nInline \\(x^2\\) and \\frac{1}{2}.",
          quote: CANONICAL,
          grade: "Sahih",
          weakGrade: false,
          source: "ai-generated",
          disclaimer: DISCLAIMER,
        },
      });
    });

    await page.goto("/hadith/bukhari/1");
    await expect(page.getByText("Actions are judged by intentions.").first()).toBeVisible();
    expect(sharhCalls).toBe(0);

    await page.getByRole("button", { name: /AI Sharh \(Explanation\)/ }).click();
    await expect(page.getByRole("heading", { name: "Meaning" })).toBeVisible();
    await expect(page.getByText("Sourced hadith · bukhari:1")).toBeVisible();
    await expect(
      page.getByText("Inserted from the database, not typed by the model."),
    ).toBeVisible();
    expect(sharhCalls).toBe(1);

    const text = await page.locator("main").innerText();
    expect(text).not.toMatch(/\\[()[\]]|\$\$|\\frac/);
    expect(text).not.toMatch(/You are an expert/i);
    expect(text).toContain("x^2");
    expect(text).toContain("1/2");
    await expect(page.getByText(DISCLAIMER, { exact: true })).toHaveCount(1);
  });

  test("a weak-grade sharh shows the grading caution and no ruling", async ({ page }) => {
    await mockHadith(page, { grade: "Da'if" });
    await page.route(/\/api\/ai\/hadith-sharh\/1$/, async (route) => {
      await route.fulfill({
        json: {
          hadithId: 1,
          body: "The chain is weak; the text is still explained here.",
          quote: CANONICAL,
          grade: "Da'if",
          weakGrade: true,
          source: "ai-generated",
          disclaimer: DISCLAIMER,
        },
      });
    });

    await page.goto("/hadith/bukhari/1");
    await page.getByRole("button", { name: /AI Sharh \(Explanation\)/ }).click();
    await expect(
      page.getByText(/graded weak, rejected, or fabricated/i).first(),
    ).toBeVisible();
  });

  test("fiqh is sourced-only and never calls the AI chat route", async ({ page }) => {
    await mockHadith(page, { id: "56", grade: "Da'if" });
    await page.route(/\/api\/ai\/hadith-fiqh\/56$/, async (route) => {
      await route.fulfill({
        json: {
          available: false,
          blocked: true,
          reason: "weak-grade",
          grade: "Da'if",
          message:
            "This narration is graded weak, rejected, or fabricated. Only its explanation and grading are shown; no legal ruling is derived from it.",
          disclaimer: DISCLAIMER,
        },
      });
    });

    let chatCalls = 0;
    page.on("request", (request) => {
      if (request.url().includes("/api/ai/chat")) chatCalls += 1;
    });

    await page.goto("/hadith/bukhari/1");
    await page.getByRole("button", { name: /AI Scholar/i }).click();
    await page.getByRole("button", { name: /Fiqh — sourced text only/i }).click();
    await expect(page.getByText(/graded weak, rejected, or fabricated/i)).toBeVisible();
    await expect(page.getByText(/Reason: weak or rejected grade/i)).toBeVisible();
    await expect(page.getByText(/^Fiqh Rulings$/)).toHaveCount(0);
    expect(chatCalls).toBe(0);
  });

  test("Ask Scholar shows exactly one disclaimer bar", async ({ page }) => {
    await page.goto("/ask-scholar");
    await expect(page.getByText(DISCLAIMER, { exact: true })).toHaveCount(1);
  });
});

test.describe("Task D — backend contract", () => {
  test("published sharh is returned before any AI generation", async ({ request }) => {
    const response = await request.get("/api/ai/hadith-sharh/1");
    expect(response.ok()).toBe(true);
    const payload = (await response.json()) as {
      source: string;
      published: boolean;
      body: string;
      quote: AiQuote;
      disclaimer: string;
    };
    expect(payload.source).toBe("database");
    expect(payload.published).toBe(true);
    expect(payload.body).toContain("foundational principles");
    expect(payload.quote.key).toBe("nawawi-40:1");
    expect(payload.disclaimer).toBe(DISCLAIMER);
  });

  test("fiqh is unavailable without a sourced text and blocked for a weak hadith", async ({
    request,
  }) => {
    const authentic = await request.get("/api/ai/hadith-fiqh/1");
    expect(authentic.ok()).toBe(true);
    const authenticBody = (await authentic.json()) as {
      available: boolean;
      blocked: boolean;
      reason: string;
    };
    expect(authenticBody.available).toBe(false);
    expect(authenticBody.blocked).toBe(false);
    expect(authenticBody.reason).toBe("no-sourced-fiqh-text");

    const weak = await request.get("/api/ai/hadith-fiqh/56");
    expect(weak.ok()).toBe(true);
    const weakBody = (await weak.json()) as {
      available: boolean;
      blocked: boolean;
      reason: string;
      message: string;
    };
    expect(weakBody.available).toBe(false);
    expect(weakBody.blocked).toBe(true);
    expect(weakBody.reason).toBe("weak-grade");
    expect(weakBody.message).toMatch(/no legal ruling/i);
  });
});
