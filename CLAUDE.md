# Label site template

A GitHub template for a niche marketing site of a Codemation label. Each label is a brand of Codemation B.V. with its own white-label app at `mijn.<domain>`. The values in `site.config.ts` are an example label (Fietsfix), not a real one.

Start with the `setup` skill in a fresh copy. The other skills: `seo-geo`, `sales-copy`, `new-page`, `launch-checklist`.

## Rules
- Astro 7 + Tailwind 4, static output, no client JavaScript unless measured against Lighthouse. Web fonts only self-hosted (`@fontsource/*`, latin, font-display swap, only the weights used, imported in `src/styles/fonts.css`), no third-party requests except PostHog analytics (`docs/analytics.md`): production domain only, lazy, cookieless. Every signup link gets `data-cta="<location>"`; the price section `data-price`; each FAQ item `data-faq-index`. A label sets `slug` in `site.config.ts`.
- All identity (name, domain, assistant, price, trial, theme, KvK, signup URL) lives in `site.config.ts`. Never write the price, the trial or the KvK by hand in a page.
- Dutch, informal (je/jij), never u/uw. No em dashes.
- The home page is built from `src/components/sections/` (PhoneChat, IconTiles, Steps, PersonaPhoto, PriceCard, Faq, CtaBlock); per-label words are `siteConfig.home`, colours/fonts `siteConfig.theme` (incl. `cta`, `ctaInk`, `card`, `headingFont`). PersonaPhoto renders nothing without a real photo or quote.
- The price shows live: `src/scripts/live-price.ts` (production domain only, 3 s timeout, ~1 KB, deferred) replaces every `[data-live-price]` amount with `monthlyCents` (the `tier_starter` plan, else the only plan) from `https://mijn.<domain>/api/public/prices` (`src/lib/live-price.ts`). The built-in price from `site.config.ts` is in the HTML and stays on any error, timeout or malformed body. Wrap a new price in `€<span data-live-price>{formatAmount(cents)}</span>`.
- A visitor with a valid `offer` code (the parameter analytics already parses and carries to every internal link) gets the offer step in the same script, same gate and 3 s cut-off: `https://mijn.<domain>/api/public/offer/<code>` (`src/lib/offer.ts`; `offerTexts` is the one place that knows the offer kinds). The offer price replaces `[data-live-price]`, the list price fills `[data-list-price]`, one line fills `[data-offer-line]` and a longer trial rewrites "<n> dagen" in every `[data-trial]` element. Those hooks are empty and hidden in the static HTML; a dead code, failure, slow or malformed answer changes nothing. The site never computes an offer price. Put the hooks next to any new price. The site writes no offer copy of its own: the line is the answer's `line` in the page's language (`pickLine`; the older wording only when a code answer has no `line`). The running sale (MAD-2692) needs no code: the price answer carries `sale` (null when none), read in the same request, and fills the same hooks with the sale's figures and line (`parseSale`, `saleTexts`). `pickTexts` is the one rule: a confirmed code wins over the sale; a dead code (a well-formed `{ offer: null }`) or no code shows the sale; while a code lookup fails (network, 5xx, 3 s, malformed) the normal price shows, never the sale. A sale without a ready line, or next to a malformed list price, is no sale.
- JSON-LD is built in `src/lib/seo.ts`; FAQ content lives once in `src/data/faq.ts`.
- Copy of another label is never reused (`otherLabelDomains`, `scripts/copy-overlap.mjs`).
- Fix copy to pass a gate, never loosen a gate.

## Commands
- `GIT_SHA=local npm run build`: Astro build, then the launch gates (`scripts/check-site.mjs`, logic in `scripts/gates.mjs`). Fails naming the page.
- `npm test`: node:test, every gate has a failing fixture in `test/fixtures/` (`pages/` and `site/`) and a test in `test/gates.test.mjs`.
- `CHROME_PATH=<chrome> npm run lighthouse`: builds `dist-lighthouse` (canonical on localhost) and runs Lighthouse CI mobile, all four categories >= 95 on every page except the noindex 404.
- `npm run og`: writes the placeholder `public/og.png` (1200x630).

## Gates (all in `scripts/gates.mjs`)
Per page: title 50 to 60 characters, description 140 to 160, canonical, og:image PNG of exactly 1200x630, `lang="nl"`, `build-sha` meta, valid JSON-LD (Organization with parentOrganization Codemation B.V.; SoftwareApplication with an EUR Offer at the config price, excl. VAT, home and price page; FAQPage identical to the visible FAQ). Live price: `checkLivePrice` (run by `scripts/check-site.mjs` after `astro build`): the endpoint must answer the config price, else the build fails naming both. `LIVE_PRICE_URL` points the gate at a stub (tests). An endpoint that cannot be read fails the build, except that this template skips it, logging why, when the host does not resolve (the example label Fietsfix has no app); a real label deletes `skipWhenHostNotLive` in `check-site.mjs` once its app is live. Site: sitemap covers every indexable page, robots.txt allows GPTBot, ClaudeBot, PerplexityBot and Google-Extended, llms.txt lists every page.

## Deploy
`.github/workflows/site.yml`: PR runs build, gates, tests, Lighthouse. A push to main also builds the nginx image `ghcr.io/maderelevant/site-<repo>:main-<sha>` and commits the tag into `deploy/site.yaml` (`[skip ci]`), which the gitops chart `charts/landing-site` reads (`image.repository`, `image.tag`, `domain`, `replicas`). The image holds no secrets.

## Pilot
Log every snag in `PILOT-LOG.md` (snag, where fixed, minutes lost).
