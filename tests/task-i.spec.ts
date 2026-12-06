import { test, expect } from "@playwright/test";

/**
 * Task I: narrator completeness, alias resolution, and the single linked count.
 *
 * Runs against whatever PLAYWRIGHT_BASE_URL points at. Locally:
 *   PLAYWRIGHT_BASE_URL=http://127.0.0.1:4173 pnpm test:e2e tests/task-i.spec.ts
 */

const ABU_HURAIRA = 4396;

/** The number printed in the profile header ("Linked records"). */
async function headerCount(page: import("@playwright/test").Page): Promise<number> {
  const text = await page.getByTestId("linked-records").innerText();
  return Number(text.replace(/[^0-9]/g, ""));
}

test.describe("narrator profiles", () => {
  test("three spellings of Abu Hurayra resolve to one narrator ID", async ({ request }) => {
    const spellings = ["Abu Hurairah (ra)", "Abu Huraira", "أبو هريرة"];
    const topIds: string[] = [];
    for (const spelling of spellings) {
      const response = await request.get(`/api/narrators?q=${encodeURIComponent(spelling)}`);
      expect(response.ok()).toBeTruthy();
      const body = await response.json();
      const ids: string[] = (body.narrators ?? []).map((n: { id: string }) => n.id);
      expect(ids, spelling).toContain("abu-huraira");
      topIds.push(body.narrators[0]?.id);
    }
    expect(new Set(topIds).size).toBe(1);
    expect(topIds[0]).toBe("abu-huraira");
  });

  test("header count, hadith section and list total are the same number", async ({ page }) => {
    await page.goto(`/narrators/${ABU_HURAIRA}`);
    await expect(page.getByRole("heading", { name: /Abu Huraira/i })).toBeVisible();

    const header = await headerCount(page);
    // The count must be the real corpus figure, not a placeholder.
    expect(header).toBeGreaterThanOrEqual(5000);

    const linked = await page.getByTestId("hadiths-linked").innerText();
    expect(Number(linked.replace(/[^0-9]/g, ""))).toBe(header);

    const note = await page.getByTestId("hadiths-note").innerText();
    expect(note).toContain(`${header.toLocaleString()} record`);
  });

  test("numeric corpus IDs all render real profiles", async ({ page }) => {
    for (const id of [5913, 4049, 4967, 4883]) {
      const response = await page.goto(`/narrators/${id}`);
      expect(response?.status(), `profile ${id}`).toBeLessThan(400);
      await expect(page.getByTestId("linked-records")).toBeVisible();
      const count = await headerCount(page);
      expect(count, `profile ${id} count`).toBeGreaterThan(0);
    }
  });

  test("teachers and students are sourced, linked people", async ({ page }) => {
    await page.goto(`/narrators/${ABU_HURAIRA}`);
    await expect(
      page.getByRole("heading", { name: /Teachers — who he heard from/i }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: /Students — who narrated from him/i }),
    ).toBeVisible();
    // Each recorded relation links to the person's own profile.
    const teacherLinks = page.locator('a[href^="/narrators/"]:has-text("teacher")');
    await expect(teacherLinks.first()).toBeVisible();
    expect(await teacherLinks.count()).toBeGreaterThan(0);
  });

  test("Nawawi 9 identifies Abu Hurayra and reaches his profile", async ({ page }) => {
    const response = await page.request.get("/api/hadith/nawawi-40:9");
    expect(response.ok()).toBeTruthy();
    const body = await response.json();
    const chain = body.isnadChain ?? {};
    expect(chain.isnadPresent).toBe(false);
    expect(chain.chainCompanionOnly).toBe(true);
    const names: string[] = (chain.narrators ?? []).map(
      (n: { entry?: { id?: string; name?: string }; rawName: string }) =>
        n.entry?.id ?? n.rawName,
    );
    expect(names).toContain("abu-huraira");

    await page.goto("/hadith/nawawi-40/9");
    await expect(page.getByText(/Abu Hurairah/i).first()).toBeVisible();
    await page.getByRole("button", { name: /^Chain \(Isnad\)$/ }).click();
    await expect(
      page.getByText(/Companion only; no chain in this collection/i).first(),
    ).toBeVisible();
  });

  for (const width of [390, 820, 1440]) {
    test(`lays out at ${width}px without horizontal overflow`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(`/narrators/${ABU_HURAIRA}`);
      await expect(page.getByTestId("linked-records")).toBeVisible();

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(2);

      if (width < 640) {
        // Mobile: tabbed sections and collapsed details.
        await expect(page.getByTestId("tab-profile")).toBeVisible();
        await expect(page.getByTestId("tab-network")).toBeVisible();
        await expect(page.getByTestId("tab-hadiths")).toBeVisible();
        await expect(page.getByTestId("details-toggle")).toBeVisible();

        await page.getByTestId("tab-hadiths").click();
        await expect(page.getByTestId("hadiths-note")).toBeVisible();
        await expect(page.getByTestId("tab-profile")).toBeVisible();
      } else {
        // Desktop: all sections on one page.
        await expect(page.getByTestId("hadiths-note")).toBeVisible();
      }
    });
  }
});
