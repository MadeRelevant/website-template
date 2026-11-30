# MAD-2647: Inloggen link and the label's own legal links

Ticket: https://linear.app/maderelevant/issue/MAD-2647

## Story

Existing customers cannot find the login, and the footer legal links jump to another brand (codemation.eu). The header and footer get a quiet
"Inloggen" link; terms and privacy point at the label's own app.

## Files

- `site.config.ts`
- `src/components/Header.astro`
- `src/components/Footer.astro`
- `test/links.test.mjs`
- `docs/plans/MAD-2647/mad-2647-label-login-and-legal.md`

## Where the rules live

- URLs are derived once in `site.config.ts` (`signinUrl`, `termsUrl`, `privacyUrl`, next to `signupUrl`).
- `src/scripts/analytics.ts` only rewrites links starting with `signupUrl`; `signinUrl` does not, and `mijn.<domain>` is not an internal link.

## Variation points

- None: every label gets the links from its own `domain`.

## Order of work

1. Config fields. 2. Header link (visible on phone, next to the CTA). 3. Footer links. 4. Test.

## Risks

- `mijn.<domain>/terms` and `/privacy` must exist in the white-label app (served by the control plane, separate change).

## Proof

`npm test`, `GIT_SHA=local npm run build` (gates), and header and footer screenshots at 1440x900 and 390x844.
