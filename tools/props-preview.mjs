// Лист превью предметов, нарисованных кодом (src/game/propArt.ts), без браузера:
// контекст canvas подменяется растром, который записывает прямоугольники с
// учётом save/translate/scale, и кодируется в PNG.
//
//   npm run props                 → tools/props-sheet.png
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { crc32, deflateSync } from 'node:zlib';
import { drawProceduralProp, drawBathFront } from '../src/game/propArt.ts';

const here = dirname(fileURLToPath(import.meta.url));

/** Минимальный контекст 2D: только то, что используют painters пропов. */
function raster(width, height) {
  const rgba = Buffer.alloc(width * height * 4);
  const stack = [];
  let sx = 1, sy = 1, tx = 0, ty = 0, fill = [0, 0, 0];
  const put = (x, y) => {
    if (x < 0 || y < 0 || x >= width || y >= height) return;
    const i = (y * width + x) * 4; rgba[i] = fill[0]; rgba[i + 1] = fill[1]; rgba[i + 2] = fill[2]; rgba[i + 3] = 255;
  };
  return {
    rgba,
    ctx: {
      imageSmoothingEnabled: false,
      get fillStyle() { return fill; }, set fillStyle(v) { fill = parse(v); },
      save() { stack.push([sx, sy, tx, ty]); }, restore() { [sx, sy, tx, ty] = stack.pop() || [1, 1, 0, 0]; },
      translate(x, y) { tx += sx * x; ty += sy * y; }, scale(x, y) { sx *= x; sy *= y; },
      rotate() {}, beginPath() {}, closePath() {}, rect() {}, clip() {}, moveTo() {}, lineTo() {}, arc() {}, ellipse() {}, fill() {}, stroke() {},
      createRadialGradient() { return { addColorStop() {} }; }, createLinearGradient() { return { addColorStop() {} }; },
      fillRect(x, y, w, h) {
        const x0 = Math.round(tx + sx * x), y0 = Math.round(ty + sy * y);
        const x1 = Math.round(tx + sx * (x + w)), y1 = Math.round(ty + sy * (y + h));
        for (let yy = y0; yy < y1; yy++) for (let xx = x0; xx < x1; xx++) put(xx, yy);
      },
    },
  };
}

function parse(color) {
  if (Array.isArray(color)) return color;
  if (color.startsWith('#')) return [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16));
  const m = /hsl\(([-\d.]+)\s+([-\d.]+)%\s+([-\d.]+)%\)/.exec(color);
  if (!m) return [255, 0, 255];
  const h = (+m[1] % 360 + 360) % 360 / 360, s = +m[2] / 100, l = +m[3] / 100;
  const q = l < .5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
  const f = t => { t = (t + 1) % 1; if (t < 1 / 6) return p + (q - p) * 6 * t; if (t < .5) return q; if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6; return p; };
  return [f(h + 1 / 3), f(h), f(h - 1 / 3)].map(v => Math.round(v * 255));
}

function chunk(type, data) {
  const length = Buffer.alloc(4); length.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body) >>> 0);
  return Buffer.concat([length, body, crc]);
}
function png(width, height, rgba) {
  const header = Buffer.alloc(13); header.writeUInt32BE(width, 0); header.writeUInt32BE(height, 4); header[8] = 8; header[9] = 6;
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) { raw[y * (width * 4 + 1)] = 0; rgba.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4); }
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', header), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

// Те же размеры, что makeProp() в src/game/props.ts.
const PROPS = [
  ['table', 174, 84, {}], ['chair', 74, 98, {}], ['radio', 96, 60, { playing: true }], ['microphone', 68, 175, {}],
  ['vase', 48, 72, { vaseHue: 24, vaseSaturation: 50, vaseLightness: 82 }], ['vase', 48, 72, { vaseHue: 190, vaseSaturation: 46, vaseLightness: 80 }],
  ['lamp', 55, 94, { on: true }], ['lamp', 55, 94, { on: false }], ['plant', 82, 112, {}], ['bath', 230, 100, {}],
];
const scale = 2, pad = 14, gap = 12;
const cellW = Math.ceil(Math.max(...PROPS.map(p => p[1])) * scale) + pad * 2;
const cellH = Math.ceil(Math.max(...PROPS.map(p => p[2])) * scale) + pad * 2;
const columns = 5, rows = Math.ceil(PROPS.length / columns);
const W = columns * cellW + (columns - 1) * gap, H = rows * cellH + (rows - 1) * gap;
const sheet = Buffer.alloc(W * H * 4);
for (let i = 0; i < W * H; i++) { sheet[i * 4] = 0x1c; sheet[i * 4 + 1] = 0x1a; sheet[i * 4 + 2] = 0x22; sheet[i * 4 + 3] = 255; }
PROPS.forEach(([kind, w, h, extra], index) => {
  const r = raster(cellW, cellH);
  // Низ предмета стоит на общей линии внутри ячейки.
  r.ctx.translate(cellW / 2, cellH - pad); r.ctx.scale(scale, scale); r.ctx.translate(0, -h / 2);
  const p = { kind, w, h, x: 0, y: 0, ...extra };
  drawProceduralProp(r.ctx, p); drawBathFront(r.ctx, p);
  const ox = (index % columns) * (cellW + gap), oy = Math.floor(index / columns) * (cellH + gap);
  for (let y = 0; y < cellH; y++) for (let x = 0; x < cellW; x++) {
    const s = (y * cellW + x) * 4, d = ((oy + y) * W + ox + x) * 4;
    if (r.rgba[s + 3]) { sheet[d] = r.rgba[s]; sheet[d + 1] = r.rgba[s + 1]; sheet[d + 2] = r.rgba[s + 2]; }
  }
});
writeFileSync(join(here, 'props-sheet.png'), png(W, H, sheet));
console.log('tools/props-sheet.png');
