# IslamHouse / QuranEnc / HadeethEnc — invitation brief and reply

Status: research complete, reply drafted. **The maintainer sends the email.**
Last verified: 2026-12-05 against the official sites linked below.

> This note separates verified facts from inference. It is not legal advice.
> Nothing here authorises us to speak for the organisation or to claim an
> endorsement.

---

## 1. Who contacted us

The email is from **Abdullah Radman**, `admin@islamhouse.com`, on behalf of the
team behind **IslamHouse.com**, **QuranEnc.com**, and **HadeethEnc.com**. He
invited Al-Muhandis to become an IslamHouse partner.

The organisation behind those sites is the **Islamic Content Service
Association in Languages** (جمعية خدمة المحتوى الإسلامي باللغات), a Saudi
non-profit. Its public site lists its projects, partners, and non-profit
registration.

| Claim in the email | Verified? | Evidence |
| --- | --- | --- |
| They run IslamHouse, QuranEnc, and HadeethEnc | Yes | <https://islamiccontent.org/> project list |
| Content is free to developers with source credit | Yes | <https://github.com/IslamHouse-API/multilingual-quran-hadith-islamic-content-database-api-hub> “What Is Allowed?” |
| APIs and downloadable data exist | Yes | <https://dev.islamiccontent.org/> and the repo above |
| A GitHub organisation exists | Yes | <https://github.com/IslamHouse-API> |
| They offer a real developer platform | Yes | `dev.islamiccontent.org`: APIs, MCP server, SDK, unified docs |
| The sender is an official contact | Likely | The address is the one published in the official repo and on the developer site |

**Verified extras that change the plan**

- They now publish a **Model Context Protocol (MCP) server**,
  `islamic-content-mcp-server`, and a **TypeScript SDK**,
  `islamic-content-sdk`. That is directly useful to our RAG layer.
- The developer platform aggregates more than the three sites: it also exposes
  TerminologyEnc, Byenah, and the Haramain “Risala” portal.
- Their policy explicitly allows **search, indexing, RAG, and AI assistants**.
- They state: **“You do not need prior permission if you follow the conditions
  below.”** Written confirmation is offered if an app store, institution, or
  distributor requires it — contact `admin@islamhouse.com`.

Official pages used:

- <https://islamiccontent.org/>
- <https://dev.islamiccontent.org/>
- <https://github.com/IslamHouse-API/multilingual-quran-hadith-islamic-content-database-api-hub>
- <https://quranenc.com/en/home>
- <https://hadeethenc.com/en/home>

---

## 2. What “partner” probably means — and what it does not

The email does not define it. Based on their public material, it most likely
means one or more of:

1. **Listing** the project in a partner/developer showcase.
2. **API/MCP access** and a technical contact for questions.
3. **A written permission letter** that app stores or institutions will accept.
4. **Brand use limited to source credit**, not endorsement.

It does **not** mean, and we must not claim:

- that they endorse Al-Muhandis, its AI output, or its interpretations;
- that we own or exclusively license their content;
- that we may re-brand their content as ours;
- that any payment or exclusivity is involved.

Their own policy forbids new ISBNs, exclusive rights, and presenting modified
text as their official text.

---

## 3. What we already do correctly

We can tell them this with confidence, because it is in `SOURCES.md` and the UI:

- Arabic and translated text is stored and displayed unchanged.
- Every item carries publisher, edition, and version metadata.
- QuranEnc `english_saheeh` is credited to Noor International Center, v1.1.2.
- HadeethEnc records are credited with their grades and explanations.
- The Sources & Credits page and an attribution line are live.
- AI text is labelled: “AI-assisted answer. Not a fatwa. Verify with the cited
  sources.”
- We do not claim ISBN, exclusivity, partnership, or endorsement.
- We do not place inappropriate ads next to Quran or hadith.

The one gap to fix before replying: the demo snapshot currently bundles a
**subset** and should state the QuranEnc version and the update-check process
explicitly on the Sources page. `SOURCES.md` already records it; make sure the
visible page does too.

