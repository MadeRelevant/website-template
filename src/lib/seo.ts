// JSON-LD builders. Every page carries the Organization; the home and the price page the SoftwareApplication; the FAQ page the FAQPage;
// blog posts and cases an Article. scripts/check-site.mjs checks what these emit against the config and the visible page.
import { origin, siteConfig } from "../../site.config.ts";

export const codemation = { "@type": "Organization", "@id": "https://codemation.eu/#organization", name: "Codemation B.V.", legalName: "Codemation B.V.", url: "https://codemation.eu", identifier: { "@type": "PropertyValue", propertyID: "KvK", value: siteConfig.kvk } };

export const jsonLd = {
  organization: () => ({
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": `${origin}/#organization`,
    name: siteConfig.name,
    url: origin,
    logo: `${origin}/favicon.svg`,
    parentOrganization: codemation,
  }),
  softwareApplication: () => ({
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: siteConfig.name,
    description: `${siteConfig.assistantName}, de assistent van ${siteConfig.name} voor ${siteConfig.niche}, in WhatsApp.`,
    url: origin,
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web, WhatsApp",
    publisher: { "@id": `${origin}/#organization` },
    offers: {
      "@type": "Offer",
      price: (siteConfig.priceMonthlyExclVatCents / 100).toFixed(2),
      priceCurrency: "EUR",
      url: siteConfig.signupUrl,
      priceSpecification: {
        "@type": "UnitPriceSpecification",
        price: (siteConfig.priceMonthlyExclVatCents / 100).toFixed(2),
        priceCurrency: "EUR",
        valueAddedTaxIncluded: false,
        billingDuration: "P1M",
        unitText: "per maand, excl. btw",
      },
    },
  }),
  faqPage: (items: { question: string; answer: string }[]) => ({
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map(({ question, answer }) => ({ "@type": "Question", name: question, acceptedAnswer: { "@type": "Answer", text: answer } })),
  }),
  article: (headline: string, path: string, description: string, date: Date) => ({
    "@context": "https://schema.org",
    "@type": "Article",
    headline,
    description,
    url: origin + path,
    inLanguage: "nl",
    datePublished: date.toISOString().slice(0, 10),
    author: { "@id": `${origin}/#organization` },
    publisher: { "@id": `${origin}/#organization` },
  }),
  breadcrumb: (crumbs: [name: string, path: string][]) => ({
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: crumbs.map(([name, path], i) => ({ "@type": "ListItem", position: i + 1, name, item: origin + path })),
  }),
};
