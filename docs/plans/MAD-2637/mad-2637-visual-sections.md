# MAD-2637 — Template: photo-led sections and per-label analytics

Reusable photo-led sections and cookieless per-label PostHog for every label site (MAD-2640 tracking design).

## Files

- `.claude/skills/new-page/SKILL.md`
- `.claude/skills/setup/SKILL.md`
- `CLAUDE.md`
- `PILOT-LOG.md`
- `docs/analytics.md`
- `package-lock.json`
- `package.json`
- `site.config.ts`
- `src/components/Footer.astro`
- `src/components/Header.astro`
- `src/components/LogoMark.astro`
- `src/components/sections/CtaBlock.astro`
- `src/components/sections/Faq.astro`
- `src/components/sections/IconTiles.astro`
- `src/components/sections/PersonaPhoto.astro`
- `src/components/sections/PhoneChat.astro`
- `src/components/sections/Photo.astro`
- `src/components/sections/PhotoHero.astro`
- `src/components/sections/PhotoStory.astro`
- `src/components/sections/PriceAnchor.astro`
- `src/components/sections/PriceBlock.astro`
- `src/components/sections/PriceCard.astro`
- `src/components/sections/Steps.astro`
- `src/components/sections/icons.ts`
- `src/layouts/Base.astro`
- `src/lib/analytics.ts`
- `src/pages/404.astro`
- `src/pages/blog/index.astro`
- `src/pages/cases/index.astro`
- `src/pages/faq.astro`
- `src/pages/hoe-het-werkt.astro`
- `src/pages/index.astro`
- `src/pages/prijs.astro`
- `src/scripts/analytics.ts`
- `src/styles/fonts.css`
- `src/styles/global.css`
- `test/analytics.test.mjs`
- `docs/plans/MAD-2637/mad-2637-visual-sections.md`

## Where the rules live

- Section look and order: the section components in `src/components/sections/`. Per-label words, prices, photos and slug: `site.config.ts` and the photo files only.
- Tracking: `src/lib/analytics.ts` (what is sent, and when it is allowed) and `src/scripts/analytics.ts` (loading it).

## Variation points

- **Label sites** (Woefje today, many more soon). Pattern: a template plus one config file per label. Adding the next label touches only its `site.config.ts`, its photos and its domain line in `deploy/site.yaml`.
- **Page sections**: one component per section kind. A new section is one component file, used from the pages.

## Order of work

1. Photo-led sections (the owner's "way too much AI" feedback).
2. Cookieless PostHog, and ad params plus visitor identity carried on internal links.

## Risks

- Placeholder AI photos could read as real people. They are marked as illustrations, and the persona slot is left out until a real photo exists.

## Proof

- `npm test` (49 tests), check-site on every page, and Lighthouse 100 on every page.
- After merge: the site on its own domain, and the events visible in PostHog.

## Grill log

- Q: How much visual weight, and how much AI look? — A: Chris: "way too much AI"; photo-led, no icon grid, the price anchor as the no-brainer. — Changed: the sections.
- Q: How deep does tracking go: per-campaign counts, or the visitor joined to the account? — A: Chris: B (join at signup, with a privacy line). — Changed: the anon id is handed over, plus the footer sentence.
- Closed: 2026-11-30 — Chris — approved
