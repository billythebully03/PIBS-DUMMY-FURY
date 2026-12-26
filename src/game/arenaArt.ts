// @ts-nocheck
// arenaArt — материалы арены: каменная кладка, пол, рейлинг и пыль.
//
// Стиль референса: крупный пиксель, у каждого блока видимая фаска (светлая
// верхняя грань + тёмная нижняя), 3–4 тона на материал и мелкие детали
// (сколы, ржавые потёки, швы). Всё рисуется кодом на сетке текстуры и
// кешируется вместе с фоном, поэтому на кадр это не влияет.
//
// Масштаб: текстура фона рисуется в 2 раза плотнее мира (WORLD_RENDER_SCALE /
// BODY_PIXEL), значит 1 мирового пикселя = 2 пикселя текстуры. Все фаски и швы
// кратны двум, чтобы край оставался ровным пиксельным.

// Детерминированный генератор: одинаковая арена при каждом запуске, тесты
// не зависят от Math.random.
export function textureRandom(seed) {
  let s = (seed >>> 0) || 1;
  return function next() {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const hex = c => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
const toHex = (r, g, b) => '#' + ((1 << 24) + (Math.max(0, Math.min(255, r)) << 16)
  + (Math.max(0, Math.min(255, g)) << 8) + Math.max(0, Math.min(255, b))).toString(16).slice(1);

// Осветление/затемнение без потери насыщенности — так фаска выглядит как
// подсвеченная грань камня, а не как полупрозрачная плёнка сверху.
function shade(color, amount) {
  const [r, g, b] = hex(color);
  if (amount >= 0) return toHex(r + (255 - r) * amount, g + (255 - g) * amount, b + (255 - b) * amount);
  const k = 1 + amount;
  return toHex(r * k, g * k, b * k);
}
function mix(a, b, t) {
  const A = hex(a), B = hex(b);
  return toHex(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t);
}

// ---------------------------------------------------------------------------
// СТЕНА
// ---------------------------------------------------------------------------
// Холодный сине-серый камень, как в референсе: стена уходит в тень, а свет
// лампы ложится на верхние грани блоков.
const STONE = ['#222433', '#262838', '#1e2030', '#2a2939', '#2d2a3a', '#242a3a'];
const MORTAR = '#0b0c13';

function block(g, x, y, w, h, face, rng, opts = {}) {
  const body = opts.body || face;
  // Основная плоскость блока.
  g.fillStyle = body;
  g.fillRect(x, y, w, h);
  // Верхняя грань: 4 текселя света — читается даже на телефоне.
  g.fillStyle = shade(body, opts.lit ?? .26);
  g.fillRect(x, y, w, 4);
  g.fillStyle = shade(body, .42);
  g.fillRect(x, y, w, 2);
  // Левая грань чуть темнее верхней, правая и низ уходят в тень.
  g.fillStyle = shade(body, .12);
  g.fillRect(x, y + 4, 2, h - 6);
  g.fillStyle = shade(body, -.3);
  g.fillRect(x + w - 2, y + 4, 2, h - 6);
  g.fillStyle = shade(body, -.44);
  g.fillRect(x, y + h - 4, w, 4);
  g.fillStyle = shade(body, -.24);
  g.fillRect(x, y + h - 6, w, 2);
  // Мелкая внутренняя подсветка: камень не выглядит залитым одним цветом.
  if (rng() < .55) {
    const ww = 6 + Math.floor(rng() * Math.max(2, w * .35));
    g.fillStyle = shade(body, .1);
    g.fillRect(x + 4 + Math.floor(rng() * 4), y + 8 + Math.floor(rng() * Math.max(2, h - 20)), ww, 2);
  }
  // Скол в углу: тёмная выщербина с осколком камня.
  if (rng() < .16) {
    const cw = 6 + Math.floor(rng() * 6), ch = 4 + Math.floor(rng() * 4);
    const right = rng() < .5;
    const cx = right ? x + w - cw - 2 : x + 2;
    g.fillStyle = MORTAR;
    g.fillRect(cx, y + 2, cw, ch);
    g.fillStyle = shade(body, -.55);
    g.fillRect(cx + 2, y + 4, cw - 4, ch - 2);
  }
  // Трещина — тонкая ломаная, почти чёрная.
  if (rng() < .12) {
    let cx = x + 6 + Math.floor(rng() * (w - 12)), cy = y + 6;
    g.fillStyle = shade(body, -.62);
    for (let i = 0; i < 5 && cy < y + h - 6; i++) {
      g.fillRect(cx, cy, 1, 6);
      cy += 6; cx += rng() < .5 ? -2 : 2;
    }
  }
}

export function paintWall(g, W, top, bottom, seed) {
  const rng = textureRandom(seed);
  const BRICK_W = 96, BRICK_H = 34, GAP = 3;
  g.fillStyle = MORTAR;
  g.fillRect(0, top, W, bottom - top);
  let row = 0;
  for (let y = top; y < bottom; y += BRICK_H) {
    const offset = row % 2 ? -BRICK_W / 2 : 0;
    const jitterY = rng() < .25 ? 2 : 0;
    for (let x = offset; x < W + BRICK_W; x += BRICK_W) {
      const bw = BRICK_W - GAP, bh = BRICK_H - GAP;
      const face = STONE[Math.floor(rng() * STONE.length)];
      block(g, x, y + jitterY, bw, bh, face, rng, {
        // Часть блоков выбивается из общего тона — старая кладка.
        body: rng() < .18 ? mix(face, '#3a3040', .5) : face,
      });
    }
    // Горизонтальный шов: тёмная канавка плюс тонкая светлая кромка над ней.
    g.fillStyle = '#05060b';
    g.fillRect(0, y + BRICK_H - 3, W, 3);
    g.fillStyle = 'rgba(160,178,215,.055)';
    g.fillRect(0, y + BRICK_H - 4, W, 1);
    row++;
  }
  // Общий низ стены уходит в глухую тень.
  const fall = g.createLinearGradient(0, bottom - 260, 0, bottom);
  fall.addColorStop(0, 'rgba(4,5,9,0)');
  fall.addColorStop(1, 'rgba(4,5,9,.78)');
  g.fillStyle = fall;
  g.fillRect(0, bottom - 260, W, 260);
}

// Детали стены: вентиляция, труба с хомутами, ржавые потёки, куски изоляции.
export function paintWallDetails(g, W, top, bottom, seed) {
  const rng = textureRandom(seed);
  // Вертикальная труба у правого края, с бликoм по всей длине.
  const pipeX = W - 96;
  g.fillStyle = '#141722';
  g.fillRect(pipeX, top, 16, bottom - top);
  g.fillStyle = '#2f3546';
  g.fillRect(pipeX + 2, top, 10, bottom - top);
  g.fillStyle = '#4f586e';
  g.fillRect(pipeX + 3, top, 3, bottom - top);
  g.fillStyle = '#1b1f2b';
  g.fillRect(pipeX + 11, top, 2, bottom - top);
  for (let y = top + 40; y < bottom; y += 150) {
    g.fillStyle = '#0e1017'; g.fillRect(pipeX - 3, y, 22, 12);
    g.fillStyle = '#39405000'; // no-op guard for older canvases
    g.fillStyle = '#363d4e'; g.fillRect(pipeX - 2, y + 1, 20, 8);
    g.fillStyle = '#5a6377'; g.fillRect(pipeX - 2, y + 1, 20, 2);
    g.fillStyle = '#191c26'; g.fillRect(pipeX - 2, y + 9, 20, 2);
  }
  // Вентиляционная решётка высоко на стене, в тени.
  for (const [vx, vy] of [[W * .28, top + 150], [W * .72, top + 300]]) {
    g.fillStyle = '#0d0f16'; g.fillRect(vx - 34, vy - 26, 68, 52);
    g.fillStyle = '#242835'; g.fillRect(vx - 31, vy - 23, 62, 46);
    for (let i = 0; i < 6; i++) {
      g.fillStyle = i % 2 ? '#1b1e29' : '#2f3444';
      g.fillRect(vx - 28, vy - 21 + i * 7, 56, 4);
    }
    g.fillStyle = '#3b4254'; g.fillRect(vx - 31, vy - 23, 62, 2);
  }
  // Потёки: влага из швов, длинные тёмные полосы с каплей на конце.
  for (let i = 0; i < 14; i++) {
    const x = Math.floor(rng() * W), y = top + Math.floor(rng() * (bottom - top - 300));
    const len = 60 + Math.floor(rng() * 220);
    const grad = g.createLinearGradient(0, y, 0, y + len);
    grad.addColorStop(0, 'rgba(8,10,16,.42)');
    grad.addColorStop(.7, 'rgba(8,10,16,.16)');
    grad.addColorStop(1, 'rgba(8,10,16,0)');
    g.fillStyle = grad;
    g.fillRect(x, y, 2 + Math.floor(rng() * 3), len);
    if (rng() < .35) { g.fillStyle = 'rgba(120,86,54,.16)'; g.fillRect(x, y, 2, len * .5); }
  }
}

// Атмосфера: пыль в конусе ламп и легкая дымка у пола.
export function paintAtmosphere(g, W, top, bottom, seed) {
  const rng = textureRandom(seed);
  for (let i = 0; i < 900; i++) {
    const x = Math.floor(rng() * W), y = Math.floor(top + rng() * (bottom - top));
    const a = .03 + rng() * .07;
    g.fillStyle = `rgba(226,226,240,${a.toFixed(3)})`;
    g.fillRect(x, y, 2, 2);
  }
  // Мягкое теплое пятно под каждой лампой зажигается уже в рантайме, здесь
  // только очень слабая база, чтобы стена не была плоской.
  for (let i = 0; i < 3; i++) {
    const x = W * (.22 + i * .28), y = top + 260 + i * 40;
    const halo = g.createRadialGradient(x, y, 8, x, y, 260);
    halo.addColorStop(0, 'rgba(255,206,140,.045)');
    halo.addColorStop(1, 'rgba(255,198,120,0)');
    g.fillStyle = halo;
    g.fillRect(x - 260, y - 260, 520, 520);
  }
}

// ---------------------------------------------------------------------------
// ПОЛ
// ---------------------------------------------------------------------------
// Тёплый камень в холодной комнате: крупные плиты с фаской, тёмной затиркой
// и затёртыми краями. Ряды расширяются к камере, поэтому перспектива читается
// даже без текстурных карт.
const PAVER = ['#312a2e', '#382f32', '#2b262b', '#3d3232', '#332b30'];

export function paintFloor(g, W, ft, H, seed) {
  const rng = textureRandom(seed);
  const rows = 4;
  g.fillStyle = '#151216';
  g.fillRect(0, ft, W, H - ft);
  let y = ft;
  for (let r = 0; r < rows; r++) {
    const rh = Math.round((H - ft) / rows) + (r === rows - 1 ? (H - ft) % rows : 0);
    const scale = 1 + r * .55;
    const pw = Math.round(88 * scale);
    const offset = (r % 2 ? -pw / 2 : 0) + (rng() * 20 - 10);
    for (let x = offset; x < W + pw; x += pw) {
      const face = PAVER[Math.floor(rng() * PAVER.length)];
      const body = rng() < .2 ? mix(face, '#4a3a36', .4) : face;
      const bx = Math.round(x), bw = pw - 4;
      // Затирка под плитой уже залита фоном — остаётся сама плита.
      g.fillStyle = body;
      g.fillRect(bx, y, bw, rh - 4);
      g.fillStyle = shade(body, .3);
      g.fillRect(bx, y, bw, 4);
      g.fillStyle = shade(body, .46);
      g.fillRect(bx, y, bw, 2);
      g.fillStyle = shade(body, .16);
      g.fillRect(bx, y + 4, 2, rh - 10);
      g.fillStyle = shade(body, -.34);
      g.fillRect(bx + bw - 2, y + 4, 2, rh - 10);
      g.fillStyle = shade(body, -.5);
      g.fillRect(bx, y + rh - 8, bw, 4);
      // Внутренняя затёртая полоса и пара царапин.
      if (rng() < .5) {
        g.fillStyle = shade(body, -.14);
        g.fillRect(bx + 6, y + 8, Math.round(bw * (.25 + rng() * .3)), 2);
      }
      if (rng() < .3) {
        g.fillStyle = 'rgba(255,240,220,.07)';
        g.fillRect(bx + Math.round(rng() * (bw - 20)), y + 8 + Math.round(rng() * (rh - 24)), 14, 2);
      }
      if (rng() < .16) {
        let cx = bx + Math.round(rng() * (bw - 12)), cy = y + 8;
        g.fillStyle = 'rgba(0,0,0,.45)';
        for (let i = 0; i < 4; i++) { g.fillRect(cx, cy, 2, 6); cy += 6; cx += rng() < .5 ? -2 : 2; }
      }
    }
    y += rh;
  }
  // Крошка и мусор: мелкие светлые точки, чтобы пол не был стерильным.
  for (let i = 0; i < 260; i++) {
    const x = Math.floor(rng() * W), yy = Math.floor(ft + rng() * (H - ft));
    g.fillStyle = rng() < .5 ? 'rgba(210,198,180,.10)' : 'rgba(0,0,0,.22)';
    g.fillRect(x, yy, 2, 2);
  }
  // Сырой блеск у самой кромки стены.
  const sheen = g.createLinearGradient(0, ft, 0, ft + 26);
  sheen.addColorStop(0, 'rgba(190,205,225,.10)');
  sheen.addColorStop(1, 'rgba(190,205,225,0)');
  g.fillStyle = sheen;
  g.fillRect(0, ft, W, 26);
}

// ---------------------------------------------------------------------------
// РЕЙЛИНГ
// ---------------------------------------------------------------------------
// Светлый стальной барьер, как в референсе: он даёт контраст к тёмной кладке
// и отделяет зрителей от арены. Рисуется в переднем слое, до бойцов.
export function paintRail(g, W, y, h = 12) {
  g.fillStyle = '#0a0b10';
  g.fillRect(0, y - 4, W, h + 8);
  const top = '#9aa3b4', mid = '#6a7284', low = '#3a4050', dark = '#20242f';
  g.fillStyle = mid; g.fillRect(0, y, W, h);
  g.fillStyle = top; g.fillRect(0, y, W, 3);
  g.fillStyle = '#c3cad6'; g.fillRect(0, y, W, 1);
  g.fillStyle = low; g.fillRect(0, y + h - 4, W, 4);
  g.fillStyle = dark; g.fillRect(0, y + h - 1, W, 2);
  // Стойки: короткие вертикальные сегменты с бликом.
  for (let x = 8; x < W; x += 56) {
    g.fillStyle = dark; g.fillRect(x, y + h, 6, 16);
    g.fillStyle = mid; g.fillRect(x + 1, y + h, 4, 14);
    g.fillStyle = top; g.fillRect(x + 1, y + h, 2, 14);
  }
  // Потёртости на верхней кромке.
  g.fillStyle = 'rgba(255,255,255,.18)';
  for (let x = 12; x < W; x += 74) g.fillRect(x, y + 1, 12, 1);
}

// Стальные колонны по краям арены.
export function paintColumns(g, W, y, w = 12) {
  const body = '#2b3140';
  for (const x of [22, W - 34]) {
    g.fillStyle = '#080a10';
    g.fillRect(x - 2, 0, w + 4, y);
    g.fillStyle = body;
    g.fillRect(x, 0, w, y);
    g.fillStyle = shade(body, .3);
    g.fillRect(x, 0, 3, y);
    g.fillStyle = shade(body, -.4);
    g.fillRect(x + w - 3, 0, 3, y);
    for (let yy = 30; yy < y; yy += 96) {
      g.fillStyle = '#080a10'; g.fillRect(x, yy, w, 4);
      g.fillStyle = shade(body, .16); g.fillRect(x, yy + 1, w, 1);
    }
  }
}
