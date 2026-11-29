// @ts-nocheck
// Wooden sandbox props. Intact furniture and its broken pieces are built from
// the same boards, so fracture releases the actual visible parts in place.
export type PropKind = 'crate' | 'table' | 'chair';
export const PROP_KINDS = ['crate', 'table', 'chair'] as const;
export const CHAIR_RELEASE = 1.12;
export const CHAIR_THROW_DURATION = 1.46;
const STEP = 1 / 120, GRAVITY = 1800;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const PALETTES = [
  ['#493020','#9b6b41','#bb8955','#774a2c'],
  ['#493020','#af7b4a','#d0a068','#805534'],
  ['#493020','#80583a','#a9784e','#64412c'],
  ['#493020','#bd8a55','#d8a971','#8d5f3b'],
  ['#493020','#946943','#bd9060','#704a31'],
];
let nextId = 1;

function board(x, y, w, h, shade = 0, group = 0, angle = 0) {
  return { x, y, w, h, shade, group, angle };
}
function makeParts(kind, w, h) {
  if (kind === 'crate') {
    const parts = [], n = 5, bw = (w - 5) / n;
    for (let i = 0; i < n; i++)
      parts.push(board(-w / 2 + 2.5 + bw * (i + .5), 0, bw - 1, h - 5, i % 3));
    parts.push(board(0, -h * .34, w - 4, 7, 1));
    parts.push(board(0, h * .34, w - 4, 7, 1));
    const dx = w * .73, dy = h * .59;
    parts.push(board(0, 0, Math.hypot(dx, dy), 7, 2, 0, -Math.atan2(dy, dx)));
    return parts;
  }
  if (kind === 'table') {
    // Each half consists of its own half of the top and one leg. On fracture
    // those same two rigid assemblies are released rather than replaced.
    return [
      board(-w * .36, h * .08, 11, h * .79, 2, -1),
      board(w * .36, h * .08, 11, h * .79, 2, 1),
      board(-w * .25, -h * .42, w / 2, h * .16, 0, -1),
      board(w * .25, -h * .42, w / 2, h * .16, 1, 1),
    ];
  }
  // Side-view wooden chair: a tall back, a seat and two legs. The grip is at
  // the upper end of the back, not at the centre of a floating sprite.
  return [
    board(-w * .39, -h * .13, 8, h * .72, 2),
    board(-w * .14, -h * .39, w * .58, 8, 0),
    board(-w * .14, -h * .22, w * .58, 7, 1),
    board(0, h * .035, w * .9, 10, 0),
    board(-w * .31, h * .28, 8, h * .44, 2),
    board(w * .31, h * .28, 8, h * .44, 1),
  ];
}
function makeProp(kind, x, y, floor, random = Math.random) {
  let w, h;
  if (kind === 'crate') { h = 70 + random() * 30; w = h * (.88 + random() * .25); }
  else if (kind === 'table') { w = 160 + random() * 18; h = 82 + random() * 9; }
  else { w = 60 + random() * 8; h = 91 + random() * 8; }
  const palette = PALETTES[Math.min(PALETTES.length - 1, Math.floor(random() * PALETTES.length))];
  return {
    id: nextId++, kind, x, y, floor, w, h, angle: 0, spin: 0, vx: 0, vy: 0,
    mass: kind === 'crate' ? .8 : kind === 'table' ? 1.7 : .65,
    hp: kind === 'crate' ? 29 : kind === 'table' ? 96 : 76,
    maxHp: kind === 'crate' ? 29 : kind === 'table' ? 96 : 76,
    breakSpeed: kind === 'crate' ? 620 : kind === 'table' ? 1120 : 1300,
    palette, parts: makeParts(kind, w, h), broken: false, holder: null,
    impactLock: 0, thrownBy: null, throwTime: 0, hitIds: new Set(),
    frameDX: 0, frameDY: 0,
  };
}
export function propBounds(p) {
  // A released diagonal brace retains its own local angle. Calculate its
  // actual oriented rectangle rather than rotating an already-expanded AABB.
  const part=p.kind==='fragment'&&p.parts.length===1?p.parts[0]:null;
  const angle=(p.angle||0)+(part?.angle||0), w=part?.w||p.w, h=part?.h||p.h;
  const c = Math.abs(Math.cos(angle)), s = Math.abs(Math.sin(angle));
  const ex = (w * c + h * s) / 2, ey = (h * c + w * s) / 2;
  return { left: p.x - ex, right: p.x + ex, top: p.y - ey, bottom: p.y + ey, ex, ey };
}

