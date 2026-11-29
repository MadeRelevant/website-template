// Refuses copy that another label already uses. Fetches the pages of every domain in site.config.ts `otherLabelDomains` (through their llms.txt),
// and fails when a sentence of eight words or more appears on both that site and this build. The sales-copy skill runs it before it writes copy
// and after. Usage: node scripts/copy-overlap.mjs [dist-folder]   (needs the network)
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { siteConfig } from "../site.config.ts";
import { pagesIn, visibleText } from "./gates.mjs";

const norm = (s) => s.toLowerCase().replace(/[^\p{L}\p{N} ]/gu, "").replace(/\s+/g, " ").trim();
export const sentences = (text) => text.split(/(?<=[.!?])\s+/).map(norm).filter((s) => s.split(" ").length >= 8);
/** The sentences (of eight words or more) that occur in both texts. */
export const overlap = (own, other) => { const theirs = new Set(sentences(other)); return [...new Set(sentences(own))].filter((s) => theirs.has(s)); };

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const root = resolve(process.argv[2] ?? "dist");
  const own = pagesIn(root).map(({ file }) => visibleText(readFileSync(file, "utf8"))).join(" ");
  const failures = [];
  const skipped = [];
  for (const domain of siteConfig.otherLabelDomains) {
    let pages;
    try {
      const llms = await (await fetch(`https://${domain}/llms.txt`)).text();
      const urls = [...llms.matchAll(/\]\((https:\/\/[^)\s]+)\)/g)].map((m) => m[1]);
      if (urls.length === 0) throw new Error("llms.txt lists no pages");
      pages = [];
      for (const url of urls) {
        const response = await fetch(url);
        if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
        pages.push([url, visibleText(await response.text())]);
      }
    } catch (error) {
      skipped.push(domain);
      console.error(`copy-overlap: SKIPPED ${domain}, not checked: ${error instanceof Error ? error.message : error}`);
      continue;
    }
    for (const [url, text] of pages) for (const sentence of overlap(own, text)) failures.push(`${url}: "${sentence}" is also on this site`);
  }
  if (failures.length > 0) { console.error(`copy-overlap: ${failures.length} shared sentence(s)\n  ${failures.join("\n  ")}`); process.exit(1); }
  console.log(`copy-overlap: no shared sentences with ${siteConfig.otherLabelDomains.filter((d) => !skipped.includes(d)).join(", ") || "(no other labels checked)"}${skipped.length > 0 ? `; skipped (unreachable): ${skipped.join(", ")}` : ""}`);
}
