// @ts-nocheck
/* ============================ NPC BRAIN LAYER ============================
   The combat and social controllers each decide a single frame in isolation.
   This layer sits on top of both and gives an NPC continuity of intent, the
   thing that made the old brain look drunk:

   - commitment: a chosen course of action has a minimum lifetime, so an NPC
     cannot flip direction ten times a second or abandon a plan on frame one;
   - steering with hysteresis: a wall is approached from a side, and the side
     is kept until the NPC is clearly free, so nobody runs into a corner,
     turns around, walks back and repeats;
   - a stall detector: if the body barely moved for a while, the current plan
     is dropped and something genuinely different happens instead of grinding;
   - personality: a role, an attention span, a temper and a repertoire of
     readable "bits" that fire in unusual situations. This is where the game
     gets its absurd streak: a bystander films a duel with a phone, someone
     drags a chair to watch, a coward hides behind the tub and peeks out,
     a winner dusts off their shoulders. Bits never replace combat, they only
     dress the pauses in it.

   Everything here is deterministic per fighter and uses the fighter's own
   ambient stream, never Math.random, so combat rolls and seeded tests stay
   untouched. */
export const ROLES = {
  brawler:   { label: 'brawler',   patience: .55, temper: 1.25, boldness: 1.2, chatter: .25, bits: ['taunt', 'dare', 'spit'] },
  showman:   { label: 'showman',   patience: .45, temper: .95,  boldness: .9,  chatter: 1.3, bits: ['taunt', 'bow', 'dance', 'pose'] },
  coward:    { label: 'coward',    patience: .3,  temper: .6,   boldness: .45, chatter: .7,  bits: ['flinch', 'peek', 'hide'] },
  bully:     { label: 'bully',     patience: .5,  temper: 1.45, boldness: 1.05, chatter: .8, bits: ['taunt', 'shove_air', 'laugh'] },
  observer:  { label: 'observer',  patience: .8,  temper: .5,   boldness: .55, chatter: .5,  bits: ['film', 'comment', 'clap'] },
  instigator:{ label: 'instigator',patience: .6,  temper: .8,   boldness: .75, chatter: 1.1,  bits: ['goad', 'comment', 'pose'] },
};
// Fixed roles per character keep the cast recognisable from fight to fight.
const CAST = {
  jane: 'brawler', negan: 'bully', homelander: 'showman', walt: 'observer',
  saul: 'instigator', chester: 'showman', hector: 'observer', tubtrooper: 'coward',
};
const TAU = Math.PI * 2;
// Situations that matter to the layer.
export const SITUATIONS = ['duel', 'brawl', 'knockdown', 'hanging', 'raid', 'chat', 'music', 'alone'];

/** Deterministic per-fighter stream, independent of Math.random. */
function rand(f) { return f.ambientRandom ? f.ambientRandom() : .5; }
function between(f, a, b) { return a + rand(f) * (b - a); }

export function createBrain(f) {
  return {
    role: CAST[f.skin] || (f.behavior === 'evil' ? 'bully' : f.behavior === 'aggressive' ? 'brawler' : f.behavior === 'good' ? 'showman' : 'observer'),
    commit: null,            // { key, until, reason }
    steering: { dir: 0, until: 0, wall: 0 },
    stall: { x: f.x, y: f.y, t: 0, strikes: 0, cool: 0 },
    bit: null,               // { kind, until, started, target }
    bitCool: between(f, 3, 9),
    temper: between(f, .8, 1.2),
    attention: between(f, 1.4, 2.6),
    lastSituation: 'alone',
    quips: 0,
  };
}

/** How long the current plan must survive before another may replace it. */
export function commitFor(f, brain, key, seconds) {
  if (!brain.commit || brain.commit.key !== key) {
    brain.commit = { key, until: (f.t || 0) + seconds, reason: key };
  }
  return brain.commit;
}
export function stillCommitted(f, brain, key) {
  return !!brain.commit && brain.commit.key === key && (f.t || 0) < brain.commit.until;
}
export function breakCommit(brain) { if (brain) brain.commit = null; }

