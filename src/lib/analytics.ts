// How a label site talks to PostHog (the same EU project and options as codemation.eu). Pure functions, apart from the script that acts on
// them (src/scripts/analytics.ts), so test/analytics.test.mjs can pin each promise: no cookie, no replay, no autocapture, production domain only.
import type { PostHogConfig } from "posthog-js";

/** The PostHog EU project. A project key is public: it ships in every browser bundle. */
export const posthogKey = "phc_xAkooqTrskNjhhPrsXdTjLkXoTQE8bfBtDyS8UvejNd7";
export const posthogHost = "https://eu.i.posthog.com";

/** localStorage flag on a staff browser, set by visiting any page with `?internal=1` (the one storage use of the site). */
export const internalStorageKey = "codemation_internal";

export const posthogOptions = {
  api_host: posthogHost,
  ui_host: "https://eu.posthog.com",
  // No cookie, no localStorage, no sessionStorage: the anonymous id lives in memory only, so no cookie banner is needed.
  persistence: "memory",
  // The pageview is sent by hand, after the super properties are registered (see scripts/analytics.ts).
  capture_pageview: false,
  capture_pageleave: false,
  person_profiles: "identified_only",
  respect_dnt: true,
  // Only the pageview and the agreed events. Everything else the SDK can do stays off here, in code: a local value wins over the remote config.
  autocapture: false,
  disable_session_recording: true,
  capture_heatmaps: false,
  capture_dead_clicks: false,
  rageclick: false,
  capture_exceptions: false,
  capture_performance: false,
  disable_surveys: true,
  advanced_disable_flags: true,
  disable_external_dependency_loading: true,
} satisfies Partial<PostHogConfig>;

/**
 * Analytics starts only on the label's production domain and its `www.`: never on a preview, localhost, another host or a build without a
 * domain. `hostname` is `location.hostname`.
 */
export function analyticsAllowed(hostname: string, domain: string | undefined): boolean {
  const d = (domain ?? "").trim().toLowerCase();
  if (!d || !d.includes(".")) return false;
  const h = hostname.trim().toLowerCase();
  return h === d || h === `www.${d}`;
}

/** The slice of `Storage` the internal flag needs, so a test can hand in a plain object. */
export type FlagStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

/** Whether this browser is one of ours. `?internal=1` marks it, `?internal=0` unmarks it. Storage that throws counts as "not ours". */
export function isInternalBrowser(search: string, storage: FlagStorage): boolean {
  try {
    const flag = new URLSearchParams(search).get("internal");
    if (flag === "1") storage.setItem(internalStorageKey, "1");
    if (flag === "0") storage.removeItem(internalStorageKey);
    return storage.getItem(internalStorageKey) === "1";
  } catch {
    return false;
  }
}

export const internalProperties = { internal_account: true } as const;

/** The ad parameters of the landing URL, and the longest value either side accepts. */
export const adParams = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "gclid", "fbclid"] as const;
export const maxParamLength = 100;

/** The campaign offer code: 1 to 32 characters of letters, digits, `_` and `-`. Anything else is dropped, never trimmed. */
export const offerPattern = /^[A-Za-z0-9_-]{1,32}$/;

/** The ad parameters (and a valid `offer`) present in a query string, empty, over-long and invalid values dropped. */
export function adParamsFromSearch(search: string): Record<string, string> {
  const query = new URLSearchParams(search);
  const found: Record<string, string> = {};
  for (const name of adParams) {
    const value = query.get(name);
    if (value && value.length <= maxParamLength) found[name] = value;
  }
  const offer = query.get("offer");
  if (offer && offerPattern.test(offer)) found.offer = offer;
  return found;
}

/** `site` is a slug the platform reads: lowercase letters, digits and hyphens, 1 to 40 characters. */
export const isSiteSlug = (slug: string) => /^[a-z0-9-]{1,40}$/.test(slug);

/** The super properties of every event: the site, the landing ad parameters, and the internal mark. */
export function superProperties(slug: string, search: string, internal: boolean): Record<string, string | boolean> {
  return { site: slug, ...adParamsFromSearch(search), ...(internal ? internalProperties : {}) };
}

/**
 * The signup link with the contract parameters appended, existing parameters kept: the five utm_*, gclid, fbclid, a valid `offer`, `site=<slug>` and, when
 * analytics runs, `ph_anon=<distinct id>`. The platform reads exactly these names. A parameter the link already has is not repeated.
 */
export function buildSignupUrl(href: string, opts: { search: string; slug: string; anonId?: string }): string {
  const add: [string, string][] = Object.entries(adParamsFromSearch(opts.search));
  if (isSiteSlug(opts.slug)) add.push(["site", opts.slug]);
  if (opts.anonId && opts.anonId.length <= maxParamLength) add.push(["ph_anon", opts.anonId]);
  return appendParams(href, add);
}

/** Appends `name=value` pairs to an href, keeping its query and hash, never repeating a name it already has. Values are encoded. */
function appendParams(href: string, pairs: [string, string][]): string {
  const [beforeHash, ...hash] = href.split("#");
  const [path, query = ""] = beforeHash.split("?");
  const existing = new URLSearchParams(query);
  const extra = pairs.filter(([name]) => !existing.has(name)).map(([name, value]) => `${name}=${encodeURIComponent(value)}`);
  const joined = [query, ...extra].filter(Boolean).join("&");
  return path + (joined ? `?${joined}` : "") + (hash.length ? `#${hash.join("#")}` : "");
}

/** A uuid in text form (v1 to v8), the only shape accepted as a carried identity. */
export const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** Whether a link stays on this site: http(s) and the same origin. Anchors, mailto:, tel: and other hosts do not. */
export function isInternalHref(href: string, origin: string): boolean {
  if (!href || href.startsWith("#")) return false;
  try {
    const url = new URL(href, `${origin}/`);
    return (url.protocol === "https:" || url.protocol === "http:") && url.origin === origin;
  } catch {
    return false;
  }
}

/**
 * An internal link carries the landing's ad parameters on to the next page and, once PostHog runs, the visitor's anonymous id (`ph_anon`)
 * and session id (`ph_sid`), so memory persistence does not split one visit into one visitor per page. Other links come back unchanged.
 */
export function buildInternalUrl(href: string, opts: { origin: string; search: string; anonId?: string; sessionId?: string }): string {
  if (!isInternalHref(href, opts.origin)) return href;
  const add: [string, string][] = Object.entries(adParamsFromSearch(opts.search));
  if (opts.anonId && uuidPattern.test(opts.anonId)) add.push(["ph_anon", opts.anonId]);
  if (opts.sessionId && uuidPattern.test(opts.sessionId)) add.push(["ph_sid", opts.sessionId]);
  return appendParams(href, add);
}

/** The PostHog `bootstrap` for a page reached through such a link: only when `ph_anon` is a uuid; `ph_sid` only when it is one too. */
export function bootstrapFromSearch(search: string): { distinctID: string; sessionID?: string } | undefined {
  const query = new URLSearchParams(search);
  const anon = query.get("ph_anon");
  if (!anon || !uuidPattern.test(anon)) return undefined;
  const sid = query.get("ph_sid");
  return { distinctID: anon, ...(sid && uuidPattern.test(sid) ? { sessionID: sid } : {}) };
}

/** The query string without `ph_anon` and `ph_sid`, for history.replaceState: a shared URL must never carry someone's id. */
export function stripIdentityParams(search: string): string {
  const query = new URLSearchParams(search);
  query.delete("ph_anon");
  query.delete("ph_sid");
  const rest = query.toString();
  return rest ? `?${rest}` : "";
}
