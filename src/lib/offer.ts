// The offer a visitor came for: the label's app (https://mijn.<domain>) answers GET /api/public/offer/<code> with `{ offer: null }` for every dead
// code, or `{ offer: { code, terms, trialDays, plans: [{ product, listMonthlyCents, offerMonthlyCents }] } }`. Pure functions, apart from the script
// that acts on them (src/scripts/live-price.ts), so test/offer.test.mjs can pin each promise: the built-in price stays unless the answer is well formed,
// and the site only formats the app's figures, it never computes one. `offerTexts` is the one place that knows the offer kinds.
import { adParamsFromSearch } from "./analytics.ts";
import { formatAmount, pickPlan, readJson, type LivePriceOptions } from "./live-price.ts";

type Terms = { kind: "cycle-discount"; percent: number; cycles: number } | { kind: "longer-trial"; days: number };
interface Plan { product: string; listMonthlyCents: number; offerMonthlyCents: number }
export interface Offer { code: string; terms: Terms; trialDays: number | null; plans: Plan[] }

/** What the pages show: the price pair and line, and/or the trial length that replaces the built-in one. */
export interface OfferTexts {
  /** Amounts after the euro sign: the offer price (big) and the list price (struck). Absent for an offer that leaves the price alone. */
  price?: { offer: string; list: string };
  /** The one line under the price. */
  line: string;
  trialDays?: number;
}

/** The code to ask about: the `offer` parameter of this page's query (valid per `offerPattern`, carried to every page by analytics), or null. */
export const offerCode = (search: string): string | null => adParamsFromSearch(search).offer ?? null;

/** `domain` is the label's domain; the code is the path segment, so it is encoded. */
export const offerUrl = (domain: string, code: string): string => `https://mijn.${domain}/api/public/offer/${encodeURIComponent(code)}`;

const isCents = (v: unknown): v is number => typeof v === "number" && Number.isSafeInteger(v) && v >= 0;
const isCount = (v: unknown, max = Infinity): v is number => typeof v === "number" && Number.isSafeInteger(v) && v >= 1 && v <= max;

function parseTerms(terms: unknown): Terms | null {
  const t = terms as { kind?: unknown; percent?: unknown; cycles?: unknown; days?: unknown } | null;
  if (typeof t !== "object" || t === null) return null;
  if (t.kind === "cycle-discount") return isCount(t.percent, 100) && isCount(t.cycles) ? { kind: t.kind, percent: t.percent, cycles: t.cycles } : null;
  if (t.kind === "longer-trial") return isCount(t.days) ? { kind: t.kind, days: t.days } : null;
  return null;
}

/** A well-formed answer's offer, or null for `{ offer: null }` and for anything malformed (the caller then changes nothing). */
export function parseOffer(body: unknown): Offer | null {
  const offer = (body as { offer?: unknown } | null)?.offer as { code?: unknown; terms?: unknown; trialDays?: unknown; plans?: unknown } | null | undefined;
  if (typeof offer !== "object" || offer === null) return null;
  const { code, trialDays, plans } = offer;
  const terms = parseTerms(offer.terms);
  if (typeof code !== "string" || code.length < 1 || code.length > 32 || !terms) return null;
  if (trialDays !== null && !isCount(trialDays)) return null;
  if (!Array.isArray(plans)) return null;
  const valid = plans.every((p) => typeof p?.product === "string" && isCents(p.listMonthlyCents) && p.listMonthlyCents > 0 && isCents(p.offerMonthlyCents) && p.offerMonthlyCents <= p.listMonthlyCents);
  return valid ? { code, terms, trialDays, plans } : null;
}

const trialWords = (days: number): string => `${days} ${days === 1 ? "dag" : "dagen"}`;

/** "0,00" for a free month (formatAmount would write "0"); every other amount as the pages write it. */
const offerAmount = (cents: number): string => (cents === 0 ? "0,00" : formatAmount(cents));

/** The texts of an offer, per kind. The next kind adds its case here. Null when the answer lacks what the kind needs. */
export function offerTexts(offer: Offer): OfferTexts | null {
  const { code, terms } = offer;
  switch (terms.kind) {
    case "cycle-discount": {
      const plan = pickPlan<Plan>(offer.plans);
      if (!plan) return null;
      const when = terms.cycles === 1 ? "de eerste maand" : `de eerste ${terms.cycles} maanden`;
      return {
        price: { offer: offerAmount(plan.offerMonthlyCents), list: formatAmount(plan.listMonthlyCents) },
        line: `Jouw aanbieding ${code} · ${when}, daarna €${formatAmount(plan.listMonthlyCents)}`,
        ...(offer.trialDays !== null ? { trialDays: offer.trialDays } : {}),
      };
    }
    case "longer-trial": {
      const days = offer.trialDays;
      return days === null ? null : { line: `Jouw aanbieding ${code} · ${trialWords(days)} gratis`, trialDays: days };
    }
  }
}

/** The browser's variant: the texts of the visitor's offer, or null (never throws) for a dead code, a failed or slow request or a malformed answer. */
export async function fetchOffer(url: string, options?: LivePriceOptions): Promise<OfferTexts | null> {
  try {
    const offer = parseOffer(await readJson(url, options));
    return offer && offerTexts(offer);
  } catch {
    return null;
  }
}

/** The text with the built-in trial length ("14 dagen") written as the offer's ("30 dagen"); the text unchanged when it does not name it. */
export const withTrialDays = (text: string, builtInDays: number, days: number): string =>
  !Number.isSafeInteger(builtInDays) || builtInDays < 1 ? text : text.replace(new RegExp(`\\b${builtInDays} dagen\\b`, "g"), trialWords(days));

/** What the page asks the app: the live price only with a price element on the page, the offer only with a valid code and something to fill. */
export const requestsFor = (page: { prices: number; offerHooks: number; search: string }): { live: boolean; offerCode: string | null } => ({
  live: page.prices > 0,
  offerCode: page.prices + page.offerHooks > 0 ? offerCode(page.search) : null,
});
