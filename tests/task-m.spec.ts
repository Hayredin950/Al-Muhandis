import { test, expect, type APIRequestContext } from "@playwright/test";

/**
 * Task M — one navigation system, URL-driven search, the People hub and
 * ID-only narrator counts.
 *
 * Local run:
 *   PLAYWRIGHT_BASE_URL=http://127.0.0.1:4173 pnpm test:e2e tests/task-m.spec.ts
 */

const GOLDEN_QUERY = "Seven whom Allah will shade in His shade";
const GOLDEN_HREF = `/search?q=${encodeURIComponent(GOLDEN_QUERY)}&scope=hadith`;

interface PeopleTier {
  key: string;
  label: string;
  count: number;
  people: unknown[];
}

interface PeoplePayload {
  tiers: PeopleTier[];
  total: number;
  uniqueTotal?: number;
  companionGroups: Array<{ key: string; label: string }>;
  successorGroups?: Array<{ key: string; label: string }>;
}

interface NarratorPayload {
  id: string;
  name: string;
  hadithCount: number;
  countBasis: string;
  verifiedChainLinks: number;
  hadithCountBreakdown: { total: number; graph: number };
  kunyaSharedWith?: Array<{ id: string; name: string }>;
}

async function fetchJson<T>(request: APIRequestContext, url: string): Promise<T> {
  const response = await request.get(url);
  expect(response.ok(), url).toBeTruthy();
  return (await response.json()) as T;
}

test.use({ serviceWorkers: "block" });
test.describe.configure({ retries: 2, timeout: 120_000 });

