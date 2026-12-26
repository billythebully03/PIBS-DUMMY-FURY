// @ts-nocheck
// logoArt — пиксельный логотип главного меню.
//
// Рисуется кодом, а не картинкой: две строки «DUMMY» и «FURY», выровненные по
// правому краю, причём вторая буква «U» заменена головой случайного персонажа
// того же размера. Кровь живёт в координатах логотипа и оставляет пятна на
// буквах и между ними (см. logoBlood.ts).
//
// Модуль не зависит от React и DOM: его можно отрисовать на любом канвасе,
// включая headless-стенд tools/menu-preview.mjs.
export const LOGO_TOP = "DUMMY";
export const LOGO_BOTTOM = "FURY";
export const LOGO_FONT = (size) => `900 ${Math.round(size)}px "Press Start 2P", monospace`;

// Геометрия: строки выровнены по правому краю, строка «FURY» — под «DUMMY».
// Прямоугольники букв нужны и для крови, и для доступного описания.
export function layoutLogo(g, width, height) {
  const lineH = height * .36;
  const top = height * .10;
  const size = lineH * .74;
  g.font = LOGO_FONT(size);
  g.textBaseline = "alphabetic";
  const baseY = top + lineH * .82;
  const bottomWidth = g.measureText(LOGO_BOTTOM).width;
  const topWidth = g.measureText(LOGO_TOP).width;
  const right = width - width * .06;
  const letters = [];
  let x = right - topWidth;
  for (let i = 0; i < LOGO_TOP.length; i++) {
    const ch = LOGO_TOP[i];
    const w = g.measureText(ch).width;
    letters.push({ ch, x, y: baseY - lineH * .74, w, h: lineH * .8, head: i === 1 });
    x += w;
  }
  return {
    size, lineH, top, baseY, right,
    topX: right - topWidth, topWidth,
    bottomX: right - bottomWidth, bottomWidth,
    letters,
    // Капли считаются «попавшими», если их центр внутри одной из этих зон.
    zones: [
      ...letters.map(l => ({ x: l.x, y: l.y, w: l.w, h: l.h })),
      { x: right - bottomWidth, y: baseY + lineH * .18, w: bottomWidth, h: lineH * .8 },
    ],
    bottom: baseY + lineH * 1.02,
  };
}

// Голова вместо буквы: силуэт той же высоты с парой деталей, чтобы читалось
// как голова персонажа, а не как круг.
function drawHead(g, letter, color, accent) {
  const cx = letter.x + letter.w / 2;
  const cy = letter.y + letter.h * .46;
  const r = letter.h * .44;
  g.fillStyle = color;
  // Пиксельный силуэт головы в высоту заглавной буквы: волосы, лоб, щёки,
  // подбородок. Ширины кратны пиксельной сетке логотипа.
  const span = (y, half) => g.fillRect(Math.round(cx - r * half), Math.round(cy + y), Math.round(r * half * 2), Math.max(2, Math.round(r * .14)));
  span(-r * 1.02, .34);          // макушка
  span(-r * .86, .62);           // волосы
  span(-r * .70, .70);
  span(-r * .54, .78);           // виски
  span(-r * .38, .78);
  span(-r * .22, .74);           // щёки
  span(-r * .06, .66);
  span(r * .10, .56);
  span(r * .26, .44);            // челюсть
  span(r * .42, .28);            // подбородок
  // Глаза, тень носа и рот вырезаны цветом фона: это силуэт, а не портрет.
  g.fillStyle = accent;
  const eye = Math.max(2, Math.round(r * .13)), eyeH = Math.max(2, Math.round(r * .18));
  g.fillRect(Math.round(cx - r * .42), Math.round(cy - r * .32), eye, eyeH);
  g.fillRect(Math.round(cx + r * .29), Math.round(cy - r * .32), eye, eyeH);
  g.fillRect(Math.round(cx - r * .04), Math.round(cy - r * .06), Math.max(2, Math.round(r * .10)), Math.max(2, Math.round(r * .16)));
  g.fillRect(Math.round(cx - r * .18), Math.round(cy + r * .22), Math.max(2, Math.round(r * .36)), Math.max(2, Math.round(r * .09)));
}

// Отрисовка всего логотипа. `blood` необязателен: без него получаем чистую
// надпись (используется для проверки геометрии и как fallback).
export function drawLogo(g, width, height, { color = "#f4f1f4", accent = "#0b0709", blood = null } = {}) {
  const layout = layoutLogo(g, width, height);
  g.clearRect(0, 0, width, height);
  g.fillStyle = color;
  g.font = LOGO_FONT(layout.size);
  g.textBaseline = "alphabetic";
  // «DUMMY»: буквы по одной, вторая — голова.
  for (const l of layout.letters) {
    // Restore the letter colour every time: the head paints with the accent.
    g.fillStyle = color;
    if (l.head) drawHead(g, l, color, accent);
    else g.fillText(l.ch, l.x, layout.baseY);
  }
  g.fillStyle = color;
  g.fillText(LOGO_BOTTOM, layout.bottomX, layout.baseY + layout.lineH);
  if (blood) blood.draw(g);
  return layout;
}
