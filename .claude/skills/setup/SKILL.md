---
name: setup
description: Turn this template into a real label site. Grills the creator one question at a time, then writes site.config.ts and the copy of every page (with sales-copy and seo-geo), runs the gates and opens a pull request. Use right after a repo is created from the template, or when the creator says "set up the site".
---

# Set up a label site

You are in a fresh copy of the template. `site.config.ts` still holds the example label (Fietsfix). Do not edit anything before the interview is done.

## 1. Interview: one question at a time
Ask one question, wait for the answer, then ask the next. Offer your own suggestion with each question so the creator can just say yes. Collect:
1. Niche: which trade or group is this for, and what costs them time today?
2. Audience: who exactly reads the site (owner of a one-person shop, a team of five)?
3. Name of the label (check it is free: search the web and the KvK register).
4. Domain (`<name>.nl`). The app will be `mijn.<domain>`.
5. Assistant name (a short first name that fits the niche).
6. Tone: how formal, humour or not (always informal Dutch, je/jij).
7. Price per month excl. VAT, and trial days.
8. Theme: brand colour, a darker shade, call-to-action colour (`cta`) with its text colour (`ctaInk`), card colour, body font and heading font. System fonts, or self-hosted ones (`@fontsource/*`, latin subset, only the weights used, imported in `src/styles/fonts.css`): never a Google Fonts CDN, Lighthouse. Check contrast: white text on the brand colour and `ctaInk` on `cta` must be 4.5:1 or better.
9. Testimonial persona: a made-up but plausible owner for the case page, labelled as a persona. Never a real person without their written yes.
10. The home page words: headline (two short lines), one subline, the example WhatsApp chat (4 messages, the owner's business as the title), three tiles, three steps, price bullets. Visuals and value over text, about 230 words on the home page. Never invent customers, quotes or numbers.
Also ask for the partner id (`labelPartnerId`) if the operator already made one; otherwise leave the placeholder and say so.

## 2. Write
- `site.config.ts`: all values from the interview, `signupUrl` = `https://mijn.<domain>/sign-up`, `otherLabelDomains` = the live labels (ask the operator, or read the Labels page of codemation.eu), `kvk` stays Codemation B.V.'s, `slug` = the brand in lowercase `[a-z0-9-]{1,40}` (the `site` of analytics, see `docs/analytics.md`).
- `deploy/site.yaml`: set `domain`.
- `site.config.ts` `home`: `headline`, `subline`, `chat` (title, subtitle, avatar, messages), `cta`, `tiles` (icon: chat, calendar, bell, check, clock, euro), `steps`, `price`. The home page (`src/pages/index.astro`) is built from the section components in `src/components/sections/` (PhoneChat, IconTiles, Steps, PersonaPhoto, PriceCard, Faq, CtaBlock); change the config and the copy, not the components. `home.persona` (real photo and real quote) stays out until they exist: PersonaPhoto then renders nothing. Replace `src/components/LogoMark.astro` and `public/favicon.svg` with the label's mark.
- Copy for every page: home, hoe-het-werkt, prijs, faq (`src/data/faq.ts`), the blog posts and the case in `src/content/`, 404, the header links. Follow the `sales-copy` skill (including its refusal to reuse another label's copy) and the `seo-geo` skill (title 50 to 60, description 140 to 160 characters). Replace every example sentence; nothing about bikes or "Sam" may remain unless it is this label's niche.
- `npm run og` for the placeholder og image, then tell the creator to replace `public/og.png` with a designed 1200x630 PNG.
- `README.md` title and `CLAUDE.md` mention of the example label.

## 3. Prove
1. `npm install`
2. `GIT_SHA=local npm run build` (build and gates), fix copy until it passes
3. `npm test`
4. `CHROME_PATH=<chrome> npm run lighthouse`: all four categories 95 or higher on every page
5. `node scripts/copy-overlap.mjs`

## 4. Open the pull request
Make a branch `setup/<name>`, commit, push it, then open the pull request with `gh pr create` and put the interview answers in the body. CI runs the same checks. Finish by pointing the creator to the `launch-checklist` skill. Log every snag in `PILOT-LOG.md`.
