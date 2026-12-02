# Plan — MAD-2660 A label site shows its live price

Ticket: https://linear.app/maderelevant/issue/MAD-2660
Spec: https://linear.app/maderelevant/document/spec-a-campaign-offer-turns-an-ad-click-into-a-paying-customer-5068b2fa7e0b

## Files

- docs/plans/MAD-2660/mad-2660-a-label-site-shows-its-live-price.md
- CLAUDE.md
- PILOT-LOG.md
- scripts/check-site.mjs
- scripts/gates.mjs
- src/components/sections/Faq.astro
- src/components/sections/PriceAnchor.astro
- src/components/sections/PriceCard.astro
- src/components/sections/PriceBlock.astro
- src/layouts/Base.astro
- src/lib/live-price.ts
- src/scripts/live-price.ts
- test/live-price.test.mjs

## Where the rules live

- "which plan is the label's price (tier_starter, else the only plan)" → `src/lib/live-price.ts`
- "a failed, slow or malformed answer keeps the built-in price" → `src/lib/live-price.ts`
- "the configured price must equal the endpoint's at build" → `scripts/gates.mjs` `checkLivePrice`
- Ratchets moved: none (Lighthouse gate unchanged at >= 95)

## Variation points

- none — one price per label; no family of variants is added.

## Order of work

1. [x] One stage, both repos: helpers, browser script, components, build gate, tests → verify: `npm test`, `GIT_SHA=local npm run build`, `npm run lighthouse`

## Risks

- The script swaps text on the live host only; a wrong selector leaves the built-in price (never blank). Checked in the browser on the deployed Woefje site (M3 playbook step 2).
- The build depends on the label's app host answering; Woefje fails hard, the template skips only an unresolvable host.

## Proof

- AC 1 live price shown → `test/live-price.test.mjs` good-answer case; M3 playbook step 2 in the browser
- AC 2 built-in first, never blank → `test/live-price.test.mjs` error, timeout and malformed cases
- AC 3 build fails naming both values → `test/live-price.test.mjs` gate match and mismatch against a stub
- AC 4 Lighthouse >= 95 → `npm run lighthouse` (100 on every category)
- AC 5 template and Woefje → this plan in both repos, one PR each

## Grill log

- Q: Why two PRs? — A: the story's own criterion ships it in website-template and syncs Woefje; two repos, one PR each — Changed: nothing
- Q: Why not fetch on localhost? — A: a failed request there costs Lighthouse best-practices; the helpers are unit-tested and the swap is proven on the live host — Changed: nothing
- Closed: 2026-12-02 — self-approved (no plan-review label; the multi-repo tripwire is the story's own criterion, owner-approved 2026-12-01; migration, export surface, cross-boundary type, estimate, variation pattern — none fired)
