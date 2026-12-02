// The live price of a label: the label's app (https://mijn.<domain>) answers GET /api/public/prices with the plan prices. Pure functions, apart from
// the script that acts on them (src/scripts/live-price.ts), so test/live-price.test.mjs can pin each promise: the built-in price from
// site.config.ts is what the HTML shows first and what stays when the answer is missing, late or malformed; only a well-formed answer replaces it.

/** The plan this label sells. The answer is `{ currency: "EUR", plans: [{ product, monthlyCents }] }`. */
export const livePlanProduct = "tier_starter";
/** The browser waits this long for the answer, then keeps the built-in price. */
export const livePriceTimeoutMs = 3000;

export const pricesUrl = (domain: string): string => `https://mijn.${domain}/api/public/prices`;

/** The amount as the pages write it after the euro sign: "29" for whole euros, "29,99" otherwise (the same as `priceLabel` in site.config.ts). */
export const formatAmount = (cents: number): string => (cents % 100 === 0 ? String(cents / 100) : (cents / 100).toFixed(2).replace(".", ","));

/**
 * The one rule that picks the label's price out of an answer: the `tier_starter` plan, else the only plan. Anything else (no object, not EUR,
 * no plans, several plans without tier_starter, a price that is not a positive whole number of cents) is null: the caller keeps its own price.
 */
export function monthlyCents(body: unknown): number | null {
  if (typeof body !== "object" || body === null) return null;
  const { currency, plans } = body as { currency?: unknown; plans?: unknown };
  if (currency !== "EUR" || !Array.isArray(plans)) return null;
  const entry = plans.find((p) => p?.product === livePlanProduct) ?? (plans.length === 1 ? plans[0] : undefined);
  const cents = entry?.monthlyCents;
  return typeof cents === "number" && Number.isSafeInteger(cents) && cents > 0 ? cents : null;
}

export interface LivePriceOptions {
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

/** Reads the endpoint and returns the label's cents. Throws, naming the reason, on an error, a non-200, a timeout or a malformed body. */
export async function loadLivePrice(url: string, { fetchImpl = fetch, timeoutMs = livePriceTimeoutMs }: LivePriceOptions = {}): Promise<number> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(new Error(`no answer within ${timeoutMs} ms`));
    }, timeoutMs);
  });
  try {
    return await Promise.race([timeout, read(url, fetchImpl, controller.signal)]);
  } finally {
    clearTimeout(timer);
  }
}

async function read(url: string, fetchImpl: typeof fetch, signal: AbortSignal): Promise<number> {
  const response = await fetchImpl(url, { signal });
  if (!response.ok) throw new Error(`answered ${response.status}`);
  const cents = monthlyCents(await response.json().catch(() => null));
  if (cents === null) throw new Error(`answered a body without a ${livePlanProduct} monthly price in euro cents`);
  return cents;
}

/** The browser's variant: the live cents, or null (never throws), so the built-in price stays. */
export const fetchLiveCents = (url: string, options?: LivePriceOptions): Promise<number | null> => loadLivePrice(url, options).catch(() => null);
