# MAD-2653: A label site forwards the offer in an ad link to its sign-up button

## Story

A campaign ad links to a label site with `?offer=<CODE>` next to the utm parameters. Today the sign-up links drop `offer`. Every sign-up link
carries it when the landing URL had one, so the app can apply the offer.

## Files

- `src/lib/analytics.ts`
- `test/analytics.test.mjs`
- `docs/analytics.md`
- `docs/plans/MAD-2653/mad-2653-a-label-site-forwards-the-offer-in-an-ad-link-to.md`

## Where the rules live

- `adParamsFromSearch` in `src/lib/analytics.ts` is the one place that reads ad parameters from the landing URL. `offer` is read there, with its own check (1 to 32 characters of `A-Za-z0-9_-`, else dropped).
- `buildSignupUrl` (sign-up links) and `buildInternalUrl` (links between pages) already append `adParamsFromSearch`; `appendParams` never repeats a name. No change to `src/scripts/analytics.ts`: no new client JavaScript.

## Variation points

- none — every label forwards the offer the same way; the platform owns what a code means.

## Order of work

1. [x] Read `offer` in `adParamsFromSearch`; tests (with utm, alone, too long, bad characters, not repeated, kept across internal links); note in `docs/analytics.md`. Done: `offerPattern` exported from `src/lib/analytics.ts`; `offer` also rides along as a super property.

## Risks

- `offer` also becomes a super property on events (it travels with the ad parameters); harmless, valid codes only.
- The app side must read `offer` on sign-up: out of scope here.

## Proof

`npm test` and `GIT_SHA=local npm run build`.

## Grill log

- Q: Which characters and length are accepted? — A: 1 to 32 of `A-Za-z0-9_-`; anything else is dropped, not truncated. — Changed: own pattern, not the 100 limit of the other params.
- Q: How does it survive page changes? — A: like the utm parameters: internal links are rewritten from the landing search by the existing script. — Changed: nothing in the script.
- Q: Repeated when the link already has `offer`? — A: no, `appendParams` skips existing names. — Changed: test pins it.
- Closed: 2026-12-01 — self-approved (no plan-review label; tripwires checked: migration, export surface, cross-boundary type, multi-repo, estimate, variation pattern — none fired)
