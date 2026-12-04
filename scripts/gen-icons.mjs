/**
 * 生成 PWA 图标（无第三方依赖）
 * 纯 Node 实现的 PNG 编码：zlib + CRC32
 * 图形：蓝色圆角方块 + 白色纸飞机（品牌符号）
 */
import { deflateSync } from 'node:zlib';
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const outDir = resolve(__dirname, '../public');
const iconDir = resolve(outDir, 'icons');
mkdirSync(iconDir, { recursive: true });

const BLUE = [31, 94, 214];
const BLUE_DARK = [26, 76, 176];
const LIGHT = [143, 179, 245];

const crcTable = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crc]);
}

function encodePNG(width, height, rgba) {
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (width * 4 + 1)] = 0;
    rgba.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  }
  return Buffer.concat([
    sig,
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const inTriangle = (px, py, a, b, c) => {
  const s = (p1, p2, p3) => (p1[0] - p3[0]) * (p2[1] - p3[1]) - (p2[0] - p3[0]) * (p1[1] - p3[1]);
  const d1 = s([px, py], a, b);
  const d2 = s([px, py], b, c);
  const d3 = s([px, py], c, a);
  const neg = d1 < 0 || d2 < 0 || d3 < 0;
  const pos = d1 > 0 || d2 > 0 || d3 > 0;
  return !(neg && pos);
};

const inRoundRect = (px, py, r) => {
  if (px < 0 || py < 0 || px > 1 || py > 1) return false;
  const dx = Math.max(r - px, 0, px - (1 - r));
  const dy = Math.max(r - py, 0, py - (1 - r));
  return dx * dx + dy * dy <= r * r;
};

function drawIcon(size, { maskable = false } = {}) {
  const SS = 4;
  const buf = Buffer.alloc(size * size * 4);
  const r = maskable ? 0 : 0.22;
  const scale = maskable ? 0.62 : 0.78;
  const off = (1 - scale) / 2;

  const A = [off + 0.20 * scale, off + 0.50 * scale];
  const B = [off + 0.84 * scale, off + 0.24 * scale];
  const C = [off + 0.52 * scale, off + 0.82 * scale];
  const D = [off + 0.20 * scale, off + 0.50 * scale];
  const E = [off + 0.52 * scale, off + 0.82 * scale];
  const F = [off + 0.44 * scale, off + 0.55 * scale];

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let rs = 0, gs = 0, bs = 0, as = 0;
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const px = (x + (sx + 0.5) / SS) / size;
          const py = (y + (sy + 0.5) / SS) / size;
          let col = null;
          if (!inRoundRect(px, py, r)) {
            col = [0, 0, 0, 0];
          } else if (inTriangle(px, py, D, E, F)) {
            col = [...LIGHT, 255];
          } else if (inTriangle(px, py, A, B, C)) {
            col = [255, 255, 255, 255];
          } else {
            const t = Math.min(1, Math.max(0, (py - off) / scale));
            col = [
              Math.round(BLUE_DARK[0] * (1 - t * 0.1)),
              Math.round(BLUE_DARK[1] * (1 - t * 0.1)),
              Math.round(BLUE_DARK[2] * (1 - t * 0.1)),
              255,
            ];
          }
          rs += col[0]; gs += col[1]; bs += col[2]; as += col[3];
        }
      }
      const n = SS * SS;
      const i = (y * size + x) * 4;
      buf[i] = Math.round(rs / n);
      buf[i + 1] = Math.round(gs / n);
      buf[i + 2] = Math.round(bs / n);
      buf[i + 3] = Math.round(as / n);
    }
  }
  return encodePNG(size, size, buf);
}

writeFileSync(resolve(iconDir, 'icon-192.png'), drawIcon(192));
writeFileSync(resolve(iconDir, 'icon-512.png'), drawIcon(512));
writeFileSync(resolve(iconDir, 'icon-maskable-512.png'), drawIcon(512, { maskable: true }));
writeFileSync(resolve(outDir, 'apple-touch-icon.png'), drawIcon(180));

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <rect width="64" height="64" rx="14" fill="#1f5ed6"/>
  <path d="M15 32 L54 16 L34 51 L28 36 Z" fill="#ffffff"/>
  <path d="M15 32 L28 36 L28 45 Z" fill="#8fb3f5"/>
</svg>
`;
writeFileSync(resolve(outDir, 'favicon.svg'), svg);
console.log('icons generated:', ['icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png', 'favicon.svg'].join(', '));
