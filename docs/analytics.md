# Analytics

PostHog EU (same project and public key as codemation.eu), set up in `src/lib/analytics.ts` and run by `src/scripts/analytics.ts`. No cookie and no storage (`persistence: "memory"`), so no cookie banner. Every capture kind the site does not use is off in code: autocapture, session recording, heatmaps, dead and rage clicks, exceptions, performance, surveys, feature flags, external dependency loading. `respect_dnt` is on. `posthog-js` loads with a dynamic import after `load`, when the browser is idle, never render-blocking.

It starts only on the label's production domain (`siteConfig.domain`) and its `www.`. Previews, localhost, other hosts and builds without a domain send nothing (`analyticsAllowed`).

`?internal=1` marks your own browser (the one use of localStorage, key `codemation_internal`): its events carry `internal_account: true`. `?internal=0` removes the mark. Filter those out in PostHog.

Per label: `siteConfig.slug` (`[a-z0-9-]{1,40}`) is the `site` property. Set it in the setup step.

## Events

Every event carries the super properties `site`, the landing `utm_source`, `utm_medium`, `utm_campaign`, `utm_content`, `utm_term`, `gclid`, `fbclid` (when present and at most 100 characters), and `internal_account: true` on a marked browser.

| Event | When | Extra properties |
| --- | --- | --- |
| `$pageview` | Once per page load | none |
| `cta_click` | Click on a signup button with `data-cta="<location>"` | `cta_location`: `header`, `hero`, `price`, `page-end` (CtaBlock `location` prop) |
| `faq_opened` | A FAQ question is opened | `question_index` (position in the list, never the text) |
| `price_seen` | The price section (`data-price`) is half in view, once per page load | none |

Nothing else is sent. No form or content text, ever. The ad parameters come from the landing URL and are kept on the way through the site (see Internal links).

## Internal links

Memory persistence forgets everything on the next page load, so every same-origin link (not the signup link, not external links, not `#anchors`) is rewritten, from its original href, to carry the landing's `utm_*`, `gclid` and `fbclid` and, once PostHog runs, `ph_anon=<distinct id>` and `ph_sid=<session id>`. The next page bootstraps PostHog from them (`bootstrap.distinctID` / `sessionID`) only when they are UUIDs; anything else is ignored. It then removes `ph_anon` and `ph_sid` from the address bar with `history.replaceState`, so a shared URL never carries someone's id. The ad parameters stay in the URL. One visit is therefore one visitor and one session across pages, and the signup link on the last page still carries the campaign and `ph_anon`.

## Signup link contract

Every link starting with `siteConfig.signupUrl` (`https://mijn.<domain>/sign-up`) is rewritten in the browser, from its original href, with these plain query parameters appended, existing ones kept (`buildSignupUrl`):

`utm_source`, `utm_medium`, `utm_campaign`, `utm_content`, `utm_term`, `gclid`, `fbclid`, `offer` (from the landing URL, when present; `offer` only as 1 to 32 characters of `A-Za-z0-9_-`), `site=<slug>`, `ph_anon=<posthog distinct id>`.

Values use `encodeURIComponent`; a value over 100 characters is dropped. Without analytics running (not production) the ad parameters and `site` still pass, `ph_anon` does not. The platform reads exactly these names: do not rename them. A new signup button needs only `href={siteConfig.signupUrl}` plus `data-cta="<location>"`.

## Funnel per campaign

In PostHog, Product analytics, Funnel, with these steps in order:

1. `$pageview`
2. `cta_click`
3. `signed_up` (sent by the platform, linked through `ph_anon`)
4. `subscription_started` (platform)

Break down by `site`, then by `$initial_utm_campaign` (and `$initial_utm_content` for the variant). Filter `internal_account` is not set. Steps 3 and 4 only join steps 1 and 2 when the visitor came through a link that carried `ph_anon`.

## Ad URL convention

`https://<domain>/?utm_source=facebook|instagram|google&utm_medium=paid_social|cpc&utm_campaign=<code>&utm_content=<variant>`

- `utm_source`: `facebook`, `instagram` or `google`.
- `utm_medium`: `paid_social` (Meta) or `cpc` (Google search).
- `utm_campaign`: the campaign code, e.g. `a01`.
- `utm_content`: the creative variant, e.g. `v01`.
- `utm_term`: the keyword, search ads only. Meta and Google add `fbclid` and `gclid` themselves.
