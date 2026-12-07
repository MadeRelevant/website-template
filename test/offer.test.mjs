// The offer on a label site: the answer of the app becomes texts, or nothing at all. Each promise of MAD-2685 has a case: a cycle discount, a
// 100% discount, a longer trial, no offer, a network error, a timeout and a malformed body leave the site whole (never blank, never half applied);
// no request without a valid code (the production-domain gate is analyticsAllowed, tested in analytics.test.mjs and used by the script).
import assert from "node:assert/strict";
import { test } from "node:test";
import { analyticsAllowed } from "../src/lib/analytics.ts";
import { fetchOffer, fetchPrices, lookupOffer, offerCode, offerTexts, pickLine, pickTexts, requestsFor, offerUrl, parseOffer, parseSale, saleTexts, withTrialDays } from "../src/lib/offer.ts";

const answer = (body, status = 200) => async () => new Response(typeof body === "string" ? body : JSON.stringify(body), { status });
const plan = { product: "tier_starter", listMonthlyCents: 2999, offerMonthlyCents: 1499 };
const cycle = (over = {}, terms = {}) => ({ offer: { code: "WOEFSITE", terms: { kind: "cycle-discount", percent: 50, cycles: 3, ...terms }, trialDays: null, plans: [plan], ...over } });
const trial = (over = {}) => ({ offer: { code: "LANG", terms: { kind: "longer-trial", days: 30 }, trialDays: 30, plans: [plan], ...over } });

test("a cycle discount: the offer price, the struck list price, the line naming the code and when the full price starts", async () => {
  assert.deepEqual(await fetchOffer("u", { fetchImpl: answer(cycle()) }), {
    price: { offer: "14,99", list: "29,99" },
    line: "Jouw aanbieding WOEFSITE · de eerste 3 maanden, daarna €29,99",
  });
  assert.match((await fetchOffer("u", { fetchImpl: answer(cycle({}, { cycles: 1 })) })).line, /de eerste maand, daarna/);
});

test("a 100% discount shows €0,00, not a blank or a bare 0", async () => {
  const texts = await fetchOffer("u", { fetchImpl: answer(cycle({ plans: [{ ...plan, offerMonthlyCents: 0 }] }, { percent: 100 })) });
  assert.equal(texts.price.offer, "0,00");
  assert.equal(texts.price.list, "29,99");
});

test("a longer trial replaces the trial length and leaves the price alone", async () => {
  const texts = await fetchOffer("u", { fetchImpl: answer(trial()) });
  assert.equal(texts.price, undefined);
  assert.equal(texts.trialDays, 30);
  assert.equal(texts.line, "Jouw aanbieding LANG · 30 dagen gratis");
  assert.equal(withTrialDays("Probeer 14 dagen gratis", 14, 30), "Probeer 30 dagen gratis");
  assert.equal(withTrialDays("De eerste 14 dagen zijn gratis, 140 dagen niet.", 14, 30), "De eerste 30 dagen zijn gratis, 140 dagen niet.");
  assert.equal(withTrialDays("Geen creditcard", 14, 30), "Geen creditcard");
});

test("the price is the app's figure: the plan is tier_starter, else the only plan", () => {
  const other = { product: "tier_pro", listMonthlyCents: 9900, offerMonthlyCents: 4900 };
  assert.equal(offerTexts(parseOffer(cycle({ plans: [other, plan] }))).price.offer, "14,99");
  assert.equal(offerTexts(parseOffer(cycle({ plans: [other] }))).price.offer, "49");
  assert.equal(offerTexts(parseOffer(cycle({ plans: [other, { ...other, product: "x" }] }))), null, "no plan the site shows");
});

