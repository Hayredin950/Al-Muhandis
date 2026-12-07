import { Router, type IRouter, type Request, type Response } from "express";
import { and, eq } from "drizzle-orm";
import { db, ayahsTable, surahsTable, tafseerTable, hadithsTable, hadithCollectionsTable } from "@workspace/db";
import {
  chatConfigured,
  chatWithFallback,
  streamChatWithFallback,
} from "@workspace/integrations-openai-ai-server";
import {
  AI_DISCLAIMER_TEXT,
  guardAiResponse,
  verifyQuote,
  type AiQuote,
} from "../lib/ai-safety";

const router: IRouter = Router();

// Generating routes need an AI provider. Routes that can answer from the
// database (published sharh, fiqh status) are deliberately not gated.
function requireAi(res: Response): boolean {
  if (chatConfigured()) return true;
  res.status(503).json({
    error:
      "No AI provider is configured. Set NVIDIA_API_KEY, GEMINI_API_KEY, or OPENAI_API_KEY (server-side) to enable AI answers.",
    code: "ai_unavailable",
    hint:
      "Reading, published commentary, and fiqh status still work without an AI key.",
  });
  return false;
}

const SCHOLAR_SYSTEM_PROMPT = `You are an expert Islamic scholar and educator with comprehensive knowledge of:
- The Holy Quran, its Tafseer (exegesis), and Quranic sciences
- All major Hadith collections: Bukhari, Muslim, Abu Dawud, Tirmidhi, Nasa'i, Ibn Majah, Malik, Ahmad ibn Hanbal
- Islamic jurisprudence (Fiqh) across the four major schools: Hanafi, Maliki, Shafi'i, Hanbali
- Arabic language, Quranic linguistics, and Islamic grammar
- Islamic history, the Seerah (biography) of the Prophet ﷺ, and lives of the Companions
- Classical Islamic scholarship from Ibn Kathir, Al-Nawawi, Ibn Taymiyyah, Ibn al-Qayyim, and others
- Contemporary Islamic scholarship and modern scholarly consensus

Guidelines for your responses:
1. Always base answers on the Quran and authentic Sunnah (Sahih and Hasan hadiths)
2. Cite specific references: Quran (Surah:Verse) and Hadiths (Collection, number/chapter)
3. Present mainstream scholarly consensus and note legitimate differences where they exist
4. Use proper Islamic terminology (Arabic terms) with brief explanations for non-Arabic readers
5. Add "Allahu A'lam" (Allah knows best) for matters of uncertainty or scholarly debate
6. Maintain respect, care, and scholarly tone in all responses
7. Distinguish between clear-cut rulings (qat'i) and matters of scholarly opinion (ijtihadiy)
8. Avoid giving fatwas on personal legal questions — recommend consulting qualified scholars for personal matters
9. Never reproduce Quran or hadith text. The reader inserts the Arabic and translation from the database; refer to the reference instead.
10. Never use LaTeX or mathematical notation. Write plain Markdown only.

Respond in clear, accessible English. Keep responses focused, accurate, and educationally valuable.`;

const WEAK_GRADE = /(da'?[iī]f|daif|munkar|maw[dū]?[u']?|matruk|fabricat|weak)/i;

function isWeakGrade(grade: string | null | undefined): boolean {
  return WEAK_GRADE.test(grade ?? "");
}

type HadithRow = typeof hadithsTable.$inferSelect;

async function resolveHadith(rawId: string): Promise<{
  hadith: HadithRow;
  collection: typeof hadithCollectionsTable.$inferSelect | undefined;
} | null> {
  const value = rawId.trim();
  if (!value) return null;

  let hadith: HadithRow | undefined;
  if (value.includes(":")) {
    const colon = value.lastIndexOf(":");
    const collectionId = value.slice(0, colon);
    const number = value.slice(colon + 1);
    [hadith] = await db
      .select()
      .from(hadithsTable)
      .where(
        and(
          eq(hadithsTable.collectionId, collectionId),
          eq(hadithsTable.hadithNumber, number),
        ),
      );
  } else {
    const id = Number(value);
    if (!Number.isFinite(id) || id <= 0) return null;
    [hadith] = await db.select().from(hadithsTable).where(eq(hadithsTable.id, id));
  }

  if (!hadith) return null;
  const [collection] = await db
    .select()
    .from(hadithCollectionsTable)
    .where(eq(hadithCollectionsTable.id, hadith.collectionId));
  return { hadith, collection };
}

