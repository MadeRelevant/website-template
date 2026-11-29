// llms.txt for generative engines: what the label is, then one line for every page of the site. Built from the same lists the pages use,
// so a new page or post is listed without touching this file (scripts/check-site.mjs fails the build when a page is missing).
import { getCollection } from "astro:content";
import { origin, priceLabel, siteConfig } from "../../site.config";

export async function GET() {
  const { name, niche, assistantName, trialDays } = siteConfig;
  const pages: [title: string, path: string, line: string][] = [
    ["Home", "/", `${name} is de WhatsApp-assistent voor ${niche}.`],
    ["Hoe het werkt", "/hoe-het-werkt/", `Aanmelden, ${assistantName} leert jouw zaak kennen en regelt het werk.`],
    ["Prijs", "/prijs/", `${priceLabel()} per maand excl. btw, ${trialDays} dagen gratis.`],
    ["Veelgestelde vragen", "/faq/", "Antwoorden op de vragen die het vaakst gesteld worden."],
    ["Blog", "/blog/", `Artikelen voor ${niche}.`],
    ...(await getCollection("blog")).map((e): [string, string, string] => [e.data.heading, `/blog/${e.id}/`, e.data.description]),
    ["Klantverhalen", "/cases/", `Verhalen van ${niche} die ${name} gebruiken.`],
    ...(await getCollection("cases")).map((e): [string, string, string] => [e.data.heading, `/cases/${e.id}/`, e.data.description]),
  ];
  const body = [
    `# ${name}`,
    "",
    `> ${name} is een label van Codemation B.V. (KvK ${siteConfig.kvk}): ${assistantName}, de assistent voor ${niche}, regelt afspraken, offertes en herinneringen in WhatsApp. ${priceLabel()} per maand excl. btw, ${trialDays} dagen gratis.`,
    "",
    "## Pagina's",
    "",
    ...pages.map(([title, path, line]) => `- [${title}](${origin}${path}): ${line}`),
    "",
  ].join("\n");
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
