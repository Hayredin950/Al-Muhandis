import { test, expect } from "@playwright/test";

/**
 * Task O — closing the remaining public caveats.
 *
 * These checks are deliberately signup-free: every surface below is reachable
 * signed out, so the suite does not depend on Clerk's Turnstile bot check.
 * Auth-only mutations are covered separately by their server-side 401/403
 * assertions (see task-g/task-h).
 */

test.use({ serviceWorkers: "block" });
test.describe.configure({ retries: 1, timeout: 90_000 });

test.describe("Task O — licensing and maintenance surfaces", () => {
  test("the map is a shipped schematic with no third-party tile dependency", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto("/map");

    await expect(page.getByRole("heading", { name: "Map", exact: true })).toBeVisible();
    await expect(page.getByText(/no third-party map tiles/i)).toBeVisible();
    await expect(page.getByText(/MapLibre view is planned/i)).toHaveCount(0);
    await expect(page.getByText(/schematic is the shipped map/i)).toBeVisible();
  });

  test("the sources page records the public-domain biographical works", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto("/sources");

    await expect(page.getByRole("heading", { name: /Sources & Credits/i })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Biographical works" })).toBeVisible();
    await expect(page.getByText(/al-Iṣāba/).first()).toBeVisible();
    await expect(page.getByText(/Usd al-Ghāba/).first()).toBeVisible();
    await expect(page.getByText(/al-Istīʿāb/).first()).toBeVisible();
    await expect(page.getByText(/public domain/i).first()).toBeVisible();
    await expect(page.getByText(/no page images/i).first()).toBeVisible();
  });

  test("the RAG column is the 768-d halfvec the provider now requests", async ({
    request,
  }) => {
    const response = await request.get("/api/rag/backfill/status");
    expect(response.ok()).toBeTruthy();
    const body = (await response.json()) as {
      column: { type: string; dimension: number | null };
      chunks: number;
      embeddings: number;
      remaining: number;
    };
    expect(body.column.type).toBe("halfvec(768)");
    expect(body.column.dimension).toBe(768);
    expect(body.chunks).toBeGreaterThan(0);
  });

  test("the backfill endpoint rejects an unauthenticated caller", async ({ request }) => {
    const response = await request.post("/api/rag/backfill", {
      data: { limit: 1 },
    });
    expect(response.status()).toBe(401);
  });

  test("the shipped stylesheet hides Clerk's dev footer badge, not the signup link", async ({
    request,
  }) => {
    const html = await (await request.get("/")).text();
    const hrefs = [...html.matchAll(/<link[^>]+rel="stylesheet"[^>]+href="([^"]+)"/g)].map(
      (match) => match[1]!,
    );
    let css = "";
    for (const href of hrefs) {
      const response = await request.get(href);
      if (response.ok()) css += await response.text();
    }
    expect(css).toContain("data-clerk-dev-mode-notice");
    expect(css).toContain("cl-footerItem:has");
  });

  test("signed-out browsing reaches the public reader without a signup wall", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 1000 });
    await page.goto("/mushaf/page/1");
    await expect(page.getByTestId("mushaf-sheet-1")).toBeVisible({ timeout: 60_000 });
    await expect(page).not.toHaveURL(/sign-up/);
  });
});
