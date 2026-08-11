/**
 * Generates the PWA / home-screen icons.
 *
 * Written by hand against zlib rather than pulling in an image library: the mark is
 * a few rectangles and a rounded square, which is not worth a dependency. Run with
 * `npm run icons` after changing the artwork.
 */
import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = resolve(dirname(fileURLToPath(import.meta.url)), '../public');

/* ------------------------------------------------------------ png encoder */

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

const crc32 = (buf) => {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};

const chunk = (type, data) => {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
};

/** `pixels` is RGBA, width*height*4. */
function encodePng(width, height, pixels) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;  // bit depth
  ihdr[9] = 6;  // colour type RGBA
  // 10,11,12 = compression, filter, interlace — all zero

  // Each scanline is prefixed with filter type 0 (none).
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y += 1) {
    raw[y * (width * 4 + 1)] = 0;
    pixels.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  }

  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

/* --------------------------------------------------------------- artwork */

const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

const BG = hex('#15171d');      // app surface
const BAR = hex('#3987e5');     // series slot 1
const BAR_DIM = hex('#2c4f7c');

/**
 * The mark: three ascending bars on the app's own dark surface — the same idea the
 * product is about, legible down to 32px.
 */
function draw(size, { maskable = false } = {}) {
  const px = Buffer.alloc(size * size * 4);
  const set = (x, y, [r, g, b], a = 255) => {
    if (x < 0 || y < 0 || x >= size || y >= size) return;
    const i = (y * size + x) * 4;
    // simple source-over so anti-aliased edges blend with what is underneath
    const alpha = a / 255;
    px[i] = Math.round(px[i] * (1 - alpha) + r * alpha);
    px[i + 1] = Math.round(px[i + 1] * (1 - alpha) + g * alpha);
    px[i + 2] = Math.round(px[i + 2] * (1 - alpha) + b * alpha);
    px[i + 3] = Math.max(px[i + 3], a);
  };

  // Maskable icons must survive a circular crop, so the artwork sits in the middle 80%.
  const inset = maskable ? Math.round(size * 0.1) : 0;
  const radius = maskable ? 0 : Math.round(size * 0.22);

  // Background — rounded square (or full bleed for maskable).
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      if (maskable) { set(x, y, BG); continue; }
      const dx = Math.min(x, size - 1 - x);
      const dy = Math.min(y, size - 1 - y);
      if (dx >= radius || dy >= radius) { set(x, y, BG); continue; }
      const d = Math.hypot(radius - dx, radius - dy);
      if (d <= radius - 0.5) set(x, y, BG);
      else if (d < radius + 0.5) set(x, y, BG, Math.round((radius + 0.5 - d) * 255));
    }
  }

  // Three bars, ascending — drawn inside the safe area.
  const area = size - inset * 2;
  const barW = Math.round(area * 0.14);
  const gap = Math.round(area * 0.09);
  const baseY = inset + Math.round(area * 0.74);
  const heights = [0.24, 0.38, 0.52].map((h) => Math.round(area * h));
  const totalW = barW * 3 + gap * 2;
  let x0 = inset + Math.round((area - totalW) / 2);

  heights.forEach((h, i) => {
    const colour = i === 2 ? BAR : BAR_DIM;
    const top = baseY - h;
    const r = Math.round(barW / 2);
    for (let y = top; y < baseY; y += 1) {
      for (let x = x0; x < x0 + barW; x += 1) {
        // round the top end only, square at the baseline
        const dyTop = y - (top + r);
        if (dyTop < 0) {
          const dx = Math.abs(x - (x0 + barW / 2 - 0.5));
          const d = Math.hypot(dx, -dyTop);
          if (d <= r - 0.5) set(x, y, colour);
          else if (d < r + 0.5) set(x, y, colour, Math.round((r + 0.5 - d) * 255));
        } else set(x, y, colour);
      }
    }
    x0 += barW + gap;
  });

  return px;
}

/* ------------------------------------------------------------------ write */

mkdirSync(OUT, { recursive: true });

const targets = [
  ['icon-192.png', 192, {}],
  ['icon-512.png', 512, {}],
  ['icon-maskable-512.png', 512, { maskable: true }],
  ['apple-touch-icon.png', 180, {}],   // iOS home screen
  ['favicon-32.png', 32, {}],
];

targets.forEach(([name, size, opts]) => {
  writeFileSync(resolve(OUT, name), encodePng(size, size, draw(size, opts)));
  console.log(`wrote ${name} (${size}×${size})`);
});
