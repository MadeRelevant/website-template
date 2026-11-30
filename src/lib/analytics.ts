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

/** The ad parameters present in a query string, empty and over-long values dropped. */
export function adParamsFromSearch(search: string): Record<string, string> {
  const query = new URLSearchParams(search);
  const found: Record<string, string> = {};
  for (const name of adParams) {
    const value = query.get(name);
    if (value && value.length <= maxParamLength) found[name] = value;
  }
  return found;
}

/** `site` is a slug the platform reads: lowercase letters, digits and hyphens, 1 to 40 characters. */
export const isSiteSlug = (slug: string) => /^[a-z0-9-]{1,40}$/.test(slug);

/** The super properties of every event: the site, the landing ad parameters, and the internal mark. */
export function superProperties(slug: string, search: string, internal: boolean): Record<string, string | boolean> {
  return { site: slug, ...adParamsFromSearch(search), ...(internal ? internalProperties : {}) };
}

/**
 * The signup link with the contract parameters appended, existing parameters kept: the five utm_*, gclid, fbclid, `site=<slug>` and, when
 * analytics runs, `ph_anon=<distinct id>`. The platform reads exactly these names. A parameter the link already has is not repeated.
 */
export function buildSignupUrl(href: string, opts: { search: string; slug: string; anonId?: string }): string {
  const [beforeHash, ...hash] = href.split("#");
  const [path, query = ""] = beforeHash.split("?");
  const existing = new URLSearchParams(query);
  const add: [string, string][] = Object.entries(adParamsFromSearch(opts.search));
  if (isSiteSlug(opts.slug)) add.push(["site", opts.slug]);
  if (opts.anonId && opts.anonId.length <= maxParamLength) add.push(["ph_anon", opts.anonId]);
  const extra = add.filter(([name]) => !existing.has(name)).map(([name, value]) => `${name}=${encodeURIComponent(value)}`);
  const joined = [query, ...extra].filter(Boolean).join("&");
  return path + (joined ? `?${joined}` : "") + (hash.length ? `#${hash.join("#")}` : "");
}
