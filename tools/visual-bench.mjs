// Визуальный стенд: настоящий рендер движка в PNG, без браузера.
//
//   node tools/visual-bench.mjs            → tools/bench-arena.png
//   node tools/visual-bench.mjs --zoomed   → крупный план бойцов и предметов
//
// Канвасы движка подменяются на @napi-rs/canvas, поэтому в файл попадает
// ровно то, что видит игрок: стена, пол, бойцы, предметы и эффекты.
import { createCanvas } from '@napi-rs/canvas';
import { writeFileSync } from 'node:fs';
import { build } from 'esbuild';
import { readFileSync } from 'node:fs';

const REAL = new WeakMap();
const unwrap = v => (v && v.__real ? v.__real : v);

function makeCv(w = 16, h = 16) {
  let real = createCanvas(Math.max(1, Math.ceil(w)), Math.max(1, Math.ceil(h)));
  const ctxProxy = new Proxy({}, {
    get(_t, k) {
      const target = real.getContext('2d');
      const v = target[k];
      if (k === 'drawImage') return (src, ...rest) => target.drawImage(unwrap(src), ...rest);
      if (k === 'createPattern') return (src, ...rest) => target.createPattern(unwrap(src), ...rest);
      return typeof v === 'function' ? v.bind(target) : v;
    },
    set(_t, k, v) { real.getContext('2d')[k] = v; return true; },
  });
  const wrapper = {
    __real: real,
    getContext: () => ctxProxy,
    encodeSync: t => real.encodeSync(t),
  };
  const define = (key) => Object.defineProperty(wrapper, key, {
    get: () => real[key],
    set: v => { real[key] = Math.max(1, Math.ceil(v)); },
  });
  define('width'); define('height');
  wrapper.style = {};
  REAL.set(wrapper, real);
  return wrapper;
}

globalThis.window = globalThis;
globalThis.Image = class { constructor() { this.complete = false; this.naturalWidth = 0; this.naturalHeight = 0; } addEventListener() {} };
globalThis.devicePixelRatio = 2;
globalThis.innerWidth = 1280;
globalThis.innerHeight = 720;
globalThis.requestAnimationFrame = () => 1;
globalThis.addEventListener = () => {};
const gameCanvas = makeCv(1280, 720);
gameCanvas.style = {};
globalThis.document = {
  createElement: tag => (tag === 'canvas' ? makeCv(300, 150) : { style: {}, classList: { add() {}, remove() {} }, appendChild() {}, addEventListener() {} }),
  querySelector: sel => (sel === '#gameCv' ? gameCanvas : null),
  getElementById: () => null,
  fonts: { load: () => Promise.reject(new Error('no fonts')) },
};

const source = readFileSync(new URL('../src/game/engine.ts', import.meta.url), 'utf8');
const { outputFiles } = await build({
  stdin: {
    contents: `${source}\nexport { Game, WORLD_TOP, BRIDGE_Y, spawnProp, initSocial, setRadio };`,
    resolveDir: new URL('../src/game/', import.meta.url).pathname, sourcefile: 'engine.ts', loader: 'ts',
  },
  bundle: true, write: false, platform: 'browser', format: 'esm', target: 'es2020',
});
const mod = await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].text).toString('base64')}`);
const { Game } = mod;

const zoomed = process.argv.includes('--zoomed');

Game.init({ sandbox: true, social: true });
const spawn = (x, skin, behavior = 'passive', dir = 1) => {
  const f = Game.spawnFighter(x, dir, 0, skin, { behavior, onBridge: false });
  f.reset(x, dir); f.buildRig(0); f.socialDecision = 100; return f;
};
const props = [
  ['table', 250], ['chair', 330], ['bath', 1000], ['plant', 200],
  ['radio', 700], ['microphone', 800], ['lamp', 1150],
];
for (const [kind, x] of props) {
  const p = Game.spawnPropAt ? Game.spawnPropAt(x, Game.gy, kind) : null;
  if (p && kind === 'radio') p.playing = true;
}
const cast = [['jane', 420], ['negan', 500], ['homelander', 600], ['walt', 900]];
const fighters = cast.map(([skin, x]) => spawn(x, skin));
for (const f of fighters) f.autopilot.update = () => { f.ctrl.mx = 0; };
for (let i = 0; i < 30; i++) Game.update(1 / 60);

if (zoomed) {
  Game.camera.zoom = 2.2; Game.camera.x = 560; Game.camera.y = 470;
  Game.camera.targetY = 470;
}
Game.updateShake(0);
Game.render();

const out = new URL(zoomed ? './bench-zoom.png' : './bench-arena.png', import.meta.url);
writeFileSync(out, unwrap(Game.cv).encodeSync('png'));
console.log('wrote', out.pathname);
