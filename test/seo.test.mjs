// The JSON-LD builders of src/lib/seo.ts, run against the example config (node strips the types).
import assert from "node:assert/strict";
import { test } from "node:test";
import { faq } from "../src/data/faq.ts";
import { jsonLd } from "../src/lib/seo.ts";
import { origin, siteConfig } from "../site.config.ts";

test("the Organization names Codemation as its parent", () => {
  const org = jsonLd.organization();
  assert.equal(org["@id"], `${origin}/#organization`);
  assert.equal(org.parentOrganization.name, "Codemation B.V.");
  assert.equal(org.parentOrganization.url, "https://codemation.eu");
  assert.equal(org.parentOrganization.identifier.value, siteConfig.kvk);
});

test("the SoftwareApplication Offer carries the configured price", () => {
  const { offers } = jsonLd.softwareApplication();
  const price = (siteConfig.priceMonthlyExclVatCents / 100).toFixed(2);
  assert.equal(offers.price, price);
  assert.equal(offers.priceSpecification.price, price);
  assert.equal(offers.priceCurrency, "EUR");
});

test("the FAQPage questions and answers equal the FAQ data", () => {
  const page = jsonLd.faqPage(faq);
  assert.deepEqual(page.mainEntity.map((q) => q.name), faq.map((f) => f.question));
  assert.deepEqual(page.mainEntity.map((q) => q.acceptedAnswer.text), faq.map((f) => f.answer));
});