/* ----------------------------- steering ----------------------------- */
// Return a direction that respects the wall the NPC already committed to.
// `want` is the naive direction, `room` how much space is left that way.
// Reports how much room there is in the requested direction and whether the
// NPC has already hugged that wall. It never rewrites the caller's intent: the
// individual controllers own their logic and tests, this only informs them.
export function roomFor(f, brain, want, margin = 90) {
  const s = brain.steering, now = f.t || 0;
  const room = want > 0 ? f.maxX - f.x : f.x - f.minX;
  const wall = room < margin ? Math.sign(want) : 0;
  // Keep the remembered wall until the NPC is clearly away from it, so a body
  // that ends up in a corner cannot forget how it got there.
  if (wall) { s.wall = wall; s.until = now + .6; }
  else if (s.wall && room > margin * 2.2) s.wall = 0;
  const blocked = !!want && s.wall === Math.sign(want);
  if (Math.sign(want) !== s.dir) { s.dir = Math.sign(want); s.until = now + between(f, .35, .8); }
  return { room, wall, blocked, againstWall: room < 26 };
}
// Kept for callers that want a usable direction: the raw intent unless it
// would push into the corner the NPC already committed to.
export function steer(f, brain, want, margin = 90) {
  if (!want) return 0;
  const info = roomFor(f, brain, want, margin);
  if (info.againstWall) return -Math.sign(want);
  return want;
}

/* ------------------------------ stall ------------------------------- */
// A body that pushes a wall for a second should stop trying. Detection counts
// both displacement and the number of times the same plan restarted.
export function noteStall(f, brain, dt) {
  const s = brain.stall;
  s.t += dt;
  if (s.t < .5) return false;
  const moved = Math.hypot(f.x - s.x, f.y - s.y);
  const pushing = !!f.ctrl?.mx && Math.abs(f.vx) < 22;
  s.t = 0;
  if (moved < 12 && (pushing || s.strikes >= 2)) s.strikes++; else s.strikes = 0;
  s.x = f.x; s.y = f.y;
  s.cool = Math.max(0, s.cool - .5);
  if (s.strikes >= 2 && s.cool <= 0) {
    s.strikes = 0; s.cool = between(f, 2.2, 4.2);
    return true;
  }
  return false;
}

/* --------------------------- situations ----------------------------- */
export function readSituation(game, f) {
  const others = (game.fighters || []).filter(o => o !== f && o.hp > 0 && o.visible);
  const sameFloor = others.filter(o => Math.abs(o.gy - f.gy) < 40);
  const fighting = others.filter(o => o.combatTarget || o.state === 'attack');
  // `others` excludes the fighter itself, so a duelist must be counted in.
  const engaged = fighting.length + (f.combatTarget || f.state === 'attack' ? 1 : 0);
  const duel = engaged === 2;
  const brawl = engaged >= 3;
  const knocked = sameFloor.some(o => ['ragdoll', 'getup'].includes(o.state));
  const hanging = others.some(o => o.state === 'lamp_hang');
  const raid = (game.ducks || []).length > 0 || (game.cars || []).length > 0;
  const chat = sameFloor.filter(o => ['social_chat', 'social_sit', 'social_broadcast'].includes(o.state)).length;
  const music = (game.props || []).some(p => p.kind === 'radio' && p.playing);
  if (duel) return 'duel';
  if (brawl) return 'brawl';
  if (raid) return 'raid';
  if (hanging) return 'hanging';
  if (knocked) return 'knockdown';
  if (chat) return 'chat';
  if (music) return 'music';
  return 'alone';
}

