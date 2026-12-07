# Plan — MAD-2692 A label site shows the running sale without a code

Ticket: https://linear.app/maderelevant/issue/MAD-2692
Control plane: MAD-2691 (codemation-control-plane #4238): `GET /api/public/prices` carries `sale` (null when none), `GET /api/public/offer/<code>` carries `line`.

## Files

- docs/plans/MAD-2692/mad-2692-a-label-site-shows-the-running-sale-without-a.md
- CLAUDE.md
- src/lib/offer.ts
- src/scripts/live-price.ts
- test/offer.test.mjs

## Where the rules live

- "what a well-formed sale is; anything else is no sale" → `src/lib/offer.ts` `parseSale` (shares `parseBody` with the code's `parseOffer`; a sale without a ready line is malformed)
- "the app's ready line in the page's language; the site writes no offer copy" → `pickLine`, used by `offerTexts` (code) and `saleTexts` (sale). The older wording stays only as `legacyLine`, the fallback for a code answer without a `line`
- "what each offer kind shows (price, trial)" → `kindTexts`, the one switch over the kinds, shared by code and sale
- "a confirmed code wins; a dead code or no code shows the sale; a failed lookup shows the normal price" → `pickTexts` over `lookupOffer`'s `offer | dead | failed`
- "no extra request": the sale is read from the price answer the site already fetches (`fetchPrices`); the hooks (`data-live-price`, `data-list-price`, `data-offer-line`) are those of MAD-2685, no markup change
- "a sale is only trusted next to a well-formed list price" → `fetchPrices` (`monthlyCents` first)
- Ratchets moved: none (Lighthouse >= 95)

## Variation points

- Offer kinds: still `kindTexts` in `src/lib/offer.ts`, one case per kind; sale and code both follow.
- Languages: `pickLine(line, lang)` reads `document.documentElement.lang`; the site is `nl` today, `en` is used when a page is English and the answer has it.

## Order of work

1. [x] Helpers (`parseSale`, `saleTexts`, `pickLine`, `lookupOffer`, `pickTexts`, `fetchPrices`), the script wiring, tests, CLAUDE.md → verify: `npm test`, `GIT_SHA=local npm run build`, Lighthouse mobile with a sale running. Lighthouse was run against a local https stub (fietsfix.example mapped to 127.0.0.1, a sale in the price answer): 8 pages, median >= 96 in every category, max CLS 0.084.

## Risks

- Layout shift: the struck price and the line now appear after load for every visitor while a sale runs (before: only with a code). They are the hidden hooks of MAD-2685; Lighthouse is run with a sale served to measure it.
- A code lookup that is slow keeps the sale back for up to the 3 s cut-off (sale and code are applied together, so the sale never shows then flips to the code). After a failure the normal price shows, not the sale.
- A page with offer hooks but no price element now also reads the price answer (one request, the same URL, to fill the hooks with a sale).
- Text is set with `textContent`, never HTML; the line is printed as the app sent it.

## Proof

- AC 1 sale price, struck list, the app's line → `test/offer.test.mjs` "a sale and no code", "the line is the app's"; prod playbook (overseer)
- AC 2 no copy of its own, for a code too → "the line is the app's" (a code's line; the old wording only without a `line`)
- AC 3 code wins; no sale unchanged; never blank; no extra request → "a confirmed code wins", "a dead code shows the sale", "a code lookup that fails", "no sale", "a malformed sale"; one `fetchPrices` read
- AC 4 Lighthouse mobile >= 95 with a sale running → `npm run lighthouse` against a stub that answers a sale (report in the hand-back)
- Required cases (sale only, sale + code, sale + dead code, no sale, malformed sale) → the tests named above
- Carry-over (lookup error does not show the sale over the code) → "a code lookup that fails"

## Grill log

- Q: A code lookup errors (network, 5xx, malformed): sale or normal price? — A: normal price; only a well-formed `{ offer: null }` is a dead code — Changed: `lookupOffer` returns `offer | dead | failed`
- Q: A sale and a code in flight: paint the sale first? — A: no, both are awaited, so the sale never flashes before a code's offer — Changed: nothing
- Q: Why must a sale carry a line? — A: the site writes no offer copy; without it the sale is malformed and the list price stays — Changed: `parseSale`
- Closed: 2026-12-07 — self-approved; shape agreed in MAD-2691
