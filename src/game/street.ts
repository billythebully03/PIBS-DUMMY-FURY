// @ts-nocheck
// The two locations use the same local coordinate system. This module only
// paints the street; the collision edge, doorway and ladder use these exact
// coordinates as well, so the art and the simulation cannot drift apart.
export const STREET_TOP = -1080, STREET_ROOF = -610;
export const roofEdge = width => Math.round(width * .55);
export const ladderX = width => roofEdge(width) + 42;
export const streetDoorX = width => width - 145;
export const arenaDoorX = () => 112;
export const LADDER_BOTTOM = 148;

let backdrop;
export function streetBackdrop(onload) {
  if (!backdrop && typeof Image !== 'undefined') {
    backdrop = new Image();
    backdrop.src = '/scene/outdoor-distance.png';
  }
  if (backdrop && onload) {
    // The cached image can finish between the first background paint and the
    // caller registering its callback (for example on a warm browser cache).
    if (backdrop.complete && backdrop.naturalWidth) Promise.resolve().then(onload);
    else if (!backdrop.complete) backdrop.onload = onload;
  }
  return backdrop;
}
const hash = n => { const x = Math.sin(n * 127.13 + 41.7) * 43758.5453; return x - Math.floor(x); };

function bricks(g, left, top, width, height, bw, bh, color) {
  g.strokeStyle = color; g.lineWidth = 1;
  for (let row = 0; row * bh < height; row++) {
    const y = top + row * bh, offset = row % 2 ? bw / 2 : 0;
    g.beginPath(); g.moveTo(left, y); g.lineTo(left + width, y); g.stroke();
    for (let x = left - offset; x < left + width; x += bw) {
      if (x > left) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, Math.min(top + height, y + bh)); g.stroke(); }
    }
  }
}
function windowOnWall(g, x, y, w = 70, h = 112, lit = false) {
  g.fillStyle = '#171f1d'; g.fillRect(x - 5, y - 5, w + 10, h + 11);
  g.fillStyle = '#69766a'; g.fillRect(x - 2, y - 2, w + 4, h + 3);
  g.fillStyle = lit ? '#8c8976' : '#273632'; g.fillRect(x + 3, y + 3, w - 6, h - 6);
  g.fillStyle = '#42544b'; g.fillRect(x + 5, y + 5, w - 10, Math.max(5, h * .22));
  g.fillStyle = '#192521'; g.fillRect(x + w / 2 - 2, y + 2, 4, h - 4); g.fillRect(x + 2, y + h * .49, w - 4, 4);
  g.fillStyle = '#8a8b73'; g.fillRect(x - 7, y + h, w + 14, 5);
  g.fillStyle = '#28312b'; g.fillRect(x - 9, y + h + 5, w + 18, 4);
  g.fillStyle = 'rgba(204,211,188,.12)'; g.fillRect(x + 8, y + 8, 3, h * .33);
}
function fireEscape(g, width) {
  const x = ladderX(width), top = STREET_ROOF + 5, bottom = LADDER_BOTTOM;
  // The bottom rung is above reach from a standing pose: entering this route
  // really uses the fighter's existing jump and physical climbing animation.
  g.fillStyle = '#141b19'; g.fillRect(x - 18, top, 5, bottom - top); g.fillRect(x + 18, top, 5, bottom - top);
  g.fillStyle = '#788275'; g.fillRect(x - 16, top, 2, bottom - top); g.fillRect(x + 20, top, 2, bottom - top);
  for (let y = top + 14; y < bottom; y += 30) {
    g.fillStyle = '#151c1a'; g.fillRect(x - 18, y, 41, 6);
    g.fillStyle = '#8c9180'; g.fillRect(x - 15, y + 1, 35, 2);
  }
  for (const y of [-455, -205, 45]) {
    g.fillStyle = '#1b2622'; g.fillRect(x - 25, y, 54, 7);
    g.fillStyle = '#707c70'; g.fillRect(x - 23, y, 50, 2);
  }
}