test("no offer, a failed request, a timeout and a malformed body change nothing", async () => {
  assert.equal(await fetchOffer("u", { fetchImpl: answer({ offer: null }) }), null);
  assert.equal(await fetchOffer("u", { fetchImpl: async () => { throw new TypeError("fetch failed"); } }), null);
  assert.equal(await fetchOffer("u", { fetchImpl: answer({ error: "x" }, 500) }), null);
  assert.equal(await fetchOffer("u", { fetchImpl: answer("<html>not json</html>") }), null);
  assert.equal(await fetchOffer("u", { fetchImpl: () => new Promise(() => {}), timeoutMs: 20 }), null, "an answer that never comes");
  const bad = [null, "x", 5, [], {}, { offer: 5 }, { offer: {} },
    cycle({ code: "" }), cycle({ code: 7 }), cycle({ terms: { kind: "cycle-discount", percent: 50 } }), cycle({ terms: { kind: "cycle-discount", percent: 0, cycles: 3 } }),
    cycle({ terms: { kind: "cycle-discount", percent: 101, cycles: 3 } }), cycle({ terms: { kind: "cycle-discount", percent: 50, cycles: 1.5 } }),
    cycle({ terms: { kind: "free-gift" } }), cycle({ terms: null }), cycle({ trialDays: 0 }), cycle({ trialDays: "14" }), cycle({ trialDays: undefined }),
    cycle({ plans: "x" }), cycle({ plans: [null] }), cycle({ plans: [] }),
    cycle({ plans: [{ ...plan, offerMonthlyCents: "1499" }] }), cycle({ plans: [{ ...plan, offerMonthlyCents: 14.99 }] }), cycle({ plans: [{ ...plan, offerMonthlyCents: -1 }] }),
    cycle({ plans: [{ ...plan, offerMonthlyCents: 3000 }] }), cycle({ plans: [{ ...plan, listMonthlyCents: 0, offerMonthlyCents: 0 }] }),
    trial({ trialDays: null }), trial({ terms: { kind: "longer-trial", days: 0 } })];
  for (const body of bad) assert.equal(await fetchOffer("u", { fetchImpl: answer(body) }), null, JSON.stringify(body));
});

test("the code comes from the parameters the site already parses; an invalid code is never asked for", () => {
  assert.equal(offerCode("?utm_source=ad&offer=WOEFSITE"), "WOEFSITE");
  assert.equal(offerCode("?offer=woef-site_2"), "woef-site_2");
  for (const search of ["", "?utm_source=ad", "?offer=", "?offer=a b", "?offer=a/b", "?offer=../x", "?offer=%3Cx%3E", `?offer=${"A".repeat(33)}`]) assert.equal(offerCode(search), null, search);
});

test("the path segment is encoded and the host is the label's app", () => {
  assert.equal(offerUrl("woefje.nl", "WOEFSITE"), "https://mijn.woefje.nl/api/public/offer/WOEFSITE");
  assert.equal(offerUrl("woefje.nl", "a/b?c"), "https://mijn.woefje.nl/api/public/offer/a%2Fb%3Fc");
});

test("no request off the production domain: the gate the script uses", () => {
  assert.equal(analyticsAllowed("woefje.nl", "woefje.nl"), true);
  for (const host of ["localhost", "preview-123.example.com", "woefje.nl.evil.test"]) assert.equal(analyticsAllowed(host, "woefje.nl"), false, host);
  assert.equal(analyticsAllowed("woefje.nl", ""), false);
});

test("a 1-day trial reads singular, in the line and in the rewrite", async () => {
  assert.equal((await fetchOffer("u", { fetchImpl: answer(trial({ trialDays: 1, terms: { kind: "longer-trial", days: 1 } })) })).line, "Jouw aanbieding LANG · 1 dag gratis");
  assert.equal(withTrialDays("Probeer 14 dagen gratis", 14, 1), "Probeer 1 dag gratis");
});

test("the trial is not rewritten without a positive whole built-in trial length", () => {
  for (const builtIn of [0, NaN, -1, 1.5]) assert.equal(withTrialDays("0 dagen gratis, 14 dagen", builtIn, 30), "0 dagen gratis, 14 dagen");
});

test("a page without a price element asks for no price; the offer needs a code and something to fill", () => {
  assert.deepEqual(requestsFor({ prices: 0, offerHooks: 0, search: "?offer=X" }), { live: false, offerCode: null });
  assert.deepEqual(requestsFor({ prices: 0, offerHooks: 2, search: "?offer=X" }), { live: true, offerCode: "X" }, "the sale fills the hooks too");
  assert.deepEqual(requestsFor({ prices: 3, offerHooks: 0, search: "" }), { live: true, offerCode: null });
});

// MAD-2692: the running sale without a code. The sale comes in the price answer the site already reads; the site prints the app's ready line.
const saleLine = { nl: "Black Friday · de eerste 3 maanden, daarna €29,99 · t/m 1 december", en: "Black Friday · first 3 months, then €29.99 · until 1 December" };
const sale = (over = {}) => ({ title: { nl: "Black Friday", en: "Black Friday" }, endsAt: "2026-12-01T22:59:59.000Z", terms: { kind: "cycle-discount", percent: 50, cycles: 3 }, trialDays: null, plans: [plan], line: saleLine, ...over });
const prices = (over = {}) => ({ currency: "EUR", plans: [{ product: "tier_starter", monthlyCents: 2999 }], sale: sale(), ...over });
const saleOnly = { price: { offer: "14,99", list: "29,99" }, line: saleLine.nl };

