// Replaces the built-in price with the one the label's app answers, on the production domain only (never on localhost or a preview: there is
// nothing to ask and a failed request would be a console error). Every `[data-live-price]` holds the amount after the euro sign. Any failure,
// a slow answer (3 s) or a malformed body leaves the built-in price in place; the JSON-LD and llms.txt stay built from site.config.ts.
import { analyticsAllowed } from "../lib/analytics";
import { fetchLiveCents, formatAmount, pricesUrl } from "../lib/live-price";

const { siteDomain = "" } = document.documentElement.dataset;
const targets = document.querySelectorAll<HTMLElement>("[data-live-price]");

if (targets.length > 0 && analyticsAllowed(location.hostname, siteDomain)) {
  void fetchLiveCents(pricesUrl(siteDomain)).then((cents) => {
    if (cents !== null) for (const el of targets) el.textContent = formatAmount(cents);
  });
}
