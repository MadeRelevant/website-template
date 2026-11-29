# Plan — MAD-2635 The website template and the Codemation labels page

Ticket: https://linear.app/maderelevant/issue/MAD-2635
Spec: https://linear.app/maderelevant/document/spec-a-labels-niche-site-goes-live-with-only-name-theme-and-domain-e4a1a834ce5f

## Files
- site.config.ts
- src/**
- public/**
- scripts/**
- test/**
- .claude/skills/**
- .github/workflows/site.yml
- deploy/site.yaml
- Dockerfile
- nginx.conf
- astro.config.mjs
- lighthouserc.cjs
- package.json
- package-lock.json
- tsconfig.json
- CLAUDE.md
- README.md
- PILOT-LOG.md
- .gitignore
- .dockerignore
- docs/plans/MAD-2635/**

## Where the rules live
- "a page ships only with title 50–60, description 140–160, one h1, canonical, JSON-LD, hreflang-free nl" → `scripts/gates.mjs` (run inside `npm run build`)
- "the built site has sitemap, robots allowing AI bots, llms.txt, a 404 marked noindex" → `scripts/check-site.mjs`
- "a new label's copy may not reuse another label's sentences" → `scripts/copy-overlap.mjs`
- "every site links Codemation once (footer, honest 'een merk van Codemation B.V.')" → `src/components/Footer.astro` + gate
- Ratchets moved: none (new repo)

## Variation points
- labels (each a repo made from this template) → data in `site.config.ts` + `deploy/site.yaml`; the next label touches only those two files and its copy

## Order of work
1. [x] template: Astro + Tailwind, gates with failing fixtures, Lighthouse CI, nginx image + deploy tag, skills → verify: `npm run build`, `npm test` (30/30), Lighthouse 100 on 8 pages, docker run 200/301/404
2. [x] codemation-website /labels page (separate repo PR)

## Risks
- The publish job pushes the deploy tag straight to main; a site repo with a main ruleset blocks it. Known at the first Woefje merge (M1 playbook).
- Lighthouse needs a localhost-canonical build (`dist-lighthouse`); canonical audit compares hostnames.

## Proof
- AC template builds and gates refuse bad pages → `test/gates.test.mjs`, `test/copy-overlap.test.mjs` + fixtures
- AC Lighthouse ≥ 95 mobile → CI job `Build, gates, Lighthouse`
- AC live on merge → M1 playbook on the Woefje repo (MAD-2637)

## Grill log
- Q: should the template repo itself deploy? — A: no; it never carries the `codemation-site` topic, only repos made from it do — Changed: nothing
- Q: client JS? — A: none; static pages keep Lighthouse at 100 — Changed: nothing
- Closed: 2026-11-29 — self-approved (no plan-review label; tripwires checked: migration, export surface, cross-boundary type, multi-repo (two repos, the spec names it), estimate, variation pattern — none fired)
