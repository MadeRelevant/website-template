# Pilot log

Every snag met while making a label site from this template: what went wrong, where it was fixed (template, skill, infra, CLI), and how many minutes it cost. The template gets fixed from this table.

| Snag | Where fixed | Minutes lost |
| --- | --- | --- |
| Template had no visual sections (phone chat, tiles, steps, price card, CTA); the first label (Woefje) needed them | Template: `src/components/sections/`, `siteConfig.home`, theme `cta`/`ctaInk`/`card`/`headingFont`, setup and new-page skills | 90 |
| Price lived in two places (config and the app's price): a change on one side showed the wrong price on the site | Live price script and the `checkLivePrice` build gate (MAD-2660) | 0 |
