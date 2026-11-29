---
name: seo-geo
description: SEO and generative-engine optimisation rules for this label site, matching the build gates in scripts/gates.mjs. Use whenever you write or change a page title, description, heading, FAQ, JSON-LD, sitemap, robots.txt or llms.txt.
---

# SEO and GEO for a label site

The build fails when a rule below is broken (`npm run build` runs `scripts/check-site.mjs`, which names the page). Write to the rule first; do not wait for the gate.

## Per page
- Title: 50 to 60 characters, count them (`node -e 'console.log([..."titel"].length)'`). Name the niche or the question in the first words, the brand last after ` | ` (the home may lead with the brand). One page, one title.
- Meta description: 140 to 160 characters, a full sentence with the reason to click, unique per page. Never copied from a title.
- Canonical: `https://<domain><path>` with the trailing slash. The layout (`src/layouts/Base.astro`) writes it; pass the real `path`.
- One `h1` per page, in the visitor's words ("Minder administratie voor fietsenmakers"), then `h2`s that are questions or promises.
- Open Graph image: `/og.png`, exactly 1200x630 PNG (`npm run og` writes a placeholder in the brand colour; replace it with a designed image of the same size).
- `lang="nl"`, informal Dutch (je/jij), never u/uw.

## JSON-LD (all valid JSON, built in `src/lib/seo.ts`, never typed by hand in a page)
- Every page: `Organization` with `parentOrganization` Codemation B.V.
- Home and price page: `SoftwareApplication` with an `Offer`: price from `siteConfig.priceMonthlyExclVatCents`, `EUR`, `valueAddedTaxIncluded: false`. The visible page must say "excl. btw" next to the price.
- FAQ page: `FAQPage` built from `src/data/faq.ts`, the same list the page renders in `<details><summary>`. Question and answer text must be identical to what is visible.
- Blog posts and cases: `Article` plus a `BreadcrumbList`.

## Generative engines (GEO)
- Answer the question in the first sentence of a section, then explain. Engines quote the first sentence.
- State facts plainly and repeat them identically everywhere: the price (`priceLabel()`), the trial days, "een label van Codemation B.V.", the KvK number. Never write a price by hand; read it from `site.config.ts`.
- Name the niche, the assistant and the brand in full sentences, not only in headings.
- `robots.txt` (built by `src/pages/robots.txt.ts`) allows GPTBot, ClaudeBot, PerplexityBot and Google-Extended explicitly. Never add a `Disallow: /` for them.
- `llms.txt` (built by `src/pages/llms.txt.ts`) lists every page with one honest line. A new page type needs its entries added there.
- The sitemap comes from `@astrojs/sitemap`; every page is in it except the noindex 404.

## Check
`GIT_SHA=local npm run build` (gates) and `npm test`. Lighthouse mobile must stay at 95 or higher on all four categories: no client JavaScript by default, no web fonts, no third-party requests.
