// Runs after `astro build` (npm run build): fails the build when a page or the site breaks a launch gate, naming the page.
// Usage: node scripts/check-site.mjs [dist-folder]
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { siteConfig } from "../site.config.ts";
import { checkBuild, checkLivePrice, pagesIn } from "./gates.mjs";

const root = resolve(process.argv[2] ?? "dist");
if (!existsSync(root)) throw new Error(`check-site: ${root} does not exist, run astro build first`);
// The template's example label has no app host: there a host that does not exist skips the live price gate (logged). A real label removes this flag.
const failures = [...checkBuild({ root, config: siteConfig }), ...(await checkLivePrice({ config: siteConfig, env: process.env, skipWhenHostNotLive: true }))];
if (failures.length > 0) {
  console.error(`check-site: ${failures.length} failure(s)\n  ${failures.join("\n  ")}`);
  process.exit(1);
}
console.log(`check-site: ${pagesIn(root).length} pages ok`);
