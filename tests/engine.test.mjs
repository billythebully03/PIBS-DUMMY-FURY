import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { after, afterEach, beforeEach, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

// Exercise the actual game engine without requiring a browser or exposing its
// internal classes in the production bundle. Canvas methods are instrumented so
// rendering exceptions and important draw calls remain observable.
function makeCanvas(width = 960, height = 540) {
  const canvas = { width, height, style: {} };
  const stats = { drawImage: 0, fillRect: 0, rect: 0, fill: 0, stroke: 0, arc: 0, ellipse: 0, clip: 0, readPixels: 0, writePixels: 0, colors: new Set(), composites: new Set(), texts: [] };
  let fillStyle = '#000';
  let strokeStyle = '#000';
  let composite = 'source-over';
  const ctx = {
    canvas, stats,
    get fillStyle() { return fillStyle; },
    set fillStyle(value) { fillStyle = value; stats.colors.add(value); },
    get strokeStyle() { return strokeStyle; },
    set strokeStyle(value) { strokeStyle = value; stats.colors.add(value); },
    get globalCompositeOperation() { return composite; },
    set globalCompositeOperation(value) { composite = value; stats.composites.add(value); },
    save() {}, restore() {}, setTransform() {}, transform() {}, translate() {},
    rotate() {}, scale() {}, clearRect() {}, beginPath() {}, closePath() {}, rect() { stats.rect++; }, clip() { stats.clip++; },
    moveTo() {}, lineTo() {}, quadraticCurveTo() {}, bezierCurveTo() {},
    ellipse() { stats.ellipse++; }, fill() { stats.fill++; }, fillText(text, x, y) { stats.texts.push({ text, x, y, color: fillStyle, font: this.font }); },
    strokeText() {}, setLineDash() {},
    fillRect() { stats.fillRect++; }, strokeRect() { stats.stroke++; },
    stroke() { stats.stroke++; }, arc() { stats.arc++; },
    drawImage() { stats.drawImage++; },
    getImageData(x, y, w, h) { stats.readPixels++; return { data: new Uint8ClampedArray(w * h * 4), width: w, height: h }; },
    putImageData() { stats.writePixels++; },
    createLinearGradient() { return { addColorStop() {} }; },
    createRadialGradient() { return { addColorStop() {} }; },
  };
  canvas.getContext = () => ctx;
  return canvas;
}

const gameCanvas = makeCanvas(), createdImages = [];
globalThis.window = globalThis;
globalThis.Image = class { constructor() { this.complete = false; this.naturalWidth = 0; createdImages.push(this); } };
globalThis.innerWidth = 1280;
globalThis.innerHeight = 720;
globalThis.devicePixelRatio = 1;
globalThis.requestAnimationFrame = () => 1;
globalThis.addEventListener = () => {};
globalThis.document = {
  createElement: (tag) => tag === 'canvas' ? makeCanvas(300, 150) : {
    style: {}, classList: { toggle() {}, add() {}, remove() {} },
    appendChild() {}, querySelector: () => ({ style: {} }), addEventListener() {},
  },
  querySelector: (selector) => selector === '#gameCv' ? gameCanvas : null,
  getElementById: () => null,
};

const source = await readFile(new URL('../src/game/engine.ts', import.meta.url), 'utf8');
// Bundle the small audience/blood modules with the real engine while keeping
// the test-only exports out of the production entry point.
const { outputFiles } = await build({
  stdin: {
    contents: `${source}\nexport { Game, Fighter, surfacePoint, drawBulletSkin, locateSurface, stainedSkinSprite, addLaserRip, drawLimbRips, drawSkinOutfitDetails, BAT_LENGTH, BAT_SPR, drawGuitarShape, drawBeam, drawEyeGlow, drawSkinHead, skinHeads, Snd, BRIDGE_TACKLE_CHANCE, fighterStillFalling, SK_, Audience, BloodField, HEAD_URL, WORLD_TOP, BRIDGE_Y, drawFence, makeBG, drawDoor, CAR_HALF, familyCutawayActors, drawMercedes, laserCutGeometry, makeLaserPieces, updateGorePieces, goreSurfacePoint, gorePartCanvas, updateDucks, launchDuck, propBounds, spawnProp, updateProps, resolveFighterProps, strikeProp, chairGrip, CHAIR_RELEASE, initSocial, commandSocial, noticeSocialHit, setRadio, primeRadio, toggleRadio, pauseRadios, updateRadioNotes, drawRadioNotes, ragdollFloor, breakProp, flipProp, removeProp, grabCarried, dropCarried, positionCarried, canCarry, equipCarried, carriedWeapons, stowsCarriedWeapon, bulletZone, pistolMuzzle, spawnPistolShot, updateFirearms, drawFirearms, canConverse, drawProp, stowsBat, befriend, socialOpponent, updateSocialAI, updateCombatSocial, updateSandboxEffects };`,
    resolveDir: fileURLToPath(new URL('../src/game/', import.meta.url)), sourcefile: 'engine.ts', loader: 'ts',
  },
  bundle: true, write: false, platform: 'browser', format: 'esm', target: 'es2020',
});
const { startGame, drawMenuBust, Game, Fighter, surfacePoint, drawBulletSkin, locateSurface, stainedSkinSprite, addLaserRip, drawLimbRips, drawSkinOutfitDetails, BAT_LENGTH, BAT_SPR, drawGuitarShape, drawBeam, drawEyeGlow, drawSkinHead, skinHeads, Snd, BRIDGE_TACKLE_CHANCE, fighterStillFalling, SK_, Audience, BloodField, HEAD_URL, WORLD_TOP, BRIDGE_Y, drawFence, makeBG, drawDoor, CAR_HALF, familyCutawayActors, drawMercedes, laserCutGeometry, makeLaserPieces, updateGorePieces, goreSurfacePoint, gorePartCanvas, updateDucks, launchDuck, propBounds, spawnProp, updateProps, resolveFighterProps, strikeProp, chairGrip, CHAIR_RELEASE, initSocial, commandSocial, noticeSocialHit, setRadio, primeRadio, toggleRadio, pauseRadios, updateRadioNotes, drawRadioNotes, ragdollFloor, breakProp, flipProp, removeProp, grabCarried, dropCarried, positionCarried, canCarry, equipCarried, carriedWeapons, stowsCarriedWeapon, bulletZone, pistolMuzzle, spawnPistolShot, updateFirearms, drawFirearms, canConverse, drawProp, stowsBat, befriend, socialOpponent, updateSocialAI, updateCombatSocial, updateSandboxEffects } = await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].text).toString('base64')}`);
const originalRandom = Math.random;
const originalWarn = console.warn;
let warnings = [];

function seedRandom(value) {
  let seed = value >>> 0;
  Math.random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
}

beforeEach(() => {
  seedRandom(12345);
  warnings = [];
  console.warn = (...args) => warnings.push(args.join(' '));
  Game.init();
  delete Game.audioFactory;
  Game.autoSpawn = false;
  Game.fighters = [];
});
afterEach(() => assert.deepEqual(warnings, [], 'rendering must not recover from any exceptions'));
after(() => { Math.random = originalRandom; console.warn = originalWarn; });

function fighter(x, dir, skin = 'jane') {
  const f = Game.spawnFighter(x, dir, 0);
  f.skin = skin;
  f.reset(x, dir);
  f.update(1 / 60, null, [f]);
  return f;
}

function advanceUntil(predicate, maxFrames = 900, dt = 1 / 60) {
  for (let i = 0; i < maxFrames; i++) {
    if (predicate()) return i;
    Game.update(dt);
  }
  assert.fail(`condition not reached after ${maxFrames} frames`);
}

function distance(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
function assertPhoneOutsideHead(r, aspect, description) {
  const angle = Math.atan2(r.head.y-r.neck.y, r.head.x-r.neck.x)+Math.PI/2;
  const width = 44*aspect, co = Math.cos(angle), si = Math.sin(angle);
  const headLeft = r.head.x-Math.abs(co)*width/2-Math.abs(si)*27.4;
  const headRight = r.head.x+Math.abs(co)*width/2+Math.abs(si)*27.4;
  const headTop = r.head.y-Math.abs(si)*width/2-27.4*co;
  const headBottom = r.head.y+Math.abs(si)*width/2+16.6*co;
  const phoneTop = r.wN.y-8-14*1.1, phoneBottom = r.wN.y-8+10*1.1;
  if (phoneTop < headBottom && phoneBottom > headTop) {
    const phoneLeft = r.wN.x-5.5, phoneRight = r.wN.x+5.5;
    assert.ok(phoneLeft >= headRight || phoneRight <= headLeft,
      `${description}: handset ${phoneLeft}/${phoneRight}, head ${headLeft}/${headRight}`);
  }
}
function kneeAngle(hip, knee, ankle) {
  const ux = hip.x - knee.x, uy = hip.y - knee.y;
  const vx = ankle.x - knee.x, vy = ankle.y - knee.y;
  return Math.acos(Math.max(-1, Math.min(1,
    (ux * vx + uy * vy) / (Math.hypot(ux, uy) * Math.hypot(vx, vy))
  ))) * 180 / Math.PI;
}
function kneeCross(rig, suffix) {
  const a = rig[`a${suffix}`], k = rig[`k${suffix}`], h = rig.pel;
  return ((a.x - h.x) * (k.y - h.y) - (a.y - h.y) * (k.x - h.x)) * rig.dir;
}

test('menu busts use the real body, face and front arm painters for every selectable skin', () => {
  for (const skin of ['walt', 'homelander', 'saul', 'tubtrooper', 'negan', 'jane', 'chester', 'hector']) {
    const previous = skinHeads[skin];
    try {
      skinHeads[skin] = { img: { complete: true, naturalWidth: 80, naturalHeight: 100 }, aspect: .8, loaded: true };
      const canvas = makeCanvas(96, 80), cleanup = drawMenuBust(canvas, skin);
      assert.equal(canvas.width, 96); assert.equal(canvas.height, 80);
      assert.equal(canvas.getContext('2d').stats.drawImage, 3, `${skin}: body, portrait, and arm layers`);
      assert.equal(typeof cleanup, 'function'); cleanup();
    } finally { skinHeads[skin] = previous; }
  }
});

test('menu bust head and pixel-art body use the same crop', () => {
  const oldCreate = document.createElement, oldHead = skinHeads.tubtrooper, transforms = [];
  try {
    document.createElement = tag => {
      const layer = oldCreate(tag);
      if (tag === 'canvas') layer.getContext('2d').setTransform = (...args) => transforms.push(args);
      return layer;
    };
    skinHeads.tubtrooper = { img: { complete: true, naturalWidth: 80 }, aspect: .8, loaded: true };
    const canvas = makeCanvas(96, 80), face = [];
    canvas.getContext('2d').setTransform = (...args) => face.push(args);
    drawMenuBust(canvas, 'tubtrooper');
    assert.equal(transforms.length, 2, 'one crop each for body and front arm');
    assert.deepEqual(transforms[0], transforms[1]);
    assert.deepEqual(face, [transforms[0].map(value => value * 2)],
      'the full-resolution head stays aligned with the doubled body layers');
  } finally { document.createElement = oldCreate; skinHeads.tubtrooper = oldHead; }
});

test('Negan renders Lucille in idle, walking, attack and living ragdoll states', () => {
  const f = fighter(360, 1, 'negan');
  const cases = [
    () => {},
    () => { f.ctrl.mx = 1; for (let i = 0; i < 10; i++) f.update(1 / 60, null, [f]); f.ctrl.mx = 0; },
    () => { f.startAttack(0); f.st = 0.22; f.buildRig(1 / 60); },
    () => { f.toRagdoll(-150, 220); f.update(1 / 60, null, [f]); },
  ];
  for (const prepare of cases) {
    prepare();
    const count = Game.batLayer.ctx.stats.drawImage;
    Game.render();
    assert.equal(Game.batLayer.ctx.stats.drawImage - count, 1, `bat missing in ${f.state}`);
  }
  f.hp = 0;
  const count = Game.batLayer.ctx.stats.drawImage;
  Game.render();
  assert.equal(Game.batLayer.ctx.stats.drawImage - count, 0, 'a dead fighter must not hold the bat');
});

test('burn marks remain drawn on their body layer', () => {
  const f = fighter(480, 1, 'jane');
  f.addBurn(f.rig.head.x, f.rig.head.y - 6);
  assert.equal(f.burns[0].layer, 'head');
  Game.render();
  assert.ok(Game.headLayer.ctx.stats.colors.has('#2b0b04'), 'head scorch should be painted');
});

test('the laser is red, and its varied rounded sparks fly outward and fade without adding blood', () => {
  const beam = makeCanvas().getContext('2d');
  drawBeam(beam, { sx: 120, sy: 190, ex: 430, ey: 300, surf: 'body', age: .15 });
  assert.ok(beam.stats.colors.has('#ff263e') && beam.stats.colors.has('rgba(255,12,42,.32)'));
  assert.equal(beam.stats.fillRect, 0, 'the impact flare is rounded, not a square');
  assert.equal(beam.stats.ellipse, 3);
  const shooter = fighter(250, 1, 'homelander');
  shooter.startAttack(3); shooter.st = .2;
  const glow = makeCanvas().getContext('2d'); drawEyeGlow(glow, shooter);
  assert.equal(glow.stats.fillRect, 0); assert.equal(glow.stats.ellipse, 3);

  const fx = Game.fx, random = Math.random, version = fx.bloodField.version;
  try {
    Math.random = () => { throw new Error('laser particles must not consume combat RNG'); };
    fx.laserSpark(400, Game.gy + 3, 30, 'floor');
    const particles = fx.laserSparks.map(p => ({ ...p }));
    assert.equal(particles.length, 30);
    assert.ok(particles.every(p => p.vy < 0 && p.radius >= 2.3 && p.radius <= 4.4 && p.aspect >= .75 && p.aspect <= 1.15));
    assert.ok(new Set(particles.map(p => p.radius)).size > 5, 'sizes and directions vary');
    fx.update(.08);
    assert.ok(fx.laserSparks.every((p, i) => p.y < particles[i].y && p.life < particles[i].life));
    const g = makeCanvas().getContext('2d'); fx.drawLaserSparks(g);
    assert.equal(g.stats.fillRect, 0, 'laser particles are not square');
    assert.equal(g.stats.ellipse, 30);
    assert.ok([...g.stats.colors].every(c => c.startsWith('rgba(255,')));
    assert.equal(Game.laserLayer.scale, Game.S, 'small ellipses are not reduced to a single square pixel');
    Game.render(); assert.ok(Game.laserLayer.ctx.stats.ellipse >= 30);
    fx.update(.5);
    assert.equal(fx.laserSparks.length, 0, 'all sparks disappear in flight');
    assert.equal(fx.bloodField.version, version, 'sparks never create blood deposits');
  } finally { Math.random = random; }
});

function spreadRig(dir = 1) {
  const points = {
    head: [500, 165], neck: [500, 200], sh: [500, 200], pel: [500, 270],
    eN: [565, 200], wN: [600, 220], eF: [435, 200], wF: [400, 220],
    kN: [540, 320], aN: [560, 380], kF: [460, 320], aF: [440, 380],
  };
  const rig = { dir, cN: 1, cF: 1, mo: 0, ey: 0, bd: null, fdN: { x: dir, y: 0 }, fdF: { x: dir, y: 0 } };
  for (const [name, [x, y]] of Object.entries(points)) rig[name] = { x: 500 + (x - 500) * dir, y };
  return rig;
}

test('Tubtrooper keeps intact clothing and an unbruised helmet while real hits and scratches remain', () => {
  const attacker = fighter(180, 1, 'homelander'), trooper = fighter(500, -1, 'tubtrooper');
  const control = fighter(700, -1, 'jane'); disableAI(attacker, trooper, control);
  const random = Math.random;
  try {
    Math.random = () => .1;
    for (const f of [trooper, control]) for (const zone of ['head', 'torso', 'torso', 'torso', 'torso', 'torso']) {
      f.hp = 100; f.state = 'idle'; f.invT = 0;
      f.takeHit(attacker, { ...punch, zone, noStagger: true });
    }
    assert.ok(trooper.hits.head > 0 && trooper.hits.torso > 0, 'ordinary hits still register');
    assert.ok(trooper.wounds.head.some(w => w.k === 'scratch'), 'helmet scratches remain');
    assert.ok(trooper.wounds.head.every(w => w.k !== 'bruise'), 'no bruising the hard helmet');
    assert.deepEqual(trooper.wounds.rips, [], 'ordinary impacts cannot rip the costume');
    assert.ok(control.wounds.head.some(w => w.k === 'bruise'));
    assert.ok(control.wounds.rips.length > 0, 'other characters retain clothing damage');
    trooper.rig = spreadRig(); trooper.hp = 100; trooper.state = 'idle';
    const ray = Game.castRay(535, 170, 0, 1, attacker);
    assert.equal(ray.f, trooper); trooper.takeLaser(attacker, ray, true);
    assert.equal(addLaserRip(trooper, { seg: 'uN', t: .5, s: 0 }), false);
    assert.equal(trooper.wounds.rips.length, 0, 'laser burns cannot tear the costume either');
    assert.ok(trooper.burns.length > 0, 'other laser effects still work');
    // Old saved wound records must not draw a hole or helmet bruise either.
    trooper.wounds.rips.push({ part: 'uN', t: .5, side: 1, size: 14, angle: 0, cloth: '#111', under: '#fff', phase: 0 });
    const limb = makeCanvas().getContext('2d');
    drawLimbRips(limb, trooper.rig, trooper, 'uN', trooper.rig.sh, trooper.rig.eN, 8);
    assert.equal(limb.stats.clip, 0);
    trooper.wounds.rips[0].part = 'torso';
    const outfit = makeCanvas().getContext('2d'); drawSkinOutfitDetails(outfit, trooper.rig, trooper);
    assert.equal(outfit.stats.fill, 0, 'a stale torso tear is not painted');
    const old = skinHeads.tubtrooper;
    try {
      skinHeads.tubtrooper = { img: { complete: true, naturalWidth: 80 }, aspect: .8, loaded: true };
      const head = makeCanvas().getContext('2d');
      trooper.wounds.head = [{ k: 'bruise', x: 0, y: 0, r: 4, v: 1, a: 0 }];
      drawSkinHead(head, trooper.rig, trooper); assert.equal(head.stats.fillRect, 0);
      trooper.wounds.head[0].k = 'scratch'; drawSkinHead(head, trooper.rig, trooper);
      assert.ok(head.stats.stroke > 0, 'scratches can still be painted');
    } finally { skinHeads.tubtrooper = old; }
  } finally { Math.random = random; }
});

test('real laser rays cut the struck sleeves and trouser segments, in both directions', () => {
  const rays = {
    uN: [535, 170], fN: [585, 170], uF: [465, 170], fF: [415, 170],
    tN: [524, 260], sN: [550, 330], tF: [476, 260], sF: [450, 330],
  };
  const random = Math.random;
  try {
    for (const skin of ['jane', 'negan', 'homelander', 'saul']) for (const dir of [1, -1])
      for (const [part, [rx, ry]] of Object.entries(rays)) {
        Game.fighters = [];
        const shooter = fighter(180, 1, 'homelander'), victim = fighter(500, dir, skin);
        disableAI(shooter, victim); victim.rig = spreadRig(dir);
        Math.random = () => .01;
        const hit = Game.castRay(500 + (rx - 500) * dir, ry, 0, 1, shooter);
        assert.equal(hit.f, victim, `${skin}/${dir}/${part}: the real ray must hit a body`);
        const surface = locateSurface(victim.rig, hit.x, hit.y);
        assert.equal(surface.seg, part, `${skin}/${dir}/${part}: the actual struck segment is identified`);
        victim.takeLaser(shooter, hit, true);
        const rip = victim.wounds.rips.find(r => r.laser && r.part === part);
        assert.ok(rip, `${skin}/${dir}/${part}: a laser can actually tear this garment`);
        assert.ok(victim.wounds[part].some(w => w.k === 'bruise'), 'injury is anchored to the struck segment');
        const layer = /^([uf])N$/.test(part) ? Game.frontLayer.ctx : Game.bodyLayer.ctx;
        const clips = layer.stats.clip;
        Game.render();
        assert.ok(layer.stats.clip > clips, `${part} is painted and clipped on its own limb`);
      }
  } finally { Math.random = random; }
});

test('continued laser contact can cut clothing, but bare legs are not invented trousers', () => {
  const shooter = fighter(180, 1, 'homelander'), victim = fighter(500, 1, 'jane');
  disableAI(shooter, victim); victim.rig = spreadRig();
  const hit = Game.castRay(535, 170, 0, 1, shooter), random = Math.random;
  try {
    Math.random = () => .99; victim.takeLaser(shooter, hit, true);
    assert.equal(victim.wounds.rips.length, 0, 'the first pulse does not always tear');
    Math.random = () => .01; victim.takeLaser(shooter, hit, false);
    assert.equal(victim.wounds.rips[0].part, 'uN', 'later pulses can tear the actual sleeve');
    const protectedFighter = fighter(500, 1, 'negan'); protectedFighter.rig = spreadRig(); protectedFighter.invT = .3;
    protectedFighter.takeLaser(shooter, hit, true);
    assert.equal(protectedFighter.hp, 100); assert.equal(protectedFighter.wounds.rips.length, 0, 'invulnerability prevents persistent tears');
    const walt = fighter(700, -1, 'walt');
    assert.equal(addLaserRip(walt, { seg: 'tN', t: .5, s: 0 }), false, 'bare thigh is not cloth');
    assert.equal(addLaserRip(walt, { seg: 'sF', t: .4, s: 0 }), false, 'bare shin is not cloth');
    assert.equal(addLaserRip(walt, { seg: 'tN', t: .12, s: 0 }), true, 'his actual shorts can tear');
    assert.equal(addLaserRip(walt, { seg: 'sF', t: .8, s: 0 }), true, 'his actual sock can tear');
    assert.ok(walt.wounds.rips.every(r => r.under === '#D89B72'));
  } finally { Math.random = random; }
});

test('laser holes have uneven edges and remain clipped and oriented with moving limbs', () => {
  const f = fighter(450, 1, 'jane');
  f.wounds.rips.push({ part: 'tN', t: .5, offset: 2, laser: true, size: 12,
    angle: .1, cloth: '#50555E', under: '#B58C73', phase: 1.7 });
  const g = makeCanvas().getContext('2d'), positions = [], rotations = [], lines = [];
  g.translate = (x, y) => positions.push([x, y]); g.rotate = a => rotations.push(a); g.lineTo = (x, y) => lines.push([x, y]);
  const a = { x: 400, y: 300 }, b = { x: 420, y: 340 };
  drawLimbRips(g, { dir: 1 }, f, 'tN', a, b, 10);
  assert.equal(g.stats.clip, 1); assert.ok(lines.length > 15, 'the hole has an irregular outline, not four rectangular edges');
  const first = positions[0], angle = rotations[0];
  positions.length = 0; rotations.length = 0;
  drawLimbRips(g, { dir: -1 }, f, 'tN', { x: 550, y: 270 }, { x: 510, y: 280 }, 10);
  assert.ok(distance({ x: first[0], y: first[1] }, { x: positions[0][0], y: positions[0][1] }) > 50);
  assert.ok(Math.abs(rotations[0] - angle) > .5, 'the tear rotates and flips with the segment');
});

test('a firing laser emits sparks at fighter, floor and wall impact points', () => {
  const shooter = fighter(230, 1, 'homelander'), victim = fighter(500, -1, 'jane');
  disableAI(shooter, victim); shooter.startAttack(3); shooter.st = .6;
  const fx = Game.fx, emitted = [], spark = fx.laserSpark.bind(fx), cast = Game.castRay;
  fx.laserSpark = (...args) => { emitted.push(args); spark(...args); };
  try {
    shooter.updateLaser(1 / 60, [shooter, victim], victim);
    assert.ok(emitted.length && emitted[0][3] === 'body', 'a real ray strikes the fighter');
    assert.ok(Math.hypot(emitted[0][0] - shooter.lz.ex, emitted[0][1] - shooter.lz.ey) < 1e-6);
    for (const surf of ['floor', 'wall']) {
      const point = surf === 'floor' ? { x: 620, y: Game.gy + 3 } : { x: Game.W - 34, y: 250 };
      Game.castRay = () => ({ ...point, surf, f: null }); shooter.lz = null;
      shooter.updateLaser(1 / 60, [shooter, victim], victim);
      const last = emitted.at(-1);
      assert.deepEqual([last[0], last[1], last[3]], [point.x, point.y, surf]);
      assert.ok(fx.marks.some(m => m.surf === surf), `${surf} also receives a scorch`);
    }
  } finally { fx.laserSpark = spark; Game.castRay = cast; }
});

test('Homelander glides in combat with airborne feet and anatomically bent legs in both directions', () => {
  for (const dir of [1, -1]) {
    const f = fighter(dir === 1 ? 300 : 660, dir, 'homelander');
    f.state = 'run'; f.ctrl.mx = dir; f.ctrl.run = true;
    const threat = { x: f.x + dir * 300 };
    const dash = f.fx.dash.bind(f.fx), groundDust = [];
    f.fx.dash = (x, y, d) => { groundDust.push(y); dash(x, y, d); };
    for (let i = 0; i < 40; i++) f.update(1 / 60, threat, [f]);
    f.fx.dash = dash;
    const r = f.rig;
    for (const suffix of ['N', 'F']) {
      const ankle = r[`a${suffix}`], knee = r[`k${suffix}`];
      assert.ok(distance(r.pel, ankle) > 90, `leg ${suffix} should be nearly straight`);
      assert.ok(kneeAngle(r.pel, knee, ankle) > 135, `leg ${suffix} should have a gentle bend`);
      assert.ok(kneeCross(r, suffix) < 0, `leg ${suffix} must bend forward at the knee`);
      assert.ok((ankle.x - r.pel.x) * dir < -20, `leg ${suffix} should trail behind`);
      assert.ok(ankle.y < f.gy - 22, `leg ${suffix} should be airborne`);
    }
    assert.ok((r.sh.x - r.pel.x) * dir > 15, 'shoulders should lean forward');
    assert.ok(groundDust.includes(f.gy), 'fast flight should leave ground-level dust');
    assert.equal(f.cape.length, 7);
  }
  for (const dir of [1, -1]) {
    const f = fighter(480, dir);
    assert.ok(kneeCross(f.rig, 'N') < 0, 'standing knees must also face forward');
  }
});

function disableAI(...fighters) {
  for (const f of fighters) f.autopilot.update = () => {};
}

function tick(seconds, dt = 1 / 60) {
  for (let i = 0; i < Math.round(seconds / dt); i++) Game.update(dt);
}

// Start with the missed puncher stumbling in front of the fighter who dodged.
// Their real flank animation must complete before the hold can be established.
function heldPair({ dir = 1, reverseOrder = false, dt = 1 / 60, holderSkin = 'jane', victimSkin = 'walt' } = {}) {
  const x = Game.W / 2;
  let victim, holder;
  if (reverseOrder) {
    holder = fighter(x + dir * 105, -dir, holderSkin);
    victim = fighter(x, dir, victimSkin);
  } else {
    victim = fighter(x, dir, victimSkin);
    holder = fighter(x + dir * 105, -dir, holderSkin);
  }
  disableAI(victim, holder);
  victim.startOverextend(holder);
  assert.equal(holder.startFlank(victim), true);
  advanceUntil(() => holder.state === 'choke', 120, dt);
  assert.equal(victim.state, 'choked');
  holder.chokeCounterAt = Infinity;
  holder.chokeReleaseAt = Infinity;
  holder.chokeDuration = 2.4;
  tick(.25, dt);
  return { holder, victim };
}

const punch = { dmg: 5, zone: 'head', pw: .4, stun: .34, kb: 95 };
const launchPunch = { dmg: 11, zone: 'head', pw: 1, launch: true, lvx: 285, lvy: 700 };

test('the NPC boxing combo uses opposite fists, a short gap and its own cooldown', () => {
  for (const skin of ['jane', 'negan', 'homelander']) {
    Game.fighters = [];
    const f = fighter(370, 1, skin), opponent = fighter(680, -1);
    disableAI(f, opponent);
    assert.equal(f.startBoxing(), true);
    assert.equal(f.atk.fist, 'N');
    const first = f.atk, firstStamp = f.atkStamp;
    let gapSeen = false, transition = -1;
    for (let i = 1; i <= 60; i++) {
      Game.update(1 / 60);
      if (f.ak === 0 && f.st >= first.dur) gapSeen = true;
      if (f.ak === 1 && f.state === 'attack') { transition = i / 60; break; }
    }
    assert.ok(gapSeen, `${skin} should visibly recover briefly between punches`);
    assert.ok(transition >= .47 && transition < .53, `second punch at ${transition}s`);
    assert.equal(f.atk.fist, 'F');
    assert.equal(f.atkStamp, firstStamp + 1);
    advanceUntil(() => f.state === 'idle', 60);
    assert.equal(f.startBoxing(), false, 'combo cooldown must prevent instant repetition');
    if (skin === 'negan') {
      const count = Game.batLayer.ctx.stats.drawImage;
      Game.render();
      assert.ok(Game.batLayer.ctx.stats.drawImage > count, 'Lucille remains visible after boxing');
      assert.equal(f.batLost, false);
    }
  }
});

test('a front guard absorbs ordinary punches; powerful or lethal blows cause a back-hop rather than ragdoll', () => {
  for (const dir of [1, -1]) {
    Game.fighters = [];
    const defender = fighter(480, dir), attacker = fighter(480 + dir * 85, -dir);
    disableAI(defender, attacker);
    assert.equal(defender.startGuard(attacker), true);
    tick(.12);
    for (const side of ['N', 'F']) {
      const r = defender.rig, wrist = r[`w${side}`], elbow = r[`e${side}`];
      assert.ok(distance(wrist, r.sh) > 40 && distance(wrist, r.sh) < 62, 'guard hands are extended but not locked');
      assert.ok(kneeAngle(r.sh, elbow, wrist) > 80 && kneeAngle(r.sh, elbow, wrist) < 150, 'guard elbows remain bent');
      assert.ok((wrist.x - r.head.x) * dir > 35, 'hands stay in front of the face');
    }
    const smoke = Game.fx.sm.length, blood = Game.fx.bl.length;
    defender.takeHit(attacker, punch);
    assert.equal(defender.hp, 100);
    assert.equal(defender.state, 'guard', 'an ordinary block should stay in guard');
    assert.ok(Game.fx.sm.length >= smoke + 4, 'blocked impact produces a little dust');
    assert.equal(Game.fx.bl.length, blood, 'blocked punch should not cause blood');
    defender.takeHit(attacker, launchPunch);
    assert.equal(defender.state, 'guard_recoil');
    assert.equal(defender.rag, null);
    assert.ok(defender.vx * dir < 0 && defender.vy > 0);
    assert.ok(defender.hp > 0 && defender.hp < 100);
    advanceUntil(() => defender.state === 'idle', 120);
    assert.equal(defender.startGuard(attacker), false, 'guard has a cooldown');

    defender.guardCD = 0; defender.hp = 3;
    assert.equal(defender.startGuard(attacker), true);
    defender.takeHit(attacker, punch);
    assert.equal(defender.state, 'guard_recoil');
    assert.ok(defender.hp >= 1, 'a blocked lethal punch must not cause an instant KO');
    assert.equal(Game.koCount, 0);
  }
});

test('guard only faces the incoming attacker: a punch from behind interrupts it', () => {
  for (const dir of [1, -1]) {
    Game.fighters = [];
    const defender = fighter(480, dir), front = fighter(480 + dir * 90, -dir);
    const rear = fighter(480 - dir * 80, dir);
    disableAI(defender, front, rear);
    defender.startGuard(front);
    defender.takeHit(rear, punch);
    assert.equal(defender.hp, 95);
    assert.equal(defender.state, 'hit');
  }
});

test('a held guard blocks a series for about two seconds and can be chosen before an attack', () => {
  for (const dt of [1 / 30, 1 / 60, 1 / 120]) for (const dir of [1, -1]) {
    Game.fighters = [];
    const defender = fighter(480, dir), attacker = fighter(480 + dir * 90, -dir);
    disableAI(defender, attacker);
    const random = Math.random;
    try { Math.random = () => .5; assert.equal(defender.startGuard(attacker), true); }
    finally { Math.random = random; }
    assert.ok(defender.guardDur >= 1.7 && defender.guardDur <= 2.4);
    assert.equal(defender.guardCD, 2.4, 'the existing guard cooldown range is unchanged');
    for (let hit = 0; hit < 3; hit++) {
      tick(.45, dt);
      defender.takeHit(attacker, punch);
      assert.equal(defender.state, 'guard');
      assert.equal(defender.hp, 100, `punch ${hit + 1} is blocked`);
    }
    advanceUntil(() => defender.state === 'idle', Math.ceil(2 / dt), dt);
  }
  {
    Game.fighters = [];
    const defender = fighter(480, 1), boxer = fighter(565, -1); disableAI(defender, boxer);
    let blocked = 0; const hit = defender.takeHit.bind(defender);
    defender.takeHit = (...args) => { if (defender.state === 'guard') blocked++; return hit(...args); };
    assert.equal(defender.startGuard(boxer), true);
    assert.equal(boxer.startBoxing(), true);
    advanceUntil(() => boxer.state === 'idle', 180);
    assert.equal(blocked, 2, 'the actual two-punch combo strikes the same held guard twice');
    assert.equal(defender.hp, 100); assert.equal(defender.state, 'guard');
  }
  {
    Game.fighters = [];
    const defender = fighter(400, 1), attacker = fighter(580, -1); disableAI(attacker);
    const ai = defender.autopilot;
    ai.lampCheck = ai.farCD = ai.attackWait = ai.hopCD = 100;
    const random = Math.random;
    try { Math.random = () => 0; ai.update(1 / 60, defender, attacker, Game.fighters); }
    finally { Math.random = random; }
    assert.equal(attacker.state, 'idle');
    assert.equal(defender.state, 'guard', 'guard may be raised before an attack starts');
  }
});

test('a shove winds both arms back, extends them together, and can end in balance or a fall', () => {
  for (const dt of [1 / 30, 1 / 60, 1 / 120]) for (const dir of [1, -1]) for (const falls of [false, true]) {
    Game.fighters = [];
    const attacker = fighter(480 - dir * 40, dir, 'negan'), victim = fighter(480 + dir * 40, -dir, 'walt');
    disableAI(attacker, victim);
    const random = Math.random, startX = victim.x;
    try {
      Math.random = () => falls ? 0 : .99;
      assert.equal(attacker.startShove(victim), true);
      tick(.1, dt);
      for (const side of ['N', 'F']) {
        const r = attacker.rig;
        assert.ok((r[`e${side}`].x - r.sh.x) * dir < -20, 'the bent elbow winds back');
        assert.ok(kneeAngle(r.sh, r[`e${side}`], r[`w${side}`]) < 100, 'the elbow is bent before the push');
      }
      advanceUntil(() => victim.state === 'push_stagger', Math.ceil(1 / dt), dt);
      for (const side of ['N', 'F']) {
        const r = attacker.rig;
        assert.ok((r[`w${side}`].x - r.sh.x) * dir > 55, 'the hand shoots forward');
        assert.ok(kneeAngle(r.sh, r[`e${side}`], r[`w${side}`]) > 160, 'the arm straightens at impact');
      }
      assert.equal(victim.hp, 100, 'a push is not a damaging punch');
      assert.equal(victim.shoveWillFall, falls);
    } finally { Math.random = random; }
    tick(.3, dt);
    assert.ok((victim.x - startX) * dir > 15, 'the victim stumbles away from the attacker');
    advanceUntil(() => victim.state === (falls ? 'ragdoll' : 'idle'), Math.ceil(3 / dt), dt);
    assert.equal(victim.hp, 100);
    assert.equal(attacker.startShove(victim), false, 'the new move cannot be spammed');
  }
});

test('all heroes can shove and be shoved in either direction without breaking their rigs', () => {
  const skins = ['jane', 'negan', 'homelander', 'walt', 'saul'];
  for (const dt of [1 / 30, 1 / 120]) for (const dir of [1, -1]) for (let i = 0; i < skins.length; i++) {
    Game.fighters = [];
    const attacker = fighter(480 - dir * 40, dir, skins[i]);
    const victim = fighter(480 + dir * 40, -dir, skins[(i + 1) % skins.length]);
    disableAI(attacker, victim);
    const random = Math.random;
    try {
      Math.random = () => i % 2 ? 0 : .99;
      assert.equal(attacker.startShove(victim), true);
      advanceUntil(() => victim.state === 'push_stagger', Math.ceil(1 / dt), dt);
    } finally { Math.random = random; }
    assert.equal(victim.staggerDir, dir);
    advanceUntil(() => ['idle', 'ragdoll'].includes(victim.state), Math.ceil(3 / dt), dt);
    for (const p of [attacker.rig.head, attacker.rig.wN, attacker.rig.wF, victim.rig.head, victim.rig.pel]) {
      assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y));
    }
    Game.render();
  }
});

test('a falling shove victim comes to rest on their back, away from the push', () => {
  for (const dir of [1, -1]) {
    Game.fighters = [];
    const attacker = fighter(480 - dir * 40, dir), victim = fighter(480 + dir * 40, -dir);
    disableAI(attacker, victim);
    const random = Math.random;
    try { Math.random = () => 0; victim.receiveShove(attacker); }
    finally { Math.random = random; }
    assert.equal(victim.shoveWillFall, true);
    advanceUntil(() => victim.state === 'ragdoll', 180);
    const rag = victim.rag;
    for (let i = 0; i < 150; i++) rag.update(1 / 60);
    assert.ok((rag.p.head.x - rag.p.pel.x) * dir > 20, 'the head falls behind the hips');
  }
});

test('a follow-up hit during either backward stagger immediately causes a ragdoll', () => {
  for (const kind of ['push_stagger', 'stagger_fall']) for (const dir of [1, -1]) {
    Game.fighters = [];
    const attacker = fighter(480 - dir * 40, dir), victim = fighter(480 + dir * 40, -dir);
    disableAI(attacker, victim);
    if (kind === 'push_stagger') {
      const random = Math.random;
      try { Math.random = () => .99; victim.receiveShove(attacker); }
      finally { Math.random = random; }
      assert.equal(victim.shoveWillFall, false, 'even a recoverable push becomes a fall when hit');
    } else victim.startStagger();
    tick(.2);
    victim.takeHit(attacker, punch);
    assert.equal(victim.state, 'ragdoll', kind);
    assert.equal(victim.hp, 95);
    assert.ok((victim.rag.p.pel.x - victim.rag.p.pel.px) * dir > 0);
  }
});

test('a shove respects a front guard, a missed target, and interruption', () => {
  {
    const attacker = fighter(400, 1), victim = fighter(480, -1); disableAI(attacker, victim);
    victim.startGuard(attacker);
    attacker.startShove(victim); tick(.4);
    assert.equal(victim.state, 'guard'); assert.equal(victim.hp, 100);
  }
  {
    Game.fighters = [];
    const attacker = fighter(400, 1), victim = fighter(480, -1); disableAI(attacker, victim);
    attacker.startShove(victim); victim.x = 650; tick(.4);
    assert.equal(victim.state, 'idle', 'moving out of reach avoids contact');
  }
  {
    Game.fighters = [];
    const attacker = fighter(400, 1), victim = fighter(480, -1), third = fighter(320, 1);
    disableAI(attacker, victim, third);
    attacker.startShove(victim); attacker.takeHit(third, punch); tick(.6);
    assert.equal(attacker.shoveTarget, null);
    assert.equal(victim.state, 'idle', 'an interrupted wind-up never lands');
  }
  {
    Game.fighters = [];
    const attacker = fighter(400, 1), victim = fighter(480, -1); disableAI(attacker, victim);
    attacker.startShove(victim); Game.fighters = Game.fighters.filter(f => f !== victim); tick(.6);
    assert.equal(attacker.shoveTarget, null);
    assert.equal(victim.state, 'idle', 'removing a target cannot leave a ghost shove');
  }
});

test('AI may follow a connected normal punch with a shove', () => {
  const attacker = fighter(400, 1), victim = fighter(480, -1); disableAI(victim);
  const ai = attacker.autopilot;
  ai.attackWait = ai.farCD = ai.lampCheck = ai.hopCD = 100;
  attacker.startAttack(0);
  advanceUntil(() => attacker.state === 'idle' && attacker.connected, 120);
  assert.equal(attacker.lastHitTarget, victim); assert.equal(victim.hp, 95);
  const random = Math.random;
  try {
    Math.random = () => 0;
    advanceUntil(() => attacker.state === 'shove', 100);
    assert.equal(attacker.shoveTarget, victim);
    advanceUntil(() => victim.state === 'push_stagger', 100);
  } finally { Math.random = random; }
  assert.equal(victim.hp, 95, 'the follow-up push does not replace the original punch');
});

test('interrupted attacks and airborne dives cannot leave a stale shove or dive queued', () => {
  {
    const attacker = fighter(400, 1), victim = fighter(480, -1), third = fighter(315, 1);
    disableAI(victim, third);
    const ai = attacker.autopilot; ai.attackWait = ai.farCD = ai.lampCheck = ai.hopCD = 100;
    attacker.startAttack(0);
    advanceUntil(() => attacker.connected && attacker.state === 'attack', 90);
    attacker.takeHit(third, punch);
    const random = Math.random;
    try {
      Math.random = () => 0;
      advanceUntil(() => attacker.state === 'idle', 180);
      ai.update(1 / 60, attacker, victim, Game.fighters);
    } finally { Math.random = random; }
    assert.equal(ai.pendingShove, null, 'a broken attack is not treated as a completed hit');
    assert.notEqual(attacker.state, 'shove');
  }
  {
    Game.fighters = [];
    const attacker = fighter(400, 1), victim = fighter(480, -1); disableAI(attacker, victim);
    victim.startDive();
    assert.equal(victim.receiveShove(attacker), true);
    assert.equal(victim.state, 'push_stagger');
    assert.equal(victim.dive, false, 'a push cancels the interrupted airborne attack');
  }
});

test('a dodged punch can overextend only on a miss, and the defender can autonomously flank it', () => {
  for (const dt of [1 / 30, 1 / 60, 1 / 120]) {
    for (const dir of [1, -1]) {
      Game.fighters = [];
      const attacker = fighter(480 - dir * 55, dir), dodger = fighter(480 + dir * 55, -dir);
      disableAI(attacker);
      dodger.autopilot.attackWait = 20;
      Math.random = () => 0; // choose overextension and the single flank decision
      attacker.startAttack(0);
      dodger.startHop();
      advanceUntil(() => attacker.state === 'overextend', 90, dt);
      assert.equal(attacker.connected, false);
      assert.equal(attacker.overextendFor, dodger);
      assert.ok(attacker.vx * dir > 0, 'the missed swing carries the attacker forward');
      advanceUntil(() => dodger.state === 'flank' || dodger.state === 'choke', 150, dt);
      if (dodger.state === 'flank') advanceUntil(() => dodger.state === 'choke', 90, dt);
      assert.equal(attacker.state, 'choked');
      assert.equal(dodger.chokeTarget, attacker);
      assert.ok((attacker.x - dodger.x) * dir > 0, 'holder is behind the stumbling fighter');
      assert.equal(dodger.dir, dir, 'holder turns to face the same way as the victim');
    }
  }
});

test('whiffs without a dodge, and swings that hit a different fighter, do not trigger a stumble', () => {
  Math.random = () => 0;
  let attacker = fighter(300, 1), target = fighter(650, -1);
  disableAI(attacker, target);
  attacker.startAttack(0); tick(.3);
  assert.notEqual(attacker.state, 'overextend');
  Game.fighters = [];
  attacker = fighter(380, 1);
  const bystander = fighter(455, -1), dodger = fighter(490, -1);
  disableAI(attacker, bystander, dodger);
  attacker.startAttack(0); dodger.startHop(); tick(.3);
  assert.equal(attacker.connected, true);
  assert.notEqual(attacker.state, 'overextend');
  assert.equal(bystander.hp, 95);
});

test('a choke keeps both hands around the lower, bent victim while allowing a small struggle and shuffle', () => {
  for (const dir of [1, -1]) for (const reverseOrder of [false, true]) {
    Game.fighters = [];
    const { holder, victim } = heldPair({ dir, reverseOrder });
    let min = holder.x, max = holder.x, handMotion = 0;
    const initialHand = { x: victim.rig.wN.x - victim.rig.neck.x, y: victim.rig.wN.y - victim.rig.neck.y };
    for (let i = 0; i < 45; i++) {
      Game.update(1 / 60);
      min = Math.min(min, holder.x); max = Math.max(max, holder.x);
      handMotion = Math.max(handMotion, distance(initialHand, { x: victim.rig.wN.x - victim.rig.neck.x, y: victim.rig.wN.y - victim.rig.neck.y }));
      assert.ok(Math.abs((victim.x - holder.x) * dir - 48) < .01, 'pair position should not depend on fighter update order');
      assert.ok(distance(holder.rig.wN, victim.rig.neck) < 17, 'near hand remains on neck');
      assert.ok(distance(holder.rig.wF, victim.rig.neck) < 17, 'far hand remains on neck');
    }
    assert.ok(max - min > 2 && max - min < 25, 'pair can shuffle slightly');
    assert.ok(handMotion > 2, 'victim hands visibly struggle');
    assert.ok(victim.rig.pel.y > holder.rig.pel.y + 12, 'victim is visibly lower');
    assert.ok((victim.rig.head.x - holder.rig.head.x) * dir > 20, 'both heads remain visible rather than overlapping');
    for (const suffix of ['N', 'F']) {
      assert.ok(kneeAngle(victim.rig.pel, victim.rig[`k${suffix}`], victim.rig[`a${suffix}`]) < 155, 'victim knees are bent');
      assert.ok(kneeCross(victim.rig, suffix) < 0, 'victim knees bend anatomically');
    }
    Game.render();
  }
});

test('a completed choke deals small passive damage and produces a longer temporary ragdoll', () => {
  for (const dt of [1 / 30, 1 / 60, 1 / 120]) {
    Game.fighters = [];
    const { holder, victim } = heldPair({ dt });
    const duration = holder.chokeDuration;
    advanceUntil(() => victim.state === 'ragdoll', Math.ceil(4 / dt), dt);
    assert.equal(holder.state, 'idle');
    assert.equal(holder.chokeTarget, null);
    assert.equal(victim.chokedBy, null);
    assert.equal(victim.rag.stunScale, 1.5);
    assert.ok(victim.hp > 93 && victim.hp < 96, `passive damage was ${100 - victim.hp}`);
    assert.ok(duration >= 2 && duration <= 3);
    const rag = victim.rag;
    advanceUntil(() => victim.state === 'getup', Math.ceil(8 / dt), dt);
    assert.ok(rag.t >= 1.35, 'the minimum ragdoll stun is 1.5 times the usual .9 seconds');
  }
});

test('voluntary release, punches, lasers and knockout all break both ends of a choke', () => {
  for (const cause of ['release', 'hit-holder', 'hit-victim', 'laser', 'ko-holder', 'ko-victim', 'removed-holder']) {
    Game.fighters = []; Game.koCount = 0;
    const { holder, victim } = heldPair();
    const third = fighter(280, 1, 'homelander');
    disableAI(third);
    if (cause === 'release') holder.releaseChoke(true);
    if (cause === 'hit-holder') holder.takeHit(third, punch);
    if (cause === 'hit-victim') victim.takeHit(third, punch);
    if (cause === 'laser') holder.takeLaser(third, holder.rig.head, true);
    if (cause === 'ko-holder') { holder.hp = 4; holder.takeHit(third, punch); }
    if (cause === 'ko-victim') { victim.hp = .01; Game.update(1 / 60); }
    if (cause === 'removed-holder') { Game.fighters = Game.fighters.filter(f => f !== holder); Game.update(1 / 60); }
    assert.equal(holder.chokeTarget, null, `${cause}: holder link`);
    assert.equal(victim.chokedBy, null, `${cause}: victim link`);
    assert.notEqual(holder.state, 'choke', `${cause}: holder state`);
    assert.notEqual(victim.state, 'choked', `${cause}: victim state`);
    if (cause.startsWith('ko-')) assert.equal(Game.koCount, 1);
  }
});

test('only the remaining cooldown after a choke is doubled, on completion or any interruption', () => {
  for (const dt of [1 / 30, 1 / 60, 1 / 120]) for (const cause of ['release', 'hit-holder', 'hit-victim', 'complete', 'counter']) {
    Game.fighters = [];
    const { holder, victim } = heldPair({ dt });
    const third = fighter(200, 1); disableAI(third);
    assert.equal(holder.chokeCooldownPending, true);
    const before = holder.chokeCD;
    if (cause === 'release') holder.releaseChoke();
    if (cause === 'hit-holder') holder.takeHit(third, punch);
    if (cause === 'hit-victim') victim.takeHit(third, punch);
    if (cause === 'complete') holder.chokeDuration = holder.st + .2;
    if (cause === 'counter') holder.beginCounter();
    if (cause === 'complete' || cause === 'counter') {
      let previous = before;
      for (let i = 0; i < Math.ceil(2 / dt) && holder.chokeCooldownPending; i++) {
        previous = holder.chokeCD;
        Game.update(dt);
      }
      assert.equal(holder.chokeCooldownPending, false, `${cause} finishes the cooldown once`);
      assert.ok(Math.abs(holder.chokeCD - 2 * previous) <= 2 * dt + 1e-6, `${cause} doubles the remaining time`);
    } else {
      assert.equal(holder.chokeCooldownPending, false);
      assert.ok(Math.abs(holder.chokeCD - 2 * before) < 1e-6, cause);
    }
    const remaining = holder.chokeCD;
    holder.finishChokeCooldown();
    assert.equal(holder.chokeCD, remaining, 'cleanup cannot double it a second time');
  }
  Game.fighters = [];
  const f = fighter(400, 1), o = fighter(600, -1); disableAI(f, o);
  const random = Math.random;
  try {
    Math.random = () => .5;
    assert.equal(f.startBoxing(), true); assert.equal(f.boxCD, 1.75);
    f.state = 'idle'; f.boxing = false;
    f.startDash(1); assert.equal(f.dashCD, .6);
  } finally { Math.random = random; }
});

test('a counterthrow carries the attacker over a shoulder, releases midway, and damages them only on landing', () => {
  for (const dt of [1 / 30, 1 / 60, 1 / 120]) for (const dir of [1, -1]) for (const reverseOrder of [false, true]) {
    Game.fighters = [];
    const { holder, victim } = heldPair({ dir, reverseOrder, dt });
    holder.beginCounter();
    assert.equal(holder.state, 'counter_carried');
    assert.equal(victim.state, 'counter_throw');
    const startY = holder.rig.pel.y;
    tick(.24, dt);
    assert.equal(holder.state, 'counter_carried');
    assert.ok(holder.rig.pel.y < startY - 35, 'attacker lifts over the shoulder');
    assert.ok(Math.abs(holder.x - holder.rig.pel.x) < 1, 'hit detection follows the carried body');
    assert.ok(distance(victim.rig.wN, holder.rig.pel) < 16, 'thrower grips the carried body');
    assert.ok(distance(victim.rig.wF, holder.rig.pel) < 16, 'both hands stay in contact before release');
    assert.equal(holder.hp, 100, 'no fall damage before release');
    advanceUntil(() => holder.state === 'ragdoll', Math.ceil(1 / dt), dt);
    assert.equal(victim.counterReleased, true);
    assert.equal(holder.chokeTarget, null);
    assert.equal(victim.chokedBy, null);
    const rag = holder.rag, px = rag.p.pel.x;
    assert.equal(holder.hp, 100);
    advanceUntil(() => holder.hp < 100, Math.ceil(4 / dt), dt);
    assert.equal(holder.hp, 92);
    assert.equal(holder.fallDamage, null);
    assert.ok(Math.abs(rag.p.pel.x - px) > 5, 'after release, the body moves under independent physics');
    tick(.6, dt);
    assert.equal(holder.hp, 92, 'fall damage is applied once');
  }
});

test('counterthrow fall damage can KO without replacing the airborne ragdoll', () => {
  const { holder, victim } = heldPair();
  holder.hp = 6;
  holder.beginCounter();
  advanceUntil(() => holder.state === 'ragdoll', 60);
  const rag = holder.rag;
  advanceUntil(() => holder.hp <= 0, 240);
  assert.equal(holder.rag, rag);
  assert.equal(Game.koCount, 1);
  assert.equal(victim.chokedBy, null);
});

test('a third fighter can interrupt a counter before release without leaving anyone pinned', () => {
  const { holder, victim } = heldPair();
  const third = fighter(300, 1);
  disableAI(third);
  holder.beginCounter();
  tick(.12);
  victim.takeHit(third, punch);
  assert.equal(holder.chokeTarget, null);
  assert.equal(victim.chokedBy, null);
  assert.notEqual(holder.state, 'counter_carried');
  assert.equal(victim.state, 'hit');
  assert.equal(holder.fallDamage, null);
  tick(.3);
  assert.notEqual(holder.state, 'counter_carried');
});

test('other fighters collide with but do not separate a held pair, including near a wall', () => {
  for (const dir of [1, -1]) {
    Game.fighters = [];
    const { holder, victim } = heldPair({ dir });
    // Put the restrained fighter at the edge and keep the pair together.
    victim.x = dir > 0 ? victim.maxX : victim.minX;
    holder.x = victim.x - dir * 48;
    const intruder = fighter(holder.x - dir * 12, dir);
    disableAI(intruder);
    for (let i = 0; i < 40; i++) {
      Game.update(1 / 60);
      assert.ok(Math.abs((victim.x - holder.x) * dir - 48) < .01);
      assert.ok(holder.x >= holder.minX && holder.x <= holder.maxX);
      assert.ok(victim.x >= victim.minX && victim.x <= victim.maxX);
    }
    assert.ok(Math.abs(intruder.x - holder.x) >= 40, 'third fighter is pushed away, not the attached pair');
  }
});

test('removed Jane hypnosis, intrinsic pistol and grounded leg-grab stay absent while Jane remains playable', () => {
  assert.doesNotMatch(source, /hypno|trance|mental|janeGun|janePistol|droppedgun|grab_prep|grab_throw|grabtarget|grabbedby/i);
  const jane = fighter(450, 1, 'jane');
  assert.equal(jane.skin, 'jane');
  assert.equal(jane.hp, 100);
  jane.startAttack(0);
  assert.equal(jane.atk.n, 'jab');
});

test('seeded autonomous fights actually use the new moves without leaving dangling holds', () => {
  const counts = { boxing: 0, guard: 0, guardHits: 0, stumble: 0, flank: 0, choke: 0, counter: 0, thrown: 0, completed: 0 };
  const methods = {
    startBoxing: 'boxing', startGuard: 'guard', startOverextend: 'stumble',
    startFlank: 'flank', startChoke: 'choke', beginCounter: 'counter', releaseCounter: 'thrown',
  };
  const originals = Object.fromEntries(Object.keys(methods).map(name => [name, Fighter.prototype[name]]));
  const originalHit = Fighter.prototype.takeHit;
  try {
    for (const [method, key] of Object.entries(methods)) {
      Fighter.prototype[method] = function (...args) {
        const before = this.state;
        const result = originals[method].apply(this, args);
        if (result === true || (result === undefined && this.state !== before)) counts[key]++;
        if (method === 'releaseCounter' && this.counterReleased) counts[key]++;
        return result;
      };
    }
    Fighter.prototype.takeHit = function (...args) {
      const guarded = this.state === 'guard';
      const result = originalHit.apply(this, args);
      if (guarded && (this.state === 'guard' || this.state === 'guard_recoil')) counts.guardHits++;
      return result;
    };
    for (const seed of [19, 31, 57, 83, 101, 133, 177, 251]) {
      seedRandom(seed);
      Game.init();
      const last = new Map();
      for (let frame = 0; frame < 120 * 60; frame++) {
        Game.update(1 / 60);
        for (const f of Game.fighters) {
          if (last.get(f.id) === 'choked' && f.state === 'ragdoll' && f.hp > 0) counts.completed++;
          last.set(f.id, f.state);
          assert.ok(Number.isFinite(f.x) && Number.isFinite(f.y) && f.hp >= 0);
          if (f.state === 'choke') {
            assert.equal(f.chokeTarget?.chokedBy, f);
            assert.equal(f.chokeTarget?.state, 'choked');
          }
          if (f.state === 'choked') {
            assert.equal(f.chokedBy?.chokeTarget, f);
            assert.equal(f.chokedBy?.state, 'choke');
          }
          if (f.state === 'counter_carried') {
            assert.equal(f.chokeTarget?.state, 'counter_throw');
            assert.equal(f.chokeTarget?.chokedBy, f);
          }
        }
        if (frame % 600 === 0) Game.render();
      }
    }
    console.log('autonomous combat events:', counts);
    for (const [key, count] of Object.entries(counts)) assert.ok(count > 0, `${key} did not occur in unattended fights`);
  } finally {
    for (const [name, original] of Object.entries(originals)) Fighter.prototype[name] = original;
    Fighter.prototype.takeHit = originalHit;
  }
});

test('an interrupted boxing combo never fires the queued second punch', () => {
  for (const lethal of [false, true]) {
    Game.fighters = []; Game.koCount = 0;
    const boxer = fighter(400, 1), opponent = fighter(520, -1);
    disableAI(boxer, opponent);
    assert.equal(boxer.startBoxing(), true);
    tick(.2);
    const stamp = boxer.atkStamp;
    if (lethal) boxer.hp = 3;
    boxer.takeHit(opponent, punch);
    assert.equal(boxer.boxing, false);
    if (lethal) assert.ok(['ragdoll', 'stagger_fall'].includes(boxer.state), 'lethal hits may stagger before falling');
    else assert.equal(boxer.state, 'hit');
    tick(1);
    assert.equal(boxer.atkStamp, stamp, 'interrupted second punch must not fire later');
    assert.equal(Game.koCount, lethal ? 1 : 0);
  }
});

test('an attacker can voluntarily release a choke before its full duration', () => {
  const { holder, victim } = heldPair();
  holder.chokeReleaseAt = holder.st + .2;
  const hp = victim.hp;
  tick(.3);
  assert.equal(holder.state, 'idle');
  assert.equal(holder.chokeTarget, null);
  assert.equal(victim.chokedBy, null);
  assert.notEqual(victim.state, 'ragdoll');
  assert.ok(victim.hp > hp - 1, 'early release should do only light passive damage');
});

test('simultaneous choke pairs stay independent when a third party interrupts only one', () => {
  const first = heldPair({ dir: 1 });
  first.holder.x -= 220; first.victim.x -= 220;
  first.victim.buildRig(0); first.holder.buildRig(0);
  const second = heldPair({ dir: -1, reverseOrder: true });
  tick(.25);
  assert.equal(first.holder.chokeTarget, first.victim);
  assert.equal(second.holder.chokeTarget, second.victim);
  assert.equal(first.victim.chokedBy, first.holder);
  assert.equal(second.victim.chokedBy, second.holder);
  const third = fighter(120, 1, 'saul'); disableAI(third);
  first.holder.takeHit(third, punch);
  assert.equal(first.holder.chokeTarget, null);
  assert.equal(first.victim.chokedBy, null);
  assert.equal(second.holder.chokeTarget, second.victim);
  assert.equal(second.victim.chokedBy, second.holder);
  tick(.25);
  assert.equal(second.holder.state, 'choke');
  assert.equal(second.victim.state, 'choked');
});

test('interrupting the carried fighter starts ragdoll at its current airborne position', () => {
  const { holder, victim } = heldPair();
  const third = fighter(250, 1, 'saul'); disableAI(third);
  holder.beginCounter(); tick(.24);
  const p = { ...holder.rig.pel };
  holder.takeHit(third, launchPunch);
  assert.equal(holder.state, 'ragdoll');
  assert.equal(holder.chokeTarget, null);
  assert.equal(victim.chokedBy, null);
  assert.notEqual(victim.state, 'counter_throw');
  assert.ok(distance(holder.rag.p.pel, p) < 1, 'no teleport to the pre-throw position');
  assert.equal(holder.fallDamage, null, 'an interrupted counter must not deal delayed fall damage');
});

test('portrait sizing keeps the full lower arena visible and vertically letterboxed', () => {
  const oldWidth = innerWidth, oldHeight = innerHeight;
  try {
    globalThis.innerWidth = 390; globalThis.innerHeight = 844;
    Game.resize();
    assert.equal(Game.W, 800);
    assert.ok(parseFloat(Game.cv.style.width) <= innerWidth + .01);
    assert.ok(parseFloat(Game.cv.style.height) < innerHeight);
    assert.ok(parseFloat(Game.cv.style.top) > 0);
    assert.ok(Math.abs(parseFloat(Game.cv.style.top) * 2 + parseFloat(Game.cv.style.height) - innerHeight) < .01);
    const a = fighter(80, 1), b = fighter(Game.W - 80, -1);
    assert.ok(a.x >= 70 && b.x <= Game.W - 70);
    Game.render();
  } finally {
    globalThis.innerWidth = oldWidth; globalThis.innerHeight = oldHeight;
    Game.resize();
  }
});

test('upstream character weight affects walking speed and ragdoll launch', () => {
  const light = fighter(350, 1, 'saul'), heavy = fighter(620, -1, 'homelander');
  disableAI(light, heavy);
  assert.ok(light.speedMul() > heavy.speedMul(), 'lighter fighter walks faster');
  // Equal impulses and random spin: the heavier body should move less.
  Math.random = () => .5;
  light.toRagdoll(400, 400); heavy.toRagdoll(400, 400);
  const lightImpulse = light.rag.p.pel.x - light.rag.p.pel.px;
  const heavyImpulse = heavy.rag.p.pel.x - heavy.rag.p.pel.px;
  assert.ok(lightImpulse > heavyImpulse, 'heavier fighter receives less ragdoll velocity');
});

test('body-attached blood marks survive movement and clear with blood', () => {
  const f = fighter(480, 1, 'negan'); disableAI(f);
  f.addBloodStain(f.rig.head.x, f.rig.head.y - 6);
  assert.equal(f.bloodStains.length, 1);
  assert.equal(f.bloodStains[0].layer, 'head');
  tick(.5);
  assert.ok(f.bloodStains[0].age > 0);
  Game.render();
  assert.ok([...Game.headLayer.ctx.stats.colors].some(c => typeof c === 'string' && c.startsWith('rgb(1')));
  Game.clearBlood();
  assert.equal(f.bloodStains.length, 0);
});

test('explicit character selection spawns the requested fighter', () => {
  for (const [skin, label] of [
    ['jane', 'ПАТРИК ДЖЕЙН'], ['negan', 'НИГАН'], ['homelander', 'ХОУМЛЕНДЕР'],
    ['walt', 'УОЛТЕР'], ['saul', 'СОЛ'],
  ]) {
    const selected = Game.spawnFighter(360, 1, 0, skin);
    assert.equal(selected.skin, skin);
    assert.ok(selected.name.includes(label));
    assert.equal(Game.fighters.at(-1), selected);
  }
});

// Settle the physics in isolation so the old automatic get-up timer does not
// remove the ragdoll before a test can inspect it.
function sleepingBody(f, vx = 0, dt = 1 / 60) {
  f.toRagdoll(vx, 220);
  const r = f.rag;
  for (let i = 0; i < 360 && !r.sleeping; i++) r.update(dt);
  assert.equal(r.sleeping, true, 'ragdoll must settle');
  f.buildRig(dt);
  return r;
}
function ragSnapshot(r) {
  return Object.fromEntries(Object.entries(r.p).map(([k, p]) => [k, [p.x, p.y, p.px, p.py]]));
}

test('ragdolls follow the impulse, come to rest, and do not drift or fly across the arena', () => {
  const zeroSides = new Set();
  for (const dt of [1 / 30, 1 / 60, 1 / 120]) for (const dir of [1, -1]) {
    for (const vx of [-200, 0, 200]) for (const seed of [137, 274, 411, 548]) {
      seedRandom(seed);
      Game.fighters = [];
      const f = fighter(480, dir, 'jane'); disableAI(f);
      const random = Math.random;
      if (vx === 0) Math.random = () => seed % 2 ? .1 : .9;
      try { f.toRagdoll(vx, 220); } finally { Math.random = random; }
      const r = f.rag, start = r.p.pel.x;
      let x2 = start;
      for (let i = 0; i < Math.round(8 / dt); i++) {
        r.update(dt);
        if (i === Math.round(2 / dt) - 1) x2 = r.p.pel.x;
        for (const p of Object.values(r.p)) {
          assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y));
          assert.ok(p.y <= f.gy - p.r + 1e-6, 'joint must stay above the floor');
          assert.ok(Math.hypot(p.x - p.px, p.y - p.py) * 120 <= 541, 'solver velocity stays bounded');
        }
      }
      assert.equal(r.sleeping, true, `body should settle: ${dir}, ${vx}, ${dt}, ${seed}`);
      assert.ok(Math.abs(r.p.pel.x - x2) < 5, 'a settled body must not crawl across the floor');
      assert.ok(Math.abs(r.p.pel.x - start) < (vx ? 130 : 35), 'no spontaneous long-distance launch');
      const headOffset = r.p.head.x - r.p.pel.x;
      if (vx) assert.equal(Math.sign(headOffset), Math.sign(vx), 'head falls in the impulse direction');
      else zeroSides.add(Math.sign(headOffset));
    }
  }
  assert.deepEqual(zeroSides, new Set([-1, 1]), 'no-impulse falls can face either way');
});

test('a real laser hit wakes a sleeping ragdoll without reviving a corpse', () => {
  const v = fighter(460, 1), a = fighter(700, -1, 'homelander'); disableAI(v, a);
  const r = sleepingBody(v, -100);
  const old = ragSnapshot(r);
  v.takeLaser(a, { x: v.rig.head.x, y: v.rig.head.y - 6 }, false);
  assert.equal(r.sleeping, false);
  assert.notDeepEqual(ragSnapshot(r), old, 'a laser applies an actual impulse');
  assert.ok(v.hp < 100);
});

test('strong front hits sometimes stagger backward before a knockout or temporary ragdoll', () => {
  for (const lethal of [false, true]) for (const dir of [1, -1]) {
    Game.fighters = [];
    const v = fighter(480, dir), a = fighter(480 + dir * 90, -dir, 'negan'); disableAI(v, a);
    if (lethal) v.hp = 5;
    const x = v.x, rand = Math.random;
    try { Math.random = () => 0; v.takeHit(a, launchPunch); } finally { Math.random = rand; }
    assert.equal(v.state, 'stagger_fall');
    assert.equal(v.rag, null);
    assert.equal(v.hp <= 0, lethal);
    tick(.35);
    assert.ok((v.x - x) * dir < -8, 'the stagger steps away from the incoming hit');
    advanceUntil(() => v.state === 'ragdoll', 240);
    const r = v.rag;
    for (let i = 0; i < 150; i++) r.update(1 / 60);
    assert.ok((r.p.head.x - r.p.pel.x) * dir < -25, 'the delayed fall ends on the back');
  }
  Game.fighters = [];
  const v = fighter(480, 1), a = fighter(570, -1); disableAI(v, a);
  const rand = Math.random;
  try { Math.random = () => .99; v.takeHit(a, launchPunch); } finally { Math.random = rand; }
  assert.equal(v.state, 'ragdoll', 'the ordinary immediate fall remains possible');
});

test('the slightly higher stagger chance applies to knockdowns and some ordinary lethal front hits', () => {
  for (const lethal of [false, true]) for (const [roll, expected] of [[.35, 'stagger_fall'], [.41, 'ragdoll']]) {
    Game.fighters = [];
    const victim = fighter(480, 1), attacker = fighter(570, -1); disableAI(victim, attacker);
    if (lethal) victim.hp = 5;
    const random = Math.random;
    try { Math.random = () => roll; victim.takeHit(attacker, lethal ? punch : launchPunch); }
    finally { Math.random = random; }
    assert.equal(victim.state, expected, `${lethal ? 'lethal' : 'knockdown'} at ${roll}`);
    assert.equal(victim.hp <= 0, lethal);
  }
});

function hangingPair({ index = 1, dir = 1, skin = 'jane' } = {}) {
  Game.init(); Game.autoSpawn = false; Game.fighters = [];
  const lamp = Game.lamps[index];
  const f = fighter(lamp.x, dir, skin);
  const o = fighter(Math.max(80, Math.min(Game.W - 80, lamp.x + (dir > 0 ? 240 : -240))), -dir, 'walt');
  disableAI(f, o);
  assert.equal(f.startLampJump(lamp), true);
  advanceUntil(() => f.state === 'lamp_hang', 100);
  f.lampAction = 'hide'; f.lampStamina = 9; f.lampBreakAt = Infinity;
  tick(.15);
  return { f, o, lamp };
}

test('lamps stay attached, remain randomly high, and survive resize', () => {
  const heights = new Set();
  for (let i = 0; i < 5; i++) {
    seedRandom(1000 + i); Game.init(); Game.autoSpawn = false;
    assert.equal(Game.lamps.length, 3);
    for (const lamp of Game.lamps) {
      heights.add(Math.round(lamp.y));
      assert.ok(lamp.y > 0 && lamp.y <= Game.H / 2);
      assert.ok(lamp.anchorY < 0 && lamp.length > lamp.y, 'rope continues beyond the top edge');
      assert.equal(Game.detachLamp(lamp), false, 'fixtures cannot be detached');
      assert.equal(lamp.detached, false);
    }
    assert.equal(Game.detachedLamps, 0);
  }
  assert.ok(heights.size > 3, 'heights are not fixed decorations');
  const lamps = [...Game.lamps], oldWidth = innerWidth, oldHeight = innerHeight;
  try {
    globalThis.innerWidth = 390; globalThis.innerHeight = 844; Game.resize();
    assert.deepEqual(Game.lamps, lamps);
    assert.ok(lamps.every(l => !l.detached && l.y <= Game.H / 2));
    assert.equal(Game.detachedLamps, 0);
    Game.render();
  } finally { globalThis.innerWidth = oldWidth; globalThis.innerHeight = oldHeight; Game.resize(); }
});

test('an undetached lamp swings as a damped pendulum and never falls below mid-screen', () => {
  const lamp = Game.lamps[1];
  lamp.theta = 0; lamp.omega = .8;
  const initial = lamp.omega ** 2, startX = lamp.x;
  let maxTravel = 0;
  for (let i = 0; i < 600; i++) {
    lamp.update(1 / 60, Game);
    maxTravel = Math.max(maxTravel, Math.abs(lamp.x - startX));
    assert.ok(lamp.y <= Game.H / 2);
  }
  const energy = lamp.omega ** 2 + 1800 / lamp.length * lamp.theta ** 2;
  assert.ok(maxTravel > 15, 'the lamp has visible inertia');
  assert.ok(energy < initial * .03, `swing should damp out: ${energy}`);
});

test('every hero holds the moving lamp naturally with both hands throughout a pull-up', () => {
  for (const skin of ['jane', 'negan', 'homelander', 'walt', 'saul']) for (const index of [0, 1, 2]) for (const dir of [1, -1]) {
    const { f, lamp } = hangingPair({ skin, index, dir });
    assert.equal(lamp.occupant, f);
    assert.ok(f.y > 0 && f.lampStamina > 0);
    f.lampAction = 'pullup'; f.lampDiveAt = Infinity; f.st = 0;
    let maxGap = -Infinity, minGap = Infinity;
    for (let frame = 0; frame < 85; frame++) {
      Game.update(1 / 60);
      const p = lamp.grip(), gap = f.rig.sh.y - p.y;
      maxGap = Math.max(maxGap, gap); minGap = Math.min(minGap, gap);
      for (const hand of ['wN', 'wF']) assert.ok(distance(f.rig[hand], p) < 6, `${skin} ${dir}: ${hand} keeps its grip`);
      if (f.st > .3) assert.ok((p.x - f.rig.head.x) * dir > 20, 'the face stays visible beside the rope');
    }
    assert.ok(maxGap - minGap > 15, `pull-up must raise the shoulders: ${skin} ${dir}`);
    assert.ok(Math.abs(lamp.theta) > .001 || Math.abs(lamp.omega) > .001, 'grabbing sets the lamp in motion');
    Game.render();
  }
});

test('grabbing the rope transitions smoothly without teleporting the upper body', () => {
  for (const dt of [1 / 30, 1 / 60, 1 / 120]) for (const dir of [1, -1]) {
    Game.init(); Game.autoSpawn = false; Game.fighters = [];
    const lamp = Game.lamps.reduce((a, b) => a.y < b.y ? a : b);
    const f = fighter(lamp.x, dir), o = fighter(lamp.x + dir * 240, -dir); disableAI(f, o);
    assert.equal(f.startLampJump(lamp), true);
    let transition = 0, next = 0;
    for (let i = 0; i < Math.ceil(2 / dt); i++) {
      const before = { ...f.rig.sh }, was = f.state;
      Game.update(dt);
      if (was === 'lamp_jump' && f.state === 'lamp_hang') {
        transition = distance(before, f.rig.sh);
        const first = { ...f.rig.sh }; Game.update(dt); next = distance(first, f.rig.sh);
        break;
      }
    }
    assert.equal(f.state, 'lamp_hang');
    assert.ok(transition < 35 && next < 22, `grab should be continuous at ${dt}: ${transition}, ${next}`);
  }
});

test('a small physical swing and pull-up lead to a jump, with finite stamina and the old dive still available', () => {
  for (const dt of [1 / 30, 1 / 60, 1 / 120]) {
    const { f, o, lamp } = hangingPair();
    f.lampAction = 'pullup'; f.lampDiveAt = 1.8; f.st = 0;
    const startX = lamp.x, random = Math.random;
    let travel = 0, bent = false;
    try {
      Math.random = () => .99; // choose an ordinary jump, not the optional dive
      while (f.state === 'lamp_hang') {
        Game.update(dt);
        travel = Math.max(travel, Math.abs(lamp.x - startX));
        if (f.state === 'lamp_hang' && f.st > .65 && f.st < 1) {
          bent ||= kneeAngle(f.rig.sh, f.rig.eN, f.rig.wN) < 90;
          assert.ok(distance(f.rig.wN, lamp.grip()) < 6 && distance(f.rig.wF, lamp.grip()) < 6);
        }
      }
    } finally { Math.random = random; }
    assert.ok(bent, 'both arms bend when the body is pulled up');
    assert.ok(travel > 5 && travel < 80, `the swing is visible but gentle: ${travel}`);
    assert.equal(f.state, 'air'); assert.equal(f.dive, false);
    assert.ok(f.vy > 0 && f.vx * f.dir > 0, 'release is an intentional jump');
    assert.equal(lamp.occupant, null);
    assert.ok(o.hp > 0);
  }
  {
    const { f, lamp } = hangingPair();
    f.lampAction = 'hide'; f.lampStamina = .05;
    tick(.2);
    assert.notEqual(f.state, 'lamp_hang', 'stamina cannot last forever');
    assert.equal(lamp.occupant, null);
  }
  {
    const { f, o, lamp } = hangingPair();
    o.x = f.x + 125; o.buildRig(1 / 60);
    f.lampAction = 'dive'; f.lampDiveAt = .1; f.st = 0;
    advanceUntil(() => f.state === 'air' && f.dive, 60);
    assert.equal(lamp.occupant, null);
    assert.ok(f.vx > 0, 'the fighter jumps toward the opponent');
    advanceUntil(() => o.hp < 100 || !f.dive, 120);
    assert.ok(o.hp < 100, 'a well-timed lamp dive can hit the opponent');
  }
});

test('the lamp shade and rope render on a dedicated pixel-resolution layer', () => {
  assert.equal(Game.lampLayer.scale, .5, 'lamp art uses the fixed world-space pixel grid');
  const before = Game.lampLayer.ctx.stats.fillRect;
  Game.render();
  assert.ok(Game.lampLayer.ctx.stats.fillRect - before >= Game.lamps.length * 10, 'the shade has stepped pixel detail');
  assert.ok(Game.lampLayer.ctx.stats.colors.has('#ffe0a0'));
  assert.ok(Game.lampLayer.ctx.stats.stroke >= Game.lamps.length, 'the suspension rope is rendered on the same layer');
  assert.equal(Game.detachLamp(Game.lamps[0]), false);
  Game.render();
  assert.ok(Game.lampLayer.ctx.stats.colors.has('#ffe0a0'), 'the fixture stays lit and attached');
});

test('a hit, laser or KO during a lamp jump or hang releases the rope and starts airborne ragdoll', () => {
  for (const phase of ['jump', 'hang']) for (const attack of ['punch', 'laser', 'ko']) {
    let f, o, lamp;
    if (phase === 'hang') ({ f, o, lamp } = hangingPair());
    else {
      Game.fighters = [];
      lamp = Game.lamps.reduce((a, b) => a.y < b.y ? a : b);
      f = fighter(lamp.x, 1); o = fighter(lamp.x + 100, -1, 'homelander'); disableAI(f, o);
      assert.equal(f.startLampJump(lamp), true);
      tick(1 / 60);
      assert.equal(f.state, 'lamp_jump');
    }
    const p = { ...f.rig.pel };
    if (attack === 'ko') f.hp = 1;
    if (attack === 'laser') f.takeLaser(o, { x: f.rig.head.x, y: f.rig.head.y - 6 }, true);
    else f.takeHit(o, punch);
    assert.equal(f.state, 'ragdoll', `${phase} ${attack}`);
    assert.equal(f.lampRef, null);
    assert.equal(f.lampGoal, null);
    assert.equal(lamp.occupant, null);
    assert.ok(distance(f.rag.p.pel, p) < 1, 'fall starts from the current airborne pose');
  }
});

test('another fighter can pull a hanging opponent down; interruption cancels the grab', () => {
  {
    const { f, o, lamp } = hangingPair();
    o.x = f.x + 65; o.buildRig(1 / 60);
    assert.equal(o.startLampPull(f), true);
    const initialOmega = lamp.omega;
    advanceUntil(() => f.state === 'ragdoll', 100);
    assert.equal(lamp.occupant, null);
    assert.equal(f.lampRef, null);
    assert.equal(f.fallDamage?.source, o);
    assert.ok(f.rag.p.pel.y - f.rag.p.pel.py > 0, 'the pull initially accelerates downward');
    assert.notEqual(lamp.omega, initialOmega, 'the tug adds swing to the freed lamp');
    advanceUntil(() => f.fallDamage === null, 180);
    assert.equal(f.hp, 97, 'landing applies the small pull-down damage once');
  }
  {
    const { f, o, lamp } = hangingPair();
    o.x = f.x + 65; o.buildRig(1 / 60);
    const third = fighter(o.x + 85, -1, 'saul'); disableAI(third);
    assert.equal(o.startLampPull(f), true);
    o.takeHit(third, punch);
    assert.equal(o.state, 'hit');
    assert.equal(o.lampPullTarget, null);
    tick(.6);
    assert.equal(f.state, 'lamp_hang');
    assert.equal(lamp.occupant, f);
  }
});

test('the AI can ignore, try to pull, or attempt to strike a hanging opponent', () => {
  for (const [roll, expected] of [[.1, 'ignore'], [.5, 'pull'], [.9, 'strike']]) {
    const { f, o } = hangingPair();
    o.x = f.x + 65; o.buildRig(1 / 60); o.guardCD = 99; o.boxCD = 99;
    // Restore the real autonomous decision function for this fighter.
    delete o.autopilot.update;
    const ai = o.autopilot;
    ai.attackWait = 0; ai.farCD = ai.lampCheck = 100;
    const rand = Math.random;
    try { Math.random = () => roll; ai.update(1 / 60, o, f, Game.fighters); } finally { Math.random = rand; }
    assert.equal(ai.hangResponse, expected);
    if (expected === 'ignore') assert.equal(o.ctrl.punch, false);
    if (expected === 'pull') assert.equal(o.state, 'lamp_pull');
    if (expected === 'strike') assert.equal(o.ctrl.punch, true);
  }
});

test('occupied lamps cannot detach, while removing a rope cannot leave a dangling reference', () => {
  const { f, lamp } = hangingPair();
  assert.equal(Game.detachLamp(lamp), false);
  f.lampBreakAt = 0; tick(.3); // even a stale break timer cannot detach it
  assert.equal(f.state, 'lamp_hang'); assert.equal(f.lampRef, lamp);
  assert.ok(lamp.riders.has(f)); assert.equal(lamp.detached, false);
  assert.equal(Game.detachedLamps, 0);
  Game.lamps.splice(Game.lamps.indexOf(lamp), 1);
  tick(.1);
  assert.notEqual(f.state, 'lamp_hang'); assert.equal(f.lampRef, null);
  assert.equal(lamp.occupant, null);
});

test('the AI rarely decides to approach and jump for an available lamp', () => {
  const lamp = Game.lamps[1], f = fighter(lamp.x - 65, 1), o = fighter(lamp.x + 260, -1);
  disableAI(o);
  const ai = f.autopilot;
  ai.attackWait = ai.farCD = 100; ai.lampCheck = 0;
  const rand = Math.random;
  try { Math.random = () => .9; ai.update(1 / 60, f, o, Game.fighters); } finally { Math.random = rand; }
  assert.equal(ai.mode, 'engage', 'choosing a lamp is not mandatory');
  ai.lampCheck = 0;
  try { Math.random = () => 0; ai.update(1 / 60, f, o, Game.fighters); } finally { Math.random = rand; }
  assert.equal(ai.mode, 'lamp_approach');
  assert.equal(ai.lampTarget, lamp);
  advanceUntil(() => f.state === 'lamp_hang', 240);
  assert.equal(lamp.occupant, f);
  assert.ok(ai.lampCheck > 10, 'the AI cannot immediately spam a new attempt');
});

test('grabbing any number of times never schedules a lamp detachment', () => {
  const lamp = Game.lamps[1], f = fighter(lamp.x, 1);
  seedRandom(43210);
  for (let i = 0; i < 1000; i++) {
    f.state = 'lamp_jump'; f.lampGoal = lamp; f.vx = 0; lamp.occupant = null; lamp.omega = 0;
    assert.equal(f.grabLamp(lamp), true);
    assert.equal(f.lampBreakAt, Infinity);
    f.clearLamp();
  }
  assert.equal(lamp.detached, false); assert.equal(Game.detachedLamps, 0);
});

test('even the highest rope can be grabbed from the floor at common frame rates', () => {
  for (const dt of [1 / 30, 1 / 60, 1 / 120]) for (const dir of [1, -1]) {
    Game.init({ sandbox: true });
    const lamp = Game.lamps[1]; lamp.length = 130 - lamp.anchorY; lamp.theta = lamp.omega = 0; lamp.resize(Game.W);
    const f = fighter(lamp.x, dir); disableAI(f);
    assert.ok(f.startLampJump(lamp));
    advanceUntil(() => f.state === 'lamp_hang', Math.ceil(2 / dt), dt);
    assert.equal(f.lampRef, lamp); assert.ok(lamp.riders.has(f));
  }
});

test('grounded temporary knockdowns have bounded ordinary, stunned and fast recovery timing', () => {
  for (const scenario of [
    { t: .89, settle: .36, expected: 'ragdoll' },
    { t: .91, settle: .36, expected: 'getup' },
    { t: 1.34, settle: .36, scale: 1.5, expected: 'ragdoll' },
    { t: 1.36, settle: .36, scale: 1.5, expected: 'getup' },
    { t: 1.89, settle: 0, expected: 'ragdoll' },
    { t: 1.91, settle: 0, expected: 'getup' },
    { t: .36, settle: .09, fast: true, expected: 'getup' },
    { t: .91, settle: 0, fast: true, expected: 'getup' },
    { t: 10, settle: 0, fast: true, grounded: false, expected: 'ragdoll' },
  ]) {
    Game.fighters = [];
    const f = fighter(480, 1); disableAI(f);
    f.fastGetup = !!scenario.fast;
    f.toRagdoll(0, 220);
    const r = f.rag;
    r.t = scenario.t; r.settle = scenario.settle; r.stunScale = scenario.scale || 1;
    // Isolate the state machine from the physics step to test the thresholds.
    r.update = () => {};
    r.grounded = () => scenario.grounded !== false;
    f.update(1 / 60, null, [f]);
    assert.equal(f.state, scenario.expected, JSON.stringify(scenario));
  }
});

test('fighters use only the original get-up animation and do not strike while rising', () => {
  assert.doesNotMatch(source, /groundKick|ground_kick|GROUND_KICK|QUICK_PUSH|QUICK_KIP|quick_getup|quickGetup|bumpFromKip|scramble|tactical_retreat|retreatCheck/);
  assert.equal(typeof Fighter.prototype.startGroundKick, 'undefined');
  assert.equal(typeof Fighter.prototype.quickGetupKind, 'undefined');
  for (const skin of ['jane', 'negan', 'homelander', 'walt', 'saul']) {
    for (const vx of [-200, 200]) {
      Game.fighters = [];
      const f = fighter(480, 1, skin), nearby = fighter(555, -1, 'walt');
      disableAI(f, nearby);
      f.toRagdoll(vx, 220);
      const r = f.rag;
      advanceUntil(() => f.state === 'getup', 300);
      assert.ok(r.t >= .9, 'ordinary recovery keeps the original minimum stun');
      const hp = nearby.hp;
      tick(1);
      assert.equal(f.state, 'getup', 'the regular get-up does not become an escape run');
      assert.equal(nearby.hp, hp, 'getting up cannot damage the nearby opponent');
      advanceUntil(() => f.state === 'idle', 120);
      assert.equal(nearby.hp, hp);
    }
  }
});

test('the AI starts the previous ordinary attack sequence rather than forcing a new finisher', () => {
  for (const skin of ['jane', 'negan', 'homelander']) {
    Game.fighters = [];
    const f = fighter(400, 1, skin), o = fighter(510, -1, 'walt'); disableAI(o);
    const ai = f.autopilot;
    f.boxCD = 100; ai.attackWait = 0; ai.farCD = ai.lampCheck = ai.hopCD = 100;
    const random = Math.random;
    try { Math.random = () => 0; ai.update(1 / 60, f, o, Game.fighters); }
    finally { Math.random = random; }
    assert.equal(f.state, 'idle', 'AI should queue the usual attack instead of starting a finisher');
    assert.equal(f.ctrl.punch, true);
    f.update(1 / 60, o, Game.fighters);
    assert.equal(f.ak, 0);
    assert.equal(f.atk.n, skin === 'negan' ? 'swing' : 'jab');
  }
});

test('the former retreat and wait behavior returns when an opponent is down', () => {
  for (const dir of [1, -1]) for (const run of [false, true]) {
    Game.fighters = [];
    const center = Game.W / 2;
    const victim = fighter(center - dir * 100, dir, 'walt');
    const attacker = fighter(center + dir * 25, -dir, 'jane');
    disableAI(victim);
    victim.toRagdoll(0, 220); victim.rag.stunScale = 100;
    const ai = attacker.autopilot;
    ai.attackWait = ai.farCD = ai.lampCheck = 100;
    ai.hopCD = 100;
    const random = Math.random;
    let roll = 0;
    try { Math.random = () => roll++ === 0 ? 0 : (run ? 0 : .99); ai.update(1 / 60, attacker, victim, Game.fighters); }
    finally { Math.random = random; }
    assert.equal(ai.mode, 'retreat', 'the old downed-opponent retreat can be chosen');
    assert.equal(ai.goalX, dir > 0 ? Game.W - 120 : 120);
    assert.equal(ai.retRun, run);
    ai.update(1 / 60, attacker, victim, Game.fighters);
    assert.equal(attacker.ctrl.mx, dir);
    assert.equal(attacker.ctrl.run, run);
    assert.equal(attacker.ctrl.noFace, true);
    assert.equal(attacker.dir, dir, 'the old retreat turns toward the far end');
    attacker.x = ai.goalX;
    ai.update(1 / 60, attacker, victim, Game.fighters);
    assert.equal(ai.mode, 'wait');
    ai.update(.6, attacker, victim, Game.fighters);
    assert.equal(ai.mode, 'wait', 'the attacker waits for the opponent to rise');
    victim.state = 'idle'; victim.rag = null;
    ai.update(1 / 60, attacker, victim, Game.fighters);
    assert.ok(['engage', 'charge'].includes(ai.mode), 'combat resumes when the opponent is up');
  }
});

test('a downed opponent is not kicked, and the original airborne kick is retained', () => {
  const victim = fighter(400, 1, 'walt'), attacker = fighter(525, -1, 'jane');
  disableAI(victim);
  victim.toRagdoll(0, 220); victim.rag.stunScale = 100;
  const ai = attacker.autopilot;
  ai.attackWait = ai.farCD = ai.lampCheck = ai.hopCD = 100;
  const random = Math.random;
  try { Math.random = () => .99; ai.update(1 / 60, attacker, victim, Game.fighters); }
  finally { Math.random = random; }
  assert.equal(ai.mode, 'keep_distance', 'a fighter can choose to keep a safe distance instead of retreating');
  ai.update(1 / 60, attacker, victim, Game.fighters);
  assert.equal(attacker.ctrl.mx, 1, 'the fighter backs away rather than crowding a fallen opponent');
  for (let i = 0; i < 240; i++) {
    Game.update(1 / 60);
    assert.equal(victim.hp, 100, 'the grounded fighter is never kicked');
    assert.notEqual(attacker.state, 'ground_kick');
  }
  Game.fighters = [];
  const diver = fighter(340, 1, 'jane'), standing = fighter(450, -1, 'walt');
  disableAI(diver, standing);
  diver.startDive();
  advanceUntil(() => standing.hp < 100, 90);
  assert.equal(standing.hp, 90, 'the preexisting flying kick still lands');
});

test('a fighter can keep distance or crouch and creep while watching a downed opponent', () => {
  for (const mode of ['keep_distance', 'inspect_down']) for (const dir of [1, -1]) {
    Game.fighters = [];
    const victim = fighter(480, dir, 'walt'); disableAI(victim);
    const rag = sleepingBody(victim, 0); rag.stunScale = 100; victim.x = rag.p.pel.x;
    const initialDistance = mode === 'keep_distance' ? 75 : 235;
    const attacker = fighter(victim.x + dir * initialDistance, -dir, 'jane');
    const ai = attacker.autopilot;
    ai.retreatP = 0; ai.attackWait = ai.farCD = ai.lampCheck = ai.hopCD = 100;
    const standingPelvis = attacker.rig.pel.y, startX = attacker.x, random = Math.random;
    try { Math.random = () => mode === 'keep_distance' ? .99 : .4; ai.update(1 / 60, attacker, victim, Game.fighters); }
    finally { Math.random = random; }
    assert.equal(ai.mode, mode);
    tick(.5);
    assert.equal(attacker.ctrl.crouch, mode === 'inspect_down');
    assert.ok((attacker.x - startX) * dir * (mode === 'keep_distance' ? 1 : -1) > 10);
    if (mode === 'inspect_down') {
      assert.ok(attacker.rig.pel.y > standingPelvis + 15, 'the watching fighter is visibly crouched');
      assert.ok(Math.abs(attacker.vx) < 80, 'the approach is a careful creep, not a sprint');
    } else assert.ok(Math.abs(attacker.x - victim.x) > initialDistance + 30);
    assert.equal(victim.hp, 100, 'the downed opponent is inspected, never kicked');
    victim.startGetup();
    Game.update(1 / 60);
    assert.equal(attacker.ctrl.crouch, false, 'watching stops as the opponent rises');
    assert.equal(ai.mode, 'engage');
  }
});

test('a runner avoids a living downed obstacle, vaulting only when there is time', () => {
  for (const dt of [1 / 30, 1 / 60, 1 / 120]) for (const dir of [1, -1])
    for (const kind of ['ragdoll', 'getting up']) {
      Game.init({ sandbox: true });
      const body = fighter(480, dir, 'walt'); disableAI(body);
      const rag = sleepingBody(body, 0, dt); body.x = rag.p.pel.x;
      if (kind === 'getting up') body.startGetup(); else rag.stunScale = 100;
      const runner = fighter(body.x - dir * 205, dir, 'jane');
      const enemy = fighter(body.x + dir * 350, -dir, 'saul'); disableAI(enemy);
      runner.state = 'run'; runner.vx = dir * 450;
      const ai = runner.autopilot; ai.setMode('charge'); ai.jumpDist = -1;
      ai.chargeRollDecided = true;
      ai.farCD = ai.lampCheck = ai.hopCD = 100;
      const hp = body.hp; let vaulted = false, crossedLow = false, braked = false;
      let previous = (runner.x - body.x) * dir;
      for (let i = 0; i < Math.ceil(.8 / dt); i++) {
        Game.update(dt);
        vaulted ||= runner.bodyJump;
        braked ||= runner.state === 'idle';
        const progress = (runner.x - body.x) * dir;
        if (['ragdoll', 'getup'].includes(body.state) && previous <= 0 && progress > 0 && runner.y < 30) crossedLow = true;
        previous = progress;
      }
      assert.equal(crossedLow, false, `${kind}/${dir}/${dt}: never sprint through a living body`);
      if (kind === 'ragdoll') assert.ok(vaulted, 'a safely settled body can be jumped');
      else assert.ok(braked && !vaulted, 'do not jump over an opponent who is already rising');
      assert.equal(body.hp, hp);
    }
});

test('a runner brakes and creates space when the last opponent falls', () => {
  for (const dt of [1 / 30, 1 / 60, 1 / 120]) for (const dir of [1, -1]) {
    Game.init({ sandbox: true });
    const body = fighter(480, -dir, 'walt'); disableAI(body);
    sleepingBody(body, 0, dt).stunScale = 100; body.x = body.rag.p.pel.x;
    const runner = fighter(body.x - dir * 165, dir, 'jane');
    runner.state = 'run'; runner.vx = dir * 450; runner.autopilot.setMode('charge');
    let nearest = Infinity;
    for (let i = 0; i < Math.ceil(1.5 / dt); i++) {
      Game.update(dt); nearest = Math.min(nearest, Math.abs(runner.x - body.x));
      assert.equal(body.hp, 100);
    }
    assert.ok(nearest > 105, `${dir}/${dt}: keeps a useful distance instead of running into the body (${nearest})`);
    assert.notEqual(runner.state, 'run');
  }
});

test('only the last living runner may jump a corpse already in their path', () => {
  for (const dt of [1 / 30, 1 / 60, 1 / 120]) for (const dir of [1, -1]) {
    Game.init({ sandbox: true });
    const body = fighter(480, dir, 'walt'); disableAI(body);
    const rag = sleepingBody(body, 0, dt); body.x = rag.p.pel.x; body.hp = 0;
    const runner = fighter(body.x - dir * 125, dir, 'jane');
    runner.state = 'run'; runner.vx = dir * 450; runner.ambientRandom = () => 0;
    const ai = runner.autopilot; ai.wanderAction = 'run'; ai.wanderDir = dir; ai.wanderT = 10;
    let jumped = false, crossed = false, maxY = 0;
    for (let i = 0; i < Math.ceil(1.2 / dt); i++) {
      Game.update(dt);
      if (runner.bodyJump) {
        jumped = true; maxY = Math.max(maxY, runner.y);
        assert.equal(runner.dive, false, 'the optional vault is not the original flying attack');
        crossed ||= (runner.x - body.x) * dir > 20;
      }
      if (jumped && runner.state === 'idle' && !runner.bodyJump) break;
    }
    assert.ok(jumped && crossed && maxY > 35, `${dir}/${dt}: ${jumped}/${crossed}/${maxY}`);
    assert.equal(runner.hp, 100); assert.equal(body.hp, 0); assert.equal(runner.rag, null);
  }
  Game.init({ sandbox: true });
  const body = fighter(480, 1); disableAI(body); sleepingBody(body); body.hp = 0;
  const runner = fighter(body.x - 120, 1); runner.state = 'run'; runner.vx = 450;
  const second = fighter(800, -1); disableAI(second);
  assert.equal(runner.startBodyJump(), false, 'even direct requests cannot jump with two living fighters');
});

test('restored retreat and wait do not prevent a response to a hanging opponent', () => {
  for (const mode of ['retreat', 'wait', 'charge']) {
    const { f, o } = hangingPair();
    o.x = f.x + 65; o.buildRig(1 / 60); o.boxCD = 100;
    delete o.autopilot.update;
    const ai = o.autopilot;
    ai.setMode(mode); ai.attackWait = 0; ai.farCD = ai.lampCheck = 100;
    const random = Math.random;
    try { Math.random = () => .9; ai.update(1 / 60, o, f, Game.fighters); }
    finally { Math.random = random; }
    assert.equal(ai.hangResponse, 'strike');
    assert.equal(ai.mode, 'engage');
    assert.equal(o.ctrl.punch, true, `${mode} must not suppress the lamp response`);
  }
});

test('shoves, holds and body clearing remain safe in a crowded autonomous brawl', () => {
  seedRandom(379); Game.init(); Game.autoSpawn = false; Game.fighters = [];
  for (const [i, skin] of ['jane', 'negan', 'homelander', 'walt', 'saul'].entries()) fighter(120 + i * 175, i < 2 ? 1 : -1, skin);
  let shoves = 0, previous = new Map();
  for (let frame = 0; frame < 90 * 60; frame++) {
    if (frame > 0 && frame % (15 * 60) === 0) Game.spawnFighter(150 + (frame / 60 * 17) % (Game.W - 300));
    if (frame > 0 && frame % (20 * 60) === 0) Game.clearBodies();
    Game.update(1 / 60);
    for (const f of Game.fighters) {
      assert.ok(Number.isFinite(f.x) && Number.isFinite(f.y) && f.hp >= 0);
      if (f.state === 'shove' && previous.get(f.id) !== 'shove') shoves++;
      if (f.state === 'choke') assert.equal(f.chokeTarget?.chokedBy, f);
      if (f.state === 'choked') assert.equal(f.chokedBy?.chokeTarget, f);
      if (f.state === 'lamp_hang') assert.ok(f.lampRef?.riders.has(f));
      if (f.bodyJump) assert.ok(f.state === 'air' && !f.dive);
      previous.set(f.id, f.state);
    }
    for (const lamp of Game.lamps) if (lamp.occupant) assert.ok(Game.fighters.includes(lamp.occupant));
    if (frame % 900 === 0) Game.render();
  }
  assert.ok(shoves > 0, 'close-range pushes also occur with several opponents');
});

test('autonomous fights remain stable and use the new behavior at 30, 60 and 120 FPS', () => {
  for (const dt of [1 / 30, 1 / 60, 1 / 120]) {
    const counts = { shove: 0, guard: 0, watch: 0, kos: 0 };
    for (const seed of [19, 31, 57, 83]) {
      seedRandom(seed); Game.init();
      const previousState = new Map(), previousMode = new Map();
      for (let frame = 0; frame < Math.round(120 / dt); frame++) {
        Game.update(dt);
        for (const f of Game.fighters) {
          assert.ok(Number.isFinite(f.x) && Number.isFinite(f.y) && f.y >= 0 && f.hp >= 0);
          assert.ok(f.x >= f.minX - .01 && f.x <= f.maxX + .01);
          if (f.state === 'shove' && previousState.get(f.id) !== 'shove') counts.shove++;
          if (f.state === 'guard' && previousState.get(f.id) !== 'guard') counts.guard++;
          if (['keep_distance', 'inspect_down'].includes(f.autopilot.mode) && previousMode.get(f.id) !== f.autopilot.mode) counts.watch++;
          if (f.bodyJump) assert.ok(f.state === 'air' && !f.dive, 'a vault cannot turn into the flying kick');
          if (f.state === 'push_stagger') assert.ok(f.st < f.staggerDur + dt, 'a shove reaction cannot get stuck');
          if (f.state === 'choke') assert.equal(f.chokeTarget?.chokedBy, f);
          if (f.state === 'choked') assert.equal(f.chokedBy?.chokeTarget, f);
          if (f.state === 'lamp_hang') {
            assert.ok(f.lampRef?.riders.has(f));
            if (f.st > .3) {
              const p = f.lampRef.point(30 + f.lampClimb);
              assert.ok(distance(f.rig.wN, p) < 7 && distance(f.rig.wF, p) < 7);
            }
          }
          if (f.rag) for (const p of Object.values(f.rag.p)) assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y));
          previousState.set(f.id, f.state); previousMode.set(f.id, f.autopilot.mode);
        }
        for (const lamp of Game.lamps) if (lamp.occupant) assert.equal(lamp.occupant.lampRef, lamp);
        if (frame === 0 || frame === Math.round(60 / dt)) Game.render();
      }
      counts.kos += Game.koCount;
    }
    console.log(`${Math.round(1 / dt)} FPS autonomous events:`, counts);
    for (const [name, count] of Object.entries(counts)) assert.ok(count > 0, `${name} did not occur at ${1 / dt} FPS`);
  }
});

test('seeded unattended fights actually use the new actions while preserving existing mechanics', () => {
  const counts = {
    stagger: 0, staggerKO: 0, kos: 0, getup: 0, jump: 0, verticalChase: 0, grab: 0, pull: 0, dive: 0, lampLeap: 0,
    retreat: 0, wait: 0, keepDistance: 0, inspect: 0, vault: 0, vaultCross: 0,
    shove: 0, shoveAfterHit: 0, shoveContact: 0, shoveFall: 0, shoveRecover: 0, proactiveGuard: 0,
  };
  const names = ['startStagger', 'startGetup', 'startLampJump', 'grabLamp', 'startLampPull', 'releaseLamp',
    'startShove', 'receiveShove', 'startBodyJump', 'startGuard'];
  const original = Object.fromEntries(names.map(name => [name, Fighter.prototype[name]]));
  try {
    for (const name of names) Fighter.prototype[name] = function (...args) {
      const result = original[name].apply(this, args);
      if (name === 'startStagger' && this.state === 'stagger_fall') {
        counts.stagger++;
        if (this.hp <= 0) counts.staggerKO++;
      }
      if (name === 'startGetup' && this.state === 'getup') counts.getup++;
      if (name === 'startLampJump' && result) {
        counts.jump++;
        if (this.autopilot.mode === 'vertical_chase') counts.verticalChase++;
      }
      if (name === 'grabLamp' && result) counts.grab++;
      if (name === 'startLampPull' && result) counts.pull++;
      if (name === 'releaseLamp' && args[0] === 'dive') counts.dive++;
      if (name === 'releaseLamp' && args[0] === 'jump') counts.lampLeap++;
      if (name === 'startShove' && result) {
        counts.shove++;
        if (this.lastHitTarget === args[0] && this.t - this.lastAttackEnd < .8) counts.shoveAfterHit++;
      }
      if (name === 'receiveShove' && result && this.state === 'push_stagger') counts.shoveContact++;
      if (name === 'startBodyJump' && result) counts.vault++;
      if (name === 'startGuard' && result && args[0]?.state !== 'attack') counts.proactiveGuard++;
      return result;
    };
    for (const seed of [19, 31, 57, 83, 101, 133, 177, 251, 277, 301, 389, 491, 601, 701, 809, 907]) {
      seedRandom(seed); Game.init();
      const previousMode = new Map(), previousState = new Map(), vaults = new Map();
      for (let frame = 0; frame < 240 * 60; frame++) {
        Game.update(1 / 60);
        assert.ok(Game.detachedLamps <= 2);
        for (const f of Game.fighters) {
          assert.ok(Number.isFinite(f.x) && Number.isFinite(f.y) && Number.isFinite(f.hp));
          assert.ok(!['ground_kick', 'quick_getup', 'scramble'].includes(f.state));
          assert.notEqual(f.autopilot.mode, 'tactical_retreat');
          if (f.state === 'lamp_hang') {
            assert.ok(f.lampRef && Game.lamps.includes(f.lampRef));
            assert.ok(f.lampRef.riders.has(f));
          }
          if (f.rag) for (const p of Object.values(f.rag.p)) {
            assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y));
          }
          const previous = previousMode.get(f.id), mode = f.autopilot.mode;
          if (mode === 'retreat' && previous !== 'retreat') counts.retreat++;
          if (mode === 'wait' && previous !== 'wait') counts.wait++;
          if (mode === 'keep_distance' && previous !== mode) counts.keepDistance++;
          if (mode === 'inspect_down' && previous !== mode) counts.inspect++;
          if (previousState.get(f.id) === 'push_stagger' && f.state === 'ragdoll') counts.shoveFall++;
          if (previousState.get(f.id) === 'push_stagger' && f.state === 'idle') counts.shoveRecover++;
          if (f.bodyJump && f.autopilot.vaultTarget && !vaults.has(f.id)) {
            vaults.set(f.id, { body: f.autopilot.vaultTarget, side: Math.sign(f.x - f.autopilot.vaultTarget.x), crossed: false });
          }
          const vault = vaults.get(f.id);
          if (vault && f.bodyJump && !vault.crossed && (f.x - vault.body.x) * vault.side < -10) {
            counts.vaultCross++; vault.crossed = true;
          }
          if (!f.bodyJump && vault) vaults.delete(f.id);
          previousMode.set(f.id, mode); previousState.set(f.id, f.state);
        }
        for (const lamp of Game.lamps) {
          if (!lamp.detached) assert.ok(lamp.y <= Game.H / 2);
          if (lamp.occupant) assert.equal(lamp.occupant.lampRef, lamp);
        }
      }
      counts.kos += Game.koCount;
    }
    console.log('autonomous combat and downed-opponent events:', counts);
    for (const [name, count] of Object.entries(counts))
      if (name !== 'vault' && name !== 'vaultCross') assert.ok(count > 0, `${name} never happened autonomously`);
    // Solo corpse-vault opportunities are rare with auto-respawn; deterministic
    // common-FPS tests above verify the action and actual crossing.
    assert.ok(counts.vaultCross <= counts.vault);
    // Pursuit of someone on the upper bridge is purposeful navigation, not a
    // random lamp stunt. Keep the rarity limit on optional same-level jumps.
    const optionalJumps = counts.jump - counts.verticalChase;
    assert.ok(optionalJumps < 35 && optionalJumps < counts.kos * .4,
      'optional lamp stunts stay rare while fighters can pursue up the bridge');
  } finally {
    for (const name of names) Fighter.prototype[name] = original[name];
  }
});

// Injury and the more mobile defensive behavior.
test('Shift commands the first living fighter to crouch, and Homelander lands before lowering', () => {
  for (const dt of [1 / 30, 1 / 60, 1 / 120]) {
    Game.fighters = [];
    const first = fighter(350, 1, 'homelander'), second = fighter(650, -1);
    disableAI(second);
    first.hoverY = 19;
    const standing = first.rig.pel.y;
    Game.shiftCrouch = true;
    Game.update(dt);
    assert.equal(first.ctrl.crouch, true);
    assert.equal(first.crouchActive, false, 'hovering Homelander does not squat in midair');
    assert.ok(first.hoverY > .7);
    advanceUntil(() => first.crouchActive, Math.ceil(.6 / dt), dt);
    assert.ok(first.hoverY <= .7, 'his hover is at the floor before the crouch begins');
    tick(.3, dt);
    assert.ok(first.rig.pel.y > standing + 18, 'the crouch visibly lowers the hips');
    assert.ok((first.rig.sh.x - first.rig.pel.x) * first.dir > 30, 'the torso leans forward');
    assert.equal(second.ctrl.crouch, false, 'only the first living fighter is controlled');
    Game.shiftCrouch = false;
    first.autopilot.update = () => { first.ctrl.crouch = false; };
    tick(.2, dt);
    assert.equal(first.crouchActive, false);
  }
});

test('a committed crouch ducks real bare-handed strikes but not a knee or bat', () => {
  for (const dir of [1, -1]) for (const attack of ['jab', 'cross', 'knee', 'bat']) {
    Game.fighters = [];
    const defender = fighter(440, dir), attacker = fighter(440 + dir * 90, -dir, attack === 'bat' ? 'negan' : 'jane');
    disableAI(defender, attacker);
    defender.ctrl.crouch = true; tick(.25);
    assert.equal(defender.crouchActive, true);
    const hp = defender.hp;
    assert.equal(attacker.startAttack(attack === 'cross' ? 1 : attack === 'knee' ? 2 : 0), true);
    tick(.31);
    if (attack === 'jab' || attack === 'cross') {
      assert.equal(defender.hp, hp, `${attack} should pass over the crouching fighter`);
      assert.equal(attacker.connected, false);
    } else assert.ok(defender.hp < hp, `${attack} is not a bare-handed punch`);
  }
});

test('both extended guard arms visibly wobble after impact and an NPC can shuffle in both directions', () => {
  const defender = fighter(410, 1), attacker = fighter(570, -1); disableAI(defender, attacker);
  assert.equal(defender.startGuard(attacker), true);
  defender.guardMoves = true; defender.guardPhase = 0; defender.guardDur = 2.3;
  tick(.12);
  const before = { N: { ...defender.rig.wN }, F: { ...defender.rig.wF } };
  defender.takeHit(attacker, punch);
  defender.buildRig(1 / 60);
  assert.ok(distance(before.N, defender.rig.wN) > 1, 'near fist reacts to the blocked hit');
  assert.ok(distance(before.F, defender.rig.wF) > 1, 'far fist reacts to the blocked hit');
  assert.ok(defender.guardShakeX >= 3.5 && defender.guardShakeY >= 3);
  Game.hs = 0;
  const positions = [];
  for (let i = 0; i < 100; i++) { Game.update(1 / 60); positions.push(defender.x); }
  const deltas = positions.slice(1).map((x, i) => x - positions[i]);
  assert.ok(deltas.some(d => d > .05) && deltas.some(d => d < -.05), 'guard shuffles forwards and backwards');
  assert.equal(defender.state, 'guard');
});

test('blocked punches and shoves make the torso rock lightly with the hands and then settle', () => {
  for (const dir of [1, -1]) for (const cause of ['punch', 'shove']) {
    Game.fighters = [];
    const defender = fighter(450, dir), attacker = fighter(450 + dir * 75, -dir); disableAI(defender, attacker);
    assert.equal(defender.startGuard(attacker), true);
    defender.guardMoves = false; tick(.2);
    defender.buildRig(0);
    const still = Object.fromEntries(['sh', 'head', 'pel', 'kN', 'kF', 'wN', 'wF'].map(k => [k, { ...defender.rig[k] }]));
    if (cause === 'punch') defender.takeHit(attacker, punch);
    else defender.receiveShove(attacker);
    defender.guardShakeX = 5;
    defender.guardShakePhase = Math.PI / 2 - defender.t * 42;
    defender.buildRig(0);
    const full = distance(still.sh, defender.rig.sh);
    assert.ok(full > 1 && full < 5, `${cause}/${dir}: a small upper-body reaction`);
    assert.ok(distance(still.head, defender.rig.head) > 1, 'head follows the rocking torso');
    assert.ok(distance(still.wN, defender.rig.wN) > 1 && distance(still.wF, defender.rig.wF) > 1);
    for (const k of ['pel', 'kN', 'kF']) assert.ok(distance(still[k], defender.rig[k]) < 1e-6, `${k} stays planted`);
    defender.guardFlinch = .1; defender.buildRig(0);
    assert.ok(distance(still.sh, defender.rig.sh) < full * .6, 'the wobble decays');
    defender.guardFlinch = 0; defender.buildRig(0);
    assert.ok(distance(still.sh, defender.rig.sh) < 1e-6, 'the original guard pose returns');
  }
});

test('a hit on a grounded runner slows them quickly without a fall; a jumping runner falls', () => {
  for (const dt of [1 / 30, 1 / 60, 1 / 120]) for (const a of [punch, launchPunch]) {
    Game.fighters = [];
    const runner = fighter(400, 1), attacker = fighter(600, -1); disableAI(runner, attacker);
    runner.state = 'run'; runner.vx = 480; runner.ctrl.run = true; runner.ctrl.mx = 1;
    runner.takeHit(attacker, a);
    assert.equal(runner.state, 'run_hit_stop'); assert.equal(runner.rag, null);
    const initial = Math.abs(runner.vx), x = runner.x;
    Game.hs = 0;
    tick(.3, dt);
    assert.ok(runner.x > x && Math.abs(runner.vx) < initial * .2, 'forward momentum decays smoothly');
    assert.notEqual(runner.state, 'ragdoll');
    advanceUntil(() => runner.state === 'idle', Math.ceil(1.5 / dt), dt);
    runner.y = .5; runner.vy = 770; runner.state = 'air';
    runner.takeHit(attacker, a);
    assert.equal(runner.state, 'ragdoll', 'even the beginning of a jump is airborne and falls');
    Game.fighters = [];
    const jumper = fighter(400, 1), striker = fighter(600, -1); disableAI(jumper, striker);
    jumper.y = 70; jumper.vy = 100; jumper.state = 'air';
    jumper.takeHit(striker, a);
    assert.equal(jumper.state, 'ragdoll', 'the same hit knocks an airborne fighter down');
  }
});

test('ground wrestling and the underarm lift are removed, while the rear choke remains', () => {
  assert.doesNotMatch(source, /takedown|ground_pin|ground_choke|pinned|lift_hold|lift_jump|lifted|grappleTarget|grappleBy|startLift|startTakedown|low_approach|lift_approach/i);
  for (const skin of ['jane', 'negan', 'homelander', 'walt', 'saul']) {
    Game.fighters = [];
    const f = fighter(400, 1, skin), opponent = fighter(470, -1); disableAI(f, opponent);
    for (const method of ['startTakedown', 'establishPin', 'startGroundChoke', 'startLift', 'releaseGrapple', 'breakGrapple'])
      assert.equal(typeof f[method], 'undefined', `${skin}: ${method} is removed`);
    assert.equal(typeof f.startChoke, 'function');
    assert.equal(typeof f.beginCounter, 'function');
    f.ctrl.crouch = true; tick(.5);
    assert.equal(f.state, 'idle', 'crouching by an opponent cannot start a removed hold');
    assert.equal(opponent.state, 'idle');
  }
});

test('strong impacts and severe falls cause only immediate damage, never bleeding or passive health loss', () => {
  for (const dt of [1 / 30, 1 / 60, 1 / 120]) for (const skin of ['jane', 'hector', 'negan']) {
    Game.init({ sandbox: true });
    const victim = fighter(400, 1, skin), attacker = fighter(700, -1); disableAI(victim, attacker);
    const random = Math.random;
    try { Math.random = () => 0; victim.takeHit(attacker, { ...punch, pw: 1, noStagger: true }); }
    finally { Math.random = random; }
    const afterHit = victim.hp;
    assert.equal(afterHit, 95, 'the direct blow still damages health');
    assert.ok(Game.fx.bl.length > 0, 'impact blood remains a visual effect');
    assert.equal(victim.bleed, undefined); assert.equal(typeof victim.startBleeding, 'undefined');
    assert.equal(typeof victim.startPressure, 'undefined');
    tick(12, dt);
    assert.equal(victim.hp, afterHit, 'no health drains after the hit');
    assert.notEqual(victim.state, 'bleed_collapse');
    assert.equal(victim.startAttack(0), true, 'no hand is secretly occupied by a wound');
    victim.toRagdoll(0, 0, true);
    victim.fallDamage = { amount: 12, severe: true, source: attacker };
    victim.applyFallDamage(victim.rig.pel);
    const afterFall = victim.hp; assert.equal(afterFall, afterHit - 12);
    tick(8, dt); assert.equal(victim.hp, afterFall, 'a severe fall has no delayed bleeding damage');
    Game.clearBlood(); assert.equal(victim.hp, afterFall, 'cleanup does not heal damage');
  }
  assert.doesNotMatch(source, /startBleeding|startPressure|updateBleeding|bleed_collapse|bleedOut/);
});

test('unattended fights keep defensive moves and rear chokes without the removed holds', () => {
  const counts = { duck: 0, duckDodge: 0, space: 0 };
  const forbiddenStates = ['takedown', 'ground_pin', 'ground_choke', 'pinned', 'lift_hold', 'lift_jump', 'lifted'];
  const forbiddenModes = ['low_approach', 'lift_approach'];
  const dodges = new Set();
  const names = ['tryHit'];
  const originals = Object.fromEntries(names.map(name => [name, Fighter.prototype[name]]));
  try {
    for (const name of names) Fighter.prototype[name] = function (...args) {
      const result = originals[name].apply(this, args);
      if (name === 'tryHit' && this.dodgedBy?.crouchActive && args[0]?.fist) {
        const key = `${this.id}:${this.atkStamp}`;
        if (!dodges.has(key)) { dodges.add(key); counts.duckDodge++; }
      }
      return result;
    };
    for (const seed of [19, 31, 57, 83, 101, 133, 177, 251, 277, 301, 389, 491, 601, 701, 809, 907]) {
      seedRandom(seed); Game.init();
      const modes = new Map();
      for (let frame = 0; frame < 240 * 60; frame++) {
        Game.update(1 / 60);
        for (const f of Game.fighters) {
          const mode = f.autopilot.mode, prev = modes.get(f.id);
          if (prev !== mode) {
            if (mode === 'duck') counts.duck++;
            if (mode === 'space_out') counts.space++;
          }
          modes.set(f.id, mode);
          assert.ok(Number.isFinite(f.x) && Number.isFinite(f.y) && Number.isFinite(f.hp));
          assert.ok(!forbiddenStates.includes(f.state), `removed state: ${f.state}`);
          assert.ok(!forbiddenModes.includes(mode), `removed AI mode: ${mode}`);
          if (f.state === 'choke') assert.equal(f.chokeTarget?.chokedBy, f);
          if (f.state === 'choked') assert.equal(f.chokedBy?.chokeTarget, f);
        }
      }
    }
    console.log('defensive and injury events:', counts);
    for (const [key, count] of Object.entries(counts)) assert.ok(count > 0, `${key} never occurred autonomously`);
  } finally { for (const name of names) Fighter.prototype[name] = originals[name]; }
});

test('the audience breathes and walks without posters or combat randomness', () => {
  const saved = Math.random;
  try {
    Math.random = () => { throw new Error('cosmetic audience must not use combat RNG'); };
    const audience = new Audience(960, 468, 99);
    assert.equal(audience.signs, undefined);
    assert.equal(audience.createSign, undefined);
    const before = audience.people.map(p => p.x);
    assert.equal(audience.startWalker(), true);
    audience.update(.7);
    assert.ok(audience.people.some((p, i) => p.x !== before[i]), 'a few spectators change position');
    const g = makeCanvas().getContext('2d'), rects = [];
    g.fillRect = (...values) => rects.push(values);
    audience.draw(g); const first = JSON.stringify(rects);
    assert.ok(rects.every(([, , width, height]) => width <= 36 && height <= 27), 'no large sign-shaped rectangles');
    rects.length = 0; audience.time += 1.1; audience.draw(g);
    assert.notEqual(JSON.stringify(rects), first, 'subtle breathing changes the pixel silhouettes');
    const x = audience.people[3].x;
    audience.resize(800, 468);
    assert.ok(Math.abs(audience.people[3].x - x * 800 / 960) < .01);
    const timed = new Audience(960, 468, 1234);
    let sawWalker = false;
    for (let i = 0; i < 700; i++) {
      timed.update(.1);
      sawWalker ||= timed.people.some(p => p.walkLeft > 0);
      assert.equal(timed.signs, undefined, 'no signs appear over time');
    }
    assert.ok(sawWalker, 'ordinary updates occasionally start a walker');
  } finally { Math.random = saved; }
});

test('the crowd cheers only a final KO and settles afterwards', () => {
  const a = fighter(350, 1, 'jane'), b = fighter(560, -1, 'walt'); disableAI(a, b);
  const crowd = Game.audience;
  b.toRagdoll(0, 0);
  tick(.2);
  assert.equal(crowd.cheerCount, 0, 'a recoverable knockdown does not make the crowd cheer');
  Game.ko(b, a, { preserveRagdoll: true, pw: .7 });
  assert.equal(crowd.cheerCount, 1); assert.ok(crowd.cheerLeft > 2);
  tick(3);
  assert.equal(crowd.cheerLeft, 0);
  const c = fighter(700, -1, 'saul'); disableAI(c);
  Game.ko(c, a, { noStagger: true, pw: .7 });
  assert.equal(crowd.cheerCount, 2, 'a second real KO triggers a single celebration');
});

test('isolated drops grow and fuse into one connected, uniformly filled pool with a shared boundary', () => {
  const field = new BloodField(960, 468, 1234);
  const first = field.add(300, 480, 'drip');
  field.add(360, 480, 'drip');
  assert.equal(field.groups.size, 2); assert.equal(first.cells.size, 2);
  assert.equal(field.puddleAtFoot(300, 468), null, 'one drop is not a splashable puddle');
  const initial = field.cells.size;
  for (let i = 1; i <= 9; i++) field.add(300 + i * 6, 480 + (i % 2 ? 3 : 0), 'drip');
  assert.equal(field.groups.size, 1, 'nearby deposits must join both clusters');
  const pool = [...field.groups][0];
  assert.ok(pool.cells.size > initial + 30); assert.ok(field.isPuddle(pool));
  assert.equal(field.puddleAtFoot(325, 468), pool);
  // Every occupied pixel belongs to one four-connected component; no two
  // overlapping stamp borders or disconnected pieces hide in this pool.
  const todo = [pool.cells.values().next().value], visited = new Set(todo);
  while (todo.length) {
    const k = todo.pop();
    for (const n of [k - 1024, k + 1024, k - 1, k + 1])
      if (pool.cells.has(n) && !visited.has(n)) { visited.add(n); todo.push(n); }
  }
  assert.equal(visited.size, pool.cells.size);
  const g = makeCanvas().getContext('2d'); field.drawBase(g);
  assert.deepEqual([...g.stats.colors].sort(), ['#5e0916', '#790e1b', '#83121e'].sort(), 'only the boundary and subtle blood-colored fill');
  field.add(700, 490, 'drip');
  assert.equal(field.groups.size, 2, 'distant droplets stay separate');
});

test('ordinary impacts use much smaller occasional blood sprays without reducing punch blood', () => {
  const victim = fighter(440, 1, 'jane'), attacker = fighter(540, -1, 'walt'); disableAI(victim, attacker);
  const random = Math.random, fx = Game.fx, blood = fx.blood, calls = [];
  fx.blood = function (...args) { calls.push(args); return blood.apply(this, args); };
  try {
    victim.hp = 60; Math.random = () => .1; victim.ragInjury(5);
    assert.equal(calls.length, 1); assert.deepEqual(calls[0].slice(3), [2, .15, victim.gy]);
    calls.length = 0; Math.random = () => .2; victim.ragInjury(5);
    assert.equal(calls.length, 0, 'most ordinary impacts do not spray blood');
    Math.random = () => .1; victim.hp = 100; victim.ragInjury(5);
    assert.equal(calls.length, 0, 'a healthy ordinary fall produces no blood spray');
    victim.takeHit(attacker, { ...punch, noStagger: true });
    assert.ok(calls.some(c => c[3] > 2), 'a normal punch still makes its normal combat spray');
  } finally { Math.random = random; fx.blood = blood; }
});

test('lamp illumination fills the complete radial gradient and fades to transparent', () => {
  const g = Game.ctx, originalGradient = g.createRadialGradient, originalRect = g.fillRect;
  const gradients = [], rects = [];
  g.createRadialGradient = (...args) => {
    const result = { args, stops: [], addColorStop(at, color) { this.stops.push([at, color]); } };
    gradients.push(result); return result;
  };
  g.fillRect = function (...args) { rects.push({ style: this.fillStyle, args }); return originalRect.apply(this, args); };
  try {
    Game.render();
    const lights = gradients.filter(x => x.args[5] === 380);
    assert.equal(lights.length, Game.lamps.length);
    for (const light of lights) {
      assert.equal(light.args[2], 0); assert.equal(light.stops[0][0], 0);
      assert.equal(light.stops.at(-1)[0], 1); assert.match(light.stops.at(-1)[1], /,0\)$/);
      assert.ok(light.stops.length >= 5, 'multiple gradual stops create a soft falloff');
      const [x, y, , , , radius] = light.args, rect = rects.find(r => r.style === light);
      assert.deepEqual(rect?.args, [x - radius, y - radius, radius * 2, radius * 2], 'no abruptly cropped bands');
    }
  } finally { g.createRadialGradient = originalGradient; g.fillRect = originalRect; }
});

test('blood keeps a cached surface and mask while real figures reflect as one flat colour', () => {
  const field = Game.fx.bloodField, f = fighter(450, 1, 'jane'); disableAI(f);
  for (let i = 0; i < 30; i++) field.add(450 + Math.sin(i) * 7, Game.gy + 9 + Math.cos(i) * 3, 'seep');
  assert.ok(field.hasPuddles());
  const base = makeCanvas().getContext('2d'); field.drawBase(base);
  assert.ok(base.stats.rect > 0);
  assert.deepEqual([...base.stats.colors], ['#5e0916', '#790e1b', '#83121e']);
  assert.equal(base.stats.drawImage, 0, 'the underlying blood remains independent of the reflection');

  const mask = makeCanvas(), g = makeCanvas().getContext('2d'), painted = [], operations = [];
  const draw = g.drawImage, fill = g.fillRect;
  g.drawImage = function (image, ...args) {
    operations.push({ type: 'image', composite: this.globalCompositeOperation, image });
    return draw.call(this, image, ...args);
  };
  g.fillRect = function (...args) {
    operations.push({ type: 'fill', composite: this.globalCompositeOperation, color: this.fillStyle });
    return fill.apply(this, args);
  };
  g.getImageData = () => { throw new Error('unexpected canvas readback'); };
  field.drawReflections(g, [f], 1, mask, (ctx, actor) => painted.push(actor));
  assert.deepEqual(painted, [f], 'the painter receives the real animated fighter');
  assert.equal(operations.length, 10);
  for (const op of operations.slice(0, 8)) {
    assert.equal(op.type, 'image'); assert.equal(op.composite, 'lighter');
    assert.equal(op.image, g.canvas, 'each pass doubles the silhouette alpha');
  }
  assert.deepEqual(operations[8], { type: 'fill', composite: 'source-in', color: '#f1b7a0' },
    'the opaque artwork becomes one flat colour');
  assert.equal(operations[9].composite, 'destination-in');
  assert.equal(operations[9].image, mask, 'the cached puddle mask clips the silhouette');
  assert.equal(g.stats.drawImage, 9, 'eight alpha doublings and one mask');
  assert.equal(g.stats.readPixels, 0, 'animation does not synchronously read back a canvas');

  Game.render();
  const baseDraws = Game.bloodLayer.ctx.stats.rect, maskDraws = Game.puddleMaskLayer.ctx.stats.rect;
  const reflections = Game.reflectionLayer.ctx.stats.drawImage;
  f.x += 35; f.buildRig(1 / 60); Game.render();
  assert.equal(Game.bloodLayer.ctx.stats.rect, baseDraws, 'moving fighters does not rebuild the surface');
  assert.equal(Game.puddleMaskLayer.ctx.stats.rect, maskDraws, 'moving fighters does not rebuild the mask');
  assert.ok(Game.reflectionLayer.ctx.stats.drawImage > reflections, 'the reflection updates every visible frame');
  field.add(700, Game.gy + 10, 'drip'); Game.render();
  assert.ok(Game.bloodLayer.ctx.stats.rect > baseDraws, 'new blood invalidates the surface');
  assert.ok(Game.puddleMaskLayer.ctx.stats.rect > maskDraws, 'new blood invalidates the mask');
  Game.camera.y = WORLD_TOP + 270; const hidden = Game.reflectionLayer.ctx.stats.drawImage; Game.render();
  assert.equal(Game.reflectionLayer.ctx.stats.drawImage, hidden, 'an off-screen floor does not render a reflection');
});

test('the cached reflection mask snaps puddle interiors to layer pixels at fractional scales', () => {
  const field = new BloodField(960, Game.gy, 1234);
  for (let i = 0; i < 30; i++) field.add(450 + Math.sin(i) * 7, Game.gy + 9 + Math.cos(i) * 3, 'seep');
  field.add(800, Game.gy + 9, 'drip');
  for (const scale of [.5, .75, 1, 1.5]) {
    const g = makeCanvas().getContext('2d'), rects = [], transforms = [];
    g.rect = (...rect) => rects.push(rect);
    g.setTransform = (...transform) => transforms.push(transform);
    field.drawReflectionMask(g, scale);
    assert.deepEqual(transforms, [[1, 0, 0, 1, 0, 0]], 'mask coordinates are layer pixels');
    assert.ok(rects.length > 0);
    for (const [x, y, width, height] of rects) {
      assert.ok([x, y, width, height].every(Number.isInteger), `${scale}: no fractional mask edge`);
      assert.ok(width > 0 && height > 0);
      assert.ok(x / scale < 700, 'isolated drops do not reflect');
    }
  }
});

test('real sprinting footfalls splash significant puddles in either direction at 30, 60 and 120 FPS', () => {
  const fx = Game.fx, originalSplash = fx.splash.bind(fx); let splashes = 0;
  fx.splash = (...args) => { splashes++; originalSplash(...args); };
  try {
    for (const dt of [1 / 30, 1 / 60, 1 / 120]) for (const dir of [1, -1]) {
      Game.fighters = []; fx.clearBlood(); splashes = 0;
      const start = dir === 1 ? 230 : Game.W - 230;
      const f = fighter(start, dir, 'jane'); disableAI(f);
      const center = start + dir * 100;
      for (let i = 0; i < 25; i++) fx.bloodField.add(center + Math.sin(i * 2) * 5, Game.gy + 9 + Math.cos(i) * 3, 'seep');
      f.state = 'run'; f.ctrl.mx = dir; f.ctrl.run = true; f.vx = dir * 430; f.walkPh = 0; f.lastSign = -1;
      const contacts = [], resolve = f.resolveBloodFootfall.bind(f);
      f.resolveBloodFootfall = (elapsed) => {
        const foot = f.bloodFootfall?.foot;
        if (foot) {
          const ankle = f.rig['a' + foot], fd = f.rig['fd' + foot];
          contacts.push({ x: ankle.x + fd.x * 7, y: ankle.y, body: f.x, foot });
        }
        resolve(elapsed);
      };
      for (let i = 0; i < Math.ceil(1.1 / dt) && !splashes; i++) Game.update(dt);
      assert.ok(splashes > 0, `${dt}s direction ${dir} should hit the pool; contacts ${JSON.stringify(contacts)}`);
      assert.ok(f.footBlood.N || f.footBlood.F);
      assert.ok(fx.bl.some(p => p.splash), 'small airborne splash particles are emitted');
    }
  } finally { fx.splash = originalSplash; }
});

test('small drops leave a faint stain without splashing; soft steps and hovering do not splash', () => {
  const f = fighter(420, 1, 'jane'); disableAI(f);
  const field = Game.fx.bloodField, x = f.rig.aN.x + f.rig.fdN.x * 7;
  let calls = 0; const splash = Game.fx.splash.bind(Game.fx);
  Game.fx.splash = (...args) => { calls++; splash(...args); };
  try {
    field.add(x, Game.gy + 9, 'drip');
    f.queueBloodFootfall('N', 1); f.resolveBloodFootfall();
    assert.equal(calls, 0); assert.ok(f.footBlood.N > 0 && f.footBlood.N < 1.5);
    for (let i = 0; i < 16; i++) field.add(x + Math.sin(i) * 3, Game.gy + 9, 'seep');
    f.onLand(300); f.update(1 / 60, null, [f]);
    assert.equal(calls, 0, 'soft landing');
    f.y = 40; f.queueBloodFootfall('N', 1); f.resolveBloodFootfall(); f.y = 0;
    f.hoverY = 19; f.queueBloodFootfall('N', 1); f.resolveBloodFootfall(); f.hoverY = 0;
    assert.equal(calls, 0, 'airborne and hovering feet are not in the puddle');
    f.onLand(700); f.update(1 / 60, null, [f]);
    assert.ok(calls > 0); assert.ok(f.footBlood.N > 0);
  } finally { Game.fx.splash = splash; }
});

test('puddle blood is masked into each skin shoe and lower leg, follows pose and clears without restoring health', () => {
  for (const skin of ['jane', 'negan', 'homelander', 'walt', 'saul']) for (const dir of [1, -1]) {
    Game.fighters = []; Game.fx.clearBlood();
    const f = fighter(480, dir, skin); disableAI(f);
    if (skin === 'homelander') { f.hoverY = 0; f.ctrl.crouch = true; f.update(1 / 60, null, [f]); }
    const x = f.rig.aN.x + f.rig.fdN.x * 7;
    for (let i = 0; i < 18; i++) Game.fx.bloodField.add(x + Math.sin(i) * 3, Game.gy + 9, 'seep');
    f.onLand(700); f.update(1 / 60, null, [f]);
    assert.ok(f.footBlood.N > 0, `${skin} ${dir} stains the actual contacting leg`);
    const shoe = stainedSkinSprite(SK_[skin].bootF, 'boot', f.footBlood.N);
    const trouser = stainedSkinSprite(SK_[skin].shinF, 'shin', f.footBlood.N);
    assert.notEqual(shoe, SK_[skin].bootF); assert.notEqual(trouser, SK_[skin].shinF);
    assert.ok(shoe.getContext('2d').stats.composites.has('source-atop'));
    assert.ok(trouser.getContext('2d').stats.composites.has('source-atop'));
    assert.ok(shoe.getContext('2d').stats.colors.has('#8c1724'));
    const seen = [], body = Game.bodyLayer.ctx, oldDraw = body.drawImage;
    body.drawImage = (...args) => { seen.push(args[0]); oldDraw(...args); };
    f.x += dir * 100; f.dir = -dir; f.buildRig(1 / 60); Game.render();
    assert.ok(seen.includes(shoe) && seen.includes(trouser), 'both stained sprites travel and flip with the fighter');
    seen.length = 0; f.toRagdoll(0, 0); f.update(1 / 60, null, [f]); Game.render();
    assert.ok(seen.includes(shoe) && seen.includes(trouser), 'stains also follow the ragdoll');
    body.drawImage = oldDraw;
    const health = f.hp; Game.clearBlood();
    assert.deepEqual(f.footBlood, { N: 0, F: 0 });
    assert.equal(Game.fx.bloodField.cells.size, 0); assert.equal(Game.fx.bl.length, 0);
    assert.equal(f.hp, health, 'clearing cosmetic blood does not restore health');
  }
});

test('each knee and elbow stains on real blood contact and follows its own two limb sprites', () => {
  const spec = {
    kN: ['thighF', 'knee-thigh', 'shinF', 'knee-shin'],
    kF: ['thighB', 'knee-thigh', 'shinB', 'knee-shin'],
    eN: ['uArmF', 'elbow-upper', 'lArmF', 'elbow-lower'],
    eF: ['uArmB', 'elbow-upper', 'lArmB', 'elbow-lower'],
  };
  for (const dt of [1 / 30, 1 / 60, 1 / 120]) for (const skin of ['jane', 'negan', 'homelander', 'walt', 'saul'])
    for (const dir of [1, -1]) for (const joint of Object.keys(spec)) {
      Game.fighters = []; Game.fx.clearBlood();
      const f = fighter(480, dir, skin); disableAI(f);
      f.toRagdoll(0, 0, true); f.rag.frozen = true;
      for (const [i, k] of Object.keys(spec).entries()) {
        f.rag.p[k].x = 130 + i * 70; f.rag.p[k].y = Game.gy - 40;
      }
      const point = f.rag.p[joint]; point.x = 480; point.y = Game.gy - point.r;
      f.buildRig(0);
      const field = Game.fx.bloodField;
      field.add(480, Game.gy + 9, 'drip');
      f.resolveBloodJointContacts(dt);
      const faint = f.jointBlood[joint];
      assert.ok(faint > 0 && faint < .2, 'an isolated drop stains only faintly');
      for (let i = 0; i < 18; i++) field.add(480 + Math.sin(i) * 3, Game.gy + 9, 'seep');
      point.y -= 12; f.buildRig(0); f.resolveBloodJointContacts(dt);
      assert.equal(f.jointBlood[joint], faint, 'an airborne joint cannot pick up more blood');
      point.y += 12; f.update(dt, null, [f]);
      const level = f.jointBlood[joint];
      assert.ok(level > faint, `${skin}/${dir}/${joint}/${dt}: a pool stains more strongly`);
      for (const other of Object.keys(spec).filter(k => k !== joint)) assert.equal(f.jointBlood[other], 0);
      assert.ok(!Game.fx.bl.some(p => p.splash), 'resting a joint is not a strong footstep');
      const [a, pa, b, pb] = spec[joint], first = stainedSkinSprite(SK_[skin][a], pa, level), second = stainedSkinSprite(SK_[skin][b], pb, level);
      assert.notEqual(first, SK_[skin][a]); assert.notEqual(second, SK_[skin][b]);
      assert.ok(first.getContext('2d').stats.composites.has('source-atop'));
      assert.ok(second.getContext('2d').stats.composites.has('source-atop'));
      const seen = [], contexts = [Game.bodyLayer.ctx, Game.frontLayer.ctx], old = contexts.map(g => g.drawImage);
      contexts.forEach((g, i) => { g.drawImage = (...args) => { seen.push(args[0]); old[i](...args); }; });
      try {
        Game.render();
        assert.ok(seen.includes(first) && seen.includes(second), 'both sides of the joint are drawn while prone');
        seen.length = 0;
        f.state = 'idle'; f.rag = null; f.x += 75 * dir; f.dir = -dir; f.cur = null; f.buildRig(dt); Game.render();
        assert.ok(seen.includes(first) && seen.includes(second), 'the stains move, bend and flip with the same limbs');
      } finally { contexts.forEach((g, i) => { g.drawImage = old[i]; }); }
      const health = f.hp; Game.clearBlood();
      assert.deepEqual(f.jointBlood, { kN: 0, kF: 0, eN: 0, eF: 0 });
      assert.equal(f.hp, health, 'clearing the stains does not restore health');
    }
});

test('shoe and knee stains combine on the same leg and saturated joints stop rechecking pools', () => {
  const f = fighter(480, 1, 'jane'); disableAI(f);
  const field = Game.fx.bloodField, x = f.rig.aN.x + f.rig.fdN.x * 7;
  for (let i = 0; i < 20; i++) field.add(x + Math.sin(i) * 3, Game.gy + 9, 'seep');
  f.onLand(700); f.update(1 / 60, null, [f]);
  assert.ok(f.footBlood.N > 0);
  f.toRagdoll(0, 0, true); f.rag.frozen = true;
  const knee = f.rag.p.kN; knee.x = x; knee.y = Game.gy - knee.r;
  f.update(1 / 60, null, [f]);
  assert.ok(f.jointBlood.kN > 0);
  const foot = stainedSkinSprite(SK_.jane.shinF, 'shin', f.footBlood.N);
  const combined = stainedSkinSprite(foot, 'knee-shin', f.jointBlood.kN);
  assert.notEqual(combined, foot);
  assert.ok(combined.getContext('2d').stats.composites.has('source-atop'));
  const seen = [], g = Game.bodyLayer.ctx, oldDraw = g.drawImage;
  try {
    g.drawImage = (...args) => { seen.push(args[0]); oldDraw(...args); };
    Game.render(); assert.ok(seen.includes(combined), 'the same moving shin keeps both separate stains');
  } finally { g.drawImage = oldDraw; }
  f.jointBlood = { kN: 3, kF: 3, eN: 3, eF: 3 };
  let queries = 0; const contactAtFoot = field.contactAtFoot;
  try {
    field.contactAtFoot = (...args) => { queries++; return contactAtFoot.apply(field, args); };
    f.resolveBloodJointContacts(1 / 60);
    assert.equal(queries, 0, 'fully stained limbs avoid redundant puddle scans');
  } finally { field.contactAtFoot = contactAtFoot; }
  Game.clearBlood();
  assert.deepEqual(f.footBlood, { N: 0, F: 0 });
  assert.deepEqual(f.jointBlood, { kN: 0, kF: 0, eN: 0, eF: 0 });
});

test('naturally falling ragdolls pick up knee or elbow blood at 30, 60 and 120 FPS', () => {
  for (const dt of [1 / 30, 1 / 60, 1 / 120]) for (const dir of [1, -1]) {
    Game.fighters = []; Game.fx.clearBlood();
    const f = fighter(480, dir, 'jane'); disableAI(f);
    const field = Game.fx.bloodField;
    for (let x = 230; x <= 730; x += 9)
      for (let n = 0; n < 4; n++) field.add(x + n, Game.gy + 9, 'seep');
    f.toRagdoll(dir * 120, 240); f.rag.stunScale = 10;
    for (let i = 0; i < Math.ceil(3 / dt) && !Object.values(f.jointBlood).some(Boolean); i++) Game.update(dt);
    assert.ok(Object.values(f.jointBlood).some(Boolean), `natural ragdoll contact at ${dt}s, direction ${dir}`);
  }
});

test('blood and animated audience persist through responsive resizing and render behind the fence', () => {
  const f = fighter(400, 1, 'jane'); disableAI(f);
  const field = Game.fx.bloodField;
  for (let i = 0; i < 10; i++) field.add(400 + Math.sin(i) * 3, Game.gy + 8, 'seep');
  const cells = field.cells.size, audience = Game.audience;
  const width = globalThis.innerWidth, height = globalThis.innerHeight, oldDraw = Game.ctx.drawImage;
  const painted = [];
  try {
    globalThis.innerWidth = 390; globalThis.innerHeight = 844; Game.resize();
    Game.ctx.drawImage = (...args) => { painted.push(args[0]); oldDraw(...args); };
    Game.render();
    assert.equal(Game.audience, audience); assert.equal(field.cells.size, cells);
    assert.ok(field.puddleAtFoot(400, Game.gy));
    assert.ok(Game.audienceLayer.ctx.stats.fillRect > 0);
    assert.ok(Game.bloodLayer.ctx.stats.rect > 0);
    assert.equal(Game.bloodLayer.ctx.stats.drawImage, 0, 'the cached blood base is separate from the reflection');
    assert.ok(Game.reflectionLayer.ctx.stats.drawImage > 0, 'the resized floor still gets animated reflections');
    const wall = painted.indexOf(Game.bg.back), crowd = painted.indexOf(Game.audienceLayer.canvas), fence = painted.indexOf(Game.bg.front);
    assert.ok(wall >= 0 && wall < crowd && crowd < fence, 'the chain-link foreground is painted over the spectators');
  } finally { Game.ctx.drawImage = oldDraw; globalThis.innerWidth = width; globalThis.innerHeight = height; Game.resize(); }
});

test('cosmetic splash droplets cannot create blood or make a large pool flood outward', () => {
  const field = new BloodField(960, 468, 27);
  for (let i = 0; i < 80; i++) field.add(300 + Math.sin(i) * 3, 480, 'seep');
  const pool = [...field.groups][0], mass = pool.mass, drops = pool.drops, before = field.cells.size;
  for (let i = 0; i < 200; i++) field.add(300 + Math.sin(i) * 3, 480, 'splash');
  assert.equal(pool.mass, mass); assert.equal(pool.drops, drops);
  assert.ok(field.cells.size <= before + 6, 'repeated splashes are not a new blood source');
  const right = Math.max(...[...pool.cells].map(k => Math.floor(k / 1024))) * 3;
  const oldSize = field.cells.size;
  field.add(right + 6, 480, 'hit', 3);
  assert.ok(field.cells.size - oldSize < 35, 'a single distant fleck does not inherit the whole pool volume');
});

test('a grounded Homelander can splash on a hard landing before his hover resumes at different frame rates', () => {
  for (const dt of [1 / 30, 1 / 60, 1 / 120]) {
    Game.fighters = []; Game.fx.clearBlood();
    const f = fighter(460, 1, 'homelander'); disableAI(f); f.hoverY = 0; f.buildRig(dt);
    // In his hover stance the far foot hangs lower than the near foot.
    const x = f.rig.aF.x + f.rig.fdF.x * 7;
    for (let i = 0; i < 20; i++) Game.fx.bloodField.add(x + Math.sin(i) * 3, Game.gy + 9, 'seep');
    f.onLand(700); f.update(dt, null, [f]);
    assert.ok(f.footBlood.F > 0, `landing at ${dt}s must use the real ground contact`);
    assert.ok(Game.fx.bl.some(p => p.splash));
  }
});

// Expanded arena, finishers and the new character.
test('new: local face names and Chester selection, guitar impacts, breakage cap and drop', async () => {
  assert.deepEqual(HEAD_URL, {
    jane: '/faces/patrick.png', negan: '/faces/negan.png', chester: '/faces/chester.png',
    homelander: '/faces/homelander.png', saul: '/faces/saul.png', walt: '/faces/walt.png',
    tubtrooper: '/faces/stormtrooper.png', hector: '/faces/hector.png',
    salamanca: '/faces/salamanca.png', salamanca_axe: '/faces/salamanca.png',
  });
  assert.match(await readFile(new URL('../public/faces/README.md', import.meta.url), 'utf8'), /chester\.png/);
  const selected = Game.spawnFighter(360, 1, 0, 'chester');
  assert.equal(selected.skin, 'chester'); assert.match(selected.name, /ЧЕСТЕР/);
  Game.fighters = [];
  const f = fighter(340, 1, 'chester'), v = fighter(420, -1, 'jane'); disableAI(f, v);
  assert.ok(SK_.chester.uArmF && SK_.chester.lArmF);
  assert.equal(f.startAttack(0), true); assert.equal(f.atk.guitar, true);
  for (let i = 0; i < 14; i++) {
    v.hp = 100; v.state = 'idle'; v.invT = 0; v.y = 0;
    assert.equal(f.tryHit(f.atk, [v]), true);
  }
  assert.equal(f.guitarDamage, 1, 'damage accumulates but is capped');
  assert.ok(f.guitarFlexVel > 0, 'actual impacts excite the flexible neck');
  f.buildRig(1 / 60); // the attack takes the stowed weapon into the hand
  Game.render();
  assert.ok(Game.batLayer.ctx.stats.colors.has('#c71b2d'), 'the red guitar is drawn');
  assert.ok(Game.batLayer.ctx.stats.colors.has('#190c0c'), 'the damaged neck has visible cracks');
  f.toRagdoll(40, 20); f.buildRig(0);
  assert.ok(f.rig.bd, 'the living ragdoll still holds its guitar');
  Game.ko(f, v, { pw: .5, noStagger: true });
  assert.ok(Game.droppedBats.some(b => b.kind === 'guitar' && b.damage === 1));
  Game.render();
});

test('Lucille and the guitar swing with two hands and stay above the floor', () => {
  assert.equal(BAT_LENGTH, 108); assert.equal(BAT_SPR.width, 36); assert.equal(BAT_SPR.height, 11);
  for (const dt of [1 / 30, 1 / 60, 1 / 120]) for (const dir of [1, -1])
    for (const skin of ['negan', 'chester']) for (let attack = 0; attack < 4; attack++) {
      Game.init({ sandbox: true });
      const f = fighter(480, dir, skin), v = fighter(480 + dir * 330, -dir, 'jane'); disableAI(f, v);
      assert.ok(f.startAttack(attack));
      let minAngle = Infinity, maxAngle = -Infinity, frames = 0;
      while (f.state === 'attack' && frames++ < Math.ceil(1 / dt)) {
        Game.update(dt); if (f.state !== 'attack') break;
        const r = f.rig, pose = f.targetPose(); assert.ok(r.bd);
        minAngle = Math.min(minAngle, pose.bt); maxAngle = Math.max(maxAngle, pose.bt);
        assert.ok(distance(r.wN, r.wF) < 11, `${skin}/${attack}: both hands keep the grip`);
        // The brief FK-to-IK interpolation can shorten a limb slightly;
        // neither bone may stretch or collapse during a swing.
        assert.ok(Math.abs(distance(r.sh, r.eN) - 35.5) < 2 && Math.abs(distance(r.eN, r.wN) - 31) < 2,
          `${skin}/${attack}/${dir}/${dt}: arm lengths ${distance(r.sh, r.eN)}, ${distance(r.eN, r.wN)}`);
        const reach = skin === 'negan' ? 92 : 81;
        assert.ok(r.wN.y + Math.max(0, r.bd.y) * reach + 10 <= f.gy + .05,
          `${skin}/${attack}/${dir}/${dt}: weapon end crosses floor`);
      }
      assert.ok(frames > 4 && maxAngle - minAngle > 50, `${skin}/${attack}: real backswing and follow-through`);
    }
});

test('guitar flexes at two joints and cracks progressively across the red body with a hard cap', () => {
  const snapshots = [];
  for (const damage of [0, .25, .55, .95]) {
    const g = makeCanvas().getContext('2d'), patches = [], angles = [];
    g.fillRect = (x, y, w, h) => patches.push({ x, y, w, h, color: g.fillStyle });
    g.rotate = a => angles.push(a);
    drawGuitarShape(g, damage, .15);
    snapshots.push({ patches, angles });
    assert.equal(angles.length, 2, 'body has two constrained bends');
    assert.ok(patches.some(p => p.color === '#c71b2d'), 'the red body remains present at every damage level');
  }
  const cracks = s => s.patches.filter(p => p.color === '#190c0c').length;
  assert.equal(cracks(snapshots[0]), 0);
  assert.ok(cracks(snapshots[2]) > 0 && cracks(snapshots[3]) > cracks(snapshots[2]));
  assert.notDeepEqual(snapshots[0].angles, snapshots[3].angles, 'the body shape changes as damage accumulates');
  const f = fighter(340, 1, 'chester'), v = fighter(420, -1, 'jane'); disableAI(f, v);
  let previous = 0;
  for (let i = 0; i < 8; i++) {
    // Start each swing normally and let the actual attack window find a
    // reset, standing opponent. The guitar itself is never reset.
    f.x = 340; f.vx = 0; f.dir = 1; v.reset(420, -1); v.update(1 / 60, null, [v]);
    assert.ok(f.startAttack(0));
    advanceUntil(() => f.connected, 180);
    assert.ok(v.hp < 100, 'the timed swing really hits its opponent');
    assert.ok(f.guitarDamage > previous || previous === 1);
    assert.ok(f.guitarDamage <= 1 && f.guitarFlexVel <= 4); previous = f.guitarDamage;
    if (i === 0) {
      assert.ok(f.guitarFlexVel > 0); tick(.1);
      assert.ok(Math.abs(f.guitarFlex) > .01, 'a real impact makes the guitar flex');
    }
    advanceUntil(() => f.state === 'idle', 180);
  }
  assert.equal(f.guitarDamage, 1);
  tick(2); assert.ok(Math.abs(f.guitarFlex) < .01, 'the flex settles rather than growing without bound');
});

test('new: a lethal Negan head blow winds up and breaks the head, spraying nearby fighters', () => {
  const negan = fighter(340, 1, 'negan'), victim = fighter(425, -1, 'jane');
  const nearby = fighter(510, -1, 'chester'), far = fighter(900, -1, 'walt');
  disableAI(negan, victim, nearby, far); victim.hp = 6;
  assert.equal(negan.startAttack(0), true);
  assert.equal(negan.atk.n, 'overhead-finisher');
  assert.ok(negan.atk.kf[1][1].bt > 180 && negan.atk.kf[2][1].gy < -30, 'backswing travels up over the head');
  advanceUntil(() => victim.hp <= 0, 150);
  assert.equal(victim.headDestroyed, true); assert.ok(Game.fx.gibs.length >= 20);
  assert.ok(negan.bloodStains.length >= 14 && nearby.bloodStains.length >= 14, 'both nearby people are heavily speckled');
  assert.equal(far.bloodStains.length, 0, 'distant bystanders are not magically stained');
  assert.ok(new Set(nearby.bloodStains.map(b => b.seg)).size > 4, 'uneven stains attach to several body segments');
  const mark = nearby.bloodStains.find(b => b.seg !== 'head'), p = surfacePoint(nearby.rig, mark);
  nearby.x += 55; nearby.buildRig(0); const q = surfacePoint(nearby.rig, mark);
  assert.ok(q.x > p.x + 40, 'the spray follows the moving body');
  Game.render(); Game.clearBlood();
  assert.equal(negan.bloodStains.length, 0); assert.equal(nearby.bloodStains.length, 0);
  Game.clearBodies(); assert.equal(Game.fx.gibs.length, 0);
});

test('a real lethal laser still burns and knocks out on both floors without severing the body', () => {
  for (const dt of [1/30, 1/60, 1/120]) for (const dir of [1, -1]) for (const upper of [false, true]) {
    Game.init({ sandbox: true });
    const shooter = fighter(dir === 1 ? 240 : 720, dir, 'homelander');
    const victim = fighter(480, -dir, 'walt');
    disableAI(shooter, victim);
    if (upper) for (const f of [shooter, victim]) { f.gy = BRIDGE_Y; f.onBridge = true; f.cur = null; f.buildRig(0); }
    victim.hp = 3;
    assert.equal(shooter.startAttack(3), true);
    advanceUntil(() => victim.hp <= 0, Math.ceil(3 / dt), dt);
    assert.equal(victim.state, 'ragdoll', 'the normal knockout remains intact');
    assert.ok(victim.rag && victim.burns.length, 'the body falls and the laser still leaves burns');
    assert.equal(victim.laserSlice, null); assert.equal(victim.gorePieces, null);
    assert.equal(victim.headDestroyed, false);
    const rag = victim.rag, initial = { ...rag.p.pel };
    tick(1, dt); Game.render();
    assert.equal(victim.rag, rag); assert.equal(victim.laserSlice, null); assert.equal(victim.gorePieces, null);
    assert.ok(distance(rag.p.pel, initial) > 1, 'the intact body still has physical motion');
    Game.clearBodies(); assert.ok(!Game.fighters.includes(victim));
  }
  Game.init({ sandbox: true });
  const shooter = fighter(230, 1, 'homelander'), victim = fighter(480, -1, 'walt');
  disableAI(shooter, victim); victim.toRagdoll(80, 100); victim.hp = 1;
  const existing = victim.rag;
  victim.takeLaser(shooter, victim.rig.head, true);
  assert.equal(victim.hp, 0); assert.equal(victim.rag, existing, 'a finishing laser preserves an existing ragdoll');
  tick(.5); assert.equal(victim.laserSlice, null); assert.equal(victim.gorePieces, null);
});

test('new: contact stain intensity is determined by local blood quantity, not a distant connected pool', () => {
  const field = Game.fx.bloodField;
  field.add(300, Game.gy + 9, 'drip');
  for (let i = 0; i < 24; i++) field.add(550 + Math.sin(i) * 4, Game.gy + 9, 'seep');
  const faint = field.contactAtFoot(300, Game.gy), heavy = field.contactAtFoot(550, Game.gy);
  assert.ok(faint && heavy && faint.intensity < heavy.intensity * .6);
  assert.equal(faint.splashable, false); assert.equal(heavy.splashable, true);
  const f = fighter(300, 1); disableAI(f);
  const footX = f.rig.aN.x + f.rig.fdN.x * 7;
  field.clear(); field.add(footX, Game.gy + 9, 'drip');
  for (let i = 0; i < 20; i++) { f.queueBloodFootfall('N', 1); f.resolveBloodFootfall(); }
  const faintLevel = f.footBlood.N;
  assert.ok(faintLevel > 0 && faintLevel < 1.5, 'one drop cannot saturate the shoe through repeated steps');
  for (let i = 0; i < 24; i++) field.add(footX + Math.sin(i) * 3, Game.gy + 9, 'seep');
  f.queueBloodFootfall('N', 1); f.resolveBloodFootfall();
  assert.ok(f.footBlood.N > faintLevel * 2);
});

test('new: the camera moves smoothly over a three-height arena and keeps bottom layers anchored', () => {
  assert.equal(540 - WORLD_TOP, 3 * 540);
  assert.ok(BRIDGE_Y < WORLD_TOP + 540 && BRIDGE_Y - WORLD_TOP > 200, 'bridge is in the upper third with standing headroom');
  Game.moveCamera(-5000); assert.equal(Game.camera.targetY, WORLD_TOP + 270);
  for (let i = 0; i < 180; i++) Game.updateCamera(1 / 60);
  assert.ok(Math.abs(Game.camera.y - (WORLD_TOP + 270)) < .01);
  Game.render();
  assert.ok(Math.abs(Game.bodyLayer.offsetY - WORLD_TOP) < .01);
  assert.equal(Game.audienceLayer.offsetY, 0, 'spectators do not extend into the upper wall');
  assert.equal(Game.bloodLayer.offsetY, 0, 'the floor puddles stay at the floor');
  assert.ok(Math.abs(Game.screenToWorldY(0) - WORLD_TOP) < .01);
  Game.resetCamera(); for (let i = 0; i < 180; i++) Game.updateCamera(1 / 60);
  assert.ok(Math.abs(Game.camera.y - 270) < .01);
  Game.moveCamera(1000); assert.equal(Game.camera.targetY, 270);
});

test('new: a fighter climbs a ceiling rope to the bridge and walks on the platform at 30, 60 and 120 FPS', () => {
  for (const dt of [1 / 30, 1 / 60, 1 / 120]) {
    Game.init(); Game.autoSpawn = false; Game.fighters = [];
    const lamp = Game.lamps[1], f = fighter(lamp.x, 1, 'chester'), ground = fighter(850, -1, 'walt');
    disableAI(f, ground); assert.equal(lamp.anchorY, WORLD_TOP + 18);
    assert.equal(f.startLampJump(lamp), true);
    advanceUntil(() => f.state === 'lamp_hang', Math.ceil(2 / dt), dt);
    f.lampAction = 'climb'; f.lampStamina = 12; f.lampBreakAt = Infinity; f.tackleCheck = Infinity;
    let highest = 0;
    for (let i = 0; i < Math.ceil(8 / dt) && !f.onBridge; i++) {
      Game.update(dt);
      if (f.state === 'lamp_hang') {
        const grip = lamp.point(30 + f.lampClimb);
        assert.ok(distance(f.rig.wN, grip) < 7 && distance(f.rig.wF, grip) < 7, `hands hold rope at ${dt}`);
        highest = Math.max(highest, f.y);
      }
    }
    assert.equal(f.onBridge, true, `climber reaches the bridge at ${dt}`);
    assert.ok(highest > 900); assert.equal(f.gy, BRIDGE_Y); assert.equal(f.y, 0);
    assert.ok(Math.abs(Math.max(f.rig.aN.y, f.rig.aF.y) - BRIDGE_Y) < 30);
    assert.ok(!lamp.riders.has(f));
    const x = f.x; f.ctrl.mx = 1; tick(.5, dt);
    assert.ok(f.x > x + 25 && f.onBridge, 'walking happens on the actual raised floor');
    Game.render();
  }
});

test('new: a second fighter can follow on the same unbreakable rope and each rider can release', () => {
  const lamp = Game.lamps[1], first = fighter(lamp.x, 1, 'jane'); disableAI(first);
  assert.equal(first.startLampJump(lamp), true); advanceUntil(() => first.state === 'lamp_hang', 150);
  first.lampAction = 'climb'; first.lampStamina = 12; first.lampBreakAt = Infinity; first.tackleCheck = Infinity;
  advanceUntil(() => first.lampClimb > 160, 150);
  const second = fighter(lamp.x, -1, 'chester'); disableAI(second);
  assert.equal(second.startLampJump(lamp), true, 'occupied rope becomes reachable once the first rider climbs');
  advanceUntil(() => second.state === 'lamp_hang', 150);
  second.lampAction = 'climb'; second.lampStamina = 12; second.lampBreakAt = Infinity; second.tackleCheck = Infinity;
  assert.equal(lamp.riders.size, 2);
  tick(.6);
  assert.ok(first.lampClimb - second.lampClimb >= 89, 'riders do not overlap or pass through one another');
  assert.equal(Game.detachLamp(lamp), false);
  assert.equal(lamp.riders.size, 2); assert.equal(first.state, 'lamp_hang'); assert.equal(second.state, 'lamp_hang');
  first.releaseLamp('descend'); second.releaseLamp('descend');
  assert.equal(lamp.riders.size, 0); assert.equal(first.lampRef, null); assert.equal(second.lampRef, null);
});

test('new: autonomous pursuit chooses a usable rope for a fighter above', () => {
  const target = fighter(720, -1, 'walt'); disableAI(target);
  target.onBridge = true; target.gy = BRIDGE_Y; target.buildRig(0);
  const pursuer = fighter(210, 1, 'jane');
  pursuer.autopilot.attackWait = pursuer.autopilot.farCD = 100;
  let sawClimb = false;
  for (let i = 0; i < 720; i++) {
    Game.update(1 / 60);
    if (pursuer.state === 'lamp_hang' && pursuer.lampAction === 'climb') sawClimb = true;
    if (pursuer.onBridge) break;
  }
  assert.ok(sawClimb, 'the AI pursues upward instead of attacking a distant floor');
  assert.ok(pursuer.onBridge, 'the autonomous chase actually reaches the bridge');
});

test('new: a high tackle is limited to reachable opponents and a long fall causes severe injury', () => {
  const attacker = fighter(400, 1, 'jane'), victim = fighter(530, -1, 'walt'), low = fighter(420, -1, 'saul');
  disableAI(attacker, victim, low);
  for (const f of [attacker, victim]) { f.onBridge = true; f.gy = BRIDGE_Y; f.cur = null; f.buildRig(0); }
  assert.equal(attacker.startHighTackle(low), false, 'do not leap for a fighter far below');
  assert.equal(attacker.startHighTackle(victim), true);
  advanceUntil(() => attacker.state === 'ragdoll' && victim.state === 'ragdoll', 180);
  assert.equal(attacker.gy, Game.gy); assert.equal(victim.gy, Game.gy);
  assert.ok(attacker.fallDamage?.severe && victim.fallDamage?.severe);
  advanceUntil(() => attacker.hp <= 60 && victim.hp <= 60, 900);
  assert.ok(attacker.hp <= 60 && victim.hp <= 60, 'a full-height fall is not harmless');
});

test('seeded autonomous matches reach the bridge and still use head finishers and ordinary lasers', () => {
  const counts = {climbs: 0, bridge: 0, head: 0, laser: 0, tackles: 0, multiRider: 0};
  const grab = Fighter.prototype.grabLamp, tackle = Fighter.prototype.startHighTackle;
  const attack = Fighter.prototype.startAttack, ko = Game.ko;
  try {
    Fighter.prototype.grabLamp = function (...args) {
      const result = grab.apply(this, args); if (result && this.lampAction === 'climb') counts.climbs++; return result;
    };
    Fighter.prototype.startHighTackle = function (...args) {
      const result = tackle.apply(this, args); if (result) counts.tackles++; return result;
    };
    Fighter.prototype.startAttack = function (...args) {
      const result = attack.apply(this, args); if (result && this.atk?.laser) counts.laser++; return result;
    };
    Game.ko = function (v, ...args) {
      if (v.headDestroyed) counts.head++;
      assert.equal(v.laserSlice, null, 'autonomous knockouts never initiate laser dismemberment');
      return ko.call(this, v, ...args);
    };
    // The wider, faster inflatable changes match trajectories; retain the
    // original seeds and include another deterministic bridge encounter.
    for (const seed of [19,31,57,83,101,133,177,251,277,301,389,491,601,701,809,907,1087]) {
      seedRandom(seed); Game.init(); const onBridge = new Set(), multi = new Set();
      for (let frame = 0; frame < 240 * 60; frame++) {
        Game.update(1 / 60);
        for (const f of Game.fighters) if (f.onBridge && !onBridge.has(f.id)) { onBridge.add(f.id); counts.bridge++; }
        for (const l of Game.lamps) if (l.riders.size > 1 && !multi.has(l)) { multi.add(l); counts.multiRider++; }
      }
    }
  } finally { Fighter.prototype.grabLamp = grab; Fighter.prototype.startHighTackle = tackle; Fighter.prototype.startAttack = attack; Game.ko = ko; }
  console.log('new autonomous arena events:', counts);
  for (const [action, count] of Object.entries(counts)) assert.ok(count > 0, `${action} should occur in real autonomous combat`);
  assert.ok(counts.tackles < counts.bridge * .35, 'high tackles remain rare during seeded autonomous play');
});

test('new: the bridge deck blocks a laser ray between the two levels', () => {
  const shooter = fighter(480, 1, 'homelander'); disableAI(shooter);
  const down = Game.castRay(800, BRIDGE_Y - 150, 0, 1, shooter);
  const up = Game.castRay(800, BRIDGE_Y + 120, 0, -1, shooter);
  assert.equal(down.surf, 'bridge'); assert.equal(down.y, BRIDGE_Y);
  assert.equal(up.surf, 'bridge'); assert.equal(up.y, BRIDGE_Y + 18);
});

test('new: an interrupted high fall deals damage once and a later normal jump is safe', () => {
  const f = fighter(480, 1, 'jane'); disableAI(f);
  const random = Math.random;
  try {
    Math.random = () => .9; // no incidental follow-up injury
    f.y = 600; f.state = 'air'; f.vy = 0; f.cur = null; f.buildRig(0);
    f.toRagdoll(0, 0, true);
    assert.ok(f.fallDamage?.severe);
    advanceUntil(() => f.hp < 100, 900);
    assert.ok(f.hp > 0 && f.hp < 70); assert.equal(f.fallDamage, null); assert.equal(f.fallPeak, 0);
    advanceUntil(() => f.state === 'getup', 900); tick(2.4);
    assert.equal(f.state, 'idle'); const hp = f.hp;
    f.startJump(); advanceUntil(() => f.state === 'idle', 240);
    assert.equal(f.hp, hp, 'an old fall cannot be charged again on the next ordinary landing');
  } finally { Math.random = random; }
});

test('new: runners avoid tripping over a prone or only just rising fighter', () => {
  for (const dt of [1 / 30, 1 / 60, 1 / 120]) for (const dir of [1, -1]) {
    Game.fighters = [];
    const body = fighter(480, -dir, 'walt'), runner = fighter(480 - dir * 70, dir, 'jane');
    disableAI(body, runner); body.state = 'getup'; body.st = .1; body.vx = 0;
    runner.state = 'run'; runner.ctrl.mx = dir; runner.ctrl.run = true; runner.vx = dir * 450;
    for (let i = 0; i < Math.ceil(.25 / dt); i++) Game.update(dt);
    assert.notEqual(runner.state, 'ragdoll', `runner avoids the still-prone body at ${dt}, direction ${dir}`);
  }
});

test('new: a fatal guitar hit does not trigger Negan\'s head-only finisher', () => {
  const attacker = fighter(380, 1, 'chester'), victim = fighter(465, -1, 'walt');
  disableAI(attacker, victim); victim.hp = 1; attacker.startAttack(0);
  assert.equal(attacker.tryHit(attacker.atk, [victim]), true);
  assert.equal(victim.hp, 0); assert.equal(victim.headDestroyed, false);
  assert.equal(Game.fx.gibs.length, 0);
});

test('sandbox mouse and touch gestures separate placement from panning without accidental spawns', () => {
  const listeners = new Map(), classes = new Set();
  const original = {
    add: gameCanvas.addEventListener, remove: gameCanvas.removeEventListener,
    rect: gameCanvas.getBoundingClientRect, capture: gameCanvas.setPointerCapture,
    classList: gameCanvas.classList, cancelFrame: globalThis.cancelAnimationFrame,
    removeWindow: globalThis.removeEventListener,
  };
  gameCanvas.addEventListener = (type, handler) => listeners.set(type, handler);
  gameCanvas.removeEventListener = (type, handler) => { if (listeners.get(type) === handler) listeners.delete(type); };
  gameCanvas.getBoundingClientRect = () => ({ left: 0, top: 0, width: 960, height: 540 });
  gameCanvas.setPointerCapture = () => {};
  gameCanvas.classList = { add: name => classes.add(name), remove: name => classes.delete(name) };
  globalThis.cancelAnimationFrame = () => {}; globalThis.removeEventListener = () => {};
  const send = (type, x, y, { button = 0, pointerType = 'mouse', id = 1 } = {}) =>
    listeners.get(type)?.({ button, pointerType, pointerId: id, clientX: x, clientY: y, preventDefault() {} });
  let api;
  try {
    api = startGame();
    assert.equal(Game.autoSpawn, false); assert.equal(Game.fighters.length, 0, 'the sandbox starts empty');
    send('pointerdown', 300, 100); send('pointerup', 300, 100);
    assert.equal(Game.fighters.length, 0, 'placing requires a selected character');
    api.selectSkin('chester'); api.setMenuOpen(true);
    send('pointerdown', 300, 100); send('pointerup', 300, 100);
    assert.equal(Game.fighters.length, 0, 'the open picker cannot spawn from the arena');
    api.setMenuOpen(false);
    send('pointerdown', 300, 100); send('pointerup', 300, 100);
    assert.equal(Game.fighters.length, 1); assert.equal(Game.fighters[0].skin, 'chester');

    const initial = Game.camera.targetY;
    send('pointerdown', 600, 100); send('pointermove', 600, 150); send('pointerup', 600, 150);
    assert.equal(Game.camera.targetY, initial, 'left dragging does not move the camera');
    assert.equal(Game.fighters.length, 1, 'a drag is not reinterpreted as a click');
    send('pointerdown', 600, 100, { button: 2 }); assert.ok(classes.has('panning'));
    send('pointermove', 600, 145, { button: 2 }); send('pointerup', 600, 145, { button: 2 });
    assert.ok(Game.camera.targetY < initial); assert.equal(Game.fighters.length, 1);
    assert.ok(!classes.has('panning'));
    send('pointerdown', 600, 100, { button: 2 }); send('pointerup', 600, 100, { button: 2 });
    assert.equal(Game.fighters.length, 1, 'right click never creates a fighter');
    let prevented = false, before = Game.camera.targetY;
    listeners.get('wheel')({ deltaY: -120, deltaMode: 0, preventDefault() { prevented = true; } });
    assert.ok(prevented && Game.camera.targetY < before, 'wheel pans vertically');

    const touch = { pointerType: 'touch', id: 11 };
    before = Game.camera.targetY;
    send('pointerdown', 750, 100, touch); send('pointermove', 750, 145, touch); send('pointerup', 750, 145, touch);
    assert.ok(Game.camera.targetY < before); assert.equal(Game.fighters.length, 1, 'a touch drag pans without placing');
    send('pointerdown', 750, 300, touch); send('pointerup', 750, 300, touch);
    assert.equal(Game.fighters.length, 2, 'a stationary touch places the selection');
    send('pointerdown', 500, 100, touch); send('pointerdown', 520, 105, { pointerType: 'touch', id: 12 });
    send('pointerup', 520, 105, { pointerType: 'touch', id: 12 }); send('pointerup', 500, 100, touch);
    assert.equal(Game.fighters.length, 2, 'a second finger suppresses placement even if it lifts first');
    send('pointerdown', 500, 300, touch); send('pointerup', 500, 300, touch);
    assert.equal(Game.fighters.length, 3, 'single touch works again after all fingers lift');
    send('pointerdown', 100, 300); send('lostpointercapture', 100, 300); send('pointerup', 100, 300);
    assert.equal(Game.fighters.length, 3, 'lost capture cancels the gesture');
    send('pointerdown', 100, 300); api.selectSkin('walt'); send('pointerup', 100, 300);
    assert.equal(Game.fighters.length, 3, 'changing selection cancels an in-flight press');
    send('pointerdown', 100, 300); send('pointerup', 100, 300);
    assert.equal(Game.fighters.length, 4); assert.equal(Game.fighters.at(-1).skin, 'walt');
    api.selectProp('radio');
    send('pointerdown', 650, 450); send('pointerup', 650, 450);
    assert.equal(Game.props.length, 1); assert.equal(Game.props[0].kind, 'radio');
    assert.equal(Game.fighters.length, 4, 'selecting an item replaces the character selection');
    api.setMenuOpen(true); send('pointerdown', 550, 450); send('pointerup', 550, 450);
    assert.equal(Game.props.length, 1, 'the open menu cannot place items'); api.setMenuOpen(false);
    Game.camera.y = Game.camera.targetY = BRIDGE_Y-180;
    api.selectProp('table'); send('pointerdown', 500, 200, touch); send('pointerup', 500, 200, touch);
    assert.equal(Game.props.length, 2); assert.equal(Game.props[1].kind, 'table');
    assert.equal(Game.props[1].floor, BRIDGE_Y, 'touch placement uses the camera-transformed upper floor');
    api.selectSkin('jane'); send('pointerdown', 200, 180); send('pointerup', 200, 180);
    assert.equal(Game.props.length, 2); assert.equal(Game.fighters.at(-1).skin, 'jane');
    api.destroy(); api = null; assert.equal(listeners.size, 0); assert.equal(classes.size, 0);
  } finally {
    api?.destroy();
    gameCanvas.addEventListener = original.add; gameCanvas.removeEventListener = original.remove;
    gameCanvas.getBoundingClientRect = original.rect; gameCanvas.setPointerCapture = original.capture;
    gameCanvas.classList = original.classList; globalThis.cancelAnimationFrame = original.cancelFrame;
    globalThis.removeEventListener = original.removeWindow;
  }
});

test('tubtrooper has the requested helmet path, bare-skin sprite and normal punches', () => {
  const f = Game.spawnFighter(320, 1, 0, 'tubtrooper'); f.reset(320, 1); disableAI(f); f.buildRig(0);
  assert.match(f.name, /ТАБТРУПЕР/); assert.equal(HEAD_URL.tubtrooper, '/faces/stormtrooper.png');
  assert.ok(SK_.tubtrooper.chest && SK_.tubtrooper.uArmF && SK_.tubtrooper.thighF);
  assert.ok(f.startAttack(0)); assert.equal(f.atk.n, 'jab'); assert.equal(f.atk.fist, 'N');
  Game.render();
});

test('tubtrooper aims, holds the duck behind him, then throws a ballistic projectile at a distant opponent', () => {
  for (const dt of [1 / 30, 1 / 60, 1 / 120]) for (const dir of [1, -1]) {
    Game.init(); Game.autoSpawn = false; Game.fighters = [];
    const a = fighter(dir === 1 ? 220 : 780, dir, 'tubtrooper');
    const v = fighter(dir === 1 ? 700 : 300, -dir, 'jane'); disableAI(a, v);
    a.duckCD = 0; assert.equal(a.startDuckThrow(v), true);
    tick(.55, dt);
    assert.equal(a.state, 'duck_throw'); assert.equal(Game.ducks.length, 0, 'hold aim before throwing');
    assert.ok((a.rig.wN.x-a.rig.sh.x)*dir > 40 && a.rig.wN.y<a.rig.sh.y, 'front arm points upward and forward');
    assert.ok((a.rig.wF.x-a.rig.sh.x)*dir < -25, 'duck hand is behind the body');
    advanceUntil(() => Game.ducks.length === 1, Math.ceil(1 / dt), dt);
    const d = Game.ducks[0], target = { ...d.targetAtRelease };
    assert.equal(d.hits, 0); assert.ok(d.vx*dir > 0);
    advanceUntil(() => d.hits > 0, Math.ceil(2 / dt), dt);
    assert.ok(v.hp < 100, `duck hits at ${dt}, facing ${dir}`);
    assert.ok(d.vx*dir < 0, 'the duck rebounds away after impact');
    assert.deepEqual(d.targetAtRelease, target, 'the solved target is never updated in flight');
  }
});

test('duck impacts have a 50 percent knockdown decision and progressively weaker damage', () => {
  const a = fighter(220, 1, 'tubtrooper'), v = fighter(600, -1, 'jane'); disableAI(a, v);
  const d = { owner: a, x: 570, y: 350 };
  const random = Math.random;
  try {
    Math.random = () => .49; v.takeDuckHit(d, 8, 1, 800);
    assert.equal(v.state, 'ragdoll'); assert.equal(v.hp, 92);
    v.reset(600, -1); v.buildRig(0);
    Math.random = () => .51; v.takeDuckHit(d, 4, 1, 500);
    assert.equal(v.state, 'push_stagger'); assert.ok(v.vx > 0); assert.equal(v.hp, 96);
  } finally { Math.random = random; }
});

test('a dangerous high drop reacts in flight and keeps accelerating at 30, 60 and 120 FPS', () => {
  for (const dt of [1 / 30, 1 / 60, 1 / 120]) {
    Game.init(); Game.autoSpawn = false; Game.fighters = [];
    const f = fighter(480, 1, 'jane'); disableAI(f);
    f.y = 960; f.vy = -220; f.vx = 100; f.state = 'air'; f.cur = null; f.buildRig(0);
    advanceUntil(() => f.state === 'ragdoll', Math.ceil(.3 / dt), dt);
    assert.ok(f.rag.highFall && f.fallDamage?.severe);
    const start = f.rag.p.pel.y;
    tick(.45, dt);
    const distance = f.rag.p.pel.y - start;
    assert.ok(distance > 260, `fast airborne ragdoll should not glide at ${dt}: ${distance}`);
    advanceUntil(() => f.hp < 100, Math.ceil(1.8 / dt), dt);
    assert.ok(f.hp < 45, 'a full-height impact causes a severe injury or death');
  }
});

test('laser fragments preserve uncut joints and fall independently instead of freezing in the air', () => {
  for (const dt of [1/30, 1/60, 1/120]) {
    Game.init(); Game.autoSpawn = false; Game.fighters = [];
    const f = fighter(480, 1, 'chester'); disableAI(f);
    f.rig = {
      dir:1,head:{x:480,y:-500},neck:{x:480,y:-480},sh:{x:480,y:-475},pel:{x:480,y:-415},
      eN:{x:515,y:-466},wN:{x:545,y:-455},eF:{x:445,y:-466},wF:{x:415,y:-455},
      kN:{x:500,y:-365},aN:{x:500,y:-320},kF:{x:460,y:-365},aF:{x:460,y:-320},
      fdN:{x:1,y:0},fdF:{x:1,y:0},cN:0,cF:0,mo:0,ey:0,bd:null,
    };
    const pieces=makeLaserPieces(f,{slope:0,dir:1});
    assert.ok(pieces.length>=3);
    const upper=pieces.find(p=>p.parts.some(s=>s.name==='uN'&&s.t0===0&&s.t1===1));
    const u=upper.parts.find(s=>s.name==='uN'),fore=upper.parts.find(s=>s.name==='fN');
    assert.ok(fore && u.b===fore.a, 'an intact elbow joins upper arm and forearm in one ragdoll');
    const lower=pieces.find(p=>p.parts.some(s=>s.name==='sN'&&s.t0===0&&s.t1===1));
    const thigh=lower.parts.find(s=>s.name==='tN'&&s.t1===1),shin=lower.parts.find(s=>s.name==='sN');
    assert.ok(thigh && thigh.b===shin.a, 'the severed lower leg still has its knee joint');
    assert.notEqual(upper,lower, 'different fragments do not share the parent body');
    const start=pieces.map(p=>p.y);
    for(let i=0;i<Math.ceil(.45/dt);i++)updateGorePieces(pieces,dt,Game.W);
    for(let i=0;i<pieces.length;i++){
      assert.ok(!pieces[i].settled && pieces[i].y>start[i]+100, `piece ${i} falls at ${dt}`);
    }
    for(let i=0;i<Math.ceil(5/dt);i++)updateGorePieces(pieces,dt,Game.W);
    for(const p of pieces){
      assert.ok(p.nodes.some(n=>n.y>=p.floor-n.r-2), 'each piece reaches a solid floor');
      assert.ok(p.nodes.every(n=>Number.isFinite(n.x)&&Number.isFinite(n.y)&&n.y<=p.floor-n.r+.1));
      for(const l of p.links)assert.ok(Math.abs(Math.hypot(l.b.x-l.a.x,l.b.y-l.a.y)-l.length)<5, 'joint constraints remain attached');
    }
  }
});

test('the duck leads a steadily moving target without steering in flight', () => {
  for(const dt of [1/30,1/60,1/120]) for(const dir of [1,-1]) {
    Game.init(); Game.autoSpawn=false; Game.fighters=[];
    const a=fighter(dir===1?150:810,dir,'tubtrooper'),v=fighter(dir===1?480:480,-dir,'jane');
    disableAI(a,v);v.vx=dir*170;v.buildRig(0);
    const d=launchDuck(Game,a,v,{x:a.x+dir*50,y:v.rig.pel.y-24});
    assert.ok((d.targetAtRelease.x-v.x)*dir>25, 'aim predicts where the opponent will be');
    const vx=d.vx;
    for(let i=0;i<Math.ceil(1.4/dt)&&!d.hits;i++){
      v.x+=dir*170*dt;v.buildRig(0);updateDucks(Game,dt,BRIDGE_Y,WORLD_TOP);
      if(!d.hits)assert.equal(d.vx,vx,'no in-flight homing or horizontal acceleration');
    }
    assert.equal(d.hits,1,`moving opponent hit at ${dt}, facing ${dir}`);
  }
});

test('the rubber duck bounces off fighters, wall, floor and bridge and loses damaging energy', () => {
  Game.init();Game.autoSpawn=false;Game.fighters=[];
  const a=fighter(130,1,'tubtrooper'),v1=fighter(480,-1,'jane'),v2=fighter(760,-1,'walt');disableAI(a,v1,v2);
  const d=launchDuck(Game,a,v1,{x:390,y:v1.rig.pel.y-25});
  d.vx=750;d.vy=0;d.age=1;
  const hp1=v1.hp;
  for(let i=0;i<30&&!d.hits;i++)updateDucks(Game,1/120,BRIDGE_Y,WORLD_TOP);
  const damage1=hp1-v1.hp;assert.ok(damage1>0);assert.ok(d.vx<0);assert.ok(d.power<1);
  // Drive the same, already rebounded duck into a second fighter at lower speed.
  d.x=670;d.y=v2.rig.pel.y-25;d.vx=600;d.vy=0;d.age+=.3;const hp2=v2.hp;
  for(let i=0;i<30&&d.hits<2;i++)updateDucks(Game,1/120,BRIDGE_Y,WORLD_TOP);
  assert.equal(d.hits,2);assert.ok(hp2-v2.hp<damage1,'later impacts deal less damage');
  Game.fighters=[];d.settled=false;d.x=Game.W-55;d.y=0;d.vx=700;d.vy=0;
  const p=d.power;updateDucks(Game,.04,BRIDGE_Y,WORLD_TOP);
  assert.ok(d.vx<0 && d.power<p,'the wall reflects and absorbs energy');
  d.x=Game.W/2;d.y=BRIDGE_Y-16;d.vx=50;d.vy=500;
  updateDucks(Game,.04,BRIDGE_Y,WORLD_TOP);
  assert.ok(d.vy<0 && d.y<BRIDGE_Y,'the duck bounces off the bridge deck');
  d.x=Game.W/2;d.y=Game.gy-16;d.vx=50;d.vy=500;d.floor=Game.gy;
  updateDucks(Game,.04,BRIDGE_Y,WORLD_TOP);
  assert.ok(d.vy<0 && d.y<Game.gy,'the floor reflects the duck');
  for(let i=0;i<1200&&!d.settled;i++)updateDucks(Game,1/120,BRIDGE_Y,WORLD_TOP);
  assert.equal(d.settled,true,'the rubber duck eventually comes to rest on a surface');
  assert.ok(Math.abs(d.y+13-d.floor)<1);
});

test('tubtrooper naturally chooses the ranged duck in autonomous combat', () => {
  let throws=0;
  for(let seed=1;seed<=20;seed++){
    seedRandom(seed);Game.init();Game.autoSpawn=false;Game.fighters=[];
    const a=fighter(210,1,'tubtrooper'),v=fighter(760,-1,'jane');disableAI(v);
    a.duckCD=0;a.autopilot.attackWait=0;a.autopilot.farCD=100;a.autopilot.lampCheck=100;
    for(let i=0;i<180;i++){
      Game.update(1/60);if(Game.ducks.length){throws++;break;}
    }
  }
  assert.ok(throws>=3,`ranged throws should occur without forcing the action, got ${throws}`);
});

test('a thrown duck can naturally rebound into another fighter with reduced damage', () => {
  const random = Math.random;
  try {
    for (const dt of [1 / 30, 1 / 60, 1 / 120]) {
      Math.random = () => .8; // standing recoil makes the collision sequence repeatable
      Game.init(); Game.autoSpawn = false; Game.fighters = [];
      const owner = fighter(80, 1, 'tubtrooper');
      const first = fighter(700, -1, 'jane'), second = fighter(200, 1, 'walt');
      disableAI(owner, first, second);
      const duck = launchDuck(Game, owner, first, {x: 275, y: first.rig.pel.y - 80});
      const firstHP = first.hp, secondHP = second.hp;
      for (let i = 0; i < Math.ceil(3 / dt) && first.hp === firstHP; i++) Game.update(dt);
      assert.ok(first.hp < firstHP, `the outbound duck hits its intended target at ${dt}`);
      assert.equal(second.hp, secondHP, 'the fighter behind the launch point is not hit first');
      assert.ok(duck.vx < 0 && duck.power < 1, 'the first collision reflects and weakens it');
      for (let i = 0; i < Math.ceil(5 / dt) && second.hp === secondHP; i++) Game.update(dt);
      assert.ok(second.hp < secondHP, `the same duck naturally reaches the second fighter at ${dt}`);
      assert.ok(secondHP - second.hp < firstHP - first.hp, 'the later impact is weaker');
      assert.ok(duck.hits >= 2);
    }
  } finally { Math.random = random; }
});


test('the visible laser cut and articulated fragments agree for sideways and inverted bodies', () => {
  for (const angle of [0, Math.PI / 2, Math.PI, -Math.PI / 2, .73]) {
    Game.init(); Game.autoSpawn = false; Game.fighters = [];
    const f = fighter(480, 1, 'chester'); disableAI(f);
    const R = spreadRig(), origin = { ...R.neck }, c = Math.cos(angle), s = Math.sin(angle);
    for (const key of ['head','neck','sh','pel','eN','wN','eF','wF','kN','aN','kF','aF']) {
      const p = R[key], x = p.x - origin.x, y = p.y - origin.y;
      R[key] = { x: 480 + x * c - y * s, y: -400 + x * s + y * c };
    }
    f.rig = R;
    const job = { slope: .35, dir: 1 }, geometry = laserCutGeometry(R, job.slope);
    const pieces = makeLaserPieces(f, job), torso = pieces.flatMap(p => p.parts).filter(p => p.name === 'torso');
    assert.ok(torso.length >= 2, `the cut crosses the torso at ${angle} radians`);
    assert.ok(new Set(pieces.filter(p => p.parts.some(s => s.name === 'torso'))).size >= 2,
      'opposite sides of a cut do not share a physical body');
    const onCut = p => geometry.cuts.some(cut => Math.abs(geometry.project(p) - cut) < 1e-5);
    const exposed = pieces.flatMap(p => p.parts).filter(p => p.cutA || p.cutB);
    assert.ok(exposed.length >= 2);
    for (const part of exposed) {
      if (part.cutA) assert.ok(onCut(part.a), 'the visible cut edge begins on the swept plane');
      if (part.cutB) assert.ok(onCut(part.b), 'the visible cut edge ends on the swept plane');
    }
  }
});

test('a real high rope release triggers an airborne reaction instead of a slow standing fall', () => {
  for (const dt of [1 / 30, 1 / 60, 1 / 120]) {
    Game.init(); Game.autoSpawn = false; Game.fighters = [];
    const lamp = Game.lamps[1], f = fighter(lamp.x, 1, 'jane'); disableAI(f);
    assert.equal(f.startLampJump(lamp), true);
    advanceUntil(() => f.state === 'lamp_hang', Math.ceil(3 / dt), dt);
    f.lampAction = 'climb'; f.lampStamina = 12; f.lampBreakAt = Infinity; f.tackleCheck = Infinity;
    advanceUntil(() => f.y > 600, Math.ceil(7 / dt), dt);
    assert.equal(f.state, 'lamp_hang');
    f.releaseLamp('tired'); assert.equal(f.state, 'air');
    advanceUntil(() => f.state === 'ragdoll', Math.ceil(.4 / dt), dt);
    assert.ok(f.rag.highFall && f.fallDamage?.severe);
    assert.ok(f.rag.p.pel.y < Game.gy - 350, 'the reaction starts high above the floor');
    assert.ok(!lamp.riders.has(f), 'the released fighter is no longer attached to the rope');
  }
});

test('blood stains follow severed pieces and can still be washed away', () => {
  const f = fighter(480, 1, 'jane'); disableAI(f);
  f.rig = spreadRig(); f.hp = 0;
  f.gorePieces = makeLaserPieces(f, {slope: 0, dir: 1});
  const mark = {seg: 'uN', layer: 'front', t: .25, s: 2, kind: 'blood', age: 0, sz: .8};
  f.bloodStains = [mark]; f.jointBlood.eN = 3; f.footBlood.N = 2;
  const part = f.gorePieces.flatMap(p => p.parts).find(p => p.name === mark.seg && p.t0 <= mark.t && p.t1 >= mark.t);
  const before = goreSurfacePoint(f, mark);
  part.a.x += 70; part.b.x += 70;
  const after = goreSurfacePoint(f, mark);
  assert.ok(Math.abs(after.x - before.x - 70) < .01, 'the wound is anchored to its own fragment');
  Game.render();
  const markedTexture = gorePartCanvas(part, f, f.bloodStains);
  assert.notEqual(markedTexture, part.canvas);
  assert.ok(markedTexture.getContext('2d').stats.colors.has('#8c1724'), 'joint blood is drawn on a fragment');
  assert.equal(gorePartCanvas(part, f, f.bloodStains), markedTexture, 'unchanged fragment stains are cached');

  const field = Game.fx.bloodField;
  for (let i = 0; i < 16; i++) field.add(after.x, Game.gy + 9, 'seep');
  const g = makeCanvas().getContext('2d'), oldRigX = f.rig.sh.x;
  field.drawBase(g);
  assert.equal(g.stats.drawImage, 0, 'the base surface is independent of moving fragments');
  Game.render(); assert.ok(Game.reflectionLayer.ctx.stats.drawImage > 0, 'fragments use the same silhouette layer');
  assert.ok(Math.abs(part.a.x - oldRigX) > 40, 'the tested piece moved away from the parent skeleton');

  Game.clearBlood(); Game.render();
  assert.equal(f.bloodStains.length, 0); assert.equal(f.jointBlood.eN, 0); assert.equal(f.footBlood.N, 0);
  assert.equal(gorePartCanvas(part, f, f.bloodStains), part.canvas, 'washed blood is not baked into a severed limb');
});

test('legacy severed geometry deposits blood at landed fragments, not at an invisible parent body', () => {
  const victim = fighter(500, -1, 'walt');
  disableAI(victim); victim.toRagdoll(80, 120); victim.hp = 0;
  // Build legacy fragments explicitly: the public laser can no longer create them.
  victim.gorePieces = makeLaserPieces(victim, {slope: 0, dir: 1}); victim.rag.frozen = true; victim.poolT = 0;
  assert.ok(victim.rag.frozen, 'the hidden whole-body solver is frozen for fragments');
  const oldPelvis = {x: victim.rag.p.pel.x, y: victim.rag.p.pel.y};
  const deposits = [], pool = Game.fx.pool.bind(Game.fx);
  Game.fx.pool = (x, y, size) => {
    const contacts = victim.gorePieces.flatMap(piece => piece.parts.flatMap(part => [
      ...(part.cutA ? [part.a] : []), ...(part.cutB ? [part.b] : []),
    ])).filter(n => n.y + n.r >= Game.gy - 3);
    deposits.push({x, nearest: Math.min(...contacts.map(n => Math.abs(n.x - x)))});
    pool(x, y, size);
  };
  tick(5);
  assert.deepEqual({x: victim.rag.p.pel.x, y: victim.rag.p.pel.y}, oldPelvis);
  assert.ok(deposits.length > 0, 'exposed pieces can feed the dynamic blood field');
  assert.ok(deposits.every(d => d.nearest < .01), 'blood comes from a real grounded cut');
});

test('the settled severed-body layer is cached and invalidated by movement, blood and camera changes', () => {
  const f = fighter(480, 1, 'walt'); disableAI(f); f.hp = 0; f.rig = spreadRig();
  f.gorePieces = makeLaserPieces(f, {slope: 0, dir: 1});
  for (const p of f.gorePieces) p.settled = true;
  f.bloodStains = [
    {seg:'torso', layer:'body', t:.3, s:0, kind:'blood', age:0, sz:.5},
    {seg:'head', layer:'head', lx:1, ly:-3, kind:'blood', age:0, sz:.5},
  ];
  Game.render();
  const ctx = Game.goreLayer.ctx, first = ctx.stats.drawImage;
  const head = f.gorePieces.flatMap(p => p.heads)[0];
  const headCtx = head.texture.getContext('2d'), headPaints = headCtx.stats.fillRect;
  assert.ok(first > 0);
  assert.ok(headCtx.stats.colors.has('rgb(168,23,38)'), 'the head stain is composited onto its own texture');
  assert.ok(!ctx.stats.composites.has('source-atop'), 'head stains cannot paint over neighbouring fragments');
  Game.render(); assert.equal(ctx.stats.drawImage, first, 'stationary fragments do not redraw every frame');
  assert.equal(headCtx.stats.fillRect, headPaints, 'unchanged head marks reuse the texture');
  Game.clearBlood(); Game.render();
  assert.ok(headCtx.stats.fillRect > headPaints, 'washing redraws the head texture');
  const afterWash = ctx.stats.drawImage;
  assert.ok(afterWash > first, 'washing blood invalidates the cached layer');
  f.gorePieces[0].settled = false; Game.render();
  const airborne = ctx.stats.drawImage; Game.render();
  assert.ok(ctx.stats.drawImage > airborne, 'moving fragments are redrawn each frame');
  f.gorePieces[0].settled = true; Game.render();
  const settled = ctx.stats.drawImage; Game.moveCamera(-200); Game.updateCamera(1 / 60); Game.render();
  assert.ok(ctx.stats.drawImage > settled, 'moving the camera redraws at the correct world height');
});

test('legacy severed geometry of every character still reaches the ground at different frame rates', () => {
  const skins = ['jane', 'negan', 'homelander', 'walt', 'saul', 'chester', 'tubtrooper'];
  for (const dt of [1 / 30, 1 / 60, 1 / 120]) for (const [index, skin] of skins.entries()) {
    seedRandom(1000 + index * 13 + Math.round(1 / dt));
    Game.init(); Game.autoSpawn = false; Game.fighters = [];
    const victim = fighter(500, index % 2 ? -1 : 1, skin); disableAI(victim);
    victim.y = 700; victim.vx = index % 2 ? -120 : 120; victim.vy = -250;
    victim.state = 'air'; victim.cur = null; victim.buildRig(0);
    victim.toRagdoll(victim.vx, victim.vy);
    for (let i = 0; i < Math.ceil((.08 + index * .025) / dt); i++) Game.update(dt);
    victim.hp = 0;
    victim.gorePieces = makeLaserPieces(victim, {slope: 0, dir: 1}); victim.rag.frozen = true;
    const pieces = victim.gorePieces;
    assert.ok(pieces.length >= 3, `${skin} separates into physical bodies`);
    tick(6, dt);
    for (const p of pieces) {
      assert.ok(p.nodes.every(n => Number.isFinite(n.x) && Number.isFinite(n.y)), `${skin}: finite joints at ${dt}`);
      assert.ok(p.nodes.some(n => n.y + n.r >= p.floor - 2), `${skin}: no fragment hangs at ${dt}`);
      for (const link of p.links) {
        assert.ok(Math.abs(Math.hypot(link.b.x - link.a.x, link.b.y - link.a.y) - link.length) < 7,
          `${skin}: intact joints remain connected at ${dt}`);
      }
    }
  }
});

test('an interrupted duck wind-up cannot release a projectile later', () => {
  for (const impact of ['punch', 'laser']) {
    Game.init(); Game.autoSpawn = false; Game.fighters = [];
    const thrower = fighter(220, 1, 'tubtrooper'), attacker = fighter(700, -1, 'homelander');
    disableAI(thrower, attacker); thrower.duckCD = 0;
    assert.ok(thrower.startDuckThrow(attacker)); tick(.45);
    if (impact === 'punch') {
      assert.ok(attacker.startAttack(0)); thrower.takeHit(attacker, attacker.atk);
    } else {
      thrower.takeLaser(attacker, {x: thrower.rig.pel.x, y: thrower.rig.pel.y - 10}, true);
    }
    assert.notEqual(thrower.state, 'duck_throw', `${impact} interrupts the aim`);
    assert.equal(thrower.duckTarget, null, 'the old target is released');
    tick(2);
    assert.equal(Game.ducks.length, 0, `no duck appears after the ${impact} interruption`);
  }
});

test('head-impact blood splashes real severed fragments rather than the hidden original rig', () => {
  const attacker = fighter(180, 1, 'negan'), body = fighter(480, 1, 'jane');
  disableAI(attacker, body); body.hp = 0; body.rig = spreadRig();
  body.gorePieces = makeLaserPieces(body, {slope: 0, dir: 1});
  const oldHead = { ...body.rig.head };
  for (const piece of body.gorePieces) for (const node of piece.nodes) node.x += 1500;

  const distantExplosion = fighter(700, -1, 'walt'); disableAI(distantExplosion);
  distantExplosion.rig.head = oldHead;
  Game.explodeHead(distantExplosion, attacker, oldHead.x, oldHead.y);
  assert.equal(body.bloodStains.length, 0, 'the invisible original body cannot receive splashes');

  const part = body.gorePieces.flatMap(p => p.parts).find(p => p.name === 'torso');
  const nearbyExplosion = fighter(750, -1, 'saul'); disableAI(nearbyExplosion);
  nearbyExplosion.rig.head = {x: part.a.x, y: part.a.y};
  Game.explodeHead(nearbyExplosion, attacker, part.a.x, part.a.y);
  assert.ok(body.bloodStains.length > 0, 'nearby physical fragments receive blood');
  for (const mark of body.bloodStains) {
    const surface = goreSurfacePoint(body, mark);
    assert.ok(surface, 'each splash has a real fragment to follow');
    assert.ok(Math.hypot(surface.x - part.a.x, surface.y - part.a.y) < 280,
      'the splash stays in the vicinity of the impact');
  }
});

test('sandbox: placement uses the clicked world level and both falls land safely at 30, 60 and 120 FPS', () => {
  for (const dt of [1 / 30, 1 / 60, 1 / 120]) {
    Game.init({ sandbox: true });
    assert.equal(Game.fighters.length, 0); assert.equal(Game.autoSpawn, false);
    tick(2, dt); assert.equal(Game.fighters.length, 0, 'an empty sandbox does not auto-spawn');
    Game.camera.y = -700;
    const upperY = Game.screenToWorldY(100), middleY = Game.screenToWorldY(500);
    assert.ok(upperY < BRIDGE_Y && middleY > BRIDGE_Y, 'screen coordinates follow the moved camera');
    const upper = Game.spawnAt(220, upperY, 'tubtrooper');
    const middle = Game.spawnAt(480, middleY, 'walt');
    const lower = Game.spawnAt(720, 300, 'chester');
    assert.equal(upper.gy, BRIDGE_Y); assert.equal(upper.onBridge, true);
    assert.equal(middle.gy, Game.gy); assert.equal(middle.onBridge, false);
    assert.equal(lower.gy, Game.gy); assert.equal(lower.onBridge, false);
    assert.ok(upper.gy - upper.spawnY >= WORLD_TOP + 180, 'helmet stays under the ceiling');
    assert.ok(middle.gy - middle.spawnY >= BRIDGE_Y + 18 + 170, 'a lower spawn starts below the deck');
    assert.equal(Game.spawnAt(220, upperY, 'walt'), null, 'an occupied spawn point is rejected');
    assert.equal(Game.spawnAt(300, 100, 'not-a-skin'), null);
    disableAI(upper, middle, lower); tick(3, dt);
    for (const f of [upper, middle, lower]) {
      assert.equal(f.state, 'idle'); assert.equal(f.y, 0); assert.equal(f.hp, 100);
    }
    assert.equal(upper.onBridge, true); assert.equal(upper.gy, BRIDGE_Y);
    assert.equal(middle.onBridge, false); assert.equal(lower.onBridge, false);
    assert.equal(Game.fighters.length, 3, 'there is no automatic replacement');
  }
});

test('sandbox: the helmet is slightly larger than an ordinary head', () => {
  const previousHelmet = skinHeads.tubtrooper, previousHead = skinHeads.jane;
  const portrait = { complete: true, naturalWidth: 100 };
  try {
    skinHeads.tubtrooper = { img: portrait, aspect: .8, loaded: true };
    skinHeads.jane = { img: portrait, aspect: .8, loaded: true };
    const helmet = fighter(280, 1, 'tubtrooper'), person = fighter(680, 1, 'jane');
    const dimensions = [], g = makeCanvas().getContext('2d');
    g.drawImage = (...args) => dimensions.push({ width: args[3], height: args[4] });
    drawSkinHead(g, helmet.rig, helmet); drawSkinHead(g, person.rig, person);
    assert.equal(dimensions[0].height, 49); assert.equal(dimensions[1].height, 44);
    assert.ok(dimensions[0].width > dimensions[1].width);
  } finally {
    if (previousHelmet) skinHeads.tubtrooper = previousHelmet; else delete skinHeads.tubtrooper;
    if (previousHead) skinHeads.jane = previousHead; else delete skinHeads.jane;
  }
});

test('sandbox: a duck passes through its owner forever and through corpses, but still hits living opponents', () => {
  for (const dt of [1 / 30, 1 / 60, 1 / 120]) {
    for (const scenario of ['owner', 'corpse', 'living']) {
      Game.init({ sandbox: true });
      const owner = fighter(110, 1, 'tubtrooper');
      const body = scenario === 'owner' ? owner : fighter(480, -1, 'jane');
      if (scenario === 'owner') { owner.x = 480; owner.buildRig(0); }
      disableAI(owner, body);
      if (scenario === 'corpse') { body.toRagdoll(0, 0, true); body.hp = 0; body.buildRig(0); }
      Game.fighters = [body];
      const origin = { x: body.rig.pel.x - 90, y: body.rig.pel.y - 10 };
      const duck = launchDuck(Game, owner, body, origin);
      duck.age = 1; duck.vx = 600; duck.vy = -100; duck.power = 1;
      const hp = body.hp;
      for (let i = 0; i < Math.round(.24 / dt); i++) updateDucks(Game, dt, BRIDGE_Y, WORLD_TOP);
      if (scenario === 'living') {
        assert.ok(duck.hits > 0 && body.hp < hp, `living body must be hit at ${dt}`);
        assert.ok(duck.bounces > 0, 'a living collision still rebounds');
      } else {
        assert.equal(body.hp, hp); assert.equal(duck.hits, 0); assert.equal(duck.bounces, 0);
        assert.equal(duck.vx, 600, `${scenario} cannot slow or reflect the duck at ${dt}`);
        assert.ok(duck.x > body.rig.pel.x + 25, 'the duck continues through the whole body');
      }
    }
  }
});

test('sandbox: ducks render over settled bodies but behind bodies that are still falling', () => {
  Game.init({ sandbox: true });
  const grounded = fighter(310, 1, 'jane'), falling = fighter(650, -1, 'walt');
  grounded.toRagdoll(0, 0, true); grounded.hp = 0; grounded.rag.frozen = true; grounded.buildRig(0);
  falling.toRagdoll(0, 0, true); falling.hp = 0; falling.rag.grounded = () => false; falling.buildRig(0);
  assert.equal(fighterStillFalling(grounded), false); assert.equal(fighterStillFalling(falling), true);
  Game.ducks = [{ x: 480, y: 300, angle: 0, facing: 1 }];
  const events = [], ctx = Game.ctx, original = ctx.drawImage;
  ctx.drawImage = (...args) => {
    if (args[0] === Game.batLayer.canvas) events.push('bat');
    if (args[0] === Game.bodyLayer.canvas) events.push('body');
    original(...args);
  };
  try { Game.render(); } finally { ctx.drawImage = original; }
  assert.deepEqual(events, ['bat', 'body', 'bat', 'bat', 'body'],
    'settled body, duck, then the falling body (each body also has a shadow)');
});

test('sandbox: Tubtrooper makes room and may interrupt a charge to throw instead of diving', () => {
  for (const dir of [1, -1]) {
    Game.init({ sandbox: true });
    const trooper = fighter(dir === 1 ? 350 : 610, dir, 'tubtrooper');
    const enemy = fighter(trooper.x + dir * 230, -dir, 'jane'); disableAI(enemy);
    const ai = trooper.autopilot;
    ai.duckPlanTarget = enemy; ai.duckPlanT = 3; ai.duckMaintain = true; ai.duckIdeal = 380;
    ai.lampCheck = ai.spaceCD = ai.farCD = 100; ai.attackWait = 0; trooper.duckCD = 0;
    ai.update(1 / 60, trooper, enemy, Game.fighters);
    assert.equal(trooper.ctrl.mx, -dir, 'backs away while still facing the target');
    assert.equal(trooper.dir, dir); assert.equal(trooper.ctrl.noFace, true);

    trooper.x = dir === 1 ? 220 : 740; trooper.buildRig(0);
    enemy.x = trooper.x + dir * 400; enemy.buildRig(0);
    trooper.state = 'run'; trooper.vx = dir * 350; trooper.duckCD = 0;
    ai.startCharge(400); ai.attackWait = 0;
    const saved = Math.random;
    try {
      Math.random = () => .1; // exercise the optional charge-to-throw branch
      ai.update(1 / 60, trooper, enemy, Game.fighters);
      assert.equal(ai.mode, 'engage'); assert.equal(trooper.ctrl.run, false);
      trooper.update(1 / 60, enemy, Game.fighters);
      assert.equal(trooper.state, 'idle', 'he must plant his feet before the wind-up');
      ai.update(1 / 60, trooper, enemy, Game.fighters);
      assert.equal(trooper.state, 'duck_throw'); assert.equal(trooper.dive, false);
    } finally { Math.random = saved; }
  }
});

test('sandbox: peaceful fighters relax and stow weapons while the Patriot continues flying', () => {
  for (const skin of ['walt', 'homelander', 'saul', 'tubtrooper', 'negan', 'jane', 'chester']) {
    Game.init({ sandbox: true });
    const f = Game.spawnFighter(400, 1, 0, skin); f.reset(400, 1); disableAI(f);
    for (let i = 0; i < 45; i++) f.update(1 / 60, null, [f]);
    let p = f.targetPose();
    assert.equal(f.peaceful, true); assert.ok(Math.abs(p.tl) < 15, `${skin} stays upright`);
    if (skin === 'homelander') assert.ok(f.hoverY > 15, 'he hovers even when alone');
    else assert.ok(Math.abs(p.a1) < 12 && p.e1 < 35 && p.e2 < 35, `${skin} has lowered, gently bent arms`);
    assert.equal(f.rig.bd, undefined, `${skin} is not holding a weapon in the neutral rig`);
    f.ctrl.mx = 1;
    for (let i = 0; i < 30; i++) f.update(1 / 60, null, [f]);
    p = f.targetPose();
    if (skin === 'homelander') assert.ok(f.hoverY > 15, 'solo movement remains flight, not walking');
    else assert.ok(Math.abs(p.a1) < 25 && p.e1 < 35, `${skin} walks relaxed`);
    f.ctrl.mx = 0; f.ctrl.crouch = true;
    for (let i = 0; i < 30; i++) f.update(1 / 60, null, [f]);
    assert.equal(f.crouchActive, true); assert.ok(f.targetPose().e1 >= 90, `${skin} bends arms to crouch`);
    f.ctrl.crouch = false; f.ctrl.mx = 1; f.ctrl.run = true;
    for (let i = 0; i < 30; i++) f.update(1 / 60, null, [f]);
    assert.equal(f.state, 'run');
    if (skin === 'homelander') assert.ok(f.hoverY > 15, 'he glides when running');
    else assert.ok(f.targetPose().e1 >= 80, `${skin} bends arms to run`);
    if (skin === 'negan' || skin === 'chester') {
      assert.equal(f.rig.bd, undefined, 'the weapon remains stowed while peacefully running');
      const count = Game.batLayer.ctx.stats.drawImage, colors = new Set(Game.batLayer.ctx.stats.colors);
      Game.render();
      if (skin === 'negan') assert.ok(Game.batLayer.ctx.stats.drawImage > count, 'stowed bat is rendered');
      else assert.ok(Game.batLayer.ctx.stats.colors.has('#c71b2d') || colors.has('#c71b2d'), 'stowed guitar is rendered');
      f.ctrl.mx = 0; f.ctrl.run = false; f.state = 'idle';
      const enemy = fighter(700, -1, 'walt'); disableAI(enemy);
      f.update(1 / 60, enemy, [f, enemy]);
      assert.ok(f.rig.bd, 'the weapon can be drawn again for combat');
    }
  }
});

test('sandbox: solo AI can stand, walk, crouch, run and jump without treating the jump as an attack', () => {
  const cases = [
    [.10, 'stand'], [.50, 'walk'], [.75, 'crouch'], [.90, 'run'], [.99, 'jump'],
  ];
  for (const [roll, action] of cases) {
    Game.init({ sandbox: true });
    const f = fighter(480, 1, 'walt'), ai = f.autopilot;
    f.ambientRandom = () => roll; ai.wanderT = 0;
    ai.update(1 / 60, f, null, [f]);
    assert.equal(ai.wanderAction, action === 'jump' ? 'stand' : action);
    if (action === 'stand') assert.equal(f.ctrl.mx, 0);
    if (action === 'walk') assert.ok(f.ctrl.mx && !f.ctrl.run);
    if (action === 'crouch') assert.equal(f.ctrl.crouch, true);
    if (action === 'run') assert.ok(f.ctrl.mx && f.ctrl.run);
    if (action === 'jump') {
      assert.equal(f.ctrl.jump, true); assert.equal(f.ctrl.mx, 0);
      f.update(1 / 60, null, [f]); assert.equal(f.state, 'air'); assert.equal(f.dive, false);
    }
  }
});

test('sandbox: fighters have no speech or dialogue, including when knocked down', () => {
  Game.init({ sandbox: true });
  const f = fighter(400, 1, 'chester'); disableAI(f);
  const texts = gameCanvas.getContext('2d').stats.texts.length;
  tick(15); f.toRagdoll(0, 0, true); tick(2); Game.render();
  assert.equal('speech' in f, false);
  assert.equal(typeof f.speak, 'undefined');
  assert.equal(gameCanvas.getContext('2d').stats.texts.length, texts, 'no dialogue is drawn above fighters');
  for (const removed of ['drawSpeech', 'updateSpeech', 'CASUAL_LINES', 'DOWN_LINES', 'CHECK_LINES', 'CHESTER_HUMS'])
    assert.ok(!source.includes(removed), `${removed} should be removed from the engine`);
});

test('sandbox: wandering does not consume the combat random stream', () => {
  Game.init({ sandbox: true });
  const f = fighter(480, 1, 'jane'); f.autopilot.wanderT = 0;
  const saved = Math.random;
  try {
    Math.random = () => { throw new Error('ambient behaviour consumed combat RNG'); };
    f.autopilot.wander(1 / 60, f, 'idle');
  } finally { Math.random = saved; }
});

test('sandbox: a majority of independent Tubtrooper plans create distance without eliminating melee', () => {
  let retreat = 0, aggressive = 0;
  for (let seed = 1; seed <= 100; seed++) {
    seedRandom(seed * 7919); Game.init({ sandbox: true });
    const f = fighter(300, 1, 'tubtrooper'), enemy = fighter(530, -1, 'walt');
    disableAI(enemy); f.duckCD = 0; f.guardCD = 100;
    const ai = f.autopilot; ai.attackWait = 0; ai.lampCheck = ai.spaceCD = ai.farCD = 100;
    ai.update(1 / 60, f, enemy, Game.fighters);
    if (f.ctrl.mx < 0) retreat++;
    else if (!ai.duckMaintain) aggressive++;
  }
  assert.ok(retreat >= 65, `expected most plans to make space, got ${retreat}`);
  assert.ok(aggressive >= 8, `some plans should still choose close combat, got ${aggressive}`);
});

test('sandbox: each settled severed piece is behind the duck while falling pieces stay in front', () => {
  Game.init({ sandbox: true });
  const f = fighter(480, 1, 'walt'); f.hp = 0; f.rig = spreadRig();
  f.gorePieces = makeLaserPieces(f, { slope: 0, dir: 1 });
  assert.ok(f.gorePieces.length >= 2);
  for (const [index, piece] of f.gorePieces.entries()) piece.settled = index === 0;
  Game.ducks = [{ x: 480, y: 300, angle: 0, facing: 1 }];
  const events = [], ctx = Game.ctx, original = ctx.drawImage;
  ctx.drawImage = (...args) => {
    if (args[0] === Game.goreLayer.canvas) events.push('gore');
    if (args[0] === Game.batLayer.canvas) events.push('duck');
    original(...args);
  };
  try { Game.render(); } finally { ctx.drawImage = original; }
  assert.deepEqual(events, ['gore', 'duck', 'gore']);
});

test('bridge: an observer cannot target or react to anybody below the deck', () => {
  Game.init({ sandbox: true });
  const upper = fighter(600, -1, 'walt'), lower = fighter(720, -1, 'jane');
  disableAI(lower);
  upper.onBridge = true; upper.gy = BRIDGE_Y; upper.buildRig(0);
  upper.autopilot.wanderT = 10; upper.autopilot.wanderAction = 'stand';
  assert.equal(Game.findBestOpponent(upper), null);
  assert.equal(Game.findBestOpponent(lower), upper, 'pursuit from below remains possible');
  tick(1);
  assert.equal(upper.peaceful, true); assert.equal(upper.dir, -1, 'no facing or pursuit of the lower fighter');
  assert.notEqual(upper.state, 'attack');
  lower.y = Game.gy - (BRIDGE_Y + 70); lower.buildRig(0);
  assert.equal(Game.findBestOpponent(upper), null, 'even a nearby climber below the deck is hidden');
  lower.y = Game.gy - (BRIDGE_Y - 5); lower.buildRig(0);
  assert.equal(Game.findBestOpponent(upper), lower, 'a fighter who reaches bridge height can be seen');
});

test('bridge: the rare tackle is decided at a cooldown, not every frame', () => {
  assert.equal(BRIDGE_TACKLE_CHANCE, .04);
  const a = fighter(400, 1, 'jane'), b = fighter(530, -1, 'walt');
  for (const f of [a, b]) { f.onBridge = true; f.gy = BRIDGE_Y; f.cur = null; f.buildRig(0); }
  const ai = a.autopilot;
  ai.bridgeTackleCD = 0; ai.attackWait = ai.lampCheck = ai.spaceCD = ai.farCD = 100;
  const random = Math.random;
  try {
    Math.random = () => .9;
    ai.update(1 / 60, a, b, Game.fighters);
    assert.equal(a.onBridge, true, 'ordinary bridge combat does not force a fall');
    assert.ok(ai.bridgeTackleCD >= 4);
    Math.random = () => 0;
    ai.update(1 / 60, a, b, Game.fighters);
    assert.equal(a.onBridge, true, 'a failed roll cannot be repeated next frame');
    ai.bridgeTackleCD = 0;
    ai.update(1 / 60, a, b, Game.fighters);
    assert.equal(a.state, 'bridge_leap', 'a successful rare roll can still cause a fall');
    assert.equal(a.onBridge, false);
  } finally { Math.random = random; }
});

test('bridge: a lone fighter autonomously reaches a rope and descends safely at 30, 60 and 120 FPS', () => {
  for (const dt of [1 / 30, 1 / 60, 1 / 120]) {
    Game.init({ sandbox: true });
    const f = fighter(110, 1, 'walt');
    f.onBridge = true; f.gy = BRIDGE_Y; f.buildRig(0);
    f.autopilot.bridgeDescentWait = .1; f.autopilot.wanderT = 10;
    // Isolate uninterrupted descent; deliberate reversals have separate tests.
    f.autopilot.reconsiderRope = () => {};
    const hp = f.hp; let hanging = 0, previousFoot = BRIDGE_Y, landed = false;
    for (let i = 0; i < Math.ceil(20 / dt); i++) {
      Game.update(dt);
      if (f.state === 'lamp_hang' && f.lampAction === 'descend') {
        hanging++;
        const foot = f.gy - f.y, grip = f.lampRef.point(30 + f.lampClimb);
        assert.ok(Math.abs(foot - previousFoot) < 30, `no teleport during descent at ${dt}`);
        assert.ok(distance(f.rig.wN, grip) < 7 && distance(f.rig.wF, grip) < 7, `hands stay on the rope at ${dt}`);
        previousFoot = foot;
      }
      if (hanging && !f.onBridge && f.state === 'idle' && f.y === 0) { landed = true; break; }
    }
    assert.ok(hanging > 60, `a real sustained rope descent happened at ${dt}`);
    assert.ok(landed, `fighter lands on the lower floor at ${dt}`);
    assert.equal(f.hp, hp, 'controlled descent does not cause fall damage');
    assert.equal(f.gy, Game.gy); assert.equal(f.lampRef, null);
    assert.ok(Game.lamps.every(l => !l.riders.has(f)));
    Game.render();
  }
});

test('bridge: rope riders cannot collide head-on and multiple descending riders keep their distance', () => {
  Game.init({ sandbox: true });
  const lamp = Game.lamps[1], lower = fighter(lamp.x, 1, 'jane'); disableAI(lower);
  assert.equal(lower.startLampJump(lamp), true);
  advanceUntil(() => lower.state === 'lamp_hang', 180);
  lower.lampAction = 'climb'; lower.lampStamina = 20; lower.lampBreakAt = Infinity;
  const first = fighter(lamp.anchorX, 1, 'walt'); disableAI(first);
  first.onBridge = true; first.gy = BRIDGE_Y; first.buildRig(0);
  first.x = first.bridgeRopeApproach(lamp).x; first.buildRig(0);
  assert.equal(first.startLampDescent(lamp), false, 'do not descend into an ascending rider');
  lower.clearLamp(); lower.state = 'idle'; lower.y = 0; lower.gy = Game.gy;
  assert.equal(first.startLampDescent(lamp), true);
  assert.equal(lamp.canGrab(), false, 'a ground fighter cannot start an opposing climb');
  tick(1);
  const second = fighter(lamp.anchorX, 1, 'saul'); disableAI(second);
  second.onBridge = true; second.gy = BRIDGE_Y; second.buildRig(0);
  second.x = second.bridgeRopeApproach(lamp).x; second.buildRig(0);
  assert.equal(second.startLampDescent(lamp), true, 'a second person can follow from the top');
  for (let i = 0; i < 90; i++) {
    Game.update(1 / 60);
    assert.ok(second.lampClimb - first.lampClimb >= 89, 'riders cannot pass through each other');
  }
  assert.equal(lamp.riders.size, 2);
});

test('sandbox: cleanup actions are independent and restore broken map fixtures without ejecting riders', () => {
  Game.init({ sandbox: true });
  const live = fighter(220, 1, 'jane'), dead = fighter(780, -1, 'negan');
  disableAI(live, dead); dead.hp = 0; dead.toRagdoll(0, 0, true);
  Game.fx.gibs.push({ owner: dead.id }); Game.droppedBats.push({ kind: 'bat' });
  Game.ducks.push({ owner: live });
  Game.fx.bloodField.add(400, Game.gy + 8, 'seep'); Game.fx.bl.push({});
  live.bloodStains.push({ kind: 'blood' }); live.footBlood.N = 2;
  const broken = Game.lamps[0], kept = Game.lamps[1];
  assert.equal(Game.detachLamp(broken), false);
  broken.detached = true; Game.detachedLamps = 1; // simulate an old broken map state
  Game.fx.marks.push({ surf: 'floor' });

  Game.clearBodies();
  assert.deepEqual(Game.fighters, [live]); assert.equal(Game.fx.gibs.length, 0);
  assert.equal(Game.droppedBats.length, 0); assert.equal(Game.ducks.length, 1);
  assert.ok(Game.fx.bloodField.cells.size > 0); assert.equal(broken.detached, true);

  Game.clearBlood();
  assert.equal(Game.fx.bl.length, 0); assert.equal(Game.fx.bloodField.cells.size, 0);
  assert.equal(live.bloodStains.length, 0); assert.equal(live.footBlood.N, 0);
  assert.equal(Game.fx.marks.length, 1, 'cleaning blood does not restore the map');
  assert.equal(Game.fighters.length, 1); assert.equal(Game.ducks.length, 1);

  // Set up an actual rider on an intact rope. The detached fixture is the
  // only one that should be rebuilt; blood, entities and riders survive.
  Game.ducks = []; live.x = kept.x; live.buildRig(0);
  assert.equal(live.startLampJump(kept), true);
  advanceUntil(() => live.state === 'lamp_hang', 180);
  live.lampBreakAt = Infinity; live.lampAction = 'climb'; live.lampStamina = 20;
  Game.ducks.push({ owner: live }); Game.fx.bloodField.add(420, Game.gy + 8, 'seep');
  let clears = 0; const clearRect = Game.dctx.clearRect;
  Game.dctx.clearRect = (...args) => { clears++; clearRect(...args); };
  Game.restoreMap(); Game.dctx.clearRect = clearRect;
  assert.ok(clears > 0, 'impact-crack canvas is cleared');
  assert.equal(broken.detached, false); assert.equal(Game.detachedLamps, 0);
  assert.equal(Game.fx.marks.length, 0); assert.equal(live.lampRef, kept); assert.ok(kept.riders.has(live));
  assert.equal(Game.fighters.length, 1); assert.equal(Game.ducks.length, 1);
  assert.ok(Game.fx.bloodField.cells.size > 0, 'map restoration does not clean blood');

  assert.equal(Game.detachLamp(broken), false);
  broken.detached = true; Game.detachedLamps = 1; // legacy state for cleanup isolation
  Game.fx.gibs.push({}); Game.droppedBats.push({}); Game.fx.sm.push({});
  Game.clearAll();
  assert.equal(Game.fighters.length, 0); assert.equal(Game.ducks.length, 0);
  assert.equal(Game.droppedBats.length, 0); assert.equal(Game.fx.gibs.length, 0);
  assert.equal(Game.fx.sm.length, 0); assert.equal(Game.fx.bloodField.cells.size, 0);
  assert.equal(kept.riders.size, 0); assert.equal(live.lampRef, null);
  assert.equal(broken.detached, true, 'clear all does not secretly repair the map');
  Game.update(1); assert.equal(Game.fighters.length, 0, 'clear all never auto-respawns fighters');
});

test('sandbox: pause freezes physics, clocks and sound but permits camera movement and cleanup', () => {
  const listeners = new Map();
  const saved = {
    add: gameCanvas.addEventListener, remove: gameCanvas.removeEventListener,
    rect: gameCanvas.getBoundingClientRect, capture: gameCanvas.setPointerCapture,
    classList: gameCanvas.classList, raf: globalThis.requestAnimationFrame,
    cancel: globalThis.cancelAnimationFrame, removeWindow: globalThis.removeEventListener,
    audio: Snd.ac,
  };
  gameCanvas.addEventListener = (type, handler) => listeners.set(type, handler);
  gameCanvas.removeEventListener = (type, handler) => { if (listeners.get(type) === handler) listeners.delete(type); };
  gameCanvas.getBoundingClientRect = () => ({ left: 0, top: 0, width: 960, height: 540 });
  gameCanvas.setPointerCapture = () => {};
  gameCanvas.classList = { add() {}, remove() {} };
  let frame; globalThis.requestAnimationFrame = cb => { frame = cb; return 1; };
  globalThis.cancelAnimationFrame = () => {}; globalThis.removeEventListener = () => {};
  const audio = { state: 'running', calls: [], suspend() { this.calls.push('suspend'); this.state = 'suspended'; return Promise.resolve(); },
    resume() { this.calls.push('resume'); this.state = 'running'; return Promise.resolve(); } };
  let api;
  try {
    api = startGame(); Game.socialMode = false; Snd.ac = audio; api.selectSkin('jane');
    const f = fighter(400, 1, 'jane'); disableAI(f); f.ctrl.mx = 1;
    const base = performance.now(); frame(base + 20);
    api.setPaused(true);
    assert.equal(Game.paused, true); assert.deepEqual(audio.calls, ['suspend']);
    const snapshot = { x: f.x, t: f.t, time: Game.time, audience: Game.audience.time,
      theta: Game.lamps[1].theta, camera: Game.camera.y };
    const pixels = gameCanvas.getContext('2d').stats.drawImage;
    for (let i = 1; i <= 12; i++) frame(base + 20 + i * 100);
    Game.update(2);
    assert.deepEqual({ x: f.x, t: f.t, time: Game.time, audience: Game.audience.time,
      theta: Game.lamps[1].theta, camera: Game.camera.y }, snapshot);
    assert.equal(gameCanvas.getContext('2d').stats.drawImage, pixels, 'paused RAF does not repaint flickering frames');
    const event = { button: 0, pointerType: 'mouse', pointerId: 1, clientX: 650, clientY: 300, preventDefault() {} };
    listeners.get('pointerdown')(event); listeners.get('pointerup')(event);
    assert.equal(Game.fighters.length, 1, 'paused canvas does not add a fighter');
    const oldTarget = Game.camera.targetY;
    listeners.get('wheel')({ deltaY: -100, deltaMode: 0, preventDefault() {} });
    assert.ok(Game.camera.targetY < oldTarget, 'the paused camera responds to the wheel');
    assert.equal(Game.camera.y, Game.camera.targetY, 'paused camera movement is immediately visible');
    assert.equal(Game.time, snapshot.time);assert.equal(f.x, snapshot.x, 'camera input does not advance physics');
    Game.fx.bloodField.add(400, Game.gy + 5, 'seep'); api.clearBlood();
    assert.equal(Game.fx.bloodField.cells.size, 0);
    assert.ok(gameCanvas.getContext('2d').stats.drawImage > pixels, 'an explicit cleanup redraws the paused frame');
    api.setPaused(false); assert.deepEqual(audio.calls, ['suspend', 'resume']);
    frame(base + 1240);
    assert.ok(f.t > snapshot.t && f.x > snapshot.x, 'simulation resumes without a large catch-up step');
    assert.ok(f.t - snapshot.t <= .034);
  } finally {
    api?.destroy(); Snd.ac = saved.audio;
    gameCanvas.addEventListener = saved.add; gameCanvas.removeEventListener = saved.remove;
    gameCanvas.getBoundingClientRect = saved.rect; gameCanvas.setPointerCapture = saved.capture;
    gameCanvas.classList = saved.classList; globalThis.requestAnimationFrame = saved.raf;
    globalThis.cancelAnimationFrame = saved.cancel; globalThis.removeEventListener = saved.removeWindow;
  }
});

test('rope: AI can reverse either way continuously, without losing its grip or health', () => {
  for (const dt of [1 / 30, 1 / 60, 1 / 120]) for (const initial of ['climb', 'descend']) {
    Game.init({ sandbox: true });
    const lamp = Game.lamps[1], f = fighter(lamp.x, 1, 'jane');
    const originalUpdate = f.autopilot.update;
    disableAI(f);
    assert.equal(f.startLampJump(lamp), true);
    advanceUntil(() => f.state === 'lamp_hang', Math.ceil(3 / dt), dt);
    f.lampAction = 'climb'; f.lampStamina = 20; f.lampBreakAt = Infinity; f.tackleCheck = Infinity;
    advanceUntil(() => f.lampClimb > 390, Math.ceil(4 / dt), dt);
    f.lampAction = initial;
    const ai = f.autopilot; ai.update = originalUpdate;
    ai.ropeDecisionStamp = f.lampHangStamp; ai.ropeReversals = 0; ai.ropeDecisionT = 0;
    f.ambientRandom = () => 0;
    const before = f.gy - f.y, hp = f.hp;
    Game.update(dt);
    assert.equal(f.lampAction, initial === 'climb' ? 'descend' : 'climb');
    const after = f.gy - f.y;
    assert.ok(Math.abs(after - before) < 15, 'reversal does not teleport');
    assert.ok((after - before) * (initial === 'climb' ? 1 : -1) > 0, 'the rider actually changes direction');
    assert.ok(distance(f.rig.wN, lamp.point(30 + f.lampClimb)) < 7);
    assert.equal(f.hp, hp); assert.ok(lamp.riders.has(f));
    Game.render();
  }
});

test('rope: a reversal cannot create converging riders but can let them move apart', () => {
  Game.init({ sandbox: true });
  const lamp = Game.lamps[1], lower = fighter(lamp.x, 1); disableAI(lower);
  assert.equal(lower.startLampJump(lamp), true);
  advanceUntil(() => lower.state === 'lamp_hang', 180);
  lower.lampAction = 'climb'; lower.lampStamina = 20; lower.lampBreakAt = Infinity;
  advanceUntil(() => lower.lampClimb > 160, 180);
  const upper = fighter(lamp.x, 1); disableAI(upper);
  assert.equal(upper.startLampJump(lamp), true);
  advanceUntil(() => upper.state === 'lamp_hang', 180);
  // Names describe positions after the second person has joined below.
  const high = lower, low = upper;
  high.lampAction = 'climb'; low.lampAction = 'climb';
  assert.equal(high.reconsiderLampDirection('descend'), false, 'would move into the lower ascending rider');
  assert.equal(low.reconsiderLampDirection('descend'), true, 'the lower rider can move away');
  assert.equal(high.reconsiderLampDirection('descend'), true, 'following is safe after the other rider turns');
  assert.equal(low.reconsiderLampDirection('climb'), false, 'would create a head-on encounter');
  for (let i = 0; i < 75 && low.state === 'lamp_hang'; i++) {
    Game.update(1 / 60);
    if (low.state === 'lamp_hang') assert.ok(high.lampClimb - low.lampClimb >= 89);
  }
});

test('bridge: a hidden approaching rope climber can be watched, guarded against, ignored or avoided', () => {
  for (const [roll, response] of [[.1, 'ignore'], [.5, 'watch'], [.8, 'guard'], [.97, 'retreat']]) {
    Game.init({ sandbox: true });
    const lamp = Game.lamps[1], rider = fighter(lamp.x, 1, 'jane'); disableAI(rider);
    assert.equal(rider.startLampJump(lamp), true); advanceUntil(() => rider.state === 'lamp_hang', 180);
    rider.lampAction = 'climb'; rider.lampStamina = 20; rider.lampBreakAt = Infinity; rider.tackleCheck = Infinity;
    advanceUntil(() => rider.gy - rider.y < BRIDGE_Y + 340, 600);
    const upper = fighter(rider.x - 150, 1, 'walt');
    upper.onBridge = true; upper.gy = BRIDGE_Y; upper.buildRig(0);
    const ai = upper.autopilot; ai.bridgeDescentWait = 99; ai.wanderT = 99; ai.wanderAction = 'stand';
    upper.ambientRandom = () => roll;
    assert.equal(Game.findBestOpponent(upper), null, 'awareness does not make the climber a target');
    ai.update(1 / 60, upper, null, [upper]);
    if (response === 'ignore') {
      assert.equal(ai.bridgeAlert, null); assert.equal(upper.ctrl.mx, 0);
    } else {
      assert.equal(ai.bridgeAlert?.response, response);
      if (response === 'guard') assert.equal(upper.state, 'guard');
      else if (response === 'retreat') assert.equal(upper.ctrl.mx, -1);
      else assert.equal(upper.ctrl.mx, 0, 'watching does not approach the rope');
    }
    assert.notEqual(upper.state, 'attack');
  }
});

test('guard: even a stationary guard breathes while keeping both hands up', () => {
  const f = fighter(400, 1), enemy = fighter(580, -1); disableAI(f, enemy);
  assert.ok(f.startGuard(enemy)); f.guardMoves = false; f.guardDur = 3;
  tick(.35); const first = { head: { ...f.rig.head }, hand: { ...f.rig.wN }, x: f.x };
  tick(.55);
  assert.equal(f.state, 'guard'); assert.ok(Math.abs(f.x - first.x) < .01);
  assert.ok(distance(first.head, f.rig.head) > .3, 'head and torso breathe');
  assert.ok(distance(first.hand, f.rig.wN) > .3, 'hands follow breathing');
  assert.ok((f.rig.wN.x - f.rig.head.x) * f.dir > 30, 'the guard remains raised');
});

test('roll: real somersaults from standing and running lead to a planted two-foot jump or a choke', () => {
  for (const dt of [1 / 30, 1 / 60, 1 / 120]) for (const dir of [1, -1])
    for (const running of [false, true]) for (const follow of ['kick', 'choke']) {
      Game.init({ sandbox: true });
      const a = fighter(480 - dir * 130, dir, 'jane'), v = fighter(480, -dir, 'walt');
      disableAI(a, v); v.ctrl.noFace = true;
      if (running) { a.state = 'run'; a.vx = dir * 400; }
      assert.ok(a.startTacticalRoll(v, running, follow));
      let inverted = false, prevX = a.x;
      for (let i = 0; i < Math.ceil(1.4 / dt) && a.state === 'tactical_roll'; i++) {
        Game.update(dt);
        assert.ok(Math.abs(a.x - prevX) <= 760 * dt + 2, 'roll movement is continuous');
        prevX = a.x;
        if (a.state === 'tactical_roll') {
          if (a.rig.head.y > a.rig.pel.y) inverted = true;
          for (const k of ['head', 'pel', 'wN', 'wF', 'kN', 'kF', 'aN', 'aF'])
            assert.ok(a.rig[k].y <= a.gy + .01, `${k} stays above the floor`);
          const angle = Math.atan2(a.rig.head.y - a.rig.neck.y, a.rig.head.x - a.rig.neck.x) + Math.PI / 2;
          const height = 44, aspect = Math.max(.55, Math.min(1.35, skinHeads[a.skin]?.aspect || .8));
          const portraitBottom = a.rig.head.y + Math.abs(Math.sin(angle)) * height * aspect / 2 +
            Math.max((-height * .6 - 1) * Math.cos(angle), (height * .4 - 1) * Math.cos(angle));
          assert.ok(portraitBottom <= a.gy + .01, 'the rotated portrait also stays above the floor');
        }
      }
      assert.ok(inverted, 'body actually rotates upside down during the roll');
      if (follow === 'choke') {
        assert.equal(a.state, 'choke'); assert.equal(v.state, 'choked');
        assert.equal(a.chokeTarget, v); assert.equal(v.chokedBy, a);
      } else {
        assert.equal(a.state, 'standing_dropkick'); assert.equal(a.dir, v.dir);
        const start = a.x, hp = v.hp; assert.equal(a.vx, 0); assert.equal(a.y, 0);
        let airborne = false, extended = false;
        for (let i = 0; i < Math.ceil(.7 / dt) && v.hp === hp; i++) {
          Game.update(dt);
          if (!a.standingKickLaunched) assert.ok(Math.abs(a.x - start) < .1, 'both feet start from rest');
          airborne ||= a.y > 20;
          if (a.state === 'standing_dropkick' && a.st > .30 && a.y > 20) {
            extended = (a.rig.aN.x - a.rig.pel.x) * a.dir > 45 && (a.rig.aF.x - a.rig.pel.x) * a.dir > 35;
          }
        }
        assert.ok(airborne && extended, 'both legs extend in a real jump');
        assert.ok(v.hp < hp); assert.equal(v.state, 'push_stagger');
        assert.equal(v.rearPush, true); assert.equal(v.staggerDir, v.dir);
        const x = v.x; tick(.25, dt);
        assert.ok((v.x - x) * v.staggerDir > 10, 'victim stumbles forward');
      }
      Game.render();
    }
});

test('roll: the two-foot jump usually causes a forward stumble and cannot hit after interruption', () => {
  let falls = 0;
  for (let i = 0; i < 100; i++) {
    seedRandom(i + 321); Game.init({ sandbox: true });
    const a = fighter(420, 1), v = fighter(500, 1); disableAI(a, v);
    assert.ok(v.receiveStandingDropkick(a)); if (v.shoveWillFall) falls++;
  }
  assert.ok(falls > 1 && falls < 25, `rare falls: ${falls}/100`);
  Game.init({ sandbox: true });
  const a = fighter(350, 1), v = fighter(480, -1); disableAI(a, v); v.ctrl.noFace = true;
  assert.ok(a.startTacticalRoll(v, false, 'kick'));
  advanceUntil(() => a.state === 'standing_dropkick', 120);
  const hp = v.hp; a.takeHit(v, punch); tick(.7);
  assert.equal(v.hp, hp, 'an interrupted kick never lands later');
});

test('roll: autonomous fighters use both entries and can actually land follow-ups', () => {
  const counts = { running: 0, standing: 0, kick: 0, choke: 0 };
  const roll = Fighter.prototype.startTacticalRoll;
  const kick = Fighter.prototype.receiveStandingDropkick;
  const choke = Fighter.prototype.startChoke;
  try {
    Fighter.prototype.startTacticalRoll = function (v, running, ...rest) {
      const ok = roll.call(this, v, running, ...rest);
      if (ok) counts[running ? 'running' : 'standing']++;
      return ok;
    };
    Fighter.prototype.receiveStandingDropkick = function (...args) {
      const ok = kick.apply(this, args); if (ok) counts.kick++; return ok;
    };
    Fighter.prototype.startChoke = function (...args) {
      const fromRoll = this.state === 'tactical_roll';
      const ok = choke.apply(this, args); if (ok && fromRoll) counts.choke++; return ok;
    };
    for (const seed of [9, 23, 41, 77, 109, 151, 209, 277]) {
      seedRandom(seed); Game.init();
      for (let i = 0; i < 100 * 60; i++) Game.update(1 / 60);
    }
  } finally {
    Fighter.prototype.startTacticalRoll = roll;
    Fighter.prototype.receiveStandingDropkick = kick;
    Fighter.prototype.startChoke = choke;
  }
  console.log('autonomous roll events:', counts);
  for (const [name, count] of Object.entries(counts)) assert.ok(count > 0, `${name} happens in real play`);
  // Reactive defensive rolls can now add standing entries; both running and
  // planted entries, and their actual follow-ups, must remain represented.
  assert.ok(counts.running >= 2 && counts.standing >= 2, 'both entries occur repeatedly');
});

test('Hector: selectable portrait, seated rig and detailed wheelchair render on both floors', async () => {
  assert.equal(HEAD_URL.hector, '/faces/hector.png');
  assert.ok(SK_.hector?.chest && SK_.hector?.shinF);
  const png = await readFile(new URL('../public/faces/hector.png', import.meta.url));
  assert.equal(png.subarray(1, 4).toString(), 'PNG');
  for (const onBridge of [false, true]) {
    Game.init({ sandbox: true });
    const f = Game.spawnFighter(450, 1, 0, 'hector', { onBridge });
    disableAI(f); advanceUntil(() => f.state === 'idle', 600);
    assert.equal(f.skin, 'hector'); assert.ok(f.chair?.attached);
    assert.equal(f.chair.floor, onBridge ? BRIDGE_Y : Game.gy);
    assert.ok(f.rig.pel.y > f.gy - 75 && f.rig.pel.y < f.gy - 45, 'hips sit at chair-seat height');
    assert.ok((f.rig.kN.x - f.rig.pel.x) * f.dir > 20, 'knees stay forward in a sitting position');
    assert.ok(f.rig.aN.y > f.rig.kN.y + 20, 'lower legs rest toward the footplates');
    const arcs = Game.bodyLayer.ctx.stats.arc + Game.frontLayer.ctx.stats.arc;
    Game.render();
    assert.ok(Game.bodyLayer.ctx.stats.arc + Game.frontLayer.ctx.stats.arc > arcs, 'actual wheels are painted');
    assert.ok(Game.frontLayer.ctx.stats.colors.has('#bd8f32'), 'the armrest bell has brass detail');
    assert.equal(f.startLampJump(Game.lamps[1]), false);
    assert.equal(f.startTacticalRoll(f, false), false);
  }
});

test('Hector: walking and running turn real wheels and hands while the legs remain seated', () => {
  for (const dt of [1 / 30, 1 / 60, 1 / 120]) for (const dir of [1, -1]) {
    Game.init({ sandbox: true });
    const f = fighter(480, dir, 'hector'); disableAI(f);
    f.ctrl.mx = dir; f.ctrl.noFace = true;
    tick(.35, dt);
    const first = { x: f.x, angle: f.chair.angle, hand: { ...f.rig.wN },
      kneeX: f.rig.kN.x - f.x, footX: f.rig.aN.x - f.x };
    tick(.35, dt);
    assert.ok((f.x - first.x) * dir > 20, 'chair moves under hand power');
    assert.ok(Math.abs(f.chair.angle - first.angle) > .5, 'spokes turn with distance traveled');
    assert.ok(distance(first.hand, f.rig.wN) > 12, 'arms move as well as the chair');
    assert.ok(Math.abs((f.rig.kN.x - f.x) - first.kneeX) < 2);
    assert.ok(Math.abs((f.rig.aN.x - f.x) - first.footX) < 2, 'legs do not walk');
    f.ctrl.run = true; tick(.8, dt);
    assert.equal(f.state, 'run'); assert.equal(f.y, 0); assert.ok(f.chair.attached);
    assert.ok(Math.abs(f.vx) > 250, 'running accelerates the chair');
  }
});

test('Hector: wheel strokes keep the same anatomical elbow bend without flipping', () => {
  for (const dir of [1, -1]) {
    Game.init({ sandbox: true });
    const f = fighter(480, dir, 'hector'); disableAI(f); f.vx = 120 * dir;
    const previous = {};
    for (let i = 0; i <= 240; i++) {
      f.chair.angle = dir * i * Math.PI * 2 / 120; f.buildRig(0);
      for (const side of ['N', 'F']) {
        const r = f.rig, shoulder = r.sh, elbow = r[`e${side}`], wrist = r[`w${side}`];
        const dx = (wrist.x - shoulder.x) * dir, dy = wrist.y - shoulder.y;
        const ex = (elbow.x - shoulder.x) * dir, ey = elbow.y - shoulder.y;
        assert.ok(dx * ey - dy * ex > 1, `elbow bends consistently ${dir}/${side}/${i}`);
        assert.ok(Math.abs(distance(shoulder, elbow) - 35.5) < .01);
        assert.ok(Math.abs(distance(elbow, wrist) - 31) < .01);
        if (previous[side]) assert.ok(distance(elbow, previous[side]) < 5, 'elbow moves smoothly');
        previous[side] = { ...elbow };
      }
    }
  }
});

test('Hector: punches are hand attacks and chair movement never damages opponents', () => {
  for (const i of [0, 1, 2, 3]) {
    Game.init({ sandbox: true });
    const f = fighter(390, 1, 'hector'), v = fighter(480, -1); disableAI(f, v);
    assert.ok(f.startAttack(i)); assert.ok(f.atk.fist && !f.atk.air, 'no standing knee or airborne kick');
    tick(.27); assert.ok(v.hp < 100, 'a fist punch really hits');
    assert.ok(f.chair.attached); assert.ok(f.rig.pel.y > f.gy - 80);
  }
  for (const action of ['startJump', 'startHop', 'startDive']) {
    Game.init({ sandbox: true });
    const f = fighter(300, 1, 'hector'), v = fighter(500, -1); disableAI(f, v);
    f[action](); assert.equal(f.state, 'wheel_dodge'); assert.equal(f.y, 0); assert.equal(f.vy, 0);
    tick(.5); assert.equal(v.hp, 100, `${action} cannot hurt another fighter`);
  }
  Game.init({ sandbox: true });
  const f = fighter(300, 1, 'hector'), v = fighter(500, -1); disableAI(f, v);
  assert.equal(f.startShove(v), false); assert.equal(f.startChoke(v), false);
  assert.equal(f.startTacticalRoll(v, false), false); assert.equal(f.startHighTackle(v), false);
  f.state = 'run'; f.vx = 350; f.ctrl.mx = 1; f.ctrl.run = true;
  advanceUntil(() => f.state === 'wheel_bump', 120);
  assert.equal(v.hp, 100, 'even a full-speed collision does no damage');
  assert.equal(f.y, 0); assert.ok(f.chair.attached);
  assert.equal(typeof f.wheelCollision, 'undefined');
});

test('Hector cannot pull down a real rope rider as an extra damaging attack', () => {
  const { f: rider } = hangingPair();
  const helper = fighter(rider.x + 65, -1, 'jane'), hector = fighter(rider.x + 65, -1, 'hector');
  disableAI(helper, hector);
  helper.buildRig(0); hector.buildRig(0);
  assert.equal(helper.startLampPull(rider), true, 'a normal character can still use this rope mechanic');
  assert.equal(hector.startLampPull(rider), false, 'Hector is limited to fists');
  assert.equal(hector.state, 'idle'); assert.equal(rider.state, 'lamp_hang');
});

test('Hector: a real launching hit throws him from the chair, which then moves independently', () => {
  Game.init({ sandbox: true });
  const f = fighter(400, 1, 'hector'), v = fighter(455, -1); disableAI(f, v);
  f.takeHit(v, { ...punch, noStagger: true, launch: true, lvx: 220, lvy: 230 });
  assert.equal(f.state, 'ragdoll'); assert.equal(f.chair.attached, false);
  const before = f.chair.x;
  tick(.2); assert.notEqual(f.chair.x, before, 'chair rolls separately after the fall');
  assert.notEqual(f.rig.pel.x, f.chair.x, 'body does not remain glued to the chair');
  Game.render();
});

test('Hector: after a distant fall he crawls with his arms and remounts without teleporting', () => {
  for (const dt of [1 / 30, 1 / 60, 1 / 120]) for (const dir of [1, -1]) {
    Game.init({ sandbox: true });
    const f = fighter(480, dir, 'hector'); disableAI(f);
    f.toRagdoll(-dir * 200, 160); assert.equal(f.chair.attached, false);
    // Simulate a chair rolling some distance away; the body stays where it fell.
    f.chair.x = 480 + dir * 220; f.chair.vx = 0;
    advanceUntil(() => f.state === 'hector_crawl', Math.ceil(10 / dt), dt);
    const start = f.x, chairX = f.chair.x; let last = f.x, crawled = 0;
    let knee = null, ankle = null, hand = null, armMotion = false;
    for (let i = 0; i < Math.ceil(15 / dt) && f.state === 'hector_crawl'; i++) {
      Game.update(dt);
      assert.ok(Math.abs(f.x - last) <= 38 * dt + 5.1, 'no long-distance snap during recovery');
      if (f.state === 'hector_crawl' && f.blend <= 0) {
        crawled += Math.abs(f.x - last);
        const k = { x: f.rig.kN.x - f.rig.pel.x, y: f.rig.kN.y - f.rig.pel.y };
        const a = { x: f.rig.aN.x - f.rig.pel.x, y: f.rig.aN.y - f.rig.pel.y };
        const h = { x: f.rig.wN.x - f.rig.pel.x, y: f.rig.wN.y - f.rig.pel.y };
        if (knee) {
          assert.ok(distance(knee, k) < .05 && distance(ankle, a) < .05, 'legs drag instead of stepping');
          if (distance(hand, h) > 8) armMotion = true;
        } else hand = h;
        knee = k; ankle = a;
      }
      last = f.x;
    }
    assert.ok(Math.abs(chairX - start) > 100 && crawled > 80);
    assert.ok(armMotion, 'arms visibly pull him along');
    assert.equal(f.state, 'hector_remount'); assert.equal(f.chair.attached, false);
    advanceUntil(() => f.state === 'idle', Math.ceil(3 / dt), dt);
    assert.ok(f.chair.attached); assert.ok(Math.abs(f.x - f.chair.x) < .01);
    assert.ok(f.rig.pel.y > f.gy - 75, 'he returns to the seated pose');
  }
});

test('Hector alternates planted hand pulls while his legs drag close to the floor', () => {
  for (const dt of [1 / 30, 1 / 60, 1 / 120]) for (const dir of [1, -1]) {
    Game.init({ sandbox: true });
    const f = fighter(480, dir, 'hector'); disableAI(f);
    f.toRagdoll(-dir * 100, 100); f.chair.x = 480 + dir * 300; f.chair.vx = 0;
    advanceUntil(() => f.state === 'hector_crawl', Math.ceil(10 / dt), dt);
    tick(.4, dt);
    const previous = {}, planted = { N: 0, F: 0 }, raised = { N: 0, F: 0 };
    for (let i = 0; i < Math.ceil(2 / dt); i++) {
      Game.update(dt); assert.equal(f.state, 'hector_crawl');
      assert.ok(f.rig.aN.y > f.gy - 16 && f.rig.aF.y > f.gy - 16, 'the legs drag rather than float');
      for (const [side, offset] of [['N', 0], ['F', .5]]) {
        const phase = f.st * .95 + offset, cycle = Math.floor(phase), u = phase - cycle, p = f.rig['w' + side];
        if (u < .55 && previous[side]?.cycle === cycle && previous[side]?.u < .55) {
          assert.ok(distance(p, previous[side].p) < .1, 'the pulling hand is planted in world space');
          planted[side]++;
        }
        if (u > .68 && u < .9 && p.y < f.gy - 10) raised[side]++;
        previous[side] = { cycle, u, p: { ...p } };
      }
    }
    assert.ok(planted.N > 5 && planted.F > 5 && raised.N > 2 && raised.F > 2, JSON.stringify({ dt, dir, planted, raised }));
  }
});

test('Hector: death leaves a ragdoll and detached chair until bodies are cleared', () => {
  Game.init({ sandbox: true });
  const f = fighter(450, 1, 'hector'); disableAI(f);
  f.hp = 0; f.toRagdoll(100, 150); tick(2);
  assert.equal(f.state, 'ragdoll'); assert.equal(f.chair.attached, false);
  const x = f.chair.x; Game.paused = true; Game.update(1);
  assert.equal(f.chair.x, x, 'pause also freezes the loose wheelchair');
  Game.render(); Game.clearBodies(); assert.ok(!Game.fighters.includes(f));
});

test('Hector special remains implemented but is disabled on every public game init', () => {
  for (const sandbox of [false, true]) {
    Game.init({ sandbox }); Game.autoSpawn = false; Game.fighters = [];
    const h = fighter(300, 1, 'hector'), enemy = fighter(800, -1, 'jane'); disableAI(h, enemy);
    h.specialCombatT = 30;
    assert.equal(Game.hectorSpecialEnabled, false);
    assert.equal(Game.canHectorCall(h), false); assert.equal(Game.beginHectorSpecial(h), false);
    tick(15);
    assert.equal(Game.special, null); assert.equal(Game.cars.length, 0); assert.equal(Game.pendingCalls.length, 0);
    Game.hectorSpecialEnabled = true; Game.init({ sandbox });
    assert.equal(Game.hectorSpecialEnabled, false, 'restarting cannot expose the future ability');
  }
});

test('Hector call: the hand and phone go around the head without elbow flips', () => {
  const oldHead = skinHeads.hector;
  try {
    for (const aspect of [.55, .9, 1.35]) for (const dt of [1 / 30, 1 / 60, 1 / 120]) for (const dir of [1, -1]) {
      skinHeads.hector = { img: { complete: true, naturalWidth: aspect * 100, naturalHeight: 100 }, aspect, loaded: true };
      Game.init({ sandbox: true }); Game.hectorSpecialEnabled = true;
      const h = fighter(dir > 0 ? 300 : 660, dir, 'hector'), enemy = fighter(dir > 0 ? 800 : 150, -dir);
      disableAI(h, enemy); h.specialCombatT = 9;
      assert.ok(Game.beginHectorSpecial(h));
      let last = null, checked = 0, frames = 0;
      while (Game.special && Game.special.phase !== 'unzoom' && frames++ < Math.ceil(8 / dt)) {
        Game.update(dt);
        const s = Game.special;
        if (!s || !['phone', 'return'].includes(s.phase) || !s.phoneVisible) { last = null; continue; }
        const r = h.rig;
        assertPhoneOutsideHead(r, aspect, `Hector: aspect ${aspect}, dt ${dt}, dir ${dir}, ${s.phase} ${s.t}`);
        const ex = (r.eN.x-r.sh.x)*dir, ey = r.eN.y-r.sh.y;
        const wx = (r.wN.x-r.sh.x)*dir, wy = r.wN.y-r.sh.y;
        assert.ok(wx*ey-wy*ex > 1, 'the elbow keeps its bend side');
        assert.ok(Math.abs(distance(r.sh,r.eN)-35.5) < .01 && Math.abs(distance(r.eN,r.wN)-31) < .01);
        if (last) assert.ok(distance(r.eN,last) < 13, 'the elbow stays continuous');
        last = { ...r.eN }; checked++;
      }
      assert.equal(Game.special?.phase, 'unzoom', 'the call finishes');
      assert.ok(checked > 20, 'both raising and lowering were sampled');
    }
  } finally { skinHeads.hector = oldHead; }
});

test('Hector call: the desert uses two articulated in-game siblings, one with an axe and the other answering', () => {
  const oldHead = skinHeads.salamanca;
  try {
    for (const aspect of [.55, .9, 1.35]) for (const caller of [0, 1]) {
      skinHeads.salamanca = { img: { complete: true, naturalWidth: aspect*100, naturalHeight: 100 }, aspect, loaded: true };
      for (let i = 0; i <= 132; i++) {
        const t=i/60, actors=familyCutawayActors({ t, caller, axeIndex: 1-caller }, Game.W);
        assert.deepEqual(actors.map(f => f.skin), caller === 0 ? ['salamanca', 'salamanca_axe'] : ['salamanca_axe', 'salamanca']);
        assert.equal(actors.filter(f => f.axe).length, 1); assert.ok(actors[1-caller].rig.bd);
        for (const f of actors) {
          assert.ok(Math.abs(distance(f.rig.sh, f.rig.eN) - 35.5) < .01);
          assert.ok(Math.abs(distance(f.rig.eN, f.rig.wN) - 31) < .01);
          assert.ok(Math.abs(f.rig.aN.y - f.gy) < 12, 'feet stay at the ground plane');
        }
        if (t >= .18) {
          assert.equal(actors.filter(f => f.phone).length, 1); assert.equal(actors[caller].phone, true);
          assertPhoneOutsideHead(actors[caller].rig, aspect, `brother: caller ${caller}, t ${t}`);
        }
      }
    }
  } finally { skinHeads.salamanca = oldHead; }
});

test('Hector call: camera moves run at normal speed rather than slow motion', () => {
  for (const dt of [1 / 30, 1 / 60, 1 / 120]) {
    Game.init({ sandbox: true }); Game.hectorSpecialEnabled = true;
    const h = fighter(300, 1, 'hector'), enemy = fighter(800, -1); disableAI(h, enemy);
    h.specialCombatT = 9; assert.ok(Game.beginHectorSpecial(h));
    for (let i = 0; i < Math.floor(.4 / dt); i++) {
      const t = Game.time; Game.update(dt);
      assert.ok(Math.abs(Game.time - t - dt) < 1e-9, 'zoom-in keeps full simulation speed');
    }
    advanceUntil(() => Game.special?.phase === 'unzoom', Math.ceil(8 / dt), dt);
    for (let i = 0; i < Math.floor(.4 / dt); i++) {
      const t = Game.time; Game.update(dt);
      assert.ok(Math.abs(Game.time - t - dt) < 1e-9, 'zoom-out keeps full simulation speed');
    }
  }
});

test('Hector call: a single real call freezes the world, survives pause, and brings the car and two allies at common frame rates', () => {
  for (const dt of [1 / 30, 1 / 60, 1 / 120]) {
    Game.init({ sandbox: true }); Game.hectorSpecialEnabled = true;
    const h = fighter(360, 1, 'hector'), enemy = fighter(830, -1, 'jane'); disableAI(h, enemy);
    tick(8.5, dt); assert.equal(Game.special, null, 'not an immediate decorative event');
    advanceUntil(() => Game.special?.phase === 'phone', Math.ceil(3 / dt), dt);
    const frozen = { world: Game.time, enemyT: enemy.t, enemyX: enemy.x, hand: { ...h.rig.wN } };
    tick(1.7, dt);
    assert.equal(Game.special.phase, 'phone');
    assert.equal(Game.time, frozen.world); assert.equal(enemy.t, frozen.enemyT); assert.equal(enemy.x, frozen.enemyX);
    assert.ok(distance(h.rig.wN, frozen.hand) > 10, 'the actual hand moves to the telephone during the freeze');
    assert.equal(Game.special.phoneVisible, true); assert.ok(Game.camera.zoom > 2);
    Game.render();
    advanceUntil(() => Game.special?.phase === 'desert', Math.ceil(5 / dt), dt);
    Game.render();
    const paused = { t: Game.special.t, phase: Game.special.phase, time: Game.time, camera: { ...Game.camera } };
    Game.paused = true; tick(2, dt);
    assert.equal(Game.special.t, paused.t); assert.equal(Game.special.phase, paused.phase);
    assert.equal(Game.time, paused.time); assert.deepEqual(Game.camera, paused.camera);
    Game.paused = false;
    advanceUntil(() => !Game.special, Math.ceil(8 / dt), dt);
    assert.equal(h.specialUsed, true); assert.equal(h.state, 'idle');
    assert.equal(Game.pendingCalls.length, 1); assert.equal(Game.cars.length, 0);
    tick(3, dt); assert.equal(Game.cars.length, 0, 'the car does not appear instantly');
    advanceUntil(() => Game.cars.length === 1, Math.ceil(5 / dt), dt);
    const car = Game.cars[0], start = car.x;
    assert.equal(car.phase, 'approach');
    advanceUntil(() => car.phase === 'parked', Math.ceil(8 / dt), dt);
    assert.ok(Math.abs(car.x - start) > 250, 'the car travels into the arena');
    assert.equal(car.brothers.length, 2);
    assert.deepEqual(new Set(car.brothers.map(b => b.skin)), new Set(['salamanca', 'salamanca_axe']));
    assert.ok(car.brothers.every(b => Game.areAllies(h, b) && b.familyOwner === h && b.hp > 0));
    assert.equal(h.hp, 100, 'the family car does not hurt its owner');
    Game.render();
    tick(1.5, dt); assert.ok(car.brothers.every(b => b.state !== 'car_exit'), 'both finish getting out');
    assert.equal(Game.cars.length, 1); assert.equal(Game.pendingCalls.length, 0);
  }
});

test('Hector call: interruptions and cleanup do not leave a stuck camera or summon', () => {
  Game.init({ sandbox: true }); Game.hectorSpecialEnabled = true;
  const h = fighter(400, 1, 'hector'), enemy = fighter(800, -1); disableAI(h, enemy);
  h.specialCombatT = 9;
  const before = { ...Game.camera };
  assert.ok(Game.beginHectorSpecial(h)); tick(.18);
  h.takeHit(enemy, punch); assert.equal(h.state, 'hit');
  Game.update(1 / 60);
  assert.equal(Game.special, null); assert.equal(h.state, 'hit', 'a real hit is not overwritten');
  assert.equal(h.specialUsed, false); assert.ok(h.specialCombatT < 9, 'retry is not immediate');
  assert.deepEqual(Game.camera, before); assert.equal(Game.pendingCalls.length, 0);
  h.state = 'idle'; h.specialCombatT = 9; h.invT = 0;
  assert.ok(Game.beginHectorSpecial(h)); tick(1.5);
  Game.paused = true; Game.clearAll();
  assert.equal(Game.special, null); assert.deepEqual(Game.camera, before);
  assert.equal(Game.pendingCalls.length, 0); assert.equal(Game.cars.length, 0);
  Game.paused = false; tick(12); assert.equal(Game.fighters.length, 0); assert.equal(Game.cars.length, 0);
});

test('Hector call: the approaching car hits enemies once but not its family or the upper floor', () => {
  Game.init({ sandbox: true }); Game.hectorSpecialEnabled = true;
  const h = fighter(270, 1, 'hector'), enemy = fighter(850, -1), rivalHector = fighter(740, -1, 'hector');
  const ally = fighter(630, -1, 'salamanca'), upper = fighter(780, -1, 'walt');
  disableAI(h, enemy, rivalHector, ally, upper);
  ally.familyId = h.familyId; ally.familyOwner = h;
  upper.onBridge = true; upper.gy = BRIDGE_Y; upper.y = 0; upper.buildRig(0);
  const car = Game.spawnFamilyCar({ owner: h, axeIndex: 0, caller: 1 });
  advanceUntil(() => car.phase === 'parked', 600);
  assert.equal(enemy.hp, 85); assert.equal(rivalHector.hp, 85, 'an unrelated Hector is still an opponent');
  assert.equal(ally.hp, 100); assert.equal(h.hp, 100); assert.equal(upper.hp, 100);
  assert.ok(car.hits.has(enemy) && car.hits.has(rivalHector));
  assert.ok(!car.hits.has(ally) && !car.hits.has(h) && !car.hits.has(upper));
  assert.equal(car.hits.size, 2, 'each actual collision is recorded once');
  Game.render();
});

test('Hector call: the longer car stops clear of the chair, including near the centre on a narrow screen', () => {
  const dimensions = [globalThis.innerWidth, globalThis.innerHeight];
  try {
    for (const [width, height] of [[1280, 720], [390, 844]]) for (const dt of [1 / 30, 1 / 60, 1 / 120]) {
      globalThis.innerWidth = width; globalThis.innerHeight = height;
      for (const fraction of [.1, .25, .49, .51, .75, .9]) {
        Game.init({ sandbox: true }); Game.hectorSpecialEnabled = true;
        const h = fighter(Game.W * fraction, fraction < .5 ? 1 : -1, 'hector'); disableAI(h);
        const car = Game.spawnFamilyCar({ owner: h, axeIndex: 1, caller: 0 }), startX = car.x;
        assert.ok(Math.abs((h.x-(car.target+car.dir*CAR_HALF))*car.dir-35) < .01,
          `the ${CAR_HALF*2}-unit car's front stays 35 units clear of Hector`);
        advanceUntil(() => car.phase === 'parked', Math.ceil(8 / dt), dt);
        assert.ok(car.brothers.every(b => b.x >= b.minX && b.x <= b.maxX && Game.areAllies(h,b)));
        assert.equal(car.brothers.length, 2);
        assert.ok(Math.abs(car.wheelAngle) > .5, 'wheel rotation follows the approach');
        assert.ok(Math.abs(car.wheelAngle-(car.x-startX)/37) < 1e-8, 'wheel angle tracks world displacement in either direction');
        if (Game.W === 800 && (fraction === .49 || fraction === .51)) {
          assert.ok(car.x-CAR_HALF < 0 || car.x+CAR_HALF > Game.W, 'the rear can remain offscreen rather than cover Hector');
        }
      }
    }
  } finally { [globalThis.innerWidth, globalThis.innerHeight] = dimensions; }
});

test('Hector call: rotating the viewport during arrival keeps the car clear of its original parking point', () => {
  const dimensions = [globalThis.innerWidth, globalThis.innerHeight];
  try {
    for (const dt of [1 / 30, 1 / 60, 1 / 120]) for (const fraction of [.15, .49, .51, .85]) {
      for (const stage of ['early', 'late', 'doors', 'parked']) {
        globalThis.innerWidth = 1920; globalThis.innerHeight = 720;
        Game.init({ sandbox: true }); Game.hectorSpecialEnabled = true;
        const h = fighter(Game.W * fraction, fraction < .5 ? 1 : -1, 'hector'); disableAI(h);
        const car = Game.spawnFamilyCar({ owner: h, axeIndex: 1, caller: 0 });
        if (stage === 'early') tick(.3, dt);
        else if (stage === 'late') advanceUntil(() => Math.abs(car.x-car.target) < 90, Math.ceil(8 / dt), dt);
        else advanceUntil(() => car.phase === stage, Math.ceil(8 / dt), dt);
        const oldTarget = car.target, oldX = car.x, dir = car.dir;
        globalThis.innerWidth = 390; globalThis.innerHeight = 844; Game.resize();
        const anchor = Math.max(70, Math.min(Game.W-70, oldTarget + dir*(CAR_HALF+35)));
        assert.equal(car.target, anchor - dir*(CAR_HALF+35), `${stage}: parking point follows the resized arena`);
        if (stage === 'early' && dir === 1) assert.equal(car.x, oldX, 'a car still on its way is not needlessly moved');
        assert.ok((car.target-car.x)*dir >= -.001, `${stage}: the car has not passed the new stop`);
        assert.ok(h.x >= h.minX && h.x <= h.maxX, `${stage}: Hector is visible even if resize occurs while paused`);
        assert.equal(h.chair.x, h.x);
        assert.ok((h.x-(car.x+dir*CAR_HALF))*dir >= 35-.01, `${stage} ${fraction}: the bumper is clear immediately after resize`);
        Game.update(dt); Game.render();
        assert.ok((h.x-(car.x+dir*CAR_HALF))*dir >= 35-.01, `${stage} ${fraction} dt=${dt}: bumper=${car.x+dir*CAR_HALF}, Hector=${h.x}`);
        advanceUntil(() => car.phase === 'parked', Math.ceil(8 / dt), dt);
        assert.equal(car.brothers.length, 2);
        assert.ok(car.brothers.every(b => Game.areAllies(h,b)));
      }
    }
  } finally { [globalThis.innerWidth, globalThis.innerHeight] = dimensions; }
});

test('Hector call: resizing a parked car does not drag siblings who have already exited', () => {
  const dimensions = [globalThis.innerWidth, globalThis.innerHeight];
  try {
    globalThis.innerWidth = 1920; globalThis.innerHeight = 720;
    Game.init({ sandbox: true }); Game.hectorSpecialEnabled = true;
    const h = fighter(1105, -1, 'hector'); disableAI(h);
    const car = Game.spawnFamilyCar({ owner: h, axeIndex: 1, caller: 0 });
    advanceUntil(() => car.phase === 'parked'); disableAI(...car.brothers); tick(1);
    assert.ok(car.brothers.every(f => f.state !== 'car_exit'));
    const positions = car.brothers.map(f => f.x), oldCarX = car.x;
    globalThis.innerWidth = 390; globalThis.innerHeight = 844; Game.resize();
    assert.notEqual(car.x, oldCarX, 'the parked car is repositioned with the arena');
    assert.deepEqual(car.brothers.map(f => f.x), positions, 'free fighters do not move with the car');
  } finally { [globalThis.innerWidth, globalThis.innerHeight] = dimensions; }
});

test('Hector call: mirrored car wheels still roll in the direction of travel', () => {
  for (const dir of [1, -1]) {
    const g = makeCanvas().getContext('2d'), angles = [];
    g.rotate = a => angles.push(a);
    drawMercedes(g, { x: 480, y: 468, dir, wheelAngle: dir*1.25, doors: 0 });
    assert.deepEqual(angles, [1.25, 1.25], 'the body mirror reverses local wheel rotation exactly once');
  }
});

test('Hector call: family fighters attack opponents, not one another, with real axes and cleanable blood', () => {
  Game.init({ sandbox: true }); Game.hectorSpecialEnabled = true;
  const h = fighter(180, 1, 'hector'), ally = fighter(330, 1, 'salamanca_axe'), sibling = fighter(410, 1, 'salamanca');
  const enemy = fighter(520, -1, 'jane'); disableAI(h, ally, sibling, enemy);
  ally.familyId = sibling.familyId = h.familyId; ally.familyOwner = sibling.familyOwner = h;
  assert.equal(Game.findBestOpponent(ally), enemy);
  assert.equal(Game.findBestOpponent(h), enemy);
  assert.ok(ally.startAttack(0)); assert.equal(ally.atk.axe, true);
  assert.equal(ally.tryHit(ally.atk, [sibling, h]), false);
  assert.equal(sibling.hp, 100); assert.equal(h.hp, 100);
  sibling.takeHit(ally, ally.atk); assert.equal(sibling.hp, 100, 'direct attack paths also reject friendly fire');
  sibling.x = 840; sibling.buildRig(0); enemy.x = 405; enemy.buildRig(0);
  assert.equal(ally.tryHit(ally.atk, [enemy]), true);
  assert.ok(enemy.hp < 100); assert.ok(ally.axeBlood > 0);
  ally.buildRig(0);
  Game.render(); assert.ok(Game.batLayer.ctx.stats.colors.has('#771019'), 'blood is drawn on the actual held axe');
  Game.clearBlood(); assert.equal(ally.axeBlood, 0);
  ally.axeBlood = .8; Game.ko(ally, enemy, { pw: .5, noStagger: true });
  const dropped = Game.droppedBats.find(b => b.kind === 'axe');
  assert.ok(dropped && dropped.blood > 0, 'the axe can fall as a separate object');
  Game.render(); Game.clearBlood(); assert.equal(dropped.blood, 0);
  Game.clearAll(); assert.equal(Game.droppedBats.length, 0);
});

test('Hector call: a helper approaches a downed relative and helps them get up without attacking them', () => {
  for (const dt of [1 / 30, 1 / 60, 1 / 120]) {
    Game.init({ sandbox: true }); Game.hectorSpecialEnabled = true;
    const h = fighter(440, 1, 'hector'), helper = fighter(230, 1, 'salamanca');
    disableAI(h); helper.familyId = h.familyId; helper.familyOwner = h;
    h.toRagdoll(0, 0, true); h.fastGetup = false;
    // Hold the patient down long enough for AI to reach them; grounded() is real physics.
    for (let i = 0; i < Math.ceil(4 / dt) && helper.state !== 'assist_lift'; i++) {
      if (h.rag) h.rag.t = 0;
      Game.update(dt);
    }
    assert.equal(helper.state, 'assist_lift'); assert.equal(helper.assistTarget, h); assert.equal(h.assistedBy, helper);
    const before = h.hp;
    advanceUntil(() => ['hector_crawl', 'hector_remount', 'idle'].includes(h.state), Math.ceil(4 / dt), dt);
    assert.equal(h.hp, before); assert.notEqual(h.state, 'ragdoll');
    advanceUntil(() => helper.state === 'idle', Math.ceil(4 / dt), dt);
    assert.equal(helper.assistTarget, null); assert.equal(h.assistedBy, null);
    Game.render();
  }
});

test('Hector call: brothers can actually follow Hector onto the bridge by rope', () => {
  for (const dt of [1 / 30, 1 / 60, 1 / 120]) {
    Game.init({ sandbox: true }); Game.hectorSpecialEnabled = true;
    const h = fighter(500, 1, 'hector'), helpers = [fighter(180, 1, 'salamanca'), fighter(260, 1, 'salamanca_axe')];
    disableAI(h); h.onBridge = true; h.gy = BRIDGE_Y; h.chair.floor = BRIDGE_Y; h.chair.y = BRIDGE_Y; h.buildRig(0);
    for (const helper of helpers) { helper.familyId = h.familyId; helper.familyOwner = h; }
    const hanging = [0, 0];
    for (let i = 0; i < Math.ceil(25 / dt) && helpers.some(f => !f.onBridge); i++) {
      Game.update(dt); helpers.forEach((f, j) => { if (f.state === 'lamp_hang') hanging[j]++; });
    }
    for (let j = 0; j < helpers.length; j++) {
      const helper = helpers[j];
      assert.ok(hanging[j] > 30, 'there is a continuous climb rather than a teleport');
      assert.equal(helper.onBridge, true); assert.equal(helper.gy, BRIDGE_Y);
      assert.equal(helper.hp, 100); assert.equal(Game.findBestOpponent(helper), null);
    }
    Game.render();
  }
});

test('Hector call: autonomous fights can trigger the complete call and allies engage real enemies', () => {
  const counts = { started: 0, attempts: 0, completed: 0, interrupted: 0, arrived: 0, allyHits: 0, friendlyHits: 0 };
  const interruptionPhases = {};
  const takeHit = Fighter.prototype.takeHit;
  try {
    Fighter.prototype.takeHit = function (att, ...args) {
      const before = this.hp; const result = takeHit.call(this, att, ...args);
      if (att?.familyOwner && this.hp < before) {
        if (Game.areAllies(this, att)) counts.friendlyHits++;
        else counts.allyHits++;
      }
      return result;
    };
    for (const seed of [3, 7, 11, 13, 17, 23, 29, 41, 43, 59, 73, 77, 89, 101, 109, 127, 151, 163, 191, 209, 223, 251, 277, 307, 331, 367, 401]) {
      seedRandom(seed); Game.init({ sandbox: true }); Game.hectorSpecialEnabled = true;
      const h = fighter(300, 1, 'hector'), enemy = fighter(670, -1, 'jane');
      let called = false, arrived = false, inCall = false, lastPhase = null;
      for (let i = 0; i < 45 * 60; i++) {
        Game.update(1 / 60);
        const active = Game.special?.owner === h;
        if (active && !inCall) counts.attempts++;
        if (!active && inCall) {
          if (Game.pendingCalls.some(call => call.owner === h)) counts.completed++;
          else { counts.interrupted++; interruptionPhases[lastPhase] = (interruptionPhases[lastPhase] || 0) + 1; }
        }
        inCall = active;
        if (active) { called = true; lastPhase = Game.special.phase; }
        if (Game.cars.some(c => c.owner === h && c.brothers.length === 2)) arrived = true;
        if (h.hp <= 0 && enemy.hp <= 0 && !Game.special && !Game.pendingCalls.length) break;
      }
      if (called) counts.started++;
      if (arrived) counts.arrived++;
    }
  } finally { Fighter.prototype.takeHit = takeHit; }
  console.log('autonomous Hector call:', counts, 'interrupted phases:', interruptionPhases);
  assert.ok(counts.started >= 3, 'AI can trigger the event in ordinary fights');
  assert.ok(counts.completed >= 2 && counts.arrived >= 2, 'the calls complete and allies actually arrive');
  assert.ok(counts.attempts <= counts.started * 3, 'interruptions must not repeatedly flash the cinematic');
  assert.ok(counts.allyHits > 0, 'allies really fight'); assert.equal(counts.friendlyHits, 0);
});

test('Hector call: interrupting a helper always releases the downed relative', () => {
  for (const interruption of ['punch', 'shove', 'standing dropkick', 'choke', 'cleanup']) {
    Game.init({ sandbox: true }); Game.hectorSpecialEnabled = true;
    const h = fighter(480, 1, 'hector'), helper = fighter(420, 1, 'salamanca'), enemy = fighter(350, 1, 'jane');
    disableAI(h, helper, enemy); helper.familyId = h.familyId; helper.familyOwner = h;
    h.toRagdoll(0, 0, true); tick(1.2);
    assert.ok(h.rag?.grounded()); h.rag.t = 0;
    helper.x = h.x - 65; helper.state = 'idle'; helper.buildRig(0);
    assert.equal(helper.startAssist(h), true, interruption);
    if (interruption === 'punch') helper.takeHit(enemy, punch);
    if (interruption === 'shove') assert.equal(helper.receiveShove(enemy), true);
    if (interruption === 'standing dropkick') {
      enemy.x = helper.x - 65; enemy.dir = helper.dir;
      assert.equal(helper.receiveStandingDropkick(enemy), true);
    }
    if (interruption === 'choke') {
      enemy.x = helper.x - helper.dir * 48; enemy.state = 'tactical_roll';
      enemy.rollDirection = -helper.dir; enemy.rollTarget = helper; enemy.chokeCD = 0;
      assert.equal(enemy.startChoke(helper), true);
    }
    if (interruption === 'cleanup') { helper.hp = 0; Game.clearBodies(); }
    assert.equal(h.assistedBy, null, `${interruption}: patient was released`);
    assert.equal(helper.assistTarget, null, `${interruption}: helper released the link`);
    if (h.rag) h.rag.t = 4.3;
    advanceUntil(() => h.state !== 'ragdoll', 600);
  }
});

test('Hector: a real high tackle drops both body and chair from the bridge to the lower floor', () => {
  for (const dt of [1 / 30, 1 / 60, 1 / 120]) {
    Game.init({ sandbox: true });
    const h = fighter(490, 1, 'hector'), attacker = fighter(350, 1, 'jane'); disableAI(h, attacker);
    for (const f of [h, attacker]) { f.onBridge = true; f.gy = BRIDGE_Y; f.cur = null; f.buildRig(0); }
    h.updateWheelchair(0);
    assert.equal(attacker.startHighTackle(h), true);
    advanceUntil(() => h.state === 'ragdoll', Math.ceil(3 / dt), dt);
    assert.equal(h.onBridge, false); assert.equal(h.chair.attached, false);
    assert.ok(h.chair.y < Game.gy - 500 && h.chair.floor === Game.gy);
    advanceUntil(() => Math.abs(h.chair.y - Game.gy) < 1, Math.ceil(15 / dt), dt);
    assert.ok(Math.abs(h.chair.y - Game.gy) < 1, 'the detached chair follows gravity to the same floor');
    if (h.hp > 0 && !['hector_crawl', 'hector_remount', 'idle'].includes(h.state))
      advanceUntil(() => h.hp <= 0 || ['hector_crawl', 'hector_remount', 'idle'].includes(h.state), Math.ceil(15 / dt), dt);
    if (h.hp > 0) {
      advanceUntil(() => h.state === 'idle', Math.ceil(35 / dt), dt);
      assert.equal(h.chair.attached, true); assert.equal(h.gy, Game.gy);
    }
    Game.render();
  }
});

test('Hector call: an ineligible Hector cannot block another Hector from calling', () => {
  Game.init({ sandbox: true }); Game.hectorSpecialEnabled = true;
  const upper = fighter(460, 1, 'hector'), lower = fighter(280, 1, 'hector'), enemy = fighter(720, -1, 'jane');
  disableAI(upper, lower, enemy);
  upper.onBridge = true; upper.gy = BRIDGE_Y; upper.buildRig(0); upper.updateWheelchair(0);
  upper.specialCombatT = lower.specialCombatT = 9;
  assert.equal(Game.findBestOpponent(upper), null);
  Game.update(1 / 60);
  assert.equal(Game.special?.owner, lower); assert.equal(upper.specialUsed, false);
  assert.notEqual(Game.findBestOpponent(lower), null);
});

test('Hector call: rotating a wide viewport keeps the frozen caller and restored camera inside the arena', () => {
  const dimensions = [globalThis.innerWidth, globalThis.innerHeight];
  try {
    globalThis.innerWidth = 1920; globalThis.innerHeight = 720; Game.init({ sandbox: true }); Game.hectorSpecialEnabled = true;
    const h = fighter(1100, -1, 'hector'), enemy = fighter(850, 1); disableAI(h, enemy);
    h.specialCombatT = 9; assert.ok(Game.beginHectorSpecial(h));
    advanceUntil(() => Game.special.phase === 'phone', 200);
    globalThis.innerWidth = 390; globalThis.innerHeight = 844; Game.resize();
    assert.equal(Game.W, 800); assert.ok(h.x <= h.maxX); assert.equal(h.chair.x, h.x);
    assert.ok(h.rig.head.x < Game.W && h.rig.head.x > 0);
    assert.ok(Math.abs(Game.special.savedCamera.x - Game.W / 2) < .01);
    Game.render(); advanceUntil(() => !Game.special, 900);
    assert.ok(Math.abs(Game.camera.x - Game.W / 2) < .01);
    assert.ok(h.x <= h.maxX); assert.equal(h.state, 'idle');
  } finally { [globalThis.innerWidth, globalThis.innerHeight] = dimensions; }
});

test('Hector call: the caller waits for room, and a hit after a completed call cannot cancel the arriving family', () => {
  Game.init({ sandbox: true }); Game.hectorSpecialEnabled = true;
  const h = fighter(400, 1, 'hector'), enemy = fighter(500, -1, 'jane'); disableAI(h, enemy);
  h.specialCombatT = 9;
  assert.equal(Game.beginHectorSpecial(h), false, 'a close exchange is not repeatedly interrupted by zooms');
  enemy.x = 800; enemy.buildRig(0);
  assert.equal(Game.beginHectorSpecial(h), true);
  advanceUntil(() => Game.special?.phase === 'unzoom', 900);
  assert.equal(Game.pendingCalls.length, 1); assert.equal(Game.special.callCompleted, true);
  tick(.2); h.takeHit(enemy, punch); assert.equal(h.state, 'hit'); Game.update(1 / 60);
  assert.equal(Game.special, null); assert.equal(h.state, 'hit'); assert.equal(h.specialUsed, true);
  assert.equal(Game.pendingCalls.length, 1, 'the phone call already went through');
  advanceUntil(() => Game.cars.length === 1, 600);
  advanceUntil(() => Game.cars[0].brothers.length === 2, 600);
  assert.ok(Game.cars[0].brothers.every(b => Game.areAllies(h, b)));
});

test('responsive rendering: phone and Retina desktop have identical world-space pixel detail', () => {
  const old = [innerWidth, innerHeight, devicePixelRatio];
  try {
    const sizes = [[1470, 956, 2], [390, 844, 3], [320, 568, 1], [1280, 720, 1]];
    const samples = sizes.map(([w, h, dpr]) => {
      globalThis.innerWidth = w; globalThis.innerHeight = h; globalThis.devicePixelRatio = dpr; Game.resize();
      return { S: Game.S, body: Game.bodyLayer.scale, head: Game.headLayer.scale,
        bg: Game.bg.back.width / Game.W, canvasHeight: Game.cv.height,
        expected: Math.min(1.5, Game.displayScale * Math.min(dpr, 2)) };
    });
    for (const p of samples) {
      assert.equal(p.S, p.expected); assert.equal(p.body, .5); assert.equal(p.head, 1);
      assert.ok(Math.abs(p.bg - .5) < .002); assert.equal(p.canvasHeight, Math.round(540 * p.expected));
    }
    assert.equal(samples[0].S, 1.5, 'the reference MacBook resolution is preserved');
    assert.ok(Math.abs(samples[1].S - .975) < .001, 'high-DPR phones avoid a costly 3x output buffer');
    assert.ok(samples[2].canvasHeight < samples[0].canvasHeight, 'small displays avoid an oversized final buffer');
    assert.equal(Game.cv.style.height.endsWith('px'), true, 'the finished canvas is still fitted to the viewport');
  } finally {
    [globalThis.innerWidth, globalThis.innerHeight, globalThis.devicePixelRatio] = old; Game.resize();
  }
});

test('both floors share one uninterrupted wall, sign glow and phase-aligned fence', () => {
  const bg = makeBG(960, 540, 468, 1.5);
  assert.equal(bg.back.height, (540 - WORLD_TOP) * .5);
  assert.equal(bg.front.height, 540 * .5, 'the lower railing and floor are separate foreground');
  assert.ok(bg.back.getContext('2d').stats.texts.some(t => t.text === 'DUMMY FURY'));
  const lines = (top, bottom) => {
    const segments = []; let from;
    const ctx = {beginPath() {}, stroke() {}, moveTo(x,y) { from = [x,y]; }, lineTo(x,y) { segments.push([from, [x,y]]); }};
    drawFence(ctx, 960, top, bottom);
    return new Set(segments.map(([a,b]) => (a[1] === 0 ? a[0] : b[0])).filter(x => x >= 0 && x <= 960));
  };
  assert.deepEqual(lines(WORLD_TOP, 0), lines(0, 540), 'both sets of diagonals meet at the seam');
  const painted = [], original = Game.ctx.drawImage;
  try {
    Game.ctx.drawImage = (...args) => { painted.push(args); return original(...args); }; Game.render();
    const wall = painted.find(args => args[0] === Game.bg.back);
    assert.deepEqual(wall.slice(1), [0, WORLD_TOP, Game.W, 540 - WORLD_TOP]);
    assert.ok(painted.findIndex(x => x[0] === Game.bg.back) < painted.findIndex(x => x[0] === Game.upperBG));
  } finally { Game.ctx.drawImage = original; }
});

test('a compact roll avoids punches and an airborne flying kick without granting immunity to bats', () => {
  for (const dt of [1 / 30, 1 / 60, 1 / 120]) for (const dir of [-1, 1]) {
    Game.init({ sandbox: true });
    const puncher = fighter(450 - dir * 110, dir, 'walt'), roller = fighter(450, -dir, 'jane');
    disableAI(puncher, roller);
    assert.ok(roller.startTacticalRoll(puncher, false, 'kick')); roller.st = .2; roller.buildRig(0);
    puncher.startAttack(0); const hp = roller.hp;
    assert.equal(puncher.tryHit(puncher.atk, [roller]), false); assert.equal(roller.hp, hp);
    assert.equal(puncher.dodgedBy, roller, 'a missed fist still registers the dodge');

    Game.init({ sandbox: true });
    const batter = fighter(450 - dir * 110, dir, 'negan'), r = fighter(450, -dir, 'jane');
    disableAI(batter, r); assert.ok(r.startTacticalRoll(batter, false, 'kick'));
    r.st = .2; r.buildRig(0); batter.startAttack(0);
    assert.equal(batter.tryHit(batter.atk, [r]), true, 'a weapon can still hit a roll');
    assert.ok(r.hp < 100);

    Game.init({ sandbox: true });
    const diver = fighter(450 - dir * 140, dir, 'walt'), dodge = fighter(450, -dir, 'jane');
    disableAI(diver, dodge); diver.vx = dir * 430; diver.startDive();
    assert.ok(dodge.startTacticalRoll(diver, false, 'kick'));
    let crossed = false, previous = (diver.x - dodge.x) * dir;
    for (let i = 0; i < Math.ceil(.8 / dt); i++) {
      Game.update(dt);
      const progress = (diver.x - dodge.x) * dir;
      if (previous <= 0 && progress > 0) { crossed = true; assert.ok(diver.y > 30); }
      previous = progress;
    }
    assert.ok(crossed, 'the jumping fighter passes above the roll');
    assert.equal(dodge.hp, 100, `no phantom kick hit at ${dt}/${dir}`);
    assert.equal(diver.diveHit, false);
  }
});

test('a raised guard yields to an approaching opponent, on both sides and at all frame rates', () => {
  for (const dt of [1 / 30, 1 / 60, 1 / 120]) for (const dir of [-1, 1]) {
    Game.init({ sandbox: true });
    const guard = fighter(480, dir, 'jane'), enemy = fighter(480 + dir * 175, -dir, 'walt');
    disableAI(guard, enemy); assert.ok(guard.startGuard(enemy)); guard.guardMoves = false; guard.guardDur = 3;
    const start = guard.x;
    for (let i = 0; i < Math.round(.7 / dt); i++) {
      enemy.ctrl.mx = -dir; enemy.ctrl.noFace = true; enemy.dir = -dir;
      Game.update(dt);
    }
    assert.equal(guard.state, 'guard');
    assert.ok((guard.x - start) * dir < -45, `${dir}/${dt}: the defender backs up under pressure`);
    assert.ok((guard.rig.wN.x - guard.rig.head.x) * dir > 20, 'hands remain raised');
  }
});

test('Tubtrooper ducks have a longer cooldown before the next throw', () => {
  for (const seed of [11, 19, 37, 73]) {
    seedRandom(seed); Game.init({ sandbox: true });
    const a = fighter(240, 1, 'tubtrooper'), v = fighter(590, -1, 'walt'); disableAI(a, v);
    a.duckCD = 0; assert.ok(a.startDuckThrow(v));
    assert.ok(a.duckCD >= 8 && a.duckCD <= 11);
    tick(1.4); assert.equal(a.state, 'idle');
    assert.equal(a.startDuckThrow(v), false, 'the next duck cannot be thrown immediately');
  }
});

test('temporary knockdowns have a bounded recovery and the attacker has a real but brief head start', () => {
  for (const dt of [1 / 30, 1 / 60, 1 / 120]) for (const skin of ['jane', 'negan', 'homelander']) {
    const duration = fast => {
      Game.init({ sandbox: true });
      const f = fighter(480, 1, skin); disableAI(f); f.fastGetup = fast; f.toRagdoll(120, 220);
      let elapsed = 0;
      while (f.state !== 'idle' && elapsed < 5) { Game.update(dt); elapsed += dt; }
      assert.equal(f.state, 'idle'); return elapsed;
    };
    const normal = duration(false), fast = duration(true);
    assert.ok(normal >= 2 && normal <= 3.6, `${skin}/${dt}: normal ${normal}`);
    assert.ok(fast >= .8 && fast <= 2.1, `${skin}/${dt}: fast ${fast}`);
    assert.ok(normal - fast >= .4 && normal - fast <= 2.4, `a useful, not excessive, advantage: ${normal} vs ${fast}`);
  }
});

test('the jumping two-foot follow-up passes over the tucked part of a roll', () => {
  Game.init({ sandbox: true });
  const a = fighter(370, 1, 'walt'), v = fighter(480, -1, 'jane'); disableAI(a, v);
  assert.ok(v.startTacticalRoll(a, false, 'kick'));
  v.st = .2; v.dir = 1; a.dir = 1; a.x = v.x - 65; a.y = 70;
  assert.equal(v.receiveStandingDropkick(a), false); assert.equal(v.hp, 100);
  v.st = .01;
  assert.equal(v.receiveStandingDropkick(a), true, 'the untucked entry is not invulnerable');
  assert.ok(v.hp < 100);
});

test('cancelled leg-scissors and wall moves are absent while hand chokes remain', () => {
  for (const name of ['startNeckScissors', 'breakScissors', 'releaseScissors', 'startWallRebound', 'receiveWallStrike'])
    assert.equal(Fighter.prototype[name], undefined, `${name} is removed`);
  assert.doesNotMatch(source, /scissors|wall_rebound|wallInterception|wallPlan/i);
  assert.equal(typeof Fighter.prototype.startChoke, 'function', 'ordinary hand choke is preserved');
});

test('roll crosses opponents without body or running collisions at different frame rates and spawn orders', () => {
  for (const dt of [1 / 30, 1 / 60, 1 / 120]) for (const dir of [-1, 1])
    for (const reverse of [false, true]) for (const running of [false, true])
      for (const targetRunning of [false, true]) for (const upper of [false, true]) {
        Game.init({ sandbox: true });
        let a, v;
        const makeA = () => fighter(480 - dir * 145, dir, 'jane');
        const makeV = () => fighter(480, -dir, 'walt');
        if (reverse) { v = makeV(); a = makeA(); } else { a = makeA(); v = makeV(); }
        disableAI(a, v); v.ctrl.noFace = true;
        if (upper) for (const f of [a, v]) { f.gy = BRIDGE_Y; f.onBridge = true; f.buildRig(0); }
        if (running) { a.state = 'run'; a.vx = dir * 420; }
        if (targetRunning) { v.state = 'run'; v.vx = -dir * 330; v.ctrl.mx = -dir; v.ctrl.run = true; }
        assert.ok(a.startTacticalRoll(v, running, 'kick'));
        let crossed = false, encountered = false, previous = a.x;
        for (let frame = 0; frame < Math.ceil(1 / dt) && a.state === 'tactical_roll'; frame++) {
          const closeBefore = Math.abs(v.x - a.x) < 62;
          Game.update(dt);
          encountered ||= closeBefore;
          crossed ||= (a.x - v.x) * dir > 0;
          assert.ok((a.x - previous) * dir >= -.01, 'the roll does not rebound or reverse');
          assert.ok(Math.abs(a.x - previous) <= 760 * dt + 2, 'movement is continuous');
          previous = a.x;
          if (closeBefore && targetRunning && a.state === 'tactical_roll') {
            assert.equal(v.state, 'run', `a low roll cannot trip a runner: ${dir}/${dt}/${reverse}`);
            assert.ok(v.vx * -dir > 260, 'the runner does not brake on a tucked body');
          }
        }
        assert.ok(encountered && crossed, `roll gets behind the opponent: ${dir}/${dt}/${running}/${targetRunning}/${reverse}/${upper}`);
        assert.notEqual(a.state, 'ragdoll');
        assert.notEqual(v.state, 'ragdoll');
      }
});

function setupRearDropkick(dt, dir = 1, reverse = false, upper = false) {
  Game.init({ sandbox: true });
  let a, v, striker;
  const makeA = () => fighter(480 - dir * 130, dir, 'jane');
  const makeV = () => fighter(480, -dir, 'walt');
  const makeStriker = () => fighter(820, -1, 'jane');
  if (reverse) { striker = makeStriker(); v = makeV(); a = makeA(); }
  else { a = makeA(); v = makeV(); striker = makeStriker(); }
  disableAI(a, v, striker); v.ctrl.noFace = true;
  if (upper) for (const f of [a, v, striker]) { f.gy = BRIDGE_Y; f.onBridge = true; f.buildRig(0); }
  assert.ok(a.startTacticalRoll(v, false, 'kick'));
  advanceUntil(() => v.state === 'push_stagger', Math.ceil(3 / dt), dt);
  assert.equal(v.hp, 93);
  return { a, v, striker };
}

test('one actual punch after the roll and two-foot kick knocks down the staggering target', () => {
  for (const dt of [1 / 30, 1 / 60, 1 / 120]) for (const dir of [-1, 1])
    for (const reverse of [false, true]) for (const upper of [false, true]) for (const side of [-1, 1]) {
      const { a, v, striker } = setupRearDropkick(dt, dir, reverse, upper);
      // Isolate the target from the previous attacker, who can otherwise
      // physically intercept a punch from behind. Use the real attack loop.
      Game.fighters = Game.fighters.filter(f => f !== a);
      striker.x = v.x + v.dir * side * 85;
      striker.dir = -v.dir * side; striker.vx = 0; striker.ctrl.noFace = true;
      striker.buildRig(0); assert.ok(striker.startAttack(0));
      advanceUntil(() => v.state === 'ragdoll' || (striker.state === 'idle' && striker.st > .1), Math.ceil(2 / dt), dt);
      assert.equal(v.state, 'ragdoll', `first connected punch: ${dir}/${dt}/${reverse}/${upper}/${side}`);
      assert.equal(v.hp, 88, 'only one subsequent jab was needed');
      assert.equal(striker.hitDone, true);
    }
});

test('every solid follow-up to a rear kick knocks down instead of restarting the stumble', () => {
  for (const dt of [1 / 30, 1 / 60, 1 / 120]) for (const dir of [-1, 1])
    for (const action of ['shove', 'second kick', 'duck', 'laser tick', 'running collision', 'lethal punch']) {
      const { a, v, striker } = setupRearDropkick(dt, dir);
      const random = Math.random; Math.random = () => .99; // a duck normally gives a recoverable stagger
      try {
        if (action === 'shove') assert.ok(v.receiveShove(a));
        if (action === 'second kick') assert.ok(v.receiveStandingDropkick(a));
        if (action === 'duck') v.takeDuckHit({ x: v.x, y: v.gy - 90, owner: striker }, 4, dir, 400);
        if (action === 'laser tick') v.takeLaser(striker, { x: v.rig.pel.x, y: v.rig.pel.y }, false);
        if (action === 'running collision') striker.trip(v);
        if (action === 'lethal punch') { v.hp = 5; v.takeHit(striker, punch); }
      } finally { Math.random = random; }
      assert.equal(v.state, 'ragdoll', `${action}/${dir}/${dt} cannot reset the stagger`);
    }
});

test('shake impulses are radial, zoom-aware and rechecked when the camera moves', () => {
  Game.init({ sandbox: true });
  const c = Game.camera, x = c.x, y = c.y;
  Game.shakeAt(10, x, y); assert.equal(Game.shake, 10);
  c.x += 350; Game.updateShake(0); assert.ok(Game.shake > 0 && Game.shake < 10, 'near the radius edge it fades');
  c.x = x + 481; Game.updateShake(0); assert.equal(Game.shake, 0, 'outside the radius it stops');
  c.x = x; c.y = WORLD_TOP + 270; Game.updateShake(0);
  assert.equal(Game.shake, 0, 'an old ground-floor impact cannot follow the camera upstairs');
  c.y = y; c.zoom = 2; c.x = x + 241; Game.updateShake(0);
  assert.equal(Game.shake, 0, 'zooming in reduces the world-space radius');
  c.x = x; Game.updateShake(.2); assert.ok(Game.shake > 0 && Game.shake < 10, 'impulses decay');
  Game.clearAll(); assert.equal(Game.shake, 0); assert.equal(Game.shakeSources.length, 0);
});

test('all real shake sources are local to the camera on both floors', () => {
  for (const upper of [false, true]) for (const near of [false, true])
    for (const event of ['punch', 'blocked punch', 'duck', 'laser impact', 'laser launch', 'knockout']) {
      Game.init({ sandbox: true });
      const a = fighter(400, 1, 'homelander'), v = fighter(480, -1, 'jane'); disableAI(a, v);
      if (upper) for (const f of [a, v]) { f.gy = BRIDGE_Y; f.onBridge = true; f.hoverY = 0; f.buildRig(0); }
      Game.camera.x = 450;
      Game.camera.y = upper === near ? BRIDGE_Y - 150 : 270;
      if (event === 'punch') v.takeHit(a, punch);
      if (event === 'blocked punch') { assert.ok(v.startGuard(a)); v.takeHit(a, punch); }
      if (event === 'duck') v.takeDuckHit({ x: v.x, y: v.gy - 100, owner: a }, 3, 1, 400);
      if (event === 'laser impact') v.takeLaser(a, { x: v.rig.pel.x, y: v.rig.pel.y }, true);
      if (event === 'laser launch') {
        assert.ok(a.startAttack(3)); a.st = a.atk.chargeT;
        const cast = Game.castRay;
        try { Game.castRay = (x, y) => ({ x, y, surf: 'none', f: null }); a.updateLaser(1 / 60, [], null); }
        finally { Game.castRay = cast; }
      }
      if (event === 'knockout') { v.hp = 5; v.takeHit(a, punch); assert.ok(Game.shakeSources.some(s => s.power === 15)); }
      assert.ok(Game.shakeSources.length, `${event} creates a positioned impulse`);
      assert.equal(Game.shake > 0, near, `${event}, event on ${upper ? 'bridge' : 'ground'}, camera ${near ? 'near' : 'far'}`);
    }
});

test('the original roller can follow its two-foot kick with a single jab', () => {
  for (const dt of [1 / 30, 1 / 60, 1 / 120]) for (const dir of [-1, 1]) for (const reverse of [false, true]) {
    const { a, v, striker } = setupRearDropkick(dt, dir, reverse);
    Game.fighters = Game.fighters.filter(f => f !== striker);
    advanceUntil(() => a.state === 'idle', Math.ceil(2 / dt), dt);
    assert.equal(v.state, 'push_stagger', 'the victim is still unbalanced when the attacker lands');
    a.ctrl.noFace = true; a.dir = v.x > a.x ? 1 : -1;
    assert.ok(a.startAttack(0));
    advanceUntil(() => v.state === 'ragdoll' || (a.state === 'idle' && a.st > .1), Math.ceil(2 / dt), dt);
    assert.equal(v.state, 'ragdoll', `${dir}/${dt}/${reverse}: one jab from the roller`);
    assert.equal(v.hp, 88);
  }
});

test('a punch hits the nearer staggering fighter, not a more distant fighter in spawn order', () => {
  for (const dt of [1 / 30, 1 / 60, 1 / 120]) for (const dir of [-1, 1]) for (const reverse of [false, true]) {
    const { a, v, striker } = setupRearDropkick(dt, dir, reverse);
    // The old kicker remains reachable behind the closer victim. The hit
    // should not jump through the victim because the kicker spawned first.
    striker.x = v.x + v.dir * 58; striker.dir = -v.dir; striker.vx = 0; striker.ctrl.noFace = true;
    a.x = v.x - v.dir * 45; a.y = 60; a.vy = 100; a.vx = 0; a.state = 'air';
    a.buildRig(0); striker.buildRig(0);
    Game.fighters = reverse ? [v, a, striker] : [a, v, striker];
    assert.ok(striker.startAttack(0));
    advanceUntil(() => v.state === 'ragdoll' || (striker.state === 'idle' && striker.st > .1), Math.ceil(2 / dt), dt);
    assert.equal(v.state, 'ragdoll', `near target is hit at ${dir}/${dt}/${reverse}`);
    assert.equal(v.hp, 88); assert.equal(a.hp, 100, 'the farther fighter is not hit through the victim');
    assert.equal(striker.lastHitTarget, v);
  }
});

function propOnFloor(kind, x, floor, randomValue = .35) {
  const random = Math.random;
  try { Math.random = () => randomValue; return Game.spawnPropAt(x, floor - 20, kind); }
  finally { Math.random = random; }
}
function putOnFloor(f, upper) {
  if (upper) { f.gy = BRIDGE_Y; f.onBridge = true; f.cur = null; f.buildRig(0); }
  return f;
}

test('furniture uses stable physical contacts, and an unsupported overhang tips instead of floating', () => {
  for(const dt of [1/30,1/60,1/120])for(const upper of [false,true])for(const offset of [0,90]){
    Game.init({sandbox:true});const floor=upper?BRIDGE_Y:Game.gy;
    assert.equal(Game.spawnPropAt(400,floor-30,'crate'),null,'removed crate is not spawnable');
    const table=propOnFloor('table',450,floor,.5);
    for(let i=0;i<Math.ceil(2/dt);i++)Game.update(dt);
    const chair=Game.spawnPropAt(table.x+offset,propBounds(table).top-70,'chair');assert.ok(chair);
    for(let i=0;i<Math.ceil(4/dt);i++)Game.update(dt);
    if(offset===0){
      assert.ok(Math.abs(chair.angle)<.1);assert.ok(propBounds(chair).bottom<floor-55,'centred chair rests on the table');
    }else{
      assert.ok(propBounds(chair).bottom>floor-10,'a chair balanced mostly past the edge falls under gravity');
      assert.ok(Math.abs(chair.angle)>.5,'the off-centre contact generates real rotation');
    }
    assert.ok([table.x,table.y,chair.x,chair.y,chair.angle].every(Number.isFinite));
  }
});

test('fighters push a table, stand on its top and jump from it on either floor', () => {
  for(const dt of [1/30,1/60,1/120])for(const upper of [false,true])for(const dir of [-1,1]){
    Game.init({sandbox:true});const floor=upper?BRIDGE_Y:Game.gy,table=propOnFloor('table',480,floor,.25);
    const f=putOnFloor(fighter(480-dir*(table.w/2+42),dir,'jane'),upper);disableAI(f);
    f.ambientRandom=()=>.99;f.ctrl.mx=dir;
    const start=table.x;for(let i=0;i<Math.ceil(1.2/dt);i++)Game.update(dt);
    assert.ok((table.x-start)*dir>10,`the table is pushed at ${1/dt} Hz`);
    assert.ok((f.x-table.x)*dir<0,'the walker stays on the approaching side');
    f.ctrl.mx=0;f.x=table.x;f.y=table.h+60;f.vy=-10;f.state='air';f.bodyJump=false;f.buildRig(0);
    for(let i=0;i<Math.ceil(1/dt);i++)Game.update(dt);
    assert.equal(f.propSupport,table);assert.ok(Math.abs(f.y-(floor-propBounds(table).top))<3);
    const height=f.y;f.startJump();for(let i=0;i<Math.ceil(.12/dt);i++)Game.update(dt);
    assert.ok(f.y>height+30,'the jump begins from the tabletop');
  }
});

test('the NPC navigates a chair and a table with a real jump, not the removed pull-up', () => {
  for(const dt of [1/30,1/60,1/120])for(const upper of [false,true])for(const dir of [-1,1])for(const kind of ['chair','table']){
    Game.init({sandbox:true});const floor=upper?BRIDGE_Y:Game.gy,prop=propOnFloor(kind,480,floor,.2);
    const f=putOnFloor(fighter(480-dir*(prop.w/2+50),dir,'jane'),upper);disableAI(f);
    f.ambientRandom=()=>0;f.ctrl.mx=dir;Game.update(dt);
    assert.equal(f.state,'air',`${kind}/${dir}/${dt}`);assert.equal(f.bodyJump,true);assert.ok(f.vy>0);
    assert.equal(typeof f.startPropClimb,'undefined');
  }
});

test('a strong strike releases sprite-matched pieces at the contact, preserving rotation and momentum', () => {
  for(const upper of [false,true])for(const kind of ['table','chair']){
    Game.init({sandbox:true});const floor=upper?BRIDGE_Y:Game.gy;
    const f=putOnFloor(fighter(330,1,'jane'),upper);disableAI(f);
    const object=propOnFloor(kind,450,floor,.4);object.angle=.37;object.y=floor-propBounds(object).ey;
    object.hp=1;object.vx=30;object.spin=.5;
    const attack={reach:160,y:[0,210],dmg:32,pw:1,bat:true};assert.ok(strikeProp(Game,f,attack));
    assert.equal(object.broken,true);assert.equal(Game.propDebris.length,kind==='table'?4:3);
    for(const piece of Game.propDebris){
      assert.equal(piece.sourceId,object.id);assert.equal(piece.sourceKind,kind);assert.equal(piece.angle,object.angle);
      const ox=(piece.clip.x+piece.clip.w/2-.5)*object.w,oy=(piece.clip.y+piece.clip.h/2-.5)*object.h;
      assert.ok(Math.abs(piece.x-(object.x+ox*Math.cos(object.angle)-oy*Math.sin(object.angle)))<1e-6);
      assert.ok(Math.abs(piece.y-(object.y+ox*Math.sin(object.angle)+oy*Math.cos(object.angle)))<1e-6);
      assert.ok(Math.abs(piece.vx)<600&&Math.abs(piece.vy)<600,'no scripted explosion');
    }
    for(let i=0;i<180;i++)Game.update(1/60);
    assert.ok(Game.propDebris.every(piece=>Number.isFinite(piece.x)&&Number.isFinite(piece.angle)));
  }
});

test('an NPC grips the chair at its top, winds it overhead, then throws it for damage and a knockdown', () => {
  for(const dt of [1/30,1/60,1/120])for(const upper of [false,true])for(const dir of [-1,1]){
    Game.init({sandbox:true});const floor=upper?BRIDGE_Y:Game.gy,ax=dir>0?280:680;
    const a=putOnFloor(fighter(ax,dir,'jane'),upper),v=putOnFloor(fighter(ax+dir*310,-dir,'walt'),upper);disableAI(a,v);
    const chair=propOnFloor('chair',ax+dir*50,floor,.4);
    assert.ok(a.startChairThrow(chair,v));assert.equal(chair.holder,a);
    let overhead=false,behind=false,released=false,hit=false;
    for(let i=0;i<Math.ceil(2/dt);i++){
      Game.update(dt);
      if(a.heldProp){
        const grip=chairGrip(a);assert.ok(distance(a.rig.wN,grip)<.01,'the actual hand remains attached to the upper grip');
        overhead ||= grip.y<a.rig.head.y-8;behind ||= (grip.x-a.x)*dir< -15;
      }else if(a.st>=CHAIR_RELEASE||chair.thrownBy)released=true;
      if(v.hp<100){hit=true;assert.equal(v.state,'ragdoll');break;}
    }
    assert.ok(overhead&&behind&&released&&hit,`complete chair throw ${1/dt} Hz, upper=${upper}, dir=${dir}`);
    assert.ok(v.hp<90);assert.equal(chair.broken,false,'a normal hit on a person does not have to break the chair');
    assert.equal(chair.hitIds.has(v.id),true);
  }
});

test('chair use is an optional autonomous decision and interruption, pause and cleanup leave no ghost objects', () => {
  Game.init({sandbox:true});
  const a=fighter(300,1,'jane'),v=fighter(650,-1,'walt');disableAI(v);
  const chair=propOnFloor('chair',355,Game.gy,.4);
  a.ambientRandom=()=>0;a.autopilot.propChairDecision=0;
  Game.update(1/60);assert.equal(a.state,'chair_throw','the AI can choose the nearby chair');
  assert.equal(chair.holder,a);const y=chair.y;
  Game.paused=true;Game.update(1);assert.equal(chair.y,y);Game.paused=false;
  a.toRagdoll(100,100);assert.equal(a.heldProp,null);assert.equal(chair.holder,null);
  assert.ok(Game.props.includes(chair),'an interrupted pickup drops the actual chair');
  Game.clearBlood();Game.clearBodies();assert.ok(Game.props.includes(chair));
  Game.clearAll();assert.deepEqual(Game.props,[]);assert.deepEqual(Game.propDebris,[]);
});

test('dodges and running leaps begin on a raised surface, and walkers step off without teleporting', () => {
  for(const dt of [1/30,1/60,1/120]) for(const upper of [false,true]) for(const dir of [-1,1]){
    Game.init({sandbox:true});const floor=upper?BRIDGE_Y:Game.gy;
    const platform=propOnFloor('table',480,floor,.4),top=propBounds(platform).top,height=floor-top;
    const f=putOnFloor(fighter(480,dir,'jane'),upper);disableAI(f);
    f.y=height;f.propSupport=platform;f.buildRig(0);
    f.startHop();assert.ok(f.y>=height,'a dodge must not reset the fighter to the ground below the table');
    Game.update(dt);assert.ok(f.y>=height,'the hop rises from the table');
    f.state='run';f.x=480;f.y=height;f.vy=0;f.propSupport=platform;f.dir=dir;f.vx=dir*300;f.buildRig(0);
    f.startDive();assert.ok(f.y>=height,'a running leap must launch from the table, not its base');
    Game.update(dt);assert.ok(f.y>=height,'the leap rises from the table');
    f.state='idle';f.x=480;f.y=height;f.vy=0;f.vx=0;f.propSupport=platform;f.ctrl.mx=dir;f.ambientRandom=()=>.99;
    let steppedOff=false,lastY=f.y;
    for(let i=0;i<Math.ceil(1.5/dt);i++){
      Game.update(dt);
      if(!f.propSupport && f.y>0){steppedOff=true;assert.ok(f.y>lastY-30,'leaving the edge starts a fall rather than a teleport');break;}
      lastY=f.y;
    }
    assert.ok(steppedOff,`the fighter can leave the table at ${1/dt} Hz, upper=${upper}, dir=${dir}`);
  }
});

test('Hector and his wheelchair remain attached at the height of a furniture surface', () => {
  for(const upper of [false,true]){
    Game.init({sandbox:true});const floor=upper?BRIDGE_Y:Game.gy;
    const platform=propOnFloor('table',480,floor,.25),h=putOnFloor(fighter(480,1,'hector'),upper);disableAI(h);
    h.y=platform.h+40;h.vy=-100;h.state='air';h.buildRig(0);h.updateWheelchair(0);
    for(let i=0;i<60;i++)Game.update(1/60);
    assert.equal(h.propSupport,platform);assert.ok(Math.abs(h.chair.y-(h.gy-h.y))<.01,'chair follows the resolved body height');
    const height=h.y;h.startWheelDodge(1);assert.equal(h.y,height,'a wheelchair dodge does not teleport through its support');
  }
});

test('new fighters land on furniture on either floor without passing through it', () => {
  for(const dt of [1/30,1/60,1/120]) for(const upper of [false,true]){
    Game.init({sandbox:true});const floor=upper?BRIDGE_Y:Game.gy;
    const box=propOnFloor('table',480,floor,.4),f=Game.spawnAt(480,floor-115,'jane');
    assert.ok(f);f.autopilot.update=()=>{};
    advanceUntil(()=>f.state==='idle',Math.ceil(5/dt),dt);
    assert.equal(f.propSupport,box);assert.ok(Math.abs((f.gy-f.y)-propBounds(box).top)<.1);
    assert.equal(f.hp,100);assert.ok(f.visible);
  }
});

test('fighters standing together on furniture collide and trade normal punches at their actual height', () => {
  for(const upper of [false,true]){
    Game.init({sandbox:true});const floor=upper?BRIDGE_Y:Game.gy;
    const table=propOnFloor('table',480,floor,.4),height=floor-propBounds(table).top;
    const a=putOnFloor(fighter(460,1,'walt'),upper),b=putOnFloor(fighter(500,-1,'jane'),upper);disableAI(a,b);
    for(const f of [a,b]){f.y=height;f.vy=0;f.propSupport=table;f.buildRig(0);}
    Game.update(1/60);
    assert.ok(b.x-a.x>=53.9,'two supported bodies separate rather than passing through one another');
    assert.equal(a.propSupport,table);assert.equal(b.propSupport,table);
    assert.ok(a.startAttack(0));assert.ok(a.tryHit(a.atk,[b]));
    assert.equal(b.hp,95);assert.equal(b.state,'hit','a standing fighter is not treated as airborne solely due to platform height');
    assert.ok(b.y>=height-1);assert.equal(table.broken,false,'the platform below the attacker does not intercept the punch');
  }
});

test('real attacks strike furniture in front of the target, but never a prop behind a nearer opponent', () => {
  for(const upper of [false,true])for(const dir of [-1,1]){
    Game.init({sandbox:true});const floor=upper?BRIDGE_Y:Game.gy;
    const a=putOnFloor(fighter(480-dir*55,dir,'walt'),upper),v=putOnFloor(fighter(480+dir*55,-dir,'jane'),upper);disableAI(a,v);
    const crate=propOnFloor('chair',480,floor,.4);crate.hp=1;
    assert.ok(a.startAttack(3));assert.ok(a.tryHit(a.atk,[v]));
    assert.ok(crate.broken,'the strong swing hits and breaks the nearer crate');assert.equal(v.hp,100,'the strike does not pass through the obstacle');
    assert.ok(a.startAttack(0));assert.ok(a.tryHit(a.atk,[v]));assert.ok(v.hp<100,'the opponent can be hit after it breaks');

    Game.init({sandbox:true});
    const b=putOnFloor(fighter(480-dir*55,dir,'walt'),upper),near=putOnFloor(fighter(480+dir*55,-dir,'jane'),upper);disableAI(b,near);
    const behind=propOnFloor('chair',480+dir*110,floor,.4),hp=behind.hp;
    assert.ok(b.startAttack(0));assert.ok(b.tryHit(b.atk,[near]));
    assert.equal(behind.hp,hp,'a more distant crate does not steal a hit');assert.ok(near.hp<100);
  }
});

test('a spawned fighter keeps falling if their landing destroys a table', () => {
  for(const dt of [1/30,1/60,1/120])for(const upper of [false,true]){
    Game.init({sandbox:true});const floor=upper?BRIDGE_Y:Game.gy;
    const box=propOnFloor('table',480,floor,.4);box.hp=1;const f=Game.spawnAt(480,floor-400,'jane');f.autopilot.update=()=>{};
    advanceUntil(()=>box.broken,Math.ceil(3/dt),dt);
    const height=f.y;assert.equal(f.state,'spawn');assert.equal(f.sp,1,'the landing animation must not begin in midair');
    for(let i=0;i<Math.ceil(.15/dt);i++)Game.update(dt);
    assert.ok(f.y<height-10,'the fighter falls through the broken crate without hovering');
    advanceUntil(()=>f.state==='idle',Math.ceil(4/dt),dt);
    assert.ok(f.y<2);assert.equal(f.propSupport,null);
  }
});

test('Saul has no inflatable special in the game or the autonomous controller', async () => {
  assert.doesNotMatch(source, /liberty|liberties/i);
  const f=fighter(300,1,'saul');
  assert.equal(typeof f.startLibertyThrow,'undefined');
  assert.equal('liberties' in Game,false);
  assert.equal('libertyDecisionT' in f.autopilot,false);
});

function socialFighter(x,dir,skin='jane',behavior='passive',upper=false){
  const f=Game.spawnFighter(x,dir,0,skin,{behavior,onBridge:upper});
  f.reset(x,dir);f.onBridge=upper;f.gy=upper?BRIDGE_Y:Game.gy;f.buildRig(0);
  f.socialDecision=100;return f;
}

test('passive NPCs can run through one another peacefully on both floors at common frame rates', () => {
  for(const dt of [1/30,1/60,1/120])for(const upper of [false,true]){
    Game.init({sandbox:true,social:true});
    const a=socialFighter(300,1,'walt','passive',upper),b=socialFighter(660,-1,'jane','good',upper);
    for(const f of [a,b])f.autopilot.update=()=>{f.ctrl.mx=f.dir;f.ctrl.run=true;f.ctrl.noFace=true;};
    let crossed=false;
    for(let i=0;i<Math.ceil(1.5/dt);i++){
      Game.update(dt);crossed ||= a.x>b.x;
      assert.equal(a.hp,100);assert.equal(b.hp,100);
      assert.equal(a.combatTarget,null);assert.equal(b.combatTarget,null);
      assert.notEqual(a.state,'ragdoll');assert.notEqual(b.state,'ragdoll');
    }
    assert.ok(crossed,`peaceful bodies pass through at ${dt}, upper=${upper}`);
  }
});

test('evil starts combat quickly but a passive victim only retaliates after being hit', () => {
  for(const dt of [1/30,1/60,1/120])for(const upper of [false,true]){
    Game.init({sandbox:true,social:true});
    const a=socialFighter(370,1,'walt','evil',upper),v=socialFighter(500,-1,'jane','passive',upper);
    a.socialDecision=.05;a.autopilot.attackWait=0;v.autopilot.wanderT=100;
    let chose=false,hit=false;
    for(let i=0;i<Math.ceil(4/dt);i++){
      Game.update(dt);chose ||= a.combatTarget===v;
      if(v.hp===100)assert.equal(v.combatTarget,null,'merely seeing an enemy does not start a passive attack');
      else {hit=true;assert.equal(v.combatTarget,a,'the victim can defend themself');break;}
    }
    assert.ok(chose&&hit,`evil enters the existing combat AI at ${dt}`);
  }
});

test('a motivated friend may defend a victim while an unrelated witness stands clear', () => {
  Game.init({sandbox:true,social:true});
  const aggressor=socialFighter(300,1,'walt','evil'),victim=socialFighter(400,-1,'jane','passive');
  const helper=socialFighter(500,-1,'saul','good'),bystander=socialFighter(600,-1,'chester','passive');
  helper.friends.add(victim);victim.friends.add(helper);
  helper.ambientRandom=()=>0;bystander.ambientRandom=()=>.1;
  helper.state='social_chat';helper.socialPartner=bystander;bystander.state='social_chat';bystander.socialPartner=helper;
  noticeSocialHit(Game,victim,aggressor);
  assert.equal(victim.combatTarget,aggressor);assert.equal(helper.combatTarget,aggressor);
  assert.equal(helper.socialPartner,null);assert.equal(bystander.socialPartner,null);
  assert.equal(bystander.combatTarget,null);assert.equal(bystander.socialGoal.kind,'stand_clear');
});

test('a social chair visit has a continuous sit, relaxed pose, and stand-up that release the chair', () => {
  for(const dt of [1/30,1/60,1/120])for(const upper of [false,true]){
    Game.init({sandbox:true,social:true});const floor=upper?BRIDGE_Y:Game.gy;
    const chair=propOnFloor('chair',480,floor,.4);
    for(let i=0;i<Math.ceil(1/dt);i++)Game.update(dt);
    const f=socialFighter(340,1,'saul','passive',upper);
    f.ambientRandom=()=>.3;f.socialDecision=0;let enter=false,lastPel=null,maxStep=0;
    for(let i=0;i<Math.ceil(5/dt);i++){
      Game.update(dt);if(f.state==='sit_enter'){enter=true;if(lastPel!==null)maxStep=Math.max(maxStep,Math.abs(f.rig.pel.y-lastPel));lastPel=f.rig.pel.y;}
      if(f.state==='social_sit')break;
    }
    assert.ok(enter);assert.equal(f.state,'social_sit');assert.equal(chair.occupiedBy,f);assert.ok(maxStep<20,'the descent is animated rather than a teleport');
    assert.ok(Math.abs(f.rig.pel.y-(chair.y+chair.h*.02))<10,'hips actually meet the seat');
    assert.equal(f.seatRelaxed,true);
    for(let i=0;i<Math.ceil(3/dt);i++)Game.update(dt);
    assert.ok(f.rig.neck.x<f.rig.pel.x-8,'the torso visibly leans back after sitting down');
    assert.ok(distance(f.rig.wN,f.rig.head)<20&&distance(f.rig.wF,f.rig.head)<20,'both hands relax behind the head');
    f.socialTimer=.05;
    advanceUntil(()=>f.state==='idle',Math.ceil(3/dt),dt);
    assert.equal(chair.occupiedBy,null);assert.equal(f.seatProp,null);
  }
});

test('a commanded conversation is mutual, gesticulates, emits Blah and is interrupted by real combat', () => {
  for(const upper of [false,true]){
    Game.init({sandbox:true,social:true});const a=socialFighter(280,1,'walt','passive',upper),b=socialFighter(600,-1,'jane','good',upper);
    a.autopilot.wander=()=>{};b.autopilot.wander=()=>{};
    assert.ok(commandSocial(Game,a,b,'chat'));
    advanceUntil(()=>a.state==='social_chat'&&b.state==='social_chat',300);
    assert.equal(a.socialPartner,b);assert.equal(b.socialPartner,a);
    const first={...a.rig.wN};for(let i=0;i<65;i++)Game.update(1/60);
    assert.ok(distance(first,a.rig.wN)>2,'the arm actually moves while talking');
    assert.ok(Game.socialSpeech.length>0);Game.render();assert.ok(Game.fxLayer.ctx.stats.texts.some(t=>t.text==='Blah'));
    assert.ok(commandSocial(Game,a,b,'attack'));assert.equal(a.socialPartner,null);assert.equal(b.socialPartner,null);
    assert.equal(a.combatTarget,b);assert.equal(b.combatTarget,null,'a forced attack does not make the passive target strike first');
  }
});

test('music attracts multiple dancers; aggressive NPC can switch it off and listeners can restore it', async () => {
  Game.init({sandbox:true,social:true});const p=propOnFloor('radio',480,Game.gy,.4);
  for(let i=0;i<60;i++)Game.update(1/60);
  let paused=0;p.playing=true;p.audio={pause(){paused++;},play(){return Promise.resolve()},currentTime:0};
  const a=socialFighter(250,1,'saul','passive'),b=socialFighter(710,-1,'jane','good');
  for(const f of [a,b]){f.ambientRandom=()=>.3;f.socialDecision=0;}
  advanceUntil(()=>a.state==='social_dance'&&b.state==='social_dance',600);
  assert.equal(a.radioTarget,p);assert.equal(b.radioTarget,p);
  const trouble=socialFighter(350,1,'walt','aggressive');trouble.ambientRandom=()=>.4;trouble.socialDecision=0;
  advanceUntil(()=>!p.playing,600);
  assert.ok(paused>0);assert.ok(p.lastListeners>=2,'interest remembers the number enjoying the music');
  const listener=socialFighter(620,-1,'chester','passive');listener.ambientRandom=()=>.4;listener.socialDecision=0;
  Game.audioFactory=()=>({play(){return Promise.resolve()},pause(){},currentTime:0});
  advanceUntil(()=>p.pending,600);await Promise.resolve();
  assert.equal(p.playing,true,'a listener goes to the radio and starts it again');
});

test('radio randomly picks a named track only on activation, stops on the next click, and respects pause', async () => {
  Game.init({sandbox:true,social:true});const p=propOnFloor('radio',480,Game.gy,.4),audios=[];
  Game.audioFactory=()=>{const audio={plays:0,pauses:0,currentTime:0,play(){this.plays++;return Promise.resolve()},pause(){this.pauses++}};audios.push(audio);return audio;};
  const old=Math.random;
  try{
    Math.random=()=>.1;assert.ok(toggleRadio(Game,p));await Promise.resolve();assert.equal(p.playing,true);
    assert.equal(p.track,'/sounds/radio-1.mp3');assert.equal(audios.length,1);
    for(let i=0;i<60;i++)updateRadioNotes(Game,1/60);
    assert.ok(Game.radioNotes.length>0);assert.ok(Game.radioNotes.every(n=>n.age<n.life));
    pauseRadios(Game,true);assert.equal(p.pausedByGame,true);assert.ok(audios[0].pauses>0);
    pauseRadios(Game,false);await Promise.resolve();assert.equal(audios[0].plays,2);
    assert.ok(toggleRadio(Game,p));assert.equal(p.playing,false);assert.equal(audios.length,1,'off does not select another song');
    Math.random=()=>.9;assert.ok(toggleRadio(Game,p));await Promise.resolve();assert.equal(p.track,'/sounds/radio-2.mp3');
    assert.equal(audios.length,1,'the unlocked media element is reused for a later NPC activation');
    Game.clearAll();assert.ok(audios[0].pauses>0);assert.equal(Game.radioNotes.length,0);
  }finally{Math.random=old;}
});

test('a missing or blocked track never shows a playing radio or musical notes', async () => {
  Game.init({sandbox:true,social:true});const p=propOnFloor('radio',480,Game.gy,.4);
  Game.audioFactory=()=>({play(){return Promise.reject(new Error('unavailable'))},pause(){},currentTime:0});
  assert.ok(setRadio(Game,p,true));await Promise.resolve();await Promise.resolve();
  assert.equal(p.playing,false);assert.equal(p.pending,false);assert.equal(p.audioError,true);
  for(let i=0;i<180;i++)updateRadioNotes(Game,1/60);
  assert.equal(Game.radioNotes.length,0);
});

test('the chosen behavior appears over the newly spawned NPC for five seconds', () => {
  for(const behavior of ['passive','good','aggressive','evil']){
    Game.init({sandbox:true,social:true});const f=socialFighter(400,1,'jane',behavior);f.socialDecision=100;
    assert.equal(f.behavior,behavior);assert.equal(f.behaviorIconTime,5);
    for(let i=0;i<240;i++)Game.update(1/60);assert.ok(f.behaviorIconTime>.9&&f.behaviorIconTime<1.1);
    for(let i=0;i<75;i++)Game.update(1/60);assert.equal(f.behaviorIconTime,0);
  }
});

test('a radio can be unlocked silently during a user gesture and reused for the delayed NPC action', async () => {
  Game.init({sandbox:true,social:true});const p=propOnFloor('radio',480,Game.gy,.4),calls=[];
  Game.audioFactory=()=>({src:'',currentTime:0,play(){calls.push(['play',this.src]);return Promise.resolve()},pause(){calls.push(['pause',this.src])}});
  primeRadio(Game,p);await Promise.resolve();
  assert.match(calls[0][1],/^data:audio\/wav;base64,/);assert.equal(calls[1][0],'pause');
  assert.equal(p.playing,false);assert.equal(p.pending,false);
  assert.ok(setRadio(Game,p,true));await Promise.resolve();assert.equal(p.playing,true);
  assert.match(calls.at(-1)[1],/^\/sounds\/radio-[12]\.mp3$/);
  assert.equal(calls.filter(c=>c[0]==='play').length,2);
});

test('pausing a loading radio and rapid off/on ignore obsolete play promises', async () => {
  Game.init({sandbox:true,social:true});const p=propOnFloor('radio',480,Game.gy,.4),plays=[];
  const audio={pauses:0,currentTime:0,play(){return new Promise((resolve,reject)=>plays.push({resolve,reject}))},pause(){this.pauses++}};
  Game.audioFactory=()=>audio;
  assert.ok(setRadio(Game,p,true));assert.equal(p.pending,true);
  Game.paused=true;pauseRadios(Game,true);plays[0].reject(new Error('play interrupted by pause'));
  await Promise.resolve();await Promise.resolve();assert.equal(p.audioError,false);assert.equal(p.pending,true);
  Game.paused=false;pauseRadios(Game,false);plays[1].resolve();await Promise.resolve();assert.equal(p.playing,true);
  setRadio(Game,p,false);setRadio(Game,p,true);const old=plays[2];setRadio(Game,p,false);setRadio(Game,p,true);
  const pauses=audio.pauses;old.resolve();await Promise.resolve();
  assert.equal(audio.pauses,pauses,'an obsolete request cannot stop the newer track');assert.equal(p.pending,true);
  plays[3].resolve();await Promise.resolve();assert.equal(p.playing,true);assert.equal(p.audioError,false);
});

test('held mouse and touch links validate targets, slow the world, issue commands and cancel safely', () => {
  const listeners=new Map(),saved={add:gameCanvas.addEventListener,remove:gameCanvas.removeEventListener,
    rect:gameCanvas.getBoundingClientRect,capture:gameCanvas.setPointerCapture,classes:gameCanvas.classList,
    timeout:globalThis.setTimeout,clear:globalThis.clearTimeout,cancel:globalThis.cancelAnimationFrame,
    removeWindow:globalThis.removeEventListener};
  let scheduled=null,sequence=0,menu=null,api;
  gameCanvas.addEventListener=(type,fn)=>listeners.set(type,fn);
  gameCanvas.removeEventListener=(type,fn)=>{if(listeners.get(type)===fn)listeners.delete(type)};
  gameCanvas.getBoundingClientRect=()=>({left:0,top:0,width:960,height:540});
  gameCanvas.setPointerCapture=()=>{};gameCanvas.classList={add(){},remove(){}};
  globalThis.cancelAnimationFrame=()=>{};globalThis.removeEventListener=()=>{};
  globalThis.setTimeout=(fn,ms)=>{assert.ok([140,450].includes(ms));scheduled={id:++sequence,fn,ms};return sequence};
  globalThis.clearTimeout=id=>{if(scheduled?.id===id)scheduled=null};
  const hold=()=>{assert.ok(scheduled,'a hold timer is scheduled');const timer=scheduled;scheduled=null;timer.fn()};
  const point=(x,y)=>({x:((x-Game.camera.x)*Game.camera.zoom+Game.W/2)/Game.W*960,
                       y:((y-Game.camera.y)*Game.camera.zoom+270)});
  const send=(type,where,pointerType='mouse',id=1)=>listeners.get(type)?.({button:0,pointerType,pointerId:id,
    clientX:where.x,clientY:where.y,preventDefault(){}});
  try{
    api=startGame(value=>{menu=value});
    Game.audioFactory=()=>({play(){return Promise.resolve()},pause(){},currentTime:0});
    for(const pointerType of ['mouse','touch'])for(const upper of [false,true]){
      api.clearAll();Game.camera.y=Game.camera.targetY=upper?BRIDGE_Y-180:270;
      const floor=upper?BRIDGE_Y:Game.gy,actor=socialFighter(300,1,'saul','passive',upper);
      const target=socialFighter(620,-1,'jane','passive',upper),radio=propOnFloor('radio',500,floor,.4);
      const from=point(actor.rig.sh.x,actor.rig.sh.y),to=point(radio.x,radio.y);
      send('pointerdown',from,pointerType);hold();send('pointermove',to,pointerType);
      assert.equal(Game.socialLink.actor,actor);assert.equal(Game.socialLink.target,radio);assert.equal(Game.socialLink.valid,true);
      send('pointerup',to,pointerType);assert.equal(menu.kind,'radio');assert.equal(menu.radioOn,false);
      assert.equal(Game.socialLink.menuOpen,true);
      const before=Game.time;Game.update(.1);assert.ok(Game.time-before>.014&&Game.time-before<.016);
      assert.ok(api.socialCommand('on'));assert.equal(menu,null);assert.equal(actor.socialGoal.kind,'radio');assert.equal(actor.socialGoal.on,true);
      const a=point(actor.rig.sh.x,actor.rig.sh.y),b=point(target.rig.sh.x,target.rig.sh.y);
      send('pointerdown',a,pointerType);hold();send('pointermove',b,pointerType);send('pointerup',b,pointerType);
      assert.equal(menu.kind,'fighter');assert.ok(api.socialCommand('chat'));
      assert.equal(actor.socialGoal.kind,'chat');assert.equal(actor.socialGoal.target,target);
      // A pointer captured outside the canvas must not keep the last green target.
      send('pointerdown',a,pointerType);hold();send('pointermove',b,pointerType);
      send('pointermove',{x:1200,y:100},pointerType);send('pointerup',{x:1200,y:100},pointerType);
      assert.equal(menu,null);assert.equal(Game.socialLink,null);
      // Extra fingers cancel a held link instead of opening a command by accident.
      if(pointerType==='touch'){
        send('pointerdown',a,'touch',1);hold();send('pointerdown',b,'touch',2);
        send('pointerup',b,'touch',2);send('pointerup',b,'touch',1);
        assert.equal(Game.socialLink,null);assert.equal(menu,null);
      }
    }
  }finally{
    api?.destroy();gameCanvas.addEventListener=saved.add;gameCanvas.removeEventListener=saved.remove;
    gameCanvas.getBoundingClientRect=saved.rect;gameCanvas.setPointerCapture=saved.capture;gameCanvas.classList=saved.classes;
    globalThis.setTimeout=saved.timeout;globalThis.clearTimeout=saved.clear;globalThis.cancelAnimationFrame=saved.cancel;
    globalThis.removeEventListener=saved.removeWindow;
  }
});

test('a passive laser victim and nearby good NPC react to the actual attack on both floors', () => {
  for(const upper of [false,true])for(const first of [true,false]){
    Game.init({sandbox:true,social:true});
    const a=socialFighter(250,1,'homelander','evil',upper),v=socialFighter(420,-1,'jane','passive',upper);
    const witness=socialFighter(550,-1,'walt','good',upper);witness.ambientRandom=()=>0;
    witness.friends.add(v);v.friends.add(witness);
    const p={x:v.rig.sh.x,y:v.rig.sh.y};assert.equal(v.combatTarget,null);
    v.takeLaser(a,p,first);
    assert.ok(v.hp<100);assert.equal(v.combatTarget,a);assert.equal(a.combatTarget,v);
    assert.equal(witness.combatTarget,a,'the witness can intervene against a laser attack');
  }
});

test('shoves, rear kicks and grapples also provoke passive self-defense', () => {
  for(const kind of ['shove','kick','choke'])for(const upper of [false,true]){
    Game.init({sandbox:true,social:true});
    const a=socialFighter(350,1,'walt','evil',upper),v=socialFighter(400,1,'jane','passive',upper);
    const watcher=socialFighter(520,-1,'saul','good',upper);watcher.ambientRandom=()=>0;
    watcher.friends.add(v);v.friends.add(watcher);
    if(kind==='shove')assert.ok(v.receiveShove(a));
    else if(kind==='kick')assert.ok(v.receiveStandingDropkick(a));
    else{
      a.state='tactical_roll';a.rollTarget=v;a.rollDirection=-1;a.chokeCD=0;
      assert.ok(a.startChoke(v));assert.equal(v.state,'choked');
    }
    assert.equal(v.combatTarget,a,`${kind}: the victim can retaliate`);
    assert.equal(watcher.combatTarget,a,`${kind}: witnesses can intervene`);
  }
});

test('a relaxed seated fighter draws raised hands behind the face, including the reflection', () => {
  Game.init({sandbox:true,social:true});const f=socialFighter(400,1,'saul','passive');
  f.state='social_sit';f.seatRelaxed=true;f.st=3;f.buildRig(1);
  const ctx=gameCanvas.getContext('2d'),original=ctx.drawImage,draws=[];
  try{
    ctx.drawImage=(image,...args)=>{draws.push(image);return original.call(ctx,image,...args)};
    Game.render();
    assert.ok(draws.indexOf(Game.frontLayer.canvas)<draws.indexOf(Game.headLayer.canvas),'head covers the raised arm');
    draws.length=0;f.seatRelaxed=false;Game.render();
    assert.ok(draws.indexOf(Game.headLayer.canvas)<draws.indexOf(Game.frontLayer.canvas),'ordinary arms remain in front');
  }finally{ctx.drawImage=original;}
});

test('the chance of restoring previously played music increases with its listener count', () => {
  for(const listeners of [0,2]){
    Game.init({sandbox:true,social:true});const radio=propOnFloor('radio',500,Game.gy,.4);
    radio.hasPlayed=true;radio.lastListeners=listeners;
    const f=socialFighter(300,1,'saul','passive');f.ambientRandom=()=>.3;f.socialDecision=0;
    Game.update(1/60);
    assert.equal(f.socialGoal?.kind,listeners?'radio':undefined);
    if(listeners)assert.equal(f.socialGoal.on,true);
  }
  Game.init({sandbox:true,social:true});const radio=propOnFloor('radio',500,Game.gy,.4);
  radio.hasPlayed=true;radio.lastListeners=0;
  const f=socialFighter(300,1,'saul','passive');f.ambientRandom=()=>.1;f.socialDecision=0;
  Game.update(1/60);assert.equal(f.socialGoal.kind,'radio','there remains a small chance even with no dancers');
});

test('music notes rise smoothly and dissolve in sharp, individually seeded checkerboard pixels', () => {
  const areas=[],g={globalAlpha:1,fillStyle:'',fillRect(x,y,w,h){areas.push({x,y,w,h,alpha:this.globalAlpha})}};
  const note={x:10,y:20,age:.4,life:1,speed:35,color:'#e7a0a0',shape:0,sway:0,seed:123};
  const game={props:[],radioNotes:[note]};updateRadioNotes(game,.1);
  assert.ok(Math.abs(note.y-16.5)<1e-6);assert.ok(Math.abs(note.age-.5)<1e-6);
  drawRadioNotes(g,game);const original=areas.reduce((sum,p)=>sum+p.w*p.h,0);assert.equal(areas.length,3);
  areas.length=0;note.age=.9;drawRadioNotes(g,game);
  const remaining=areas.reduce((sum,p)=>sum+p.w*p.h,0);
  assert.ok(remaining>0&&remaining<original,'only some pixels remain at the end of a note');
  assert.ok(areas.every(p=>p.w<=2&&p.h<=2&&p.alpha===1),'pixels disappear abruptly without alpha fading');
  updateRadioNotes(game,.2);assert.deepEqual(game.radioNotes,[]);
});

test('social furniture is a second layer: people and ragdolls cross and land on the floor, not on objects', () => {
  for(const dt of [1/30,1/60,1/120])for(const upper of [false,true])for(const kind of ['table','chair','radio']){
    Game.init({sandbox:true,social:true});const floor=upper?BRIDGE_Y:Game.gy;
    const prop=propOnFloor(kind,480,floor,.4),f=socialFighter(260,1,'jane','passive',upper);
    f.autopilot.update=()=>{f.ctrl.mx=1;f.ctrl.run=true;f.ctrl.noFace=true;};f.socialDecision=100;
    for(let i=0;i<Math.ceil(2/dt);i++)Game.update(dt);
    assert.ok(f.x>prop.x+prop.w/2+20,`${kind} cannot block a walker`);
    assert.equal(f.propSupport,null);assert.ok(Math.abs(f.y)<1);
    f.x=prop.x;f.y=prop.h+70;f.vy=-40;f.state='air';f.bodyJump=true;f.buildRig(0);
    for(let i=0;i<Math.ceil(1/dt);i++)Game.update(dt);
    assert.equal(f.propSupport,null);assert.ok(f.y<1,'landing continues through the furniture to the floor');
    f.x=prop.x;f.y=120;f.buildRig(0);f.toRagdoll(0,0,true);
    for(let i=0;i<Math.ceil(.5/dt);i++)Game.update(dt);
    assert.ok(f.rag);assert.equal(ragdollFloor(Game,f,f.rag.p.pel).prop,null);
  }
});

test('new procedural props spawn and render on both floors; plants have two stable variants', () => {
  const kinds=['vase','lamp','bat','guitar','plant','bath'];
  for(const upper of [false,true])for(const kind of kinds){
    Game.init({sandbox:true,social:true});const floor=upper?BRIDGE_Y:Game.gy;
    const p=propOnFloor(kind,480,floor,.25);assert.ok(p,kind);assert.equal(p.floor,floor);
    for(let i=0;i<90;i++)Game.update(1/60);
    assert.ok(Game.props.includes(p),`${kind} survives ordinary placement`);
    Game.render();
  }
  Game.init({sandbox:true,social:true});
  const flowering=propOnFloor('plant',300,Game.gy,.1),plain=propOnFloor('plant',650,Game.gy,.9);
  assert.equal(flowering.flowers,true);assert.equal(plain.flowers,false);
});

test('chairs face the adjacent table, can be manually turned and accept a direct sit command', () => {
  for(const upper of [false,true]){
    Game.init({sandbox:true,social:true});const floor=upper?BRIDGE_Y:Game.gy;
    const table=propOnFloor('table',480,floor,.4),left=propOnFloor('chair',260,floor,.4),right=propOnFloor('chair',700,floor,.4);
    assert.equal(left.facing,1);assert.equal(right.facing,-1);
    assert.ok(flipProp(Game,right));assert.equal(right.facing,1);assert.equal(right.manualFacing,true);
    for(let i=0;i<100;i++)Game.update(1/60);
    const f=socialFighter(580,1,'saul','passive',upper);disableAI(f);
    assert.ok(commandSocial(Game,f,right,'seat'));
    advanceUntil(()=>f.state==='social_sit',600);assert.equal(right.occupiedBy,f);assert.equal(f.dir,1);
    assert.ok(removeProp(Game,right));assert.equal(f.seatProp,null);assert.equal(f.state,'idle');
    assert.ok(Game.props.includes(table));
  }
});

test('a ceramic vase shatters into varied physical chips rather than wooden boards', () => {
  for(const upper of [false,true]){
    Game.init({sandbox:true,social:true});const floor=upper?BRIDGE_Y:Game.gy,p=propOnFloor('vase',480,floor,.4);
    assert.ok(breakProp(Game,p,450,{x:p.x,y:p.y,nx:1,ny:-.5}));
    assert.ok(p.broken);assert.ok(Game.propDebris.length>=7&&Game.propDebris.length<=11);
    assert.ok(Game.propDebris.every(q=>q.sourceKind==='vase'&&q.floor===floor));
    assert.ok(new Set(Game.propDebris.map(q=>q.w.toFixed(2))).size>1);
    tick(.3);Game.render();assert.ok(Game.propDebris.some(q=>q.body));
  }
});

test('a radio can be picked up, supported at the shoulder, carried and danced to by several NPCs', () => {
  for(const upper of [false,true]){
    Game.init({sandbox:true,social:true});const floor=upper?BRIDGE_Y:Game.gy,p=propOnFloor('radio',480,floor,.4);
    tick(1);p.playing=true;
    const a=socialFighter(310,1,'saul','passive',upper),b=socialFighter(700,-1,'jane','good',upper);
    a.ambientRandom=()=>.3;b.ambientRandom=()=>.3;disableAI(a,b);
    assert.ok(commandSocial(Game,a,p,'pickup'));
    advanceUntil(()=>a.carriedProp===p,600);assert.equal(p.holder,a);
    advanceUntil(()=>a.state==='idle',180);a.socialDecision=0;b.socialDecision=0;
    advanceUntil(()=>a.state==='social_dance'&&b.state==='social_dance',600);
    assert.equal(a.radioTarget,p);assert.equal(b.radioTarget,p);
    assert.ok(distance(a.rig.sh,{x:p.x,y:p.y})<60,'the radio follows the shoulder');
    assert.ok(distance(a.rig.wN,{x:p.x,y:p.y})<65,'the hand supports it');
    a.state='idle';a.socialDecision=100;a.carryTime=20;
    a.autopilot.update=()=>{a.ctrl.mx=1;a.ctrl.noFace=true;};const x=p.x;
    tick(.5);assert.ok(p.x>x+30);assert.equal(p.holder,a);
    assert.ok(dropCarried(a));assert.equal(p.holder,null);
  }
});

test('found weapons retain modest damage and an unarmed combatant can go and pick one up', () => {
  Game.init({sandbox:true,social:true});const bat=propOnFloor('bat',390,Game.gy,.4);tick(.8);
  const a=socialFighter(260,1,'walt','passive'),b=socialFighter(690,-1,'jane','passive');
  a.ambientRandom=()=>.1;disableAI(b);assert.ok(commandSocial(Game,a,b,'attack'));
  advanceUntil(()=>a.carriedProp===bat,600);assert.equal(bat.holder,a);
  a.state='idle';a.st=0;assert.ok(a.startAttack(0));assert.equal(a.atk.bat,true);assert.equal(a.atk.dmg,6);
  Game.render();
  for(const kind of ['bat','guitar']){
    Game.init({sandbox:true,social:true});const p=propOnFloor(kind,400,Game.gy,.4),f=socialFighter(400,1,'walt');
    assert.ok(grabCarried(Game,f,p));assert.ok(f.startAttack(0));assert.equal(f.carriedProp,p);
  }
});

test('one bather enters and exits; hot water steams and the wet body dries gradually', () => {
  for(const upper of [false,true]){
    Game.init({sandbox:true,social:true});const floor=upper?BRIDGE_Y:Game.gy,p=propOnFloor('bath',480,floor,.4);
    tick(1);p.waterOn=true;p.hot=true;
    const f=socialFighter(270,1,'saul','passive',upper),other=socialFighter(750,-1,'jane','passive',upper);disableAI(f,other);
    assert.ok(commandSocial(Game,f,p,'bath'));advanceUntil(()=>f.state==='social_bath',600);
    assert.equal(p.occupiedBy,f);assert.equal(commandSocial(Game,other,p,'bath'),false,'one person per bath');
    tick(2.2);assert.ok(Game.steam.length>0,'hot running water slowly produces steam');
    const before=Game.bodyLayer.ctx.stats.clip;Game.render();assert.ok(Game.bodyLayer.ctx.stats.clip>before,'the immersed body is clipped at the waterline');
    f.socialTimer=.01;advanceUntil(()=>f.state==='idle'&&!f.bathProp,300);
    assert.equal(p.occupiedBy,null);assert.ok(f.wetTime>10);
    tick(.6);assert.ok(Game.waterDrops.length>0,'water drips from the bather');
    Game.paused=true;const wet=f.wetTime;Game.update(2);assert.equal(f.wetTime,wet);Game.paused=false;
    f.socialDecision=100;tick(13);assert.equal(f.wetTime,0);
  }
});

test('blood begins drying after its 20–30 second wait, from either an edge or an interior hole', () => {
  for(const mode of ['edge','inside']){
    const field=new BloodField(960,468,123);
    for(let i=0;i<14;i++)field.add(300+i*1.5,471,'seep',3);
    const group=[...field.groups][0],initial=group.cells.size;
    assert.ok(initial>18);assert.ok(group.dryAfter>=20&&group.dryAfter<=30);
    group.dryMode=mode;group.dryAfter=20;
    field.update(19.9);assert.equal(group.cells.size,initial);
    field.update(.3);assert.ok(group.cells.size<initial);
    if(mode==='inside')assert.ok(group.dryHoles.size>0);
    for(let i=0;i<180;i++)field.update(.15);
    assert.equal(field.cells.size,0);assert.equal(field.groups.size,0);
  }
});

test('chat alternates speaker and listener; friends are mutual, colored and defend each other', () => {
  Game.init({sandbox:true,social:true});const a=socialFighter(340,1,'saul'),b=socialFighter(470,-1,'jane');
  disableAI(a,b);a.ambientRandom=()=>.5;b.ambientRandom=()=>.5;
  assert.ok(commandSocial(Game,a,b,'chat'));advanceUntil(()=>a.state==='social_chat',180);
  const session=a.chatSession,first=session.speaker;tick(2.2);assert.notEqual(session.speaker,first);
  assert.ok(Game.socialSpeech.some(p=>p.text==='Blah'));
  a.socialTimer=0; // friendship remains a separate, mutual relationship
  assert.ok(befriend(Game,a,b));assert.ok(a.friends.has(b)&&b.friends.has(a));
  a.friendFlash=b.friendFlash=0;Game.render();assert.ok(Game.friendLinks.some(link=>link.friend===b));
  assert.ok(Game.fxLayer.ctx.stats.texts.some(t=>t.text==='Друг с '));
  const attacker=socialFighter(550,-1,'walt','evil');a.ambientRandom=()=>0;noticeSocialHit(Game,b,attacker);
  assert.equal(a.combatTarget,attacker);assert.equal(b.combatTarget,attacker);assert.ok(Game.areAllies(a,b));
});

test('a heated conversation can lead to bounded shoves before a fight or feint', () => {
  Game.init({sandbox:true,social:true});const a=socialFighter(350,1,'saul'),b=socialFighter(470,-1,'jane');
  disableAI(a,b);a.ambientRandom=()=>.3;b.ambientRandom=()=>.5;
  assert.ok(commandSocial(Game,a,b,'chat'));advanceUntil(()=>a.state==='social_chat',120);
  a.chatSession.argumentAt=Game.time+.01;tick(.08);
  assert.ok(Game.socialSpeech.some(p=>p.text==='@3#$@$'));assert.ok(a.angerTime>0&&b.angerTime>0);
  let starts=0,was=false;
  for(let i=0;i<720;i++){
    Game.update(1/60);const now=a.state==='shove';if(now&&!was)starts++;was=now;
    if(starts>=2)break;
  }
  assert.ok(starts>=2,'more than one shove can precede actual combat');
});

test('fighters disengage for a cooldown and flee destinations cannot keep them running into a wall', () => {
  Game.init({sandbox:true,social:true});const a=socialFighter(Game.W-72,1,'saul','evil'),b=socialFighter(Game.W-180,-1,'jane');
  disableAI(a,b);assert.ok(commandSocial(Game,a,b,'attack'));a.combatStarted=Game.time-21;
  Game.update(1/60);assert.equal(a.combatTarget,null);assert.ok(a.socialTruce.get(b)>Game.time);
  const start=a.x;let max=a.x,min=a.x;for(let i=0;i<150;i++){Game.update(1/60);max=Math.max(max,a.x);min=Math.min(min,a.x);}
  assert.ok(max<=a.maxX);assert.ok(min>=start-5,'a cornered escape never reverses through the threat');
  assert.equal(a.socialGoal,null,'the impossible retreat ends instead of running into the wall');
  assert.equal(a.combatTarget,null);
});

test('lamp commands walk to the lamp before switching it, even when it is carried', () => {
  for(const upper of [false,true]){
    Game.init({sandbox:true,social:true});const floor=upper?BRIDGE_Y:Game.gy;
    const lamp=propOnFloor('lamp',500,floor,.4);tick(.5);
    const actor=socialFighter(230,1,'walt','passive',upper);disableAI(actor);
    assert.ok(commandSocial(Game,actor,lamp,'on'));
    assert.equal(lamp.on,false,'a remote command does not toggle immediately');
    assert.equal(actor.socialGoal.kind,'lamp');
    advanceUntil(()=>lamp.on,600);assert.ok(actor.x>300,'the actor approaches before switching');
    advanceUntil(()=>actor.state==='idle',180);
    assert.ok(commandSocial(Game,actor,lamp,'pickup'));
    advanceUntil(()=>actor.carriedProp===lamp,240);advanceUntil(()=>actor.state==='idle',180);
    assert.ok(commandSocial(Game,actor,lamp,'off'));
    assert.equal(lamp.on,true);advanceUntil(()=>!lamp.on,180);
    assert.equal(lamp.holder,actor,'switching does not drop the carried lamp');
  }
});

test('wet effects keep fading during combat, not only while an NPC is peaceful', () => {
  Game.init({sandbox:true,social:true});
  const a=socialFighter(250,1,'walt'),b=socialFighter(700,-1,'jane');disableAI(a,b);
  a.wetTime=12;
  assert.ok(commandSocial(Game,a,b,'attack'));
  const t=Game.time;tick(3);
  const elapsed=Game.time-t;
  assert.ok(elapsed>2.9);
  assert.ok(Math.abs(a.wetTime-(12-elapsed))<.05,`wetness decays during combat: ${a.wetTime}`);
});

test('held props do not composite an empty floor layer, and the radio hand stays behind the face', () => {
  Game.init({sandbox:true,social:true});
  const radio=propOnFloor('radio',430,Game.gy,.4),f=socialFighter(430,1,'saul');disableAI(f);
  assert.ok(grabCarried(Game,f,radio));f.buildRig(1/60);
  const ctx=gameCanvas.getContext('2d'),original=ctx.drawImage,draws=[];
  try{
    ctx.drawImage=(image,...args)=>{draws.push(image);return original.call(ctx,image,...args)};
    Game.render();
    assert.equal(draws.filter(image=>image===Game.bodyLayer.canvas).length,1,
      'the only body layer composited is the actual fighter, not an empty props pass');
    assert.ok(draws.lastIndexOf(Game.headLayer.canvas)>draws.lastIndexOf(Game.frontLayer.canvas),
      'the face is repainted in front of the hand supporting the radio');
    assert.ok(f.rig.wN.x<f.rig.sh.x-15,'the supporting hand reaches behind the shoulder');
    assert.ok(Math.abs(f.rig.wN.x-radio.x)<radio.w/2,'the hand touches the carried box');
    draws.length=0;
    const lamp=propOnFloor('lamp',700,Game.gy,.4);lamp.on=true;Game.render();
    assert.equal(draws.filter(image=>image===Game.bodyLayer.canvas).length,2,
      'a visible lamp still paints its light and floor layer');
  }finally{ctx.drawImage=original;}
});

test('portable Lucille and guitar reuse the originals artwork, grips and attack sets in both directions', () => {
  for(const [kind,skin,offset] of [['bat','negan',38],['guitar','chester',18]])for(const dir of [-1,1])for(const upper of [false,true]){
    Game.init({sandbox:true,social:true});const floor=upper?BRIDGE_Y:Game.gy;
    const item=propOnFloor(kind,440,floor,.4),holder=socialFighter(440,dir,'walt','passive',upper);
    const original=socialFighter(440,dir,skin,'passive',upper);disableAI(holder,original);
    assert.ok(grabCarried(Game,holder,item));
    for(const i of [0,1,2,3,4])for(const t of [.08,.2,.31]){
      holder.startAttack(i);original.startAttack(i);
      assert.equal(holder.atk,original.atk,`${kind}: the same attack definition`);
      holder.st=original.st=t;holder.cur=original.cur=null;holder.buildRig(0);original.buildRig(0);
      assert.ok(distance(holder.rig.wN,original.rig.wN)<.01,`${kind}: same near-hand grip`);
      assert.ok(distance(holder.rig.wF,original.rig.wF)<.01,`${kind}: same support hand`);
      assert.ok(distance(holder.rig.bd,original.rig.bd)<.01,`${kind}: same weapon direction`);
      positionCarried(holder);
      assert.ok(Math.abs(item.x-(holder.rig.wN.x+holder.rig.bd.x*offset))<.01);
      assert.ok(Math.abs(item.y-(holder.rig.wN.y+holder.rig.bd.y*offset))<.01);
      assert.equal(item.weaponFlip,holder.rig.bd.x<0?-1:1);
    }
    if(kind==='bat'){
      const g=makeCanvas().getContext('2d'),images=[];g.drawImage=image=>images.push(image);
      drawProp(g,item);assert.equal(images[0],BAT_SPR,'the loose item draws the original Lucille sprite');
    }else{
      const trace=g=>{const calls=[];g.fillRect=(...rect)=>calls.push([g.fillStyle,...rect]);return calls;};
      const a=makeCanvas().getContext('2d'),b=makeCanvas().getContext('2d'),actual=trace(a),expected=trace(b);
      drawProp(a,item);drawGuitarShape(b,0,0);assert.deepEqual(actual,expected,'the portable guitar uses the original painter');
      holder.startAttack(0);holder.handDamage(holder.atk,original);
      assert.ok(item.guitarDamage>0);assert.equal(original.guitarDamage,0,'damage belongs to the held guitar, not Chester');
      assert.ok(item.guitarFlexVel>0);dropCarried(holder);assert.ok(item.guitarDamage>0,'damage survives dropping it');
    }
  }
  for(const [skin,kind] of [['negan','guitar'],['chester','bat']]){
    Game.init({sandbox:true,social:true});const f=socialFighter(400,1,skin),p=propOnFloor(kind,400,Game.gy,.4);
    assert.ok(grabCarried(Game,f,p));f.startAttack(0);f.cur=null;f.buildRig(0);
    assert.equal(f.batLost,false);assert.equal(stowsBat(f),true,'signature weapon remains on the back');
    Game.render();assert.equal(p.holder,f);
  }
});

test('only the bather is sandwiched behind the bath front, even when a passer was spawned first', () => {
  for(const upper of [false,true]){
    Game.init({sandbox:true,social:true});const floor=upper?BRIDGE_Y:Game.gy;
    const bath=propOnFloor('bath',480,floor,.4),passer=socialFighter(495,1,'walt','passive',upper);
    const bather=socialFighter(444,1,'saul','passive',upper);disableAI(passer,bather);
    bath.occupiedBy=bather;bather.bathProp=bath;bather.state='social_bath';bather.st=2;bather.cur=null;bather.buildRig(0);
    passer.cur=null;passer.buildRig(0);Game.fighters=[passer,bather];
    const out=Game.ctx,body=Game.bodyLayer.ctx,head=Game.headLayer.ctx,log=[];
    const saved={output:out.drawImage,clear:body.clearRect,fill:body.fillRect,translate:head.translate};
    let bathFront=false,headX=NaN;
    try{
      body.clearRect=(...args)=>{bathFront=false;return saved.clear.apply(body,args)};
      body.fillRect=(...args)=>{if(body.fillStyle==='#25272b')bathFront=true;return saved.fill.apply(body,args)};
      head.translate=(x,y)=>{headX=x;return saved.translate.call(head,x,y)};
      out.drawImage=(image,...args)=>{
        if(image===Game.bodyLayer.canvas)log.push(bathFront?'bath-front':'body');
        if(image===Game.headLayer.canvas)log.push(Math.abs(headX-bather.rig.head.x)<1?'bather-head':'passer-head');
        return saved.output.call(out,image,...args);
      };
      Game.render();
      const batherHead=log.indexOf('bather-head'),front=log.lastIndexOf('bath-front'),passerHead=log.indexOf('passer-head');
      assert.ok(batherHead>=0&&front>batherHead&&passerHead>front,JSON.stringify(log));
      assert.ok(log.slice(front+1,passerHead).includes('body'),'the passing body and legs paint after the tub front');
    }finally{out.drawImage=saved.output;body.clearRect=saved.clear;body.fillRect=saved.fill;head.translate=saved.translate;}
  }
});

test('friend identification pulses the actual body, head and arm pixels without an outline', () => {
  Game.init({sandbox:true,social:true});const f=socialFighter(450,1,'saul');disableAI(f);
  const layers=[Game.bodyLayer,Game.headLayer,Game.frontLayer],events=[],originals=[];
  try{
    for(const layer of layers){const q=layer.ctx,old=q.fillRect;originals.push(old);q.fillRect=function(...args){
      if(this.globalCompositeOperation==='source-atop'&&this.fillStyle===f.col.hex)events.push([layer,this.globalAlpha]);
      return old.apply(this,args);
    };}
    f.highlightTime=2.5;const before=Game.batLayer.ctx.stats.ellipse;Game.render();
    assert.deepEqual(events.map(e=>e[0]),layers);assert.ok(events.every(([,a])=>a>0&&a<.3));
    assert.equal(Game.batLayer.ctx.stats.ellipse-before,1,'only the normal ground shadow remains; no oval outline');
    events.length=0;f.highlightTime=0;Game.render();assert.equal(events.length,0);
  }finally{layers.forEach((layer,i)=>layer.ctx.fillRect=originals[i]);}
});

test('a live fight is committed while contact continues and remembered after a truce', () => {
  for(const dt of [1/30,1/60,1/120]){
    Game.init({sandbox:true,social:true});const a=socialFighter(310,1,'walt','aggressive'),b=socialFighter(460,-1,'jane');
    disableAI(a,b);assert.ok(commandSocial(Game,a,b,'attack'));noticeSocialHit(Game,b,a);
    assert.equal(commandSocial(Game,a,b,'chat'),false);assert.equal(commandSocial(Game,b,a,'chat'),false);
    let nextContact=4;
    for(let i=0;i<Math.ceil(25/dt);i++){
      Game.update(dt);
      if(Game.time>=nextContact){noticeSocialHit(Game,b,a);nextContact+=4;}
      assert.equal(a.combatTarget,b);assert.equal(b.combatTarget,a);
      assert.notEqual(a.state,'social_chat');assert.notEqual(b.state,'social_chat');
    }
    a.combatLastContact=Game.time-21;Game.update(dt);
    assert.equal(a.combatTarget,null);assert.equal(b.combatTarget,null);
    assert.ok(a.enemies.has(b)&&b.enemies.has(a));assert.equal(commandSocial(Game,a,b,'chat'),false,'a truce is not instant friendship');
    assert.ok(a.socialMemory.get(b).affinity<0&&b.socialMemory.get(a).affinity<0);
    Game.time+=60;a.socialGoal=b.socialGoal=null;a.calmUntil=b.calmUntil=0;a.memoryCheck=b.memoryCheck=0;
    socialOpponent(Game,a,dt);socialOpponent(Game,b,dt);
    assert.equal(a.enemies.has(b),false);assert.equal(b.enemies.has(a),false);
    assert.ok(commandSocial(Game,a,b,'chat'),'hostility can eventually be forgotten');
  }
});

test('witnesses protect friends before a hit and threatened bathers leave before retreating', () => {
  for(const kind of ['seat','bath']){
    Game.init({sandbox:true,social:true});const p=propOnFloor(kind==='seat'?'chair':'bath',460,Game.gy,.4);tick(1);
    const victim=socialFighter(310,1,'saul'),attacker=socialFighter(700,-1,'walt','evil');disableAI(victim,attacker);
    assert.ok(commandSocial(Game,victim,p,kind));
    advanceUntil(()=>victim.state===(kind==='seat'?'social_sit':'social_bath'),600);
    const helper=socialFighter(630,-1,'jane','good');disableAI(helper);helper.ambientRandom=()=>0;
    helper.friends.add(victim);victim.friends.add(helper);
    attacker.x=victim.x+150;attacker.buildRig(0);helper.x=victim.x+220;helper.buildRig(0);
    assert.ok(commandSocial(Game,attacker,victim,'attack'));
    victim.threatCheck=helper.threatCheck=0;
    Game.update(1/60);
    assert.equal(victim.combatTarget,null,'a passive victim has not been hit and does not start a fight');
    assert.equal(victim.state,kind==='seat'?'sit_exit':'bath_exit');
    assert.equal(victim.socialGoal.kind,'flee');assert.equal(p.occupiedBy,victim,'the exit transition keeps its reservation');
    assert.equal(helper.combatTarget,attacker,'a friend reacts to the clear threat');
    advanceUntil(()=>!p.occupiedBy,240);assert.equal(victim.seatProp||victim.bathProp,null);
    assert.notEqual(victim.state,'social_chat');
  }
});

test('combat focus resists oscillation and an explicit weapon pickup does not cancel the fight', () => {
  Game.init({sandbox:true,social:true});const a=socialFighter(320,1,'walt'),b=socialFighter(490,-1,'jane'),c=socialFighter(420,-1,'saul');
  disableAI(a,b,c);assert.ok(commandSocial(Game,a,b,'attack'));noticeSocialHit(Game,a,b);
  noticeSocialHit(Game,a,c);assert.equal(a.combatTarget,b,'a single nearby hit does not change focus immediately');
  const bat=propOnFloor('bat',365,Game.gy,.4);assert.ok(commandSocial(Game,a,bat,'pickup'));
  assert.equal(a.combatTarget,b);assert.equal(a.weaponPlan.prop,bat);assert.equal(a.weaponPlan.forced,true);
  advanceUntil(()=>a.carriedProp===bat,200);assert.equal(a.combatTarget,b);
});

test('chair and bath transitions use stepped, continuous poses on both floors and entry sides', () => {
  for(const dt of [1/30,1/60])for(const upper of [false,true])for(const kind of ['seat','bath'])for(const side of [-1,1]){
    Game.init({sandbox:true,social:true});const floor=upper?BRIDGE_Y:Game.gy;
    const p=propOnFloor(kind==='seat'?'chair':'bath',480,floor,.4);tick(1,dt);
    const start=p.x+side*(kind==='seat'?65:155),f=socialFighter(start,-side,'saul','passive',upper);disableAI(f);
    assert.ok(commandSocial(Game,f,p,kind));
    const entering=kind==='seat'?'sit_enter':'bath_enter',rest=kind==='seat'?'social_sit':'social_bath';
    advanceUntil(()=>f.state===entering,Math.ceil(6/dt),dt);
    let last={...f.rig.pel},maxStep=0,maxLift=0;
    while(f.state===entering){
      Game.update(dt);maxStep=Math.max(maxStep,distance(last,f.rig.pel));last={...f.rig.pel};
      maxLift=Math.max(maxLift,f.gy-f.rig.aN.y-8,f.gy-f.rig.aF.y-8);
    }
    assert.equal(f.state,rest);assert.ok(maxStep<22,`${kind}: hip transition is continuous (${maxStep})`);
    assert.ok(maxLift>(kind==='bath'?30:4),`${kind}: a foot lifts rather than sliding`);
    f.socialTimer=.01;let exited=false;
    for(let i=0;i<Math.ceil(4/dt);i++){
      Game.update(dt);maxStep=Math.max(maxStep,distance(last,f.rig.pel));last={...f.rig.pel};
      if(f.state==='idle'&&!p.occupiedBy){exited=true;break;}
    }
    assert.ok(exited);assert.ok(maxStep<24,`${kind}: standing up does not teleport (${maxStep})`);
    if(kind==='bath')assert.equal(Math.sign(f.x-p.x),side,'the bather leaves on their approach side');
  }
});

test('dancers have moving feet and smooth phrase changes; stopping music has a recovery', () => {
  for(const dt of [1/30,1/60,1/120]){
    Game.init({sandbox:true,social:true});const radio=propOnFloor('radio',500,Game.gy,.4);tick(.8,dt);radio.playing=true;
    const f=socialFighter(350,1,'saul');disableAI(f);f.ambientRandom=()=>.3;
    f.socialGoal={kind:'dance',target:radio,remaining:15,side:-1};
    advanceUntil(()=>f.state==='social_dance',Math.ceil(6/dt),dt);
    let previous={...f.rig.wN},maxStep=0,maxLift=0,minHand=Infinity,maxHand=-Infinity;
    for(let i=0;i<Math.ceil(6/dt);i++){
      Game.update(dt);maxStep=Math.max(maxStep,distance(previous,f.rig.wN));previous={...f.rig.wN};
      maxLift=Math.max(maxLift,f.gy-f.rig.aN.y-8,f.gy-f.rig.aF.y-8);
      minHand=Math.min(minHand,f.rig.wN.y);maxHand=Math.max(maxHand,f.rig.wN.y);
    }
    assert.ok(maxLift>8,'feet visibly lift in the shuffle');assert.ok(maxHand-minHand>25,'arms have expressive range');
    assert.ok(maxStep<30,`the changes of style do not snap at ${dt}: ${maxStep}`);
    radio.playing=false;Game.update(dt);assert.equal(f.state,'dance_exit');
    advanceUntil(()=>f.state==='idle',Math.ceil(1/dt),dt);assert.equal(f.radioTarget,null);
  }
});

test('speaker gestures ease into listening rather than switching arms abruptly', () => {
  for(const dt of [1/30,1/60,1/120]){
    Game.init({sandbox:true,social:true});const a=socialFighter(350,1,'saul'),b=socialFighter(475,-1,'jane');disableAI(a,b);
    a.ambientRandom=b.ambientRandom=()=>.5;
    assert.ok(commandSocial(Game,a,b,'chat'));advanceUntil(()=>a.state==='social_chat',120,dt);
    a.chatSession.nextTurn=Game.time+1.4;a.chatSession.ends=Game.time+8;a.chatSession.argumentAt=Infinity;
    let lastBlend=a.chatTalkBlend,last={...a.rig.wN},maxBlendStep=0,maxHandStep=0,high=0,lowAfter=1,switched=false;
    for(let i=0;i<Math.ceil(3/dt);i++){
      Game.update(dt);maxBlendStep=Math.max(maxBlendStep,Math.abs(a.chatTalkBlend-lastBlend));lastBlend=a.chatTalkBlend;
      maxHandStep=Math.max(maxHandStep,distance(last,a.rig.wN));last={...a.rig.wN};
      if(a.chatSession.speaker===a)high=Math.max(high,a.chatTalkBlend);
      else{switched=true;lowAfter=Math.min(lowAfter,a.chatTalkBlend);}
    }
    assert.ok(switched&&high>.8&&lowAfter<.2);assert.ok(maxBlendStep<.2);assert.ok(maxHandStep<30,`hand step ${maxHandStep} at ${dt}`);
  }
});

test('a scuffle approaches inside shove reach instead of stalling in the 105–108 gap', () => {
  for(const dt of [1/30,1/60,1/120])for(const upper of [false,true])for(const direction of [-1,1]){
    Game.init({sandbox:true,social:true});
    const a=socialFighter(450,direction,'saul','passive',upper),b=socialFighter(450+direction*107,-direction,'jane','passive',upper);
    disableAI(a,b);a.socialGoal={kind:'scuffle',target:b,shoves:1,remaining:13};
    b.socialGoal={kind:'argument_wait',target:a,remaining:13};a.shoveCD=0;
    advanceUntil(()=>a.state==='shove',Math.ceil(2/dt),dt);
    assert.ok(Math.abs(a.x-b.x)<=105,`the next shove starts in reach at ${dt}, direction ${direction}`);
  }
});

test('dropping or removing a carried weapon cancels its unfinished swing and its guitar flex settles', () => {
  for(const kind of ['bat','guitar'])for(const removal of ['drop','remove','ragdoll']){
    Game.init({sandbox:true,social:true});
    const holder=socialFighter(350,1,'walt'),victim=socialFighter(430,-1,'jane'),p=propOnFloor(kind,340,Game.gy,.4);
    disableAI(holder,victim);assert.ok(grabCarried(Game,holder,p));
    assert.equal(holder.startBoxing(),false,'a carried weapon is not silently replaced by boxing');
    assert.ok(holder.startAttack(0));holder.st=.05;
    if(kind==='guitar')holder.handDamage(holder.atk,victim);
    if(removal==='drop')assert.equal(dropCarried(holder),p);
    else if(removal==='remove')assert.ok(removeProp(Game,p));
    else holder.toRagdoll(-40,80,true);
    assert.equal(p.holder,null);assert.equal(holder.carriedProp,null);
    assert.notEqual(holder.state,'attack');assert.equal(holder.atk,null);
    tick(.7);assert.equal(victim.hp,100,'a dropped weapon cannot land a phantom hit');
    if(kind==='guitar'&&removal!=='remove'){
      assert.ok(p.guitarDamage>0);tick(1.6);
      assert.ok(Math.abs(p.guitarFlex)<.005&&Math.abs(p.guitarFlexVel)<.03,'the loose instrument returns to rest');
    }
  }
  Game.init({sandbox:true,social:true});
  const negan=socialFighter(350,1,'negan'),guitar=propOnFloor('guitar',350,Game.gy,.4);
  disableAI(negan);assert.ok(grabCarried(Game,negan,guitar));assert.ok(negan.startAttack(0));
  dropCarried(negan);assert.ok(negan.startAttack(0));
  assert.ok(negan.atk.bat&&!negan.atk.guitar,'the original weapon becomes usable again');
});

test('the bath waterline also clips a bather’s stowed weapon, not a passer’s', () => {
  for(const upper of [false,true]){
    Game.init({sandbox:true,social:true});const floor=upper?BRIDGE_Y:Game.gy;
    const bath=propOnFloor('bath',480,floor,.4),bather=socialFighter(444,1,'chester','passive',upper);
    const passer=socialFighter(495,1,'negan','passive',upper);disableAI(bather,passer);
    bath.occupiedBy=bather;bather.bathProp=bath;bather.state='social_bath';bather.st=2;bather.cur=null;bather.buildRig(0);
    passer.cur=null;passer.buildRig(0);
    const before=Game.batLayer.ctx.stats.clip;Game.render();
    assert.equal(Game.batLayer.ctx.stats.clip-before,1,'only the stowed weapon of the occupant is clipped');
  }
});

test('found Lucille keeps its lethal finisher, but other found items cannot inherit it', () => {
  const cases=[['negan',null,true],['walt','bat',true],['chester','bat',true],
    ['negan','guitar',false],['walt','guitar',false]];
  for(const dt of [1/30,1/60,1/120])for(const upper of [false,true])for(const dir of [-1,1])for(const [skin,kind,finisher] of cases){
    Game.init({sandbox:true,social:true});const floor=upper?BRIDGE_Y:Game.gy;
    const item=kind?propOnFloor(kind,420,floor,.4):null;
    const f=socialFighter(420,dir,skin,'passive',upper),v=socialFighter(420+dir*85,-dir,'jane','passive',upper);
    disableAI(f,v);v.threatCheck=100;if(item)assert.ok(grabCarried(Game,f,item));
    assert.ok(commandSocial(Game,f,v,'attack'));v.hp=6;assert.ok(f.startAttack(0));
    assert.equal(f.atk.n==='overhead-finisher',finisher,`${skin} with ${kind} selects the correct wind-up`);
    advanceUntil(()=>v.hp<=0,Math.ceil(3/dt),dt);
    assert.equal(v.headDestroyed,finisher,`${skin} with ${kind} produces the correct knockout`);
    if(finisher)assert.ok(Game.fx.gibs.length>=20);else assert.equal(Game.fx.gibs.length,0);
    if(item)assert.equal(item.holder,f);
  }
  Game.init({sandbox:true,social:true});
  const f=socialFighter(340,1,'negan'),friend=socialFighter(425,-1,'jane');disableAI(f,friend);
  assert.ok(befriend(Game,f,friend));friend.hp=3;assert.ok(f.startAttack(0));
  assert.notEqual(f.atk.n,'overhead-finisher','a low-health ally does not trigger the lethal wind-up');
});

test('friend-label pointer ownership prevents accidental spawns and focuses the other floor with a fast ease-out', () => {
  const listeners=new Map(),saved={add:gameCanvas.addEventListener,remove:gameCanvas.removeEventListener,
    rect:gameCanvas.getBoundingClientRect,capture:gameCanvas.setPointerCapture,classes:gameCanvas.classList,
    cancel:globalThis.cancelAnimationFrame,removeWindow:globalThis.removeEventListener};
  gameCanvas.addEventListener=(type,fn)=>listeners.set(type,fn);
  gameCanvas.removeEventListener=(type,fn)=>{if(listeners.get(type)===fn)listeners.delete(type)};
  gameCanvas.getBoundingClientRect=()=>({left:0,top:0,width:960,height:540});
  gameCanvas.setPointerCapture=()=>{};gameCanvas.classList={add(){},remove(){}};
  globalThis.cancelAnimationFrame=()=>{};globalThis.removeEventListener=()=>{};
  const send=(type,where,pointerType)=>listeners.get(type)?.({button:0,pointerType,pointerId:1,
    clientX:where.x,clientY:where.y,preventDefault(){}});
  const point=(x,y)=>({x:((x-Game.camera.x)*Game.camera.zoom+Game.W/2)/Game.W*960,
    y:(y-Game.camera.y)*Game.camera.zoom+270});
  let api;
  try{
    api=startGame();
    for(const pointerType of ['mouse','touch'])for(const selected of ['prop','fighter']){
      api.clearAll();Game.camera.y=Game.camera.targetY=270;
      const a=socialFighter(360,1,'saul'),b=socialFighter(580,-1,'jane','good',true);disableAI(a,b);
      assert.ok(befriend(Game,a,b));a.friendFlash=b.friendFlash=0;a.behaviorIconTime=b.behaviorIconTime=0;
      Game.render();const link=Game.friendLinks.find(r=>r.friend===b);assert.ok(link);
      // The padded area to the left of the text is a legitimate hit target.
      const where=point(link.left+2,(link.top+link.bottom)/2);
      if(selected==='prop')api.selectProp('bat');else api.selectSkin('walt','passive');
      send('pointerdown',where,pointerType);
      // A repaint or a moving character can remove the original link before release.
      Game.friendLinks=[];send('pointerup',where,pointerType);
      assert.equal(Game.props.length,0);assert.equal(Game.fighters.length,2);
      assert.equal(b.highlightTime,3);assert.ok(Game.camera.targetY<-600);
      const start=Game.camera.y,steps=[];
      for(let i=0;i<30;i++){const previous=Game.camera.y;Game.update(1/60);steps.push(Math.abs(Game.camera.y-previous));}
      assert.ok(Game.camera.y<start-700);assert.ok(Math.abs(Game.camera.y-Game.camera.targetY)<12);
      assert.ok(steps[0]>steps.at(-1)*20,'camera movement decelerates smoothly');
      Game.moveCamera(80);assert.equal(Game.camera.focusSpeed,0,'manual panning takes over');
    }
  }finally{
    api?.destroy();gameCanvas.addEventListener=saved.add;gameCanvas.removeEventListener=saved.remove;
    gameCanvas.getBoundingClientRect=saved.rect;gameCanvas.setPointerCapture=saved.capture;gameCanvas.classList=saved.classes;
    globalThis.cancelAnimationFrame=saved.cancel;globalThis.removeEventListener=saved.removeWindow;
  }
});

test('found bat and guitar are stowed behind the body at rest and grip their real swing in combat', () => {
  for(const kind of ['bat','guitar'])for(const upper of [false,true])for(const dir of [-1,1]){
    Game.init({sandbox:true,social:true});const floor=upper?BRIDGE_Y:Game.gy;
    const item=propOnFloor(kind,420,floor,.4),f=socialFighter(420,dir,'walt','passive',upper);disableAI(f);
    assert.ok(grabCarried(Game,f,item));Game.update(1/60);
    assert.equal(f.peaceful,true);assert.equal(item.carriedStowed,true,`${kind}: resting on the back`);
    assert.equal(f.rig.bd,undefined,`${kind}: free hands at rest`);
    assert.ok(Math.abs(item.x-f.rig.sh.x)<45&&item.y>f.rig.sh.y+15,`${kind}: follows the torso`);
    const log=[],ctx=Game.ctx,draw=ctx.drawImage;
    try{ctx.drawImage=(image,...args)=>{log.push(image);return draw.call(ctx,image,...args)};Game.render();}
    finally{ctx.drawImage=draw;}
    assert.ok(log.indexOf(Game.batLayer.canvas)<log.indexOf(Game.bodyLayer.canvas),'stowed equipment is behind the body');
    assert.ok(f.startAttack(0));f.st=.22;f.cur=null;f.buildRig(0);positionCarried(f);
    assert.equal(item.carriedStowed,false);assert.ok(f.rig.bd);assert.ok(distance(f.rig.wN,f.rig.wF)>4);
    const offset=kind==='bat'?38:kind==='guitar'?18:34;
    assert.ok(distance({x:item.x,y:item.y},{x:f.rig.wN.x+f.rig.bd.x*offset,y:f.rig.wN.y+f.rig.bd.y*offset})<.01);
    assert.equal(!!f.atk.guitar,kind==='guitar');
    f.state='idle';f.peaceful=true;f.combatTarget=null;f.cur=null;f.buildRig(0);positionCarried(f);
    assert.equal(item.carriedStowed,true);assert.equal(f.rig.bd,undefined);
  }
});

test('radio pickup lifts continuously from the floor and rests its corner on either shoulder', () => {
  for(const dt of [1/30,1/60,1/120])for(const upper of [false,true])for(const dir of [-1,1]){
    Game.init({sandbox:true,social:true});const floor=upper?BRIDGE_Y:Game.gy;
    const radio=propOnFloor('radio',480,floor,.4);tick(.8,dt);
    const f=socialFighter(480-dir*65,dir,'saul','passive',upper);disableAI(f);
    assert.ok(commandSocial(Game,f,radio,'pickup'));advanceUntil(()=>f.state==='prop_pickup',Math.ceil(3/dt),dt);
    let previous={x:radio.x,y:radio.y},maxStep=0,first=null,lowest=radio.y;
    for(let i=0;i<Math.ceil(2/dt)&&(!f.carriedProp||f.state==='prop_pickup');i++){
      Game.update(dt);if(radio.holder&&!first)first={x:radio.x,y:radio.y};
      maxStep=Math.max(maxStep,distance(previous,radio));previous={x:radio.x,y:radio.y};lowest=Math.min(lowest,radio.y);
    }
    assert.equal(radio.holder,f);assert.equal(f.state,'idle');assert.ok(first);
    assert.ok(maxStep<23,`the box does not jump during lift at ${dt}: ${maxStep}`);
    assert.ok(first.y>lowest+50,'the actual object travels upward from the floor');
    assert.ok(Math.abs(radio.x-(f.rig.sh.x-dir*(radio.w/2+4)))<2,'the near corner rests behind the head');
    assert.ok(Math.abs(radio.y+radio.h*.5-f.rig.sh.y-2)<2,'the bottom is supported at shoulder height');
    assert.ok(Math.abs(radio.x-f.rig.wN.x)<radio.w/2,'the hand supports the carried box');
  }
});

test('microphone attracts a speaker and attentive standing or seated listeners, with chair orientation and cleanup', () => {
  for(const dt of [1/30,1/60,1/120])for(const upper of [false,true])for(const dir of [-1,1]){
    Game.init({sandbox:true,social:true});const floor=upper?BRIDGE_Y:Game.gy;
    const left=propOnFloor('chair',230,floor,.4),right=propOnFloor('chair',730,floor,.4);
    const mic=propOnFloor('microphone',480,floor,.4);assert.ok(mic);tick(1.2,dt);
    assert.equal(left.facing,1);assert.equal(right.facing,-1);assert.ok(Math.abs(mic.angle)<.01);
    const chair=dir===1?left:right,otherChair=dir===1?right:left;
    const speaker=socialFighter(480-dir*60,dir,'saul','passive',upper);
    const sitter=socialFighter(chair.x-dir*10,dir,'walt','good',upper);
    const listener=socialFighter(480+dir*220,-dir,'jane','passive',upper);disableAI(speaker,sitter,listener);
    speaker.ambientRandom=sitter.ambientRandom=listener.ambientRandom=()=>.5;
    assert.ok(commandSocial(Game,sitter,chair,'seat'));advanceUntil(()=>sitter.state==='social_sit',Math.ceil(5/dt),dt);
    sitter.seatRelaxed=true;sitter.socialTimer=30;
    assert.ok(commandSocial(Game,speaker,mic,'broadcast'));
    advanceUntil(()=>speaker.state==='social_broadcast',Math.ceil(5/dt),dt);
    assert.equal(mic.speaker,speaker);assert.equal(speaker.dir,-1);assert.ok(speaker.x>mic.x&&Math.abs(speaker.x-mic.x)<54);
    advanceUntil(()=>sitter.listeningMic===mic,Math.ceil(2/dt),dt);
    assert.equal(sitter.state,'social_sit');assert.equal(sitter.seatProp,chair);
    assert.ok(commandSocial(Game,listener,mic,'listen'));
    advanceUntil(()=>listener.state==='social_listen',Math.ceil(5/dt),dt);
    assert.equal(listener.dir,-dir);assert.equal(listener.micTarget,mic);
    tick(1,dt);assert.ok(Game.socialSpeech.some(p=>p.text==='Blah'),'broadcast has visible speech');
    assert.ok(sitter.listenBlend>.8,'the seated listener transitions out of the relaxed pose');
    assert.ok(flipProp(Game,otherChair));const manuallyChosen=otherChair.facing;tick(.25,dt);
    assert.equal(otherChair.facing,manuallyChosen,'manual chair orientation is preserved');
    assert.ok(removeProp(Game,mic));Game.update(dt);
    assert.equal(speaker.micTarget,null);assert.notEqual(speaker.state,'social_broadcast');
    assert.equal(listener.micTarget,null);assert.notEqual(listener.state,'social_listen');
    assert.equal(sitter.listeningMic,null);assert.equal(sitter.state,'social_sit');
  }
});

test('a hit or knockout interrupts a microphone performance without leaving a speaker or listeners behind', () => {
  for(const dt of [1/30,1/60,1/120])for(const upper of [false,true])for(const dir of [-1,1])for(const mode of ['hit','ko']){
    Game.init({sandbox:true,social:true});const floor=upper?BRIDGE_Y:Game.gy;
    const mic=propOnFloor('microphone',480,floor,.4);tick(1,dt);
    const speaker=socialFighter(480-dir*60,dir,'saul','passive',upper);
    const listener=socialFighter(480+dir*220,-dir,'walt','passive',upper);disableAI(speaker,listener);
    assert.ok(commandSocial(Game,speaker,mic,'broadcast'));
    advanceUntil(()=>speaker.state==='social_broadcast',Math.ceil(5/dt),dt);
    assert.ok(commandSocial(Game,listener,mic,'listen'));
    advanceUntil(()=>listener.state==='social_listen',Math.ceil(5/dt),dt);
    const attacker=socialFighter(speaker.x-dir*200,dir,'jane','passive',upper);disableAI(attacker);
    if(mode==='hit'){
      noticeSocialHit(Game,speaker,attacker);
      assert.equal(speaker.combatTarget,attacker);assert.equal(attacker.combatTarget,speaker);
    }else Game.ko(speaker,attacker,{noStagger:true});
    assert.equal(mic.speaker,null);assert.equal(speaker.micTarget,null);
    Game.update(dt);assert.notEqual(listener.state,'social_listen');assert.equal(listener.micTarget,null);
  }
});

test('overlapping dancers and conversational partners first find space without pushing, and dance steps move their real positions', () => {
  for(const dt of [1/30,1/60,1/120])for(const upper of [false,true]){
    Game.init({sandbox:true,social:true});const floor=upper?BRIDGE_Y:Game.gy;
    const radio=propOnFloor('radio',500,floor,.4);tick(.8,dt);radio.playing=true;
    const a=socialFighter(370,1,'saul','passive',upper),b=socialFighter(370,1,'jane','good',upper);disableAI(a,b);
    a.ambientRandom=b.ambientRandom=()=>.3;
    a.socialGoal={kind:'dance',target:radio,remaining:15,side:-1};
    b.socialGoal={kind:'dance',target:radio,remaining:15,side:-1};
    advanceUntil(()=>a.state==='social_dance'&&b.state==='social_dance',Math.ceil(7/dt),dt);
    assert.ok(Math.abs(a.x-b.x)>=104,`the dancers make room: ${a.x}/${b.x}`);
    const anchor=a.x;let min=a.x,max=a.x,minDistance=Infinity;
    for(let i=0;i<Math.ceil(3/dt);i++){
      Game.update(dt);min=Math.min(min,a.x);max=Math.max(max,a.x);minDistance=Math.min(minDistance,Math.abs(a.x-b.x));
    }
    assert.ok(max-min>8,`steps move the actual NPC instead of only its feet: ${min}/${max}`);
    assert.ok(Math.max(Math.abs(max-anchor),Math.abs(min-anchor))<20,'the dance does not wander away');
    assert.ok(minDistance>=95,`dancers do not overlap: ${minDistance}`);
    Game.clearAll();
    const c=socialFighter(450,1,'walt','passive',upper),d=socialFighter(450,-1,'jane','good',upper);disableAI(c,d);
    const partnerStart=d.x;assert.ok(commandSocial(Game,c,d,'chat'));
    for(let i=0;i<Math.ceil(5/dt)&&c.state!=='social_chat';i++)Game.update(dt);
    assert.equal(c.state,'social_chat',JSON.stringify({dt,upper,cx:c.x,dx:d.x,cv:c.vx,goal:c.socialGoal?.kind,state:d.state}));
    assert.equal(d.state,'social_chat');assert.ok(Math.abs(c.x-d.x)>=108&&Math.abs(c.x-d.x)<=165);
    assert.equal(d.x,partnerStart,'the stationary partner was not shoved into place');
  }
});

test('a microphone can be chosen autonomously, reserves one speaker and is confined to its floor', () => {
  for(const upper of [false,true]){
    Game.init({sandbox:true,social:true});const floor=upper?BRIDGE_Y:Game.gy;
    const mic=propOnFloor('microphone',480,floor,.4);tick(1);
    const speaker=socialFighter(380,1,'saul','good',upper);disableAI(speaker);
    speaker.ambientRandom=()=>.2;speaker.socialDecision=0;Game.update(1/60);
    assert.equal(speaker.socialGoal?.kind,'broadcast');
    const rival=socialFighter(600,-1,'jane','passive',upper);disableAI(rival);
    assert.equal(commandSocial(Game,rival,mic,'broadcast'),false,'another person reserved the stand');
    advanceUntil(()=>speaker.state==='social_broadcast',300);
    rival.ambientRandom=()=>.2;rival.socialDecision=0;Game.update(1/60);
    assert.equal(rival.socialGoal?.kind,'listen');advanceUntil(()=>rival.state==='social_listen',300);
    const otherFloor=socialFighter(450,1,'walt','good',!upper);disableAI(otherFloor);
    assert.equal(commandSocial(Game,otherFloor,mic,'listen'),false);
    assert.ok(commandSocial(Game,speaker,mic,'stopBroadcast'));Game.update(1/60);
    assert.equal(mic.speaker,null);assert.notEqual(rival.state,'social_listen');
  }
});

test('walkers steer around an active conversation without moving either speaker', () => {
  for(const dt of [1/30,1/60,1/120]){
    Game.init({sandbox:true,social:true});const a=socialFighter(390,1,'saul'),b=socialFighter(520,-1,'jane');
    disableAI(a,b);a.ambientRandom=b.ambientRandom=()=>.5;assert.ok(commandSocial(Game,a,b,'chat'));
    advanceUntil(()=>a.state==='social_chat',120,dt);a.chatSession.argumentAt=Infinity;a.chatSession.ends=Game.time+5;
    const ax=a.x,bx=b.x,walker=socialFighter(180,1,'walt');walker.socialDecision=100;
    walker.autopilot.update=()=>{walker.ctrl.mx=1;walker.ctrl.run=true;walker.ctrl.noFace=true;};
    let nearest=Infinity;for(let i=0;i<Math.ceil(1.5/dt);i++){Game.update(dt);nearest=Math.min(nearest,Math.abs(walker.x-a.x));}
    assert.ok(nearest>=95,`the walker leaves room at ${dt}: ${nearest}`);
    assert.equal(a.x,ax);assert.equal(b.x,bx);assert.equal(a.state,'social_chat');
  }
});

test('happy and relaxed moods draw the supplied good icon; plant leaves move subtly while the pot stays fixed', () => {
  Game.init({sandbox:true,social:true});const f=socialFighter(440,1,'saul');disableAI(f);
  f.state='social_bath';f.behaviorIconTime=0;Game.render();
  const good=createdImages.find(img=>img.src==='/icons/good.png');assert.ok(good);
  const saved={complete:good.complete,width:good.naturalWidth},ctx=Game.fxLayer.ctx,draw=ctx.drawImage,images=[];
  try{
    good.complete=true;good.naturalWidth=32;ctx.drawImage=(image,...args)=>{images.push(image);return draw.call(ctx,image,...args)};
    Game.render();assert.ok(images.includes(good),'the bather uses the actual good icon');
    images.length=0;f.state='social_sit';f.seatRelaxed=true;f.listeningMic=null;Game.render();
    assert.ok(images.includes(good),'relaxing on a chair uses the same icon');
  }finally{good.complete=saved.complete;good.naturalWidth=saved.width;ctx.drawImage=draw;}
  const plant=propOnFloor('plant',700,Game.gy,.4),g=makeCanvas().getContext('2d');
  const capture=()=>{const calls=[];g.fillRect=(...args)=>calls.push([g.fillStyle,...args]);drawProp(g,plant);return calls;};
  plant.windTime=0;const before=capture();plant.windTime=2;const after=capture();
  assert.notDeepEqual(before,after,'leaf tips sway with time');
  assert.deepEqual(before.filter(p=>p[0]==='#b36942'),after.filter(p=>p[0]==='#b36942'),'the pot itself does not sway');
  const time=plant.windTime;Game.paused=true;Game.update(2);assert.equal(plant.windTime,time);Game.paused=false;
  Game.update(.1);assert.ok(plant.windTime>time);
});

test('chair approaches reserve a seat, choose its front and do not oscillate at common frame rates', () => {
  for(const dt of [1/30,1/60,1/120])for(const upper of [false,true])for(const facing of [-1,1])for(const side of [-1,1]){
    Game.init({sandbox:true,social:true});const floor=upper?BRIDGE_Y:Game.gy;
    const chair=propOnFloor('chair',500,floor,.4);tick(.8,dt);
    if(facing<0)assert.ok(flipProp(Game,chair));
    const f=socialFighter(500+side*330,-side,'saul','passive',upper);disableAI(f);f.ambientRandom=()=>.5;
    const rival=socialFighter(500+side*390,-side,'jane','passive',upper);disableAI(rival);
    assert.ok(commandSocial(Game,f,chair,'seat'));assert.equal(commandSocial(Game,rival,chair,'seat'),false);
    let turns=0,previous=f.dir;
    for(let i=0;i<Math.ceil(6/dt)&&f.state!=='sit_enter';i++){
      Game.update(dt);if(f.dir!==previous){turns++;previous=f.dir;}
    }
    assert.equal(f.state,'sit_enter',`chair approach ${dt}/${upper}/${facing}/${side}`);
    assert.ok(turns<=2,`no meaningless turning: ${turns}, ${dt}/${upper}/${facing}/${side}`);
    assert.equal(f.dir,facing);assert.equal(chair.occupiedBy,f);
  }
});

test('an NPC may reconsider a social trip for a distinctly better new opportunity, but not a player command', () => {
  for(const forced of [false,true]){
    Game.init({sandbox:true,social:true});
    const chair=propOnFloor('chair',545,Game.gy,.4);tick(.8);
    const f=socialFighter(80,1,'saul','good');disableAI(f);f.ambientRandom=()=>.2;
    if(forced)assert.ok(commandSocial(Game,f,chair,'seat'));
    else {f.socialDecision=0;Game.update(1/60);assert.equal(f.socialGoal?.kind,'seat');}
    tick(.4);
    const radio=propOnFloor('radio',350,Game.gy,.4);tick(.4);radio.playing=true;
    const friend=socialFighter(350,1,'walt','good');disableAI(friend);friend.ambientRandom=()=>.2;
    assert.ok(befriend(Game,f,friend));friend.state='social_dance';friend.radioTarget=radio;friend.socialTimer=20;friend.danceAnchor=friend.x;
    let changed=false;
    for(let i=0;i<180&&f.state!=='sit_enter'&&f.state!=='social_dance';i++){
      Game.update(1/60);changed ||= f.socialGoal?.kind==='dance';
    }
    if(forced){assert.equal(changed,false);assert.ok(f.socialGoal?.kind==='seat'||['sit_enter','social_sit'].includes(f.state),'a blocked explicit command is not silently replaced');}
    else assert.ok(changed||f.state==='social_dance',`new group activity can win a careful on-the-move review, state=${f.state}`);
  }
});

test('microphone prefers the right side by default and mirrors when manually flipped', () => {
  for(const dt of [1/30,1/60,1/120])for(const upper of [false,true])for(const facing of [-1,1])for(const side of [-1,1]){
    Game.init({sandbox:true,social:true});const floor=upper?BRIDGE_Y:Game.gy;
    const mic=propOnFloor('microphone',480,floor,.4);tick(.8,dt);if(facing<0)assert.ok(flipProp(Game,mic));
    const f=socialFighter(480+side*130,-side,'saul','passive',upper);disableAI(f);f.ambientRandom=()=>.5;
    assert.ok(commandSocial(Game,f,mic,'broadcast'));
    advanceUntil(()=>f.state==='social_broadcast',Math.ceil(5/dt),dt);
    assert.equal(Math.sign(f.x-mic.x),facing);assert.equal(f.dir,-facing);
  }
});

test('chair swing stays in continuous motion through release on both floors and directions', () => {
  for(const dt of [1/30,1/60,1/120])for(const upper of [false,true])for(const dir of [-1,1]){
    Game.init({sandbox:true});const floor=upper?BRIDGE_Y:Game.gy,ax=dir>0?280:680;
    const f=putOnFloor(fighter(ax,dir,'jane'),upper),victim=putOnFloor(fighter(ax+dir*310,-dir,'walt'),upper);disableAI(f,victim);
    const chair=propOnFloor('chair',ax+dir*50,floor,.4);assert.ok(f.startChairThrow(chair,victim));
    let early=null,late=null,previous=null,maxStep=0;
    while(f.heldProp){
      Game.update(dt);if(f.heldProp&&f.st>=.77&&!early)early={x:chair.x,y:chair.y};
      if(f.heldProp&&f.st>=.90&&!late)late={x:chair.x,y:chair.y};
      if(f.st>=.73&&previous)maxStep=Math.max(maxStep,distance(previous,chair));
      previous={x:chair.x,y:chair.y};
      assert.ok(f.st<2);
    }
    assert.ok(early&&late&&distance(early,late)>3,'no rigid mid-throw pause');
    assert.ok(maxStep<55,`no frame-sized teleport through release: ${maxStep}`);
  }
});

test('a walker between an occupied chair and microphone does not repeatedly reverse in place', () => {
  for(const dt of [1/30,1/60,1/120])for(const upper of [false,true])for(const mirror of [-1,1]){
    Game.init({sandbox:true,social:true});const floor=upper?BRIDGE_Y:Game.gy;
    const mic=propOnFloor('microphone',480+mirror*115,floor,.4),chair=propOnFloor('chair',480-mirror*180,floor,.4);tick(.9,dt);
    const singer=socialFighter(mic.x+mirror*38,-mirror,'saul','passive',upper);
    mic.speaker=singer;singer.state='social_broadcast';singer.micTarget=mic;singer.socialTimer=60;
    const sitter=socialFighter(chair.x,mirror,'jane','passive',upper);
    chair.occupiedBy=sitter;sitter.state='social_sit';sitter.seatProp=chair;sitter.socialTimer=60;sitter.seatRelaxed=false;
    const walker=socialFighter(480,mirror,'walt','passive',upper);
    walker.autopilot.wanderAction='walk';walker.autopilot.wanderDir=mirror;walker.autopilot.wanderT=30;
    walker.socialDecision=100;disableAI(singer,sitter);
    let turns=0,last=walker.dir;const events=[];
    for(let i=0;i<Math.ceil(4/dt);i++){
      Game.update(dt);
      if(walker.dir!==last){turns++;last=walker.dir;events.push([+(i*dt).toFixed(2),+walker.x.toFixed(1),walker.dir,walker.state,walker.autopilot.wanderAction]);}
    }
    assert.ok(turns<=3,`walker turned ${turns} times at ${1/dt} Hz, upper=${upper}, mirror=${mirror}: ${JSON.stringify(events)}`);
  }
});

test('an argument shows the actual evil icon rather than a drawn substitute', () => {
  Game.init({sandbox:true,social:true});
  const f=socialFighter(400,1,'saul','passive');disableAI(f);f.behaviorIconTime=0;f.angerTime=3;
  // Rendering initially requests the icon; then emulate the successful local load.
  Game.render();const image=createdImages.find(i=>i.src==='/icons/evil.png');
  assert.ok(image,'the evil icon is requested for an argument');
  image.complete=true;image.naturalWidth=100;const ctx=Game.fxLayer.ctx,old=ctx.drawImage,seen=[];
  try{ctx.drawImage=(img,...args)=>{seen.push(img);return old.call(ctx,img,...args)};Game.render();}
  finally{ctx.drawImage=old;image.complete=false;image.naturalWidth=0;}
  assert.ok(seen.includes(image),'the displayed angry icon is the same evil.png');
});

test('a shoved participant can recover and shove back before the argument becomes a fight', () => {
  for(const dt of [1/30,1/60,1/120])for(const upper of [false,true])for(const dir of [-1,1]){
    Game.init({sandbox:true,social:true});
    const a=socialFighter(470,dir,'saul','passive',upper),b=socialFighter(470+dir*96,-dir,'jane','passive',upper);
    disableAI(a,b);a.ambientRandom=()=>.7;b.ambientRandom=()=>.1;
    a.socialGoal={kind:'scuffle',target:b,shoves:2,remaining:13};
    b.socialGoal={kind:'argument_wait',target:a,remaining:13};a.shoveCD=b.shoveCD=0;
    let sawInitial=false,sawCounter=false,landed=false;
    for(let i=0;i<Math.ceil(8/dt);i++){
      Game.update(dt);
      sawInitial ||= b.state==='push_stagger';
      sawCounter ||= b.state==='shove';
      landed ||= sawCounter&&a.state==='push_stagger';
      if(landed)break;
    }
    assert.ok(sawInitial&&sawCounter&&landed,`both directions shove in argument, dt=${dt}, upper=${upper}, dir=${dir}`);
    assert.equal(a.combatTarget,null);assert.equal(b.combatTarget,null);
  }
});

test('a newly hostile overlapping pair keeps its sides so the opening punch can connect', () => {
  for(const dt of [1/30,1/60,1/120])for(const upper of [false,true])for(const dir of [-1,1])for(const reverse of [false,true]){
    Game.init({sandbox:true,social:true});
    let a,b;
    if(reverse){b=socialFighter(480+dir*2,-dir,'jane','passive',upper);a=socialFighter(480,dir,'walt','passive',upper);}
    else{a=socialFighter(480,dir,'walt','passive',upper);b=socialFighter(480+dir*2,-dir,'jane','passive',upper);}
    a.autopilot.update=()=>{};b.autopilot.update=()=>{b.ctrl.mx=-dir;b.ctrl.run=false;b.ctrl.noFace=true;};
    b.vx=-dir*230;assert.ok(commandSocial(Game,a,b,'attack'));assert.ok(a.startAttack(0));
    for(let i=0;i<Math.ceil(.35/dt);i++)Game.update(dt);
    assert.ok((b.x-a.x)*dir>0,`the combatants keep the sides they had when combat began at ${dt}/${upper}/${dir}/${reverse}`);
    assert.ok(b.hp<100,`the first punch connects at ${dt}/${upper}/${dir}/${reverse}`);
  }
});

test('a coarse simulation step crossing the entire active strike window still registers a hit', () => {
  for(const upper of [false,true])for(const dir of [-1,1]){
    Game.init({sandbox:true,social:true});
    const a=socialFighter(400,dir,'walt','passive',upper),b=socialFighter(400+dir*90,-dir,'jane','passive',upper);
    disableAI(a,b);assert.ok(commandSocial(Game,a,b,'attack'));assert.ok(a.startAttack(0));
    Game.update(.25);
    assert.ok(b.hp<100,`contact window is swept even on a delayed frame, ${upper}/${dir}`);
  }
});

test('small and large weapons occupy independent hip and back slots and can be switched or dropped separately', () => {
  for(const upper of [false,true])for(const dir of [-1,1]){
    Game.init({sandbox:true,social:true});const floor=upper?BRIDGE_Y:Game.gy;
    const bat=propOnFloor('bat',400,floor,.3),gun=propOnFloor('pistol',500,floor,.3),spare=propOnFloor('pistol',570,floor,.3);
    const f=socialFighter(450,dir,'walt','passive',upper);disableAI(f);
    assert.ok(grabCarried(Game,f,bat));assert.ok(grabCarried(Game,f,gun));
    assert.equal(f.weaponSlots.back,bat);assert.equal(f.weaponSlots.holster,gun);assert.equal(f.carriedProp,gun);
    assert.equal(canCarry(f,spare),false,'one pistol per holster');
    tick(.3);assert.equal(bat.holder,f);assert.equal(gun.holder,f);
    assert.ok(stowsCarriedWeapon(f,bat));assert.ok(stowsCarriedWeapon(f,gun));
    assert.ok(Math.abs(gun.y-f.rig.pel.y)<24,'the small weapon is stowed by the hip');
    assert.ok(Math.abs(bat.y-f.rig.sh.y)<100,'the larger item is stowed on the back');
    assert.ok(commandSocial(Game,f,bat,'equip'));assert.equal(f.carriedProp,bat);
    assert.ok(commandSocial(Game,f,gun,'drop'));assert.equal(gun.holder,null);assert.equal(bat.holder,f);
    assert.equal(f.carriedProp,bat);assert.equal(f.weaponSlots.holster,null);
    assert.ok(removeProp(Game,bat));assert.equal(f.carriedProp,null);assert.equal(f.weaponSlots.back,null);
  }
});

test('the knife and pan cannot be spawned on either floor', () => {
  for(const upper of [false,true]){
    Game.init({sandbox:true,social:true});const floor=upper?BRIDGE_Y:Game.gy;
    assert.equal(Game.spawnPropAt(400,floor-20,'knife'),null);
    assert.equal(Game.spawnPropAt(400,floor-20,'pan'),null);
    assert.equal(Game.props.length,0);
  }
});

test('pistol draws from the hip, uses both anatomical arms, and is painted behind the gripping hands', () => {
  for(const dt of [1/30,1/60,1/120])for(const upper of [false,true])for(const dir of [-1,1]){
    Game.init({sandbox:true,social:true});const floor=upper?BRIDGE_Y:Game.gy;
    const gun=propOnFloor('pistol',400,floor,.4),a=socialFighter(400,dir,'walt','passive',upper),b=socialFighter(400+dir*320,-dir,'jane','passive',upper);
    disableAI(a,b);assert.ok(grabCarried(Game,a,gun));const start={x:gun.x,y:gun.y};
    assert.ok(commandSocial(Game,a,b,'attack'));a.gunAimZone='torso';
    let maxStep=0,previous={...start},maxAimStep=0,previousAim=0;
    for(let i=0;i<Math.ceil(.9/dt);i++){
      Game.update(dt);maxStep=Math.max(maxStep,distance(previous,gun));previous={x:gun.x,y:gun.y};
      maxAimStep=Math.max(maxAimStep,Math.abs(a.gunAim-previousAim));previousAim=a.gunAim;
    }
    assert.ok(a.gunDraw>.99);assert.ok(distance(start,gun)>45,'the gun travels from the hip to the raised hands');
    assert.ok(maxStep<30,`the draw has no large teleport (${maxStep})`);
    assert.ok(maxAimStep<=2.6*dt+1e-6);assert.ok(a.gunAim>=-.56&&a.gunAim<=.48);
    assert.ok(distance(a.rig.wN,a.rig.wF)<18,'the second hand supports the shooting hand');
    for(const side of ['N','F']){
      assert.ok(Math.abs(distance(a.rig.sh,a.rig['e'+side])-35.5)<.15,'upper arm length remains anatomical');
      assert.ok(Math.abs(distance(a.rig['e'+side],a.rig['w'+side])-31)<.15,'forearm length remains anatomical');
    }
    const ctx=Game.ctx,old=ctx.drawImage,draws=[],before=Game.frontLayer.ctx.stats.clip;
    try{ctx.drawImage=(image,...args)=>{draws.push(image);return old.call(ctx,image,...args)};Game.render();}
    finally{ctx.drawImage=old;}
    assert.ok(draws.lastIndexOf(Game.batLayer.canvas)<draws.lastIndexOf(Game.frontLayer.canvas),'gun is behind the foreground hand');
    assert.ok(Game.frontLayer.ctx.stats.clip>before,'the real supporting hand is also repainted over the grip');
  }
});

test('the pistol fires a fast projectile, has cooldown, ejects a casing and reloads its magazine', () => {
  for(const dt of [1/30,1/60,1/120])for(const dir of [-1,1]){
    Game.init({sandbox:true,social:true});
    const gun=propOnFloor('pistol',400,Game.gy,.4),a=socialFighter(400,dir,'walt'),b=socialFighter(400+dir*320,-dir,'jane');
    disableAI(a,b);assert.ok(grabCarried(Game,a,gun));assert.ok(commandSocial(Game,a,b,'attack'));a.gunAimZone='torso';tick(.8,dt);
    assert.ok(a.startPistolShot(b));advanceUntil(()=>gun.ammo===7,Math.ceil(.3/dt),dt);
    assert.ok(Game.bullets.length>0);assert.ok(Game.muzzleFlashes.length>0);assert.ok(Game.shells.length>0);
    assert.ok(Math.hypot(Game.bullets[0].vx,Game.bullets[0].vy)>4000);
    assert.ok(a.gunCD>0);advanceUntil(()=>a.state==='idle',Math.ceil(.5/dt),dt);
    assert.equal(a.startPistolShot(b),false,'cooldown blocks an immediate second shot');
    advanceUntil(()=>b.hp<100,Math.ceil(.5/dt),dt);
    gun.ammo=0;assert.ok(a.startPistolReload());tick(.8,dt);assert.equal(gun.ammo,0,'magazine is not filled at the beginning of reload');
    advanceUntil(()=>a.state==='idle',Math.ceil(1/dt),dt);assert.equal(gun.ammo,gun.magazineSize);
    tick(.2,dt);assert.equal(Game.muzzleFlashes.length,0,'flash is extremely brief');
  }
});

test('bullet zones create separate skin-attached entry and exit wounds and distinct injuries', () => {
  for(const upper of [false,true])for(const dir of [-1,1]){
    for(const [zone,chance] of [['leg',.99],['leg',.1],['torso',.5],['head',.99],['head',.1]]){
      Game.init({sandbox:true,social:true});
      const a=socialFighter(400,dir,'walt','evil',upper),b=socialFighter(400+dir*180,-dir,'jane','passive',upper);
      disableAI(a,b);b.ambientRandom=()=>chance;Game.fx.bloodField.random=()=>.2;
      const R=b.rig,p=zone==='head'?{x:R.head.x-dir*7,y:R.head.y-8,part:'head'}:
        zone==='leg'?{x:R.kN.x-dir*5,y:(R.kN.y+R.aN.y)/2,part:'sN'}:
        {x:R.sh.x-dir*9,y:(R.sh.y+R.pel.y)/2,part:'torso'};
      p.dir=dir;p.exit={x:p.x+dir*18,y:p.y,zone,side:'N',part:p.part};
      const speed=b.speedMul();assert.ok(b.receiveBullet(a,zone,'N',p));
      assert.ok(b.hp<100);assert.deepEqual(b.bulletWounds.map(w=>w.kind),['entry','exit']);
      assert.ok(b.bulletWounds.every(w=>w.seg===(zone==='leg'?'sN':zone)));
      assert.ok(distance(surfacePoint(b.rig,b.bulletWounds[0]),surfacePoint(b.rig,b.bulletWounds[1]))>4,
        'entry and exit are separate points on the struck skin');
      assert.ok(Game.fx.bl.length>0,'the actual impact sprays blood');
      assert.equal(b.headDestroyed,false);assert.equal(b.gorePieces,null);
      if(zone==='leg'){
        assert.ok(b.legInjuryTime>10);assert.ok(b.speedMul()<speed*.7);
        assert.equal(b.bulletReaction,chance>.5?'turn':'fall');
      }else if(zone==='torso')assert.equal(b.bulletReaction,'fold');
      else if(chance>.5)assert.ok(b.hp>0&&b.hp<20,'head survival is rare and leaves low health');
      else assert.equal(b.hp,0,'most head hits are fatal');
      tick(3);assert.equal(b.bulletWounds.length,2);
      assert.ok(Game.fx.bloodField.cells.size>0,'drops have collected on the correct floor');
    }
  }
});

test('autonomous pistol users aim, fire repeatedly and reload rather than using invisible punches', () => {
  for(const dt of [1/30,1/60,1/120])for(const upper of [false,true])for(const dir of [-1,1]){
    Game.init({sandbox:true,social:true});const floor=upper?BRIDGE_Y:Game.gy;
    const gun=propOnFloor('pistol',500,floor,.4),a=socialFighter(500,dir,'walt','passive',upper),b=socialFighter(500+dir*300,-dir,'jane','passive',upper);
    b.autopilot.update=()=>{};let hits=0;b.receiveBullet=()=>{hits++;return true;};
    assert.ok(grabCarried(Game,a,gun));assert.ok(commandSocial(Game,a,b,'attack'));
    let shots=0,reloads=0,wasFire=false,wasReload=false;
    for(let i=0;i<Math.ceil(10/dt);i++){
      Game.update(dt);
      if(a.state==='pistol_fire'&&!wasFire)shots++;
      if(a.state==='pistol_reload'&&!wasReload)reloads++;
      wasFire=a.state==='pistol_fire';wasReload=a.state==='pistol_reload';
    }
    assert.ok(shots>=8,`shots=${shots}, reloads=${reloads}, hits=${hits}, ammo=${gun.ammo}, state=${a.state}, draw=${a.gunDraw}, aim=${a.gunAim} at ${dt}/${upper}/${dir}`);
    assert.ok(reloads>=1,'an empty magazine causes an animated reload');
    assert.ok(hits>=3,`real projectiles should reach the opponent, hits=${hits}`);
  }
});

test('swept bullets hit the nearest anatomical zone without tunneling and cannot cross the bridge', () => {
  for(const dt of [1/30,1/60,1/120])for(const upper of [false,true])for(const dir of [-1,1])for(const zone of ['head','torso','leg']){
    Game.init({sandbox:true,social:true});
    const a=socialFighter(500-dir*250,dir,'walt','evil',upper),near=socialFighter(500,-dir,'jane','passive',upper),far=socialFighter(500+dir*90,-dir,'saul','passive',upper);
    disableAI(a,near,far);let got=null;near.receiveBullet=(_a,z,s)=>{got={zone:z,side:s};return true;};far.receiveBullet=()=>assert.fail('the projectile went through the closer fighter');
    const R=near.rig,point=zone==='head'?{x:R.head.x,y:R.head.y-6}:zone==='torso'?{x:R.sh.x,y:(R.sh.y+R.pel.y)/2}:{x:R.kN.x,y:(R.kN.y+R.aN.y)/2};
    assert.equal(bulletZone(near,point.x,point.y)?.zone,zone,`test point is on the ${zone}`);
    Game.bullets.push({x:point.x-dir*250,y:point.y,px:0,py:0,vx:dir*4200,vy:0,age:0,owner:a,floor:a.gy});
    for(let i=0;i<Math.ceil(.12/dt)&&!got;i++)updateFirearms(Game,dt,BRIDGE_Y,WORLD_TOP);
    assert.equal(got?.zone,zone,`swept hit ${zone}, ${dt}/${upper}/${dir}`);
  }
  Game.init({sandbox:true,social:true});
  const a=socialFighter(400,1,'walt','evil',false),b=socialFighter(500,-1,'jane','passive',true);
  disableAI(a,b);let hit=false;b.receiveBullet=()=>{hit=true;return true;};
  Game.bullets.push({x:400,y:BRIDGE_Y+100,px:0,py:0,vx:1400,vy:-4200,age:0,owner:a,floor:a.gy});
  updateFirearms(Game,.1,BRIDGE_Y,WORLD_TOP);
  assert.equal(hit,false);assert.equal(Game.bullets.length,0,'the bridge stops the shot between floors');
});

test('both weapon slots clean up on knockout, ragdoll and removal of their owner', () => {
  for(const upper of [false,true])for(const dir of [-1,1])for(const mode of ['ragdoll','knockout','removed']){
    Game.init({sandbox:true,social:true});const floor=upper?BRIDGE_Y:Game.gy;
    const bat=propOnFloor('bat',430,floor,.3),pistol=propOnFloor('pistol',500,floor,.3);
    const f=socialFighter(460,dir,'jane','passive',upper),att=socialFighter(460-dir*220,dir,'walt','passive',upper);
    disableAI(f,att);assert.ok(grabCarried(Game,f,bat));assert.ok(grabCarried(Game,f,pistol));
    if(mode==='ragdoll')f.toRagdoll(dir*100,100);
    else if(mode==='knockout'){f.ambientRandom=()=>0;assert.ok(f.receiveBullet(att,'head','N',f.rig.head));}
    else {Game.fighters=Game.fighters.filter(o=>o!==f);Game.update(1/60);}
    assert.equal(bat.holder,null,`the back item detaches on ${mode}`);
    assert.equal(pistol.holder,null,`the hip item detaches on ${mode}`);
    assert.equal(f.carriedProp,null);assert.equal(f.weaponSlots.back,null);assert.equal(f.weaponSlots.holster,null);
    tick(.3);assert.ok(Number.isFinite(bat.x)&&Number.isFinite(pistol.x));
  }
});

test('interrupting a shot or reload cannot fire or refill a dropped or removed pistol', () => {
  for(const phase of ['shot','reload'])for(const mode of ['drop','remove','ragdoll']){
    Game.init({sandbox:true,social:true});
    const bat=propOnFloor('bat',430,Game.gy,.3),gun=propOnFloor('pistol',500,Game.gy,.3);
    const a=socialFighter(460,1,'walt'),b=socialFighter(780,-1,'jane');disableAI(a,b);
    assert.ok(grabCarried(Game,a,bat));assert.ok(grabCarried(Game,a,gun));assert.ok(commandSocial(Game,a,b,'attack'));
    tick(.7);if(phase==='shot')assert.ok(a.startPistolShot(b));
    else {gun.ammo=0;assert.ok(a.startPistolReload());}
    const ammo=gun.ammo;
    Game.update(1/60);
    assert.equal(equipCarried(a,bat),false,'switching cannot bypass an animation already in progress');
    if(mode==='drop')assert.ok(dropCarried(a,gun));
    else if(mode==='remove')assert.ok(removeProp(Game,gun));
    else a.toRagdoll(70,100);
    tick(2);
    assert.equal(gun.ammo,ammo,`${phase} ${mode} cannot consume or refill ammunition after interruption`);
    assert.equal(Game.bullets.length,0);assert.equal(Game.muzzleFlashes.length,0);assert.equal(b.hp,100);
    assert.notEqual(a.state,'pistol_fire');assert.notEqual(a.state,'pistol_reload');
  }
  Game.init({sandbox:true,social:true});
  const bat=propOnFloor('bat',430,Game.gy,.3),gun=propOnFloor('pistol',500,Game.gy,.3);
  const a=socialFighter(460,1,'walt'),b=socialFighter(780,-1,'jane');disableAI(a,b);
  assert.ok(grabCarried(Game,a,bat));assert.ok(grabCarried(Game,a,gun));assert.ok(commandSocial(Game,a,b,'attack'));tick(.7);
  assert.ok(a.startPistolShot(b));assert.ok(removeProp(Game,bat));
  assert.equal(a.state,'pistol_fire','removing an inactive weapon cannot interrupt the active one');
  advanceUntil(()=>gun.ammo===7,30);
});

test('a peaceful armed character can use a microphone with both weapons safely stowed', () => {
  for(const upper of [false,true])for(const facing of [-1,1]){
    Game.init({sandbox:true,social:true});const floor=upper?BRIDGE_Y:Game.gy;
    const mic=propOnFloor('microphone',540,floor,.3),bat=propOnFloor('bat',350,floor,.3),gun=propOnFloor('pistol',390,floor,.3);
    tick(.9);if(facing<0)assert.ok(flipProp(Game,mic));
    const f=socialFighter(370,1,'saul','passive',upper);disableAI(f);f.ambientRandom=()=>.5;
    assert.ok(grabCarried(Game,f,bat));assert.ok(grabCarried(Game,f,gun));
    assert.ok(commandSocial(Game,f,mic,'broadcast'));
    advanceUntil(()=>f.state==='social_broadcast',300);
    assert.equal(bat.holder,f);assert.equal(gun.holder,f);
    assert.ok(stowsCarriedWeapon(f,bat));assert.ok(stowsCarriedWeapon(f,gun));
    assert.equal(Math.sign(f.x-mic.x),facing);
    tick(1);assert.ok(Game.socialSpeech.some(p=>p.text==='Blah'));
  }
});

test('arguments without a reply still progress and a missing participant clears a queued reply', () => {
  for(const dt of [1/30,1/60,1/120])for(const dir of [-1,1]){
    Game.init({sandbox:true,social:true});
    const a=socialFighter(470,dir,'saul'),b=socialFighter(470+dir*96,-dir,'jane');disableAI(a,b);
    a.ambientRandom=()=>.7;b.ambientRandom=()=>.99;
    a.socialGoal={kind:'scuffle',target:b,shoves:2,remaining:13};b.socialGoal={kind:'argument_wait',target:a,remaining:13};
    a.shoveCD=b.shoveCD=0;let initial=false,counter=false;
    for(let i=0;i<Math.ceil(12/dt);i++){
      Game.update(dt);initial ||= b.state==='push_stagger';counter ||= b.state==='shove';
      if(a.combatTarget===b)break;
    }
    assert.ok(initial,'the first shove connects');assert.equal(counter,false,'reply is not inevitable');
    assert.equal(a.combatTarget,b,'the bounded argument can become a fight');

    Game.init({sandbox:true,social:true});
    const x=socialFighter(470,dir,'saul'),y=socialFighter(470+dir*96,-dir,'jane');disableAI(x,y);
    x.socialGoal={kind:'scuffle',target:y,shoves:1,remaining:13};y.socialGoal={kind:'argument_wait',target:x,remaining:13,counterQueued:true};
    Game.fighters=Game.fighters.filter(f=>f!==x);Game.update(dt);
    assert.equal(y.socialGoal,null,'removal cancels the reply instead of leaving a stuck goal');
  }
});

test('an airborne bullet victim falls from the actual hit height while wounded', () => {
  for(const upper of [false,true])for(const dir of [-1,1]){
    Game.init({sandbox:true,social:true});
    const a=socialFighter(350,dir,'walt','evil',upper),b=socialFighter(350+dir*200,-dir,'jane','passive',upper);disableAI(a,b);
    b.state='air';b.y=95;b.vy=-60;b.buildRig(0);b.ambientRandom=()=>.99;
    const pelvis={...b.rig.pel};assert.ok(b.receiveBullet(a,'torso','N',pelvis));
    assert.equal(b.state,'ragdoll','airborne hits must fall rather than snap to a standing stagger');
    assert.ok(distance(b.rag.p.pel,pelvis)<4,'the ragdoll starts at the actual impact location');
    assert.equal(b.bulletWounds.length,2);assert.ok(Game.fx.bl.length>0);
    tick(3);assert.ok(Game.fx.bloodField.cells.size>0);
  }
});

test('projectile knockback follows the shot direction even if the shooter has since turned', () => {
  for(const dir of [-1,1]){
    Game.init({sandbox:true,social:true});
    const a=socialFighter(480-dir*250,dir,'walt','evil'),b=socialFighter(480,-dir,'jane');disableAI(a,b);
    const R=b.rig,point={x:R.sh.x,y:(R.sh.y+R.pel.y)/2};
    Game.bullets.push({x:point.x-dir*250,y:point.y,px:0,py:0,vx:dir*4200,vy:0,age:0,owner:a,floor:a.gy});
    a.dir=-dir;updateFirearms(Game,.1,BRIDGE_Y,WORLD_TOP);
    assert.ok(b.hp<100);assert.equal(b.staggerDir,dir,'impact is driven along the projectile, not the shooter’s current facing');
  }
});

test('a high fall after a bullet causes its own injury and later independent hits still work', () => {
  for(const fatalFall of [false,true]){
    Game.init({sandbox:true,social:true});
    const a=socialFighter(300,1,'walt','evil'),b=socialFighter(600,-1,'jane');disableAI(a,b);
    b.y=410;b.fallPeak=410;b.vy=-400;b.state='air';b.buildRig(0);b.ambientRandom=()=>.99;
    if(fatalFall)b.hp=40;
    const wounds=JSON.stringify(b.wounds);assert.ok(b.receiveBullet(a,'torso','N',b.rig.pel));
    assert.equal(b.bulletWounds.length,2);assert.ok(b.fallDamage?.severe);tick(6);
    assert.equal(b.hp===0,fatalFall,'the fall damage can still kill');
    assert.notEqual(JSON.stringify(b.wounds),wounds,'the separate fall causes ordinary impact injuries');
    assert.ok(Game.fx.bloodField.cells.size>0,'the bullet bleeds during the fall');
    if(!fatalFall){
      const afterFall=JSON.stringify(b.wounds);
      a.startAttack(0);b.takeHit(a,a.atk);
      assert.notEqual(JSON.stringify(b.wounds),afterFall,'a later punch still produces its own marks');
      assert.ok(Game.fx.bl.length>0,'a later punch still produces its own blood');
    }
  }
});

test('mouse and touch can target overlapping carried hip and back weapons independently', () => {
  const listeners=new Map(),saved={add:gameCanvas.addEventListener,remove:gameCanvas.removeEventListener,
    rect:gameCanvas.getBoundingClientRect,capture:gameCanvas.setPointerCapture,classes:gameCanvas.classList,
    timeout:globalThis.setTimeout,clear:globalThis.clearTimeout,cancel:globalThis.cancelAnimationFrame,
    removeWindow:globalThis.removeEventListener};
  let scheduled=null,sequence=0,menu=null,api;
  gameCanvas.addEventListener=(type,fn)=>listeners.set(type,fn);
  gameCanvas.removeEventListener=(type,fn)=>{if(listeners.get(type)===fn)listeners.delete(type)};
  gameCanvas.getBoundingClientRect=()=>({left:0,top:0,width:960,height:540});
  gameCanvas.setPointerCapture=()=>{};gameCanvas.classList={add(){},remove(){}};
  globalThis.cancelAnimationFrame=()=>{};globalThis.removeEventListener=()=>{};
  globalThis.setTimeout=(fn,ms)=>{assert.ok([140,450].includes(ms));scheduled={id:++sequence,fn,ms};return sequence};
  globalThis.clearTimeout=id=>{if(scheduled?.id===id)scheduled=null};
  const hold=()=>{assert.ok(scheduled);const timer=scheduled;scheduled=null;timer.fn()};
  const point=(x,y)=>({x:((x-Game.camera.x)*Game.camera.zoom+Game.W/2)/Game.W*960,
                       y:(y-Game.camera.y)*Game.camera.zoom+270});
  const send=(type,where,pointerType,button=0)=>listeners.get(type)?.({button,pointerType,pointerId:1,
    clientX:where.x,clientY:where.y,preventDefault(){}});
  try{
    api=startGame(value=>{menu=value});
    for(const pointerType of ['mouse','touch'])for(const upper of [false,true])for(const dir of [-1,1]){
      api.clearAll();Game.camera.y=Game.camera.targetY=upper?BRIDGE_Y-180:270;
      const floor=upper?BRIDGE_Y:Game.gy;
      // Spawn the large weapon last so its bounding box is normally on top.
      const gun=propOnFloor('pistol',430,floor,.3),bat=propOnFloor('bat',510,floor,.3);
      const f=socialFighter(470,dir,'walt','passive',upper);disableAI(f);
      assert.ok(grabCarried(Game,f,gun));assert.ok(grabCarried(Game,f,bat));positionCarried(f);
      // Their moving silhouettes can overlap at the waist during a real walk.
      gun.x=bat.x;gun.y=bat.y+12;
      const from=point(f.rig.head.x,f.rig.head.y),to=point(gun.x,gun.y),box=propBounds(bat);
      assert.ok(gun.x>=box.left&&gun.x<=box.right&&gun.y>=box.top&&gun.y<=box.bottom,'the carried bounding boxes overlap');
      send('pointerdown',from,pointerType);hold();send('pointermove',to,pointerType);
      assert.equal(Game.socialLink?.target?.kind,'pistol','the item closest to the pointer, not the last-spawned item, is selected');
      send('pointerup',to,pointerType);assert.ok(menu.actions.some(a=>a.key==='equip'));
      assert.ok(api.socialCommand('equip'));assert.equal(f.carriedProp,gun);
      positionCarried(f);const back=point(bat.x,bat.y);
      if(pointerType==='touch'){send('pointerdown',back,pointerType);hold();send('pointerup',back,pointerType);}
      else {send('pointerdown',back,pointerType,2);send('pointerup',back,pointerType,2);}
      assert.equal(Game.objectMenu,bat);assert.ok(menu.actions.some(a=>a.key==='drop'));
      assert.ok(api.socialCommand('drop'));assert.equal(bat.holder,null);assert.equal(gun.holder,f);
    }
  }finally{
    api?.destroy();gameCanvas.addEventListener=saved.add;gameCanvas.removeEventListener=saved.remove;
    gameCanvas.getBoundingClientRect=saved.rect;gameCanvas.setPointerCapture=saved.capture;gameCanvas.classList=saved.classes;
    globalThis.setTimeout=saved.timeout;globalThis.clearTimeout=saved.clear;globalThis.cancelAnimationFrame=saved.cancel;
    globalThis.removeEventListener=saved.removeWindow;
  }
});

test('the two-handed pistol aim actually reaches each intended body zone at ordinary ranges', () => {
  for(const upper of [false,true])for(const dir of [-1,1])for(const distance of [210,320,500])for(const zone of ['head','torso','leg']){
    Game.init({sandbox:true,social:true});const x=dir>0?180:780,floor=upper?BRIDGE_Y:Game.gy;
    const gun=propOnFloor('pistol',x,floor,.4),a=socialFighter(x,dir,'walt','passive',upper),b=socialFighter(x+dir*distance,-dir,'jane','passive',upper);
    disableAI(a,b);assert.ok(grabCarried(Game,a,gun));assert.ok(commandSocial(Game,a,b,'attack'));a.gunAimZone=zone;
    let got=null;b.receiveBullet=(_a,z)=>{got=z;return true};tick(1);
    assert.ok(a.startPistolShot(b));for(let i=0;i<30&&!got;i++)Game.update(1/60);
    assert.equal(got,zone,`target ${zone} at range ${distance}, dir ${dir}, upper ${upper}`);
  }
});

test('projectiles respect allies and arena boundaries without a lingering bullet', () => {
  for(const upper of [false,true])for(const dir of [-1,1]){
    Game.init({sandbox:true,social:true});
    const a=socialFighter(500-dir*250,dir,'walt','passive',upper),friend=socialFighter(500,-dir,'saul','good',upper),enemy=socialFighter(500+dir*120,-dir,'jane','evil',upper);
    disableAI(a,friend,enemy);assert.ok(befriend(Game,a,friend));let hit=false;
    friend.receiveBullet=()=>assert.fail('a friend must not be harmed');enemy.receiveBullet=()=>{hit=true;return true};
    const y=(friend.rig.sh.y+friend.rig.pel.y)/2;
    Game.bullets.push({x:friend.x-dir*180,y,px:0,py:0,vx:dir*4200,vy:0,age:0,owner:a,floor:a.gy});
    updateFirearms(Game,.12,BRIDGE_Y,WORLD_TOP);assert.equal(hit,true);assert.equal(Game.bullets.length,0);
    const wall=dir>0?Game.W-45:45;
    Game.bullets.push({x:wall,y,px:0,py:0,vx:dir*4200,vy:0,age:0,owner:a,floor:a.gy});
    updateFirearms(Game,.02,BRIDGE_Y,WORLD_TOP);assert.equal(Game.bullets.length,0,'arena wall stops the shot');
  }
});

test('a fatal shot retains its own direction after the shooter turns', () => {
  for(const dir of [-1,1]){
    Game.init({sandbox:true,social:true});
    const a=socialFighter(480-dir*220,dir,'walt','evil'),b=socialFighter(480,-dir,'jane');disableAI(a,b);b.ambientRandom=()=>0;
    const head=b.rig.head;
    Game.bullets.push({x:head.x-dir*200,y:head.y-6,px:0,py:0,vx:dir*4200,vy:0,age:0,owner:a,floor:a.gy});
    a.dir=-dir;updateFirearms(Game,.1,BRIDGE_Y,WORLD_TOP);
    assert.equal(b.hp,0);assert.equal(b.state,'ragdoll');
    assert.ok((b.rag.p.pel.x-b.rag.p.pel.px)*dir>0,'the fatal impulse follows the projectile');
    assert.ok(Game.fx.bl.length>0,'the fatal impact produces blood');
  }
});

function assertHumanArms(rig, context) {
  for (const side of ['N', 'F']) {
    const shoulder=rig.sh, elbow=rig[`e${side}`], wrist=rig[`w${side}`];
    assert.ok(Math.abs(distance(shoulder,elbow)-35.5)<.02, `${context}/${side}: upper arm length`);
    assert.ok(Math.abs(distance(elbow,wrist)-31)<.02, `${context}/${side}: forearm length`);
  }
}

test('chair relaxation and boombox pickup keep anatomical arm lengths and a stable elbow at common frame rates', () => {
  for(const dt of [1/30,1/60,1/120])for(const upper of [false,true])for(const dir of [-1,1]){
    const floor=upper?BRIDGE_Y:Game.gy;
    Game.init({sandbox:true,social:true});
    const chair=propOnFloor('chair',480,floor,.4);tick(.8,dt);chair.facing=dir;chair.manualFacing=true;
    const f=socialFighter(480-dir*65,dir,'saul','passive',upper);disableAI(f);f.ambientRandom=()=>.1;
    assert.ok(commandSocial(Game,f,chair,'seat'));
    advanceUntil(()=>f.state==='social_sit',Math.ceil(4/dt),dt);
    assert.ok(f.seatRelaxed);f.socialTimer=10;
    let previous=null;
    for(let i=0;i<Math.ceil(2.5/dt);i++){
      Game.update(dt);
      if(f.st<=1)continue;
      const r=f.rig;assertHumanArms(r,`seat ${dt}/${upper}/${dir}/${f.st}`);
      for(const side of ['N','F']){
        const e=r[`e${side}`],w=r[`w${side}`],sx=r.sh.x,sy=r.sh.y;
        const cross=((w.x-sx)*(e.y-sy)-(w.y-sy)*(e.x-sx))*dir;
        assert.ok(cross>0,`seat elbow bend remains consistent ${side}/${dt}/${upper}/${dir}`);
        if(previous)assert.ok(distance(e,previous[side])<18,`seat elbow does not flip ${side}/${dt}/${upper}/${dir}, time=${f.st}, step=${distance(e,previous[side])}`);
      }
      previous={N:{...r.eN},F:{...r.eF}};
    }
    f.socialTimer=.001;advanceUntil(()=>f.state==='sit_exit',Math.ceil(1/dt),dt);
    while(f.state==='sit_exit'&&f.st<.4){Game.update(dt);if(f.state==='sit_exit')assertHumanArms(f.rig,'standing up');}

    Game.init({sandbox:true,social:true});
    const radio=propOnFloor('radio',480,floor,.4);tick(.8,dt);
    const carrier=socialFighter(480-dir*65,dir,'saul','passive',upper);disableAI(carrier);
    assert.ok(commandSocial(Game,carrier,radio,'pickup'));
    advanceUntil(()=>carrier.state==='prop_pickup',Math.ceil(4/dt),dt);
    previous=null;
    while(carrier.state==='prop_pickup'){
      Game.update(dt);if(carrier.state!=='prop_pickup')break;
      const r=carrier.rig;assertHumanArms(r,`radio ${dt}/${upper}/${dir}/${carrier.st}`);
      for(const side of ['N','F']){
        const e=r[`e${side}`],w=r[`w${side}`],sx=r.sh.x,sy=r.sh.y;
        const cross=((w.x-sx)*(e.y-sy)-(w.y-sy)*(e.x-sx))*dir;
        assert.ok(cross>0,`radio elbow bend remains consistent ${side}/${dt}/${upper}/${dir}`);
        if(previous)assert.ok(distance(e,previous[side])<23,`radio elbow does not flip ${side}/${dt}/${upper}/${dir}, time=${carrier.st}, step=${distance(e,previous[side])}`);
      }
      previous={N:{...r.eN},F:{...r.eF}};
    }
    assert.equal(carrier.carriedProp,radio);tick(.4,dt);assertHumanArms(carrier.rig,'carried radio');
    assert.ok(Math.abs(radio.x-(carrier.rig.sh.x-dir*(radio.w/2+4)))<2);
    assert.ok(Math.abs(radio.y+radio.h/2-carrier.rig.sh.y-2)<2);
    assert.ok(Math.abs(carrier.rig.wN.x-radio.x)<radio.w/2,'the hand contacts the radio');
    for(let st=0;st<.9;st+=dt){
      carrier.state='radio_use';carrier.radioTarget=radio;carrier.st=st;carrier.buildRig(0);
      assertHumanArms(carrier.rig,'radio controls');
    }
  }
});

test('most motivated witnesses calmly stand clear, remember their decision, and ignore the aggressor', () => {
  let helped=0,cleared=0;
  for(let i=0;i<100;i++){
    Game.init({sandbox:true,social:true});
    const a=socialFighter(300,1,'walt','evil'),v=socialFighter(430,-1,'jane');
    const w=socialFighter(540,-1,'saul','good');disableAI(a,v,w);
    assert.ok(befriend(Game,w,v));w.ambientRandom=()=> (i+.5)/100;
    noticeSocialHit(Game,v,a);
    const m=w.socialMemory.get(a);assert.ok(m.affinity<0&&m.ignoreUntil>Game.time);
    if(w.combatTarget===a){helped++;assert.equal(m.witnessResponse,'help');}
    else{
      cleared++;assert.equal(w.socialGoal?.kind,'stand_clear');assert.equal(m.witnessResponse,'clear');
      w.ambientRandom=()=>0;noticeSocialHit(Game,v,a);
      assert.equal(w.combatTarget,null,'a repeated hit does not re-roll a clear decision');
      updateSocialAI(Game,w,1/60);assert.equal(w.ctrl.run,false,'the witness walks rather than panics');
    }
  }
  assert.equal(helped,10);assert.equal(cleared,90);

  Game.init({sandbox:true,social:true});
  const a=socialFighter(300,1,'walt','evil'),v=socialFighter(430,-1,'jane');
  const w=socialFighter(540,-1,'saul','passive');disableAI(a,v,w);
  w.ambientRandom=()=>0;noticeSocialHit(Game,v,a);
  assert.equal(w.combatTarget,null,'goodness or proximity alone is not a motive to attack');
  const m=w.socialMemory.get(a);assert.equal(m.witnessResponse,'clear');assert.ok(m.affinity<0);
  w.socialGoal=null;a.combatTarget=v.combatTarget=null;w.calmUntil=0;
  assert.equal(canConverse(Game,w,a),false,'the witness avoids the aggressor after the fight');
  Game.time=m.ignoreUntil+1;
  assert.equal(canConverse(Game,w,a),true,'avoidance is temporary rather than permanent hostility');
});

test('a long fight keeps a clear witness out of the melee instead of repeatedly re-rolling', () => {
  for(const dt of [1/30,1/60,1/120]){
    Game.init({sandbox:true,social:true});
    const a=socialFighter(350,1,'walt','evil'),v=socialFighter(470,-1,'jane');
    const w=socialFighter(530,-1,'saul','good');disableAI(a,v,w);
    assert.ok(befriend(Game,w,v));w.ambientRandom=()=>.9;noticeSocialHit(Game,v,a);
    w.ambientRandom=()=>0;
    let lastHit=0,moved=false;
    for(let i=0;i<Math.ceil(30/dt);i++){
      Game.update(dt);
      if(Game.time-lastHit>=2){noticeSocialHit(Game,v,a);lastHit=Game.time;}
      assert.equal(w.combatTarget,null,'witness never joins after initially deciding to stay clear');
      assert.equal(w.ctrl.run,false,'no frightened sprint');
      moved ||= w.x>570;
    }
    assert.ok(moved,'witness makes space');
    assert.equal(w.socialMemory.get(a).witnessResponse,'clear');
    assert.ok(w.socialMemory.get(a).witnessDecisionUntil>Game.time);
  }
});

test('witnesses condemn an insult before the first shove, including on the bridge', () => {
  for(const upper of [false,true]){
    Game.init({sandbox:true,social:true});
    const a=socialFighter(340,1,'saul','aggressive',upper),v=socialFighter(470,-1,'jane','passive',upper);
    const w=socialFighter(650,-1,'walt','passive',upper);disableAI(a,v,w);
    a.ambientRandom=()=>.4;w.ambientRandom=()=>.8;
    assert.ok(commandSocial(Game,a,v,'chat'));advanceUntil(()=>a.state==='social_chat',180);
    a.chatSession.speaker=a;a.chatSession.argumentAt=Game.time+.01;tick(.08);
    assert.ok(Game.socialSpeech.some(s=>s.text==='@3#$@$'),'the insult really occurred');
    const m=w.socialMemory.get(a);assert.ok(m&&m.affinity<0&&m.ignoreUntil>Game.time);
    assert.equal(w.combatTarget,null);assert.equal(w.socialGoal?.kind,'stand_clear');
  }
});

test('a rare motivated armed witness can actually fire to defend a friend', () => {
  for(const upper of [false,true])for(const dir of [-1,1]){
    Game.init({sandbox:true,social:true});const floor=upper?BRIDGE_Y:Game.gy;
    const ax=dir>0?300:660;
    const a=socialFighter(ax,dir,'walt','evil',upper),v=socialFighter(ax+dir*150,-dir,'jane','passive',upper);
    const w=socialFighter(ax+dir*340,-dir,'saul','good',upper);disableAI(a,v);
    w.ambientRandom=()=>0;w.autopilot.attackWait=0;
    assert.ok(befriend(Game,w,v));const gun=propOnFloor('pistol',w.x,floor,.4);assert.ok(grabCarried(Game,w,gun));
    noticeSocialHit(Game,v,a);assert.equal(w.combatTarget,a);
    advanceUntil(()=>gun.ammo<8&&a.hp<100,Math.ceil(8*60));
    assert.equal(gun.holder,w);assert.ok(Game.shells.length>0);assert.ok(a.bulletWounds.length>=2);
    assert.equal(v.hp,100,'the helper does not hit their friend');
  }
});

test('valuable weapons stay in their independent slots until dropped or the fighter is removed', () => {
  for(const upper of [false,true])for(const dir of [-1,1]){
    Game.init({sandbox:true,social:true});const floor=upper?BRIDGE_Y:Game.gy;
    const f=socialFighter(400,dir,'walt','passive',upper);disableAI(f);
    const bat=propOnFloor('bat',400,floor,.3),gun=propOnFloor('pistol',500,floor,.3);
    assert.ok(grabCarried(Game,f,bat));assert.ok(grabCarried(Game,f,gun));
    f.carryTime=.01;tick(35);assert.equal(bat.holder,f);assert.equal(gun.holder,f);
    assert.equal(f.weaponSlots.back,bat);assert.equal(f.weaponSlots.holster,gun);
    assert.ok(commandSocial(Game,f,bat,'equip'));assert.equal(f.carriedProp,bat);
    tick(2);assert.equal(bat.holder,f);assert.equal(gun.holder,f);
    assert.ok(commandSocial(Game,f,gun,'drop'));assert.equal(gun.holder,null);assert.equal(bat.holder,f);
    f.hp=0;f.state='bullet_react';f.bulletReaction='fatal_stumble';Game.clearBodies();
    assert.equal(bat.holder,null,'clearing a mortally wounded carrier releases its weapon');
    assert.ok(Game.props.includes(bat));
  }
});

test('bullet reactions vary by injury and respect facing, movement and death at 30, 60 and 120 FPS', () => {
  const cases=[['torso',.1,'fall'],['torso',.3,'clutch'],['torso',.5,'fold'],
    ['torso',.7,'stumble'],['torso',.94,'turn'],['leg',.8,'stop'],['leg',.7,'stumble']];
  for(const dt of [1/30,1/60,1/120])for(const upper of [false,true])for(const dir of [-1,1]){
    for(const [zone,roll,mode] of cases){
      Game.init({sandbox:true,social:true});
      const b=socialFighter(500,dir,'jane','passive',upper),a=socialFighter(500-dir*180,dir,'walt','evil',upper);
      disableAI(a,b);b.ambientRandom=()=>roll;Game.fx.bloodField.random=()=>.2;
      const R=b.rig,point=zone==='leg'?{x:R.kN.x,y:(R.kN.y+R.aN.y)/2,part:'sN'}:
        {x:R.sh.x,y:(R.sh.y+R.pel.y)/2,part:'torso'};
      point.dir=dir;const start=b.x;assert.ok(b.receiveBullet(a,zone,'N',point));
      assert.equal(b.state,'bullet_react');assert.equal(b.bulletReaction,mode);assert.equal(b.dir,dir);
      for(let i=0;i<Math.ceil(.35/dt);i++){
        Game.update(dt);
        if(b.state==='bullet_react')assertHumanArms(b.rig,`reaction ${mode}/${dt}/${upper}/${dir}`);
      }
      if(mode==='turn')assert.equal(b.dir,-dir,'turning toward the gun is an explicit choice');
      else assert.equal(b.dir,dir,'being shot in the back does not automatically flip the victim');
      if(mode==='stumble')assert.ok((b.x-start)*dir>8,'a back-shot victim can continue forward');
      if(mode==='fall')advanceUntil(()=>b.state==='ragdoll',Math.ceil(2/dt),dt);
      else advanceUntil(()=>b.state==='idle',Math.ceil(2/dt),dt);
      assert.ok(b.hp>0);
    }
    Game.init({sandbox:true,social:true});
    const b=socialFighter(500,dir,'jane','passive',upper),a=socialFighter(500-dir*180,dir,'walt','evil',upper);
    disableAI(a,b);b.ambientRandom=()=>.7;b.hp=20;
    const start=b.x;assert.ok(b.receiveBullet(a,'torso','N',{...b.rig.pel,dir}));
    assert.equal(b.hp,0);assert.equal(b.bulletReaction,'fatal_stumble');
    tick(.35,dt);assert.equal(b.state,'bullet_react');assert.ok((b.x-start)*dir>8);
    advanceUntil(()=>b.state==='ragdoll',Math.ceil(3/dt),dt);
    assert.equal(b.hp,0,'the final steps still end in death');
  }
});

test('living wounds drip for at least seven seconds, fatal wounds stop after five, and clear removes both', () => {
  for(const dt of [1/30,1/60,1/120])for(const upper of [false,true])for(const fatal of [false,true]){
    Game.init({sandbox:true,social:true});const floor=upper?BRIDGE_Y:Game.gy;
    const a=socialFighter(300,1,'walt','evil',upper),b=socialFighter(500,1,'jane','passive',upper);
    disableAI(a,b);Game.fx.bloodField.random=()=>.2;b.ambientRandom=()=>fatal?.1:.7;
    const emitted=[],drip=Game.fx.drip.bind(Game.fx);
    Game.fx.drip=(x,y,atFloor,venous,drift)=>{emitted.push({time:Game.time,x,y,floor:atFloor,venous});drip(x,y,atFloor,venous,drift);};
    const R=b.rig,zone=fatal?'head':'torso';
    const point=fatal?{x:R.head.x-6,y:R.head.y-7,part:'head',dir:1}:
      {x:R.sh.x-8,y:(R.sh.y+R.pel.y)/2,part:'torso',dir:1};
    assert.ok(b.receiveBullet(a,zone,'N',point));
    assert.equal(b.bulletWounds.length,2);assert.ok(b.bulletWounds.every(w=>w.bleeding));
    if(fatal){assert.equal(b.hp,0);assert.equal(b.bulletDeathAt,Game.time);}
    tick(fatal?7:9,dt);
    assert.ok(emitted.length>25,`frequent drips ${dt}/${upper}/${fatal}: ${emitted.length}`);
    assert.ok(emitted.every(e=>e.floor===floor),'drops retain their own floor');
    const last=Math.max(...emitted.map(e=>e.time));
    if(fatal){
      assert.ok(last>=b.bulletDeathAt+4.5&&last<b.bulletDeathAt+5,`last drip ${last}`);
      assert.ok(b.bulletWounds.every(w=>w.deathEnd===b.bulletDeathAt+5));
    }else{
      assert.ok(last>=7,`a living wound keeps bleeding for at least seven seconds: ${last}`);
      assert.ok(b.bulletWounds.every(w=>w.bleedUntil>=8));
    }
    assert.ok(Game.fx.bloodField.hasPuddles(floor),'the blood collected into a puddle');
    assert.ok([...Game.fx.bloodField.groups].some(g=>g.venousMass>0),'venous blood can make a darker pool');
    const count=emitted.length;Game.clearBlood();tick(1,dt);
    assert.equal(emitted.length,count,'clearing blood stops further drips');
    assert.equal(b.bulletWounds.length,0);assert.equal(Game.fx.bloodField.cells.size,0);
  }
});

test('death from a later independent hit starts the five-second wound cutoff at actual death', () => {
  Game.init({sandbox:true,social:true});
  const a=socialFighter(300,1,'walt','evil'),b=socialFighter(500,1,'jane');disableAI(a,b);
  b.ambientRandom=()=>.7;Game.fx.bloodField.random=()=>.2;
  const times=[],old=Game.fx.drip.bind(Game.fx);Game.fx.drip=(...args)=>{times.push(Game.time);old(...args);};
  assert.ok(b.receiveBullet(a,'torso','N',{...b.rig.pel,dir:1}));tick(3);
  Game.ko(b,a,{noStagger:true,noBlood:true});const death=Game.time;assert.equal(b.bulletDeathAt,death);
  tick(7);const last=Math.max(...times);
  assert.ok(last>=death+4.5&&last<death+5,`later death cutoff: ${death}/${last}`);
});

test('bullet entry and exit are small clipped cavities in the head, torso and limb skins', () => {
  for(const [zone,part,layer] of [['head','head','head'],['torso','torso','body'],['torso','uN','front']]){
    Game.init({sandbox:true,social:true});
    const a=socialFighter(300,1,'walt','evil'),b=socialFighter(500,1,'jane');disableAI(a,b);
    Game.fx.bloodField.random=()=>.2;b.ambientRandom=()=>.99;
    const R=b.rig,point=part==='head'?{x:R.head.x-7,y:R.head.y-8}:
      part==='uN'?{x:(R.sh.x+R.eN.x)/2,y:(R.sh.y+R.eN.y)/2}:
      {x:R.sh.x-7,y:(R.sh.y+R.pel.y)/2};
    Object.assign(point,{part,dir:1,exit:{x:point.x+14,y:point.y,zone,side:'N',part}});
    assert.ok(b.receiveBullet(a,zone,'N',point));
    assert.deepEqual(b.bulletWounds.map(w=>w.kind),['entry','exit']);
    assert.ok(b.bulletWounds.every(w=>w.seg===part&&w.layer===layer));
    const g=makeCanvas().getContext('2d'),rects=[],clips=[],paints=[];
    const rect=g.rect.bind(g),clip=g.clip.bind(g),fill=g.fillRect.bind(g);
    g.rect=(...args)=>{rects.push(args);rect(...args);};
    g.clip=(...args)=>{clips.push(args);clip(...args);};
    g.fillRect=(...args)=>{paints.push({args,color:g.fillStyle});fill(...args);};
    let drew=0;drawBulletSkin(g,b.rig,b,layer,()=>{drew++;});
    assert.equal(drew,1);assert.deepEqual(clips,[['evenodd']]);
    assert.deepEqual(rects[0],[-10000,-10000,20000,20000]);
    assert.ok(rects.length>=6&&paints.length>=5,'irregular cells cut a hole in the artwork');
    const q=layer==='head'?1.5:2;
    assert.ok(rects.slice(1).every(r=>r[2]===q&&r[3]===q),'holes are small pixel cells');
    assert.ok(paints.some(p=>p.color==='#210309'),'the recess has a dark interior');
    const original=surfacePoint(b.rig,b.bulletWounds[0]);b.x+=60;b.buildRig(0);
    const moved=surfacePoint(b.rig,b.bulletWounds[0]);
    assert.ok(Math.abs(moved.x-original.x-60)<.01,'the opening follows the moving body segment');
    b.bulletWounds=[];clips.length=0;drawBulletSkin(g,b.rig,b,layer,()=>{});
    assert.equal(clips.length,0,'cleared or unwounded skin needs no cutout');
  }
});

test('bullet openings and drips stay on detached fragments and can be cleared', () => {
  Game.init({sandbox:true,social:true});
  const a=socialFighter(200,1,'walt','evil'),b=socialFighter(500,1,'jane');disableAI(a,b);
  b.rig=spreadRig();b.ambientRandom=()=>.7;Game.fx.bloodField.random=()=>.2;
  const point={x:520,y:200,part:'uN',dir:1,exit:{x:535,y:200,zone:'torso',side:'N',part:'uN'}};
  assert.ok(b.receiveBullet(a,'torso','N',point));const wound=b.bulletWounds[0];
  b.gorePieces=makeLaserPieces(b,{slope:0,dir:1});
  const part=b.gorePieces.flatMap(p=>p.parts).find(p=>p.name===wound.seg&&p.t0<=wound.t&&p.t1>=wound.t);
  assert.ok(part);const before=goreSurfacePoint(b,wound);part.a.x+=70;part.b.x+=70;
  const after=goreSurfacePoint(b,wound);assert.ok(Math.abs(after.x-before.x-70)<.01);
  const texture=gorePartCanvas(part,b,[]);
  assert.notEqual(texture,part.canvas);assert.ok(texture.getContext('2d').stats.clip>0,'the fragment skin has a cutout');
  assert.equal(gorePartCanvas(part,b,[]),texture,'fragment texture is cached');
  b.bulletWounds[1].bleeding=false;wound.nextDrip=Game.time;
  const drips=[],drip=Game.fx.drip.bind(Game.fx);
  Game.fx.drip=(...args)=>{drips.push({x:args[0],y:args[1]});drip(...args);};
  Game.update(1/60);
  assert.equal(drips.length,1);assert.ok(distance(drips[0],goreSurfacePoint(b,wound))<.01,'the drop starts at the moving fragment');
  Game.render();Game.clearBlood();Game.render();
  assert.equal(b.bulletWounds.length,0);assert.equal(gorePartCanvas(part,b,[]),part.canvas,'clear restores the unperforated fragment');
});

test('blood pools, contacts and reflections remain separate on ground and bridge', () => {
  Game.init({sandbox:true,social:true});
  const lower=socialFighter(450,1,'walt','passive',false),upper=socialFighter(450,1,'jane','passive',true);
  disableAI(lower,upper);const field=Game.fx.bloodField;
  for(let i=0;i<30;i++){
    field.add(450+Math.sin(i)*4,Game.gy+9,'seep',2,false,Game.gy);
    field.add(450+Math.cos(i)*4,BRIDGE_Y+9,'seep',2,true,BRIDGE_Y);
  }
  assert.ok(field.hasPuddles(Game.gy));assert.ok(field.hasPuddles(BRIDGE_Y));
  const low=field.contactAtFoot(450,Game.gy),high=field.contactAtFoot(450,BRIDGE_Y);
  assert.ok(low&&high);assert.notEqual(low.group,high.group);
  assert.equal(low.group.venousMass,0);assert.ok(high.group.venousMass>high.group.mass*.5);
  const base=makeCanvas().getContext('2d');field.drawBase(base);
  assert.ok(base.stats.colors.has('#5e0916')&&base.stats.colors.has('#350510'),'normal and venous palettes both render');
  const mask=makeCanvas(),g=makeCanvas().getContext('2d'),painted=[];
  field.drawReflections(g,[lower,upper],1,mask,(ctx,f)=>painted.push(f),BRIDGE_Y);
  assert.deepEqual(painted,[upper],'only the person on the bridge is reflected there');
  Game.camera.y=Game.camera.targetY=BRIDGE_Y-90;Game.render();
  const reflected=Game.bridgeReflectionLayer.ctx.stats.drawImage;
  assert.ok(reflected>0,'the bridge has its own visible reflection');
  assert.ok(Game.bridgePuddleMaskLayer.ctx.stats.rect>0,'the mask accounts for the upper camera offset');
  upper.x+=20;upper.buildRig(0);Game.render();
  assert.ok(Game.bridgeReflectionLayer.ctx.stats.drawImage>reflected,'the bridge reflection animates');
  Game.clearBlood();Game.render();assert.equal(field.cells.size,0);
});

test('pistol cycles its slide, tracks the recoiling muzzle flash and draws yellow projectile traces', () => {
  for(const dir of [-1,1]){
    Game.init({sandbox:true,social:true});
    const gun=propOnFloor('pistol',400,Game.gy,.4),a=socialFighter(400,dir,'walt'),b=socialFighter(400+dir*300,-dir,'jane');
    disableAI(a,b);assert.ok(grabCarried(Game,a,gun));assert.ok(commandSocial(Game,a,b,'attack'));a.gunAimZone='torso';tick(.8);
    assert.ok(a.startPistolShot(b));advanceUntil(()=>gun.slide>0,30);
    assert.ok(gun.w>48&&gun.h>32);assert.ok(gun.slide>0);assert.ok(Game.muzzleFlashes.length>0);
    const flash=Game.muzzleFlashes[0],previous=gun.slide;
    gun.x+=dir*14;gun.y-=6;gun.angle-=.05;updateFirearms(Game,.01,BRIDGE_Y,WORLD_TOP);
    const muzzle=pistolMuzzle(gun);
    assert.ok(distance(flash,muzzle)<.01,'the flash stays attached to the recoiling barrel');
    assert.ok(gun.slide<previous&&gun.slide>0);assert.ok(Game.bulletTraces.length>0);
    const g=makeCanvas().getContext('2d');drawFirearms(g,Game);
    assert.ok(g.stats.colors.has('#ffbb23')&&g.stats.colors.has('#fff58c'),'the trail has a yellow outline and bright core');
    updateFirearms(Game,.15,BRIDGE_Y,WORLD_TOP);
    assert.equal(gun.slide,0);assert.equal(Game.muzzleFlashes.length,0);
  }
});

test('corpse-limit cleanup releases a weapon even during the fatal stumbling animation', () => {
  Game.init({sandbox:true,social:true});
  const f=socialFighter(400,1,'walt');disableAI(f);
  const gun=propOnFloor('pistol',400,Game.gy,.4);assert.ok(grabCarried(Game,f,gun));
  f.hp=0;f.state='bullet_react';f.bulletReaction='fatal_stumble';
  for(let i=0;i<6;i++){const corpse=socialFighter(100+i*90,1,'jane');corpse.hp=0;}
  assert.ok(Game.fighters.includes(f));
  Game.spawnFighter(500,1,0,'saul',{behavior:'passive'});
  assert.ok(!Game.fighters.includes(f));assert.equal(gun.holder,null);assert.ok(Game.props.includes(gun));
});

// Exercise the actual canvas listeners with a deterministic clock. In
// particular, fast swipes and short deliberate holds must not be confused.
function sandboxInputHarness() {
  const canvasListeners=new Map(),windowListeners=new Map(),timers=new Map();
  const saved={add:gameCanvas.addEventListener,remove:gameCanvas.removeEventListener,
    rect:gameCanvas.getBoundingClientRect,capture:gameCanvas.setPointerCapture,classes:gameCanvas.classList,
    timeout:globalThis.setTimeout,clear:globalThis.clearTimeout,performance:globalThis.performance,
    addWindow:globalThis.addEventListener,removeWindow:globalThis.removeEventListener,
    cancel:globalThis.cancelAnimationFrame,audio:Snd.ac,soundOn:Snd.on};
  let now=1000,sequence=0,menu=null;
  gameCanvas.addEventListener=(name,fn)=>canvasListeners.set(name,fn);
  gameCanvas.removeEventListener=(name,fn)=>{if(canvasListeners.get(name)===fn)canvasListeners.delete(name)};
  gameCanvas.getBoundingClientRect=()=>({left:0,top:0,width:960,height:540});
  gameCanvas.setPointerCapture=()=>{};gameCanvas.classList={add(){},remove(){}};
  globalThis.addEventListener=(name,fn)=>windowListeners.set(name,fn);
  globalThis.removeEventListener=(name,fn)=>{if(windowListeners.get(name)===fn)windowListeners.delete(name)};
  globalThis.cancelAnimationFrame=()=>{};globalThis.performance={now:()=>now};
  globalThis.setTimeout=(fn,ms)=>{const id=++sequence;timers.set(id,{fn,at:now+ms});return id};
  globalThis.clearTimeout=id=>timers.delete(id);Snd.ac=null;Snd.on=true;
  const api=startGame(value=>{menu=value});
  const advance=ms=>{
    const end=now+ms;
    while(true){
      const next=[...timers.entries()].filter(([,t])=>t.at<=end).sort((a,b)=>a[1].at-b[1].at)[0];
      if(!next)break;
      timers.delete(next[0]);now=next[1].at;next[1].fn();
    }
    now=end;
  };
  const send=(type,point,pointerType='mouse',button=0,id=1)=>canvasListeners.get(type)?.({
    button,pointerType,pointerId:id,clientX:point.x,clientY:point.y,preventDefault(){}
  });
  const point=(x,y)=>({x:((x-Game.camera.x)*Game.camera.zoom+Game.W/2)/Game.W*960,
    y:(y-Game.camera.y)*Game.camera.zoom+270});
  return {api,advance,send,point,canvasListeners,windowListeners,get menu(){return menu},get timers(){return timers.size},
    close(){
      api.destroy();gameCanvas.addEventListener=saved.add;gameCanvas.removeEventListener=saved.remove;
      gameCanvas.getBoundingClientRect=saved.rect;gameCanvas.setPointerCapture=saved.capture;gameCanvas.classList=saved.classes;
      globalThis.setTimeout=saved.timeout;globalThis.clearTimeout=saved.clear;globalThis.performance=saved.performance;
      globalThis.addEventListener=saved.addWindow;globalThis.removeEventListener=saved.removeWindow;
      globalThis.cancelAnimationFrame=saved.cancel;Snd.ac=saved.audio;Snd.on=saved.soundOn;
    }};
}

test('short intentional mouse and touch links work while paused, but taps, swipes and multitouch do not link', () => {
  const h=sandboxInputHarness();
  try{
    h.api.setPaused(true);
    for(const pointerType of ['mouse','touch'])for(const upper of [false,true]){
      h.api.clearAll();Game.camera.y=Game.camera.targetY=upper?BRIDGE_Y-180:270;
      const actor=socialFighter(300,1,'saul','passive',upper),target=socialFighter(620,-1,'jane','passive',upper);
      disableAI(actor,target);const before={time:Game.time,x:actor.x,t:actor.t};
      const from=()=>h.point(actor.rig.head.x,actor.rig.head.y);
      const to=()=>h.point(target.rig.head.x,target.rig.head.y);
      // A tap with small natural jitter should never create a link, even
      // after the original deadline would have passed.
      let p=from();h.send('pointerdown',p,pointerType);h.advance(35);
      h.send('pointermove',{x:p.x+5,y:p.y+3},pointerType);
      h.send('pointerup',{x:p.x+5,y:p.y+3},pointerType);h.advance(160);
      assert.equal(Game.socialLink,null);assert.equal(h.menu,null);
      // A very fast decisive drag is a swipe, even if the finger/button stays
      // down at its end longer than the link deadline.
      p=from();h.send('pointerdown',p,pointerType);h.advance(20);h.send('pointermove',to(),pointerType);
      h.advance(200);assert.equal(Game.socialLink,null,`${pointerType}: quick swipe cannot become a delayed link`);
      h.send('pointerup',to(),pointerType);assert.equal(h.menu,null);
      // A long horizontal touch swipe now intentionally changes location;
      // return to the original scene before testing the relationship gesture.
      if(pointerType==='touch'){
        assert.equal(Game.viewLocation,'street');Game.updateLocationTransition(2);
        Game.setViewLocation('arena');Game.updateLocationTransition(2);
      }
      Game.camera.y=Game.camera.targetY=upper?BRIDGE_Y-180:270;
      // The actor need not stay perfectly still for the full timer: after a
      // 100 ms hold, deliberate movement starts the line immediately.
      p=from();h.send('pointerdown',p,pointerType);h.advance(45);
      h.send('pointermove',{x:p.x+4,y:p.y+2},pointerType);h.advance(55);
      h.send('pointermove',to(),pointerType);
      assert.equal(Game.socialLink?.actor,actor);assert.equal(Game.socialLink?.target,target);
      assert.equal(Game.socialLink?.valid,true);h.send('pointerup',to(),pointerType);
      assert.equal(h.menu?.kind,'fighter');assert.ok(h.api.socialCommand('chat'));
      assert.equal(actor.socialGoal?.kind,'chat');assert.equal(actor.socialGoal?.target,target);
      assert.equal(Game.paused,true);assert.deepEqual({time:Game.time,x:actor.x,t:actor.t},before);
      // Holding without any drag, then releasing, cannot issue a command.
      p=from();h.send('pointerdown',p,pointerType);h.advance(145);
      assert.equal(Game.socialLink?.actor,actor);h.send('pointerup',p,pointerType);
      assert.equal(Game.socialLink,null);assert.equal(h.menu,null);
      if(pointerType==='touch'){
        h.send('pointerdown',from(),'touch',0,1);h.advance(145);assert.ok(Game.socialLink);
        h.send('pointerdown',to(),'touch',0,2);assert.equal(Game.socialLink,null);
        h.send('pointerup',to(),'touch',0,2);h.send('pointerup',from(),'touch',0,1);
        assert.equal(h.menu,null);
      }
      assert.deepEqual({time:Game.time,x:actor.x,t:actor.t},before);
    }
  }finally{h.close();}
});

test('paused camera accepts wheel, right-drag, touch and keyboard without advancing physics', () => {
  const h=sandboxInputHarness();
  try{
    const f=socialFighter(480,1,'walt');disableAI(f);h.api.setPaused(true);
    const snapshot={time:Game.time,x:f.x,t:f.t},pixels=gameCanvas.getContext('2d').stats.drawImage;
    const up=()=>assert.equal(Game.camera.y,Game.camera.targetY,'camera updates immediately');
    h.canvasListeners.get('wheel')({deltaY:-80,deltaMode:0,preventDefault(){}});up();
    assert.equal(Game.camera.y,190);
    h.send('pointerdown',{x:55,y:200},'mouse',2);h.send('pointermove',{x:55,y:250},'mouse',2);
    h.send('pointerup',{x:55,y:250},'mouse',2);up();assert.equal(Game.camera.y,140);assert.equal(h.menu,null);
    h.send('pointerdown',{x:55,y:180},'touch');h.send('pointermove',{x:55,y:220},'touch');
    h.send('pointerup',{x:55,y:220},'touch');up();assert.equal(Game.camera.y,100);
    h.windowListeners.get('keydown')({key:'ArrowUp',target:{tagName:'BUTTON',classList:{contains:k=>k==='pauseToggle'}},preventDefault(){}});
    up();assert.equal(Game.camera.y,-80);
    h.windowListeners.get('keydown')({key:'Home',target:{tagName:'BODY'},preventDefault(){}});
    up();assert.equal(Game.camera.y,270);
    assert.deepEqual({time:Game.time,x:f.x,t:f.t},snapshot);assert.equal(Game.paused,true);
    assert.ok(gameCanvas.getContext('2d').stats.drawImage>pixels,'the paused camera redraws');
  }finally{h.close();}
});

test('desktop right-click immediately opens prop and fighter menus on either floor, including while paused', () => {
  const h=sandboxInputHarness();
  try{
    for(const paused of [false,true])for(const upper of [false,true]){
      h.api.clearAll();h.api.setPaused(paused);Game.camera.y=Game.camera.targetY=upper?BRIDGE_Y-180:270;
      const floor=upper?BRIDGE_Y:Game.gy,f=socialFighter(480,1,'walt','passive',upper);
      const radio=propOnFloor('radio',430,floor,.4);disableAI(f);assert.ok(grabCarried(Game,f,radio));
      f.cur=null;f.buildRig(0);positionCarried(f);
      const click=point=>{h.send('pointerdown',point,'mouse',2);h.send('pointerup',point,'mouse',2)};
      const face=h.point(f.rig.head.x+15,f.rig.head.y);
      click(face);assert.equal(h.timers,0,'right-click does not wait for a hold timer');
      assert.equal(Game.objectMenu,f);assert.deepEqual(h.menu.actions.map(a=>a.key),['flip','travel','remove']);
      const old=f.dir,time=Game.time;assert.ok(h.api.socialCommand('flip'));assert.equal(f.dir,-old);
      assert.equal(f.rig.dir,f.dir);assert.equal(Game.time,time);
      assert.ok(Math.abs(radio.x-(f.rig.sh.x-f.dir*(radio.w*.5+4)))<.01,'the carried radio follows the flipped shoulder');
      click(h.point(radio.x,radio.y));assert.equal(Game.objectMenu,radio);
      assert.ok(h.menu.actions.some(a=>a.key==='drop'));assert.ok(h.api.socialCommand('drop'));
      assert.equal(radio.holder,null);assert.equal(f.carriedProp,null);
      const vase=propOnFloor('vase',700,floor,.3);click(h.point(vase.x,vase.y));
      assert.equal(Game.objectMenu,vase);assert.ok(h.menu.actions.some(a=>a.key==='break'));
      assert.ok(h.api.socialCommand('break'));assert.ok(vase.broken);
      // A dead body is selectable too, but cannot be flipped or linked to.
      f.hp=0;f.toRagdoll(0,0,true);f.rag.frozen=true;f.buildRig(0);
      click(h.point(f.rig.pel.x,f.rig.pel.y));assert.equal(Game.objectMenu,f);
      assert.deepEqual(h.menu.actions.map(a=>a.key),['remove']);assert.ok(h.api.socialCommand('remove'));
      assert.ok(!Game.fighters.includes(f));assert.equal(Game.paused,paused);
    }
    // Severed pieces remain selectable at their actual, displaced nodes.
    h.api.clearAll();h.api.setPaused(true);Game.camera.y=Game.camera.targetY=270;
    const body=socialFighter(480,1,'walt');body.hp=0;body.gorePieces=makeLaserPieces(body,{slope:0,dir:1});
    const node=body.gorePieces.flatMap(p=>p.nodes)[0],q=h.point(node.x,node.y);
    h.send('pointerdown',q,'mouse',2);h.send('pointerup',q,'mouse',2);
    assert.equal(Game.objectMenu,body);assert.ok(h.api.socialCommand('remove'));
    assert.equal(Game.fighters.length,0);assert.equal(Game.goreKey,null);
  }finally{h.close();}
});

test('removing an NPC releases carried items, bath, partners, memories and queued references', () => {
  Game.init({sandbox:true,social:true});
  const f=socialFighter(420,1,'walt'),partner=socialFighter(550,-1,'jane'),source=socialFighter(700,-1,'saul');
  const bath=propOnFloor('bath',240,Game.gy,.3),bat=propOnFloor('bat',480,Game.gy,.3),gun=propOnFloor('pistol',500,Game.gy,.3);
  disableAI(f,partner,source);assert.ok(grabCarried(Game,f,bat));assert.ok(grabCarried(Game,f,gun));
  f.state='social_bath';f.bathProp=bath;bath.occupiedBy=f;
  f.socialPartner=partner;partner.socialPartner=f;partner.state='social_chat';
  partner.friends.add(f);partner.enemies.add(f);partner.socialMemory.set(f,{});partner.socialTruce.set(f,100);
  partner.combatTarget=f;partner.combatLastContact=4;partner.weaponPlan={prop:gun};
  const references=['friendNotice','lastThreat','shoveTarget','duckTarget','rollTarget','rollBlindBy','familyOwner',
    'chairThrowTarget','bridgeTarget','lampPullTarget','lastHitTarget','dodgedBy','overextendFor','flankTarget'];
  for(const key of references)partner[key]=f;
  partner.fallDamage={amount:8,source:f};partner.socialMemory.set(source,{witnessVictim:f});
  const brainKeys=['reactAttacker','downTarget','vaultTarget','avoidBody','pendingShove','hangSeen','openingTarget','duckPlanTarget','gunTarget'];
  for(const key of brainKeys)partner.autopilot[key]=f;
  partner.autopilot.bridgeAlert={climber:f};
  source.socialGoal={kind:'stand_clear',from:partner,victim:f,remaining:2};
  const chair=propOnFloor('chair',800,Game.gy,.3);chair.thrownBy=f;
  const car={owner:partner,hits:new Set([f,source]),brothers:[f,source]};
  Game.friendLinks=[{friend:f}];Game.pendingCalls=[{owner:f},{owner:partner}];Game.cars=[{owner:f},car];
  Game.ducks=[{owner:f},{owner:source}];Game.bullets=[{owner:f},{owner:source}];
  Game.fx.gibs=[{owner:f.id},{owner:partner.id}];
  assert.ok(Game.removeFighter(f));assert.equal(Game.removeFighter(f),false);
  assert.ok(!Game.fighters.includes(f));assert.equal(bath.occupiedBy,null);assert.equal(partner.socialPartner,null);
  assert.equal(bat.holder,null);assert.equal(gun.holder,null);assert.equal(f.carriedProp,null);
  assert.equal(f.weaponSlots.back,null);assert.equal(f.weaponSlots.holster,null);
  for(const key of [...references,'combatTarget','combatLastContact','weaponPlan'])assert.equal(partner[key],null,key);
  for(const key of brainKeys)assert.equal(partner.autopilot[key],null,key);
  assert.equal(partner.autopilot.bridgeAlert,null);
  assert.equal(partner.friends.has(f),false);assert.equal(partner.enemies.has(f),false);
  assert.equal(partner.socialMemory.has(f),false);assert.equal(partner.socialTruce.has(f),false);
  assert.equal(partner.socialMemory.get(source).witnessVictim,null);
  assert.notEqual(partner.fallDamage.source,f);assert.equal(partner.fallDamage.source.dir,f.dir);
  assert.notEqual(chair.thrownBy,f);assert.equal(chair.thrownBy.dir,f.dir);
  assert.equal(Game.ducks[0].owner,null);assert.equal(Game.ducks[1].owner,source);
  assert.notEqual(Game.bullets[0].owner,f);assert.equal(Game.bullets[0].owner.dir,f.dir);assert.equal(Game.bullets[1].owner,source);
  assert.equal(source.socialGoal.victim,null);assert.equal(Game.friendLinks.length,0);
  assert.deepEqual(Game.pendingCalls.map(c=>c.owner),[partner]);assert.deepEqual(Game.cars,[car]);
  assert.equal(car.hits.has(f),false);assert.deepEqual(car.brothers,[source]);
  assert.deepEqual(Game.fx.gibs.map(g=>g.owner),[partner.id]);
});

test('removing a fighter preserves a flying projectile and pending fall damage without a ghost attacker', () => {
  Game.init({sandbox:true,social:true});
  const shooter=socialFighter(250,1,'walt'),target=socialFighter(650,-1,'jane');disableAI(shooter,target);
  const gun=propOnFloor('pistol',250,Game.gy,.3);assert.ok(grabCarried(Game,shooter,gun));
  gun.x=target.rig.pel.x-200;gun.y=target.rig.pel.y-25+gun.h*9/32;gun.angle=0;gun.weaponFlip=1;
  assert.ok(spawnPistolShot(Game,shooter,gun));
  const duck=launchDuck(Game,shooter,target,{x:target.rig.pel.x-105,y:target.rig.pel.y-25});assert.ok(duck);
  target.fallDamage={amount:8,source:shooter};
  assert.ok(Game.removeFighter(shooter));assert.equal(gun.holder,null);
  const health=target.hp;updateFirearms(Game,.06,BRIDGE_Y,WORLD_TOP);
  assert.ok(target.hp<health,'the bullet already in flight can still hit');
  assert.equal(target.combatTarget,null);assert.equal(target.socialMemory.has(shooter),false);
  for(let i=0;i<30;i++)updateDucks(Game,1/120,BRIDGE_Y,WORLD_TOP);
  assert.ok(duck.hits>0,'the already-thrown duck still collides without its owner');
  target.toRagdoll(0,0,true);const beforeFall=target.hp;target.applyFallDamage();
  assert.equal(target.hp,Math.max(0,beforeFall-8),'the original fall damage still applies');
});

test('clearing bodies and enforcing the corpse limit detach the same references as individual removal', () => {
  for(const method of ['clearBodies','corpseLimit']){
    Game.init({sandbox:true,social:true});
    const dead=socialFighter(300,1,'walt'),living=socialFighter(650,-1,'jane');
    dead.hp=0;living.lastThreat=dead;living.autopilot.gunTarget=dead;
    if(method==='clearBodies')Game.clearBodies();
    else{
      for(let i=0;i<6;i++){const corpse=socialFighter(100+i*100,1,'saul');corpse.hp=0;}
      Game.spawnFighter(750,1,0,'jane');
    }
    assert.ok(!Game.fighters.includes(dead));assert.equal(living.lastThreat,null);assert.equal(living.autopilot.gunTarget,null);
  }
});

test('global sound toggle mutes existing and future radios independently of pause and pending play', async () => {
  const h=sandboxInputHarness();
  const context={state:'running',calls:[],suspend(){this.calls.push('suspend');this.state='suspended';return Promise.resolve()},
    resume(){this.calls.push('resume');this.state='running';return Promise.resolve()}};
  try{
    Snd.ac=context;const audios=[];
    Game.audioFactory=()=>{const a={muted:false,plays:[],pauses:0,currentTime:0,
      play(){return new Promise(resolve=>this.plays.push(resolve))},pause(){this.pauses++}};audios.push(a);return a};
    h.api.setSoundEnabled(false);assert.equal(Snd.on,false);assert.equal(Game.soundEnabled,false);
    assert.deepEqual(context.calls,['suspend']);Snd.init();assert.deepEqual(context.calls,['suspend']);
    const first=propOnFloor('radio',300,Game.gy,.3);primeRadio(Game,first);
    assert.equal(audios[0].muted,true,'the silent unlock is muted too');
    assert.ok(setRadio(Game,first,true));const second=propOnFloor('radio',650,Game.gy,.3);
    assert.ok(setRadio(Game,second,true));assert.equal(audios[1].muted,true,'a new radio inherits the switch');
    audios[0].plays[0]();audios[0].plays[1]();await Promise.resolve();
    assert.equal(first.playing,true);assert.equal(audios[0].muted,true);
    h.api.setSoundEnabled(true);assert.equal(audios[0].muted,false);assert.equal(audios[1].muted,false);
    audios[1].plays[0]();await Promise.resolve();assert.equal(second.playing,true);
    h.api.setSoundEnabled(false);h.api.setPaused(true);assert.ok(audios.every(a=>a.muted&&a.pauses>0));
    const count=context.calls.length;h.api.setSoundEnabled(true);Snd.init();
    assert.equal(context.calls.at(-1),'suspend');assert.equal(context.calls.length,count+1,'muted or paused audio never resumes');
    h.api.setSoundEnabled(false);h.api.setPaused(false);assert.equal(context.calls.at(-1),'suspend');
    assert.ok(audios.every(a=>a.muted),'unpausing cannot unmute music');
    for(const a of audios)a.plays.at(-1)();await Promise.resolve();
    assert.ok(first.playing&&second.playing);assert.ok(audios.every(a=>a.muted));
    h.api.setSoundEnabled(true);assert.equal(context.calls.at(-1),'resume');assert.ok(audios.every(a=>!a.muted));
    assert.equal(Game.paused,false);
  }finally{h.close();}
});

test('sound and pause reconcile out-of-order Web Audio operations and silence scheduled effects immediately', async () => {
  const h=sandboxInputHarness(),oldMaster=Snd.master,operations=[];
  const context={state:'running',currentTime:0,
    suspend(){return new Promise(resolve=>operations.push({method:'suspend',finish(){context.state='suspended';resolve()}}))},
    resume(){return new Promise(resolve=>operations.push({method:'resume',finish(){context.state='running';resolve()}}))}};
  const master={context,gain:{value:1}};
  const finish=async operation=>{operation.finish();await Promise.resolve();await Promise.resolve();};
  try{
    Snd.ac=context;Snd.master=master;
    h.api.setSoundEnabled(false);assert.equal(master.gain.value,0,'mute does not wait for suspend');
    h.api.setSoundEnabled(true);assert.equal(master.gain.value,1);
    assert.deepEqual(operations.map(op=>op.method),['suspend','resume']);
    await finish(operations[1]);await finish(operations[0]);
    assert.equal(operations.at(-1).method,'resume','a late suspend is corrected');
    await finish(operations.at(-1));assert.equal(context.state,'running');

    context.state='suspended';Snd.init();
    const oldResume=operations.at(-1);assert.equal(oldResume.method,'resume');
    h.api.setPaused(true);assert.equal(master.gain.value,0,'pause also silences immediately');
    const pause=operations.at(-1);assert.equal(pause.method,'suspend');
    await finish(pause);await finish(oldResume);
    assert.equal(operations.at(-1).method,'suspend','a late gesture-triggered resume is corrected');
    assert.equal(master.gain.value,0);await finish(operations.at(-1));assert.equal(context.state,'suspended');
    h.api.setSoundEnabled(false);h.api.setPaused(false);
    assert.equal(master.gain.value,0,'unpausing does not override mute');
    assert.equal(operations.at(-1).method,'suspend');
  }finally{Snd.master=oldMaster;h.close();}
});

test('vases use continuous pastel hues, a cached textured sprite and matching ceramic shards', () => {
  Game.init({sandbox:true,social:true});const hues=[];
  for(let i=0;i<40;i++){
    const p=Game.spawnPropAt(480,Game.gy-20,'vase');assert.ok(p);hues.push(p.vaseHue);
    assert.ok(p.vaseHue>=0&&p.vaseHue<360);assert.ok(p.vaseSaturation>=40&&p.vaseSaturation<62);
    assert.ok(p.vaseLightness>=77&&p.vaseLightness<86);assert.ok(removeProp(Game,p));
  }
  assert.equal(new Set(hues).size,hues.length,'colors are not chosen from a fixed short palette');
  assert.ok(Math.min(...hues)<50&&Math.max(...hues)>300,'the full hue circle is available');
  const vase=Game.spawnPropAt(480,Game.gy-20,'vase'),g=makeCanvas().getContext('2d');
  drawProp(g,vase);const image=createdImages.find(i=>i.src==='/scene/props/vase.png');assert.ok(image);
  const saved={complete:image.complete,width:image.naturalWidth,height:image.naturalHeight};
  try{
    image.complete=true;image.naturalWidth=96;image.naturalHeight=144;drawProp(g,vase);
    const tinted=vase.vaseCanvas;assert.ok(tinted);assert.deepEqual([tinted.width,tinted.height],[96,144]);
    const stats=tinted.getContext('2d').stats;assert.ok(stats.composites.has('multiply')&&stats.composites.has('destination-in'));
    assert.ok([...stats.colors].some(c=>c===`hsl(${vase.vaseHue} ${vase.vaseSaturation}% ${vase.vaseLightness}%)`));
    drawProp(g,vase);assert.equal(vase.vaseCanvas,tinted,'the recoloring is cached for the life of the vase');
  }finally{image.complete=saved.complete;image.naturalWidth=saved.width;image.naturalHeight=saved.height;}
  assert.ok(breakProp(Game,vase,450));assert.ok(Game.propDebris.length>=7);
  assert.ok(Game.propDebris.every(p=>p.shardColor.startsWith(`hsl(${vase.vaseHue} ${vase.vaseSaturation}%`)));
});

test('hit blood jets scatter independently forwards and backwards and land on the correct floor', () => {
  for(const upper of [false,true])for(const dir of [-1,1]){
    Game.init({sandbox:true,social:true});const floor=upper?BRIDGE_Y:Game.gy,fx=Game.fx;
    fx.bloodField.state=0x12345678;fx.blood(480,floor-120,dir,120,1,floor,true);
    const drops=[...fx.bl];assert.ok(drops.length>30);
    assert.ok(drops.some(d=>d.vx*dir>0)&&drops.some(d=>d.vx*dir<0),'both forward spray and backsplatter exist');
    assert.ok(drops.some(d=>d.vy<0)&&drops.some(d=>d.vy>0));
    assert.ok(drops.every(d=>d.floor===floor&&d.venous&&Number.isFinite(d.tail)));
    assert.ok(drops.some(d=>d.shape==='jet')&&drops.some(d=>d.shape==='line')&&drops.some(d=>d.shape==='drop'));
    const ctx=makeCanvas().getContext('2d');fx.draw(ctx);assert.ok(ctx.stats.fillRect>drops.length*2,'jets have tapered pixel tails');
    for(let i=0;i<150;i++)fx.update(1/120);
    assert.ok(fx.bloodField.cells.size>0);assert.ok([...fx.bloodField.groups].some(g=>g.venousMass>0));
    for(const key of fx.bloodField.cells.keys()){
      const y=(key-Math.floor(key/1024)*1024-512)*3;
      assert.ok(y>=floor-6&&y<=floor+36,`drop landed at ${y} on floor ${floor}`);
    }
    for(let i=0;i<20;i++)fx.blood(480,floor-120,dir,120,1,floor);
    assert.ok(fx.bl.length<=400,'airborne effects remain bounded');
  }
});

test('blood drying begins at varied local pixels and progresses using irregular masks', () => {
  const patterns=new Set();
  for(const mode of ['inside','edge'])for(const seed of [1,42,12345,987654321]){
    const field=new BloodField(960,468,seed),group={cells:new Set(),drops:10,mass:100,venousMass:20,
      age:0,dryAfter:0,dryMode:mode,dryClock:0,dryCredit:0,dryHoles:new Set(),dryStartSize:0};
    field.groups.add(group);for(let x=100;x<110;x++)for(let y=150;y<160;y++)field.addCell(group,x,y);
    const before=new Set(group.cells);field.update(.6);
    const gone=[...before].filter(k=>!group.cells.has(k));assert.ok(gone.length>0&&gone.length<=5);
    assert.ok(Math.abs(gone.length+group.dryCredit-5)<1e-8,'unused credit is retained for the next mask');
    assert.ok(group.mass<100&&group.venousMass<20);assert.equal(field.version,1);
    if(mode==='inside')assert.equal(group.dryHoles.size,gone.length);
    patterns.add(`${mode}:${gone.sort((a,b)=>a-b).join(',')}`);
  }
  assert.ok(patterns.size>=6,'seeded rotations and local anchors produce visibly different drying patterns');
});

test('each shove enforces a longer six to nine second cooldown', () => {
  for(const value of [0,.5,.999]){
    Game.init({sandbox:true,social:true});const a=socialFighter(400,1,'walt'),b=socialFighter(480,-1,'jane');
    disableAI(a,b);const old=Math.random;try{Math.random=()=>value;assert.ok(a.startShove(b));}finally{Math.random=old;}
    assert.ok(a.shoveCD>=6&&a.shoveCD<=9);a.state='idle';assert.equal(a.startShove(b),false);
    a.shoveCD=0;assert.ok(a.startShove(b),'the character can shove again after the cooldown expires');
  }
});

test('locations: both simulations advance off camera and cannot see, strike, shoot or share blood across the wall', () => {
  Game.init({sandbox:true,social:true,locations:true});
  const inside=socialFighter(400,1,'walt','passive');disableAI(inside);inside.tripDecision=1000;
  const insideFx=Game.fx;
  Game.bindLocation('street');
  const outside=socialFighter(400,-1,'jane','evil');outside.tripDecision=outside.returnDecision=1000;
  const witness=socialFighter(520,-1,'saul','passive');witness.tripDecision=witness.returnDecision=1000;
  outside.socialDecision=.01;outside.autopilot.attackWait=0;
  const streetFx=Game.fx;
  assert.notEqual(streetFx,insideFx);assert.notEqual(Game.props,Game.worlds.arena.props);
  assert.equal(Game.findBestOpponent(outside),witness,'same-coordinate person in the other location is invisible');
  assert.equal(commandSocial(Game,outside,inside,'attack'),false);
  assert.equal(canConverse(Game,outside,inside),false);
  Game.bindLocation('arena');assert.equal(Game.findBestOpponent(inside),null);
  const t0=inside.t,u0=outside.t;let streetFight=false;
  for(let i=0;i<480;i++){
    Game.update(1/60);
    streetFight ||= !!outside.combatTarget||!!witness.combatTarget||witness.hp<100;
  }
  assert.ok(inside.t>t0+6&&outside.t>u0+6,'both clocks and bodies move while viewing the arena');
  assert.ok(streetFight,'an autonomous confrontation continues in the unseen street');
  assert.equal(inside.hp,100);assert.equal(inside.combatTarget,null);
  assert.equal(insideFx.bloodField.hasPuddles(),false);
  assert.equal(Game.viewLocation,'arena');
});

test('locations: resistant pull has a threshold, snaps automatically and retains independent vertical cameras', () => {
  Game.init({sandbox:true,social:true,locations:true});
  Game.camera.y=Game.camera.targetY=-360;
  assert.equal(Game.pullLocation(80),false);assert.equal(Game.viewLocation,'arena');
  assert.ok(Game.locationTransition.progress>0&&Game.locationTransition.progress<.13);
  Game.releaseLocationPull();Game.updateLocationTransition(2);
  assert.equal(Game.locationTransition.progress,0,'a short pull springs back');
  assert.equal(Game.pullLocation(151),true);assert.equal(Game.viewLocation,'street');
  assert.ok(Game.locationTransition.progress<.15,'the destination does not appear as an ordinary scroll');
  Game.updateLocationTransition(2);assert.equal(Game.locationTransition.progress,1);
  assert.equal(Game.camera.targetY,270,'street begins with its own vertical position');
  Game.camera.y=Game.camera.targetY=-700;
  assert.equal(Game.pullLocation(-151),true);Game.updateLocationTransition(2);
  assert.equal(Game.viewLocation,'arena');assert.equal(Game.camera.targetY,-360);
  Game.setViewLocation('street');Game.updateLocationTransition(2);assert.equal(Game.camera.targetY,-700);
});

test('locations: an actual doorway transfers a person and carried items, preserves friends, and allows a return', () => {
  Game.init({sandbox:true,social:true,locations:true});
  const f=socialFighter(115,1,'saul','passive'),friend=socialFighter(510,-1,'jane','good'),insideFx=Game.fx;
  disableAI(f,friend);f.tripDecision=friend.tripDecision=1000;
  assert.ok(befriend(Game,f,friend));
  const radio=propOnFloor('radio',115,Game.gy,.4);tick(.5);assert.ok(grabCarried(Game,f,radio));
  assert.ok(Game.requestTravel(f));
  advanceUntil(()=>f.location==='street',450);
  assert.ok(Game.worlds.street.fighters.includes(f));assert.ok(!Game.fighters.includes(f));
  assert.ok(Game.worlds.street.props.includes(radio));assert.ok(!Game.props.includes(radio));
  assert.equal(f.fx,Game.worlds.street.fx);assert.equal(radio.holder,f);
  assert.ok(friend.friends.has(f)&&f.friends.has(friend));
  for(let i=0;i<200;i++)Game.update(1/60);
  assert.ok(friend.friends.has(f)&&f.friends.has(friend),'off-screen friends are not pruned as removed people');
  Game.setViewLocation('street');Game.updateLocationTransition(2);
  advanceUntil(()=>!f.travelPlan,300);f.returnDecision=1000;friend.tripDecision=1000;
  assert.ok(Game.requestTravel(f));advanceUntil(()=>f.location==='arena',450);
  Game.bindLocation('arena');assert.ok(Game.fighters.includes(f)&&Game.props.includes(radio));
  assert.equal(f.fx,insideFx);assert.ok(friend.friends.has(f));
});

test('locations: a pair climbs from the arena, actually uses the upper door and holds a roof conversation', () => {
  Game.init({sandbox:true,social:true,locations:true});
  const a=socialFighter(320,1,'walt','passive'),b=socialFighter(600,-1,'jane','good');
  disableAI(a,b);a.tripDecision=0;b.tripDecision=1000;a.ambientRandom=()=>.1;b.ambientRandom=()=>.1;
  let jumping=false,climbing=false,door=false,chat=false;
  for(let i=0;i<3600;i++){
    Game.update(1/60);
    jumping ||= a.state==='lamp_jump'||b.state==='lamp_jump';
    climbing ||= a.state==='lamp_hang'||b.state==='lamp_hang';
    door ||= Game.doors.upper>0||Game.worlds.street.doors.upper>0;
    if(a.location==='street'&&b.location==='street'&&a.state==='social_chat'&&b.state==='social_chat'){chat=true;break;}
  }
  assert.ok(jumping&&climbing,'the pair reaches the bridge through real ropes');
  assert.ok(door,'the upper portal opened during the crossing');
  assert.ok(chat,JSON.stringify({a:[a.location,a.state,a.x,a.gy,a.travelPlan?.remaining],b:[b.location,b.state,b.x,b.gy,b.travelPlan?.remaining]}));
  assert.ok(a.onBridge&&b.onBridge&&a.gy===BRIDGE_Y&&b.gy===BRIDGE_Y);
});

test('locations: a street duel is a coordinated walk through the lower door, not a remote attack', () => {
  Game.init({sandbox:true,social:true,locations:true});
  const a=socialFighter(250,1,'walt','aggressive'),b=socialFighter(430,-1,'jane','passive');
  disableAI(a,b);a.tripDecision=b.tripDecision=1000;
  assert.ok(Game.offerOutsideFight(a,b));let fight=false;
  for(let i=0;i<2000;i++){
    Game.update(1/60);
    if(a.location!==b.location)assert.ok(!a.combatTarget&&!b.combatTarget,'no fighting through the portal');
    if(a.combatTarget===b||b.combatTarget===a){fight=true;break;}
  }
  assert.ok(fight,JSON.stringify({a:[a.location,a.state,a.x,a.travelPlan?.remaining],b:[b.location,b.state,b.x,b.travelPlan?.remaining]}));
  assert.equal(a.location,'street');assert.equal(b.location,'street');assert.equal(a.gy,Game.gy);assert.equal(b.gy,Game.gy);
});

test('locations: fire escape requires a jump, climbs continuously, and a real roof edge permits a fall', () => {
  Game.init({sandbox:true,social:true,locations:true});Game.bindLocation('street');
  const ladder=Game.lamps[0],edge=Math.round(Game.W*.55);
  const f=socialFighter(ladder.x,1,'walt','passive');f.tripDecision=f.returnDecision=1000;f.socialDecision=1000;
  assert.ok(ladder.ladder);assert.ok(ladder.y<Game.gy-250,'the bottom rung is above a standing person');
  assert.ok(f.startLampJump(ladder));let reached=false,grabbed=false,lastFeet=Game.gy;
  Game.bindLocation('arena');
  for(let i=0;i<900;i++){
    Game.update(1/60);
    const feet=f.gy-f.y;
    if(f.state==='lamp_hang'){grabbed=true;assert.ok(Math.abs(feet-lastFeet)<22,'climb is continuous');}
    lastFeet=feet;if(f.onBridge){reached=true;break;}
  }
  assert.ok(grabbed&&reached);assert.equal(f.gy,BRIDGE_Y);assert.ok(f.x>=edge);
  Game.bindLocation('street');
  f.x=edge-2;f.gy=BRIDGE_Y;f.y=0;f.onBridge=true;f.state='idle';f.vx=0;f.vy=0;f.buildRig(0);
  Game.updateStreetEdge(f);
  assert.equal(f.onBridge,false);assert.equal(f.gy,Game.gy);assert.ok(f.y>1000);
  assert.equal(f.state,'air');assert.ok(f.vy<0);
});

test('locations: only the real rooftop blocks projectiles and loose objects in open sky fall to the lot', () => {
  Game.init({sandbox:true,social:true,locations:true});Game.bindLocation('street');
  const edge=Math.round(Game.W*.55);
  assert.equal(Game.hasUpperSurface(edge-5),false);assert.equal(Game.hasUpperSurface(edge+5),true);
  assert.equal(Game.castRay(edge-30,BRIDGE_Y-60,0,1,null).surf,'floor');
  assert.equal(Game.castRay(edge+30,BRIDGE_Y-60,0,1,null).surf,'bridge');
  const p=Game.spawnPropAt(edge-100,BRIDGE_Y-60,'chair');assert.ok(p);assert.equal(p.floor,Game.gy);
  for(let i=0;i<240;i++)Game.update(1/60);
  assert.equal(p.floor,Game.gy);assert.ok(p.y>0,'no invisible roof catches the chair on the left');
});

test('locations: the door widens in one frame and the lamp cords render behind the bridge', () => {
  const g=makeCanvas().getContext('2d'),rects=[];g.fillRect=(...r)=>rects.push(r);
  drawDoor(g,100,468,false);const closed=rects[0][2];rects.length=0;
  drawDoor(g,100,468,true);const open=rects[0][2];
  assert.ok(open>closed+30,'open and closed widths are discrete, with no intermediate state');
  Game.init({sandbox:true,social:true,locations:true});
  const ctx=Game.ctx,draw=ctx.drawImage,images=[];
  try{ctx.drawImage=(image,...rest)=>{images.push(image);return draw.call(ctx,image,...rest);};Game.render();}
  finally{ctx.drawImage=draw;}
  const deck=images.indexOf(Game.upperBG),cord=images.indexOf(Game.lampLayer.canvas);
  assert.ok(cord>=0&&deck>cord,'the cord is painted before the bridge');
  assert.ok(images.lastIndexOf(Game.lampLayer.canvas)>deck,'the lamps themselves remain in the normal scene layer');
});

test('social arrival uses a stable side and never spins at 30, 60 or 120 FPS', () => {
  for(const dt of [1/30,1/60,1/120]){
    Game.init({sandbox:true,social:true});const a=socialFighter(450,1,'walt','passive'),b=socialFighter(450,-1,'jane','good');
    disableAI(a,b);assert.ok(commandSocial(Game,a,b,'chat'));
    let turns=0,dir=a.dir,started=false;
    for(let i=0;i<Math.ceil(6/dt);i++){
      Game.update(dt);if(a.dir!==dir){turns++;dir=a.dir;}
      if(a.state==='social_chat'){started=true;break;}
    }
    assert.ok(started,`conversation begins at ${1/dt} FPS`);assert.ok(turns<=2,`only purposeful turns: ${turns} at ${1/dt} FPS`);
  }
});

test('locations: ordinary autonomous people initiate outings and return without a camera following them', () => {
  Game.init({sandbox:true,social:true,locations:true});
  const people=[socialFighter(180,1,'walt','good'),socialFighter(370,1,'jane','passive'),
    socialFighter(570,-1,'saul','good'),socialFighter(760,-1,'chester','passive')];
  for(const f of people)f.socialDecision=.8+f.ambientRandom()*2;
  const seen=new Map(people.map(f=>[f,'arena']));let departures=0,returns=0,roofChats=0,doorOpens=0;
  for(let i=0;i<4800;i++){
    Game.update(1/30);
    if(Game.doors.upper>0||Game.doors.ground>0||Game.worlds.street.doors.upper>0||Game.worlds.street.doors.ground>0)doorOpens++;
    for(const f of people){
      if(seen.get(f)!==f.location){if(f.location==='street')departures++;else returns++;seen.set(f,f.location);}
      if(f.location==='street'&&f.onBridge&&f.state==='social_chat')roofChats++;
    }
  }
  assert.ok(departures>=2,`several real departures: ${departures}`);
  assert.ok(returns>=1,`at least one autonomous return: ${returns}`);
  assert.ok(roofChats>0,`roof chat should emerge without forcing the plan: ${JSON.stringify(people.map(f=>[f.location,f.state,f.hp]))}`);
  assert.ok(doorOpens>0);assert.equal(Game.viewLocation,'arena');
});

test('combat and social steering do not alternate direction every frame near walls and crowds', () => {
  for(const dt of [1/30,1/60,1/120]){
    Game.init({sandbox:true,social:true});
    const fighters=[socialFighter(75,1,'walt','aggressive'),socialFighter(190,-1,'jane','passive'),
      socialFighter(330,-1,'saul','good'),socialFighter(Game.W-80,-1,'chester','aggressive')];
    let elapsed=0,perSecond=new Map(fighters.map(f=>[f,0])),max=0,events=[];
    const dirs=new Map(fighters.map(f=>[f,f.dir]));
    for(let i=0;i<Math.ceil(18/dt);i++){
      Game.update(dt);elapsed+=dt;
      for(const f of fighters){
        if(f.dir!==dirs.get(f)){
          dirs.set(f,f.dir);
          if(['idle','run'].includes(f.state)){
            const count=(perSecond.get(f)||0)+1;perSecond.set(f,count);
            if(count>max){max=count;events=[f.id,f.state,f.autopilot.mode,f.socialGoal?.kind,Math.round(f.x),f.dir,+(i*dt).toFixed(2)];}
          }
        }
      }
      if(elapsed>=1){elapsed-=1;for(const f of fighters)perSecond.set(f,0);}
    }
    assert.ok(max<=5,`unnecessary spin rate ${max} at ${1/dt} FPS: ${JSON.stringify(events)}`);
  }
});


test('locations: touch long-press offers travel, and changing view closes the old scene menu', () => {
  const h=sandboxInputHarness();
  try{
    const f=socialFighter(340,1,'walt','passive');disableAI(f);f.tripDecision=1000;
    h.api.setPaused(true);
    const p=h.point(f.rig.head.x,f.rig.head.y);
    h.send('pointerdown',p,'touch');h.advance(500);h.send('pointerup',p,'touch');
    assert.equal(h.menu?.kind,'context');assert.equal(Game.objectMenu,f);
    assert.ok(h.menu.actions.some(a=>a.key==='travel'&&a.label==='Выйти на улицу'));
    assert.ok(h.api.socialCommand('travel'));assert.ok(f.travelPlan);
    assert.equal(Game.paused,true);assert.equal(f.location,'arena');
    h.send('pointerdown',p,'touch');h.advance(500);h.send('pointerup',p,'touch');
    assert.equal(h.menu?.kind,'context');
    h.windowListeners.get('keydown')({key:'ArrowLeft',target:{tagName:'BODY'},preventDefault(){}});
    assert.equal(Game.viewLocation,'street');assert.equal(h.menu,null);
    assert.equal(Game.worlds.arena.objectMenu,null,'a hidden scene is not left with a stale menu');
    assert.equal(Game.objectMenu,null);Game.updateLocationTransition(2);
    h.api.setPaused(false);advanceUntil(()=>f.location==='street',480);
  }finally{h.close();}
});

test('locations: explicit commands release both participants from a reserved outing', () => {
  Game.init({sandbox:true,social:true,locations:true});
  const a=socialFighter(310,1,'walt','passive'),b=socialFighter(440,-1,'jane','good');
  disableAI(a,b);a.tripDecision=0;b.tripDecision=1000;a.ambientRandom=()=>.1;
  Game.update(1/60);assert.ok(a.travelPlan&&b.travelPlan);assert.equal(a.travelPlan.trip,b.travelPlan.trip);
  assert.ok(commandSocial(Game,a,b,'chat'));assert.equal(a.travelPlan,null);assert.equal(b.travelPlan,null);
  advanceUntil(()=>a.state==='social_chat'&&b.state==='social_chat',300);
});

test('locations: pause, sound and cleanup controls apply to both independent worlds', async () => {
  const h=sandboxInputHarness();
  try{
    const audios=[];Game.audioFactory=()=>{const a={muted:false,paused:true,currentTime:0,
      play(){this.paused=false;return Promise.resolve();},pause(){this.paused=true;}};audios.push(a);return a;};
    const a=socialFighter(400,1,'walt','passive');disableAI(a);a.tripDecision=1000;
    const inside=propOnFloor('radio',250,Game.gy,.4);assert.ok(setRadio(Game,inside,true));
    Game.bindLocation('street');
    const b=socialFighter(400,1,'jane','passive');disableAI(b);b.tripDecision=b.returnDecision=1000;
    const outside=propOnFloor('radio',250,Game.gy,.4);assert.ok(setRadio(Game,outside,true));
    await Promise.resolve();assert.ok(inside.playing&&outside.playing);
    Game.bindLocation('arena');Game.update(1/60);
    const before=[a.t,b.t,Game.time,Game.worlds.street.time];
    h.api.setPaused(true);Game.update(2);
    assert.deepEqual([a.t,b.t,Game.time,Game.worlds.street.time],before);
    assert.ok(audios.every(audio=>audio.paused));assert.ok(inside.pausedByGame&&outside.pausedByGame);
    h.api.setSoundEnabled(false);assert.ok(audios.every(audio=>audio.muted));
    h.api.setPaused(false);await Promise.resolve();assert.ok(audios.every(audio=>!audio.paused&&audio.muted));
    h.api.setSoundEnabled(true);assert.ok(audios.every(audio=>!audio.muted));
    h.api.clearAll();
    for(const world of Object.values(Game.worlds)){assert.equal(world.fighters.length,0);assert.equal(world.props.length,0);}
    assert.ok(audios.every(audio=>audio.paused),'both radio elements are disposed');
    assert.equal(Game.hasFighter(a),false);assert.equal(Game.hasFighter(b),false);
  }finally{h.close();}
});

test('locations: a roof ragdoll and separate detached pieces fall only after crossing the edge', () => {
  Game.init({sandbox:true,social:true,locations:true});Game.bindLocation('street');
  const edge=Math.round(Game.W*.55),f=socialFighter(edge+20,-1,'walt','passive',true);
  disableAI(f);f.returnDecision=1000;f.toRagdoll(-420,40);let fell=false,startY=0;
  for(let i=0;i<360;i++){
    Game.update(1/60);
    if(!fell&&!f.onBridge){fell=true;startY=f.rag?.p.pel.y??f.rig.pel.y;assert.equal(f.gy,Game.gy);}
    if(fell&&(f.rag?.p.pel.y??f.rig.pel.y)>startY+160)break;
  }
  assert.ok(fell,'the pelvis really crosses the roof edge');
  assert.ok((f.rag?.p.pel.y??f.rig.pel.y)>startY+160,'the ragdoll descends instead of resting on an invisible bridge');
  // Construct real articulated pieces and put one across the edge. It must
  // fall independently even when the other pieces remain on the rooftop.
  const roof=socialFighter(edge+120,1,'jane','passive',true);disableAI(roof);
  roof.toRagdoll(0,0);const pieces=makeLaserPieces(roof,{dir:1,slope:0});assert.ok(pieces.length>1);
  const left=pieces[0],right=pieces[1],shift=edge-45-left.x;
  for(const n of left.nodes){n.x+=shift;n.px+=shift;}left.x+=shift;left.settled=true;
  updateGorePieces(pieces,1/30,Game.W,edge,Game.gy);
  assert.equal(left.floor,Game.gy);assert.equal(left.settled,false);
  assert.equal(right.floor,BRIDGE_Y,'a separate piece is still supported by the roof');
});

test('locations: people on the street autonomously jump onto the fire escape and visit the roof', () => {
  for(const pair of [false,true]){
    Game.init({sandbox:true,social:true,locations:true});Game.bindLocation('street');
    const ladder=Game.lamps[0],a=socialFighter(ladder.x-100,1,'walt','passive');
    const b=pair?socialFighter(ladder.x+180,-1,'jane','good'):null;
    disableAI(...[a,b].filter(Boolean));
    a.roofDecision=0;a.returnDecision=1000;a.socialDecision=1000;a.ambientRandom=()=>.1;
    if(b){b.roofDecision=b.returnDecision=b.socialDecision=1000;b.ambientRandom=()=>.5;}
    Game.bindLocation('arena');let jumped=false,grabbed=false,done=false;
    for(let i=0;i<3000;i++){
      Game.update(1/60);jumped ||= a.state==='lamp_jump';grabbed ||= a.state==='lamp_hang'&&a.lampRef===ladder;
      if(a.onBridge&&!a.travelPlan&&(!b||(b.onBridge&&!b.travelPlan&&a.state==='social_chat'&&b.state==='social_chat'))){done=true;break;}
    }
    assert.ok(jumped&&grabbed,`${pair?'pair':'solo'} used a real jump and climb`);
    assert.ok(done,`${pair?'pair':'solo'} completed the local roof visit without moving the camera`);
    assert.equal(a.location,'street');assert.equal(Game.viewLocation,'arena');
  }
});

test('locations: a real pistol shot hits only a target in its own simulation', () => {
  Game.init({sandbox:true,social:true,locations:true});
  const inside=socialFighter(400,-1,'jane','passive');disableAI(inside);inside.tripDecision=1000;
  Game.bindLocation('street');
  const shooter=socialFighter(200,1,'walt','passive'),outside=socialFighter(620,-1,'saul','passive');
  disableAI(shooter,outside);for(const f of [shooter,outside])f.returnDecision=f.roofDecision=1000;
  const gun=propOnFloor('pistol',200,Game.gy,.4);assert.ok(grabCarried(Game,shooter,gun));
  // Fire the actual muzzle sweep at torso height across both x coordinates.
  gun.x=shooter.x;gun.y=outside.rig.neck.y+9;gun.angle=0;gun.weaponFlip=1;
  assert.ok(spawnPistolShot(Game,shooter,gun));Game.bindLocation('arena');
  for(let i=0;i<30&&outside.hp===100;i++)Game.update(1/60);
  assert.ok(outside.hp<100,'the local target is actually hit');assert.equal(inside.hp,100);
  assert.equal(inside.bulletWounds.length,0);assert.equal(Game.bullets.length,0);
});

test('locations: a pending radio play request survives a carrier crossing the door', async () => {
  Game.init({sandbox:true,social:true,locations:true});let finish;
  Game.audioFactory=()=>({muted:false,currentTime:0,play(){return new Promise(resolve=>{finish=resolve;});},pause(){}});
  const f=socialFighter(115,1,'saul','passive');disableAI(f);f.tripDecision=1000;
  const radio=propOnFloor('radio',115,Game.gy,.4);assert.ok(grabCarried(Game,f,radio));
  assert.ok(setRadio(Game,radio,true));assert.equal(radio.pending,true);assert.ok(Game.requestTravel(f));
  advanceUntil(()=>f.location==='street',450);assert.equal(Game.location,'arena');
  finish();await Promise.resolve();assert.equal(radio.pending,false);assert.equal(radio.playing,true);
  assert.ok(Game.hasProp(radio));assert.equal(radio.holder,f);
});
