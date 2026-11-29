// @ts-nocheck
// Saul's inflatable is a world object, not a cinematic: the little ball is
// ballistic, the base stays planted, and its soft upper body moves in the wind.
const TAU = Math.PI * 2;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

export const LIBERTY_RELEASE = .34;
export const LIBERTY_THROW_DURATION = .78;
export const LIBERTY_INFLATE = 1.05;
export const LIBERTY_DEFLATE = 1.15;
export const LIBERTY_VANISH = .32;
export const LIBERTY_COOLDOWN = 16;
export const LIBERTY_RADIUS = 112;
const BALL_R = 11, GRAVITY = 1350, ART_SCALE = .88;

export function launchLiberty(game, owner, hand) {
  if (!hand || !Number.isFinite(hand.x) || !Number.isFinite(hand.y)) return null;
  const statue = {
    owner, dir: owner.dir, floor: owner.gy,
    x: hand.x, y: hand.y, vx: owner.dir * 205, vy: -80,
    angle: 0, spin: owner.dir * 5, bounces: 0,
    phase: 'ball', phaseTime: 0, age: 0,
    duration: 5 + owner.ambientRandom() * 2,
    hitAt: new Map(),
  };
  game.liberties.push(statue);
  return statue;
}

function advanceBall(s, dt, width) {
  // Short substeps avoid tunnelling through the floor. Each impact loses
  // energy, followed by continuous rolling friction; only imperceptibly small
  // residual velocities are snapped to rest before inflation begins.
  const steps = Math.max(1, Math.ceil(dt / (1 / 120)));
  const h = dt / steps;
  for (let i = 0; i < steps && s.phase === 'ball'; i++) {
    s.x += s.vx * h;
    s.y += s.vy * h + .5 * GRAVITY * h * h;
    s.vy += GRAVITY * h;
    s.angle += s.spin * h;
    s.vx *= Math.exp(-.35 * h); s.spin *= Math.exp(-.5 * h);
    if (s.x < 70 + BALL_R) { s.x = 70 + BALL_R; s.vx = Math.abs(s.vx) * .36; }
    if (s.x > width - 70 - BALL_R) { s.x = width - 70 - BALL_R; s.vx = -Math.abs(s.vx) * .36; }
    if (s.y + BALL_R >= s.floor) {
      s.y = s.floor - BALL_R;
      if (s.vy > 24) {
        s.vy = -s.vy * .30; s.vx *= .76; s.spin *= .72; s.bounces++;
      } else {
        s.vy = 0;
        s.vx *= Math.exp(-8 * h); s.spin *= Math.exp(-8 * h);
        if (Math.abs(s.vx) < 1.2 && Math.abs(s.spin) < .08) {
          s.vx = s.vy = s.spin = 0; s.phase = 'inflate'; s.phaseTime = 0;
        }
      }
    }
  }
}

function growth(s) {
  if (s.phase === 'inflate') return smooth(s.phaseTime / LIBERTY_INFLATE);
  if (s.phase === 'active') return 1;
  if (s.phase === 'deflate') return 1 - smooth(s.phaseTime / LIBERTY_DEFLATE);
  return 0;
}

function advancePhases(game, s, dt) {
  s.phaseTime += dt;
  if (s.phase === 'inflate' && s.phaseTime >= LIBERTY_INFLATE) {
    s.phaseTime -= LIBERTY_INFLATE; s.phase = 'active';
    // Cooldown starts when inflation completes, not when Saul starts throwing.
    if (game.fighters.includes(s.owner)) s.owner.libertyCD = LIBERTY_COOLDOWN;
  }
  if (s.phase === 'active' && s.phaseTime >= s.duration) {
    s.phaseTime -= s.duration; s.phase = 'deflate';
  }
  if (s.phase === 'deflate' && s.phaseTime >= LIBERTY_DEFLATE) {
    s.phaseTime -= LIBERTY_DEFLATE; s.phase = 'vanish';
  }
  if (s.phase === 'vanish' && s.phaseTime >= LIBERTY_VANISH) s.phase = 'done';
}

