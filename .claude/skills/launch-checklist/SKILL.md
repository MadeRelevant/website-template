---
name: launch-checklist
description: The steps to put a finished label site live: infra domain line, repo topic, operator CLI setup of the label's partner, brand, offer, address and templates, Cloudflare nameservers, first deploy. Use when the site PR is merged and the label goes live, or when the creator asks what is left.
---

# Launch checklist

Work through it in order and tick each step off with the creator. Steps 3 and 4 need an operator or access to the other repos; say so instead of improvising. Never run `codemation` against production without the `sdlc:operate-platform` rules (profile, `--yes`).

1. Site merged: the `Site` workflow on `main` is green, the image `ghcr.io/maderelevant/site-<repo>:main-<sha>` exists and `deploy/site.yaml` has its tag (a commit `deploy: main-<sha> [skip ci]`). After the first main build, set the GHCR package `site-<repo>` visibility to public (GitHub -> package settings), and make sure the main branch ruleset lets GitHub Actions push `deploy/site.yaml`.
2. Repo topic: add the topic `codemation-site` to this GitHub repository (the gitops side finds label sites by it).
3. Infra (`MadeRelevant/infra`, OpenTofu): add the label's domain to the label-domains line, open a PR and apply after review. This creates the DNS zone, the TLS certificate and the ingress hosts `<domain>`, `www.<domain>` and `mijn.<domain>`.
4. Operator CLI, per label (confirm the exact verbs with `codemation reference`; only `address` and `partner` commands are in the CLI docs today):
   - partner: `partner grant` for the label's house client; note the partner id and put it in `site.config.ts` -> `labelPartnerId`;
   - brand: name, colours and logo of the white-label app, matching the `site.config.ts` theme;
   - offer: the plan at `priceMonthlyExclVatCents` excl. VAT with `trialDays` of free trial, test mode on until go-live;
   - address: `address bind-partner-subdomain <partnerId> mijn` so `mijn.<domain>` serves the partner's app, then check that `signupUrl` opens the sign-up;
   - templates: mail and WhatsApp templates in the label's name and voice (the sender is the label, the footer says "een label van Codemation B.V.").
5. Cloudflare: at the registrar, set the domain's nameservers to the two Cloudflare nameservers shown for the zone (tofu output), and wait until the zone is active.
6. Prove it: open `https://<domain>/`, check that `<meta name="build-sha">` equals the deployed commit, open `/robots.txt`, `/llms.txt` and `/sitemap-index.xml`, and click through `signupUrl` to a real sign-up on `mijn.<domain>` in a browser. A green deploy job is not a rollout: confirm the pods are Ready on the new tag.
7. Tell Codemation: add the domain to `otherLabelDomains` in the template's `site.config.ts` and to the Labels page on codemation.eu (`src/data/labels.ts` in the website repo).
8. Write the snags you hit in `PILOT-LOG.md` (snag, where fixed, minutes lost) so the template improves.