export function spawnProp(game, kind, x, y, bridgeY, worldTop) {
  if (!PROP_KINDS.includes(kind) || !Number.isFinite(x) || !Number.isFinite(y)) return null;
  const upper = y <= bridgeY, floor = upper ? bridgeY : game.gy;
  const ceiling = upper ? worldTop : bridgeY + 18;
  const p = makeProp(kind, x, y, floor);
  p.x = clamp(x, 70 + p.w / 2, game.W - 70 - p.w / 2);
  p.y = clamp(y, ceiling + p.h / 2 + 2, floor - p.h / 2);
  // Clicking the same place repeatedly stacks things rather than starting
  // deeply interpenetrating bodies. Subsequent motion uses real gravity.
  for (let i = 0; i < game.props.length + 1; i++) {
    const a = propBounds(p);
    const overlaps = game.props.filter(q => !q.broken && !q.holder && q.floor === floor).map(propBounds)
      .filter(b => a.right > b.left + 2 && a.left < b.right - 2 && a.bottom > b.top && a.top < b.bottom);
    if (!overlaps.length) break;
    p.y = Math.min(...overlaps.map(b => b.top)) - p.h / 2 - .5;
  }
  if (p.y - p.h / 2 < ceiling) return null;
  game.props.push(p);
  return p;
}

function paintBoard(g, part, palette) {
  const { w, h } = part, horizontal = w >= h;
  const [edge, mid, light, dark] = palette;
  g.save(); g.translate(part.x, part.y); g.rotate(part.angle || 0);
  g.fillStyle = edge; g.fillRect(-w/2, -h/2, w, h);
  g.fillStyle = part.shade === 2 ? dark : mid;
  g.fillRect(-w/2+1.5, -h/2+1.5, Math.max(0,w-3), Math.max(0,h-3));
  g.fillStyle = light;
  if (horizontal) {
    g.fillRect(-w/2+2, -h/2+2, Math.max(0,w-4), Math.max(1,Math.min(2,h/5)));
    g.fillStyle = dark;
    if (h > 7) g.fillRect(-w*.29, h*.12, w*.48, 1.5);
    if (w > 20) { g.fillRect(-w/2+5,-1,2,2); g.fillRect(w/2-7,-1,2,2); }
  } else {
    g.fillRect(-w/2+2, -h/2+2, Math.max(1,Math.min(2,w/5)), Math.max(0,h-4));
    g.fillStyle = dark;
    if (w > 7) { g.fillRect(w*.12,-h*.29,1.5,h*.45); g.fillRect(-w*.12,h*.08,1,h*.24); }
    if (h > 20) { g.fillRect(-1,-h/2+5,2,2); g.fillRect(-1,h/2-7,2,2); }
  }
  g.restore();
}
export function drawProp(g, p) {
  if (!p || p.broken) return;
  g.save(); g.translate(p.x, p.y); g.rotate(p.angle || 0);
  for (const part of p.parts) paintBoard(g, part, p.palette);
  g.restore();
}
export function drawProps(g, game) {
  for (const p of game.propDebris) drawProp(g, p);
  for (const p of game.props) if (!p.holder) drawProp(g, p);
}
export function drawPropPreview(canvas, kind) {
  if (!canvas || !PROP_KINDS.includes(kind)) return;
  const g = canvas.getContext('2d'); if (!g) return;
  const p = makeProp(kind, 0, 0, 0, () => .5);
  const scale = Math.min((canvas.width - 12) / p.w, (canvas.height - 12) / p.h);
  g.clearRect(0,0,canvas.width,canvas.height);
  g.save(); g.imageSmoothingEnabled = false;
  g.translate(canvas.width / 2, canvas.height / 2); g.scale(scale, scale);
  drawProp(g,p); g.restore();
}

