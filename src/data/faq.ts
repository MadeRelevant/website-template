// The questions of the FAQ page, once: the page shows them and the FAQPage JSON-LD repeats the same text (the gate compares both).
import { priceLabel, siteConfig } from "../../site.config.ts";

export const faq: { question: string; answer: string }[] = [
  { question: `Wat kost ${siteConfig.name}?`, answer: `${priceLabel()} per maand, excl. btw. De eerste ${siteConfig.trialDays} dagen zijn gratis en je zit nergens aan vast.` },
  { question: `Wie is ${siteConfig.assistantName}?`, answer: `${siteConfig.assistantName} is de assistent van ${siteConfig.name}. Je stuurt een bericht in WhatsApp, ${siteConfig.assistantName} regelt het saaie werk en laat zien wat er is gedaan.` },
  { question: "Moet ik iets installeren?", answer: `Nee. Je meldt je aan op mijn.${siteConfig.domain} en ${siteConfig.assistantName} praat met je via WhatsApp. Een computer is niet nodig.` },
  { question: "Wat gebeurt er met mijn gegevens?", answer: `${siteConfig.name} is een label van Codemation B.V. Je gegevens blijven in Nederland en zijn alleen van jou. Lees de privacyverklaring van Codemation voor de details.` },
];
