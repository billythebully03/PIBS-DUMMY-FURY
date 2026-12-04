// Превью главного меню без браузера: живая сцена из движка + логотип с кровью,
// скомпонованные по тем же правилам, что и в CSS (левая колонка, затемнение,
// список, соцкнопки). Пишет tools/menu-preview.png.
//   node tools/menu-preview.mjs [ширина] [высота]
import { createCanvas, GlobalFonts } from '@napi-rs/canvas';
import { writeFileSync, readFileSync, existsSync } from 'node:fs';
import { build } from 'esbuild';

const W = +(process.argv[2] || 1440), H = +(process.argv[3] || 810);
if (existsSync('public/fonts/PressStart2P-Regular.ttf'))
  GlobalFonts.registerFromPath('public/fonts/PressStart2P-Regular.ttf', 'Press Start 2P');
if (existsSync('public/fonts/RussoOne-Regular.ttf'))
  GlobalFonts.registerFromPath('public/fonts/RussoOne-Regular.ttf', 'Russo One');

// --- подменяем браузерный канвас на @napi-rs/canvas -----------------------
const REAL = new WeakMap();
const unwrap = v => (v && v.__real ? v.__real : v);
function makeCv(w = 16, h = 16) {
  const real = createCanvas(Math.max(1, Math.ceil(w)), Math.max(1, Math.ceil(h)));
  const ctx = new Proxy({}, {
    get(_t, k) {
      const target = real.getContext('2d');
      if (k === 'drawImage') return (src, ...rest) => target.drawImage(unwrap(src), ...rest);
      if (k === 'createPattern') return (src, ...rest) => target.createPattern(unwrap(src), ...rest);
      const v = target[k];
      return typeof v === 'function' ? v.bind(target) : v;
    },
    set(_t, k, v) { real.getContext('2d')[k] = v; return true; },
  });
  const wrapper = { __real: real, getContext: () => ctx, encodeSync: t => real.encodeSync(t), style: {} };
  const define = key => Object.defineProperty(wrapper, key, {
    get: () => real[key], set: v => { real[key] = Math.max(1, Math.ceil(v)); },
  });
  define('width'); define('height');
  REAL.set(wrapper, real);
  return wrapper;
}
const gameCanvas = makeCv(W, H);
globalThis.window = globalThis;
globalThis.Image = class { constructor() { this.complete = false; this.naturalWidth = 0; this.naturalHeight = 0; } addEventListener() {} };
globalThis.devicePixelRatio = 1;
globalThis.innerWidth = W; globalThis.innerHeight = H;
globalThis.requestAnimationFrame = () => 1;
globalThis.addEventListener = () => {};
globalThis.document = {
  createElement: tag => tag === 'canvas' ? makeCv(300, 150) : { style: {}, classList: { add() {}, remove() {}, toggle() {} }, appendChild() {}, addEventListener() {} },
  querySelector: sel => (sel === '#gameCv' ? gameCanvas : null),
  getElementById: () => null,
  fonts: { load: () => Promise.reject(new Error('no fonts')) },
};

const source = readFileSync('src/game/engine.ts', 'utf8');
const { outputFiles } = await build({
  stdin: {
    contents: `${source}\nexport { Game };`,
    resolveDir: process.cwd() + '/src/game/', sourcefile: 'engine.ts', loader: 'ts',
  },
  bundle: true, write: false, platform: 'browser', format: 'esm', target: 'es2020',
});
const mod = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].text).toString('base64'));
const { Game } = mod;

// --- сцена и логотип -------------------------------------------------------
// Bundled with esbuild: Node cannot resolve the extensionless TS imports the
// application uses, while esbuild compiles exactly the same sources.
const gui = await build({
  stdin: {
    contents: `export { createMenuScene } from './src/game/menuScene';\n` +
      `export { drawLogo } from './src/GUI/logoArt';\n` +
      `export { createLogoBlood } from './src/GUI/logoBlood';`,
    resolveDir: process.cwd(), sourcefile: 'gui-entry.ts', loader: 'ts',
  },
  bundle: true, write: false, platform: 'browser', format: 'esm', target: 'es2020',
});
const { createMenuScene, drawLogo, createLogoBlood } =
  await import('data:text/javascript;base64,' + Buffer.from(gui.outputFiles[0].text).toString('base64'));

