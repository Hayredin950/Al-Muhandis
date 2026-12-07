import { test, expect, type APIRequestContext } from "@playwright/test";

/**
 * Task E — narrator and hadith linkage.
 *
 * Acceptance:
 *  - Isa ibn Maymun lists none of Abu Musa al-Ash'ari's hadith.
 *  - Both profiles show non-equal counts that match their lists.
 *  - The explorer, profile and hadith list read the same count.
 *  - A shared kunya ("Abu Musa") is disambiguated in the UI.
 *
 * The two men really do share the kunya in the curated data, which is exactly
 * the false-merge case the audit reported.
 */

test.use({ serviceWorkers: "block" });
test.describe.configure({ retries: 2, timeout: 180_000 });

const ABU_MUSA = "abu-musa-ashari";
const ISA = "isa-ibn-maymun";

interface NarratorRow {
  id: string;
  name: string;
  kunya?: string;
  hadithCount: number;
  kunyaSharedWith?: Array<{ id: string; name: string; diedAH: number | null }>;
}

async function getProfile(request: APIRequestContext, id: string): Promise<NarratorRow> {
  const response = await request.get(`/api/narrators/${id}`);
  expect(response.ok(), `profile ${id}`).toBeTruthy();
  return (await response.json()) as NarratorRow;
}

/** Walk every page so the set is the full list, not only the first page. */
async function allHadithIds(request: APIRequestContext, id: string): Promise<Set<string>> {
  const ids = new Set<string>();
  for (let page = 1; page <= 40; page += 1) {
    const response = await request.get(
      `/api/narrators/${id}/hadiths?limit=50&page=${page}`,
    );
    expect(response.ok(), `hadiths ${id} page ${page}`).toBeTruthy();
    const payload = (await response.json()) as {
      total: number;
      hadiths: Array<{ id: string }>;
    };
    for (const hadith of payload.hadiths) ids.add(hadith.id);
    if (payload.hadiths.length === 0 || ids.size >= payload.total) break;
  }
  return ids;
}

test.describe("Task E — narrator linkage API", () => {
  test("Isa ibn Maymun and Abu Musa al-Ash'ari have disjoint hadith lists", async ({
    request,
  }) => {
    const [isaIds, abuIds] = await Promise.all([
      allHadithIds(request, ISA),
      allHadithIds(request, ABU_MUSA),
    ]);

    expect(isaIds.size).toBeGreaterThan(0);
    expect(abuIds.size).toBeGreaterThan(0);
    expect(isaIds.size).not.toBe(abuIds.size);

    const overlap = [...isaIds].filter((id) => abuIds.has(id));
    expect(overlap, "Isa's list must not contain any of Abu Musa's hadith").toEqual([]);
  });

  test("explorer, profile and list counts agree for both narrators", async ({ request }) => {
    const explorerResponse = await request.get("/api/narrators");
    expect(explorerResponse.ok()).toBeTruthy();
    const explorer = (await explorerResponse.json()) as { narrators: NarratorRow[] };
    const byId = new Map(explorer.narrators.map((row) => [row.id, row]));

    for (const id of [ABU_MUSA, ISA]) {
      const profile = await getProfile(request, id);
      const listResponse = await request.get(
        `/api/narrators/${id}/hadiths?limit=5&page=1`,
      );
      expect(listResponse.ok()).toBeTruthy();
      const list = (await listResponse.json()) as { total: number; totalAll: number };

      const explorerCount = byId.get(id)?.hadithCount;
      expect(explorerCount, `explorer entry ${id}`).toBeDefined();
      expect(profile.hadithCount, `profile ${id}`).toBe(explorerCount);
      expect(list.total, `list total ${id}`).toBe(profile.hadithCount);
      expect(list.totalAll, `list totalAll ${id}`).toBe(profile.hadithCount);
    }

    const isa = await getProfile(request, ISA);
    const abu = await getProfile(request, ABU_MUSA);
    expect(isa.hadithCount).not.toBe(abu.hadithCount);
  });

  test("the shared kunya is returned as a disambiguation, not an identity", async ({
    request,
  }) => {
    const [isa, abu] = await Promise.all([
      getProfile(request, ISA),
      getProfile(request, ABU_MUSA),
    ]);

    expect(isa.kunya).toBe("Abu Musa");
    expect(abu.kunya).toBe("Abu Musa");
    expect(isa.name).not.toBe(abu.name);

    expect(isa.kunyaSharedWith?.map((row) => row.id)).toContain(ABU_MUSA);
    expect(abu.kunyaSharedWith?.map((row) => row.id)).toContain(ISA);
  });
});

test.describe("Task E — narrator linkage UI", () => {
  test("both profiles explain the shared kunya and link to each other", async ({ page }) => {
    await page.goto(`/narrators/${ISA}`);
    const isaNote = page.getByTestId("kunya-shared");
    await expect(isaNote).toBeVisible();
    await expect(isaNote).toContainText(/Shared kunya — not an identifier/i);
    await expect(isaNote).toContainText("Abu Musa al-Ash'ari");

    await isaNote.getByRole("link", { name: /Abu Musa al-Ash'ari/ }).click();
    await expect(page).toHaveURL(new RegExp(`/narrators/${ABU_MUSA}$`));

    const abuNote = page.getByTestId("kunya-shared");
    await expect(abuNote).toBeVisible();
    await expect(abuNote).toContainText(/Shared kunya — not an identifier/i);
    await expect(abuNote).toContainText("Isa ibn Maymun");
  });

  test("the profile header and the hadith list show the same count", async ({ page }) => {
    await page.goto(`/narrators/${ISA}`);

    const header = page.getByTestId("linked-records");
    await expect(header).toBeVisible();
    const headerCount = (await header.innerText()).replace(/[^0-9]/g, "");
    expect(headerCount.length).toBeGreaterThan(0);

    await expect(page.getByTestId("hadiths-linked")).toContainText(
      `${Number(headerCount).toLocaleString()} linked`,
    );
    await expect(page.getByTestId("hadiths-note")).toContainText(
      `${Number(headerCount).toLocaleString()} record`,
    );
  });

  test("the explorer marks a shared kunya and reuses the profile count", async ({ page }) => {
    await page.goto("/narrators");
    const search = page.getByPlaceholder(/Search by name, kunya/i);
    await search.fill("Isa ibn Maymun");

    const card = page.getByRole("link", { name: /Isa ibn Maymun al-Ansari al-Madani/ });
    await expect(card).toBeVisible();
    await expect(card).toContainText("Kunya: Abu Musa");
    await expect(card).toContainText("shared");

    const cardCount = (await card.innerText()).match(/([\d,]+)\s+records/)?.[1] ?? "";
    expect(cardCount.length).toBeGreaterThan(0);

    const profileResponse = await page.request.get(`/api/narrators/${ISA}`);
    const profile = (await profileResponse.json()) as NarratorRow;
    expect(cardCount).toBe(profile.hadithCount.toLocaleString());
  });
});
