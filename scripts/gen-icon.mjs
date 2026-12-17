import zlib from 'node:zlib';
import fs from 'node:fs';
import path from 'node:path';

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePng(size, pixelFn) {
  const stride = size * 4 + 1;
  const raw = Buffer.alloc(stride * size);
  for (let y = 0; y < size; y++) {
    raw[y * stride] = 0;
    for (let x = 0; x < size; x++) {
      const [r, g, b, a] = pixelFn(x, y, size);
      const idx = y * stride + 1 + x * 4;
      raw[idx] = r;
      raw[idx + 1] = g;
      raw[idx + 2] = b;
      raw[idx + 3] = a;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const compressed = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', compressed),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function sdRoundedBox(px, py, bx, by, r) {
  const qx = Math.abs(px) - bx + r;
  const qy = Math.abs(py) - by + r;
  const out = Math.hypot(Math.max(qx, 0), Math.max(qy, 0));
  const inside = Math.min(Math.max(qx, qy), 0);
  return out + inside - r;
}

function sdSegment(px, py, ax, ay, bx, by) {
  const pax = px - ax, pay = py - ay;
  const bax = bx - ax, bay = by - ay;
  const h = clamp((pax * bax + pay * bay) / (bax * bax + bay * bay), 0, 1);
  return Math.hypot(pax - bax * h, pay - bay * h);
}

// Crisp QQ-Music style icon: Pure white rounded card with subtle border + #31C27C emerald music note,
// OR #31C27C emerald rounded square with pure white music note (super visible on both light & dark Windows taskbars!)
function drawMusicIcon(x, y, size) {
  // Normalized coordinates [-1, 1]
  const u = ((x + 0.5) / size) * 2 - 1;
  const v = ((y + 0.5) / size) * 2 - 1;
  const aa = 2.5 / size;

  // Rounded square background (#31C27C emerald green)
  const dBox = sdRoundedBox(u, v, 0.88, 0.88, 0.40);
  const bgAlpha = 1 - smoothstep(-aa, aa, dBox);
  if (bgAlpha <= 0.001) return [0, 0, 0, 0];

  // Subtle top-to-bottom clean highlight on green (#34CC83 -> #2BB673)
  const tGrad = clamp((v + 0.88) / 1.76, 0, 1);
  let r = Math.round(52 * (1 - tGrad) + 43 * tGrad);
  let g = Math.round(204 * (1 - tGrad) + 182 * tGrad);
  let b = Math.round(131 * (1 - tGrad) + 115 * tGrad);

  // Double beamed music note in pure white (#FFFFFF)
  // Left note head at (-0.28, 0.28), Right note head at (0.22, 0.18)
  const dHead1 = Math.hypot((u + 0.27) * 0.92, (v - 0.27) * 1.12) - 0.175;
  const dHead2 = Math.hypot((u - 0.23) * 0.92, (v - 0.17) * 1.12) - 0.175;
  // Stems
  const dStem1 = sdSegment(u, v, -0.125, 0.26, -0.125, -0.34) - 0.058;
  const dStem2 = sdSegment(u, v, 0.375, 0.16, 0.375, -0.44) - 0.058;
  // Top beam
  const dBeam = sdSegment(u, v, -0.125, -0.33, 0.375, -0.43) - 0.082;

  const dNote = Math.min(dHead1, dHead2, dStem1, dStem2, dBeam);
  const noteAlpha = 1 - smoothstep(-aa, aa, dNote);

  r = Math.round(r * (1 - noteAlpha) + 255 * noteAlpha);
  g = Math.round(g * (1 - noteAlpha) + 255 * noteAlpha);
  b = Math.round(b * (1 - noteAlpha) + 255 * noteAlpha);

  return [r, g, b, Math.round(bgAlpha * 255)];
}

function buildIco(pngBuffersWithSizes) {
  const count = pngBuffersWithSizes.length;
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2); // ICO
  header.writeUInt16LE(count, 4);

  const dirEntries = [];
  let offset = 6 + count * 16;

  for (const { size, png } of pngBuffersWithSizes) {
    const entry = Buffer.alloc(16);
    entry[0] = size >= 256 ? 0 : size;
    entry[1] = size >= 256 ? 0 : size;
    entry[2] = 0;
    entry[3] = 0;
    entry.writeUInt16LE(1, 4); // planes
    entry.writeUInt16LE(32, 6); // bpp
    entry.writeUInt32LE(png.length, 8);
    entry.writeUInt32LE(offset, 12);
    dirEntries.push(entry);
    offset += png.length;
  }

  return Buffer.concat([header, ...dirEntries, ...pngBuffersWithSizes.map((p) => p.png)]);
}

const outDir = path.resolve('resources');
fs.mkdirSync(outDir, { recursive: true });

const png256 = encodePng(256, drawMusicIcon);
const png64 = encodePng(64, drawMusicIcon);
const png32 = encodePng(32, drawMusicIcon);
const png16 = encodePng(16, drawMusicIcon);

fs.writeFileSync(path.join(outDir, 'icon.png'), png256);
fs.writeFileSync(path.join(outDir, 'tray.png'), png32);
fs.writeFileSync(
  path.join(outDir, 'icon.ico'),
  buildIco([
    { size: 256, png: png256 },
    { size: 64, png: png64 },
    { size: 32, png: png32 },
    { size: 16, png: png16 },
  ])
);

console.log('Generated resources/icon.png, resources/tray.png, and resources/icon.ico');