function rotate(x, y, a) {
  const c = Math.cos(a), s = Math.sin(a);
  return { x: x*c-y*s, y: x*s+y*c };
}
function fragmentFrom(p, parts, cx, cy, w, h, impulse, index) {
  const center = rotate(cx,cy,p.angle), spread = rotate(cx / Math.max(1,p.w),cy / Math.max(1,p.h),p.angle);
  return {
    id: nextId++, kind: 'fragment', sourceKind: p.kind, sourceId: p.id,
    x: p.x+center.x, y: p.y+center.y, floor: p.floor, w, h,
    angle: p.angle, spin: p.spin + (index % 2 ? 1 : -1) * (1.6 + impulse * .003),
    // At an impact the floor reacts against the falling crate. Preserve its
    // sideways momentum, but send the released boards outward and slightly
    // upward instead of driving every piece straight into the floor at once.
    vx: p.vx*.8 + spread.x * impulse * .62 + (index % 2 ? 25 : -25),
    vy: (p.vy>100 ? -p.vy*.14 : p.vy*.6) + spread.y * impulse * .16 - 55 - (index % 3) * 12,
    mass: .16, palette: p.palette, parts: parts.map(part => ({...part, x:part.x-cx, y:part.y-cy})),
    broken: false, impactLock: 0, pinTime: 0, pinnedBy: null, frameDX:0, frameDY:0,
  };
}
export function breakProp(game, p, impulse = 250) {
  if (!p || p.broken || p.holder) return false;
  p.broken = true; p.thrownBy = null;
  const pieces = [];
  if (p.kind === 'table') {
    for (const [i, side] of [-1, 1].entries()) {
      const cx = side * p.w * .25;
      pieces.push(fragmentFrom(p,p.parts.filter(part => part.group === side),cx,0,p.w/2,p.h,impulse,i));
    }
  } else {
    p.parts.forEach((part,i) => {
      // The part's angle stays on the board itself. The fragment's extent is
      // its rotated local rectangle, so the picture is unchanged at release.
      const c = Math.abs(Math.cos(part.angle || 0)), s = Math.abs(Math.sin(part.angle || 0));
      const w = part.w*c + part.h*s, h = part.h*c + part.w*s;
      pieces.push(fragmentFrom(p,[part],part.x,part.y,w,h,impulse,i));
    });
  }
  game.propDebris.push(...pieces);
  if (game.propDebris.length > 240) game.propDebris.splice(0,game.propDebris.length-240);
  if (game.fx?.puff) game.fx.puff(p.x,p.y,5,.55);
  if (game.propSound) game.propSound(p.x,p.y,.8);
  return true;
}
function impact(game, p, speed) {
  if (!p || p.kind === 'fragment' || p.broken || p.holder || speed < 180 || p.impactLock > 0) return;
  p.impactLock = .18;
  if (speed >= p.breakSpeed) { breakProp(game,p,speed); return; }
  if (speed > p.breakSpeed * .56) {
    p.hp -= (speed-p.breakSpeed*.56)*.045;
    if (p.hp <= 0) breakProp(game,p,speed);
  }
  if (game.propSound && speed > 260) game.propSound(p.x,p.y,clamp(speed/1200,.15,.55));
}

