// The one place a label's identity lives. The setup skill (.claude/skills/setup) rewrites it; every page, the JSON-LD, the sitemap,
// llms.txt, robots.txt and the gates (scripts/check-site.mjs) read it. The values below are an example label, not a real one.

/** Icon names IconTiles can draw (inline SVG, see src/components/sections/icons.ts). */
export type IconName = "chat" | "calendar" | "bell" | "check" | "clock" | "euro";

/**
 * A photo from src/assets/photos/ (never public/), so astro:assets can make avif and webp variants. It is named by file name, not imported
 * here: Node loads this config without an image loader (check-site, tests). Photo.astro resolves it to an ImageMetadata.
 */
export interface HomePhoto {
  file: string;
  /** Honest alt text in Dutch: what is in the picture. */
  alt: string;
  /** Tiny muted line next to the photo, e.g. "AI-illustratie" while the photo is a placeholder. */
  caption?: string;
}

export interface ChatMessage {
  /** "visitor" is the customer of the owner (right, green bubble), "assistant" is the label's assistant (left, white bubble). */
  from: "visitor" | "assistant";
  text: string;
}

/** The words of the home page that differ per label. The section components in src/components/sections/ only render these. */
export interface HomeContent {
  /** The h1, one entry per line ("Jij repareert.", "Sam appt."). */
  headline: string[];
  /** One line under the headline. */
  subline: string;
  /** The WhatsApp example in the phone mockup: the owner's business as seen by one of their customers. */
  chat: { title: string; subtitle: string; avatar: string; label: string; messages: ChatMessage[] };
  /** The call to action under the hero: button text and the line under it. */
  cta: { label: string; note: string };
  /** Three short value tiles. */
  tiles: { icon: IconName; text: string }[];
  /** Three numbered steps. `body` is optional and shown on /hoe-het-werkt/. */
  steps: { title: string; body?: string }[];
  /**
   * The bullets of the price card (the price and "excl. btw" come from the config), an optional line after "excl. btw", and the button text.
   * `anchor` is the one big line under the price, `anchorDetail` one supporting line. Keep both conditional and true: compare excl. btw
   * with excl. btw and put the source of the claim as a code comment next to the copy.
   */
  price: { bullets: string[]; note?: string; button: string; anchor?: string; anchorDetail?: string };
  /** Optional photos for the home page. Without them the hero shows the phone mockup beside the headline and the problem story has no picture. */
  photos?: { hero?: HomePhoto; problem?: HomePhoto };
  /** Optional short problem-to-answer story under the hero: a heading and two or three short lines. Shown next to `photos.problem` when set. */
  story?: { heading: string; lines: string[] };
  /** Optional photo of a real customer with a real quote. Leave it out until one exists: the section then renders nothing. Never invent either. */
  persona?: { photo?: { src: string; alt: string }; quote?: string; name?: string };
}

export interface SiteConfig {
  /** The brand name, shown in the header, the footer and the titles. */
  name: string;
  /** Short id of this label in analytics: the `site` property on every event and on the signup link. `[a-z0-9-]{1,40}`. */
  slug: string;
  /** The label's own domain, without protocol: the site is https://<domain>, its app is https://mijn.<domain>. */
  domain: string;
  /** What the niche is, in a few words, lowercase ("fietsenmakers"). */
  niche: string;
  /** The name of the assistant the visitor talks to in WhatsApp. */
  assistantName: string;
  /** The partner id of this label in the Codemation control plane (operator CLI `partner list`). */
  labelPartnerId: string;
  /** Colours and fonts of the site. Hex colours; keep text on `brand` at contrast 4.5:1 or better (Lighthouse accessibility). */
  theme: {
    brand: string;
    brandDark: string;
    ink: string;
    muted: string;
    surface: string;
    soft: string;
    /** Background of cards (tiles, steps, FAQ items): white on a tinted surface, a tint on a white surface. */
    card: string;
    /** The call-to-action button and its text. `ctaInk` on `cta` must be 4.5:1 or better. */
    cta: string;
    ctaInk: string;
    /** Body font and heading font: CSS font-family values. Web fonts must be self-hosted, see src/styles/fonts.css. */
    font: string;
    headingFont: string;
  };
  /** The monthly price in euro cents, excluding VAT. The price page, the JSON-LD Offer and the llms.txt all read this. */
  priceMonthlyExclVatCents: number;
  /** Days of free trial. */
  trialDays: number;
  /** The KvK number of Codemation B.V., the legal entity behind every label. */
  kvk: string;
  /** Where "start free" goes: the label's own white-label app. */
  signupUrl: string;
  /** Where existing customers log in: the same white-label app. */
  signinUrl: string;
  /** The label's own terms and privacy statement, served by the white-label app (never another brand's site). */
  termsUrl: string;
  privacyUrl: string;
  /** The words of the home page (hero, chat example, tiles, steps, price card, optional persona). */
  home: HomeContent;
  /** The domains of the other labels. The sales-copy skill refuses to reuse copy that appears on any of them (scripts/copy-overlap.mjs). */
  otherLabelDomains: string[];
}

