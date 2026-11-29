// @ts-nocheck
// Saul's inflatable is a deformable world object, not a sprite swap. Its
// silhouette continuously interpolates from the very same ball to the statue.
const TAU = Math.PI * 2;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

export const LIBERTY_RELEASE = .34;
export const LIBERTY_THROW_DURATION = .78;
export const LIBERTY_INFLATE = .82;
export const LIBERTY_DEFLATE = 1.15;
export const LIBERTY_VANISH = .32;
export const LIBERTY_COOLDOWN = 16;
export const LIBERTY_RADIUS = 122;
const BALL_R = 11, GRAVITY = 1350, ART_SCALE = .88;

// As with the fighters' heads, this is the actual transparent local portrait,
// loaded once and attached to the moving neck. Never rasterize it per frame.
const statueHead = typeof Image === 'undefined' ? null : new Image();
if (statueHead) { statueHead.decoding = 'async'; statueHead.src = '/faces/statue.png'; }

export function launchLiberty(game, owner, hand) {
  if (!hand || !Number.isFinite(hand.x) || !Number.isFinite(hand.y)) return null;
  const statue = {
    owner, dir: owner.dir, floor: owner.gy,
    x: hand.x, y: hand.y, vx: owner.dir * 205, vy: -80,
    angle: 0, spin: owner.dir * 5, bounces: 0,
    phase: 'ball', phaseTime: 0, age: 0,
    duration: 5 + owner.ambientRandom() * 2,
    bend: 0, bendV: 0, compression: 0, compressionV: 0,
    hitAt: new Map(),
  };
  game.liberties.push(statue);
  return statue;
}

