// The pure parts of src/lib/analytics.ts: when analytics may start, the SDK options (each one a privacy promise), the internal mark, and the
// signup link contract with the platform (utm_*, gclid, fbclid, site, ph_anon).
import assert from "node:assert/strict";
import { test } from "node:test";
import { adParamsFromSearch, analyticsAllowed, buildSignupUrl, internalStorageKey, isInternalBrowser, posthogOptions, superProperties } from "../src/lib/analytics.ts";
import { siteConfig } from "../site.config.ts";

test("analytics starts on the production domain and its www, nowhere else", () => {
  const d = "woefje.nl";
  assert.equal(analyticsAllowed("woefje.nl", d), true);
  assert.equal(analyticsAllowed("www.woefje.nl", d), true);
  assert.equal(analyticsAllowed("WWW.Woefje.NL", d), true);
  for (const host of ["localhost", "127.0.0.1", "preview-123.woefje.pages.dev", "mijn.woefje.nl", "woefje.nl.evil.com", "other.nl", "evilwoefje.nl"]) assert.equal(analyticsAllowed(host, d), false, host);
  assert.equal(analyticsAllowed("woefje.nl", ""), false);
  assert.equal(analyticsAllowed("localhost", undefined), false);
  assert.equal(analyticsAllowed("localhost", "localhost"), false);
});

test("the SDK options keep every unused capture kind off and persistence in memory", () => {
  assert.equal(posthogOptions.persistence, "memory");
  assert.equal(posthogOptions.person_profiles, "identified_only");
  assert.equal(posthogOptions.respect_dnt, true);
  assert.equal(posthogOptions.capture_pageview, false);
  for (const k of ["autocapture", "capture_heatmaps", "capture_dead_clicks", "rageclick", "capture_exceptions", "capture_performance"]) assert.equal(posthogOptions[k], false, k);
  for (const k of ["disable_session_recording", "disable_surveys", "advanced_disable_flags", "disable_external_dependency_loading"]) assert.equal(posthogOptions[k], true, k);
});

test("?internal=1 marks the browser, ?internal=0 unmarks it, broken storage means not ours", () => {
  const data = new Map();
  const storage = { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v), removeItem: (k) => data.delete(k) };
  assert.equal(isInternalBrowser("", storage), false);
  assert.equal(isInternalBrowser("?internal=1", storage), true);
  assert.equal(data.get(internalStorageKey), "1");
  assert.equal(isInternalBrowser("", storage), true);
  assert.equal(isInternalBrowser("?internal=0", storage), false);
  const broken = { getItem() { throw new Error("blocked"); }, setItem() { throw new Error("blocked"); }, removeItem() { throw new Error("blocked"); } };
  assert.equal(isInternalBrowser("?internal=1", broken), false);
});

test("the example config has a valid analytics slug", () => {
  assert.match(siteConfig.slug, /^[a-z0-9-]{1,40}$/);
});

test("super properties carry the site, the ad parameters present, and the internal mark", () => {
  assert.deepEqual(superProperties("woefje", "?utm_source=facebook&utm_campaign=a1&gclid=g&fbclid=f&other=x", false), { site: "woefje", utm_source: "facebook", utm_campaign: "a1", gclid: "g", fbclid: "f" });
  assert.deepEqual(superProperties("woefje", "", true), { site: "woefje", internal_account: true });
  assert.deepEqual(adParamsFromSearch(`?utm_term=${"x".repeat(101)}&utm_medium=`), {});
});

const signup = "https://mijn.woefje.nl/sign-up";
test("the signup link gets the ad parameters, site and ph_anon", () => {
  const url = buildSignupUrl(signup, { search: "?utm_source=facebook&utm_medium=paid_social&utm_campaign=a1&utm_content=v2&utm_term=t&gclid=G&fbclid=F", slug: "woefje", anonId: "abc-123" });
  assert.equal(url, `${signup}?utm_source=facebook&utm_medium=paid_social&utm_campaign=a1&utm_content=v2&utm_term=t&gclid=G&fbclid=F&site=woefje&ph_anon=abc-123`);
});

test("existing parameters and the hash are kept", () => {
  const url = buildSignupUrl(`${signup}?plan=pro#top`, { search: "?utm_source=google", slug: "woefje", anonId: "x" });
  assert.equal(url, `${signup}?plan=pro&utm_source=google&site=woefje&ph_anon=x#top`);
});

test("values are encoded with encodeURIComponent", () => {
  const url = buildSignupUrl(signup, { search: `?utm_campaign=${encodeURIComponent("zomer actie&co=1")}`, slug: "woefje", anonId: "a b" });
  assert.equal(url, `${signup}?utm_campaign=zomer%20actie%26co%3D1&site=woefje&ph_anon=a%20b`);
});

test("values over 100 characters are dropped", () => {
  const url = buildSignupUrl(signup, { search: `?utm_source=${"x".repeat(101)}&utm_medium=ok`, slug: "woefje", anonId: "y".repeat(101) });
  assert.equal(url, `${signup}?utm_medium=ok&site=woefje`);
  assert.equal(buildSignupUrl(signup, { search: `?utm_source=${"x".repeat(100)}`, slug: "woefje" }), `${signup}?utm_source=${"x".repeat(100)}&site=woefje`);
});

test("without analytics running there is no ph_anon, but the ad parameters and site still pass", () => {
  assert.equal(buildSignupUrl(signup, { search: "?utm_source=facebook", slug: "woefje" }), `${signup}?utm_source=facebook&site=woefje`);
  assert.equal(buildSignupUrl(signup, { search: "", slug: "woefje" }), `${signup}?site=woefje`);
});

test("rebuilding from the original link never duplicates a parameter", () => {
  const once = buildSignupUrl(signup, { search: "?utm_source=a", slug: "woefje" });
  assert.equal(buildSignupUrl(once, { search: "?utm_source=a", slug: "woefje", anonId: "z" }), `${signup}?utm_source=a&site=woefje&ph_anon=z`);
});
