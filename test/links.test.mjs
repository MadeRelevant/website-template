// The login and legal links of the header and footer: derived from site.config (so every label gets its own), never another brand's site,
// and never rewritten as a signup link by src/scripts/analytics.ts.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { buildInternalUrl } from "../src/lib/analytics.ts";
import { origin, siteConfig } from "../site.config.ts";

const read = (file) => readFileSync(new URL(`../src/components/${file}`, import.meta.url), "utf8");
const header = read("Header.astro");
const footer = read("Footer.astro");

test("signin, terms and privacy URLs live on the label's own app", () => {
  const app = `https://mijn.${siteConfig.domain}`;
  assert.equal(siteConfig.signinUrl, `${app}/sign-in`);
  assert.equal(siteConfig.termsUrl, `${app}/terms`);
  assert.equal(siteConfig.privacyUrl, `${app}/privacy`);
});

test("the header has a quiet Inloggen link next to the signup button, visible on every viewport", () => {
  const login = header.match(/<a href=\{siteConfig\.signinUrl\}[^>]*>Inloggen<\/a>/)?.[0];
  assert.ok(login, "Inloggen link to siteConfig.signinUrl");
  assert.doesNotMatch(login, /hidden/, "not hidden on phone");
  assert.doesNotMatch(login, /data-cta|bg-cta|border-2|rounded-full/, "not styled or counted as the call to action");
  assert.ok(header.includes("data-cta=\"header\""), "the signup button stays");
  assert.ok(header.indexOf("Inloggen") < header.indexOf("Probeer gratis"));
});

test("the footer links Inloggen, the label's own terms and privacy, and no other brand", () => {
  assert.match(footer, /<a href=\{siteConfig\.signinUrl\}[^>]*>Inloggen<\/a>/);
  assert.match(footer, /<a href=\{siteConfig\.termsUrl\}[^>]*>Algemene voorwaarden<\/a>/);
  assert.match(footer, /<a href=\{siteConfig\.privacyUrl\}[^>]*>Privacyverklaring<\/a>/);
  assert.match(footer, /<a href=\{siteConfig\.privacyUrl\}[^>]*>privacyverklaring<\/a>/, "the cookie note links the same privacy statement");
  assert.doesNotMatch(footer, /codemation\.eu\/nl\//);
  assert.doesNotMatch(footer, /Meer over Codemation/);
  assert.equal(footer.match(/is een label van/g)?.length, 1, "exactly one entity line");
});

test("the signin link is not a signup link and the analytics script leaves it alone", () => {
  assert.equal(siteConfig.signinUrl.startsWith(siteConfig.signupUrl), false);
  assert.equal(buildInternalUrl(siteConfig.signinUrl, { origin, search: "?utm_source=a&gclid=G", anonId: "0190a1b2-c3d4-7e5f-8a6b-1c2d3e4f5a6b" }), siteConfig.signinUrl);
});