---

## 4. What to ask them

Ask these clearly; they are the only things that matter:

1. **Definition:** what does “partner” mean in practice — listing, API/MCP
   access, a permission letter, logo use, or something else?
2. **Written confirmation:** can you provide a short written statement that our
   use (Quran + hadith + attribution, including AI-assisted retrieval) complies
   with your terms, and that we may rely on it for app-store distribution if we
   publish there?
3. **Attribution wording:** is our current credit format acceptable
   (`QuranEnc — english_saheeh, Noor International Center, v1.1.2`)?
4. **Updates:** how should we be notified of new translation versions, and is
   there a changelog/API field we should watch?
5. **MCP/SDK:** are `islamic-content-mcp-server` and `islamic-content-sdk`
   stable for production, and are there rate limits or usage terms we should
   know?
6. **Corrections:** what is the preferred channel to report a scholarly or
   linguistic issue?

Do **not** ask for, or accept, anything involving payment, exclusivity, or
ownership.

---

## 5. Draft reply (edit the bracketed parts, then send)

> Subject: Re: An invitation from IslamHouse.com about your project
> “Al-Muhandis”
>
> Assalamu alaikum wa rahmatullahi wa barakatuh,
>
> Thank you for reaching out, and jazakum Allahu khayran for making this
> content available to developers.
>
> The project is **Al-Muhandis** (<https://al-muhandis.vercel.app/>,
> <https://github.com/Hayredin950/Al-Muhandis>). It is an independent Quran and
> hadith study platform. We already use QuranEnc and HadeethEnc, and we follow
> your published conditions:
>
> - we do not alter the original Arabic or translated text;
> - we credit QuranEnc.com / HadeethEnc.com / IslamHouse.com with the
>   publisher and translator where available;
> - we keep translation version metadata (for example, `english_saheeh`,
>   Noor International Center, v1.1.2);
> - we update our copy when a newer version is released;
> - we do not claim a new ISBN, exclusive rights, or any endorsement;
> - AI-assisted text is labelled and is never presented as your official text.
>
> We would be glad to be listed as a partner. To do this correctly, could you
> clarify:
>
> 1. What “partner” means in practice — a listing, API/MCP access, a written
>    permission letter, or something else?
> 2. Whether you can provide a short written confirmation that our use complies
>    with your terms, which we could rely on if we publish to app stores.
> 3. Whether our current attribution format is acceptable, or whether you
>    prefer exact wording.
> 4. How we should be notified of new translation versions, and whether there
>    is a changelog or API field to watch.
> 5. Whether `islamic-content-mcp-server` and `islamic-content-sdk` are stable
>    for production, and whether there are rate limits we should respect.
> 6. The best channel to send scholarly or linguistic corrections.
>
> We are not seeking exclusivity, payment, or any claim of endorsement. We only
> want to use the content correctly and credit it clearly.
>
> Jazakum Allahu khayran,
>
> [Your name]
> Al-Muhandis
> [your preferred contact email]

---

## 6. Decision checklist for the maintainer

- [ ] Send the reply from the email tied to the GitHub/Vercel project.
- [ ] Do not attach keys, tokens, OTPs, ID documents, or invoices.
- [ ] Do not agree to exclusivity, payment, “official app” status, or a
  transfer of rights.
- [ ] If they offer a permission letter, keep it in `docs/` (PDF or text) and
  record it in `SOURCES.md`.
- [ ] If they offer a listing, add the badge only after the listing is live and
  link to it; do not imply endorsement.
- [ ] If they mention app-store requirements, ask for the written confirmation
  before submitting.

---

## 7. What this unlocks for the project

- A named, verifiable source relationship instead of an anonymous API.
- The MCP server and SDK could replace hand-rolled fetch code in the RAG
  pipeline, behind our existing adapter.
- A written permission letter removes a real app-store risk.
- A listing is modest distribution, not an endorsement.

It does **not** unlock the AI answer path by itself: that still needs provider
keys and a seeded corpus (T-021 and T-007).
