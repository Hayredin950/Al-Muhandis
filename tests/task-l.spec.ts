import { test, expect } from "@playwright/test";

/**
 * Task L — lifespans, places and meeting analysis.
 *
 * Local run:
 *   PLAYWRIGHT_BASE_URL=http://127.0.0.1:4173 pnpm test:e2e tests/task-l.spec.ts
 */

const TIMELINE = "/timeline";
const MAP = "/map";
const CHAINS = "/hadith/bukhari/1/chains";

// The local Neon connection is intermittent; retry rather than fail the suite.
test.describe.configure({ retries: 2, timeout: 90_000 });

test.describe("Task L — meeting engine", () => {
  test("the API returns a sourced window for Abu Hurayra from the Prophet ﷺ", async ({ request }) => {
    const response = await request.get("/api/people/meeting?student=abu-huraira&teacher=prophet");
    expect(response.ok()).toBeTruthy();
    const data = await response.json();

    expect(data.verdict).toBe("possible");
    expect(data.window).toMatchObject({ fromAH: 7, toAH: 11, fromCE: 628, toCE: 632 });
    expect(data.student.conversionAH).toBe(7);
    expect(data.earliestHearingAge.value).toBe(5);
    expect(data.sources.join(" ")).toMatch(/al-Isaba|Siyar/);
    expect(data.advisory).toMatch(/never changes a hadith's grade/i);
  });

  test("the API keeps an attested link attested and an impossible link impossible", async ({ request }) => {
    const attested = await request.get(
      "/api/people/meeting?student=alqama-ibn-waqqas&teacher=umar-ibn-khattab",
    );
    expect((await attested.json()).verdict).toBe("attested");

    const impossible = await request.get(
      "/api/people/meeting?student=bukhari&teacher=malik-ibn-anas",
    );
    const body = await impossible.json();
    expect(body.verdict).toBe("impossible");
    expect(body.window).toBeNull();
  });

  test("missing dates return insufficient data, never a guessed verdict", async ({ request }) => {
    const response = await request.get("/api/people/meeting?student=abu-huraira&teacher=abu-hanifa");
    const body = await response.json();
    expect(["insufficient", "impossible"]).toContain(body.verdict);
    if (body.verdict === "insufficient") {
      expect(body.positions.provenMeeting).toMatch(/Missing dates|No verdict/i);
    }
  });

  test("the earliest hearing age is configurable and never below one year", async ({ request }) => {
    const low = await request.get(
      "/api/people/meeting?student=abu-huraira&teacher=prophet&minAge=1",
    );
    expect((await low.json()).earliestHearingAge.value).toBe(1);

    const clamped = await request.get(
      "/api/people/meeting?student=abu-huraira&teacher=prophet&minAge=99",
    );
    expect((await clamped.json()).earliestHearingAge.value).toBe(5);
  });
});

test.describe("Task L — timeline and map", () => {
  test("timeline shows the overlap card, verdict and the age control", async ({ page }) => {
    await page.goto(TIMELINE);
    await expect(page.getByRole("heading", { name: /^Timeline$/ })).toBeVisible();
    await expect(page.getByRole("heading", { name: /Two-person overlap/i })).toBeVisible();
    await expect(page.getByLabel(/Earliest hearing age/i)).toBeVisible();
    await expect(page.getByText(/contemporaneity and proven-meeting positions/i)).toBeVisible();

    // The default pair is the disputed Hasan al-Basri ← Abu Hurayra link.
    await expect(page.getByText(/^Disputed$/).first()).toBeVisible();
    await expect(page.getByText(/Scholarly disagreement/i)).toBeVisible();
  });

  test("timeline recalculates a Companion window against the Prophet ﷺ", async ({ page }) => {
    await page.goto(TIMELINE);
    await page.getByLabel("Student").selectOption("abu-huraira");
    await page.getByLabel("Teacher").selectOption("prophet");
    await page.getByRole("button", { name: /Analyse/i }).click();

    await expect(page.getByText(/Possible meeting/i).first()).toBeVisible();
    await expect(page.getByText(/7–11 AH/).first()).toBeVisible();
    await expect(page.getByText(/accepted Islam in 7 AH/i).first()).toBeVisible();
  });

  test("map draws the gazetteer and one person's recorded places", async ({ page }) => {
    await page.goto(MAP);
    await expect(page.getByRole("heading", { name: /^Map$/ })).toBeVisible();
    await expect(page.getByRole("img", { name: /Map of places/i })).toBeVisible();
    await expect(page.getByText(/Makkah/).first()).toBeVisible();
    await expect(page.getByText(/Madinah/).first()).toBeVisible();
    await expect(page.getByText(/recorded places/i)).toBeVisible();
  });
});

test.describe("Task L — chain evidence", () => {
  test("each chain link carries an evidence tier and two lifespan bars", async ({ page }) => {
    await page.goto(CHAINS);
    await expect(page.getByRole("heading", { name: /Chain graph/i })).toBeVisible();
    await expect(page.getByRole("heading", { name: /Chain evidence/i })).toBeVisible();

    // Evidence summary chips are computed from the edges.
    await expect(page.getByText(/\d+ (attested|listed|likely|possible|impossible|disputed|insufficient)/).first()).toBeVisible();

    // Open the first link and verify both lifespan rows and the source panel.
    const first = page.locator("details").first();
    await first.locator("summary").click();
    await expect(first.getByText(/AH/).first()).toBeVisible();
    await expect(first.getByText(/Confidence:|No hearing wording|Lifespan overlap|missing/i).first()).toBeVisible();
  });

  test("the chain root banner names the Messenger ﷺ and links the Seerah", async ({ page }) => {
    await page.goto(CHAINS);
    await expect(page.getByText("Messenger of Allah ﷺ").first()).toBeVisible();
    await expect(page.getByText(/Companions? narrate from him in this graph/i)).toBeVisible();
    const seerah = page.getByRole("link", { name: /Seerah/i }).first();
    await expect(seerah).toBeVisible();
  });
});

for (const width of [390, 1440]) {
  test(`Task L pages lay out at ${width}px without horizontal overflow`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    for (const path of [TIMELINE, MAP]) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow, `${path} should not overflow at ${width}px`).toBeLessThanOrEqual(2);
    }
  });
}
