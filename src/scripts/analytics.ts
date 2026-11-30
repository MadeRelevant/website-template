// Client side of src/lib/analytics.ts. Reads the label from <html data-*> (set in Base.astro) so the bundle does not carry site.config.
// Two jobs: add the ad parameters (and, once PostHog runs, ph_anon) to every signup link, and, on the production domain only, measure.
import { analyticsAllowed, buildSignupUrl, internalProperties, isInternalBrowser, posthogKey, posthogOptions, superProperties } from "../lib/analytics";

const { siteSlug = "", siteDomain = "", signupUrl = "" } = document.documentElement.dataset;
const decorate = (anonId?: string) => {
  for (const a of document.querySelectorAll<HTMLAnchorElement>(`a[href^="${signupUrl}"]`)) {
    const base = (a.dataset.signupBase ??= a.getAttribute("href") ?? "");
    a.setAttribute("href", buildSignupUrl(base, { search: location.search, slug: siteSlug, anonId }));
  }
};

if (signupUrl) decorate();

if (analyticsAllowed(location.hostname, siteDomain)) {
  const start = async () => {
    const { default: posthog } = await import("posthog-js");
    let internal = false;
    try { internal = isInternalBrowser(location.search, localStorage); } catch { /* blocked storage */ }
    posthog.init(posthogKey, posthogOptions);
    posthog.register(superProperties(siteSlug, location.search, internal));
    if (internal) posthog.register(internalProperties);
    posthog.capture("$pageview");
    decorate(posthog.get_distinct_id());

    document.addEventListener("click", (event) => {
      const cta = (event.target as Element | null)?.closest<HTMLElement>("[data-cta]");
      if (cta) posthog.capture("cta_click", { cta_location: cta.dataset.cta }, { transport: "sendBeacon" });
    });
    // `toggle` does not bubble, so listen in the capture phase. Only the question's number is sent, never its text.
    document.addEventListener("toggle", (event) => {
      const el = event.target as HTMLDetailsElement;
      if (el.open && el.dataset.faqIndex !== undefined) posthog.capture("faq_opened", { question_index: Number(el.dataset.faqIndex) });
    }, true);
    const price = document.querySelector("[data-price]");
    if (price && "IntersectionObserver" in window) {
      const seen = new IntersectionObserver((entries) => {
        if (entries.some((e) => e.isIntersecting)) { posthog.capture("price_seen"); seen.disconnect(); }
      }, { threshold: 0.5 });
      seen.observe(price);
    }
  };
  // Never render-blocking: after load, when the browser is idle.
  const later = () => ("requestIdleCallback" in window ? requestIdleCallback(() => void start()) : setTimeout(() => void start(), 1));
  if (document.readyState === "complete") later(); else addEventListener("load", later, { once: true });
}