const domain = "fietsfix.example";
const system = "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";

export const siteConfig: SiteConfig = {
  name: "Fietsfix",
  slug: "fietsfix",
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
    card: "#f1f5f9",
    cta: "#f59e0b",
    ctaInk: "#1c1203",
    font: system,
    headingFont: system,
  },
  priceMonthlyExclVatCents: 2900,
  trialDays: 14,
  kvk: "42196131",
  signupUrl: `https://mijn.${domain}/sign-up`,
  signinUrl: `https://mijn.${domain}/sign-in`,
  termsUrl: `https://mijn.${domain}/terms`,
  privacyUrl: `https://mijn.${domain}/privacy`,
  home: {
    headline: ["Jij repareert.", "Sam appt."],
    subline: "Afspraken in je agenda, zonder je telefoon aan te raken met vette handen.",
    chat: {
      title: "Fietsenmaker Jansen",
      subtitle: "Sam antwoordt voor Jansen",
      avatar: "S",
      label: "Voorbeeld van een WhatsApp-gesprek",
      messages: [
        { from: "visitor", text: "Hoi! Kan mijn fiets donderdag? De band is lek." },
        { from: "assistant", text: "Hoi! Donderdag om 10:30 is er plek. Dat duurt ongeveer een half uur. Zal ik je inplannen?" },
        { from: "visitor", text: "Ja graag!" },
        { from: "assistant", text: "Staat erin. Je krijgt woensdag nog een herinnering." },
      ],
    },
    cta: { label: "Probeer 14 dagen gratis", note: "Geen creditcard nodig. Stoppen wanneer je wilt." },
    tiles: [
      { icon: "chat", text: "Antwoordt meteen op je WhatsApp" },
      { icon: "calendar", text: "Zet afspraken vanzelf in je agenda" },
      { icon: "bell", text: "Herinnert klanten, minder lege plekken" },
    ],
    steps: [
      { title: "Koppel je WhatsApp", body: "Je meldt je aan en koppelt je WhatsApp-nummer." },
      { title: "Vertel je prijzen en tijden", body: "Een paar vragen over je werk, Sam onthoudt het." },
      { title: "Repareren. Sam doet de rest", body: "Sam antwoordt, plant in en herinnert." },
    ],
    price: { bullets: ["14 dagen gratis", "Geen creditcard", "Maandelijks opzegbaar"], button: "Start gratis" },
  },
  otherLabelDomains: ["woefje.nl"],
};

export const origin = `https://${siteConfig.domain}`;
/** The price as the visitor reads it: "€ 29" or "€ 29,50", excluding VAT (the page says so next to it). */
export const priceLabel = (cents = siteConfig.priceMonthlyExclVatCents) =>
  `€ ${(cents / 100).toLocaleString("nl-NL", { minimumFractionDigits: cents % 100 === 0 ? 0 : 2, maximumFractionDigits: 2 })}`;
