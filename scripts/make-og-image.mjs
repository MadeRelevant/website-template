// Writes public/og.png: a 1200x630 solid brand-coloured placeholder (no image library needed). Replace it with a designed image of the same size;
// the gate (scripts/check-site.mjs) reads the real width and height of the file every page names as og:image.
import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";
import { siteConfig } from "../site.config.ts";

const [width, height] = [1200, 630];
const [r, g, b] = [1, 3, 5].map((i) => parseInt(siteConfig.theme.brand.slice(i, i + 2), 16));
const row = Buffer.alloc(1 + width * 3);
for (let x = 0; x < width; x++) row.set([r, g, b], 1 + x * 3);
const raw = Buffer.concat(Array.from({ length: height }, () => row));
const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (buf) => { let c = 0xffffffff; for (const byte of buf) c = crcTable[(c ^ byte) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (type, data) => {
  const body = Buffer.concat([Buffer.from(type), data]);
  const out = Buffer.alloc(8 + data.length + 4);
  out.writeUInt32BE(data.length, 0); body.copy(out, 4); out.writeUInt32BE(crc(body), 8 + data.length);
  return out;
};
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(width, 0); ihdr.writeUInt32BE(height, 4); ihdr.set([8, 2, 0, 0, 0], 8);
mkdirSync(new URL("../public/", import.meta.url), { recursive: true });
writeFileSync(new URL("../public/og.png", import.meta.url), Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]));
console.log(`public/og.png: ${width}x${height}`);
