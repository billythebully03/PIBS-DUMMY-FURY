// Полное превью верхней части арены тем же кодом, что в игре: стена, живая
// электронная вывеска, верёвки за мостом, сам мост, керосиновый фонарь и
// спавн-предмет «лампа». Запуск: node tools/_scene-preview.mjs
import { createCanvas } from '@napi-rs/canvas';
import { writeFileSync, readFileSync } from 'node:fs';
import { build } from 'esbuild';

globalThis.window = globalThis;
globalThis.Image = class { constructor() { this.complete = false; this.naturalWidth = 0; this.naturalHeight = 0; } addEventListener() {} };
globalThis.devicePixelRatio = 1;
globalThis.addEventListener = () => {};

const unwrap = v => (v && v.__canvas ? v.__canvas : v);
function makeCv(w = 16, h = 16) {
  const real = createCanvas(Math.max(1, Math.ceil(w)), Math.max(1, Math.ceil(h)));
  const ctx = new Proxy(real.getContext('2d'), {
    get(t, k) {
      const v = t[k];
      if (k === 'drawImage') return (src, ...rest) => t.drawImage(unwrap(src), ...rest);
      return typeof v === 'function' ? v.bind(t) : v;
    },
    set(t, k, v) { t[k] = v; return true; },
  });
  const wrapper = {
    __canvas: real,
    getContext: () => ctx,
    get width() { return real.width; }, set width(v) { real.width = Math.max(1, Math.ceil(v)); },
    get height() { return real.height; }, set height(v) { real.height = Math.max(1, Math.ceil(v)); },
    encodeSync: t => real.encodeSync(t),
  };
  return wrapper;
}
globalThis.document = { createElement: tag => tag === 'canvas' ? makeCv(300, 150) : { style: {} }, getElementById: () => null, querySelector: () => null };

const source = readFileSync(new URL('../src/game/engine.ts', import.meta.url), 'utf8');
const { outputFiles } = await build({
  stdin: { contents: `${source}\nexport { makeBG, drawLampRope, makeLamps, bridgeLanternPos, WORLD_TOP, BRIDGE_Y };`,
    resolveDir: new URL('../src/game/', import.meta.url).pathname, sourcefile: 'engine.ts', loader: 'ts' },
  bundle: true, write: false, platform: 'browser', format: 'esm', target: 'es2020',
});
const mod = await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].text).toString('base64')}`);
const { LedSign, SIGN_TOP, SIGN_WIDTH } = await import('../src/game/sign.ts');
const { drawProceduralProp } = await import('../src/game/propArt.ts');

// Two crops: the full arena (the plate of the main menu) and the lower floor
// where the furniture, floor grain and grit live.
const W = 1000, H = 540, gy = 468, viewY = -800;
const cv = createCanvas(W * 2, (H - viewY + 190) * 2);
const ctx = cv.getContext('2d');
ctx.scale(2, 2); ctx.imageSmoothingEnabled = false;
const bg = mod.makeBG(W, 540, gy, 1.5), upper = mod.makeUpperBG(W, 1.5);
ctx.save();
ctx.translate(0, -viewY);
ctx.drawImage(unwrap(bg.back), 0, mod.WORLD_TOP, W, H - mod.WORLD_TOP);
const sign = new LedSign(W, 2024);
for (let i = 0; i < 60 * 37; i++) sign.update(1 / 60);
sign.draw(ctx, (W - SIGN_WIDTH) / 2, SIGN_TOP);
const lamps = mod.makeLamps(W);
for (const lamp of lamps) mod.drawLampRope(ctx, lamp, 'upper');
ctx.drawImage(unwrap(upper), 0, mod.WORLD_TOP, W, -mod.WORLD_TOP);
for (const lamp of lamps) { mod.drawLampRope(ctx, lamp, 'lower'); mod.drawLamp(ctx, lamp); }
mod.drawBridgeLantern(ctx, W, 12.3);
ctx.fillStyle = '#1a1920'; ctx.fillRect(0, mod.BRIDGE_Y + 40, W, 170);
drawProceduralProp(ctx, { kind: 'lamp', x: 60, y: mod.BRIDGE_Y + 170, w: 55, h: 94, on: true });
drawProceduralProp(ctx, { kind: 'lamp', x: 150, y: mod.BRIDGE_Y + 170, w: 55, h: 94, on: false });
ctx.restore();
writeFileSync(new URL('./scene-preview.png', import.meta.url), cv.encodeSync('png'));

// Lower floor closeup: wall base, railing, floor grain and the prop palette.
{
  const cw = 520, ch = 300, z = 2.4;
  const close = createCanvas(cw * z, ch * z);
  const q = close.getContext('2d');
  q.scale(z, z); q.imageSmoothingEnabled = false;
  q.drawImage(unwrap(bg.back), 160, 180, cw, ch, 0, 0, cw, ch);
  q.drawImage(unwrap(bg.front), 160, 180, cw, ch, 0, 0, cw, ch);
  writeFileSync(new URL('./scene-lower.png', import.meta.url), close.encodeSync('png'));
}
console.log('bridge lantern at', Math.round(mod.bridgeLanternPos(W).x), 'of', W, '; levels', sign.levels().map(v => v === null ? null : +v.toFixed(2)));
