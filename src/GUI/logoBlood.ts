// @ts-nocheck
// logoBlood — кровь на логотипе главного меню.
//
// Обычная частичная физика: капля летит по параболе, разбивается о букву и
// оставляет пятно в локальных координатах логотипа, поэтому пятна живут
// ровно на буквах и между ними, а не только сверху. Скорость и гравитация
// заданы в «печатных» пикселях логотипа, чтобы картинка не зависела от
// размера экрана.
//
// Ничего не грузим и не берём случайность из глобального генератора: поток
// чисел свой, поэтому пятна и траектории воспроизводимы.
export function createLogoBlood(seed = 1) {
  let s = (seed >>> 0) || 1;
  const rand = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);

  const drops = [], stains = [];
  let stuck = 0;

  // Сброс: каждое открытие меню начинает с чистой вывески.
  function reset() { drops.length = 0; stains.length = 0; stuck = 0; }
  // The menu needs an unpredictable burst pattern between page loads, but the
  // simulation itself stays deterministic once seeded.
  function reseed(value) { s = (value >>> 0) || 1; }

  // Источник над правым верхним углом надписи. `layout` — прямоугольник
  // логотипа в его собственных координатах, `letters` — массив полей
  // {x,y,w,h} букв. Новые капли появляются пачкой, как от удара.
  function burst(layout, letters, count = 5, speed = 1) {
    if (stuck > 20) stains.splice(0, stains.length - 20);
    for (let i = 0; i < count; i++) {
      const spread = (rand() - .5) * 2;
      // Bursts start above the right half of the title and fan out over it,
      // so drops land on the letters and in the gaps between them.
      drops.push({
        x: layout.x + layout.w * (.52 + rand() * .5),
        y: layout.y - layout.h * (.35 + rand() * .55),
        vx: (-70 - rand() * 210) * speed + spread * 70,
        vy: (30 + rand() * 60) * speed,
        r: 1.4 + rand() * 2.6,
        life: 0,
        trail: [],
      });
    }
  }

  // Капля, попавшая на букву, оставляет кляксу и пару мелких брызг рядом.
  function splat(d, letters) {
    if (stains.length > 26) stains.shift();
    stains.push({ x: d.x, y: d.y, r: d.r * (1.5 + rand() * 1.1), drift: d.vy * .0004, kind: 'main' });
    const satellite = 1 + Math.floor(rand() * 2);
    for (let i = 0; i < satellite; i++) {
      stains.push({
        x: d.x + (rand() - .5) * d.r * 5,
        y: d.y + rand() * d.r * 3.2,
        r: .9 + rand() * 1.6,
        drift: 0, kind: 'bit',
      });
    }
    // Если капля упала на букву, часть потечёт вниз по её грани.
    const hit = letters.find(l => d.x >= l.x && d.x <= l.x + l.w && d.y >= l.y && d.y <= l.y + l.h);
    if (hit) stains.push({ x: d.x, y: d.y, r: d.r * 1.05, drift: 1, kind: 'run', len: 10 + rand() * 26 });
    stuck++;
  }

  function step(dt, letters, bounds) {
    for (let i = drops.length - 1; i >= 0; i--) {
      const d = drops[i];
      d.life += dt;
      d.vy += 620 * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      if (d.life > .02) d.trail.push({ x: d.x, y: d.y, r: d.r * .62 });
      if (d.trail.length > 6) d.trail.shift();
      // Попадание в букву: точка внутри её прямоугольника.
      const hit = letters.find(l => d.x >= l.x && d.x <= l.x + l.w && d.y >= l.y && d.y <= l.y + l.h);
      if (hit) { splat(d, letters); drops.splice(i, 1); continue; }
      // Долетела до нижней границы логотипа — пятно остаётся под надписью.
      if (d.y > bounds.bottom) {
        splat(d, letters);
        drops.splice(i, 1);
      }
    }
    // Медленное «оползание» подтёков: они растут вниз.
    for (const st of stains) {
      if (st.kind !== 'run') continue;
      st.len = Math.min(26, (st.len || 0) + dt * 8);
    }
  }

  // Отрисовка. Всё округляется до сетки 2 px, поэтому кровь живёт в том же
  // пиксельном ритме, что и сама надпись: капля — ступенчатый ромб, потёк —
  // сужающаяся полоса с каплей на конце.
  function draw(g) {
    const q = v => Math.round(v / 2) * 2;
    // Ступенчатая клякса: три горизонтальных полосы разной ширины.
    const blob = (x, y, r, cols) => {
      const w = Math.max(2, q(r * 2)), cx = q(x - r), cy = q(y - r * .7);
      g.fillStyle = cols[0];
      g.fillRect(cx, cy, w, Math.max(2, q(r * 1.5)));
      g.fillStyle = cols[1];
      g.fillRect(q(x - r * .8), q(y - r * .55), Math.max(2, q(r * 1.6)), Math.max(2, q(r * 1.15)));
      g.fillStyle = cols[2];
      g.fillRect(q(x - r * .45), q(y - r * .35), Math.max(2, q(r * .8)), Math.max(2, q(r * .6)));
    };
    g.save();
    const DARK = 'rgba(84,5,11,.94)', MAIN = 'rgba(196,20,30,.97)', HOT = 'rgba(246,96,84,.92)';
    for (const st of stains) {
      if (st.kind === 'run') {
        // Потёк: ширина падает сверху вниз, на конце висит капля.
        const len = q(st.len || 6), w = Math.max(2, q(st.r * 1.6));
        g.fillStyle = MAIN;
        g.fillRect(q(st.x - w / 2), q(st.y), w, len);
        g.fillStyle = DARK;
        g.fillRect(q(st.x + w / 2 - 2), q(st.y), Math.max(2, w / 2), len);
        g.fillStyle = HOT;
        g.fillRect(q(st.x - w / 2), q(st.y), Math.max(2, w / 3), len * .5);
        // Капля на конце потёка округляется и чуть шире полосы.
        blob(st.x, st.y + len, Math.max(1.4, st.r * .9), [DARK, MAIN, HOT]);
      } else if (st.kind === 'bit') {
        blob(st.x, st.y, st.r, [DARK, MAIN, HOT]);
      } else {
        blob(st.x, st.y, st.r, [DARK, MAIN, HOT]);
      }
    }
    for (const d of drops) {
      for (const t of d.trail) {
        g.fillStyle = 'rgba(150,12,20,.45)';
        g.fillRect(q(t.x - Math.max(1, t.r * .5)), q(t.y - Math.max(1, t.r * .5)), Math.max(2, q(t.r)), Math.max(2, q(t.r)));
      }
      blob(d.x, d.y, d.r, ['rgba(120,8,16,.95)', 'rgba(206,26,34,.97)', HOT]);
    }
    g.restore();
  }

  return { reset, reseed, burst, step, draw, get dropCount() { return drops.length; }, get stainCount() { return stains.length; }, rand };
}
