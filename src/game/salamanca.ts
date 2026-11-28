// @ts-nocheck
// Pixel-art props and cutaway for Hector's one-shot call. Gameplay, timing and
// ally ownership live in the engine; these functions only paint actual state.
const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = t => t * t * (3 - 2 * t);
function poly(g, color, points) {
  g.fillStyle = color; g.beginPath(); g.moveTo(points[0], points[1]);
  for (let i = 2; i < points.length; i += 2) g.lineTo(points[i], points[i + 1]);
  g.closePath(); g.fill();
}
function line(g, color, width, ...points) {
  g.strokeStyle = color; g.lineWidth = width; g.lineCap = 'round'; g.lineJoin = 'round';
  g.beginPath(); g.moveTo(points[0], points[1]);
  for (let i = 2; i < points.length; i += 2) g.lineTo(points[i], points[i + 1]);
  g.stroke();
}
export function drawPhone(g, x, y, dir = 1, scale = 1) {
  g.save(); g.translate(x, y); g.scale((dir || 1) * scale, scale);
  // Palm-sized candy-bar phone: antenna, earpiece, screen and separate keys.
  g.fillStyle = '#080a0b'; g.fillRect(-5, -10, 10, 20); g.fillRect(2, -14, 2, 4);
  g.fillStyle = '#39403d'; g.fillRect(-4, -9, 8, 18);
  g.fillStyle = '#a4baad'; g.fillRect(-3, -7, 6, 5);
  g.fillStyle = '#d6e3cf'; g.fillRect(-2, -6, 4, 1);
  g.fillStyle = '#161c1b'; g.fillRect(-3, -1, 6, 2);
  g.fillStyle = '#c5c7ba';
  for (let row = 0; row < 3; row++) for (let col = 0; col < 3; col++) g.fillRect(-3 + col * 2, 2 + row * 2, 1, 1);
  g.fillStyle = '#78827a'; g.fillRect(-4, 8, 8, 1); g.restore();
}
// Draw an entirely metallic axe in a coordinate system whose handle points +x.
export function drawAxeShape(g, blood = 0) {
  g.fillStyle = '#303c3f'; g.fillRect(0, -4, 66, 8);
  g.fillStyle = '#a7b6b7'; g.fillRect(1, -3, 64, 3);
  g.fillStyle = '#dae0d9'; g.fillRect(6, -2, 55, 1);
  g.fillStyle = '#6b7879'; g.fillRect(0, 2, 66, 2);
  // Broad polished head, bevel and cutting edge.
  poly(g, '#4f5c5c', [53,-6,66,-8,75,-19,83,-22,82,21,75,18,66,8,53,6]);
  poly(g, '#aab8b8', [58,-5,67,-7,75,-17,80,-19,79,18,75,15,67,7,58,5]);
  poly(g, '#e3e7de', [78,-18,82,-21,81,20,78,17]);
  g.fillStyle = '#d4d9d0'; g.fillRect(62, -5, 3, 10);
  if (blood > 0) {
    g.fillStyle = '#771019'; g.fillRect(72, -13, 5, 4); g.fillRect(75, -2, 4, 7);
    g.fillRect(68, 7, 5, 3); if (blood > .4) { g.fillRect(63, -2, 3, 5); g.fillRect(77, 9, 3, 5); }
    g.fillStyle = '#b42a2f'; g.fillRect(74, -12, 2, 2); g.fillRect(76, 0, 2, 2);
  }
}
export function drawHeldAxe(g, f, stowed = false) {
  const r = f.rig; if (!r) return;
  g.save();
  if (stowed) {
    const dx = r.pel.x - r.sh.x, dy = r.pel.y - r.sh.y;
    g.translate(r.sh.x - r.dir * 12, r.sh.y - 8); g.rotate(Math.atan2(dy, dx));
    if (r.dir < 0) g.scale(1, -1);
    drawAxeShape(g, f.axeBlood || 0);
  } else if (r.bd) {
    const v = r.bd; g.translate(r.wN.x - v.x * 16, r.wN.y - v.y * 16);
    g.rotate(Math.atan2(v.y, v.x)); if (v.x < 0) g.scale(1, -1);
    drawAxeShape(g, f.axeBlood || 0);
  }
  g.restore();
}
export function drawDroppedAxe(g, b) {
  g.save(); g.translate(b.x, b.y); g.rotate(b.ang); if (b.flip < 0) g.scale(1, -1);
  g.translate(-38, 0); drawAxeShape(g, b.blood || 0); g.restore();
}
// These are local, pixel-sized game assets.  They are deliberately rendered
// nearest-neighbour rather than stretched as smooth CSS/gradient artwork.
const desert = new Image();
desert.src = '/scene/salamanca-desert.png';
const sedan = new Image();
sedan.src = '/scene/salamanca-car.png';
export const CAR_LENGTH = 540;
export const CAR_HEIGHT = 166;
export const CAR_HALF = CAR_LENGTH / 2;

export function drawFamilyDesert(g, W, H, special) {
  g.save(); g.imageSmoothingEnabled = false;
  if (desert.complete && desert.naturalWidth) {
    // A very gentle parallax/dolly makes the cutaway a shot, not a static page.
    const t = clamp(special.t / 2.2, 0, 1);
    const scale = Math.max(W / desert.naturalWidth, H / desert.naturalHeight) * (1.045 + .025 * ease(t));
    const width = desert.naturalWidth * scale, height = desert.naturalHeight * scale;
    const drift = (t - .5) * Math.min(15, Math.max(0, width - W) * .18);
    g.drawImage(desert, (W - width) / 2 + drift, (H - height) / 2, width, height);
  } else {
    // Local asset loading fallback: muted bands keep the shot legible, never a
    // smooth gradient or a pair of flat geometric character illustrations.
    g.fillStyle = '#aa7447'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#7e5e45'; g.fillRect(0, H * .48, W, H * .15);
    g.fillStyle = '#735638'; g.fillRect(0, H * .63, W, H * .37);
  }
  g.fillStyle = 'rgba(25,14,8,.12)'; g.fillRect(0, 0, W, H);
  g.restore();
}

