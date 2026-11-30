// Client side of src/lib/analytics.ts. Reads the label from <html data-*> (set in Base.astro) so the bundle does not carry site.config.
// Jobs: add the ad parameters (and, once PostHog runs, ph_anon / ph_sid) to the signup links and the internal links, and, on the production
// domain only, measure.
import { analyticsAllowed, bootstrapFromSearch, buildInternalUrl, buildSignupUrl, internalProperties, isInternalBrowser, posthogKey, posthogOptions, stripIdentityParams, superProperties } from "../lib/analytics";

const { siteSlug = "", siteDomain = "", signupUrl = "" } = document.documentElement.dataset;
const decorate = (identity?: { anonId: string; sessionId: string }) => {
  for (const a of document.querySelectorAll<HTMLAnchorElement>("a[href]")) {
    const base = (a.dataset.linkBase ??= a.getAttribute("href") ?? "");
    if (signupUrl && base.startsWith(signupUrl)) a.setAttribute("href", buildSignupUrl(base, { search: location.search, slug: siteSlug, anonId: identity?.anonId }));
    else a.setAttribute("href", buildInternalUrl(base, { origin: location.origin, search: location.search, ...identity }));
  }
};

decorate();

if (analyticsAllowed(location.hostname, siteDomain)) {
  const start = async () => {
    const { default: posthog } = await import("posthog-js");
    let internal = false;
    try { internal = isInternalBrowser(location.search, localStorage); } catch { /* blocked storage */ }
    // Arrived through an internal link of this site: continue as the same visitor and session, then take the ids out of the address bar.
    const bootstrap = bootstrapFromSearch(location.search);
    if (/[?&]ph_(anon|sid)=/.test(location.search)) history.replaceState(history.state, "", location.pathname + stripIdentityParams(location.search) + location.hash);
    posthog.init(posthogKey, bootstrap ? { ...posthogOptions, bootstrap } : posthogOptions);
    posthog.register(superProperties(siteSlug, location.search, internal));
    if (internal) posthog.register(internalProperties);
    posthog.capture("$pageview");
    // Do Not Track: PostHog captures nothing (respect_dnt), so the visitor id is not carried into links either.
    const dnt = navigator.doNotTrack === "1" || (window as { doNotTrack?: string }).doNotTrack === "1";
    if (!dnt) decorate({ anonId: posthog.get_distinct_id(), sessionId: posthog.get_session_id() });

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
