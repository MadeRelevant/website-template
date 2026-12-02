// The offer on a label site: the answer of the app becomes texts, or nothing at all. Each promise of MAD-2685 has a case: a cycle discount, a
// 100% discount, a longer trial, no offer, a network error, a timeout and a malformed body leave the site whole (never blank, never half applied);
// no request without a valid code (the production-domain gate is analyticsAllowed, tested in analytics.test.mjs and used by the script).
import assert from "node:assert/strict";
import { test } from "node:test";
import { analyticsAllowed } from "../src/lib/analytics.ts";
import { fetchOffer, offerCode, offerTexts, requestsFor, offerUrl, parseOffer, withTrialDays } from "../src/lib/offer.ts";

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
  assert.deepEqual(requestsFor({ prices: 0, offerHooks: 2, search: "?offer=X" }), { live: false, offerCode: "X" });
  assert.deepEqual(requestsFor({ prices: 3, offerHooks: 0, search: "" }), { live: true, offerCode: null });
});
