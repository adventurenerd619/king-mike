// Generates the King Mike icon procedurally (golden crown on a royal medallion).
// Pure JS rasterizer + PNG encoder, no external assets.
//   node scripts/make-icon.mjs            -> build/icon.png (512x512)
// Also exported: renderIcon(w, h, opts) -> PNG Buffer, used by scripts/android-icons.mjs.
import fs from 'fs';
import zlib from 'zlib';
import { fileURLToPath } from 'url';

function inPoly(x, y, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
const crown = [[110, 380], [100, 190], [180, 290], [256, 120], [332, 290], [412, 190], [402, 380]];
const band = [[100, 360], [412, 360], [412, 412], [100, 412]];
const circles = [[100, 180, 22], [256, 108, 24], [412, 180, 22]];
const gems = [[256, 386, 18, [232, 40, 60]], [170, 386, 13, [45, 140, 240]], [342, 386, 13, [39, 194, 92]]];

/** Colour of the icon at (x, y) in 512-unit icon space, or null if transparent. */
function shade(x, y, medallion) {
  const cx = x - 256, cy = y - 256;
  const r = Math.hypot(cx, cy);
  const outline = [59, 29, 14];
  if (medallion) {
    if (r > 250) return null;
    if (r > 236) return outline;
    if (r > 214) return [255, 210 - (y / 512) * 60, 63];
  }
  for (const [gx, gy, gr, col] of gems) if (Math.hypot(x - gx, y - gy) < gr) return col;
  const onCrown = inPoly(x, y, crown) || inPoly(x, y, band) || circles.some(([a, b, c]) => Math.hypot(x - a, y - b) < c);
  const nearCrown = inPoly(x, y, crown.map(([a, b]) => [a + (a - 256) * 0.04, b + (b - 260) * 0.05])) || circles.some(([a, b, c]) => Math.hypot(x - a, y - b) < c + 7) || inPoly(x, y, [[94, 354], [418, 354], [418, 418], [94, 418]]);
  if (onCrown) { const t = (y - 100) / 320; return [255, 236 - t * 90, 120 - t * 110]; }
  if (nearCrown) return outline;
  if (!medallion) return null;
  const t = r / 214;
  return [150 - t * 80, 80 - t * 50, 210 - t * 90];
}

/**
 * Render a PNG.
 * @param {number} W width  @param {number} H height
 * @param {{ scale?: number, bg?: number[] | null, medallion?: boolean }} opts
 *   scale: icon size as a fraction of min(W, H); bg: solid RGB background (null = transparent);
 *   medallion: draw the round medallion (false = crown only)
 */
export function renderIcon(W, H, opts = {}) {
  const { scale = 1, bg = null, medallion = true } = opts;
  const size = Math.min(W, H) * scale;
  const ox = (W - size) / 2, oy = (H - size) / 2;
  const k = 512 / size;
  const ss = 3;
  const px = Buffer.alloc(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let r = 0, g = 0, b = 0, a = 0;
    // only sample inside the icon square
    const inside = x >= ox - 1 && x <= ox + size + 1 && y >= oy - 1 && y <= oy + size + 1;
    if (inside) {
      for (let sy = 0; sy < ss; sy++) for (let sx = 0; sx < ss; sx++) {
        const c = shade((x + (sx + 0.5) / ss - ox) * k, (y + (sy + 0.5) / ss - oy) * k, medallion);
        if (c) { r += c[0]; g += c[1]; b += c[2]; a++; }
      }
    }
    const i = (y * W + x) * 4, n = ss * ss, al = a / n;
    if (bg) {
      px[i] = (a ? r / a : 0) * al + bg[0] * (1 - al);
      px[i + 1] = (a ? g / a : 0) * al + bg[1] * (1 - al);
      px[i + 2] = (a ? b / a : 0) * al + bg[2] * (1 - al);
      px[i + 3] = 255;
    } else {
      px[i] = a ? r / a : 0; px[i + 1] = a ? g / a : 0; px[i + 2] = a ? b / a : 0; px[i + 3] = al * 255;
    }
  }
  return encodePng(W, H, px);
}

const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (buf) => { let c = 0xffffffff; for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (type, data) => {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const c = Buffer.alloc(4); c.writeUInt32BE(crc(td));
  return Buffer.concat([len, td, c]);
};
function encodePng(W, H, px) {
  const raw = Buffer.alloc((W * 4 + 1) * H);
  for (let y = 0; y < H; y++) { raw[y * (W * 4 + 1)] = 0; px.copy(raw, y * (W * 4 + 1) + 1, y * W * 4, (y + 1) * W * 4); }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  fs.mkdirSync('build', { recursive: true });
  fs.writeFileSync('build/icon.png', renderIcon(512, 512));
  console.log('build/icon.png written');
}
