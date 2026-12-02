// Lighthouse CI: mobile (the default form factor and throttling), every page of the build except the noindex 404, all four categories >= 95.
// Three runs per page, asserted on the median: one run let a single slow moment on a shared CI runner fail a page (MAD-2685, /blog/ 0.89 then green on rerun).
// `npm run lighthouse` builds dist-lighthouse first (canonical and og URLs on the local host, see astro.config.mjs) and runs this.
const { readdirSync, statSync } = require("node:fs");
const { join } = require("node:path");

const root = "./dist-lighthouse";
const pages = [];
const walk = (dir, prefix) => {
  for (const name of readdirSync(dir)) {
    if (statSync(join(dir, name)).isDirectory()) walk(join(dir, name), `${prefix}${name}/`);
    else if (name === "index.html") pages.push(prefix);
  }
};
walk(root, "/");

const minScore = 0.95;
module.exports = {
  ci: {
    collect: {
      staticDistDir: root,
      url: pages.map((path) => `http://localhost${path}`),
      numberOfRuns: 3,
      settings: { chromeFlags: "--no-sandbox --headless=new" },
    },
    assert: {
      assertions: Object.fromEntries(["performance", "accessibility", "best-practices", "seo"].map((c) => [`categories:${c}`, ["error", { minScore, aggregationMethod: "median" }]])),
    },
    upload: { target: "filesystem", outputDir: ".lighthouseci" },
  },
};