function collideFloor(game, p, h) {
  let b = propBounds(p);
  const left = 70, right = game.W-70;
  if (b.left < left) { p.x += left-b.left; if (p.vx < 0) { impact(game,p,-p.vx); p.vx = -p.vx*.2; p.spin *= .7; } }
  if (b.right > right) { p.x -= b.right-right; if (p.vx > 0) { impact(game,p,p.vx); p.vx = -p.vx*.2; p.spin *= .7; } }
  b = propBounds(p);
  if (b.bottom < p.floor) return false;
  const speed = Math.max(0,p.vy);
  p.y -= b.bottom-p.floor;
  if (speed > 35) {
    impact(game,p,speed);
    p.vy = speed > 95 ? -speed*.12 : 0;
  } else p.vy = 0;
  p.vx *= Math.exp(-5*h);
  // Floor friction turns a loose board naturally onto a broad side. Intact
  // props remain upright unless a real collision gives them angular momentum.
  let nearest = Math.round(p.angle/(Math.PI/2))*(Math.PI/2);
  if (p.kind==='fragment' && p.parts.length===1) {
    // A free plank lands on its broad face, not balanced forever on an end.
    const part=p.parts[0], base=(part.w>=part.h?0:Math.PI/2)-(part.angle||0);
    nearest=base+Math.round((p.angle-base)/Math.PI)*Math.PI;
  }
  p.spin += (nearest-p.angle)*24*h;
  p.spin *= Math.exp(-7*h);
  if (Math.abs(p.spin) < .08 && Math.abs(nearest-p.angle) < .008) { p.angle=nearest; p.spin=0; }
  return true;
}
function solvePair(game, a, b) {
  if (a.broken || b.broken || a.floor !== b.floor || a.holder || b.holder ||
      (a.kind === 'fragment' && b.kind === 'fragment')) return;
  const A=propBounds(a), B=propBounds(b);
  const ox=Math.min(A.right,B.right)-Math.max(A.left,B.left);
  const oy=Math.min(A.bottom,B.bottom)-Math.max(A.top,B.top);
  if (ox <= 0 || oy <= 0) return;
  if (oy <= ox) {
    const upper=a.y<b.y?a:b, lower=upper===a?b:a;
    const closing=Math.max(0,upper.vy-lower.vy);
    // Correct upwards against a stack, preserving the planted lower object.
    upper.y-=oy+.001;
    if (closing>0) {
      impact(game,upper,closing); impact(game,lower,closing * Math.min(1,upper.mass/lower.mass));
      upper.vy=lower.vy-Math.min(35,closing*.05);
      if (Math.abs(upper.vy)<20) upper.vy=0;
      upper.vx=lerp(upper.vx,lower.vx,.08);
    }
  } else {
    const left=a.x<b.x?a:b, right=left===a?b:a;
    const closing=Math.max(0,left.vx-right.vx);
    const total=left.mass+right.mass;
    left.x-=ox*right.mass/total; right.x+=ox*left.mass/total;
    if (closing>0) {
      impact(game,left,closing); impact(game,right,closing);
      const v=(left.vx*left.mass+right.vx*right.mass)/total;
      left.vx=lerp(left.vx,v,.75); right.vx=lerp(right.vx,v,.75);
      if (closing>400) { left.spin-=.35; right.spin+=.35; }
    }
    // Side separation must not push a crate through the arena's wall.
    let L=propBounds(left), R=propBounds(right);
    if (L.left<70) { const d=70-L.left;left.x+=d;right.x+=d; }
    if (R.right>game.W-70) { const d=R.right-(game.W-70);left.x-=d;right.x-=d; }
  }
}
function segmentBox(x0,y0,x1,y1,left,top,right,bottom) {
  let lo=0, hi=1;
  for (const [p,d,min,max] of [[x0,x1-x0,left,right],[y0,y1-y0,top,bottom]]) {
    if (Math.abs(d)<1e-8) { if (p<min || p>max) return false; continue; }
    let a=(min-p)/d,b=(max-p)/d;if(a>b)[a,b]=[b,a];
    lo=Math.max(lo,a);hi=Math.min(hi,b);if(lo>hi)return false;
  }
  return true;
}
function hitThrownChair(game,p,oldX,oldY) {
  if (p.kind!=='chair' || !p.thrownBy || p.holder || p.broken || p.throwTime>2.5) return;
  const speed=Math.hypot(p.vx,p.vy); if (speed<170) return;
  const box=propBounds(p), ex=Math.min(box.ex,42), ey=Math.min(box.ey,55);
  for (const f of game.fighters) {
    if (f===p.thrownBy || f.hp<=0 || !f.visible || !f.rig || f.state==='spawn' ||
        p.hitIds.has(f.id) || Math.abs(f.gy-p.floor)>30 || game.areAllies(f,p.thrownBy)) continue;
    const R=f.rig;
    const left=Math.min(R.pel.x,R.head.x)-24,right=Math.max(R.pel.x,R.head.x)+24;
    const top=Math.min(R.head.y-25,R.pel.y-18),bottom=Math.max(R.aN.y,R.aF.y,R.pel.y)+12;
    if (!segmentBox(oldX,oldY,p.x,p.y,left-ex,top-ey,right+ex,bottom+ey)) continue;
    p.hitIds.add(f.id);
    const dir=Math.sign(p.vx)||p.thrownBy.dir;
    f.takeChairHit(p,dir,speed);
    p.vx*=.38; p.vy=Math.min(p.vy,-90); p.spin+=dir*2;
    // Hitting a person is cushioned: a thrown chair normally remains usable.
    p.hp-=8;
    if (p.hp<=0) breakProp(game,p,speed*.3);
    if (game.propSound) game.propSound(p.x,p.y,.65);
    break;
  }
}
export function updateProps(game, dt) {
  if (!(dt>0) || (!game.props.length && !game.propDebris.length)) return;
  for (const p of game.props) {
    p.frameX=p.x; p.frameY=p.y;
    if (p.holder && (!game.fighters.includes(p.holder) || p.holder.hp<=0 ||
        p.holder.state!=='chair_throw' || p.holder.heldProp!==p)) {
      if (p.holder.heldProp===p) releaseChair(p.holder,false);
      else {p.holder=null;p.vy=0;p.spin=0;}
    }
  }
  for (const p of game.propDebris) { p.frameX=p.x;p.frameY=p.y; }
  const steps=Math.max(1,Math.ceil(dt/STEP)), h=dt/steps;
  for (let step=0; step<steps; step++) {
    const bodies=[...game.props,...game.propDebris].filter(p=>!p.broken&&!p.holder);
    for (const p of bodies) {
      p.impactLock=Math.max(0,(p.impactLock||0)-h);
      if (p.pinnedBy) {
        const f=p.pinnedBy, b=propBounds(p);
        const stillOn=f.state==='ragdoll' && f.rag && Object.values(f.rag.p).some(point=>
          point.x>=b.left-2 && point.x<=b.right+2 && Math.abs(point.y+point.r-b.top)<6);
        p.pinTime=stillOn?.2:p.pinTime-h;
        if (p.pinTime<=0 || f.state!=='ragdoll' || !game.fighters.includes(f)) p.pinnedBy=null;
        else {
          // A body can pin a settled board, but must not freeze a falling or
          // upright plank in mid-air. Let it tumble onto its broad face first.
          const part=p.parts.length===1?p.parts[0]:null;
          const flat=!part || b.ey<=Math.min(part.w,part.h)*.5+3;
          if(b.bottom>=p.floor-2 && flat){p.vx=p.vy=p.spin=0;continue;}
        }
      }
      const oldX=p.x,oldY=p.y;
      if (p.thrownBy) p.throwTime+=h;
      p.vy+=GRAVITY*h;
      p.vx*=Math.exp(-.2*h);p.spin*=Math.exp(-.3*h);
      p.x+=p.vx*h;p.y+=p.vy*h;p.angle+=p.spin*h;
      hitThrownChair(game,p,oldX,oldY);
      collideFloor(game,p,h);
    }
    for (let pass=0;pass<3;pass++) {
      // Intact furniture is listed first; fragments deliberately pass through
      // one another. Skip their quadratic pair loop as debris accumulates.
      for (let i=0;i<bodies.length && bodies[i].kind!=='fragment';i++)
        for (let j=i+1;j<bodies.length;j++) solvePair(game,bodies[i],bodies[j]);
      for (const p of bodies) if (!p.broken && !p.pinnedBy) collideFloor(game,p,h);
    }
  }
  for (const p of [...game.props,...game.propDebris]) {
    p.frameDX=p.x-(p.frameX??p.x);p.frameDY=p.y-(p.frameY??p.y);
  }
  game.props=game.props.filter(p=>!p.broken);
}

