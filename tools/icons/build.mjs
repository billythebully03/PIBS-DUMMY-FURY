// Сборка значков интерфейса из пиксельных матриц (tools/icons/pixel-icons.mjs).
//
//   npm run icons            → public/icons/*.svg, tools/icons/preview.html, tools/icons/sheet.png
//   npm run icons -- --png=X → дополнительно PNG 24×24 каждого значка в папку X
//
// SVG собран из прямоугольников по строкам, поэтому грани всегда острые
// (shape-rendering="crispEdges") и не зависят от размера кнопки или плотности экрана.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { crc32, deflateSync } from 'node:zlib';
import { GRID, ICONS } from './pixel-icons.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..', '..');
const svgDir = join(root, 'public', 'icons');

/** Матрица «#»/«.» → булевы пиксели с проверкой размеров. */
export function parse(icon, name) {
  if (icon.rows.length !== GRID) throw new Error(`${name}: нужно ${GRID} строк, сейчас ${icon.rows.length}`);
  return icon.rows.map((row, y) => {
    if (row.length !== GRID) throw new Error(`${name}: строка ${y} длиной ${row.length}, нужно ${GRID}`);
    if (/[^#.]/.test(row)) throw new Error(`${name}: строка ${y} содержит символы кроме «#» и «.»`);
    return [...row].map(cell => cell === '#');
  });
}

/** Непрерывные горизонтальные отрезки строки: [x, длина]. */
function runs(line) {
  const found = [];
  let start = -1;
  line.forEach((on, x) => {
    if (on && start < 0) start = x;
    if (!on && start >= 0) { found.push([start, x - start]); start = -1; }
  });
  if (start >= 0) found.push([start, line.length - start]);
  return found;
}

export function toSvg(icon, name) {
  const pixels = parse(icon, name);
  const parts = [];
  pixels.forEach((line, y) => {
    for (const [x, len] of runs(line)) parts.push(`M${x} ${y}h${len}v1h-${len}z`);
  });
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${GRID}" height="${GRID}" viewBox="0 0 ${GRID} ${GRID}" shape-rendering="crispEdges">`,
    `  <title>${escapeXml(icon.title)}</title>`,
    `  <path fill="#fff" d="${parts.join('')}"/>`,
    '</svg>', '',
  ].join('\n');
}

function escapeXml(text) {
  return text.replace(/[<>&"]/g, ch => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[ch]));
}

// ---- Крошечный PNG-кодировщик (RGBA, 8 бит) для листа превью -----------------

function chunk(type, data) {
  const length = Buffer.alloc(4); length.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body) >>> 0);
  return Buffer.concat([length, body, crc]);
}

function png(width, height, rgba) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0); header.writeUInt32BE(height, 4);
  header[8] = 8; header[9] = 6; // глубина 8 бит, цвет RGBA
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (width * 4 + 1)] = 0;
    rgba.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0)),
  ]);
}

function color(hex) {
  return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
}

/** Растр одного значка в масштабе scale, фон transparent → background. */
function raster(pixels, scale, background, foreground) {
  const size = GRID * scale;
  const rgba = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const [r, g, b] = pixels[Math.floor(y / scale)][Math.floor(x / scale)] ? foreground : background;
    const i = (y * size + x) * 4;
    rgba[i] = r; rgba[i + 1] = g; rgba[i + 2] = b; rgba[i + 3] = 255;
  }
  return { size, rgba };
}

/** Лист: сетка значков в масштабе 4× на тёмном фоне, по 6 в ряд. */
export function sheet(entries) {
  const scale = 4, pad = 14, gap = 10, columns = 6;
  const cell = GRID * scale + pad * 2;
  const rows = Math.ceil(entries.length / columns);
  const width = columns * cell + (columns - 1) * gap, height = rows * cell + (rows - 1) * gap;
  const rgba = Buffer.alloc(width * height * 4);
  const bg = color('#15141a'), frame = color('#2a2832'), fg = color('#ffffff');
  const put = (x, y, [r, g, b]) => {
    if (x < 0 || y < 0 || x >= width || y >= height) return;
    const i = (y * width + x) * 4; rgba[i] = r; rgba[i + 1] = g; rgba[i + 2] = b; rgba[i + 3] = 255;
  };
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) put(x, y, bg);
  entries.forEach(({ pixels }, index) => {
    const ox = (index % columns) * (cell + gap) + pad, oy = Math.floor(index / columns) * (cell + gap) + pad;
    const size = GRID * scale;
    for (let y = -1; y <= size; y++) for (let x = -1; x <= size; x++) {
      if (x >= 0 && y >= 0 && x < size && y < size) continue;
      put(ox + x, oy + y, frame);
    }
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      if (pixels[Math.floor(y / scale)][Math.floor(x / scale)]) put(ox + x, oy + y, fg);
    }
  });
  return png(width, height, rgba);
}