function hadithQuote(
  hadith: HadithRow,
  collection: typeof hadithCollectionsTable.$inferSelect | undefined,
): AiQuote {
  return {
    kind: "hadith",
    key: `${hadith.collectionId}:${hadith.hadithNumber}`,
    arabicText: hadith.arabicText,
    translation: hadith.translation,
    source: collection?.name ?? hadith.collectionId,
    url: `/hadith/${hadith.collectionId}/${hadith.hadithNumber}`,
  };
}

function ayahQuote(
  ayah: typeof ayahsTable.$inferSelect,
  surah: typeof surahsTable.$inferSelect | undefined,
): AiQuote {
  return {
    kind: "quran",
    key: `${surah?.number ?? "?"}:${ayah.ayahNumber}`,
    arabicText: ayah.arabicText,
    translation: ayah.translation,
    source: "QuranEnc · Noor International Center",
    url: `/quran/${surah?.number ?? 1}/${ayah.ayahNumber}`,
  };
}

/**
 * Write the guarded text as one SSE content event. The old route forwarded
 * deltas directly, which made it impossible to strip a mistyped verse or a
 * leaked system prompt before the user saw it.
 */
function writeGuardedStream(
  res: Response,
  text: string,
  meta: { provider?: string; model?: string },
): void {
  const guarded = guardAiResponse(text);
  res.write(
    `data: ${JSON.stringify({
      content: guarded.text,
      checks: guarded.checks,
    })}\n\n`,
  );
  res.write(
    `data: ${JSON.stringify({
      done: true,
      provider: meta.provider ?? null,
      model: meta.model ?? null,
      disclaimer: AI_DISCLAIMER_TEXT,
    })}\n\n`,
  );
}

// AI Scholar Chat — streaming SSE, buffered so every answer is safety-checked.
router.post("/ai/chat", async (req: Request, res: Response): Promise<void> => {
  const { message, history } = req.body as { message: string; history?: { role: string; content: string }[] };

  if (!message?.trim()) {
    res.status(400).json({ error: "Message is required" });
    return;
  }
  if (!requireAi(res)) return;

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");

  try {
    const messages: { role: "system" | "user" | "assistant"; content: string }[] = [
      { role: "system", content: SCHOLAR_SYSTEM_PROMPT },
    ];

    if (history && Array.isArray(history)) {
      for (const m of history.slice(-10)) {
        if ((m.role === "user" || m.role === "assistant") && m.content) {
          messages.push({ role: m.role as "user" | "assistant", content: m.content });
        }
      }
    }

    messages.push({ role: "user", content: message.trim() });

    let full = "";
    let provider: string | undefined;
    let model: string | undefined;
    for await (const event of streamChatWithFallback({ messages, maxTokens: 2048 })) {
      if (event.delta) full += event.delta;
      if (event.done && event.result) {
        provider = event.result.provider;
        model = event.result.model;
      }
    }

    if (!full.trim()) {
      res.write(
        `data: ${JSON.stringify({ error: "AI returned an empty response", code: "empty_response" })}\n\n`,
      );
      res.end();
      return;
    }

    writeGuardedStream(res, full, { provider, model });
    res.end();
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "AI service error";
    res.write(
      `data: ${JSON.stringify({ error: message, code: "ai_unavailable" })}\n\n`,
    );
    res.end();
  }
});

