// The live price: the built-in price from site.config.ts is never blank and never wrong (formatting and fallback, unit), and the build fails
// naming both prices when the label's app answers another price (the gate against a stub endpoint, integration).
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { test } from "node:test";
import { checkLivePrice, livePriceEnv } from "../scripts/gates.mjs";
import { fetchLiveCents, formatAmount, loadLivePrice, monthlyCents, pricesUrl } from "../src/lib/live-price.ts";
import { priceLabel } from "../site.config.ts";

const answer = (body, status = 200) => async () => new Response(typeof body === "string" ? body : JSON.stringify(body), { status });
const good = { currency: "EUR", plans: [{ product: "tier_starter", monthlyCents: 2999 }] };

test("the amount is written like the built-in price: comma, no decimals for whole euros", () => {
  assert.equal(formatAmount(2999), "29,99");
  assert.equal(formatAmount(2950), "29,50");
  assert.equal(formatAmount(2900), "29");
  assert.equal(formatAmount(905), "9,05");
  for (const cents of [2900, 2950, 2999, 4900]) assert.equal(`€ ${formatAmount(cents)}`, priceLabel(cents));
});

test("the endpoint is the label's app host", () => {
  assert.equal(pricesUrl("woefje.nl"), "https://mijn.woefje.nl/api/public/prices");
});

test("a good answer gives the cents of tier_starter, or of the only plan", () => {
  assert.equal(monthlyCents(good), 2999);
  assert.equal(monthlyCents({ currency: "EUR", plans: [{ product: "tier_pro", monthlyCents: 9900 }, { product: "tier_starter", monthlyCents: 2999 }] }), 2999);
  assert.equal(monthlyCents({ currency: "EUR", plans: [{ product: "something_else", monthlyCents: 3500 }] }), 3500);
});

test("a malformed answer gives no price", () => {
  for (const body of [null, "x", 5, [], {}, { currency: "EUR" }, { currency: "EUR", plans: [] }, { currency: "USD", plans: good.plans },
    { currency: "EUR", plans: [{ product: "a", monthlyCents: 1 }, { product: "b", monthlyCents: 2 }] },
    { currency: "EUR", plans: [{ product: "tier_starter", monthlyCents: "2999" }] }, { currency: "EUR", plans: [{ product: "tier_starter", monthlyCents: 29.99 }] },
    { currency: "EUR", plans: [{ product: "tier_starter", monthlyCents: 0 }] }, { currency: "EUR", plans: [{ product: "tier_starter", monthlyCents: -5 }] },
    { currency: "EUR", plans: [null] }]) assert.equal(monthlyCents(body), null, JSON.stringify(body));
});

test("the browser keeps the built-in price when the request fails, times out, is not 200 or is malformed", async () => {
  assert.equal(await fetchLiveCents("u", { fetchImpl: answer(good) }), 2999);
  assert.equal(await fetchLiveCents("u", { fetchImpl: async () => { throw new TypeError("fetch failed"); } }), null);
  assert.equal(await fetchLiveCents("u", { fetchImpl: answer({ error: "no", code: "RECORD_NOT_FOUND" }, 404) }), null);
  assert.equal(await fetchLiveCents("u", { fetchImpl: answer("<html>not json</html>") }), null);
  assert.equal(await fetchLiveCents("u", { fetchImpl: answer({ currency: "EUR", plans: [] }) }), null);
  assert.equal(await fetchLiveCents("u", { fetchImpl: () => new Promise(() => {}), timeoutMs: 20 }), null, "an answer that never comes");
});

test("loadLivePrice names the reason when it throws", async () => {
  await assert.rejects(loadLivePrice("u", { fetchImpl: () => new Promise(() => {}), timeoutMs: 20 }), /no answer within 20 ms/);
  await assert.rejects(loadLivePrice("u", { fetchImpl: answer({}, 404) }), /answered 404/);
  await assert.rejects(loadLivePrice("u", { fetchImpl: answer({}) }), /without a tier_starter monthly price/);
});

const config = { domain: "fietsfix.example", priceMonthlyExclVatCents: 2999 };
const stub = async (handler, run) => {
  const server = createServer(handler);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  try {
    return await run(`http://127.0.0.1:${server.address().port}/api/public/prices`);
  } finally {
    server.close();
  }
};
const json = (body, status = 200) => (_, res) => { res.writeHead(status, { "content-type": "application/json" }); res.end(JSON.stringify(body)); };

test("gate: the endpoint price equals the config price", async () => {
  await stub(json(good), async (url) => assert.deepEqual(await checkLivePrice({ config, env: { [livePriceEnv]: url } }), []));
});

test("fails: the endpoint price differs from the config price, naming both", async () => {
  await stub(json({ currency: "EUR", plans: [{ product: "tier_starter", monthlyCents: 3499 }] }), async (url) => {
    const failures = await checkLivePrice({ config, env: { [livePriceEnv]: url } });
    assert.equal(failures.length, 1);
    assert.match(failures[0], /^live price: .* says €34,99 \(3499 cents\) but site\.config\.ts has €29,99 \(2999 cents\)/);
  });
});

test("fails: an endpoint that answers 404, garbage or too late", async () => {
  await stub(json({ error: "unknown host", code: "RECORD_NOT_FOUND" }, 404), async (url) => {
    assert.match((await checkLivePrice({ config, env: { [livePriceEnv]: url } }))[0], /^live price: cannot read .*: answered 404/);
  });
  await stub(json({ nope: true }), async (url) => {
    assert.match((await checkLivePrice({ config, env: { [livePriceEnv]: url } }))[0], /cannot read .*without a tier_starter/);
  });
  await stub(() => {}, async (url) => {
    assert.match((await checkLivePrice({ config, env: { [livePriceEnv]: url }, timeoutMs: 50 }))[0], /cannot read .*no answer within 50 ms/);
  });
});

test("an unreachable endpoint fails the build, except a host that does not exist when the template skips it (logged)", async () => {
  const dns = Object.assign(new TypeError("fetch failed"), { cause: Object.assign(new Error("getaddrinfo ENOTFOUND mijn.fietsfix.example"), { code: "ENOTFOUND" }) });
  const fetchImpl = async () => { throw dns; };
  assert.match((await checkLivePrice({ config, fetchImpl }))[0], /^live price: cannot read https:\/\/mijn\.fietsfix\.example\/api\/public\/prices: fetch failed \(ENOTFOUND\)/);
  const logged = [];
  assert.deepEqual(await checkLivePrice({ config, fetchImpl, skipWhenHostNotLive: true, log: (line) => logged.push(line) }), []);
  assert.match(logged[0], /live price skipped, mijn\.fietsfix\.example does not exist/);
  const refused = async () => { throw Object.assign(new TypeError("fetch failed"), { cause: { code: "ECONNREFUSED" } }); };
  assert.equal((await checkLivePrice({ config, fetchImpl: refused, skipWhenHostNotLive: true })).length, 1, "only a missing host is skipped");
});
