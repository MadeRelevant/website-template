// The offer a visitor came for: the label's app (https://mijn.<domain>) answers GET /api/public/offer/<code> with `{ offer: null }` for every dead
// code, or `{ offer: { code, terms, trialDays, plans: [{ product, listMonthlyCents, offerMonthlyCents }], line: { nl, en } } }`. The running sale (no code)
// comes in the price answer the site already reads: `sale: null`, or the same body with `title` and `endsAt` instead of a code (MAD-2692). Pure functions,
// apart from the script that acts on them (src/scripts/live-price.ts), so test/offer.test.mjs can pin each promise: the built-in price stays unless the
// answer is well formed, and the site only formats the app's figures and prints the app's ready line, it never computes a price or writes offer copy
// (the older wording below is only the fallback for an answer without a `line`). `offerTexts` and `saleTexts` are the only places that know the offer kinds.
import { adParamsFromSearch } from "./analytics.ts";
import { formatAmount, monthlyCents, pickPlan, readJson, type LivePriceOptions } from "./live-price.ts";

type Terms = { kind: "cycle-discount"; percent: number; cycles: number } | { kind: "longer-trial"; days: number };
interface Plan { product: string; listMonthlyCents: number; offerMonthlyCents: number }
/** The app's ready sentence per language; `nl` is always there, `en` when the answer has it. */
export interface Line { nl: string; en?: string }
interface OfferBody { terms: Terms; trialDays: number | null; plans: Plan[]; line: Line | null }
export interface Offer extends OfferBody { code: string }
/** The sale running at the address: what a code gives, with its line always present (a sale without one is malformed). */
export interface Sale extends OfferBody { line: Line }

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

function parseLine(line: unknown): Line | null {
  const l = line as { nl?: unknown; en?: unknown } | null;
  if (typeof l !== "object" || l === null || typeof l.nl !== "string" || l.nl.trim() === "") return null;
  return typeof l.en === "string" && l.en.trim() !== "" ? { nl: l.nl, en: l.en } : { nl: l.nl };
}

/** What a code and a sale have in common, or null when any part is malformed. A missing or malformed `line` is null, not a failure: the caller decides. */
function parseBody(raw: unknown): OfferBody | null {
  const body = raw as { terms?: unknown; trialDays?: unknown; plans?: unknown; line?: unknown } | null;
  if (typeof body !== "object" || body === null) return null;
  const { trialDays, plans } = body;
  const terms = parseTerms(body.terms);
  if (!terms) return null;
  if (trialDays !== null && !isCount(trialDays)) return null;
  if (!Array.isArray(plans)) return null;
  const valid = plans.every((p) => typeof p?.product === "string" && isCents(p.listMonthlyCents) && p.listMonthlyCents > 0 && isCents(p.offerMonthlyCents) && p.offerMonthlyCents <= p.listMonthlyCents);
  return valid ? { terms, trialDays, plans, line: parseLine(body.line) } : null;
}

/** A well-formed answer's offer, or null for `{ offer: null }` and for anything malformed (the caller then changes nothing). */
export function parseOffer(body: unknown): Offer | null {
  const offer = (body as { offer?: unknown } | null)?.offer as { code?: unknown } | null | undefined;
  if (typeof offer !== "object" || offer === null) return null;
  const parsed = parseBody(offer);
  const { code } = offer;
  return parsed && typeof code === "string" && code.length >= 1 && code.length <= 32 ? { code, ...parsed } : null;
}

/** The running sale of a price answer, or null for `sale: null`, a missing `sale` (an older app) and anything malformed, including a sale without a ready line. */
export function parseSale(body: unknown): Sale | null {
  const sale = (body as { sale?: unknown } | null)?.sale;
  const parsed = parseBody(sale);
  return parsed?.line ? { ...parsed, line: parsed.line } : null;
}

/** The line in the page's language: English when the page is English and the answer has it, else Dutch. */
export const pickLine = (line: Line, lang: string): string => (lang.toLowerCase().startsWith("en") && line.en ? line.en : line.nl);

const trialWords = (days: number): string => `${days} ${days === 1 ? "dag" : "dagen"}`;

/** "0,00" for a free month (formatAmount would write "0"); every other amount as the pages write it. */
const offerAmount = (cents: number): string => (cents === 0 ? "0,00" : formatAmount(cents));

/** The price and trial of a body, per kind. The next kind adds its case here. Null when the answer lacks what the kind needs. */
function kindTexts(body: OfferBody): Omit<OfferTexts, "line"> | null {
  const { terms } = body;
  switch (terms.kind) {
    case "cycle-discount": {
      const plan = pickPlan<Plan>(body.plans);
      if (!plan) return null;
      return {
        price: { offer: offerAmount(plan.offerMonthlyCents), list: formatAmount(plan.listMonthlyCents) },
        ...(body.trialDays !== null ? { trialDays: body.trialDays } : {}),
      };
    }
    case "longer-trial":
      return body.trialDays === null ? null : { trialDays: body.trialDays };
  }
}

