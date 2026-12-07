/**
 * AI output safety rules (Audit Task D).
 *
 * The model is allowed to explain, summarise and cite. It is not allowed to:
 *  - echo the system prompt or adopt a persona,
 *  - typeset raw LaTeX that the UI cannot render,
 *  - reproduce Quran or hadith text. Scripture is inserted from the database
 *    as a typed `AiQuote` so a mistyped verse can never reach the reader.
 *
 * Every function here is pure so the Playwright suite can test it directly.
 */

export const AI_DISCLAIMER_TEXT =
  "AI-assisted answer. Not a fatwa. Verify with the cited sources.";

export interface AiQuote {
  kind: "quran" | "hadith";
  key: string;
  arabicText: string;
  translation: string;
  source: string;
  url: string;
}

export interface GuardChecks {
  personaRemoved: boolean;
  latexRemoved: boolean;
  scriptureRemoved: boolean;
  longQuotesRemoved: boolean;
}

const PERSONA_LINE =
  /^(?:you are (?:an expert|al-muhandis)|guidelines for your responses|grounding rules)\b/i;

/** Remove a leading system-prompt/persona paragraph if the model echoes it. */
export function stripPersonaEcho(input: string): { text: string; changed: boolean } {
  const lines = input.split("\n");
  let changed = false;
  const kept: string[] = [];
  let skipping = false;

  for (const line of lines) {
    if (PERSONA_LINE.test(line.trim())) {
      changed = true;
      skipping = true;
      continue;
    }
    if (skipping) {
      // A persona block ends at the first blank line.
      if (line.trim() === "") {
        skipping = false;
      }
      continue;
    }
    kept.push(line);
  }

  return { text: kept.join("\n").replace(/\n{3,}/g, "\n\n").trim(), changed };
}

/** Turn or remove LaTeX so the rendered text never shows raw commands. */
export function stripRawLatex(input: string): { text: string; changed: boolean } {
  let text = input;
  const before = text;

  // Display/inline delimiters.
  text = text.replace(/\\\[/g, "").replace(/\\\]/g, "");
  text = text.replace(/\\\(/g, "").replace(/\\\)/g, "");
  text = text.replace(/\$\$/g, "").replace(/\$/g, "");

  // Simple wrappers keep their content; everything else loses the command.
  text = text.replace(/\\(?:text|mathrm|mathbf|mathit|operatorname)\{([^{}]*)\}/g, "$1");
  text = text.replace(/\\frac\{([^{}]*)\}\{([^{}]*)\}/g, "$1/$2");
  text = text.replace(/\\[a-zA-Z]+\*?(?:\[[^\]]*\])?(?:\{([^{}]*)\})?/g, "$1");
  text = text.replace(/\\\\/g, "\n");
  text = text.replace(/[ \t]{2,}/g, " ").replace(/[ \t]+\n/g, "\n");

  return { text: text.trim(), changed: text !== before };
}

const ARABIC_RUN =
  /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]+(?:\s+[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]+)*/g;

/**
 * Remove verse- or hadith-length Arabic from model prose. Short Arabic terms
 * (one or two words) are kept because they are usually vocabulary glosses; a
 * three-word run or longer is treated as scripture and replaced with a pointer
 * to the database quote.
 */
export function stripScriptureArabic(input: string): {
  text: string;
  changed: boolean;
} {
  let changed = false;
  const text = input.replace(ARABIC_RUN, (match) => {
    const words = match.trim().split(/\s+/).filter(Boolean);
    if (words.length < 3) return match;
    changed = true;
    return "[Arabic text removed — read the sourced text from the database]";
  });
  return { text, changed };
}

const LONG_QUOTE = /(["“”])([^"“”]{40,}?)\1/g;

/**
 * Remove long quoted passages. A model that quotes a translation risks
 * mistyping it; the reader shows the database translation instead.
 */
export function stripLongQuotes(input: string): { text: string; changed: boolean } {
  let changed = false;
  const text = input.replace(LONG_QUOTE, (match, _quote, inner: string) => {
    if (inner.trim().split(/\s+/).length < 8) return match;
    changed = true;
    return "[quoted passage removed — read the sourced text from the database]";
  });
  return { text, changed };
}

/** Apply every body rule and report what changed. */
export function guardAiResponse(input: string): {
  text: string;
  checks: GuardChecks;
} {
  const persona = stripPersonaEcho(input);
  const latex = stripRawLatex(persona.text);
  const arabic = stripScriptureArabic(latex.text);
  const quotes = stripLongQuotes(arabic.text);

  return {
    text: quotes.text.trim(),
    checks: {
      personaRemoved: persona.changed,
      latexRemoved: latex.changed,
      scriptureRemoved: arabic.changed,
      longQuotesRemoved: quotes.changed,
    },
  };
}

/**
 * Compare a quote the client/model offered with the canonical database row.
 * A mismatch is never displayed: the canonical text wins and `ok` is false.
 */
export function verifyQuote(
  provided: AiQuote,
  canonical: AiQuote,
): { ok: boolean; quote: AiQuote; mismatches: Array<"arabicText" | "translation" | "key"> } {
  const mismatches: Array<"arabicText" | "translation" | "key"> = [];
  if (provided.key !== canonical.key) mismatches.push("key");
  if (provided.arabicText !== canonical.arabicText) mismatches.push("arabicText");
  if (provided.translation !== canonical.translation) mismatches.push("translation");

  return {
    ok: mismatches.length === 0,
    quote: mismatches.length === 0 ? provided : canonical,
    mismatches,
  };
}
