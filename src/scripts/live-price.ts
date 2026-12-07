// Replaces the built-in price with the one the label's app answers, on the production domain only (never on localhost or a preview: there is
// nothing to ask and a failed request would be a console error). Every `[data-live-price]` holds the amount after the euro sign. Any failure,
// a slow answer (3 s) or a malformed body leaves the built-in price in place; the JSON-LD and llms.txt stay built from site.config.ts.
// A visitor with a valid `offer` code gets the offer step after that (src/lib/offer.ts): the offer price in the same places, the list price
// struck (`[data-list-price]`), one line (`[data-offer-line]`) and the offer's trial length in every `[data-trial]` text. A dead code or any failure changes nothing.
// A visitor without a confirmed code sees the running sale (MAD-2692), which the price answer carries: the same hooks, the app's line. A confirmed code wins over
// the sale; while the code's lookup fails the normal price shows, never the sale.
import { analyticsAllowed } from "../lib/analytics";
import { formatAmount, pricesUrl } from "../lib/live-price";
import { fetchPrices, lookupOffer, offerUrl, pickTexts, requestsFor, withTrialDays, type OfferTexts } from "../lib/offer";

const { siteDomain = "", trialDays = "" } = document.documentElement.dataset;
const { lang } = document.documentElement;
const targets = document.querySelectorAll<HTMLElement>("[data-live-price]");

function showOffer(texts: OfferTexts): void {
  if (texts.price) {
    const { offer, list } = texts.price;
    for (const el of targets) el.textContent = offer;
    for (const el of document.querySelectorAll<HTMLElement>("[data-list-price]")) {
      el.textContent = `€${list}`;
      el.hidden = false;
    }
  }
  for (const el of document.querySelectorAll<HTMLElement>("[data-offer-line]")) {
    el.textContent = texts.line;
    el.hidden = false;
  }
  const builtIn = Number(trialDays);
  if (texts.trialDays !== undefined) {
    for (const el of document.querySelectorAll<HTMLElement>("[data-trial]")) {
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) node.textContent = withTrialDays(node.textContent ?? "", builtIn, texts.trialDays);
    }
  }
}

if (analyticsAllowed(location.hostname, siteDomain)) {
  const offerHooks = document.querySelectorAll("[data-list-price], [data-offer-line], [data-trial]").length;
  const { live: wantsLive, offerCode: code } = requestsFor({ prices: targets.length, offerHooks, search: location.search });
  const prices = wantsLive ? fetchPrices(pricesUrl(siteDomain), undefined, lang) : Promise.resolve({ cents: null, sale: null });
  const lookup = code ? lookupOffer(offerUrl(siteDomain, code), undefined, lang) : Promise.resolve(null);
  void Promise.all([prices, lookup]).then(([{ cents, sale }, found]) => {
    if (cents !== null) for (const el of targets) el.textContent = formatAmount(cents);
    const texts = pickTexts(found, sale);
    if (texts) showOffer(texts);
  });
}
