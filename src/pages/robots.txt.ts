// robots.txt, built from the config so the sitemap line always names the right domain. The AI crawlers are named on purpose: a label wants to be
// found by generative engines too (scripts/check-site.mjs fails the build when one of them is blocked).
import { origin } from "../../site.config";

const aiCrawlers = ["GPTBot", "ClaudeBot", "PerplexityBot", "Google-Extended"];

export function GET() {
  const body = ["User-agent: *", "Allow: /", "", ...aiCrawlers.flatMap((bot) => [`User-agent: ${bot}`, "Allow: /", ""]), `Sitemap: ${origin}/sitemap-index.xml`, ""].join("\n");
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