test.describe("Task M — one navigation system", () => {
  test("the desktop shell is one seven-item rail with a single active highlight", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");

    const rail = page.getByRole("navigation", { name: "Primary", exact: true });
    await expect(rail).toBeVisible();
    for (const label of ["Home", "Quran", "Hadith", "People", "Seerah", "Library", "Me"]) {
      await expect(rail.getByRole("link", { name: label, exact: true })).toBeVisible();
    }
    // Seven destinations, no second accordion sidebar.
    await expect(rail.locator("a[data-nav-root]")).toHaveCount(7);
    await expect(page.getByRole("navigation", { name: "Main navigation" })).toHaveCount(0);
    for (const group of ["READ", "STUDY", "DISCOVER", "PERSONAL", "SYSTEM"]) {
      await expect(rail.getByText(group, { exact: true })).toHaveCount(0);
    }

    // Every destination keeps its sub-pages inside the same rail.
    await rail.getByRole("button", { name: "Expand Quran" }).click();
    await expect(rail.getByRole("link", { name: "Mushaf", exact: true })).toBeVisible();
    await expect(rail.getByRole("link", { name: "Surahs", exact: true })).toBeVisible();
    await rail.getByRole("button", { name: "Collapse Quran" }).click();

    // The logo and Home appear once.
    await expect(page.locator('img[alt="Al-Muhandis"]:visible')).toHaveCount(1);
    await expect(page.getByRole("link", { name: "Home", exact: true })).toHaveCount(1);

    // Exactly one rail item is highlighted.
    const active = await rail.evaluate((node) =>
      [...node.querySelectorAll("div")].filter((el) =>
        el.className.includes("bg-primary/15"),
      ).length,
    );
    expect(active).toBe(1);

    // Navigation actually routes.
    await rail.getByRole("link", { name: "People", exact: true }).click();
    await expect(page).toHaveURL(/\/people$/);
  });

  test("the active section's sub-items are open by default", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const rail = page.getByRole("navigation", { name: "Primary", exact: true });

    await page.goto("/quran");
    await expect(rail.getByRole("link", { name: "Mushaf", exact: true })).toBeVisible();
    // The user can still close it; the choice holds until they navigate away.
    await rail.getByRole("button", { name: "Collapse Quran" }).click();
    await expect(rail.getByRole("link", { name: "Mushaf", exact: true })).toBeHidden();

    await page.goto("/hadith");
    await expect(rail.getByRole("link", { name: "Browse", exact: true })).toBeVisible();
    await expect(rail.getByRole("link", { name: "Collections", exact: true })).toBeVisible();
  });

  test("phones use five bottom tabs and no rail", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");

    await expect(page.getByRole("navigation", { name: "Primary", exact: true })).toBeHidden();
    const tabs = page.getByRole("navigation", { name: "Primary mobile" });
    await expect(tabs).toBeVisible();
    for (const label of ["Quran", "Hadith", "People", "Me"]) {
      await expect(tabs.getByRole("link", { name: label, exact: true })).toBeVisible();
    }
    await expect(tabs.getByRole("button", { name: "Search", exact: true })).toBeVisible();
    await expect(tabs.getByRole("link")).toHaveCount(4);

    await tabs.getByRole("link", { name: "People", exact: true }).click();
    await expect(page).toHaveURL(/\/people$/);
  });

  test("contextual panels appear only on Quran and Hadith pages", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });

    await page.goto("/quran");
    await expect(page.getByRole("button", { name: "Open Quran index" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Open hadith collections" })).toHaveCount(0);

    await page.goto("/hadith");
    await expect(page.getByRole("button", { name: "Open hadith collections" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Open Quran index" })).toHaveCount(0);

    await page.goto("/settings");
    await expect(page.getByRole("button", { name: "Open Quran index" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Open hadith collections" })).toHaveCount(0);
  });

  test("/narrators redirects to the People narrator tab", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/narrators");
    await expect(page).toHaveURL(/\/people\/narrators$/);

    await expect(page.getByRole("button", { name: /Narrators\s*\(99\)/ })).toBeVisible({
      timeout: 30_000,
    });
    // The list length equals the tab count.
    await expect(page.locator('main a[href^="/narrators/"]')).toHaveCount(99, {
      timeout: 30_000,
    });
  });
});

test.describe("Task M — URL-driven search", () => {
  test("the page has no input of its own; the header mirrors the URL", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/search?q=mercy&scope=hadith");

    const searchPage = page.getByTestId("search-page");
    await expect(searchPage).toBeVisible();
    await expect(searchPage.locator("input")).toHaveCount(0);

    const headerInput = page.getByTestId("global-search-input").first();
    await expect(headerInput).toBeVisible();
    await expect(headerInput).toHaveValue("mercy");
    await expect(page.getByTestId("global-search").first()).toHaveAttribute(
      "data-scope",
      "hadith",
    );
    await expect(page.getByTestId("search-current-query")).toContainText("mercy");
    await expect(searchPage.getByText("Scope: hadith")).toBeVisible();
  });

  test("the page shows a loading skeleton, never a blank pane", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    // Fulfil the search from a fixture so the test exercises the loading state
    // and never depends on a live database query.
    await page.route(/\/api\/search\?/, async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 1500));
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          query: "mercy",
          total: 1,
          method: "fixture",
          ayahs: [],
          hadiths: [],
          emptyReason: null,
          suggestions: [],
        }),
      });
    });

    await page.goto("/search?q=mercy&scope=hadith");
    await expect(page.getByTestId("search-loading")).toBeVisible({ timeout: 10_000 });
    await expect(page.getByTestId("search-loading")).toHaveCount(0, { timeout: 45_000 });
    await expect(page.getByText(/relevant results? for/i)).toBeVisible({ timeout: 45_000 });
  });

  test("golden query returns Bukhari 660 and Muslim 2379 in the top three", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(GOLDEN_HREF);

    const hadithSection = page.locator("section").filter({ hasText: /Hadith \(/ }).first();
    await expect(hadithSection).toBeVisible({ timeout: 60_000 });

    const hrefs = await hadithSection
      .locator("a")
      .evaluateAll((nodes) => nodes.map((node) => node.getAttribute("href") ?? ""));

    const bukhari = hrefs.findIndex((href) => href.includes("/hadith/bukhari/660"));
    const muslim = hrefs.findIndex((href) => href.includes("/hadith/muslim/2379"));

    expect(bukhari, "Sahih al-Bukhari 660 in the top three").toBeGreaterThanOrEqual(0);
    expect(bukhari, "Sahih al-Bukhari 660 in the top three").toBeLessThan(3);
    expect(muslim, "Sahih Muslim 2379 in the top three").toBeGreaterThanOrEqual(0);
    expect(muslim, "Sahih Muslim 2379 in the top three").toBeLessThan(3);

    // Verified numbering is visible, not just an inferred title.
    await expect(hadithSection.getByText("Sahih al-Bukhari", { exact: true }).first()).toBeVisible();
    await expect(hadithSection.getByText("#660", { exact: true }).first()).toBeVisible();
    await expect(hadithSection.getByText("Sahih Muslim", { exact: true }).first()).toBeVisible();
    await expect(hadithSection.getByText("#2379", { exact: true }).first()).toBeVisible();
  });

  test("a miss shows 'No strong match' with suggestions, never a blank pane", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/search?q=qwxzptlk&scope=all");

    await expect(page.getByText(/No strong match for/i)).toBeVisible({ timeout: 60_000 });
    await expect(page.getByRole("button", { name: "patience", exact: true })).toBeVisible();
  });
});