// An ordinary strike hits the nearest reachable piece of furniture, and is
// consumed just like a hit on a fighter. The supplied maxDistance prevents a
// prop behind a nearer fighter from intercepting their blow.
export function strikeProp(game, f, attack, maxDistance = Infinity) {
  if (!attack || attack.laser || !game.props.length) return false;
  const feet=f.gy-f.y, lo=feet-attack.y[1], hi=feet-attack.y[0];
  const choices=[];
  for (const p of game.props) {
    if (p.broken || p.holder || Math.abs(p.floor-f.gy)>30) continue;
    const b=propBounds(p), ahead=(p.x-f.x)*f.dir;
    const distance=Math.max(0,ahead-b.ex);
    if (ahead < -b.ex || distance>attack.reach+14 || distance>=maxDistance || b.bottom<lo || b.top>hi) continue;
    choices.push({p,distance});
  }
  choices.sort((a,b)=>a.distance-b.distance);
  const p=choices[0]?.p;if(!p)return false;
  const damage=(attack.dmg||5)*1.2+(attack.pw||0)*18+(attack.bat?7:0);
  p.hp-=damage; p.vx+=f.dir*(70+(attack.pw||0)*100)/p.mass;
  p.spin+=f.dir*(attack.pw||0)*.5;
  if(p.hp<=0)breakProp(game,p,250+damage*8);
  if(game.propSound)game.propSound(p.x,p.y,.45);
  return true;
}

