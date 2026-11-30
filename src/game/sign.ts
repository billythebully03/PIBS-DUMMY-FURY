// @ts-nocheck
/* The title above the arena: solid yellow tube letters burning straight on the
   brick wall (no backing panel). Every letter owns a tiny state machine, so the
   old sign feels alive: most of the time all letters burn steadily, then one
   buzzes, flickers or drops out and warms back up. One letter is a known
   troublemaker and fails far more often. Decoration only — it keeps its own
   random stream, so combat rolls, the audience and the lamps never shift. */
export const SIGN_TEXT = 'DUMMY FURY';
// Advance widths in em, tuned to the local condensed display face. They only
// decide the centring; each glyph is real text, not a dot matrix.
const ADVANCE = { D: .63, U: .63, M: .76, Y: .62, F: .55, R: .61, ' ': .34 };
const TRACK = .055;
export const SIGN_FONT_SIZE = 54, SIGN_TOP = 62;
export const SIGN_LETTERS = (() => {
  let x = 0; const out = [];
  for (const ch of SIGN_TEXT) {
    if (ch === ' ') { x += ADVANCE[ch] * SIGN_FONT_SIZE; continue; }
    const width = ADVANCE[ch] * SIGN_FONT_SIZE;
    out.push({ ch, x, width, center: x + width / 2 });
    x += width + TRACK * SIGN_FONT_SIZE;
  }
  return out;
})();
export const SIGN_WIDTH = SIGN_LETTERS[SIGN_LETTERS.length - 1].x + SIGN_LETTERS[SIGN_LETTERS.length - 1].width;
export const SIGN_HEIGHT = SIGN_FONT_SIZE * .98;

// The lit ramp: an unlit tube, then warm amber, hot yellow and a pale core.
const UNLIT = '#3a3118';
const LEVELS = Array.from({ length: 21 }, (_, i) => {
  const t = i / 20, a = [138, 96, 26], b = t < .55 ? [255, 205, 58] : [255, 246, 196], u = t < .55 ? t / .55 : (t - .55) / .45;
  return `rgb(${a.map((v, k) => Math.round(v + (b[k] - v) * u)).join(',')})`;
});
const colorFor = level => LEVELS[Math.max(0, Math.min(20, Math.round(level * 20)))];

export class LedSign {
  constructor(width, seed = 1) {
    this.width = width; this.state = (seed >>> 0) || 1; this.time = 0;
    this.letters = SIGN_LETTERS.map(() => ({
      mode: 'on', level: 1, left: this.range(4, 26), tick: 0, phase: this.range(0, Math.PI * 2), faulty: false,
    }));
    // The R of FURY is the one that always misbehaves.
    const weak = SIGN_LETTERS.findIndex(l => l.ch === 'R');
    this.letters[Math.max(0, weak)].faulty = true;
  }
  random() { this.state = (Math.imul(this.state, 1664525) + 1013904223) >>> 0; return this.state / 4294967296; }
  range(a, b) { return a + this.random() * (b - a); }
  update(dt) {
    this.time += dt;
    for (const l of this.letters) {
      if (l.mode === 'on') {
        // A barely visible breathing of an ageing transformer.
        l.level = 1 - .05 * (.5 + .5 * Math.sin(this.time * 1.3 + l.phase));
        l.left -= dt;
        if (l.left <= 0) {
          if (this.random() < (l.faulty ? .45 : .58)) { l.mode = 'flicker'; l.left = this.range(.25, .8); }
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
  levels() { return this.letters.map(l => l.level); }
  /** Paint the tubes; `ox`/`oy` is the sign's top-left corner in world units. */
  draw(g, ox, oy) {
    const font = `700 ${SIGN_FONT_SIZE}px 'Russo One', Impact, Haettenschweiler, sans-serif`;
    g.save();
    g.font = font; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    const base = oy + SIGN_HEIGHT * .78;
    // Warm halo behind the burning letters, drawn before the tubes themselves.
    for (const [i, letter] of SIGN_LETTERS.entries()) {
      const level = this.letters[i].level; if (level <= .3) continue;
      const cx = ox + letter.center, cy = oy + SIGN_HEIGHT * .5;
      const glow = g.createRadialGradient(cx, cy, 5, cx, cy, 52);
      glow.addColorStop(0, `rgba(255,206,74,${(.20 * level).toFixed(3)})`);
      glow.addColorStop(.55, `rgba(255,190,60,${(.07 * level).toFixed(3)})`);
      glow.addColorStop(1, 'rgba(255,190,60,0)');
      g.fillStyle = glow; g.fillRect(cx - 52, cy - 52, 104, 104);
    }
    for (const [i, letter] of SIGN_LETTERS.entries()) {
      const level = this.letters[i].level;
      if (level < .22) {
        // A dead tube: the glass is still there, only the gas is out.
        g.globalAlpha = .5; g.fillStyle = UNLIT; g.fillText(letter.ch, ox + letter.x, base);
        continue;
      }
      g.globalAlpha = 1;
      g.shadowColor = 'rgba(255,198,64,.85)'; g.shadowBlur = 10 + 12 * level;
      g.fillStyle = colorFor(level);
      g.fillText(letter.ch, ox + letter.x, base);
      // A pale vertical core across the full height of a bright tube reads as
      // hot gas inside glass; it is a rectangle, so each letter is a single
      // solid glyph instead of a second text pass.
      if (level > .55) {
        g.shadowBlur = 0; g.globalAlpha = .16 * level; g.fillStyle = '#fff7d2';
        g.fillRect(ox + letter.x + 3, oy + SIGN_HEIGHT * .2, letter.width - 6, SIGN_HEIGHT * .58);
        g.globalAlpha = 1;
      }
    }
    g.restore();
  }
}