export function makeStreetBackground(width, height, ground, scale) {
  const c = document.createElement('canvas'), px = scale / 3;
  c.width = Math.ceil(width * px); c.height = Math.ceil((height - STREET_TOP) * px);
  const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.scale(px, px); g.translate(0, -STREET_TOP);
  const skyline = -850, edge = roofEdge(width), door = streetDoorX(width);
  // Plain noon sky: no sun, clouds or moving parallax.
  g.fillStyle = '#9db6bb'; g.fillRect(0, STREET_TOP, width, skyline - STREET_TOP);
  g.fillStyle = '#4c4b43'; g.fillRect(0, skyline, width, ground - skyline);
  const image = streetBackdrop();
  if (image?.complete && image.naturalWidth && image.naturalHeight) {
    const sy = Math.floor(image.naturalHeight * .165), sh = Math.floor(image.naturalHeight * .79);
    g.drawImage(image, 0, sy, image.naturalWidth, sh, 0, skyline, width, ground - skyline);
    g.fillStyle = 'rgba(15,21,19,.22)'; g.fillRect(0, skyline, width, ground - skyline);
  } else {
    bricks(g, 0, skyline, width, ground - skyline, 55, 22, 'rgba(19,21,18,.28)');
    for (let y = skyline + 55; y < ground - 130; y += 235)
      for (let x = 95; x < width; x += 170) windowOnWall(g, x, y, 53, 93);
  }
  // Foreground building is a distinct, usable silhouette, not part of the
  // remote wall. All texture is deterministic and cached, never flickering.
  const wall = g.createLinearGradient(edge, 0, width, 0);
  wall.addColorStop(0, '#354a3e'); wall.addColorStop(.48, '#31453a'); wall.addColorStop(1, '#283c33');
  g.fillStyle = wall; g.fillRect(edge, STREET_ROOF, width - edge, ground - STREET_ROOF);
  bricks(g, edge, STREET_ROOF + 20, width - edge, ground - STREET_ROOF - 20, 64, 25, 'rgba(9,21,16,.16)');
  for (let i = 0; i < 240; i++) {
    const x = edge + hash(i * 3 + 1) * (width - edge), y = STREET_ROOF + hash(i * 3 + 2) * (ground - STREET_ROOF);
    const w = 4 + hash(i * 3 + 3) * 35, h = 2 + hash(i * 7 + 9) * 8;
    g.fillStyle = i % 3 ? 'rgba(167,171,129,.10)' : 'rgba(9,21,17,.18)'; g.fillRect(x, y, w, h);
  }
  // Cracked plaster, a few exposed courses, ledges and drain pipes.
  for (let i = 0; i < 12; i++) {
    const x = edge + 25 + hash(i + 920) * Math.max(1, width - edge - 70), y = STREET_ROOF + 30 + hash(i + 520) * (ground - STREET_ROOF - 70);
    g.fillStyle = '#596252'; g.fillRect(x, y, 30, 11); g.fillStyle = '#786957'; g.fillRect(x + 3, y + 3, 11, 4); g.fillRect(x + 17, y + 6, 10, 3);
    g.fillStyle = '#24352b'; g.fillRect(x + 27, y - 8, 2, 18); g.fillRect(x + 27, y + 9, 7, 2);
  }
  for (const y of [-385, -115, 158]) {
    g.fillStyle = '#1c2d25'; g.fillRect(edge, y, width - edge, 9);
    g.fillStyle = '#697365'; g.fillRect(edge, y, width - edge, 3);
  }
  const cols = [edge + 78, edge + 210, edge + 342].filter(x => x + 60 < width - 28);
  for (const y of [-530, -270, -2, 235]) for (const x of cols) {
    if (y > 150 && Math.abs(x + 30 - door) < 95) continue;
    windowOnWall(g, x, y, 61, y > 150 ? 115 : 125);
  }
  g.fillStyle = '#1c2924'; g.fillRect(width - 38, STREET_ROOF + 4, 12, ground - STREET_ROOF - 4);
  g.fillStyle = '#718072'; g.fillRect(width - 35, STREET_ROOF + 4, 3, ground - STREET_ROOF - 4);
  for (let y = STREET_ROOF + 40; y < ground; y += 110) { g.fillStyle = '#171e1a'; g.fillRect(width - 40, y, 16, 5); }
  // A small rooftop access house makes the upper doorway physically legible.
  g.fillStyle = '#26362e'; g.fillRect(width - 258, STREET_ROOF - 235, 258, 235);
  g.fillStyle = '#45574a'; g.fillRect(width - 250, STREET_ROOF - 229, 250, 222);
  bricks(g, width - 250, STREET_ROOF - 229, 250, 222, 60, 25, 'rgba(16,28,21,.18)');
  g.fillStyle = '#1a2922'; g.fillRect(width - 267, STREET_ROOF - 240, 267, 12);
  g.fillStyle = '#778071'; g.fillRect(width - 263, STREET_ROOF - 240, 263, 3);
  // Parapet, roof flashing, and the edge that is actually solid for physics.
  g.fillStyle = '#1b2822'; g.fillRect(edge - 5, STREET_ROOF - 10, width - edge + 5, 25);
  g.fillStyle = '#869083'; g.fillRect(edge - 5, STREET_ROOF - 10, width - edge + 5, 4);
  g.fillStyle = '#526257'; g.fillRect(edge, STREET_ROOF - 5, width - edge, 6);
  g.fillStyle = '#26372e'; g.fillRect(edge + 88, STREET_ROOF - 42, 62, 32);
  g.fillStyle = '#758171'; g.fillRect(edge + 91, STREET_ROOF - 46, 56, 5);
  for (let i = 0; i < 4; i++) { g.fillStyle = '#1d2c24'; g.fillRect(edge + 96 + i * 12, STREET_ROOF - 37, 5, 22); }
  fireEscape(g, width);
  // Asphalt forecourt: restrained texture, cracks and repairs rather than a
  // shiny interior floor. The real ground remains at the same y as the arena.
  g.fillStyle = '#515452'; g.fillRect(0, ground - 18, width, height - ground + 18);
  g.fillStyle = '#777974'; g.fillRect(0, ground - 18, width, 3);
  g.fillStyle = '#3b403e'; g.fillRect(0, ground - 14, width, 5);
  for (let i = 0; i < 180; i++) {
    const x = hash(i * 4 + 44) * width, y = ground - 8 + hash(i * 4 + 45) * (height - ground + 8);
    g.fillStyle = i % 3 ? 'rgba(25,29,28,.25)' : 'rgba(191,192,178,.16)';
    g.fillRect(x, y, 2 + hash(i + 33) * 8, 1 + hash(i + 87) * 2);
  }
  for (let i = 0; i < 9; i++) {
    const x = hash(i + 345) * width, y = ground + 7 + hash(i + 735) * 48;
    g.strokeStyle = 'rgba(24,28,27,.52)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, y);
    g.lineTo(x + 16, y - 5); g.lineTo(x + 24, y - 3); g.lineTo(x + 38, y - 9); g.stroke();
  }
  // Three actual-looking steps in front of the lower threshold.
  for (let i = 0; i < 3; i++) {
    const x = door - 52 - i * 9, y = ground - 42 + i * 12;
    g.fillStyle = '#373c37'; g.fillRect(x, y, 104 + i * 18, 14);
    g.fillStyle = '#9b9b89'; g.fillRect(x, y, 104 + i * 18, 3);
    g.fillStyle = '#62675e'; g.fillRect(x + 2, y + 3, 100 + i * 18, 8);
  }
  // Left brick perimeter with capstones; it is the same boundary as minX.
  g.fillStyle = '#42342f'; g.fillRect(0, ground - 278, 61, 278);
  bricks(g, 0, ground - 278, 61, 278, 30, 15, 'rgba(24,21,19,.53)');
  for (let row = 0; row < 17; row++) for (let col = 0; col < 2; col++) {
    if (hash(row * 9 + col + 64) < .4) { g.fillStyle = 'rgba(190,132,99,.17)'; g.fillRect(col * 30 + 3, ground - 267 + row * 15, 20, 7); }
  }
  g.fillStyle = '#1e2521'; g.fillRect(0, ground - 286, 68, 9);
  g.fillStyle = '#a5a294'; g.fillRect(0, ground - 286, 68, 3);
  return c;
}