function availableSurface(p, floor) { return !p.broken && !p.holder && Math.abs(p.floor-floor)<30; }
export function ragdollSurface(game,f,point,previousBottom) {
  if (!game.props.length && !game.propDebris.length) return null;
  const bottom=point.y+point.r;
  let best=null;
  for (const p of [...game.props,...game.propDebris]) {
    if (!availableSurface(p,f.gy)) continue;
    const b=propBounds(p);
    if (point.x < b.left-2 || point.x > b.right+2 || previousBottom>b.top+3 || bottom<b.top-.5) continue;
    if (!best || b.top<best.top) best={prop:p,top:b.top};
  }
  return best;
}
export function ragdollFloor(game,f,point) {
  let floor=f.gy, best=null;
  if (!game.props.length && !game.propDebris.length) return {top:floor,prop:null};
  for (const p of [...game.props,...game.propDebris]) {
    if (!availableSurface(p,f.gy)) continue;
    const b=propBounds(p), bottom=point.y+point.r;
    if (point.x>=b.left-2 && point.x<=b.right+2 && bottom>=b.top-2 && bottom<=b.top+4 && b.top<floor) {
      floor=b.top;best=p;
    }
  }
  return {top:floor,prop:best};
}
export function ragdollPropImpact(game,f,p,speed) {
  if (!p || p.broken) return;
  if (p.kind==='fragment') { p.pinnedBy=f;p.pinTime=.2; }
  if (speed>180) {
    // A crate absorbs much of a dangerous fall even if it breaks under the
    // body. The reduced damage is then applied by the normal ragdoll impact.
    if (f.fallDamage && !f.fallDamage.cushioned) {
      f.fallDamage.amount*=p.kind==='crate'?.32:.65;
      f.fallDamage.cushioned=true;
    }
    impact(game,p,speed);
  }
}

