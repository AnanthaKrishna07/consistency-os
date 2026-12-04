/**
 * CONSISTENCY OS — Branded PWA Icon Generator
 *
 * Generates PNG icons for PWA manifest and Apple Touch Icon using pure Node.js + zlib.
 * Renders a dark rounded-tile backdrop (#080A0D / #151B23) with a cyan (#29D5F2)
 * consistency ring and emerald (#37D99A) inner pulse/check arc.
 *
 * Run: node scripts/generate-icons.mjs
 */

import { writeFileSync, mkdirSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import { deflateSync } from "zlib";

const __dirname = dirname(fileURLToPath(import.meta.url));
const iconsDir = join(__dirname, "..", "public", "icons");
mkdirSync(iconsDir, { recursive: true });

function hexToRgb(hex) {
  const h = hex.replace("#", "");
  return {
    r: parseInt(h.substring(0, 2), 16),
    g: parseInt(h.substring(2, 4), 16),
    b: parseInt(h.substring(4, 6), 16),
  };
}

function makeCrcTable() {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let j = 0; j < 8; j++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c;
  }
  return table;
}
const CRC_TABLE = makeCrcTable();

function crc32(buf) {
  let crc = 0xffffffff;
  for (const byte of buf) {
    crc = (crc >>> 8) ^ CRC_TABLE[(crc ^ byte) & 0xff];
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuffer = Buffer.from(type, "ascii");
  const crcBuffer = Buffer.alloc(4);
  crcBuffer.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])), 0);
  return Buffer.concat([len, typeBuffer, data, crcBuffer]);
}

function blend(bg, fg, alpha) {
  return {
    r: Math.round(bg.r * (1 - alpha) + fg.r * alpha),
    g: Math.round(bg.g * (1 - alpha) + fg.g * alpha),
    b: Math.round(bg.b * (1 - alpha) + fg.b * alpha),
  };
}

function createBrandPng(size, { maskable = false } = {}) {
  const bg = hexToRgb("#080A0D");
  const card = hexToRgb("#151B23");
  const border = hexToRgb("#1E2630");
  const cyan = hexToRgb("#29D5F2");
  const emerald = hexToRgb("#37D99A");

  const cx = size / 2;
  const cy = size / 2;
  // Maskable icons require safe zone inside central 80% circle
  const scale = maskable ? 0.72 : 0.88;
  const outerR = (size / 2) * scale * 0.78;
  const ringThickness = Math.max(3, size * 0.085 * scale);
  const innerR = outerR - ringThickness;
  const dotR = size * 0.095 * scale;

  const tileHalf = (size / 2) * (maskable ? 1 : 0.92);
  const tileCorner = size * 0.22;

  const channels = 4;
  const rows = [];

  for (let y = 0; y < size; y++) {
    const row = Buffer.alloc(1 + size * channels, 0);
    for (let x = 0; x < size; x++) {
      let color = bg;

      // Rounded tile surface
      const dxTile = Math.abs(x - cx) - (tileHalf - tileCorner);
      const dyTile = Math.abs(y - cy) - (tileHalf - tileCorner);
      const tileDist =
        Math.hypot(Math.max(dxTile, 0), Math.max(dyTile, 0)) - tileCorner;

      if (tileDist <= 0) {
        color = tileDist > -Math.max(1.5, size * 0.012) && !maskable ? border : card;
      }

      // Consistency ring (gap at top-right quadrant for dynamic progression look)
      const dx = x - cx;
      const dy = y - cy;
      const dist = Math.hypot(dx, dy);
      const angle = Math.atan2(dy, dx); // -PI..PI

      // Smooth anti-aliased ring
      const inRing = dist >= innerR && dist <= outerR;
      const isGap = angle > -Math.PI * 0.42 && angle < -Math.PI * 0.08;
      if (inRing && !isGap) {
        const edgeDist = Math.min(dist - innerR, outerR - dist);
        const aa = Math.min(1, Math.max(0, edgeDist));
        color = blend(color, cyan, aa);
      }

      // Emerald completion node in gap & center focus dot
      const nodeAngle = -Math.PI * 0.25;
      const nodeDist = Math.hypot(
        dx - Math.cos(nodeAngle) * ((innerR + outerR) / 2),
        dy - Math.sin(nodeAngle) * ((innerR + outerR) / 2)
      );
      if (nodeDist <= ringThickness * 0.65) {
        color = emerald;
      }

      if (dist <= dotR) {
        const aa = Math.min(1, Math.max(0, dotR - dist + 0.5));
        color = blend(color, cyan, aa);
      }

      const offset = 1 + x * channels;
      row[offset] = color.r;
      row[offset + 1] = color.g;
      row[offset + 2] = color.b;
      row[offset + 3] = 255;
    }
    rows.push(row);
  }

  const rawData = Buffer.concat(rows);
  const compressed = deflateSync(rawData, { level: 9 });
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  const ihdrData = Buffer.alloc(13);
  ihdrData.writeUInt32BE(size, 0);
  ihdrData.writeUInt32BE(size, 4);
  ihdrData[8] = 8;
  ihdrData[9] = 6;
  ihdrData[10] = 0;
  ihdrData[11] = 0;
  ihdrData[12] = 0;

  return Buffer.concat([
    signature,
    chunk("IHDR", ihdrData),
    chunk("IDAT", compressed),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

const targets = [
  { file: "icon-192.png", size: 192, maskable: false },
  { file: "icon-512.png", size: 512, maskable: false },
  { file: "icon-maskable-512.png", size: 512, maskable: true },
  { file: "apple-touch-icon.png", size: 180, maskable: true },
];

for (const t of targets) {
  const png = createBrandPng(t.size, { maskable: t.maskable });
  const outPath = join(iconsDir, t.file);
  writeFileSync(outPath, png);
  console.log(`Created ${outPath} (${png.length} bytes)`);
}