function advanceBall(s, dt, width) {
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

export function libertyGrowth(s) {
  if (s.phase === 'inflate') return smooth(s.phaseTime / LIBERTY_INFLATE);
  if (s.phase === 'active') return 1;
  if (s.phase === 'deflate') return 1 - smooth(s.phaseTime / LIBERTY_DEFLATE);
  return 0;
}

function advancePhases(game, s, dt) {
  s.phaseTime += dt;
  if (s.phase === 'inflate' && s.phaseTime >= LIBERTY_INFLATE) {
    s.phaseTime -= LIBERTY_INFLATE; s.phase = 'active';
    // Cooldown starts only after the last part of the statue is inflated.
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

// Neighbour pressure bends the flexible upper bodies away from one another;
// their bases remain absolutely fixed. Springs make both contact and release
// continuous, including when a neighbour finishes deflating.
function updateSoftBodies(statues, dt) {
  const steps = Math.max(1, Math.ceil(dt / (1 / 120))), h = dt / steps;
  for (let step = 0; step < steps; step++) {
    for (const s of statues) {
      if (s.phase === 'ball' || s.phase === 'done') continue;
      const amount = libertyGrowth(s);
      let pressure = 0, sideways = 0;
      for (const other of statues) {
        if (other === s || other.phase === 'ball' || other.phase === 'done' || Math.abs(other.floor - s.floor) > 30) continue;
        // The artwork is narrower at shoulder height than the generous
        // fighter-repulsion radius. Neighbouring inflatables only press when
        // their soft arms and torsos actually get close, not across a gap.
        const reach = LIBERTY_RADIUS * .64 * (amount + libertyGrowth(other));
        if (reach < 1) continue;
        const dx = s.x - other.x;
        const overlap = clamp((reach - Math.abs(dx)) / reach, 0, 1);
        pressure += overlap;
        // Identical launch positions still have a stable, opposite direction.
        const side = Math.sign(dx) || (statues.indexOf(s) < statues.indexOf(other) ? -1 : 1);
        sideways += side * overlap;
      }
      const wind = Math.sin(s.age * 1.65 + s.x * .009) * .045;
      const desiredBend = clamp(wind + sideways * .28, -.31, .31);
      const desiredCompression = clamp(pressure * .32, 0, .24);
      s.bendV = (s.bendV || 0) + (desiredBend - (s.bend || 0)) * 28 * h;
      s.bendV *= Math.exp(-6.8 * h);
      s.bend = clamp((s.bend || 0) + s.bendV * h, -.36, .36);
      s.compressionV = (s.compressionV || 0) + (desiredCompression - (s.compression || 0)) * 38 * h;
      s.compressionV *= Math.exp(-8 * h);
      s.compression = clamp((s.compression || 0) + s.compressionV * h, 0, .27);
    }
  }
}

function repelAll(game, statues, previous) {
  // Merge overlapping intervals before resolving a fighter. Otherwise two
  // adjacent statues alternately push the same fighter into each other.
  for (const f of game.fighters) {
    if (f.skin === 'saul' || f.hp <= 0 || !f.visible || !f.rig) continue;
    const intervals = [];
    for (const s of statues) {
      const amount = libertyGrowth(s);
      if (amount < .12 || Math.abs(f.gy - s.floor) > 30 || f.y > 270 * amount + 20) continue;
      const radius = 14 + (LIBERTY_RADIUS - 14) * amount;
      intervals.push({ left: s.x - radius, right: s.x + radius, members: [s] });
    }
    intervals.sort((a, b) => a.left - b.left);
    const merged = [];
    for (const interval of intervals) {
      const last = merged[merged.length - 1];
      if (last && interval.left <= last.right) {
        last.right = Math.max(last.right, interval.right); last.members.push(...interval.members);
      } else merged.push(interval);
    }
    const prior = previous?.get(f);
    const oldX = prior && Math.abs(prior.floor - f.gy) < 30 ? prior.x : f.x;
    const interval = merged.find(i => (f.x > i.left && f.x < i.right) ||
      (oldX <= i.left && f.x >= i.right) || (oldX >= i.right && f.x <= i.left));
    if (!interval) continue;
    let side = oldX <= interval.left ? -1 : oldX >= interval.right ? 1 :
      (oldX - interval.left <= interval.right - oldX ? -1 : 1);
    // Prefer an available escape when an overlap reaches a wall.
    if (side < 0 && interval.left < f.minX && interval.right <= f.maxX) side = 1;
    if (side > 0 && interval.right > f.maxX && interval.left >= f.minX) side = -1;
    const corrected = clamp(side < 0 ? interval.left : interval.right, f.minX, f.maxX);
    const shift = corrected - f.x;
    const s = interval.members.reduce((a, b) => Math.abs(a.x - oldX) <= Math.abs(b.x - oldX) ? a : b);
    if (f.state === 'ragdoll' && f.rag) {
      for (const point of Object.values(f.rag.p)) { point.x += shift; point.px += shift; }
      f.x = corrected; f.buildRig(0); continue;
    }
    f.x = corrected;
    if (f.chair?.attached) f.updateWheelchair(0);
    f.buildRig(0);
    if (f.state !== 'spawn' && (s.hitAt.get(f.id) || 0) <= s.age) {
      s.hitAt.set(f.id, s.age + 1.2); f.receiveLibertyHit(s, side);
    } else if (f.vx * side < 0) f.vx = 0;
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
  }
  updateSoftBodies(game.liberties, dt);
  repelAll(game, game.liberties, previous);
  game.liberties = game.liberties.filter(s => s.phase !== 'done');
}

// This is also the exact, initial material of the morph silhouette.
function flagMaterial(g, angle) {
  g.save(); g.rotate(angle || 0);
  g.fillStyle = '#edece2'; g.fillRect(-22, -22, 44, 44);
  g.fillStyle = '#b32730';
  for (let y = -21; y < 22; y += 6) g.fillRect(-22, y, 44, 3);
  g.fillStyle = '#324f83'; g.fillRect(-22, -22, 22, 22);
  g.fillStyle = '#f1eee0';
  for (const [sx, sy] of [[-8,-8],[-4,-8],[-6,-5],[-9,-2],[-3,-2]]) g.fillRect(sx, sy, 2, 2);
  g.restore();
}
export function drawLibertyBall(g, x, y, angle = 0) {
  g.save(); g.translate(x, y);
  g.fillStyle = '#436367'; g.beginPath(); g.arc(0, 0, BALL_R + 1, 0, TAU); g.fill();
  g.save(); g.beginPath(); g.arc(0, 0, BALL_R - .5, 0, TAU); g.clip();
  flagMaterial(g, angle); g.restore();
  g.fillStyle = 'rgba(255,255,255,.28)'; g.fillRect(-6, -8, 5, 2);
  g.restore();
}

// Ordered perimeter: the same points start on the little ball and travel to
// their final positions together. Concavities at the armpits and waist emerge
// naturally; there is never a second whole-statue image drawn over the ball.
const OUTLINE = [
  [-68,0],[-68,-25],[-50,-30],[-47,-42],[-48,-72],[-47,-112],[-45,-151],
  [-50,-165],[-62,-172],[-72,-184],[-78,-199],[-83,-219],[-86,-240],[-87,-262],
  [-88,-292],[-91,-301],[-91,-312],[-87,-319],[-87,-335],[-90,-339],[-88,-347],
  [-82,-357],[-76,-348],[-74,-340],[-77,-335],[-77,-319],[-73,-313],[-73,-303],
  [-76,-295],[-75,-267],[-72,-245],[-67,-229],[-58,-219],[-45,-210],[-32,-206],
  [-28,-229],[-26,-249],[-16,-260],[0,-264],[16,-260],[26,-249],[28,-229],
  [32,-210],[42,-204],[55,-204],[66,-198],[75,-187],[82,-176],[81,-163],
  [75,-152],[64,-147],[53,-150],[45,-159],[45,-151],[47,-112],[48,-72],
  [47,-42],[50,-30],[68,-25],[68,0]
];
function warpedPoint(x, y, s) {
  const height = Math.max(0, -y - 30);
  const bend = s.bend || 0, compression = s.compression || 0;
  const arm = clamp((Math.abs(x) - 48) / 85, 0, 1);
  return {
    x: x * (1 - compression * clamp(height / 150, 0, 1)) + bend * height,
    y: y + arm * Math.sin((s.age || 0) * 2.2 + (x < 0 ? 0 : 1.8)) * 3.5,
  };
}
function morphPoints(s, amount) {
  return OUTLINE.map(([x, y], i) => {
    // Trace the whole resting ball from its bottom back to its bottom. Those
    // coincident points spread into the two corners of the planted base, so
    // switching from the rolling ball never cuts off its lower quarter.
    const a = (90 + 360 * i / (OUTLINE.length - 1)) * Math.PI / 180;
    const end = warpedPoint(x, y, s);
    return [lerp(Math.cos(a) * BALL_R, end.x * ART_SCALE, amount),
      lerp(-BALL_R + Math.sin(a) * BALL_R, end.y * ART_SCALE, amount)];
  });
}
function silhouette(g, points) {
  const last = points[points.length - 1], first = points[0];
  g.beginPath(); g.moveTo((last[0] + first[0]) / 2, (last[1] + first[1]) / 2);
  for (let i = 0; i < points.length; i++) {
    const p = points[i], n = points[(i + 1) % points.length];
    g.quadraticCurveTo(p[0], p[1], (p[0] + n[0]) / 2, (p[1] + n[1]) / 2);
  }
  g.closePath();
}
function line(g, color, width, points) {
  g.strokeStyle = color; g.lineWidth = width; g.lineCap = 'round'; g.lineJoin = 'round';
  g.beginPath(); g.moveTo(points[0], points[1]);
  for (let i = 2; i < points.length; i += 2) g.lineTo(points[i], points[i + 1]);
  g.stroke();
}
function paintedBase(g) {
  g.fillStyle = '#513a3a'; g.fillRect(-68,-26,136,26);
  for (let i = 0; i < 8; i++) {
    g.fillStyle = i % 2 ? '#eee9df' : '#a92331'; g.fillRect(-64+i*16,-24,16,22);
    g.fillStyle = i % 2 ? '#c7c9c1' : '#701f29'; g.fillRect(-64+i*16,-6,16,4);
  }
  g.fillStyle = '#f3eee2'; g.fillRect(-64,-26,128,3);
  g.fillStyle = '#427c78'; g.fillRect(-51,-40,102,14);
  g.fillStyle = '#8bcabe'; g.fillRect(-48,-41,96,10);
  g.fillStyle = '#bee0d3'; g.fillRect(-45,-40,89,3);
  g.fillStyle = '#54968f'; g.fillRect(-48,-30,96,4);
}
function paintTorchArm(g, s) {
  // One raised arm, torch and hand share a shoulder pivot, with a little
  // independent fabric lag as the inflatable sways.
  const wave=Math.sin((s.age||0)*2.2);
  g.save();g.translate(-42,-190);g.rotate(wave*.028);g.translate(42,190);
  // Pale arm continues into the inflated green sleeve.
  g.fillStyle='#87aaa1';
  g.beginPath();g.moveTo(-83,-230);g.quadraticCurveTo(-88,-254,-88,-296);
  g.quadraticCurveTo(-90,-304,-84,-307);g.quadraticCurveTo(-76,-310,-75,-300);
  g.quadraticCurveTo(-77,-262,-68,-236);g.closePath();g.fill();
  g.fillStyle='#c5d8cc';
  g.beginPath();g.moveTo(-80,-231);g.quadraticCurveTo(-85,-257,-85,-297);
  g.quadraticCurveTo(-84,-304,-80,-304);g.quadraticCurveTo(-76,-304,-77,-297);
  g.quadraticCurveTo(-77,-261,-69,-238);g.closePath();g.fill();
  line(g,'#e0e8dc',2,[-82,-292,-81,-264,-78,-243]);
  g.fillStyle='#579b94';
  g.beginPath();g.moveTo(-39,-201);g.quadraticCurveTo(-56,-205,-65,-225);
  g.lineTo(-70,-238);g.quadraticCurveTo(-78,-241,-85,-228);
  g.quadraticCurveTo(-79,-192,-64,-177);g.quadraticCurveTo(-53,-168,-42,-170);g.closePath();g.fill();
  g.fillStyle='#78bfb3';
  g.beginPath();g.moveTo(-39,-202);g.quadraticCurveTo(-54,-208,-62,-224);
  g.lineTo(-70,-236);g.quadraticCurveTo(-75,-238,-81,-229);
  g.quadraticCurveTo(-76,-200,-63,-184);g.quadraticCurveTo(-51,-175,-43,-177);g.closePath();g.fill();
  g.fillStyle='#a6d9cd';
  g.beginPath();g.moveTo(-67,-229);g.quadraticCurveTo(-75,-230,-81,-221);g.lineTo(-79,-215);
  g.quadraticCurveTo(-72,-224,-65,-223);g.closePath();g.fill();
  line(g,'#4d918b',2,[-75,-212,-68,-206,-61,-204]);
  line(g,'#acdcd0',2,[-69,-200,-61,-195,-55,-194]);
  line(g,'#4d918b',2,[-61,-184,-54,-182,-48,-184]);
  // The torch shaft runs through the gripping hand and is topped by a
  // red-and-white cup and a small red flame, like the reference statue.
  g.fillStyle='#568f88';g.fillRect(-85,-339,7,29);
  g.fillStyle='#b6d9cb';g.fillRect(-83,-337,2,24);
  g.fillStyle='#e4e6db';g.fillRect(-90,-343,16,8);
  g.fillStyle='#ad2931';g.fillRect(-89,-342,4,6);g.fillRect(-81,-342,4,6);
  g.fillStyle='#bd3035';g.beginPath();g.moveTo(-89,-343);g.quadraticCurveTo(-91,-351,-82,-360);
  g.quadraticCurveTo(-82,-353,-75,-349);g.lineTo(-76,-343);g.closePath();g.fill();
  g.fillStyle='#eb7950';g.fillRect(-83,-351,3,7);
  g.fillStyle='#c6d8cb';g.beginPath();g.ellipse(-82,-311,10,10,-.1,0,TAU);g.fill();
  g.fillStyle='#a4beb2';g.fillRect(-88,-312,12,2);g.fillRect(-87,-307,10,2);
  g.restore();
}
function paintBookArm(g, s) {
  const wave=Math.sin((s.age||0)*2.2+1.8);
  g.save();g.translate(42,-188);g.rotate(wave*.035);g.translate(-42,188);
  g.fillStyle='#579b94';
  g.beginPath();g.moveTo(39,-203);g.quadraticCurveTo(62,-205,73,-190);
  g.quadraticCurveTo(85,-174,79,-160);g.quadraticCurveTo(71,-145,56,-150);
  g.lineTo(43,-160);g.closePath();g.fill();
  g.fillStyle='#78bfb3';
  g.beginPath();g.moveTo(39,-201);g.quadraticCurveTo(61,-201,70,-188);
  g.quadraticCurveTo(80,-174,75,-163);g.quadraticCurveTo(68,-153,56,-156);
  g.lineTo(43,-166);g.closePath();g.fill();
  line(g,'#a8ddd0',2,[49,-198,59,-194,67,-188]);
  line(g,'#4d918b',2,[56,-184,65,-177,69,-168]);
  line(g,'#a7d9cd',2,[51,-177,58,-170,64,-165]);
  // Folded forearm holds a slanted tablet against the chest.
  g.fillStyle='#94b5aa';g.beginPath();g.moveTo(64,-161);g.quadraticCurveTo(77,-162,73,-177);
  g.lineTo(67,-197);g.quadraticCurveTo(64,-205,57,-202);g.lineTo(55,-194);
  g.lineTo(60,-175);g.lineTo(55,-169);g.closePath();g.fill();
  g.fillStyle='#c8dacf';g.beginPath();g.moveTo(64,-165);g.quadraticCurveTo(72,-166,69,-176);
  g.lineTo(64,-194);g.lineTo(58,-193);g.lineTo(63,-175);g.lineTo(58,-169);g.closePath();g.fill();
  g.save();g.translate(44,-187);g.rotate(.58);
  g.fillStyle='#658e86';g.fillRect(-9,-23,19,46);
  g.fillStyle='#dbe3d6';g.fillRect(-7,-25,16,44);
  g.fillStyle='#a0b8ad';g.fillRect(-4,-16,10,2);g.fillRect(-4,-10,10,2);g.fillRect(-4,-4,10,2);g.restore();
  g.fillStyle='#d0ddd0';g.beginPath();g.ellipse(60,-201,9,8,.25,0,TAU);g.fill();
  line(g,'#91afa5',1.5,[54,-202,59,-199,64,-200]);
  g.restore();
}
function robeDetails(g, s) {
  // Layered cloth panels, seams and highlights are deformed together with the
  // outline, rather than pasted on as a second statue image.
  g.fillStyle='#d2ddd3';
  g.beginPath();g.moveTo(-44,-57);g.quadraticCurveTo(-8,-63,45,-57);g.lineTo(48,-41);g.lineTo(-48,-41);g.closePath();g.fill();
  g.fillStyle='#a6bab1';g.fillRect(-45,-48,90,5);
  g.fillStyle='#e1e9dc';g.fillRect(-38,-55,74,3);
  g.fillStyle='#659f99';
  g.beginPath();g.moveTo(-43,-190);g.quadraticCurveTo(-12,-204,0,-194);g.quadraticCurveTo(17,-202,43,-190);
  g.lineTo(45,-69);g.quadraticCurveTo(8,-54,-44,-66);g.closePath();g.fill();
  g.fillStyle='#75bbb0';
  g.beginPath();g.moveTo(-35,-191);g.quadraticCurveTo(-7,-200,8,-191);g.quadraticCurveTo(26,-197,39,-188);
  g.lineTo(39,-71);g.quadraticCurveTo(4,-60,-38,-68);g.closePath();g.fill();
  // The darker side and inner panels lend the inflated cloth volume.
  g.fillStyle='#579a94';
  g.beginPath();g.moveTo(-39,-165);g.quadraticCurveTo(-31,-144,-34,-114);g.lineTo(-39,-71);
  g.quadraticCurveTo(-30,-67,-22,-68);g.quadraticCurveTo(-28,-107,-20,-135);g.closePath();g.fill();
  g.beginPath();g.moveTo(33,-177);g.quadraticCurveTo(27,-153,32,-128);g.lineTo(39,-76);
  g.lineTo(44,-70);g.lineTo(43,-171);g.closePath();g.fill();
  g.fillStyle='#62aaa0';
  g.beginPath();g.moveTo(-41,-174);g.quadraticCurveTo(-11,-161,12,-135);
  g.quadraticCurveTo(31,-113,39,-74);g.quadraticCurveTo(3,-91,-35,-111);g.closePath();g.fill();
  // Overlapping sash, with a light rolled edge and a shadow under the fold.
  g.fillStyle='#94d1c4';
  g.beginPath();g.moveTo(-35,-190);g.quadraticCurveTo(-6,-175,24,-149);
  g.quadraticCurveTo(37,-138,41,-117);g.quadraticCurveTo(11,-148,-40,-161);g.closePath();g.fill();
  g.fillStyle='#b4dfd2';
  g.beginPath();g.moveTo(-33,-187);g.quadraticCurveTo(-5,-174,17,-154);g.lineTo(22,-148);
  g.quadraticCurveTo(-4,-168,-36,-179);g.closePath();g.fill();
  g.fillStyle='#d4e2d7';
  g.beginPath();g.moveTo(-20,-204);g.lineTo(0,-197);g.lineTo(20,-204);g.lineTo(15,-190);g.lineTo(0,-184);g.lineTo(-15,-190);g.closePath();g.fill();
  line(g,'#93c5ba',1.8,[-15,-197,0,-190,15,-197]);
  line(g,'#4d918b',2.5,[-36,-172,-12,-161,15,-139,31,-115]);
  line(g,'#b1ded0',2,[-33,-178,-9,-167,12,-151]);
  line(g,'#4f9690',2.4,[-31,-137,-25,-118,-31,-78]);
  line(g,'#a6d8ca',2,[-18,-132,-11,-107,-13,-74]);
  line(g,'#4f9690',2.2,[3,-126,15,-105,20,-77]);
  line(g,'#98d1c4',1.8,[29,-135,34,-111,36,-87]);
  line(g,'#a7d8ca',1.6,[-37,-91,-33,-82,-34,-73]);
  line(g,'#4c908b',1.5,[22,-94,27,-85,28,-76]);
  // Short stitch marks imply a soft sewn inflatable rather than a rigid slab.
  g.fillStyle='#55958f';for(let y=-155;y<-91;y+=13)g.fillRect(-42,y,2,4);
  paintTorchArm(g,s);paintBookArm(g,s);
}
function portrait(g) {
  // The crown is included in this same transparent portrait, not redrawn.
  if (statueHead?.complete && statueHead.naturalWidth) {
    g.imageSmoothingEnabled = false;
    g.drawImage(statueHead,-45,-292,90,84);
  } else {
    // Only used while the local image is loading or if it is unavailable.
    g.fillStyle='#bdcec2'; g.beginPath(); g.ellipse(0,-233,24,27,0,0,TAU); g.fill();
    g.fillStyle='#708f89'; g.fillRect(-13,-239,8,3); g.fillRect(5,-239,8,3); g.fillRect(-6,-220,12,2);
  }
}
function bendFrame(g,s) {
  const compression = s.compression || 0;
  g.translate(0,-30); g.transform(1-compression,0,-(s.bend||0),1,0,0); g.translate(0,30);
}
// Uses the same growth and bending transforms as the body, but can be painted
// on the higher-resolution head layer used for NPC portraits.
export function drawLibertyHead(g,s) {
  if (s.phase==='ball'||s.phase==='done') return;
  const amount=libertyGrowth(s);if (!(amount>0)) return;
  const fade=s.phase==='vanish'?1-smooth(s.phaseTime/LIBERTY_VANISH):1;
  g.save();g.translate(s.x,s.floor);g.globalAlpha*=fade*smooth(amount*2.2);
  g.translate(0,-BALL_R*(1-amount));g.scale(amount*ART_SCALE,amount*ART_SCALE);
  bendFrame(g,s);portrait(g);g.restore();
}

export function drawLiberty(g, s, withHead = true) {
  if (s.phase === 'ball') { drawLibertyBall(g, s.x, s.y, s.angle); return; }
  if (s.phase === 'done') return;
  const amount = libertyGrowth(s);
  const fade = s.phase === 'vanish' ? 1 - smooth(s.phaseTime / LIBERTY_VANISH) : 1;
  const points = morphPoints(s, amount);
  g.save(); g.translate(s.x, s.floor); g.globalAlpha *= fade;
  silhouette(g, points); g.fillStyle = '#72b6ac'; g.fill();
  g.strokeStyle = '#436d69'; g.lineWidth = lerp(2,2.4,amount); g.lineJoin = 'round'; g.stroke();
  g.save(); silhouette(g, points); g.clip();
  if (amount < 1) {
    g.save(); g.translate(0,-BALL_R*(1-amount));
    g.globalAlpha *= 1-smooth(amount/.72); flagMaterial(g,(s.angle||0)*(1-amount)); g.restore();
  }
  g.restore(); // only the ball's material is clipped; the crown remains whole
  if (amount > 0) {
    // Both dimensions use the same continuous growth parameter from the
    // ball's centre; no width-then-height staging or superimposed statue.
    g.save(); g.translate(0,-BALL_R*(1-amount)); g.scale(amount*ART_SCALE,amount*ART_SCALE);
    g.globalAlpha *= smooth(amount*2.2);
    paintedBase(g); // base is outside the swaying transform
    g.save();bendFrame(g,s);
    robeDetails(g,s);if(withHead)portrait(g);g.restore();g.restore();
  }
  g.restore();
}