function shiftProp(game,p,dx) {
  if (!dx || p.pinnedBy) return 0;
  const start=p.x, b=propBounds(p);
  let target=clamp(p.x+dx,70+b.ex,game.W-70-b.ex);
  for (const q of game.props) {
    if (q===p || q.broken || q.holder || q.floor!==p.floor) continue;
    const other=propBounds(q);
    if (Math.min(b.bottom,other.bottom)-Math.max(b.top,other.top)<3) continue;
    if (dx>0 && b.right<=other.left+2) target=Math.min(target,other.left-b.ex);
    if (dx<0 && b.left>=other.right-2) target=Math.max(target,other.right+b.ex);
  }
  p.x=target;return p.x-start;
}
export function resolveFighterProps(game, dt, previous) {
  if (!game.props.length && !game.propDebris.length) return;
  for (const f of game.fighters) {
    if (!f.visible || !f.rig || f.state==='ragdoll' || f.state==='lamp_hang' || f.state==='prop_climb' || f.gorePieces) continue;
    const old=previous?.get(f) || {x:f.x,y:f.y,vy:f.vy,floor:f.gy};
    if (Math.abs(old.floor-f.gy)>30) { f.propSupport=null; continue; }
    const support=f.propSupport;
    if (support && availableSurface(support,f.gy)) f.x=clamp(f.x+(support.frameDX||0),f.minX,f.maxX);
    else f.propSupport=null;
    const oldFeet=f.gy-old.y, feet=f.gy-f.y;
    let landing=null;
    for (const p of game.props) {
      if (!availableSurface(p,f.gy)) continue;
      const b=propBounds(p);
      if (f.x < b.left+2 || f.x > b.right-2) continue;
      if (oldFeet<=b.top+4 && feet>=b.top-.5 && f.vy<=0 && (!landing || b.top<landing.top)) landing={p,top:b.top};
    }
    if (landing) {
      const speed=Math.max(0,-(old.vy||0),-f.vy);
      if (speed>180) {
        if (f.fallDamage&&!f.fallDamage.cushioned) {f.fallDamage.amount*=landing.p.kind==='crate'?.32:.65;f.fallDamage.cushioned=true;}
        f.fallPeak*=landing.p.kind==='crate'?.35:.65;
        impact(game,landing.p,speed);
      }
      f.y=Math.max(0,f.gy-landing.top);
      if (landing.p.broken) {
        // A shattered top cannot support a landing animation in mid-air. The
        // impact still cushions the fall, but the fighter continues downward.
        f.propSupport=null;f.vy=-speed*.35;f.bodyJump=false;f.dive=false;
        if (['idle','run','hop','dash','lamp_jump'].includes(f.state) || (f.state==='attack'&&f.atk?.air)) {
          if(f.state==='lamp_jump')f.clearLamp();
          f.state='air';f.st=0;
        }
      } else {
        f.vy=0;f.propSupport=landing.p;
        if (f.state==='spawn'&&f.sp===1) {f.sp=2;f.spT=.55;f.st=0;}
        else if (['air','hop','dash','lamp_jump'].includes(f.state) || (f.state==='attack'&&f.atk?.air)) {
          if(f.state==='lamp_jump')f.clearLamp();
          f.state='idle';f.st=0;f.bodyJump=false;f.dive=false;f.landT=.12;f.vx*=.65;
          if(speed>250&&f.fx)f.fx.landing(f.x,landing.top,.4);
        }
      }
    } else {
      f.propSupport=null;
      if(support && f.y>1 && ['idle','run'].includes(f.state)){f.state='air';f.st=0;}
    }
    const obstacles=[...game.props,...game.propDebris.filter(p=>p.pinnedBy && p.pinnedBy.state==='ragdoll')];
    for (const p of obstacles) {
      if (!availableSurface(p,f.gy) || p===f.propSupport || p.pinnedBy===f ||
          (p.thrownBy && p.throwTime<2.5 && (p.thrownBy===f || Math.hypot(p.vx,p.vy)>120))) continue;
      let b=propBounds(p), currentFeet=f.gy-f.y;
      if (currentFeet<=b.top+3 || currentFeet-180>=b.bottom) continue;
      const left=b.left-18,right=b.right+18;
      if (f.x<=left || f.x>=right) {
        if (!((old.x<=left&&f.x>=right)||(old.x>=right&&f.x<=left))) continue;
      }
      const side=old.x<=left?-1:old.x>=right?1:(old.x<p.x?-1:1);
      const boundary=side<0?left:right, penetration=f.x-boundary;
      if (!p.pinnedBy && penetration*side<0) {
        const pushed=shiftProp(game,p,clamp(penetration*.65,-12,12));
        if (Math.abs(pushed)>.001) p.vx=lerp(p.vx,f.vx*.55,clamp(dt*9,0,.35));
        b=propBounds(p);
      }
      f.x=clamp(side<0?b.left-18:b.right+18,f.minX,f.maxX);
      if (f.vx*side<0) f.vx*=.3;
    }
    // The body was just moved after its normal update; keep Hector's attached
    // wheelchair on the same newly resolved surface in this very frame.
    if (f.chair?.attached) f.updateWheelchair(0);
    f.buildRig(0);
  }
}

// Called after the AI has chosen a direction. The decision is occasional and
// uses its separate ambient stream, so adding an empty props array cannot alter
// seeded combat. Low obstacles are jumped; higher ones use a hands-on pull-up.
export function navigateProps(game,f,dt) {
  if (!game.props.length || f.skin==='hector' || f.hp<=0 || !['idle','run'].includes(f.state) || !f.ctrl.mx || f.heldProp) return false;
  f.propDecisionT=Math.max(0,(f.propDecisionT||0)-dt);
  if (f.propDecisionT>0) return false;
  const dir=Math.sign(f.ctrl.mx), feet=f.gy-f.y;
  const candidates=game.props.filter(p=>availableSurface(p,f.gy)).map(p=>{
    const b=propBounds(p), edge=(p.x-f.x)*dir-b.ex-18, height=feet-b.top;
    return {p,edge,height};
  }).filter(o=>o.edge>=-8&&o.edge<=55&&o.height>18&&o.height<=215).sort((a,b)=>a.edge-b.edge);
  if (!candidates.length) return false;
  const first=candidates[0];
  // Treat overlapping, stacked furniture as one obstacle: its top, not its
  // bottom crate, determines whether the NPC can jump or must pull up.
  const column=candidates.filter(o=>Math.abs(o.p.x-first.p.x)<(o.p.w+first.p.w)*.5);
  const {p,height}=column.reduce((a,b)=>a.height>=b.height?a:b);
  f.propDecisionT=f.ambientBetween(.8,1.6);
  if (f.ambientRandom()>.78) return false;
  return height<=90 ? f.startPropJump(p,dir,height) : f.startPropClimb(p,dir);
}

