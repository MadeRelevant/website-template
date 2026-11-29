// @ts-check
import { defineConfig } from "astro/config";
import tailwindcss from "@tailwindcss/vite";
import sitemap from "@astrojs/sitemap";
import { siteConfig } from "./site.config.ts";

// LIGHTHOUSE_ORIGIN: the Lighthouse step builds a second copy whose canonical and og URLs point at the local server, because Lighthouse's
// canonical audit fails when the canonical host differs from the host it measures. Only the host changes; the gates run on the normal build.
export default defineConfig({
  site: process.env.LIGHTHOUSE_ORIGIN ?? `https://${siteConfig.domain}`,
  trailingSlash: "always",
  build: { inlineStylesheets: "always" },
  integrations: [sitemap({ filter: (page) => !page.endsWith("/404/") })],
  vite: { plugins: [tailwindcss()] },
});