// An open doorway changes width in a single frame, without an opening tween.
// Its threshold is the same floor y used by the transfer, on either side.
export function drawDoor(g, x, floor, open, outside = false, roof = false) {
  const width = open ? 102 : 64, height = roof ? 218 : 220, left = x - width / 2, top = floor - height;
  g.save(); g.imageSmoothingEnabled = false;
  g.fillStyle = outside ? '#192820' : '#090a0d'; g.fillRect(left - 7, top - 8, width + 14, height + 9);
  g.fillStyle = outside ? '#7c8270' : '#49474a'; g.fillRect(left - 7, top - 8, width + 14, 5);
  g.fillStyle = outside ? '#535f50' : '#29292e'; g.fillRect(left - 7, top - 3, 5, height + 3); g.fillRect(left + width + 2, top - 3, 5, height + 3);
  if (open) {
    g.fillStyle = '#080c0b'; g.fillRect(left, top, width, height);
    g.fillStyle = '#303c32'; g.fillRect(left + width - 20, top + 3, 17, height - 5);
    g.fillStyle = '#657063'; g.fillRect(left + width - 18, top + 7, 2, height - 14);
    g.fillStyle = '#a89f78'; g.fillRect(left + width - 16, floor - 101, 4, 4);
  } else {
    g.fillStyle = outside ? '#34463a' : '#16161b'; g.fillRect(left, top, width, height);
    g.fillStyle = outside ? '#465748' : '#242328'; g.fillRect(left + 4, top + 4, width - 8, height - 8);
    g.fillStyle = outside ? '#293b30' : '#111216';
    g.fillRect(left + 8, top + 12, width - 16, 64); g.fillRect(left + 8, top + 91, width - 16, 108);
    g.fillStyle = outside ? '#77796a' : '#615c58'; g.fillRect(left + width - 14, floor - 101, 5, 5);
  }
  g.fillStyle = outside ? '#a3a193' : '#504b4b'; g.fillRect(left - 10, floor - 3, width + 20, 5);
  g.restore();
}