/* ------------------------------ bits -------------------------------- */
// Small readable actions. They set only the controls the controllers ignore
// while a bit plays, so the normal brain resumes the moment it ends.
const BIT_DURATION = {
  taunt: 1.1, bow: 1.3, dance: 1.6, pose: 1.0, laugh: 1.2, spit: .7,
  flinch: .6, peek: .9, hide: 1.4, film: 2.2, comment: 1.4, clap: 1.2,
  goad: 1.3, dare: 1.2, shove_air: .8,
};
// Text gives the bit a punchline; moods are drawn by the existing renderer.
const BIT_LINES = {
  taunt: ['Blah!', 'Ну?!', 'Давай-давай'], bow: ['Браво!'], pose: ['...'],
  laugh: ['Ха!'], dare: ['Слабо?'], goad: ['@3#$@$'], comment: ['Ого.'], spit: ['Тьфу'],
};
const SITUATION_BITS = {
  duel: ['taunt', 'cheer', 'goad', 'film'],
  brawl: ['film', 'cheer', 'comment', 'hide'],
  knockdown: ['laugh', 'clap', 'comment', 'taunt'],
  hanging: ['film', 'comment', 'goad'],
  raid: ['flinch', 'hide', 'comment'],
  chat: ['comment', 'laugh'],
  music: ['dance', 'pose'],
  alone: ['spit', 'pose', 'dance'],
};

export function canBit(f, brain, game) {
  if (game?.classic || !f || f.hp <= 0 || brain.bit) return false;
  if (!['idle', 'run'].includes(f.state)) return false;
  if (f.combatTarget || f.heldProp || f.carriedProp?.kind === 'pistol') return false;
  // Bits are floor theatre. A narrow bridge and the middle of a jump need the
  // navigator, not a showman.
  if (f.onBridge || f.y > 5) return false;
  if ((f.t || 0) < brain.bitCool) return false;
  return true;
}

export function startBit(game, f, brain, kind, target = null) {
  if (game?.classic || !kind) return false;
  brain.bit = { kind, until: (f.t || 0) + (BIT_DURATION[kind] || 1), started: f.t || 0, target };
  brain.bitCool = (f.t || 0) + between(f, 4, 11) / (ROLES[brain.role]?.chatter || .6);
  const lines = BIT_LINES[kind];
  if (lines && game.socialSpeech) {
    const text = lines[Math.floor(rand(f) * lines.length) % lines.length];
    const head = f.rig?.head;
    if (head) {
      game.socialSpeech.push({ x: head.x, y: head.y - 30, age: 0, life: 1.2, speed: 26, text });
      if (game.socialSpeech.length > 48) game.socialSpeech.shift();
    }
  }
  return true;
}

/** Pick and run one bit that suits the current situation. */
export function maybeBit(game, f, brain) {
  if (!canBit(f, brain, game)) return false;
  const situation = brain.lastSituation;
  const pool = (SITUATION_BITS[situation] || SITUATION_BITS.alone).filter(k => k !== 'hide' || ROLES[brain.role].boldness < .8);
  const choice = pool[Math.floor(rand(f) * pool.length) % pool.length];
  // Cowards flinch at raids even if that is not their usual register.
  const kind = situation === 'raid' && ROLES[brain.role].boldness < .7 ? 'hide' : choice;
  return startBit(game, f, brain, kind);
}

/* --------------------------- bit playback --------------------------- */
// Returns true while a bit owns the body. The caller must still run the normal
// controller afterwards (for attacks and physics) but may skip pathing.
export function playBit(f, brain, game, dt) {
  if (game?.classic) return false;
  const bit = brain.bit;
  if (!bit) return false;
  const now = f.t || 0, age = now - bit.started, dur = bit.until - bit.started;
  if (now >= bit.until || f.hp <= 0 || !['idle', 'run'].includes(f.state)) { brain.bit = null; return false; }
  const c = f.ctrl; c.mx = 0; c.run = false; c.punch = false; c.jump = false; c.noFace = !bit.target;
  // Bits never drive the movement controls with a per-frame oscillation: a
  // body changing direction every frame is exactly the drinking-bird walk the
  // old brain was criticised for. Each bit picks one side and keeps it.
  switch (bit.kind) {
    case 'bow': c.crouch = age > dur * .4 && age < dur * .75; break;
    case 'laugh': c.crouch = true; break;
    case 'hide': c.crouch = true; c.mx = f.x < (f.minX + f.maxX) / 2 ? -1 : 1; break;
    case 'flinch': c.mx = f.dir * .6; break;
    case 'pose': c.noFace = true; break;
    case 'dance': c.noFace = true; break;   // the footwork is drawn, not driven
    case 'film': case 'clap': case 'comment': case 'goad': case 'dare': case 'spit': break;
    default: break;
  }
  return true;
}