function previewHtml(entries) {
  const card = ({ name, icon, svg }) => `
    <figure class="card">
      <div class="sizes">
        <span class="toggle">${svg}</span><span class="tab">${svg}</span><span class="big">${svg}</span>
      </div>
      <figcaption><b>${name}</b><small>${escapeXml(icon.title)}</small></figcaption>
    </figure>`;
  return `<!doctype html>
<html lang="ru"><head><meta charset="utf-8"><title>Dummy Fury — значки интерфейса</title>
<style>
  body { margin: 0; padding: 24px; background: #15141a; color: #eee8e4; font: 14px/1.4 system-ui, sans-serif; }
  h1 { font-size: 16px; font-weight: 600; margin: 0 0 4px; }
  p { margin: 0 0 20px; color: #aaa5ab; }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 14px; }
  .card { margin: 0; padding: 14px; background: #1d1c23; border: 1px solid #2a2832; }
  .sizes { display: flex; align-items: center; gap: 18px; min-height: 96px; }
  svg { display: block; }
  .toggle svg { width: 30px; height: 30px; }
  .tab svg { width: 24px; height: 24px; }
  .big svg { width: 96px; height: 96px; }
  figcaption { display: flex; justify-content: space-between; margin-top: 10px; }
  small { color: #aaa5ab; }
  .light { margin-top: 22px; padding: 14px; background: #f4f1ee; color: #222; display: flex; gap: 22px; align-items: center; }
  .light svg { width: 24px; height: 24px; }
  .light svg path { fill: #15141a; }
  .light small { color: #666; margin-right: 8px; }
</style></head>
<body>
<h1>Значки интерфейса — 24×24, сборка из tools/icons/pixel-icons.mjs</h1>
<p>Размеры как в игре: кнопки 30 px (меню/крестик/пауза/звук), вкладки 24 px, ссылки 22 px; справа — увеличенная копия.</p>
<div class="grid">${entries.map(entry => card(entry)).join('')}</div>
<div class="light"><small>на светлом</small>${entries.map(({ svg }) => svg).join('')}</div>
</body></html>
`;
}

// ---- Запуск ------------------------------------------------------------------

function main() {
  const pngArg = process.argv.find(arg => arg.startsWith('--png'));
  const entries = Object.entries(ICONS).map(([name, icon]) => {
    const pixels = parse(icon, name);
    return { name, icon, pixels, svg: toSvg(icon, name) };
  });
  // Существующие файлы (портреты поведений, значки сезонов) не трогаем —
  // перезаписываются только SVG, собранные из матриц.
  mkdirSync(svgDir, { recursive: true });
  for (const { name, svg } of entries) {
    writeFileSync(join(svgDir, `${name}.svg`), svg);
    console.log(`public/icons/${name}.svg`);
  }
  writeFileSync(join(here, 'preview.html'), previewHtml(entries));
  writeFileSync(join(here, 'sheet.png'), sheet(entries));
  console.log('tools/icons/preview.html, tools/icons/sheet.png');
  if (pngArg) {
    const dir = resolve(root, pngArg.slice('--png='.length) || 'tools/icons/png');
    mkdirSync(dir, { recursive: true });
    const bg = [0, 0, 0], fg = [255, 255, 255];
    for (const { name, pixels } of entries) {
      const { size, rgba } = raster(pixels, 1, bg, fg);
      // Прозрачный фон вместо чёрного.
      for (let i = 0; i < rgba.length; i += 4) if (rgba[i] === 0 && rgba[i + 1] === 0 && rgba[i + 2] === 0) rgba[i + 3] = 0;
      writeFileSync(join(dir, `${name}.png`), png(size, size, rgba));
      console.log(`${pngArg.slice(6) || 'tools/icons/png'}/${name}.png`);
    }
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