function repel(game, s, previous) {
  const amount = growth(s);
  if (amount < .12) return;
  const radius = 14 + (LIBERTY_RADIUS - 14) * amount;
  for (const f of game.fighters) {
    // Saul can run in front of his own (or another Saul's) inflatable.
    if (f.skin === 'saul' || f.hp <= 0 || !f.visible || !f.rig || Math.abs(f.gy - s.floor) > 30) continue;
    // A climber or jumper entirely above the inflatable is on the other side
    // of its actual height, not inside an infinitely tall invisible column.
    if (f.y > 235 * amount + 20) continue;
    const prior = previous?.get(f);
    const oldX = prior && Math.abs(prior.floor - s.floor) < 30 ? prior.x : f.x;
    const a = oldX - s.x, b = f.x - s.x;
    if (Math.abs(b) >= radius && a * b >= 0) continue;
    const side = Math.sign(a) || Math.sign(b) || -s.dir;
    const corrected = clamp(s.x + side * radius, f.minX, f.maxX);
    const shift = corrected - f.x;
    if (f.state === 'ragdoll' && f.rag) {
      // Do not replace an existing ragdoll with a new one; move its actual
      // joints, including previous positions, so it cannot tunnel through.
      for (const point of Object.values(f.rag.p)) { point.x += shift; point.px += shift; }
      f.x = corrected; f.buildRig(0); continue;
    }
    f.x = corrected;
    if (f.chair?.attached) f.updateWheelchair(0);
    f.buildRig(0);
    if (f.state !== 'spawn' && (s.hitAt.get(f.id) || 0) <= s.age) {
      s.hitAt.set(f.id, s.age + 1.2);
      f.receiveLibertyHit(s, side);
    } else if (f.vx * side < 0) {
      // Even during contact cooldown or spawning, the inflatable is solid.
      f.vx = 0;
    }
    if (f.chair?.attached) f.updateWheelchair(0);
    f.buildRig(0);
  }
}

export function updateLiberties(game, dt, previous) {
  if (!(dt > 0)) return;
  for (const s of game.liberties) {
    s.age += dt;
    if (s.phase === 'ball') advanceBall(s, dt, game.W);
    else advancePhases(game, s, dt);
    if (s.phase !== 'ball' && s.phase !== 'done') repel(game, s, previous);
  }
  game.liberties = game.liberties.filter(s => s.phase !== 'done');
}

// A tiny American-flag ball, clipped to a circle so it still reads while
// rolling. It is also drawn in Saul's hand during the wind-up.
export function drawLibertyBall(g, x, y, angle = 0) {
  g.save(); g.translate(x, y); g.rotate(angle);
  g.fillStyle = '#3c3a42'; g.beginPath(); g.arc(0, 0, BALL_R + 1, 0, TAU); g.fill();
  g.save(); g.beginPath(); g.arc(0, 0, BALL_R - 1, 0, TAU); g.clip();
  g.fillStyle = '#edece2'; g.fillRect(-BALL_R, -BALL_R, BALL_R * 2, BALL_R * 2);
  g.fillStyle = '#b32730';
  for (let y = -10; y < 11; y += 6) g.fillRect(-11, y, 22, 3);
  g.fillStyle = '#324f83'; g.fillRect(-11, -11, 11, 11);
  g.fillStyle = '#f1eee0';
  for (const [sx, sy] of [[-8,-8],[-4,-8],[-6,-5],[-9,-2],[-3,-2]]) g.fillRect(sx, sy, 2, 2);
  g.restore();
  g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(-6, -8, 5, 2);
  g.restore();
}

