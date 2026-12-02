// The launch gates, as pure functions over a built site folder. scripts/check-site.mjs runs them on dist/ and fails the build, test/gates.test.mjs
// runs them on the fixtures in test/fixtures/ and proves each one fails. Every message starts with the page it is about.
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { formatAmount, loadLivePrice, pricesUrl } from "../src/lib/live-price.ts";

export const aiCrawlers = ["GPTBot", "ClaudeBot", "PerplexityBot", "Google-Extended"];
export const titleLength = [50, 60];
export const descriptionLength = [140, 160];
export const ogSize = { width: 1200, height: 630 };

const entities = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'", "&#x27;": "'", "&#34;": '"' };
const decode = (text) => text.replace(/&(amp|lt|gt|quot|#39|#x27|#34);/g, (m) => entities[m]);
const length = (text) => [...text].length;
const meta = (html, attr, name) => html.match(new RegExp(`<meta\\s+[^>]*${attr}="${name}"[^>]*>`, "i"))?.[0];
const content = (tag) => (tag === undefined ? undefined : decode(tag.match(/content="([^"]*)"/)?.[1] ?? ""));
/** The text a visitor reads: no scripts, styles, comments or tags. */
export const visibleText = (html) => decode(html.replace(/<!--[\s\S]*?-->/g, "").replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, " ").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();

/** Every page of a built site: [{ path: "/blog/x/", file: <absolute path> }], from the index.html files and 404.html. */
export function pagesIn(root) {
  const found = [];
  const walk = (dir, prefix) => {
    for (const name of readdirSync(dir)) {
      const full = join(dir, name);
      if (statSync(full).isDirectory()) walk(full, `${prefix}${name}/`);
      else if (name === "index.html") found.push({ path: prefix || "/", file: full });
      else if (name === "404.html" && prefix === "/") found.push({ path: "/404/", file: full });
    }
  };
  walk(root, "/");
  return found.sort((a, b) => a.path.localeCompare(b.path));
}

const isNoindex = (html) => /<meta\s+name="robots"\s+content="[^"]*noindex/i.test(html);
export const indexablePages = (root) => pagesIn(root).filter(({ file }) => !isNoindex(readFileSync(file, "utf8")));

function pngSize(file) {
  const buf = readFileSync(file);
  if (buf.length < 24 || buf.readUInt32BE(0) !== 0x89504e47) return undefined;
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

function jsonLdNodes(html, failures, path) {
  const nodes = [];
  const blocks = [...html.matchAll(/<script\s+type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)];
  if (blocks.length === 0) failures.push(`${path}: no JSON-LD`);
  for (const [, body] of blocks) {
    try {
      const data = JSON.parse(decode(body));
      for (const node of Array.isArray(data) ? data : data["@graph"] ?? [data]) nodes.push(node);
    } catch (error) {
      failures.push(`${path}: invalid JSON-LD (${error.message})`);
    }
  }
  return nodes;
}

/** Which schemas a page must carry besides the Organization every page has. */
export const requiredSchemas = (path) => (path === "/" || path === "/prijs/" ? ["SoftwareApplication"] : path === "/faq/" ? ["FAQPage"] : []);

/** The page gates. `html`: the built page, `path`: its URL path, `root`: the built site folder (the og:image file is read from it). */
export function checkPage({ html, path, root, config }) {
  const failures = [];
  const fail = (message) => failures.push(`${path}: ${message}`);
  if (!/<html\s[^>]*lang="nl"/i.test(html)) fail('<html> lacks lang="nl"');
  if (!content(meta(html, "name", "build-sha"))) fail('no <meta name="build-sha"> (build with GIT_SHA set)');
  if (isNoindex(html)) return failures; // a noindex page (the 404) is out of the index: only lang and build-sha apply
  const title = decode(html.match(/<title>([\s\S]*?)<\/title>/i)?.[1] ?? "");
  const [tMin, tMax] = titleLength;
  if (!title) fail("no <title>");
  else if (length(title) < tMin || length(title) > tMax) fail(`title is ${length(title)} characters, expected ${tMin} to ${tMax}: "${title}"`);
  const description = content(meta(html, "name", "description"));
  const [dMin, dMax] = descriptionLength;
  if (!description) fail("no meta description");
  else if (length(description) < dMin || length(description) > dMax) fail(`description is ${length(description)} characters, expected ${dMin} to ${dMax}`);
  const canonical = decode(html.match(/<link\s+rel="canonical"\s+href="([^"]*)"/i)?.[1] ?? "");
  const expectedCanonical = `https://${config.domain}${path}`;
  if (!canonical) fail("no canonical");
  else if (canonical !== expectedCanonical) fail(`canonical is ${canonical}, expected ${expectedCanonical}`);
  const image = content(meta(html, "property", "og:image"));
  if (!image) fail("no og:image");
  else {
    const file = join(root, new URL(image).pathname);
    const size = existsSync(file) ? pngSize(file) : undefined;
    if (!existsSync(file)) fail(`og:image ${image} is not in the build`);
    else if (!size) fail(`og:image ${image} is not a PNG`);
    else if (size.width !== ogSize.width || size.height !== ogSize.height) fail(`og:image is ${size.width}x${size.height}, expected ${ogSize.width}x${ogSize.height}`);
  }
  if (content(meta(html, "property", "og:image:width")) !== String(ogSize.width) || content(meta(html, "property", "og:image:height")) !== String(ogSize.height)) fail("og:image:width and og:image:height are not 1200 and 630");

  const nodes = jsonLdNodes(html, failures, path);
  const ofType = (type) => nodes.filter((node) => [node["@type"]].flat().includes(type));
  const organization = ofType("Organization")[0];
  if (!organization) fail("JSON-LD has no Organization");
  else if (!/codemation/i.test(organization.parentOrganization?.name ?? "")) fail("Organization has no parentOrganization Codemation B.V.");
  const text = visibleText(html);
  for (const type of requiredSchemas(path)) if (ofType(type).length === 0) fail(`JSON-LD has no ${type}`);
  for (const app of ofType("SoftwareApplication")) {
    const price = (config.priceMonthlyExclVatCents / 100).toFixed(2);
    const offer = [app.offers].flat()[0];
    if (!offer) fail("SoftwareApplication has no Offer");
    else {
      if (Number(offer.price) !== Number(price)) fail(`Offer price is ${offer.price}, the config price is ${price}`);
      if (offer.priceCurrency !== "EUR") fail(`Offer currency is ${offer.priceCurrency}, expected EUR`);
      if (offer.priceSpecification?.valueAddedTaxIncluded !== false) fail("Offer does not state valueAddedTaxIncluded: false (price excl. VAT)");
    }
    if (!/excl\.?\s*btw/i.test(text)) fail('the page shows a price without saying "excl. btw"');
  }
  for (const faq of ofType("FAQPage")) {
    const questions = (faq.mainEntity ?? []).map((q) => q.name);
    const visible = [...html.matchAll(/<summary\b[^>]*>([\s\S]*?)<\/summary>/gi)].map(([, q]) => visibleText(q));
    if (questions.length === 0) fail("FAQPage has no questions");
    const missing = questions.filter((q) => !visible.includes(q));
    const extra = visible.filter((q) => !questions.includes(q));
    if (missing.length > 0) fail(`FAQPage questions not on the page: ${missing.join(" | ")}`);
    if (extra.length > 0) fail(`questions on the page missing from the FAQPage: ${extra.join(" | ")}`);
    for (const q of faq.mainEntity ?? []) if (!text.includes(q.acceptedAnswer?.text ?? "\u0000")) fail(`FAQPage answer to "${q.name}" differs from the visible answer`);
  }
  return failures;
}

const groups = (robots) => {
  const result = [];
  let current;
  for (const raw of robots.split(/\r?\n/)) {
    const line = raw.replace(/#.*$/, "").trim();
    const [key, ...rest] = line.split(":");
    const value = rest.join(":").trim();
    if (!line) continue;
    if (key.toLowerCase() === "user-agent") { if (!current || current.rules.length > 0) { current = { agents: [], rules: [] }; result.push(current); } current.agents.push(value.toLowerCase()); }
    else if (current) current.rules.push([key.toLowerCase(), value]);
  }
  return result;
};

/** The site gates: sitemap, robots.txt, llms.txt. `root`: the built site folder. */
export function checkSite({ root, config }) {
  const failures = [];
  const origin = `https://${config.domain}`;
  const pages = indexablePages(root);
  const index = join(root, "sitemap-index.xml");
  if (!existsSync(index)) failures.push("/sitemap-index.xml: no sitemap");
  else {
    const locs = readdirSync(root).filter((f) => /^sitemap-\d+\.xml$/.test(f)).flatMap((f) => [...readFileSync(join(root, f), "utf8").matchAll(/<loc>([^<]*)<\/loc>/g)].map((m) => m[1]));
    if (locs.length === 0) failures.push("/sitemap-index.xml: no sitemap-N.xml with pages");
    for (const { path } of pages) if (!locs.includes(origin + path)) failures.push(`${path}: not in the sitemap`);
  }
  const robotsFile = join(root, "robots.txt");
  if (!existsSync(robotsFile)) failures.push("/robots.txt: missing");
  else {
    const robots = readFileSync(robotsFile, "utf8");
    const all = groups(robots);
    for (const bot of aiCrawlers) {
      const own = all.filter((g) => g.agents.includes(bot.toLowerCase()));
      const applicable = own.length > 0 ? own : all.filter((g) => g.agents.includes("*"));
      if (applicable.some((g) => g.rules.some(([k, v]) => k === "disallow" && v === "/"))) failures.push(`/robots.txt: blocks ${bot}`);
      else if (own.length === 0) failures.push(`/robots.txt: does not name ${bot} (add "User-agent: ${bot}" with "Allow: /")`);
      else if (!own.some((g) => g.rules.some(([k, v]) => k === "allow" && v === "/"))) failures.push(`/robots.txt: ${bot} has no "Allow: /"`);
    }
    if (!robots.includes(`Sitemap: ${origin}/sitemap-index.xml`)) failures.push(`/robots.txt: no "Sitemap: ${origin}/sitemap-index.xml" line`);
  }
  const llmsFile = join(root, "llms.txt");
  if (!existsSync(llmsFile)) failures.push("/llms.txt: missing");
  else {
    const llms = readFileSync(llmsFile, "utf8");
    for (const { path } of pages) if (!llms.includes(`(${origin}${path})`)) failures.push(`${path}: not listed in llms.txt`);
  }
  return failures;
}

export const livePriceEnv = "LIVE_PRICE_URL";

/**
 * The live price gate: the label's app must answer the price site.config.ts holds, so a price changed on one side only fails the build, naming both.
 * The endpoint is https://mijn.<domain>/api/public/prices; `env.LIVE_PRICE_URL` points the gate at a stub (tests). An endpoint that cannot be read
 * (error, timeout, not 200, malformed body) fails the build. The one exception is `skipWhenHostNotLive`, for the template's example label whose app
 * host does not exist: a host that does not resolve (ENOTFOUND) is then skipped with a logged reason, never silently.
 */
export async function checkLivePrice({ config, env = {}, fetchImpl, timeoutMs, skipWhenHostNotLive = false, log = console.log }) {
  const url = env[livePriceEnv] || pricesUrl(config.domain);
  try {
    const live = await loadLivePrice(url, { fetchImpl, timeoutMs });
    const configured = config.priceMonthlyExclVatCents;
    if (live === configured) return [];
    return [`live price: ${url} says €${formatAmount(live)} (${live} cents) but site.config.ts has €${formatAmount(configured)} (${configured} cents): change priceMonthlyExclVatCents or the label's price in the control plane so they agree`];
  } catch (error) {
    if (skipWhenHostNotLive && error?.cause?.code === "ENOTFOUND") {
      log(`check-site: live price skipped, ${new URL(url).host} does not exist (the label's app is not live)`);
      return [];
    }
    return [`live price: cannot read ${url}: ${error.message}${error.cause?.code ? ` (${error.cause.code})` : ""}`];
  }
}

/** Everything: the site gates and the page gates of every page. */
export function checkBuild({ root, config }) {
  return [...checkSite({ root, config }), ...pagesIn(root).flatMap(({ path, file }) => checkPage({ html: readFileSync(file, "utf8"), path, root, config }))];
}