// AI Tafseer — generate and cache when not in DB. Scripture comes from the DB.
router.get("/ai/tafseer/:ayahId", async (req: Request, res: Response): Promise<void> => {
  const ayahId = parseInt(String(req.params.ayahId ?? "0"), 10);
  if (!ayahId) {
    res.status(400).json({ error: "Invalid ayah ID" });
    return;
  }

  const [ayah] = await db.select().from(ayahsTable).where(eq(ayahsTable.id, ayahId));
  if (!ayah) {
    res.status(404).json({ error: "Ayah not found" });
    return;
  }
  const [surah] = await db.select().from(surahsTable).where(eq(surahsTable.id, ayah.surahId));
  const quote = ayahQuote(ayah, surah);
  // The quote is built from the database row; a tampered copy is replaced.
  const verifiedQuote = verifyQuote(quote, quote).quote;

  const existing = await db.select().from(tafseerTable).where(eq(tafseerTable.ayahId, ayahId));
  if (existing.length > 0) {
    const cached = existing[0]!;
    const guarded = guardAiResponse(cached.englishText ?? "");
    res.json({
      ...cached,
      englishText: guarded.text,
      quote: verifiedQuote,
      checks: guarded.checks,
      disclaimer: AI_DISCLAIMER_TEXT,
    });
    return;
  }

  if (!requireAi(res)) return;

  try {
    const prompt = `Provide a concise scholarly Tafseer (Quranic exegesis) for:

Surah ${surah?.number ?? "?"}:${ayah.ayahNumber} (${surah?.nameTransliterated ?? "Unknown"} — ${surah?.nameEnglish ?? ""})

Comment on the verse as a whole. Do not reproduce the Arabic verse or its translation; the reader already displays them from the database. Refer to the verse by its reference only. Do not use LaTeX.

Include:
1. Historical context or occasion of revelation (Asbab al-Nuzul) if known
2. Linguistic/grammatical insights
3. Main scholarly interpretation (based on Ibn Kathir, al-Tabari, or al-Qurtubi)
4. Practical lesson or spiritual wisdom for the believer
5. Connection to other Quranic verses or authentic hadiths if relevant

Keep it scholarly yet accessible, approximately 2-3 paragraphs.`;

    const completion = await chatWithFallback({
      messages: [
        { role: "system", content: "You are an expert Quranic scholar specializing in Tafseer based on the classical works of Ibn Kathir, Imam al-Tabari, Imam al-Qurtubi, and Sayyid Qutb. Provide accurate, scholarly, and spiritually enriching tafseer. Never reproduce Quran or hadith text and never use LaTeX." },
        { role: "user", content: prompt },
      ],
      maxTokens: 1200,
    });

    const guarded = guardAiResponse(completion.text.trim());

    if (!guarded.text) {
      res.status(503).json({ error: "AI returned an empty response" });
      return;
    }

    // Cache only the guarded text so a future reader cannot see raw scripture.
    await db.insert(tafseerTable).values({
      ayahId,
      source: "ai-generated",
      scholarName: "AI Scholar Assistant",
      arabicText: "",
      englishText: guarded.text,
    }).onConflictDoNothing();

    res.json({
      ayahId,
      source: "ai-generated",
      scholarName: "AI Scholar Assistant",
      arabicText: "",
      englishText: guarded.text,
      quote: verifiedQuote,
      checks: guarded.checks,
      provider: completion.provider,
      model: completion.model,
      disclaimer: AI_DISCLAIMER_TEXT,
    });
  } catch (err: unknown) {
    const errMsg = err instanceof Error ? err.message : "AI service error";
    res.status(500).json({ error: errMsg });
  }
});

// AI Word Analysis — explain an Arabic word in context
router.post("/ai/analyze-word", async (req: Request, res: Response): Promise<void> => {
  const { arabicWord, surahNumber, ayahNumber, context } = req.body as {
    arabicWord: string; surahNumber?: number; ayahNumber?: number; context?: string;
  };

  if (!arabicWord) {
    res.status(400).json({ error: "Arabic word is required" });
    return;
  }
  if (!requireAi(res)) return;

  try {
    const contextStr = context ? `\nFull verse context: the reader displays it from the database.` : "";
    const locationStr = surahNumber ? `\nLocation: Surah ${surahNumber}, Ayah ${ayahNumber}` : "";

    const prompt = `Analyze the Arabic word "${arabicWord}" from the Quran.${locationStr}${contextStr}

Provide:
1. Root word (3 or 4 letter root with Arabic script)
2. Basic meaning and English translation
3. Grammar classification (noun/verb/particle + case/form)
4. Morphological form if it's a verb (form I-X)
5. How this word is used elsewhere in the Quran (1-2 examples)
6. Any significant linguistic or theological insight

Do not reproduce a full verse or hadith. Do not use LaTeX. Format as a concise structured analysis.`;

    const completion = await chatWithFallback({
      messages: [
        { role: "system", content: "You are an expert in Arabic linguistics, Quranic grammar (nahw and sarf), and Quranic morphology. Provide precise, scholarly analysis of Quranic Arabic words. Never reproduce Quran or hadith text and never use LaTeX." },
        { role: "user", content: prompt },
      ],
      maxTokens: 512,
    });

    const guarded = guardAiResponse(completion.text);

    res.json({
      word: arabicWord,
      analysis: guarded.text,
      checks: guarded.checks,
      provider: completion.provider,
      model: completion.model,
      disclaimer: AI_DISCLAIMER_TEXT,
    });
  } catch (err: unknown) {
    const errMsg = err instanceof Error ? err.message : "AI service error";
    res.status(500).json({ error: errMsg });
  }
});

