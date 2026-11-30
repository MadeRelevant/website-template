---
name: new-page
description: Add a page to this label site (a plain page, a blog post or a case) so that it passes every gate and is in the sitemap and llms.txt. Use when the creator asks for another page.
---

# Add a page

## A blog post or a case
1. Create `src/content/blog/<slug>.md` (or `src/content/cases/<slug>.md`) with front matter: `title` (50 to 60 characters), `description` (140 to 160), `heading` (the h1), `date`.
2. Write the body in Markdown in informal Dutch (see `sales-copy`). It appears under `/blog/<slug>/` or `/cases/<slug>/`, in the sitemap and in `llms.txt` automatically.

## A plain page
1. Copy `src/pages/hoe-het-werkt.astro` to `src/pages/<slug>.astro` and change title, description, `path` (`"/<slug>/"`) and the body. Use `Base` and `jsonLd` from `src/lib/seo.ts`; keep `jsonLd.organization()` in `structured`.
2. Add the page to `src/pages/llms.txt.ts` (the `pages` list) and to the navigation in `src/components/Header.astro` if visitors should find it.
3. The sitemap picks it up by itself.

## Sections
A page can use the components in `src/components/sections/`: `PhoneChat`, `IconTiles`, `Steps`, `PersonaPhoto` (optional, empty without a real photo or quote), `PriceCard`, `Faq`, `CtaBlock`. Their words come from `siteConfig.home` in `site.config.ts`; the FAQ from `src/data/faq.ts`. A page that shows `Faq` and a FAQPage JSON-LD must pass the same items to both (`jsonLd.faqPage(items)`): the gate compares them.

## Then
Run `GIT_SHA=local npm run build && npm test`. The gate names the page that fails (title length, description length, canonical, og image, JSON-LD, llms.txt). Fix the copy, not the gate. Then `npm run lighthouse` if you added images or scripts; the page must stay at 95 or higher mobile in all four categories.
Never add client JavaScript, third-party fonts or third-party scripts without measuring Lighthouse first.