/** The wording before the app sent a ready line, kept as the fallback for a code answer without one. */
function legacyLine(offer: Offer): string {
  const { code, terms } = offer;
  if (terms.kind === "longer-trial") return `Jouw aanbieding ${code} · ${trialWords(terms.days)} gratis`;
  const plan = pickPlan<Plan>(offer.plans);
  const when = terms.cycles === 1 ? "de eerste maand" : `de eerste ${terms.cycles} maanden`;
  return `Jouw aanbieding ${code} · ${when}, daarna €${formatAmount(plan?.listMonthlyCents ?? 0)}`;
}

/** The texts of a code's offer: the app's line in the page's language, the older wording only when the answer has no line. Null when the kind cannot be shown. */
export function offerTexts(offer: Offer, lang = "nl"): OfferTexts | null {
  const texts = kindTexts(offer);
  return texts && { ...texts, line: offer.line ? pickLine(offer.line, lang) : legacyLine(offer) };
}

/** The texts of the running sale: the same figures as a code, the app's line in the page's language. Null when the kind cannot be shown. */
export function saleTexts(sale: Sale, lang = "nl"): OfferTexts | null {
  const texts = kindTexts(sale);
  return texts && { ...texts, line: pickLine(sale.line, lang) };
}

/** What asking about a code came to: its texts, a confirmed "no such offer" (the sale may show), or a failure (nothing may show over the code). */
export type CodeLookup = { kind: "offer"; texts: OfferTexts } | { kind: "dead" } | { kind: "failed" };

/** Reads the code's answer. Only a well-formed `{ offer: null }` is dead; a network error, a 5xx, a timeout, a malformed answer or an offer the site cannot show is a failure. Never throws. */
export async function lookupOffer(url: string, options?: LivePriceOptions, lang = "nl"): Promise<CodeLookup> {
  try {
    const body = await readJson(url, options);
    if (typeof body === "object" && body !== null && (body as { offer?: unknown }).offer === null) return { kind: "dead" };
    const offer = parseOffer(body);
    const texts = offer && offerTexts(offer, lang);
    return texts ? { kind: "offer", texts } : { kind: "failed" };
  } catch {
    return { kind: "failed" };
  }
}

/**
 * The one rule of what a visitor is offered: a confirmed code wins over the sale; a dead code or no code shows the sale; while the code's
 * lookup failed the normal price shows (never the sale over a code that may be valid). `lookup` is null when the visitor has no code.
 */
export function pickTexts(lookup: CodeLookup | null, sale: OfferTexts | null): OfferTexts | null {
  if (lookup?.kind === "offer") return lookup.texts;
  if (lookup?.kind === "failed") return null;
  return sale;
}

/** The price answer's two parts: the label's list cents and the running sale's texts. A sale is only trusted next to a well-formed list price. */
export interface Prices { cents: number | null; sale: OfferTexts | null }

/** The browser's variant of the price read: never throws, so the built-in price stays on any failure. */
export async function fetchPrices(url: string, options?: LivePriceOptions, lang = "nl"): Promise<Prices> {
  try {
    const body = await readJson(url, options);
    const cents = monthlyCents(body);
    const sale = cents === null ? null : parseSale(body);
    return { cents, sale: sale && saleTexts(sale, lang) };
  } catch {
    return { cents: null, sale: null };
  }
}

/** The texts of the visitor's offer, or null (never throws) for a dead code, a failed or slow request or a malformed answer. */
export async function fetchOffer(url: string, options?: LivePriceOptions, lang = "nl"): Promise<OfferTexts | null> {
  const lookup = await lookupOffer(url, options, lang);
  return lookup.kind === "offer" ? lookup.texts : null;
}

/** The text with the built-in trial length ("14 dagen") written as the offer's ("30 dagen"); the text unchanged when it does not name it. */
export const withTrialDays = (text: string, builtInDays: number, days: number): string =>
  !Number.isSafeInteger(builtInDays) || builtInDays < 1 ? text : text.replace(new RegExp(`\\b${builtInDays} dagen\\b`, "g"), trialWords(days));

/** What the page asks the app: the prices (and with them the sale) with a price element or an offer hook on the page, the offer only with a valid code and something to fill. */
export const requestsFor = (page: { prices: number; offerHooks: number; search: string }): { live: boolean; offerCode: string | null } => ({
  live: page.prices + page.offerHooks > 0,
  offerCode: page.prices + page.offerHooks > 0 ? offerCode(page.search) : null,
});