test("a sale and no code: the sale price, the struck list price and the app's line, from the one price answer", async () => {
  assert.deepEqual(await fetchPrices("u", { fetchImpl: answer(prices()) }), { cents: 2999, sale: saleOnly });
  assert.deepEqual(pickTexts(null, saleOnly), saleOnly);
});

test("the line is the app's, in the page's language, never the site's own wording", async () => {
  assert.equal((await fetchPrices("u", { fetchImpl: answer(prices()) }, "en")).sale.line, saleLine.en);
  assert.equal(pickLine({ nl: "nl" }, "en"), "nl", "no English line: Dutch");
  assert.equal(pickLine(saleLine, "nl"), saleLine.nl);
  const withLine = cycle({ line: { nl: "Jouw code, de app zegt het", en: "x" } });
  assert.equal((await fetchOffer("u", { fetchImpl: answer(withLine) })).line, "Jouw code, de app zegt het");
  assert.match((await fetchOffer("u", { fetchImpl: answer(cycle()) })).line, /^Jouw aanbieding WOEFSITE/, "an app without lines: the old wording, never blank");
  const longer = saleTexts(parseSale(prices({ sale: sale({ terms: { kind: "longer-trial", days: 30 }, trialDays: 30, line: { nl: "30 dagen gratis" } }) })));
  assert.deepEqual(longer, { line: "30 dagen gratis", trialDays: 30 });
});

test("a confirmed code wins over the sale", async () => {
  const lookup = await lookupOffer("u", { fetchImpl: answer(cycle({ line: { nl: "Jouw code" } })) });
  assert.equal(lookup.kind, "offer");
  assert.equal(pickTexts(lookup, saleOnly).line, "Jouw code");
});

test("a dead code shows the sale", async () => {
  const lookup = await lookupOffer("u", { fetchImpl: answer({ offer: null }) });
  assert.deepEqual(lookup, { kind: "dead" });
  assert.deepEqual(pickTexts(lookup, saleOnly), saleOnly);
});

test("a code lookup that fails shows the normal price, never the sale over a code that may be valid", async () => {
  const failures = [async () => { throw new TypeError("fetch failed"); }, answer({ error: "x" }, 503), answer("<html>"), answer({ offer: { code: "X" } }), () => new Promise(() => {})];
  for (const fetchImpl of failures) {
    const lookup = await lookupOffer("u", { fetchImpl, timeoutMs: 20 });
    assert.deepEqual(lookup, { kind: "failed" });
    assert.equal(pickTexts(lookup, saleOnly), null);
  }
  assert.deepEqual(await lookupOffer("u", { fetchImpl: answer(cycle({ plans: [{ ...plan, product: "a" }, { ...plan, product: "b" }] })) }), { kind: "failed" }, "a code the site cannot show");
});

test("no sale: the site is unchanged, with or without the field (an older app)", async () => {
  for (const body of [prices({ sale: null }), (({ sale: _, ...rest }) => rest)(prices())]) assert.deepEqual(await fetchPrices("u", { fetchImpl: answer(body) }), { cents: 2999, sale: null });
  assert.equal(pickTexts(null, null), null);
  assert.equal(pickTexts({ kind: "dead" }, null), null);
});

test("a malformed sale is no sale, and the list price still shows", async () => {
  const bad = [5, "x", [], {}, sale({ line: undefined }), sale({ line: { nl: "" } }), sale({ line: { en: "only English" } }), sale({ line: "text" }),
    sale({ terms: { kind: "free-gift" } }), sale({ terms: null }), sale({ trialDays: 0 }), sale({ plans: "x" }), sale({ plans: [{ ...plan, offerMonthlyCents: 3000 }] }),
    sale({ plans: [{ ...plan, offerMonthlyCents: "1499" }] }), sale({ plans: [{ ...plan, product: "a" }, { ...plan, product: "b" }] }),
    sale({ terms: { kind: "longer-trial", days: 30 }, trialDays: null })];
  for (const bad1 of bad) assert.deepEqual(await fetchPrices("u", { fetchImpl: answer(prices({ sale: bad1 })) }), { cents: 2999, sale: null }, JSON.stringify(bad1));
});

test("a price answer that is itself broken shows no sale and no price (the built-in price stays), a failed request likewise", async () => {
  for (const body of [prices({ currency: "USD" }), prices({ plans: [] }), "<html>", null]) assert.deepEqual(await fetchPrices("u", { fetchImpl: answer(body) }), { cents: null, sale: null });
  assert.deepEqual(await fetchPrices("u", { fetchImpl: answer({}, 500) }), { cents: null, sale: null });
  assert.deepEqual(await fetchPrices("u", { fetchImpl: () => new Promise(() => {}), timeoutMs: 20 }), { cents: null, sale: null });
});
