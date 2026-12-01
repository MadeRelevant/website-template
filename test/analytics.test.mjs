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

test("offer is forwarded with the utm parameters and alone", () => {
  assert.equal(buildSignupUrl(signup, { search: "?utm_source=facebook&offer=ZOMER-25_a", slug: "woefje" }), `${signup}?utm_source=facebook&offer=ZOMER-25_a&site=woefje`);
  assert.equal(buildSignupUrl(signup, { search: "?offer=ABC", slug: "woefje" }), `${signup}?offer=ABC&site=woefje`);
});

test("offer is dropped when empty, too long or with other characters", () => {
  for (const bad of ["", "x".repeat(33), "a b", "a.b", "a%26b=1", "é", "a/b"]) {
    assert.deepEqual(adParamsFromSearch(`?offer=${encodeURIComponent(bad)}`), {}, bad);
  }
  assert.equal(adParamsFromSearch(`?offer=${"x".repeat(32)}`).offer, "x".repeat(32));
});

test("offer is not repeated when the link already has it", () => {
  assert.equal(buildSignupUrl(`${signup}?offer=OLD`, { search: "?offer=NEW", slug: "woefje" }), `${signup}?offer=OLD&site=woefje`);
  const once = buildSignupUrl(signup, { search: "?offer=NEW", slug: "woefje" });
  assert.equal(buildSignupUrl(once, { search: "?offer=NEW", slug: "woefje" }), once);
});

import { bootstrapFromSearch, buildInternalUrl, isInternalHref, stripIdentityParams } from "../src/lib/analytics.ts";

const origin = "https://woefje.nl";
const anon = "0190a1b2-c3d4-7e5f-8a6b-1c2d3e4f5a6b";
const sid = "0190a1b2-c3d4-7e5f-9a6b-1c2d3e4f5a6c";

test("only same-origin http(s) links are internal", () => {
  for (const h of ["/prijs/", "prijs/", "https://woefje.nl/faq/", "/faq/?x=1#a"]) assert.equal(isInternalHref(h, origin), true, h);
  for (const h of ["#top", "", "mailto:a@b.nl", "tel:0612", "https://www.woefje.nl/", "https://mijn.woefje.nl/sign-up", "https://example.com/", "javascript:void(0)"]) assert.equal(isInternalHref(h, origin), false, h);
});

test("internal links carry the ad parameters, ph_anon and ph_sid, keeping existing params and the hash", () => {
  const opts = { origin, search: "?utm_source=facebook&gclid=G&junk=1", anonId: anon, sessionId: sid };
  assert.equal(buildInternalUrl("/prijs/", opts), `/prijs/?utm_source=facebook&gclid=G&ph_anon=${anon}&ph_sid=${sid}`);
  assert.equal(buildInternalUrl("/faq/?a=1#q", opts), `/faq/?a=1&utm_source=facebook&gclid=G&ph_anon=${anon}&ph_sid=${sid}#q`);
});

test("internal links: no duplicates, no ids when analytics is not running or ids are malformed, other links untouched", () => {
  const first = buildInternalUrl("/prijs/", { origin, search: "?utm_source=a", anonId: anon });
  assert.equal(buildInternalUrl(first, { origin, search: "?utm_source=a", anonId: anon, sessionId: sid }), `/prijs/?utm_source=a&ph_anon=${anon}&ph_sid=${sid}`);
  assert.equal(buildInternalUrl("/prijs/", { origin, search: "?utm_source=a" }), "/prijs/?utm_source=a");
  assert.equal(buildInternalUrl("/prijs/", { origin, search: "", anonId: "not-a-uuid" }), "/prijs/");
  assert.equal(buildInternalUrl("https://example.com/x", { origin, search: "?utm_source=a", anonId: anon }), "https://example.com/x");
  assert.equal(buildInternalUrl("https://mijn.woefje.nl/sign-up", { origin, search: "?utm_source=a" }), "https://mijn.woefje.nl/sign-up");
});

test("bootstrap needs a uuid ph_anon; ph_sid only counts when it is a uuid too", () => {
  assert.deepEqual(bootstrapFromSearch(`?ph_anon=${anon}&ph_sid=${sid}`), { distinctID: anon, sessionID: sid });
  assert.deepEqual(bootstrapFromSearch(`?ph_anon=${anon}&ph_sid=nope`), { distinctID: anon });
  for (const s of ["", "?utm_source=a", "?ph_anon=", "?ph_anon=abc", `?ph_anon=${anon}x`, `?ph_sid=${sid}`, "?ph_anon=<script>"]) assert.equal(bootstrapFromSearch(s), undefined, s);
});

test("the ids leave the address bar, the ad parameters stay", () => {
  assert.equal(stripIdentityParams(`?utm_source=a&ph_anon=${anon}&ph_sid=${sid}&x=1`), "?utm_source=a&x=1");
  assert.equal(stripIdentityParams(`?ph_anon=${anon}`), "");
});

test("offer survives navigation between pages like the utm parameters", () => {
  assert.equal(buildInternalUrl("/prijs/", { origin: "https://woefje.nl", search: "?utm_source=a&offer=ZOMER" }), "/prijs/?utm_source=a&offer=ZOMER");
});