// A rotating metal rim overlays the fixed tire in the sprite; the angle is
// driven by the real travel distance instead of a decorative timer.
function sedanRim(g, x, y, angle) {
  g.save(); g.translate(x, y);
  g.fillStyle = '#171c20'; g.beginPath(); g.arc(0, 0, 22, 0, TAU); g.fill();
  g.strokeStyle = '#7b8588'; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 20, 0, TAU); g.stroke();
  g.rotate(angle);
  for (let i = 0; i < 8; i++) {
    const a = i * TAU / 8;
    line(g, i % 2 ? '#98a2a1' : '#c4ccca', 4, Math.cos(a) * 5, Math.sin(a) * 5, Math.cos(a) * 18, Math.sin(a) * 18);
  }
  g.fillStyle = '#cdd2ca'; g.beginPath(); g.arc(0, 0, 6, 0, TAU); g.fill();
  g.fillStyle = '#414b4d'; g.beginPath(); g.arc(0, 0, 2.5, 0, TAU); g.fill();
  g.restore();
}
const DOORS = [
  { left: 96, right: 171, points: [96,37, 119,7, 169,7, 171,91, 110,91, 107,67] },
  { left: 171, right: 258, points: [172,7, 215,7, 256,38, 258,91, 172,91] },
];
function doorPath(g, points) {
  g.beginPath(); g.moveTo(points[0], points[1]);
  for (let i = 2; i < points.length; i += 2) g.lineTo(points[i], points[i + 1]);
  g.closePath();
}
function openedSedanDoor(g, door, openness) {
  const d = clamp(openness, 0, 1), { left, right, points } = door;
  g.save(); g.translate(-CAR_HALF, -CAR_HEIGHT);
  g.scale(CAR_LENGTH / 384, CAR_HEIGHT / 118);
  // The opening follows the real roof, window and sill rather than painting
  // a black rectangle across the vehicle. A restrained seat and threshold
  // give the visible interior depth while the door swings toward the viewer.
  g.save(); doorPath(g, points); g.clip(); g.globalAlpha = d;
  g.fillStyle = '#101619'; g.fillRect(left, 4, right - left, 90);
  // The far-side glass retains the painted reflections and roof contours;
  // the seat, cushion and sill remain visible below it.
  g.drawImage(sedan, left, 7, right-left, 32, left, 7, right-left, 32);
  g.fillStyle = 'rgba(10,18,19,.55)'; g.fillRect(left, 7, right-left, 32);
  g.fillStyle = '#252d2b'; g.fillRect(left+18, 26, 13, 12);
  g.fillStyle = '#51544c'; g.fillRect(left+19, 27, 11, 2);
  poly(g, '#323833', [left+10,76, left+12,48, left+16,37, left+31,37, left+35,46, left+38,76]);
  poly(g, '#1b2422', [left+14,73, left+15,47, left+18,40, left+29,40, left+32,47, left+34,73]);
  g.fillStyle = '#4c5149'; g.fillRect(left+13, 46, 2, 23); g.fillRect(left+9, 76, 30, 3);
  g.fillStyle = '#3a4240'; g.fillRect(left+5, 83, right-left-10, 3);
  g.restore();
  // Keep the painted door itself, clipped to its actual profile. The hinge
  // stays fixed while its visible width narrows in the side-on perspective.
  g.save(); g.translate(right, 2*d); g.scale(1-.65*d, 1); g.translate(-right, 0);
  doorPath(g, points); g.clip(); g.drawImage(sedan, 0, 0, 384, 118);
  g.restore();
  if (d > .01) {
    g.save(); g.translate(right, 2*d); g.scale(1-.65*d, 1); g.translate(-right, 0);
    doorPath(g, points); g.globalAlpha = d; g.strokeStyle = '#6b7473'; g.lineWidth = 1.5; g.stroke();
    g.restore();
  }
  g.restore();
}
export function drawMercedes(g, car) {
  g.save(); g.translate(car.x, car.y); g.scale(car.dir, 1);
  g.imageSmoothingEnabled = false;
  // The sprite is mirrored when driving left, so undo that mirror in local
  // wheel space: on screen the rotation still follows the real displacement.
  const angle = (car.wheelAngle || 0) * car.dir;
  if (sedan.complete && sedan.naturalWidth) {
    g.drawImage(sedan, -CAR_HALF, -CAR_HEIGHT, CAR_LENGTH, CAR_HEIGHT);
    sedanRim(g, -157, -37, angle); sedanRim(g, 166, -37, angle);
    if (car.doors > 0) {
      for (const door of DOORS) openedSedanDoor(g, door, car.doors);
    }
  } else {
    // A small asset-loading fallback, also rendered on the game's pixel layer.
    g.fillStyle = '#101417'; g.fillRect(-CAR_HALF, -72, CAR_LENGTH, 50);
    g.fillRect(-170, -130, 300, 70);
    g.fillStyle = '#334247'; g.fillRect(-150, -120, 115, 43); g.fillRect(-20, -120, 120, 43);
    sedanRim(g, -157, -37, angle); sedanRim(g, 166, -37, angle);
  }
  g.restore();
}
