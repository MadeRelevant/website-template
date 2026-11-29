# Label site template

The template for the marketing site of a Codemation label: a fast, static Dutch site (home, hoe het werkt, prijs, FAQ, blog, cases) with SEO and generative-engine gates that fail the build, a Lighthouse mobile gate of 95 or higher, and a CI pipeline that ships a static nginx image to GHCR and writes its tag into `deploy/site.yaml` for the gitops chart.

## Create a site from the template in 5 steps

1. **Create the repo.** On GitHub press "Use this template" and create `MadeRelevant/<label>` (the image will be `ghcr.io/maderelevant/site-<label>`). Clone it.
2. **Run the setup.** Open the clone in Claude Code and say "set up the site": the `setup` skill asks you one question at a time (niche, audience, name, domain, assistant, tone, price, trial, theme, testimonial persona), writes `site.config.ts` and all copy, runs the gates and opens a pull request.
3. **Check the pull request.** CI builds the site, runs the launch gates, the gate tests and Lighthouse mobile (all four categories 95 or higher on every page). Replace the placeholder `public/og.png` with a designed 1200x630 PNG and merge.
4. **Let main ship.** On merge CI pushes `ghcr.io/maderelevant/site-<label>:main-<sha>` and commits the tag into `deploy/site.yaml`. Make the package public once.
5. **Go live.** Follow the `launch-checklist` skill: the domain line in infra, the repo topic `codemation-site`, the operator CLI steps (partner, brand, offer, address, templates) and the Cloudflare nameservers. Log your snags in `PILOT-LOG.md`.

## Locally

```
npm install
GIT_SHA=local npm run build      # build + launch gates
npm test                         # the gates, proven against failing fixtures
CHROME_PATH=/path/to/chrome npm run lighthouse
```

Node 24 or newer. See `CLAUDE.md` for the rules and the list of gates.
