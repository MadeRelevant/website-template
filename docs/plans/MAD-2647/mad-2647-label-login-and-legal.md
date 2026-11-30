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

0. Header name as written (no lowercase), semibold like the app. 1. Config fields. 2. Header link (visible on phone, next to the CTA). 3. Footer links. 4. Test.

## Risks

- `mijn.<domain>/terms` and `/privacy` must exist in the white-label app: checked 2026-11-30, both answer 200 on mijn.woefje.nl.

## Proof

`npm test`, `GIT_SHA=local npm run build` (gates), and header and footer screenshots at 1440x900 and 390x844.

## Grill log

- Q: Approve this plan for the website and template PRs ("Inloggen" in header, phone too, and footer → mijn.<domain>/sign-in; terms/privacy → mijn.<domain>/terms and /privacy; drop "Meer over Codemation"; keep one "label van Codemation B.V." line)? — A: Approve. — Changed: nothing.
- Q: OK to leave the logo lettering mismatch (site "woefje" lowercase vs app "Woefje") out of this round? — A: not selected, so fix it. — Changed: the header shows the name as written, semibold like the app.
- Closed: 2026-11-30 — Chris — approved