/* ----------------------------- update ------------------------------- */
export function updateBrain(game, f, dt) {
  const brain = f.brain || (f.brain = createBrain(f));
  const now = f.t || 0;
  const situation = readSituation(game, f);
  if (situation !== brain.lastSituation) {
    brain.lastSituation = situation;
    // A changed situation is allowed to cut a bit short, never a commitment.
    if (brain.bit && situation !== 'alone') brain.bit = null;
  }
  // Only a body that its controller is actually trying to move can be stalled:
  // a fighter who is told to stand still is not stuck, he is posing.
  const stalled = !!(f.ctrl && f.ctrl.mx) && noteStall(f, brain, dt);
  if (stalled) {
    breakCommit(brain);
    // Turn away from the wall that is in the way, and let a different plan
    // take over immediately; repeating the same push is what looked broken.
    brain.steering.wall = -brain.steering.wall || 1;
    brain.steering.until = now + .6;
    brain.nudge = now + .5;
    if (!brain.bit && game.socialMode !== true && !game.classic) {
      // In combat, a stuck fighter is better served by backing off and having
      // a look; in the sandbox the moment is worth a little theatre.
      startBit(game, f, brain, situation === 'raid' ? 'flinch' : 'taunt');
    }
  }
  return { situation, stalled };
}

/** Is this fighter's body currently owned by a scripted bit? */
export function bitActive(f) { return !!f?.brain?.bit; }

/* --------------------------- drawing ------------------------------- */
// Small pixel props of the bits: a phone held up, clapping hands, a raised
// brow. They are drawn in the same limited palette as the fighters.
export function drawBits(g, game) {
  for (const f of game.fighters) {
    const brain = f?.brain, bit = brain?.bit;
    if (!bit || !f.visible || !f.rig) continue;
    const head = f.rig.head, age = (f.t || 0) - bit.started;
    if (bit.kind === 'film') {
      const hand = f.rig.wN;
      g.save();
      g.fillStyle = '#16161b'; g.fillRect(Math.round(hand.x - 5), Math.round(hand.y - 16), 10, 16);
      g.fillStyle = '#2c3b47'; g.fillRect(Math.round(hand.x - 3), Math.round(hand.y - 13), 6, 10);
      g.fillStyle = 'rgba(190,225,240,.75)'; g.fillRect(Math.round(hand.x - 2), Math.round(hand.y - 12), 4, 8);
      g.fillStyle = '#e8e2d2'; g.fillRect(Math.round(hand.x - 5), Math.round(hand.y - 20), 10, 2);
      g.restore();
    } else if (bit.kind === 'clap') {
      const beat = Math.sin(age * 14);
      g.save(); g.fillStyle = '#d9c9a8';
      g.fillRect(Math.round(head.x - 14 + beat * 2), Math.round(head.y + 44), 5, 5);
      g.fillRect(Math.round(head.x + 9 - beat * 2), Math.round(head.y + 44), 5, 5);
      g.restore();
    } else if (bit.kind === 'taunt' || bit.kind === 'goad' || bit.kind === 'dare') {
      // A small "come on" hand wave in front of the chest.
      const wave = Math.sin(age * 13) * 3;
      g.save(); g.fillStyle = '#d9c9a8';
      g.fillRect(Math.round(head.x + f.dir * (18 + wave)), Math.round(head.y + 26), 5, 5);
      g.restore();
    } else if (bit.kind === 'hide') {
      g.save(); g.globalAlpha = .8; g.fillStyle = '#b9c6a8';
      g.fillRect(Math.round(head.x - 3), Math.round(head.y - 4 + Math.sin(age * 9) * 1), 6, 2);
      g.restore();
    }
  }
}
