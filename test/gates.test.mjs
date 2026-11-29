// Every gate of scripts/gates.mjs has a failing fixture under test/fixtures/ and a test here proving it fails, naming the page.
// The fixtures are built pages of the example label with exactly one defect each (valid-* are the untouched pages: they must pass).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { checkPage, checkSite } from "../scripts/gates.mjs";

const fixtures = fileURLToPath(new URL("./fixtures/", import.meta.url));
const config = { domain: "fietsfix.example", priceMonthlyExclVatCents: 2900 };
const pageRoot = `${fixtures}pages`;
const page = (name, path = "/") => checkPage({ html: readFileSync(`${pageRoot}/${name}.html`, "utf8"), path, root: pageRoot, config });
const site = (name) => checkSite({ root: `${fixtures}site/${name}`, config });

test("untouched pages pass every page gate", () => {
  assert.deepEqual(page("valid-home"), []);
  assert.deepEqual(page("valid-prijs", "/prijs/"), []);
  assert.deepEqual(page("valid-faq", "/faq/"), []);
});

const pageGates = [
  ["title shorter than 50", "title-short", "/", /^\/: title is \d+ characters, expected 50 to 60/],
  ["title longer than 60", "title-long", "/", /^\/: title is \d+ characters, expected 50 to 60/],
  ["description shorter than 140", "description-short", "/", /^\/: description is \d+ characters, expected 140 to 160/],
  ["description longer than 160", "description-long", "/", /^\/: description is \d+ characters, expected 140 to 160/],
  ["canonical not the page's own URL", "canonical-wrong", "/", /^\/: canonical is .*ergens-anders/],
  ["lang is not nl", "lang-en", "/", /^\/: <html> lacks lang="nl"/],
  ["build-sha meta missing", "no-build-sha", "/", /^\/: no <meta name="build-sha">/],
  ["og:image is not 1200x630", "og-wrong-size", "/", /^\/: og:image is 600x315, expected 1200x630/],
  ["og:image file not in the build", "og-missing", "/", /^\/: og:image .* is not in the build/],
  ["JSON-LD is not valid JSON", "jsonld-invalid", "/", /^\/: invalid JSON-LD/],
  ["Organization without parentOrganization Codemation", "organization-without-parent", "/", /^\/: Organization has no parentOrganization Codemation B\.V\./],
  ["SoftwareApplication missing on the price page", "software-application-missing", "/prijs/", /^\/prijs\/: JSON-LD has no SoftwareApplication/],
  ["Offer price differs from the config price", "offer-price-mismatch", "/prijs/", /^\/prijs\/: Offer price is 39\.00, the config price is 29\.00/],
  ["Offer does not state the price excl. VAT", "offer-vat-included", "/prijs/", /^\/prijs\/: Offer does not state valueAddedTaxIncluded: false/],
  ["price shown without excl. btw", "price-without-excl-btw", "/prijs/", /^\/prijs\/: the page shows a price without saying "excl\. btw"/],
  ["FAQPage question differs from the visible FAQ", "faq-question-differs", "/faq/", /^\/faq\/: FAQPage questions not on the page: Wat kost het precies\?/],
  ["FAQPage answer differs from the visible answer", "faq-answer-differs", "/faq/", /^\/faq\/: FAQPage answer to "Wat kost Fietsfix\?" differs/],
  ["visible FAQ question missing from the FAQPage", "faq-extra-visible-question", "/faq/", /^\/faq\/: questions on the page missing from the FAQPage: Een vraag die alleen/],
];
for (const [gate, fixture, path, message] of pageGates) {
  test(`fails: ${gate}`, () => {
    const failures = page(fixture, path);
    assert.ok(failures.some((f) => message.test(f)), `expected ${message}, got ${JSON.stringify(failures)}`);
  });
}

test("a built site with sitemap, robots.txt and llms.txt passes the site gates", () => {
  assert.deepEqual(site("valid"), []);
});

const siteGates = [
  ["no sitemap", "no-sitemap", /^\/sitemap-index\.xml: no sitemap/],
  ["a page missing from the sitemap", "sitemap-missing-page", /^\/prijs\/: not in the sitemap/],
  ["robots.txt blocks GPTBot", "robots-blocks-gptbot", /^\/robots\.txt: blocks GPTBot/],
  ["robots.txt does not name ClaudeBot", "robots-omits-claudebot", /^\/robots\.txt: does not name ClaudeBot/],
  ["robots.txt blocks everything", "robots-wildcard-blocks-all", /^\/robots\.txt: blocks PerplexityBot/],
  ["no llms.txt", "no-llms", /^\/llms\.txt: missing/],
  ["a page missing from llms.txt", "llms-missing-page", /^\/prijs\/: not listed in llms\.txt/],
];
for (const [gate, fixture, message] of siteGates) {
  test(`fails: ${gate}`, () => {
    const failures = site(fixture);
    assert.ok(failures.some((f) => message.test(f)), `expected ${message}, got ${JSON.stringify(failures)}`);
  });
}

test("the 404 page is out of the sitemap and llms.txt, and only needs lang and build-sha", () => {
  assert.deepEqual(site("valid").filter((f) => f.startsWith("/404/")), []);
});