function shape(g, color, draw, outline = '#436367', lineWidth = 3) {
  g.beginPath(); draw(); g.closePath(); g.fillStyle = color; g.fill();
  if (outline) { g.strokeStyle = outline; g.lineWidth = lineWidth; g.lineJoin = 'round'; g.stroke(); }
}
function detail(g, color, width, points) {
  g.strokeStyle = color; g.lineWidth = width; g.lineCap = 'round'; g.lineJoin = 'round';
  g.beginPath(); g.moveTo(points[0], points[1]);
  for (let i = 2; i < points.length; i += 2) g.lineTo(points[i], points[i + 1]);
  g.stroke();
}
function base(g) {
  // This entire base is outside every swaying transform.
  g.fillStyle = '#242028'; g.beginPath(); g.ellipse(0, 1, 75, 9, 0, 0, TAU); g.fill();
  g.fillStyle = '#533b3a'; g.fillRect(-68, -27, 136, 27);
  for (let i = 0; i < 8; i++) {
    g.fillStyle = i % 2 ? '#eee8dc' : '#a4222e'; g.fillRect(-64 + i * 16, -25, 16, 22);
    g.fillStyle = i % 2 ? '#c4c7c1' : '#6d1b27'; g.fillRect(-64 + i * 16, -6, 16, 3);
  }
  g.fillStyle = '#f5eee2'; g.fillRect(-64, -26, 128, 3);
  g.fillStyle = '#426b69'; g.fillRect(-52, -38, 104, 13);
  g.fillStyle = '#71b9ae'; g.fillRect(-48, -40, 96, 11);
  g.fillStyle = '#9fd3c8'; g.fillRect(-45, -40, 88, 3);
  g.fillStyle = '#54968f'; g.fillRect(-48, -30, 96, 4);
  for (let x = -36; x <= 36; x += 24) { g.fillStyle = '#83c7bb'; g.fillRect(x, -36, 3, 7); }
}
function raisedArm(g, t) {
  g.save(); g.translate(-27, -121); g.rotate(-.13 + Math.sin(t * 2.25 + .2) * .18);
  // Sleeve, pale raised forearm and hand gripping the torch.
  shape(g, '#76bdb3', () => { g.moveTo(7, 7); g.quadraticCurveTo(-9, 12, -21, -3); g.lineTo(-29, -27); g.quadraticCurveTo(-22, -34, -10, -30); g.lineTo(0, -14); g.lineTo(12, -10); });
  detail(g, '#579b96', 2, [-20,-17,-10,-9,0,-6]);
  shape(g, '#cbd7ce', () => { g.moveTo(-27,-27); g.quadraticCurveTo(-31,-44,-27,-75); g.quadraticCurveTo(-26,-82,-17,-82); g.lineTo(-12,-74); g.lineTo(-11,-37); g.lineTo(-10,-29); });
  g.fillStyle = '#a2b7af'; g.fillRect(-26, -67, 3, 27);
  shape(g, '#dce3d7', () => { g.moveTo(-27,-76); g.quadraticCurveTo(-29,-91,-20,-92); g.quadraticCurveTo(-10,-94,-9,-83); g.lineTo(-11,-72); g.lineTo(-24,-71); }, '#6e8985', 2);
  // Torch handle, white collar and red flame/crown.
  g.fillStyle = '#568f88'; g.fillRect(-22, -101, 8, 23);
  g.fillStyle = '#bde0d3'; g.fillRect(-20, -99, 3, 18);
  g.fillStyle = '#677c77'; g.fillRect(-25, -106, 14, 8);
  g.fillStyle = '#e5e5d7'; g.fillRect(-25, -110, 14, 8);
  g.fillStyle = '#bb2833'; g.fillRect(-23, -109, 3, 6); g.fillRect(-17, -109, 3, 6);
  shape(g, '#b7242d', () => { g.moveTo(-23,-110); g.quadraticCurveTo(-24,-119,-16,-126); g.quadraticCurveTo(-17,-120,-11,-117); g.lineTo(-13,-110); }, '#743039', 2);
  g.fillStyle = '#ed6e47'; g.fillRect(-19, -118, 4, 6);
  g.restore();
}
function tabletArm(g, t) {
  g.save(); g.translate(27, -120); g.rotate(.05 + Math.sin(t * 2.05 + 1.5) * .25);
  shape(g, '#68b4aa', () => { g.moveTo(-7,-8); g.quadraticCurveTo(16,-14,28,2); g.quadraticCurveTo(44,22,31,34); g.quadraticCurveTo(17,42,3,24); g.lineTo(-9,12); });
  detail(g, '#4d9790', 2, [8,7,19,22,29,26]);
  detail(g, '#a4dad0', 2, [16,0,25,7,29,14]);
  // Book/tablet and the little hand remain attached to the moving arm.
  g.save(); g.translate(30, 0); g.rotate(-.35);
  g.fillStyle = '#6a817b'; g.fillRect(-5, -20, 17, 35);
  g.fillStyle = '#d5ddd0'; g.fillRect(-3, -22, 15, 34);
  g.fillStyle = '#f1eee0'; g.fillRect(0, -20, 9, 29);
  g.fillStyle = '#bac7bc'; g.fillRect(2, -12, 5, 2); g.fillRect(2, -7, 5, 2);
  g.restore();
  shape(g, '#d6dfd2', () => { g.moveTo(24,-5); g.quadraticCurveTo(28,-14,37,-11); g.quadraticCurveTo(45,-9,43,-1); g.quadraticCurveTo(42,6,34,6); g.lineTo(27,4); }, '#6d8c86', 2);
  g.restore();
}
function statueBody(g, t) {
  g.save(); g.translate(0, -39);
  // The body bends around the fixed root while both arms have independent,
  // continuous wind motion. The modest bend keeps the face front-facing.
  const gust = Math.sin(t * 1.65);
  g.rotate(gust * .055 + Math.sin(t * 2.6 + .6) * .018);
  // Very slight squash/stretch makes the cloth read as soft vinyl rather
  // than a rigid sign, without disturbing the independently drawn base.
  g.scale(1 + gust * .018, 1 - gust * .009);
  raisedArm(g, t); tabletArm(g, t);
  shape(g, '#cdd9cf', () => { g.moveTo(-35,0); g.quadraticCurveTo(-40,-48,-33,-91); g.quadraticCurveTo(-33,-123,-22,-135); g.lineTo(22,-135); g.quadraticCurveTo(37,-121,36,-91); g.quadraticCurveTo(40,-44,36,0); });
  g.fillStyle = '#b0c5bb'; g.fillRect(-33, -22, 68, 22);
  shape(g, '#6db9ae', () => { g.moveTo(-25,-134); g.quadraticCurveTo(-6,-124,7,-125); g.quadraticCurveTo(19,-126,27,-135); g.lineTo(35,-113); g.quadraticCurveTo(37,-78,34,-29); g.quadraticCurveTo(14,-11,-29,-12); g.lineTo(-35,-44); g.lineTo(-35,-110); }, '#4a8d87', 3);
  // Soft, asymmetrical fabric folds help sell the inflated robe.
  shape(g, '#83c8bc', () => { g.moveTo(-30,-124); g.quadraticCurveTo(-14,-108,24,-95); g.lineTo(27,-79); g.quadraticCurveTo(-2,-88,-33,-108); }, null);
  detail(g, '#539c94', 3, [-32,-106,-12,-91,25,-78]);
  detail(g, '#95d4c8', 2, [-30,-94,-8,-80,25,-68]);
  detail(g, '#559c94', 3, [-31,-80,-7,-65,20,-57]);
  detail(g, '#559c94', 2, [-29,-65,-22,-38,-24,-21]);
  detail(g, '#9bd8ca', 2, [-14,-60,-10,-34,-14,-19]);
  detail(g, '#4b918b', 2, [20,-53,10,-33,9,-18]);
  // Neck and a simple front-facing face, with crown band and seven spikes.
  g.fillStyle = '#a9bdb5'; g.fillRect(-9, -142, 18, 11);
  shape(g, '#d7dfd3', () => { g.moveTo(-17,-169); g.quadraticCurveTo(-19,-180,0,-181); g.quadraticCurveTo(19,-180,17,-169); g.lineTo(16,-151); g.quadraticCurveTo(0,-139,-16,-151); }, '#77928b', 2);
  g.fillStyle = '#a7bdb3'; g.fillRect(-15,-168,3,15); g.fillRect(12,-168,3,15);
  g.fillStyle = '#5b7470'; g.fillRect(-10,-166,5,3); g.fillRect(5,-166,5,3);
  g.fillStyle = '#f0f0e4'; g.fillRect(-9,-166,2,1); g.fillRect(6,-166,2,1);
  g.fillStyle = '#93aaa1'; g.fillRect(-1,-163,2,8);
  g.fillStyle = '#926f6a'; g.fillRect(-5,-151,10,2);
  shape(g, '#e2e6da', () => {
    g.moveTo(-24,-174); g.lineTo(-32,-190); g.lineTo(-22,-181); g.lineTo(-23,-198);
    g.lineTo(-15,-183); g.lineTo(-13,-203); g.lineTo(-7,-184); g.lineTo(0,-206);
    g.lineTo(7,-184); g.lineTo(13,-203); g.lineTo(15,-183); g.lineTo(23,-198);
    g.lineTo(22,-181); g.lineTo(32,-190); g.lineTo(24,-174);
  }, '#79938d', 2);
  g.fillStyle = '#e7e6d9'; g.fillRect(-18,-179,36,7);
  g.fillStyle = '#ad2934';
  for (const x of [-14,-7,0,7,14]) g.fillRect(x-2,-178,4,4);
  g.restore();
}

