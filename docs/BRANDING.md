# Brand assets — prompts and specs

The live assets are the supplied brand files under
`artifacts/al-muhandis/public/brand/`:

| Asset | Path | Current state |
| --- | --- | --- |
| Sidebar/logo mark | `artifacts/al-muhandis/public/brand/logo-mark.png` | Real arch/meem mark; also used by Clerk and the home hero |
| App icons | `artifacts/al-muhandis/public/brand/icon-192.png`, `icon-512.png`, `maskable-512.png` | Real mark, referenced by `site.webmanifest` |
| Favicons | `artifacts/al-muhandis/public/brand/favicon-32.png`, `apple-touch-icon.png` | Real mark, referenced by `index.html` |
| Social preview | `artifacts/al-muhandis/public/opengraph.jpg` | 1200×630 card generated from the brand artwork |

The old placeholder `logo.svg` and `favicon.svg` have been removed so there is
one logo source, not several competing ones. The app's content areas can look
empty when the API/database is absent — that is a data condition, not a broken
image.

---

## 1. App icon / logo

### Direction

A single geometric mark that reads as **an Islamic arch + an open book +
the letter M**, drawn like an architect's seal. Flat vector, two colours,
legible at 16 px. No literal calligraphy in the generated image — AI image
models routinely deform Arabic letters, and a deformed م is disrespectful and
unusable. Generate a shape, then optionally commission or trace a proper
letterform in a vector editor.

### Primary prompt (text-free mark)

> Design a premium square app icon for **Al-Muhandis**, an Islamic Quran and
> hadith study platform. One confident geometric mark: a pointed Islamic arch
> (mihrab) whose inner negative space forms an open book, and whose two page
> edges double as an abstract capital **M**. Construct it from precise circles
> and 45°/90° lines, like a modern architect's seal. Deep midnight-navy
> `#0B1220` rounded-square background; the mark in a warm amber-gold gradient
> from `#F6C453` to `#D97706` with a thin ivory highlight; a very faint 8-fold
> Islamic star lattice embossed in the background at 4% opacity. Flat vector,
> perfectly centred, generous padding, crisp edges, strong contrast, still
> readable at 16×16 px. Square 1:1, 1024×1024, no text.
>
> Negative: no Arabic calligraphy, no Latin letters, no words, no human or
> animal figures, no 3D bevel, no glassmorphism, no photorealism, no mockup
> frame, no drop shadow, no busy detail, no rainbow colours, no green
> (reserve green for success states).

### Variant with the Arabic letter

Only if the model can render it cleanly; inspect every curve before use.

> Same brief, but the mark is a refined geometric Arabic letter **م**
> (meem) built from architectural lines, sitting inside a pointed arch, with
> the letter's tail becoming the spine of an open book. The letter must be
> correct, unbroken, and dignified. No other text. If the letter is deformed,
> discard the result.

### Export set

Generate one 1024×1024 master, then derive:

| File | Size | Use |
| --- | --- | --- |
| `icon-1024.png` | 1024×1024 | Master / app stores |
| `icon-512.png` | 512×512 | PWA |
| `icon-192.png` | 192×192 | PWA |
| `favicon-32.png` | 32×32 | Browser tab |
| `favicon.ico` | 16/32/48 | Legacy |
| `maskable-512.png` | 512×512, mark inside 80% safe zone | Android maskable |

The real assets are already derived from the 1024×1024 master under
`public/brand/`, and `index.html` points at the PNGs. Keep the navy + amber
palette already used by the UI (`--primary` is amber; `#FF3C00` is not part of
the design system).

---

## 2. Social media preview (Open Graph)

Target: **1200×630**, JPG or PNG, under 300 KB, with the important content
inside a 64 px safe margin (some platforms crop to 1.91:1).

### Recommended: background only, add text yourself

AI text is unreliable. Generate the artwork, then add the wordmark and tagline in
Figma, Canva, or plain HTML/CSS so the spelling is exact.

> Create a 1200×630 social share background for **Al-Muhandis**, an Islamic
> Quran and hadith study platform. Deep midnight-navy `#0B1220` field with a
> subtle paper grain. On the right 45%, a luminous amber-gold geometric
> composition: a pointed Islamic arch and an 8-fold star lattice, thin line
> work, fading into the navy. On the left 55%, leave calm, uncluttered negative
> space for a headline. Two thin gold horizontal rules as accents. Premium,
> scholarly, quiet, high contrast, vector-clean. No text, no letters, no logos,
> no watermark, no photorealism, no 3D, no people, no mosque photograph.

Then overlay, left-aligned, inside the safe margin:

```text
AL-MUHANDIS
Quran & Hadith study, with sources you can open.
al-muhandis.vercel.app
```

- Headline: Inter or a similar geometric sans, 64–72 px, ivory `#F5F1E8`.
- Subhead: 28–32 px, muted sand `#C9BFA8`.
- URL: 22 px, amber `#F6C453`.
- Optional Arabic wordmark **المُهندس** at 40 px only if the font renders it
  correctly; never let an image model draw it.

### Full-card prompt (if you want the model to try the text)

> A 1200×630 social share card for **Al-Muhandis**. Left side: the exact
> headline “Al-Muhandis”, the exact subheadline “Quran & Hadith study, with
> sources you can open.”, and the exact URL “al-muhandis.vercel.app”, all in a
> clean geometric sans-serif, ivory on deep midnight navy. Right side: a
> luminous amber geometric Islamic arch and star lattice. Spell every word
> exactly; no extra text, no misspellings, no invented letters. Keep all text
> inside a 64 px safe margin.

Discard and overlay manually if any letter is wrong.

### Wire it up

`index.html` now includes the Open Graph and Twitter tags pointing at
`https://al-muhandis.vercel.app/opengraph.jpg`. After replacing the file, verify:

```bash
curl -s https://al-muhandis.vercel.app/ | grep -i 'og:image\|twitter:image'
curl -sI https://al-muhandis.vercel.app/opengraph.jpg | head -5
```

Then test with a real crawler/debugger (Facebook Sharing Debugger, LinkedIn Post
Inspector, X Card Validator) after deployment, because platforms cache previews.

---

## 3. What not to do

- Do not put a real mosque photograph or a Quran page photo in the icon; it
  reads as a religious authority claim the project does not make.
- Do not use the Saudi green flag palette or imitate an official ministry mark.
- Do not add “AI-powered” badges to the icon; the app already labels AI text.
- Do not let the model invent Arabic. Generate geometry; typeset language.