test.describe("Task M — People hub", () => {
  test("tab counts equal the real list lengths", async ({ page, request }) => {
    const people = await fetchJson<PeoplePayload>(request, "/api/people");

    for (const tier of people.tiers) {
      expect(tier.count, `${tier.key} count`).toBe(tier.people.length);
    }
    const narrators = people.tiers.find((tier) => tier.key === "narrator");
    expect(narrators?.count).toBe(99);
    expect(narrators?.people.length).toBe(99);

    // "The Seven Jurists of Madinah" is a Successor group, not a Companion one.
    expect(people.successorGroups?.map((group) => group.label)).toContain(
      "The Seven Jurists of Madinah",
    );
    expect(people.companionGroups.map((group) => group.label)).not.toContain(
      "The Seven Jurists of Madinah",
    );

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/people");
    for (const [label, count] of [
      ["Companions", 22],
      ["Successors", 33],
      ["Critics", 7],
      ["Narrators", 99],
    ] as const) {
      await expect(
        page.getByRole("button", {
          name: new RegExp(`^${label}\\s*\\(${count}\\)`),
        }),
      ).toBeVisible({ timeout: 30_000 });
    }
  });

  test("each card shows one tier chip and no repeated role word", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/people");
    const cards = page.locator('main a[href^="/narrators/"]');
    await expect(cards.first()).toBeVisible({ timeout: 30_000 });

    const chipSets = await cards.evaluateAll((nodes) =>
      nodes.slice(0, 8).map((node) =>
        [...node.querySelectorAll("span.rounded-full")].map((chip) =>
          (chip.textContent ?? "").trim().toLowerCase(),
        ),
      ),
    );
    for (const chips of chipSets) {
      expect(chips.length).toBeGreaterThan(0);
      expect(new Set(chips).size, `duplicate chip in ${JSON.stringify(chips)}`).toBe(chips.length);
      expect(chips).not.toContain("narrator");
    }
  });

  test("the Successors tab lists the Seven Jurists group", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/people");
    await page.getByRole("button", { name: /^Successors\s*\(33\)/ }).click();
    await expect(page.getByText("Successor groups")).toBeVisible();
    await expect(page.getByText("The Seven Jurists of Madinah")).toBeVisible();
    await expect(page.getByText("Companion groups")).toHaveCount(0);
  });
});

test.describe("Task M — ID-only counts and chain resolution", () => {
  test("a narrator's headline count comes from the chain-graph ID only", async ({
    page,
    request,
  }) => {
    const narrator = await fetchJson<NarratorPayload>(request, "/api/narrators/abu-bakr");
    expect(narrator.countBasis).toBe("chain-id");
    expect(narrator.hadithCount).toBe(narrator.verifiedChainLinks);
    expect(narrator.hadithCount).toBe(narrator.hadithCountBreakdown.graph);
    expect(narrator.hadithCount).toBeLessThanOrEqual(narrator.hadithCountBreakdown.total);

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/narrators/abu-bakr");
    await expect(page.getByTestId("linked-records")).toHaveText(
      narrator.hadithCount.toLocaleString(),
      { timeout: 30_000 },
    );
    await expect(page.getByText("Chain-ID linked", { exact: true })).toBeVisible();
    await expect(page.getByText(/never added to it/i)).toBeVisible();
    await expect(page.getByTestId("kunya-shared")).toContainText(/not an identifier/i);
  });

  test("the Messenger ﷺ is a root banner and unresolved names are 'chain data only'", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/hadith/bukhari/660");

    await page.getByRole("button", { name: /Chain/ }).click();
    const banner = page.getByTestId("prophet-root-banner");
    await expect(banner).toBeVisible({ timeout: 60_000 });
    await expect(banner).toContainText(/not a narrator and never counted as one/i);

    // The Prophet appears once, as the banner, not as a numbered node.
    await expect(banner).toContainText("Messenger of Allah ﷺ");
    await expect(banner.getByText("Messenger of Allah ﷺ", { exact: false })).toHaveCount(1);
    // Ambiguous names get a candidate picker instead of a silent first match.
    await expect(page.getByTestId("chain-candidate-picker").first()).toBeVisible();
    // Unresolved nodes are labelled honestly.
    await expect(page.getByText("Chain data only").first()).toBeVisible();
    await expect(page.getByText("Unknown", { exact: true })).toHaveCount(0);

    const picker = page.getByTestId("chain-candidate-picker").first().locator("select");
    await picker.selectOption({ index: 1 });
    await expect(page.getByTestId("chain-candidate-picker").first()).toContainText(
      /This is a suggestion/i,
    );
  });

  test("honorifics are stripped from names in the chain data", async ({ request }) => {
    const hadith = await fetchJson<{
      isnadChain?: { isnadText?: string; narrators?: Array<{ rawName: string }> };
    }>(request, "/api/hadith/ibn-majah:1991");

    expect(hadith.isnadChain?.isnadText ?? "").toContain("رضي الله عنه");
    for (const narrator of hadith.isnadChain?.narrators ?? []) {
      expect(narrator.rawName).not.toContain("رضي الله عنه");
      expect(narrator.rawName.toLowerCase()).not.toContain("(ra)");
    }
    // A name introduced with أبي still resolves through the alias table.
    const names = (hadith.isnadChain?.narrators ?? []).map((narrator) => narrator.rawName);
    expect(names).toContain("Abu Bakr ibn Abi Shayba");
  });
});