export function drawLiberty(g, s) {
  if (s.phase === 'ball') { drawLibertyBall(g, s.x, s.y, s.angle); return; }
  if (s.phase === 'done') return;
  const grow = growth(s);
  g.save(); g.translate(s.x, s.floor);
  if (s.phase === 'inflate') {
    // The ball and the emerging shape overlap briefly instead of popping.
    const ballAlpha = 1 - smooth(s.phaseTime / (LIBERTY_INFLATE * .45));
    if (ballAlpha > 0) { g.save(); g.globalAlpha *= ballAlpha; drawLibertyBall(g, 0, -BALL_R, s.angle); g.restore(); }
    const scale = .045 + .955 * grow; g.scale(scale, scale);
  } else if (s.phase === 'deflate') {
    // Collapse downwards like soft vinyl; the centre of the base never moves.
    const collapse = 1 - grow; g.scale(1 - .35 * collapse, .055 + .945 * grow);
  } else if (s.phase === 'vanish') {
    const fade = 1 - smooth(s.phaseTime / LIBERTY_VANISH);
    g.globalAlpha *= fade; g.scale(.65 * (.7 + .3 * fade), .055 * fade);
  }
  g.scale(ART_SCALE, ART_SCALE);
  base(g); statueBody(g, s.age);
  g.restore();
}
