# Plan — MAD-2685 A label site shows the visitor's offer price

Ticket: https://linear.app/maderelevant/issue/MAD-2685
Spec: https://linear.app/maderelevant/document/spec-a-campaign-offer-turns-an-ad-click-into-a-paying-customer-5068b2fa7e0b (R24)

## Files

- docs/plans/MAD-2685/mad-2685-a-label-site-shows-the-visitors-offer-price.md
- CLAUDE.md
- src/lib/offer.ts
- src/lib/live-price.ts
- src/scripts/live-price.ts
- src/components/sections/CtaBlock.astro
- src/components/sections/Faq.astro
- src/components/sections/PriceAnchor.astro
- src/components/sections/PriceBlock.astro
- src/components/sections/PriceCard.astro
- src/layouts/Base.astro
- test/offer.test.mjs

## Where the rules live

- "the offer code is the `offer` parameter the site already parses and carries, valid per `offerPattern`" → `src/lib/analytics.ts` (`adParamsFromSearch`), reused by `offerCode` in `src/lib/offer.ts`
- "which plan is the label's (tier_starter, else the only plan)" → `src/lib/live-price.ts` `pickPlan`, used by the live price and the offer
- "what a well-formed answer is; anything else changes nothing" → `src/lib/offer.ts` `parseOffer`
- "what each offer kind says on the page (price, line, trial)" → `src/lib/offer.ts` `offerTexts`, the only place that knows the kinds
- "request only on the production domain, 3 s cut-off" → `analyticsAllowed` + `readJson` (shared with the live price)
- The site never computes a price: the figures shown are the answer's `offerMonthlyCents` and `listMonthlyCents`, only formatted.
- Ratchets moved: none (Lighthouse gate unchanged at >= 95)

## Variation points

- Offer kinds (`cycle-discount`, `longer-trial` today): `offerTexts` in `src/lib/offer.ts` maps the answer to texts per kind in one switch. The next kind adds its terms member to the guard and its case there, plus its copy; no component, script or markup changes. An unknown kind is a malformed answer (no change).

## Order of work

1. [x] Helpers (`parseOffer`, `offerTexts`, `offerUrl`, `fetchOffer`), the script step after the live price, markup hooks (`data-list-price`, `data-offer-line`, `data-trial`), tests, CLAUDE.md → verify: `npm test`, `GIT_SHA=local npm run build`, `npm run lighthouse`. Note: `pickPlan`/`readJson` now live in `src/lib/live-price.ts`; the script runs both fetches in parallel and applies live price, then offer.

## Risks

- Layout shift: the struck list price and the offer line appear after load, only for a visitor with a code. They are empty hidden elements in the static HTML (the static page, the JSON-LD and the FAQ/JSON-LD gate are unchanged); Lighthouse runs without a code.
- The app's answer is trusted for numbers only after a strict guard; text is set with `textContent`, never HTML.
- The api (control-plane MAD-2684) is built in parallel; the shape here is the agreed one. A different shape is a malformed answer: the site shows the list price.

## Proof

- AC 1 offer price, struck list, one line → `test/offer.test.mjs` cycle discount and 100% cases; prod playbook (overseer)
- AC 2 longer trial replaces the trial length, price stays → `test/offer.test.mjs` longer-trial case
- AC 3 offer stays on every page → `offerCode` reads the carried `offer` parameter (`test/offer.test.mjs`; carrying is `test/analytics.test.mjs`)
- AC 4 dead code, failure, 3 s, malformed leave the site as is → `test/offer.test.mjs` null, network error, timeout, malformed cases
- AC 5 never computes → `offerTexts` only formats the answer's cents
- AC 6 JSON-LD and llms.txt keep the list price → untouched, `npm test` gates
- AC 7 Lighthouse >= 95 → `npm run lighthouse`
- No request off the production domain or without a code; an invalid code never sent; path segment encoded → `test/offer.test.mjs`

## Grill log

- Q: Why not compute the offer price from the percent? — A: the app owns pricing; the site shows its figure — Changed: nothing
- Q: Why wait for both requests before painting? — A: the offer step runs after the live price so the offer wins over it; both have the 3 s cut-off — Changed: the offer is only requested when a valid code exists
- Closed: 2026-12-02 — self-approved; shape agreed in spec R24