const scene = createMenuScene(Game, { skin: process.argv[4] || 'negan', seated: false });
for (let i = 0; i < 90; i++) { scene.update(1 / 60); }
Game.render();

const out = createCanvas(W, H);
const g = out.getContext('2d');
g.imageSmoothingEnabled = false;
g.drawImage(unwrap(Game.cv), 0, 0, W, H);
// Затемнение как в .menuShade: слева почти чёрно, справа арена видна.
const shade = g.createLinearGradient(0, 0, W, 0);
shade.addColorStop(0, 'rgba(4,3,6,.90)');
shade.addColorStop(.46, 'rgba(4,3,6,.42)');
shade.addColorStop(.78, 'rgba(4,3,6,0)');
g.fillStyle = shade; g.fillRect(0, 0, W, H);

const pad = Math.max(24, Math.round(W * .045));
const columnW = Math.min(W * .62, 760);
const logoW = Math.min(560, W * .62), logoH = Math.round(logoW * 230 / 640);
const listTop = Math.round(H * .5) + 30;

// Логотип с кровью: несколько шагов физики, чтобы капли уже летели.
const logoCv = createCanvas(logoW, logoH);
const lg = logoCv.getContext('2d');
lg.imageSmoothingEnabled = false;
const blood = createLogoBlood(0xb100d);
let layout = drawLogo(lg, logoW, logoH, { blood: null });
for (let i = 0; i < 6; i++) {
  blood.burst({ x: layout.right - layout.topWidth, y: layout.top, w: layout.topWidth, h: layout.lineH * 2 },
    layout.zones, 2, .9);
  for (let s = 0; s < 22; s++) blood.step(1 / 60, layout.zones, { bottom: layout.bottom });
  lg.clearRect(0, 0, logoW, logoH);
  drawLogo(lg, logoW, logoH, { blood: null });
  blood.draw(lg);
}
const logoY = listTop - 26 - logoH - 26;
g.drawImage(logoCv, pad, logoY);

// Список: без рамок, наведение — только у первой строки, как на референсе.
const items = [['САНДБОКС', true], ['КАМПАНИЯ', false], ['НАСТРОЙКИ', false]];
const size = Math.round(Math.max(12, Math.min(26, 6 + W * .0105)));
let y = listTop;
for (const [label, hot] of items) {
  g.font = `${size}px "Press Start 2P", monospace`;
  const w = g.measureText(label).width;
  const rowH = Math.round(size * 2.1), rowPad = Math.round(size * .9);
  if (hot) { g.fillStyle = 'rgba(58,55,63,.78)'; g.fillRect(pad - 4, y - rowH * .72, w + rowPad * 2 + 40, rowH); }
  g.fillStyle = hot ? '#ffffff' : 'rgba(240,236,240,.82)';
  g.fillText(label, pad + (hot ? rowPad : 0) + 12, y + size * .35);
  y += rowH + Math.round(size * .45);
}

// Соцкнопки в правом нижнем углу.
const btn = 42, bx = W - 14 - btn, by = H - 14 - btn;
for (const off of [0, btn + 8]) {
  g.fillStyle = 'rgba(18,16,22,.55)';
  g.fillRect(bx, by - off, btn, btn);
}
const pixel = (x, y2, c) => { g.fillStyle = c; g.fillRect(x, y2, 2, 2); };
g.fillStyle = 'rgba(242,238,242,.82)';
// Простая пиксельная «бумажная» стрелка Telegram.
const shape = ['..###..', '.#..##.', '#####..', '.#..#..', '.....'];
shape.forEach((row, ry) => [...row].forEach((ch, rx) => ch === '#' && pixel(bx + 12 + rx * 2, by + 12 + ry * 2, '#f2eef2')));
const shape2 = ['#...#', '.#.#.', '..#..', '.#.#.', '#...#'];
shape2.forEach((row, ry) => [...row].forEach((ch, rx) => ch === '#' && pixel(bx + 12 + rx * 2, by - btn - 8 + 12 + ry * 2, '#f2eef2')));

writeFileSync('tools/menu-preview.png', out.encodeSync('png'));
console.log('wrote tools/menu-preview.png', W, 'x', H, '| drops', blood.dropCount, 'stains', blood.stainCount);
