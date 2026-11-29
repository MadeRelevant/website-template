// The one place a label's identity lives. The setup skill (.claude/skills/setup) rewrites it; every page, the JSON-LD, the sitemap,
// llms.txt, robots.txt and the gates (scripts/check-site.mjs) read it. The values below are an example label, not a real one.
export interface SiteConfig {
  /** The brand name, shown in the header, the footer and the titles. */
  name: string;
  /** The label's own domain, without protocol: the site is https://<domain>, its app is https://mijn.<domain>. */
  domain: string;
  /** What the niche is, in a few words, lowercase ("fietsenmakers"). */
  niche: string;
  /** The name of the assistant the visitor talks to in WhatsApp. */
  assistantName: string;
  /** The partner id of this label in the Codemation control plane (operator CLI `partner list`). */
  labelPartnerId: string;
  /** Colours and font of the site. Hex colours; keep text on `brand` at contrast 4.5:1 or better (Lighthouse accessibility). */
  theme: { brand: string; brandDark: string; ink: string; muted: string; surface: string; soft: string; font: string };
  /** The monthly price in euro cents, excluding VAT. The price page, the JSON-LD Offer and the llms.txt all read this. */
  priceMonthlyExclVatCents: number;
  /** Days of free trial. */
  trialDays: number;
  /** The KvK number of Codemation B.V., the legal entity behind every label. */
  kvk: string;
  /** Where "start free" goes: the label's own white-label app. */
  signupUrl: string;
  /** The domains of the other labels. The sales-copy skill refuses to reuse copy that appears on any of them (scripts/copy-overlap.mjs). */
  otherLabelDomains: string[];
}

const domain = "fietsfix.example";

export const siteConfig: SiteConfig = {
  name: "Fietsfix",
  domain,
  niche: "fietsenmakers",
  assistantName: "Sam",
  labelPartnerId: "partner_replace_me",
  theme: {
    brand: "#1d4ed8",
    brandDark: "#1e3a8a",
    ink: "#0f172a",
    muted: "#475569",
    surface: "#ffffff",
    soft: "#eff6ff",
    font: "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
  },
  priceMonthlyExclVatCents: 2900,
  trialDays: 14,
  kvk: "42196131",
  signupUrl: `https://mijn.${domain}/sign-up`,
  otherLabelDomains: ["woefje.nl"],
};

export const origin = `https://${siteConfig.domain}`;
/** The price as the visitor reads it: "€ 29" or "€ 29,50", excluding VAT (the page says so next to it). */
export const priceLabel = (cents = siteConfig.priceMonthlyExclVatCents) =>
  `€ ${(cents / 100).toLocaleString("nl-NL", { minimumFractionDigits: cents % 100 === 0 ? 0 : 2, maximumFractionDigits: 2 })}`;