export function planChairUse(game, brain, f, target, dt) {
  if (!game.props.length || !target || target.hp<=0 || f.skin==='hector' || f.hp<=0 ||
      !['idle','run'].includes(f.state) || Math.abs(f.gy-target.gy)>30 || target.y>120 ||
      ['ragdoll','getup','spawn'].includes(target.state)) { brain.propChairPlan=null; return false; }
  const distance=Math.abs(target.x-f.x);
  if (distance<145 || distance>750) { brain.propChairPlan=null; return false; }
  brain.propChairDecision=(brain.propChairDecision??0)-dt;
  let p=brain.propChairPlan;
  if (p && (!game.props.includes(p)||p.broken||p.holder||Math.abs(p.floor-f.gy)>30||brain.propChairPlanTime<=0)) p=brain.propChairPlan=null;
  if (!p && brain.propChairDecision<=0) {
    brain.propChairDecision=f.ambientBetween(2.5,4.5);
    const chairs=game.props.filter(c=>c.kind==='chair'&&!c.broken&&!c.holder&&Math.abs(c.floor-f.gy)<30&&
      Math.abs(c.x-f.x)<245&&Math.abs(c.vx)<70&&Math.abs(c.vy)<80).sort((a,b)=>Math.abs(a.x-f.x)-Math.abs(b.x-f.x));
    if (chairs.length && f.ambientRandom()<.58) {p=brain.propChairPlan=chairs[0];brain.propChairPlanTime=3;}
  }
  if (!p) return false;
  brain.propChairPlanTime-=dt;
  const delta=p.x-f.x;
  if (Math.abs(delta)>65) {f.ctrl.mx=Math.sign(delta);f.ctrl.noFace=true;f.dir=Math.sign(delta);return true;}
  if (f.state==='run') { f.ctrl.mx=0;f.ctrl.run=false;return true; }
  brain.propChairPlan=null;
  return f.startChairThrow(p,target);
}

function localGrip(p) { return {x:-p.w*.39,y:-p.h*.49}; }
export function chairGrip(f) {
  const p=f.heldProp;if(!p)return null;
  const t=f.st, u=ease((t-.25)/.48), swing=ease((t-.91)/(.21));
  const start=p.grabGrip, behind={x:f.x-f.dir*29,y:f.gy-f.y-207};
  const forward={x:f.x+f.dir*32,y:f.gy-f.y-189};
  return {x:lerp(lerp(start.x,behind.x,u),forward.x,swing),
    y:lerp(lerp(start.y,behind.y,u),forward.y,swing)};
}
export function positionHeldChair(f) {
  const p=f.heldProp;if(!p)return;
  const grip=chairGrip(f), u=ease((f.st-.25)/.48), swing=ease((f.st-.91)/.21);
  const raised=f.dir>0?Math.PI:-Math.PI/2;
  const release=f.dir>0?Math.PI*.55:-Math.PI*.15;
  p.angle=lerp(lerp(p.grabAngle,raised,u),release,swing);
  const local=localGrip(p), offset=rotate(local.x,local.y,p.angle);
  p.x=grip.x-offset.x;p.y=grip.y-offset.y;p.vx=0;p.vy=0;p.spin=0;
}
export function grabChair(f,p) {
  const local=localGrip(p), offset=rotate(local.x,local.y,p.angle);
  p.grabGrip={x:p.x+offset.x,y:p.y+offset.y};p.grabAngle=p.angle;
  p.holder=f;p.thrownBy=null;p.hitIds.clear();f.heldProp=p;
}
export function releaseChair(f,throwing) {
  const p=f?.heldProp;if(!p)return null;
  p.holder=null;f.heldProp=null;
  if (throwing) {
    p.thrownBy=f;p.throwTime=0;p.hitIds.clear();
    p.vx=f.dir*760+(f.vx||0)*.25;p.vy=-210;p.spin=f.dir*6.5;
  } else {p.thrownBy=null;p.vx=(f.vx||0)*.5;p.vy=-40;p.spin=f.dir*.8;}
  return p;
}
