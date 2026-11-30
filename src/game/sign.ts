// @ts-nocheck
/* The LED title above the arena: yellow dot-matrix letters on a dark board.
   Every letter owns a tiny state machine so the old sign feels alive: most of
   the time all letters burn steadily, then one flickers, buzzes or drops out
   and warms back up. One letter is a known troublemaker and fails far more
   often. Decoration only — it keeps its own random stream so combat rolls,
   the audience and the lamp pendulum are never disturbed. */
const TAU = Math.PI * 2;

// 5×7 dot-matrix glyphs.
const GLYPHS = {
  D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
};
export const SIGN_TEXT = 'DUMMY FURY';
export const SIGN_DOT = 5, SIGN_PITCH = 7, SIGN_GAP = 9, SIGN_WORD_GAP = 22, SIGN_TOP = 50;
export const SIGN_WIDTH = (() => {
  let w = 0, prev = null;
  for (const ch of SIGN_TEXT) {
    if (ch === ' ') { w += SIGN_WORD_GAP; prev = null; continue; }
    if (prev) w += SIGN_GAP;
    w += 5 * SIGN_PITCH - (SIGN_PITCH - SIGN_DOT); prev = ch;
  }
  return w;
})();
export const SIGN_HEIGHT = 7 * SIGN_PITCH - (SIGN_PITCH - SIGN_DOT);
export const SIGN_DOTS = [...SIGN_TEXT].reduce((n, ch) => n + (GLYPHS[ch] ? GLYPHS[ch].join('').replace(/0/g, '').length : 0), 0);
export const SIGN_BOARD = { pad: 14, top: SIGN_TOP - 14, bottom: SIGN_TOP + SIGN_HEIGHT + 14 };

// Brightness steps share colours so the canvas state stays cheap to switch.
const OFF = [58, 49, 23], DIM = [106, 79, 20], HOT = [255, 224, 102], CORE = [255, 246, 200];
const LEVEL_COLORS = Array.from({ length: 21 }, (_, i) => {
  const t = i / 20, a = t < .25 ? OFF : DIM, b = t < .25 ? DIM : t < .9 ? HOT : CORE, u = t < .25 ? t / .25 : t < .9 ? (t - .25) / .65 : (t - .9) / .1;
  return `rgb(${a.map((v, k) => Math.round(v + (b[k] - v) * u)).join(',')})`;
});
const colorFor = level => LEVEL_COLORS[Math.max(0, Math.min(20, Math.round(level * 20)))];

export class LedSign {
  constructor(width, seed = 1) {
    this.width = width; this.state = (seed >>> 0) || 1; this.time = 0;
    this.letters = [...SIGN_TEXT].map(ch => ch === ' ' ? null : {
      ch, mode: 'on', level: 1, left: this.range(3, 24), tick: 0, phase: this.range(0, TAU), faulty: false,
    });
    const bulbs = this.letters.filter(Boolean);
    // The second letter of the second word is the one that always misbehaves.
    const weak = bulbs.filter(l => l.ch === 'R')[0] || bulbs[0];
    weak.faulty = true;
  }
  random() { this.state = (Math.imul(this.state, 1664525) + 1013904223) >>> 0; return this.state / 4294967296; }
  range(a, b) { return a + this.random() * (b - a); }
  /** x offset of every letter from the sign's left edge, in world units. */
  layout() {
    const out = []; let x = 0, prev = null;
    for (const ch of SIGN_TEXT) {
      if (ch === ' ') { x += SIGN_WORD_GAP; prev = null; continue; }
      if (prev) x += SIGN_GAP;
      out.push({ ch, x }); x += 5 * SIGN_PITCH - (SIGN_PITCH - SIGN_DOT); prev = ch;
    }
    return out;
  }
  update(dt) {
    this.time += dt;
    for (const l of this.letters) {
      if (!l) continue;
      if (l.mode === 'on') {
        // A barely visible breathing of an ageing transformer.
        l.level = 1 - .035 * (.5 + .5 * Math.sin(this.time * 1.3 + l.phase));
        l.left -= dt;
        if (l.left <= 0) {
          if (this.random() < (l.faulty ? .45 : .6)) { l.mode = 'flicker'; l.left = this.range(.25, .8); }
          else { l.mode = 'dark'; l.left = this.range(.5, l.faulty ? 4.5 : 3.2); }
          l.tick = 0;
        }
        continue;
      }
      l.left -= dt; l.tick -= dt;
      if (l.mode === 'flicker' && l.tick <= 0) { l.tick = this.range(.03, .08); l.level = this.random() < .5 ? this.range(.05, .25) : this.range(.65, 1); }
      if (l.mode === 'dark' && l.tick <= 0) { l.tick = this.range(.04, .1); l.level = this.random() < .18 ? this.range(.14, .32) : this.range(.03, .08); }
      if (l.mode === 'warm' && l.tick <= 0) { l.tick = this.range(.04, .09); l.level = this.random() < .4 ? this.range(.2, .5) : this.range(.85, 1); }
      if (l.left <= 0) {
        if (l.mode === 'warm') { l.mode = 'on'; l.level = 1; l.left = l.faulty ? this.range(2, 8) : this.range(8, 30); }
        else { l.mode = 'warm'; l.left = this.range(.2, .5); l.tick = 0; }
      }
    }
  }
  /** Brightness of each glyph row-by-row, for tests and the preview tool. */
  levels() { return this.letters.map(l => l ? l.level : null); }
  /** Paint the dots; `ox`/`oy` is the sign's top-left corner in world units. */
  draw(g, ox, oy) {
    const letters = this.letters.filter(Boolean), layout = this.layout();
    const letterW = 5 * SIGN_PITCH - (SIGN_PITCH - SIGN_DOT);
    // Warm halo first, behind the dots, only around letters that burn.
    layout.forEach(({ x }, index) => {
      const level = letters[index].level; if (level <= .35) return;
      const cx = ox + x + letterW / 2, cy = oy + SIGN_HEIGHT / 2;
      const glow = g.createRadialGradient(cx, cy, 4, cx, cy, 46);
      glow.addColorStop(0, `rgba(255,214,90,${(.17 * level).toFixed(3)})`); glow.addColorStop(1, 'rgba(255,214,90,0)');
      g.fillStyle = glow; g.fillRect(cx - 46, cy - 46, 92, 92);
    });
    layout.forEach(({ ch, x }, index) => {
      g.fillStyle = colorFor(letters[index].level);
      const rows = GLYPHS[ch];
      for (let r = 0; r < 7; r++) for (let c = 0; c < 5; c++) {
        if (rows[r][c] === '1') g.fillRect(ox + x + c * SIGN_PITCH, oy + r * SIGN_PITCH, SIGN_DOT, SIGN_DOT);
      }
    });
  }
}
