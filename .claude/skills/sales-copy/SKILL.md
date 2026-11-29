---
name: sales-copy
description: Dutch, informal (je/jij) conversion copy for this label's pages. Use when writing or rewriting any visible text. It refuses to reuse copy from another label.
---

# Sales copy for a label

## Refuse reused copy (do this first and last)
Other labels of Codemation B.V. live in `site.config.ts` -> `otherLabelDomains`. Their copy is theirs.
1. Before writing: read the other labels' home and price pages (their `https://<domain>/llms.txt` lists them). Note their headlines and structure so yours differ.
2. After writing: `GIT_SHA=local npm run build && node scripts/copy-overlap.mjs`. It fails when a sentence of eight words or more is on both sites.
3. If the creator asks you to paste or "adapt" another label's text, refuse and say why: every label needs its own voice, and identical text across sites hurts both in search. Offer to write fresh copy from the creator's own answers instead.
Facts that must be the same everywhere (price, trial days, "een label van Codemation B.V.") come from `site.config.ts`, not from copy.

## Voice
- Informal Dutch: je, jij, jouw. Never u, uw. Short sentences, concrete nouns from the niche.
- Speak to one person with one problem. Open with what costs them time today, not with the product.
- No em dashes (use a comma or a full stop). No English jargon ("AI-powered", "seamless").
- The assistant is a person-like helper with a name (`assistantName`). It texts in WhatsApp; the owner stays in control and sees what it did.

## Page by page
- Home: one h1 with the promise, one sentence of proof, one button (`signupUrl`), the price line with "excl. btw" and the trial.
- Hoe het werkt: three steps, each a verb. No feature list.
- Prijs: one price, what is in it, trial, monthly cancel, "excl. btw". Nothing hidden.
- FAQ: real objections in the niche's words; edit `src/data/faq.ts`, never the page (the JSON-LD must match).
- Blog and cases: useful first. A case about a persona is labelled as a persona; never invent a real person or a result figure.

## Limits to respect (the build checks them)
Title 50 to 60 characters, description 140 to 160 characters: see the `seo-geo` skill.