/**
 * AI sharh. The hadith text is loaded from the database and returned as a
 * typed quote; the model prose is guarded so it cannot type the narration.
 * A published sharh is always returned first, without calling the model.
 */
async function hadithSharh(req: Request, res: Response): Promise<void> {
  const resolved = await resolveHadith(String(req.params.hadithId ?? ""));
  if (!resolved) {
    res.status(404).json({ error: "Hadith not found" });
    return;
  }
  const { hadith, collection } = resolved;
  const quote = hadithQuote(hadith, collection);
  const weakGrade = isWeakGrade(hadith.grade);

  if (hadith.sharh && hadith.sharh.length > 50) {
    res.json({
      hadithId: hadith.id,
      body: hadith.sharh,
      quote,
      grade: hadith.grade,
      weakGrade,
      source: "database",
      published: true,
      disclaimer: AI_DISCLAIMER_TEXT,
    });
    return;
  }

  if (!chatConfigured()) {
    requireAi(res);
    return;
  }

  try {
    const prompt = `Explain this hadith from ${collection?.name ?? hadith.collectionId}, #${hadith.hadithNumber}.

The narration is displayed to the reader from the database. Do not reproduce its Arabic or translation; refer to it by reference.

Grade: ${hadith.grade}

Provide:
1. The context and occasion of this hadith (if known)
2. Key linguistic insights (without quoting the narration)
3. Main scholarly explanation (sharh) — what does it mean practically?
4. Connection to relevant Quranic verses or other hadiths
5. Practical application for a Muslim today

${
  weakGrade
    ? "This narration is weak, rejected, or fabricated. Explain only what the text says and what the grade means for using it. Do not derive, imply, or list any legal ruling (hukm). No fiqh section."
    : "Do not issue fatwas or derive legal rulings; point to qualified scholarship for rulings."
}

Do not use LaTeX. Keep it scholarly, insightful, and approximately 3-4 paragraphs.`;

    const completion = await chatWithFallback({
      messages: [
        { role: "system", content: "You are an expert in Hadith sciences (Ulum al-Hadith), specializing in classical hadith commentary (sharh). Base your explanations on authentic scholarly works like Ibn Hajar al-Asqalani's Fath al-Bari, Imam al-Nawawi's Sharh Muslim, and Ibn Rajab's Jami al-Ulum wal-Hikam. Never reproduce Quran or hadith text and never use LaTeX." },
        { role: "user", content: prompt },
      ],
      maxTokens: 1024,
    });

    const guarded = guardAiResponse(completion.text);

    res.json({
      hadithId: hadith.id,
      body: guarded.text,
      quote,
      grade: hadith.grade,
      weakGrade,
      source: "ai-generated",
      published: false,
      checks: guarded.checks,
      provider: completion.provider,
      model: completion.model,
      disclaimer: AI_DISCLAIMER_TEXT,
    });
  } catch (err: unknown) {
    const errMsg = err instanceof Error ? err.message : "AI service error";
    res.status(500).json({ error: errMsg });
  }
}

router.get("/ai/hadith-sharh/:hadithId", hadithSharh);
// Backwards-compatible alias for the earlier client.
router.get("/ai/hadith-explanation/:hadithId", hadithSharh);

/**
 * Fiqh is never generated. A ruling is shown only if a sourced fiqh text is
 * retrieved; none is indexed today, so the endpoint says so plainly. A weak,
 * rejected, or fabricated narration is blocked explicitly.
 */
router.get("/ai/hadith-fiqh/:hadithId", async (req: Request, res: Response): Promise<void> => {
  const resolved = await resolveHadith(String(req.params.hadithId ?? ""));
  if (!resolved) {
    res.status(404).json({ error: "Hadith not found" });
    return;
  }
  const { hadith } = resolved;
  const weakGrade = isWeakGrade(hadith.grade);

  if (weakGrade) {
    res.json({
      available: false,
      blocked: true,
      reason: "weak-grade",
      grade: hadith.grade,
      message:
        "This narration is graded weak, rejected, or fabricated. Only its explanation and grading are shown; no legal ruling is derived from it.",
      disclaimer: AI_DISCLAIMER_TEXT,
    });
    return;
  }

  res.json({
    available: false,
    blocked: false,
    reason: "no-sourced-fiqh-text",
    grade: hadith.grade,
    message:
      "No sourced fiqh text is available for this hadith, so no ruling is shown. Consult a qualified scholar for legal questions.",
    disclaimer: AI_DISCLAIMER_TEXT,
  });
});

export default router;
