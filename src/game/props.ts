// @ts-nocheck
import Matter from 'matter-js';
import { setRadio } from './radio';
import { drawProceduralProp, drawBathFront, drawPropLight } from './propArt';
import { drawWeaponProp } from './weaponArt';
import { roofEdge } from './street';

// Props retain their own rigid-body physics. In the social sandbox people
// pass through them unless they deliberately sit, pick up, or strike one.
export type PropKind = 'table' | 'chair' | 'radio' | 'microphone' | 'vase' | 'lamp' | 'bat' | 'guitar' | 'pistol' | 'plant' | 'bath';
export const PROP_KINDS = ['table', 'chair', 'radio', 'microphone', 'vase', 'lamp', 'bat', 'guitar', 'pistol', 'plant', 'bath'] as const;
export const CARRY_KINDS = ['radio','lamp','bat','guitar','pistol'];
export const WEAPON_KINDS = ['bat','guitar','pistol'];
export const weaponSlot=kind=>kind==='pistol'?'holster':['bat','guitar'].includes(kind)?'back':null;
export function canCarry(f,p){
  if(!f||!p||!CARRY_KINDS.includes(p.kind))return false;
  const slot=weaponSlot(p.kind),current=f.carriedProp;
  if(!slot)return !current;
  if(current&&!WEAPON_KINDS.includes(current.kind))return false;
  return !f.weaponSlots?.[slot]&&(!current||weaponSlot(current.kind)!==slot);
}
// Shared by the chair orientation and the speaker/listener AI.
export const MICROPHONE_RADIUS = 420;
const IMAGE_KINDS = ['table','chair','radio','microphone','vase'];
export const CHAIR_RELEASE = 1.12;
export const CHAIR_THROW_DURATION = 1.46;
export const RADIO_PICKUP_GRAB_AT = .4, RADIO_PICKUP_LIFT_DURATION = 1.2;
const { Engine, Bodies, Body, Composite, Events, Sleeping } = Matter;
const STEP = 1 / 120, BRIDGE = -610, TOP = -1080;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const rotate = (x, y, a) => ({x:x*Math.cos(a)-y*Math.sin(a), y:x*Math.sin(a)+y*Math.cos(a)});
let nextId = 1;
const sprites = Object.create(null);
function sprite(kind) {
  if (!sprites[kind] && typeof Image !== 'undefined') {
    const img = sprites[kind] = new Image();
    img.src = `/scene/props/${kind}.png`;
  }
  return sprites[kind];
}
function board(x, y, w, h, shade=0, angle=0) { return {x,y,w,h,shade,angle}; }
function makeParts(kind,w,h) {
  if (kind==='table') return [
    board(0,-h*.44,w,h*.12,0),
    board(-w*.39,h*.04,w*.12,h*.88,1),
    board(w*.39,h*.04,w*.12,h*.88,1),
    board(0,-h*.29,w*.73,h*.14,2)
  ];
  if (kind==='chair') return [
    board(-w*.38,0,w*.16,h,1),
    board(w*.06,h*.045,w*.85,h*.10,0),
    board(w*.37,h*.29,w*.15,h*.42,1)
  ];
  if(kind==='bath')return [board(0,h*.08,w*.88,h*.74),board(0,-h*.27,w*.96,h*.15)];
  if(kind==='microphone')return [board(0,h*.47,w*.82,h*.06),board(0,0,w*.1,h*.91),board(0,-h*.46,w*.48,h*.08)];
  if(kind==='plant')return [board(0,h*.24,w*.5,h*.46),board(0,-h*.18,w*.7,h*.44)];
  if(kind==='lamp')return [board(0,h*.44,w*.58,h*.12),board(0,0,w*.25,h*.85),board(0,-h*.28,w*.65,h*.35)];
  if(kind==='vase')return [board(0,h*.12,w*.68,h*.72),board(0,-h*.32,w*.38,h*.3)];
  return [board(0,0,w*.94,h*.9,0)];
}
function makeProp(kind,x,y,floor,random=Math.random) {
  const sizes={radio:[96,60],microphone:[68,175],vase:[48,72],lamp:[55,94],bat:[118,24],
    guitar:[132,48],pistol:[56,36],plant:[82,112],bath:[230,100]};
  let w,h;
  if(kind==='table'){w=168+random()*12;h=82+random()*5;}
  else if(kind==='chair'){w=72+random()*5;h=96+random()*5;}
  else [w,h]=sizes[kind];
  const hp=kind==='table'?115:kind==='chair'?92:kind==='vase'?18:Infinity;
  return {
    id:nextId++,kind,x,y,floor,w,h,angle:0,spin:0,vx:0,vy:0,facing:1,manualFacing:false,
    mass:kind==='table'?1.7:kind==='bath'?2.4:kind==='chair'?.75:.55,
    hp,maxHp:hp,breakSpeed:kind==='table'?1300:kind==='chair'?1450:kind==='vase'?480:Infinity,
    parts:makeParts(kind,w,h),broken:false,holder:null,occupiedBy:null,
    impactLock:0,thrownBy:null,throwTime:0,hitIds:new Set(),frameDX:0,frameDY:0,
    playing:false,pending:false,noteTimer:0,on:false,flowers:kind==='plant'&&random()<.5,
    // A continuous hue rather than a fixed palette makes every ceramic vase
    // unique; light, low-saturation glazes stay pastel across the full circle.
    vaseHue:kind==='vase'?random()*360:undefined,
    vaseSaturation:kind==='vase'?40+random()*22:undefined,
    vaseLightness:kind==='vase'?77+random()*9:undefined,
    ammo:kind==='pistol'?8:undefined,magazineSize:kind==='pistol'?8:undefined,
    waterOn:false,hot:true,waterLevel:.65,warmth:0,waterTime:0
  };
}
export function propBounds(p) {
  const c=Math.abs(Math.cos(p.angle||0)),s=Math.abs(Math.sin(p.angle||0));
  const ex=(p.w*c+p.h*s)/2,ey=(p.h*c+p.w*s)/2;
  return {left:p.x-ex,right:p.x+ex,top:p.y-ey,bottom:p.y+ey,ex,ey};
}
// The nearest microphone takes precedence over a table, on the same floor.
// Re-evaluating after physics also handles a stand being moved or removed; an
// explicitly flipped chair is never silently turned back by the sandbox.
function orientChairs(game){
  const targets=game.props.filter(p=>!p.broken&&!p.holder&&(p.kind==='microphone'||p.kind==='table'));
  for(const chair of game.props){
    if(chair.kind!=='chair'||chair.broken||chair.holder||chair.manualFacing)continue;
    const nearby=targets.filter(p=>p.floor===chair.floor);
    const microphone=nearby.filter(p=>p.kind==='microphone'&&Math.abs(p.x-chair.x)<=MICROPHONE_RADIUS)
      .sort((a,b)=>Math.abs(a.x-chair.x)-Math.abs(b.x-chair.x))[0];
    const table=nearby.filter(p=>p.kind==='table'&&Math.abs(p.x-chair.x)<360)
      .sort((a,b)=>Math.abs(a.x-chair.x)-Math.abs(b.x-chair.x))[0];
    const target=microphone||table;
    const facing=target?(Math.sign(target.x-chair.x)||chair.facing||1):1;
    if(chair.facing!==facing){
      chair.facing=facing;if(chair.occupiedBy)chair.occupiedBy.dir=facing;
      if(chair.body&&game.propPhysics)detachBody(game.propPhysics,chair);
    }
  }
}
export function spawnProp(game,kind,x,y,bridgeY=BRIDGE,worldTop=TOP) {
  if(!PROP_KINDS.includes(kind)||!Number.isFinite(x)||!Number.isFinite(y))return null;
  const upper=y<=bridgeY&&(game.hasUpperSurface?.(x)??true);
  const floor=upper?bridgeY:game.gy;
  const ceiling=upper?worldTop:(game.location==='street'&&!game.hasUpperSurface(x)?worldTop:bridgeY+18);
  const p=makeProp(kind,x,y,floor);
  p.x=clamp(x,70+p.w/2,game.W-70-p.w/2);
  p.y=clamp(y,ceiling+p.h/2+2,floor-p.h/2);
  // Placement avoids starting objects deeply inside one another. The actual
  // result after release, including any tipping, is entirely physical.
  for(let i=0;i<game.props.length+1;i++){
    const a=propBounds(p);
    const overlaps=game.props.filter(q=>!q.broken&&!q.holder&&q.floor===floor).map(propBounds)
      .filter(b=>a.right>b.left+2&&a.left<b.right-2&&a.bottom>b.top&&a.top<b.bottom);
    if(!overlaps.length)break;
    p.y=Math.min(...overlaps.map(b=>b.top))-p.h/2-1;
  }
  if(p.y-p.h/2<ceiling)return null;
  game.props.push(p);
  if(kind==='chair'||kind==='table'||kind==='microphone')orientChairs(game);
  return p;
}
export function flipProp(game,p){
  if(!p||p.broken||!game.props.includes(p)||p.holder)return false;
  p.facing=-(p.facing||1);p.manualFacing=true;
  if(p.body&&game.propPhysics)detachBody(game.propPhysics,p);
  if(p.occupiedBy)p.occupiedBy.dir=p.facing;
  return true;
}
export function removeProp(game,p){
  if(!p||!game.props.includes(p))return false;
  if(p.kind==='radio')setRadio(game,p,false);
  if(p.occupiedBy){
    const f=p.occupiedBy;p.occupiedBy=null;
    if(f.seatProp===p)f.seatProp=null;
    if(f.bathProp===p){f.bathProp=null;f.wetTime=12;}
    if(['sit_enter','social_sit','sit_exit','bath_enter','social_bath','bath_exit'].includes(f.state)){f.state='idle';f.st=0;}
  }
  if(p.holder){
    const owner=p.holder;
    if(owner.carriedProp===p||Object.values(owner.weaponSlots||{}).includes(p))dropCarried(owner,p);
    if(owner.heldProp===p)owner.heldProp=null;
    p.holder=null;
  }
  if(p.body&&game.propPhysics)detachBody(game.propPhysics,p);
  game.props=game.props.filter(q=>q!==p);p.broken=true;
  if(p.kind==='microphone'||p.kind==='table')orientChairs(game);
  return true;
}

function vaseSprite(p,image){
  if(p.vaseCanvas&&p.vaseImage===image)return p.vaseCanvas;
  const canvas=document.createElement('canvas');
  canvas.width=image.naturalWidth;canvas.height=image.naturalHeight;
  const q=canvas.getContext('2d');if(!q)return image;
  q.imageSmoothingEnabled=false;q.drawImage(image,0,0);
  // Multiply retains all of the hand-painted shading and highlights. Mask
  // again afterwards so no coloured rectangle appears around the silhouette.
  q.globalCompositeOperation='multiply';
  q.fillStyle=`hsl(${p.vaseHue??180} ${p.vaseSaturation??50}% ${p.vaseLightness??82}%)`;
  q.fillRect(0,0,canvas.width,canvas.height);
  q.globalCompositeOperation='destination-in';q.drawImage(image,0,0);
  q.globalCompositeOperation='source-over';p.vaseImage=image;p.vaseCanvas=canvas;return canvas;
}
function paintFallback(g,p) {
  const colors=p.kind==='radio'?['#252936','#8a887f','#c5b9a6']:['#342018','#8a542c','#bb8751'];
  for(const b of p.parts){
    g.save();g.translate(b.x,b.y);g.rotate(b.angle||0);
    g.fillStyle=colors[0];g.fillRect(-b.w/2,-b.h/2,b.w,b.h);
    g.fillStyle=colors[1];g.fillRect(-b.w/2+2,-b.h/2+2,Math.max(0,b.w-4),Math.max(0,b.h-4));
    g.fillStyle=colors[2];g.fillRect(-b.w/2+3,-b.h/2+3,Math.max(0,b.w-6),2);g.restore();
  }
}
export function drawProp(g,p) {
  if(!p||p.broken)return;
  g.save();g.translate(p.x,p.y);g.rotate(p.angle||0);g.scale(p.facing||1,1);g.imageSmoothingEnabled=false;
  const kind=p.kind==='fragment'?p.sourceKind:p.kind;
  const image=IMAGE_KINDS.includes(kind)?sprite(kind):null;
  if(p.kind==='fragment'&&kind==='vase'){
    // Individually sized, irregular ceramic chips instead of pre-cut boards.
    g.fillStyle=p.shardColor||'#a96169';g.beginPath();g.moveTo(-p.w*.5,p.h*.15);
    g.lineTo(-p.w*.17,-p.h*.5);g.lineTo(p.w*.5,-p.h*.2);g.lineTo(p.w*.28,p.h*.5);g.closePath();g.fill();
    g.fillStyle=p.shardHighlight||'#e0a39d';g.fillRect(-p.w*.15,-p.h*.3,Math.max(2,p.w*.3),Math.max(2,p.h*.13));
  }else if(['bat','guitar','pistol'].includes(p.kind))drawWeaponProp(g,p);
  else if(image?.complete&&image.naturalWidth){
    if(p.kind==='fragment'){
      const c=p.clip;
      g.drawImage(image,c.x*image.naturalWidth,c.y*image.naturalHeight,c.w*image.naturalWidth,c.h*image.naturalHeight,-p.w/2,-p.h/2,p.w,p.h);
    }else g.drawImage(kind==='vase'?vaseSprite(p,image):image,-p.w/2,-p.h/2,p.w,p.h);
  }else if(kind==='microphone'||kind==='vase')drawProceduralProp(g,p);
  else if(IMAGE_KINDS.includes(kind))paintFallback(g,p);
  else drawProceduralProp(g,p);
  if(p.kind==='radio'&&p.playing){g.fillStyle='#f4b582';g.fillRect(p.w*.145,-p.h*.045,3,3);}
  g.restore();
}
export function drawProps(g,game) {
  for(const p of game.props)drawPropLight(g,p);
  for(const p of game.propDebris)drawProp(g,p);
  for(const p of game.props)if(!p.holder){
    drawProp(g,p);
    // Ordinary people pass in front of the entire tub. Its front is repainted
    // only over the occupant later, never over unrelated foreground fighters.
    if(p.kind==='bath')drawBathFront(g,p);
  }
}
export function drawPropFront(g,p){if(p?.kind==='bath'&&!p.holder)drawBathFront(g,p);}
export function drawPropPreview(canvas,kind) {
  if(!canvas||!PROP_KINDS.includes(kind))return;
  const g=canvas.getContext('2d');if(!g)return;
  const p=makeProp(kind,0,0,0,()=>.5),scale=Math.min((canvas.width-12)/p.w,(canvas.height-12)/p.h);
  const paint=()=>{g.clearRect(0,0,canvas.width,canvas.height);g.save();g.imageSmoothingEnabled=false;
    g.translate(canvas.width/2,canvas.height/2);g.scale(scale,scale);drawProp(g,p);drawPropFront(g,p);g.restore();};
  paint();const image=IMAGE_KINDS.includes(kind)?sprite(kind):null;if(image&&!image.complete)image.addEventListener?.('load',paint,{once:true});
}

function configureBoundaries(game,world) {
  if(world.boundaries)Composite.remove(world.engine.world,world.boundaries);
  const walls={isStatic:true,friction:.8,collisionFilter:{category:3,mask:3}};
  const floor=(y,category,left=-100,right=game.W+100)=>Bodies.rectangle((left+right)/2,y+30,right-left,60,
    {isStatic:true,friction:.85,collisionFilter:{category,mask:category}});
  const roofStart=game.location==='street'?roofEdge(game.W):-100;
  world.boundaries=[floor(game.gy,1),floor(BRIDGE,2,roofStart,game.W+100),
    Bodies.rectangle(35,-260,70,3000,walls),Bodies.rectangle(game.W-35,-260,70,3000,walls)];
  Composite.add(world.engine.world,world.boundaries);world.width=game.W;world.gy=game.gy;
}
function getWorld(game) {
  let world=game.propPhysics;
  if(!world){
    const engine=Engine.create({enableSleeping:false,positionIterations:9,velocityIterations:8});
    engine.gravity.y=1.8;engine.gravity.scale=.001;
    world=game.propPhysics={engine,width:0,gy:0,impacts:[]};
    Events.on(engine,'collisionStart',event=>{
      for(const pair of event.pairs){
        const a=pair.bodyA.parent,b=pair.bodyB.parent,pa=a.plugin?.prop,pb=b.plugin?.prop;
        if(!pa&&!pb)continue;
        const va=Body.getVelocity(a),vb=Body.getVelocity(b),normal=pair.collision.normal;
        const speed=Math.abs((va.x-vb.x)*normal.x+(va.y-vb.y)*normal.y)*60;
        if(speed<180)continue;
        const point=pair.collision.supports?.[0]||{x:(a.position.x+b.position.x)/2,y:(a.position.y+b.position.y)/2};
        if(pa)world.impacts.push({p:pa,speed,x:point.x,y:point.y,nx:-normal.x,ny:-normal.y});
        if(pb)world.impacts.push({p:pb,speed,x:point.x,y:point.y,nx:normal.x,ny:normal.y});
      }
    });
  }
  if(world.width!==game.W||world.gy!==game.gy)configureBoundaries(game,world);
  return world;
}
function bodyFor(game,p,world) {
  if(p.body)return p.body;
  const category=p.floor===BRIDGE?2:1;
  const options={friction:.72,frictionStatic:1.15,restitution:.06,density:.002,
    frictionAir:.003,collisionFilter:{category,mask:category},slop:.035};
  const shapes=p.parts.map(part=>Bodies.rectangle(p.x+part.x*(p.facing||1),p.y+part.y,Math.max(2,part.w),Math.max(2,part.h),options));
  const body=shapes.length===1?shapes[0]:Body.create({...options,parts:shapes});
  // A weighted microphone stand translates and falls with Matter like the
  // other props, but does not tip over merely because its tall pole is thin.
  if(p.kind==='microphone')Body.setInertia(body,Infinity);
  body.plugin.prop=p;
  // Rendering coordinates are the original sprite centre, not the compound
  // centre of mass. Keeping this offset means tilting never slides the artwork.
  p.bodyOffset={x:p.x-body.position.x,y:p.y-body.position.y};
  p.body=body;Composite.add(world.engine.world,body);
  syncBody(p);return body;
}
function syncBody(p) {
  const b=p.body;if(!b)return;
  if(Math.abs(b.angle-(p.angle||0))>1e-7)Body.setAngle(b,p.angle||0);
  const offset=rotate(p.bodyOffset.x,p.bodyOffset.y,p.angle||0),x=p.x-offset.x,y=p.y-offset.y;
  if(Math.abs(b.position.x-x)+Math.abs(b.position.y-y)>1e-6)Body.setPosition(b,{x,y});
  Body.setVelocity(b,{x:(p.vx||0)/60,y:(p.vy||0)/60});
  Body.setAngularVelocity(b,(p.spin||0)/60);
  Sleeping.set(b,false);
}
function syncProp(p) {
  const b=p.body;if(!b)return;
  const offset=rotate(p.bodyOffset.x,p.bodyOffset.y,b.angle),v=Body.getVelocity(b);
  p.x=b.position.x+offset.x;p.y=b.position.y+offset.y;p.angle=b.angle;
  p.vx=v.x*60;p.vy=v.y*60;p.spin=Body.getAngularVelocity(b)*60;
}
function detachBody(world,p) {
  if(p.body){Composite.remove(world.engine.world,p.body);p.body=null;p.bodyOffset=null;}
}
// The sprites are split along their actual wooden components. At fracture the
// released parts inherit linear and angular momentum; the contact point supplies
// a local impulse and the solver, not a prearranged burst, determines their path.
function cuts(kind){
  if(kind==='vase')return Array.from({length:7+Math.floor(Math.random()*5)},()=>({
    x:.1+Math.random()*.65,y:.08+Math.random()*.65,w:.12+Math.random()*.20,h:.13+Math.random()*.22}));
  return kind==='table'?
    [{x:0,y:0,w:1,h:.20},{x:0,y:.20,w:.16,h:.80},{x:.84,y:.20,w:.16,h:.80},{x:.16,y:.20,w:.68,h:.17}]:
    [{x:0,y:0,w:.25,h:1},{x:.25,y:.52,w:.75,h:.19},{x:.75,y:.71,w:.25,h:.29}];
}
export function breakProp(game,p,impulse=250,contact=null) {
  if(!p||p.broken||p.holder||!['table','chair','vase'].includes(p.kind))return false;
  if(p.occupiedBy){p.occupiedBy.seatProp=null;p.occupiedBy=null;}
  if(game.propPhysics)detachBody(game.propPhysics,p);
  p.broken=true;p.thrownBy=null;
  const pieces=cuts(p.kind).map((clip,i)=>{
    const ox=(clip.x+clip.w/2-.5)*p.w,oy=(clip.y+clip.h/2-.5)*p.h,offset=rotate(ox,oy,p.angle);
    const w=p.w*clip.w,h=p.h*clip.h;
    const ceramic=p.kind==='vase',scatter=ceramic?Math.min(210,impulse*.32):0;
    return {id:nextId++,kind:'fragment',sourceKind:p.kind,sourceId:p.id,clip,
      x:p.x+offset.x,y:p.y+offset.y,floor:p.floor,w,h,angle:p.angle,spin:p.spin+(ceramic?(Math.random()-.5)*9:0),
      vx:p.vx-p.spin*offset.y+(Math.random()-.5)*scatter,vy:p.vy+p.spin*offset.x-(ceramic?Math.random()*scatter*.7:0),mass:.22,
      shardColor:ceramic?`hsl(${p.vaseHue} ${p.vaseSaturation}% ${Math.max(34,p.vaseLightness-35+i%4*7)}%)`:undefined,
      shardHighlight:ceramic?`hsl(${p.vaseHue} ${p.vaseSaturation}% ${Math.min(92,p.vaseLightness+4)}%)`:undefined,
      parts:[board(0,0,w,h)],broken:false,impactLock:0,frameDX:0,frameDY:0};
  });
  if(contact&&pieces.length){
    const piece=pieces.reduce((a,b)=>Math.hypot(a.x-contact.x,a.y-contact.y)<Math.hypot(b.x-contact.x,b.y-contact.y)?a:b);
    const mag=clamp(impulse*.12,12,140),nx=contact.nx||0,ny=contact.ny||0;
    piece.vx+=nx*mag;piece.vy+=ny*mag;
    piece.spin+=clamp(((contact.x-piece.x)*ny-(contact.y-piece.y)*nx)*mag/(piece.w*piece.w+piece.h*piece.h+1),-3,3);
  }
  game.propDebris.push(...pieces);
  if(game.propDebris.length>100){
    const removed=game.propDebris.splice(0,game.propDebris.length-100);
    if(game.propPhysics)for(const old of removed)detachBody(game.propPhysics,old);
  }
  if(game.fx?.puff)game.fx.puff(p.x,p.y,5,.55);
  if(game.propSound)game.propSound(p.x,p.y,.7);
  return true;
}
function impact(game,p,speed,contact=null){
  if(!p||p.kind==='fragment'||p.broken||p.holder||speed<180||p.impactLock>0)return;
  p.impactLock=.18;
  if(speed>=p.breakSpeed){breakProp(game,p,speed,contact);return;}
  if(speed>p.breakSpeed*.63){p.hp-=(speed-p.breakSpeed*.63)*.035;if(p.hp<=0)breakProp(game,p,speed,contact);}
  if(game.propSound&&speed>280)game.propSound(p.x,p.y,clamp(speed/1400,.15,.5));
}
function segmentBox(x0,y0,x1,y1,left,top,right,bottom){
  let lo=0,hi=1;for(const [p,d,min,max] of [[x0,x1-x0,left,right],[y0,y1-y0,top,bottom]]){
    if(Math.abs(d)<1e-8){if(p<min||p>max)return false;continue;}
    let a=(min-p)/d,b=(max-p)/d;if(a>b)[a,b]=[b,a];lo=Math.max(lo,a);hi=Math.min(hi,b);if(lo>hi)return false;
  }return true;
}
function hitThrownChair(game,p,oldX,oldY){
  if(p.kind!=='chair'||!p.thrownBy||p.holder||p.broken||p.throwTime>2.5)return;
  const speed=Math.hypot(p.vx,p.vy);if(speed<170)return;
  const box=propBounds(p),ex=Math.min(box.ex,42),ey=Math.min(box.ey,55);
  for(const f of game.fighters){
    if(f===p.thrownBy||f.hp<=0||!f.visible||!f.rig||f.state==='spawn'||p.hitIds.has(f.id)||
       Math.abs(f.gy-p.floor)>30||game.areAllies(f,p.thrownBy))continue;
    const R=f.rig,left=Math.min(R.pel.x,R.head.x)-24,right=Math.max(R.pel.x,R.head.x)+24;
    const top=Math.min(R.head.y-25,R.pel.y-18),bottom=Math.max(R.aN.y,R.aF.y,R.pel.y)+12;
    if(!segmentBox(oldX,oldY,p.x,p.y,left-ex,top-ey,right+ex,bottom+ey))continue;
    p.hitIds.add(f.id);const dir=Math.sign(p.vx)||p.thrownBy.dir;f.takeChairHit(p,dir,speed);
    p.vx*=.38;p.vy=Math.min(p.vy,-90);p.spin+=dir*2;p.hp-=8;
    if(p.hp<=0)breakProp(game,p,speed*.3,{x:f.x,y:f.gy-f.y-100,nx:-dir,ny:-.2});
    if(game.propSound)game.propSound(p.x,p.y,.65);break;
  }
}
export function updateProps(game,dt){
  if(!(dt>0)||(!game.props.length&&!game.propDebris.length))return;
  const world=getWorld(game);
  const all=[...game.props,...game.propDebris];
  for(const p of all){
    p.frameX=p.x;p.frameY=p.y;
    if(p.holder){
      const f=p.holder,chair=p.kind==='chair'&&f.state==='chair_throw'&&f.heldProp===p;
      const carrying=CARRY_KINDS.includes(p.kind)&&(f.carriedProp===p||Object.values(f.weaponSlots||{}).includes(p));
      if(!game.fighters.includes(f)||f.hp<=0||(!chair&&!carrying)){
        if(f.heldProp===p)releaseChair(f,false);
        else if(carrying)dropCarried(f,p);
        else p.holder=null;
      }
    }
    if(p.kind==='plant')p.windTime=(p.windTime||0)+dt;
    if(p.kind==='bath'){
      p.waterTime=(p.waterTime||0)+dt;
      p.waterLevel=clamp((p.waterLevel||0)+(p.waterOn?dt*.025:0),0,1);
      p.warmth=clamp((p.warmth||0)+(p.waterOn&&p.hot?dt*.085:-dt*.025),0,1);
    }
    if(p.kind==='guitar'&&!p.holder&&(p.guitarFlex||p.guitarFlexVel)){
      const flex=p.guitarFlex||0,velocity=p.guitarFlexVel||0;
      p.guitarFlexVel=velocity+(-38*flex-9*velocity)*dt;
      p.guitarFlex=clamp(flex+p.guitarFlexVel*dt,-.25,.32);
    }
    if(p.holder){detachBody(world,p);continue;}
    // The street roof is not an invisible wall-to-wall bridge. Change the
    // Matter collision layer when a loose item leaves the real roof edge.
    if(game.location==='street'&&p.floor===BRIDGE&&p.x<roofEdge(game.W)){
      detachBody(world,p);p.floor=game.gy;
    }
    bodyFor(game,p,world);syncBody(p);
  }
  const steps=Math.max(1,Math.ceil(dt/STEP)),h=dt/steps;
  for(let i=0;i<steps;i++){
    const active=[...game.props,...game.propDebris].filter(p=>!p.broken&&!p.holder);
    for(const p of active){
      p.impactLock=Math.max(0,(p.impactLock||0)-h);
      if(!p.body)bodyFor(game,p,world);
      p.oldX=p.x;p.oldY=p.y;if(p.thrownBy)p.throwTime+=h;
    }
    world.impacts=[];Engine.update(world.engine,h*1000);
    for(const p of active){
      syncProp(p);hitThrownChair(game,p,p.oldX,p.oldY);
      if(p.body&&(p.thrownBy||p.broken))syncBody(p);
    }
    for(const hit of world.impacts)if(!hit.p.broken)impact(game,hit.p,hit.speed,hit);
  }
  for(const p of [...game.props,...game.propDebris]){p.frameDX=p.x-(p.frameX??p.x);p.frameDY=p.y-(p.frameY??p.y);}
  game.props=game.props.filter(p=>!p.broken);
  if(game.props.some(p=>p.kind==='microphone'))orientChairs(game);
}
export function disposeProps(game){
  for(const p of game.props)if(p.kind==='radio')setRadio(game,p,false);
  if(game.propPhysics){Composite.clear(game.propPhysics.engine.world,false,true);Engine.clear(game.propPhysics.engine);game.propPhysics=null;}
  game.radioNotes=[];
}

export function carriedWeapons(f){
  return Object.values(f?.weaponSlots||{}).filter(p=>p&&p.holder===f);
}
export function grabCarried(game,f,p){
  if(!f||!p||!game.props.includes(p)||p.broken||p.holder||!canCarry(f,p)||
     Math.abs(f.gy-p.floor)>30||Math.abs(f.x-p.x)>100)return false;
  // Preserve the contact point for the actual lifting animation.
  p.pickupFrom=f.state==='prop_pickup'?{x:p.x,y:p.y,angle:p.angle||0}:null;
  p.holder=f;p.thrownBy=null;p.vx=p.vy=p.spin=0;
  const slot=weaponSlot(p.kind);
  if(slot){f.weaponSlots ||= {back:null,holster:null};f.weaponSlots[slot]=p;}
  f.carriedProp=p;f.gunDraw=0;f.gunAimZone=null;
  f.carryTime=12+(f.ambientRandom?.()??Math.random())*12;
  if(p.body&&game.propPhysics)detachBody(game.propPhysics,p);
  positionCarried(f);return true;
}
export function equipCarried(f,p){
  if(!f||!p||p.holder!==f||!weaponSlot(p.kind)||!carriedWeapons(f).includes(p)||
     !['idle','run'].includes(f.state))return false;
  if(f.carriedProp!==p){f.carriedProp=p;f.gunDraw=0;f.gunAimZone=null;positionCarried(f);}
  return true;
}
export function dropCarried(f,item=f?.carriedProp){
  const p=item;if(!f||!p||p.holder!==f)return null;
  const active=f.carriedProp===p,a=f.atk;
  const usingItem=active&&f.state==='attack'&&a&&!f.boxing&&(
    (p.kind==='bat'&&a.bat&&!a.guitar&&!a.axe)||(p.kind==='guitar'&&a.guitar));
  if(usingItem||(active&&p.kind==='pistol'&&['pistol_fire','pistol_reload'].includes(f.state))){
    f.state=f.y>0?'air':'idle';f.st=0;f.atk=null;f.queued=false;f.gunShotPending=false;
  }
  const slot=weaponSlot(p.kind);if(slot&&f.weaponSlots?.[slot]===p)f.weaponSlots[slot]=null;
  p.holder=null;
  if(active){f.carriedProp=carriedWeapons(f)[0]||null;f.gunDraw=0;f.gunAimZone=null;}
  p.pickupFrom=null;p.carriedStowed=false;p.floor=f.gy;p.angle=0;p.facing=1;p.weaponFlip=1;
  if(f.state==='prop_pickup'&&f.pickupProp===p){f.pickupProp=null;f.state='idle';f.st=0;}
  p.x=clamp(f.x+f.dir*(active?42:-24),f.minX+p.w/2,f.maxX-p.w/2);
  p.y=Math.min(f.gy-p.h/2,(f.rig?.wN.y??f.gy-100));
  p.vx=(f.vx||0)*.35;p.vy=-25;p.spin=f.dir*.35;
  return p;
}
export function dropAllCarried(f){
  const items=new Set([f?.carriedProp,...carriedWeapons(f)]);
  for(const p of items)if(p)dropCarried(f,p);
}
export function stowsCarriedWeapon(f,p=f?.carriedProp){
  const slot=weaponSlot(p?.kind);if(!slot)return false;
  if(p!==f.carriedProp)return true;
  if(p.kind==='pistol')return !(f.gunDraw>.001&&['idle','run','pistol_fire','pistol_reload'].includes(f.state));
  if(f.state==='attack'&&!f.boxing)return false;
  // Small weapons rest at the hip; larger ones go on the back. Both are
  // ready in combat, while social actions keep the hands free.
  return !((f.peaceful===false||f.combatTarget)&&['idle','run','hop','air','dash'].includes(f.state));
}
function positionItem(f,p){
  const R=f.rig;if(!p||!R)return;
  p.floor=f.gy;p.vx=p.vy=p.spin=0;
  const stowed=stowsCarriedWeapon(f,p);p.carriedStowed=stowed;
  let x,y,angle,facing=1,flip=1;
  if(p.kind==='radio'){
    // Its near bottom corner rests on the shoulder; the rest sits behind
    // the portrait rather than spanning the face or penetrating the chest.
    x=R.sh.x-f.dir*(p.w*.5+4);y=R.sh.y-p.h*.5+2;angle=0;facing=f.dir;
  }else if(stowed&&weaponSlot(p.kind)==='holster'){
    // Barrel/blade down beside the rear hip, never over the face or hands.
    x=R.pel.x-f.dir*22;y=R.pel.y+6;angle=Math.PI/2;flip=f.dir;
  }else if(stowed){
    const dx=R.pel.x-R.sh.x,dy=R.pel.y-R.sh.y,a=Math.atan2(dy,dx);
    const offset=p.kind==='bat'?50:p.kind==='guitar'?44:p.w*.38;
    x=R.sh.x-f.dir*13+Math.cos(a)*offset;y=R.sh.y-8+Math.sin(a)*offset;
    angle=a;flip=f.dir;
  }else if(p.kind==='pistol'){
    const v=R.gunDir||{x:f.dir,y:0},a=Math.atan2(v.y,v.x),hand=R.wN;
    // The grip point is eight pixels behind the sprite centre. The weapon is
    // painted before the near arm, so that hand covers the grip, not vice versa.
    const grip=8*p.w/48;
    const hx=hand.x+v.x*grip,hy=hand.y+v.y*grip;
    const u=ease(clamp(((f.gunDraw||0)-.2)/.8,0,1));
    x=lerp(R.pel.x-f.dir*22,hx,u);y=lerp(R.pel.y+6,hy,u);
    const from=Math.PI/2,da=Math.atan2(Math.sin(a-from),Math.cos(a-from));
    angle=from+da*u;flip=f.dir;
  }else if(WEAPON_KINDS.includes(p.kind)&&R.bd&&!f.boxing){
    const v=R.bd,offset=p.kind==='bat'?54-16:p.kind==='guitar'?48-30:34;
    x=R.wN.x+v.x*offset;y=R.wN.y+v.y*offset;
    angle=Math.atan2(v.y,v.x);flip=v.x<0?-1:1;
  }else{
    x=R.wN.x+f.dir*(p.kind==='lamp'?3:p.w*.27);
    y=R.wN.y-(p.kind==='lamp'?p.h*.34:0);
    angle=p.kind==='lamp'?0:f.dir*.22;facing=f.dir;
  }
  if(p.pickupFrom&&f.state==='prop_pickup'){
    const start=p.pickupFrom,duration=p.kind==='radio'?RADIO_PICKUP_LIFT_DURATION:.4;
    const progress=(f.st-RADIO_PICKUP_GRAB_AT)/duration;
    const u=p.kind==='radio'?clamp(progress,0,1):ease(progress);
    if(p.kind==='radio'){
      // First bring the box up in front of the chest, then guide its inner
      // corner onto the shoulder. Both endpoints follow the moving rig.
      const middle={x:R.sh.x+f.dir*p.w*.18,y:R.sh.y+p.h*.43};
      if(u<.55){const t=ease(u/.55);x=lerp(start.x,middle.x,t);y=lerp(start.y,middle.y,t);}
      else {
        const t=ease((u-.55)/.45);
        x=lerp(middle.x,x,t);y=lerp(middle.y,y,t)-Math.sin(Math.PI*t)*34;
      }
    }else{x=lerp(start.x,x,u);y=lerp(start.y,y,u);}
    const da=Math.atan2(Math.sin(angle-start.angle),Math.cos(angle-start.angle));angle=start.angle+da*u;
  }else p.pickupFrom=null;
  p.x=x;p.y=y;p.angle=angle;p.facing=facing;p.weaponFlip=flip;
}
export function positionCarried(f){
  if(!f?.rig)return;
  const items=new Set([f.carriedProp,...carriedWeapons(f)]);
  for(const p of items)if(p)positionItem(f,p);
}

export function strikeProp(game,f,attack,maxDistance=Infinity){
  if(!attack||attack.laser||!game.props.length)return false;
  const feet=f.gy-f.y,lo=feet-attack.y[1],hi=feet-attack.y[0],choices=[];
  for(const p of game.props){
    if(p.broken||p.holder||!['table','chair','vase'].includes(p.kind)||Math.abs(p.floor-f.gy)>30)continue;
    const b=propBounds(p),ahead=(p.x-f.x)*f.dir,distance=Math.max(0,ahead-b.ex);
    if(ahead < -b.ex||distance>attack.reach+14||distance>=maxDistance||b.bottom<lo||b.top>hi)continue;
    choices.push({p,distance});
  }
  choices.sort((a,b)=>a.distance-b.distance);const p=choices[0]?.p;if(!p)return false;
  const damage=(attack.dmg||5)*1.2+(attack.pw||0)*18+(attack.bat?7:0);
  p.hp-=damage;p.vx+=f.dir*(70+(attack.pw||0)*100)/p.mass;
  // An off-centre strike imparts torque; it does not simply erase the prop.
  p.spin+=f.dir*(attack.pw||0)*.45;
  if(p.hp<=0)breakProp(game,p,250+damage*8,{x:p.x-f.dir*p.w*.35,y:clamp((lo+hi)/2,p.y-p.h/2,p.y+p.h/2),nx:f.dir,ny:-.1});
  if(game.propSound)game.propSound(p.x,p.y,.45);return true;
}
function availableSurface(p,floor){return !p.broken&&!p.holder&&Math.abs(p.floor-floor)<30;}
// Intersect a vertical line with the actual rotated pieces. A narrow chair back
// cannot support someone standing over the empty space beside it.
function topAt(p,x){
  let top=Infinity;
  for(const part of p.parts){
    const a=(p.angle||0)+(part.angle||0),center=rotate(part.x,part.y,p.angle||0),cx=p.x+center.x,cy=p.y+center.y;
    const corners=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([sx,sy])=>{const q=rotate(sx*part.w/2,sy*part.h/2,a);return{x:cx+q.x,y:cy+q.y};});
    for(let i=0;i<4;i++){
      const a=corners[i],b=corners[(i+1)%4];if(x<Math.min(a.x,b.x)-.01||x>Math.max(a.x,b.x)+.01)continue;
      const t=Math.abs(b.x-a.x)<1e-7?0:(x-a.x)/(b.x-a.x);top=Math.min(top,lerp(a.y,b.y,clamp(t,0,1)));
    }
  }
  return Number.isFinite(top)?top:null;
}
export function ragdollSurface(game,f,point,previousBottom){
  // In the playable social sandbox furniture lives on a separate layer: it
  // can be used deliberately, but cannot catch falling bodies or feet.
  if(game.socialMode)return null;
  const bottom=point.y+point.r;let best=null;
  for(const p of [...game.props,...game.propDebris]){
    if(!availableSurface(p,f.gy))continue;const top=topAt(p,point.x);
    if(top===null||previousBottom>top+3||bottom<top-.5)continue;
    if(!best||top<best.top)best={prop:p,top};
  }return best;
}
export function ragdollFloor(game,f,point){
  if(game.socialMode)return {top:f.gy,prop:null};
  let floor=f.gy,best=null;
  for(const p of [...game.props,...game.propDebris]){
    if(!availableSurface(p,f.gy))continue;const top=topAt(p,point.x),bottom=point.y+point.r;
    if(top!==null&&bottom>=top-2&&bottom<=top+4&&top<floor){floor=top;best=p;}
  }return {top:floor,prop:best};
}
export function ragdollPropImpact(game,f,p,speed){
  if(!p||p.broken)return;
  if(speed>180){
    if(f.fallDamage&&!f.fallDamage.cushioned){f.fallDamage.amount*=.65;f.fallDamage.cushioned=true;}
    impact(game,p,speed,{x:f.x,y:f.gy-f.y,nx:0,ny:1});
  }
}
function shiftProp(game,p,dx){
  if(!dx||p.occupiedBy)return 0;
  const start=p.x,b=propBounds(p);let target=clamp(p.x+dx,70+b.ex,game.W-70-b.ex);
  for(const q of game.props){
    if(q===p||q.broken||q.holder||q.floor!==p.floor)continue;
    const other=propBounds(q);if(Math.min(b.bottom,other.bottom)-Math.max(b.top,other.top)<3)continue;
    if(dx>0&&b.right<=other.left+2)target=Math.min(target,other.left-b.ex);
    if(dx<0&&b.left>=other.right-2)target=Math.max(target,other.right+b.ex);
  }
  p.x=target;return p.x-start;
}
export function resolveFighterProps(game,dt,previous){
  if(game.socialMode||(!game.props.length&&!game.propDebris.length))return;
  for(const f of game.fighters){
    if(!f.visible||!f.rig||['ragdoll','lamp_hang','sit_enter','social_sit','sit_exit'].includes(f.state)||f.gorePieces)continue;
    const old=previous?.get(f)||{x:f.x,y:f.y,vy:f.vy,floor:f.gy};
    if(Math.abs(old.floor-f.gy)>30){f.propSupport=null;continue;}
    const support=f.propSupport;
    if(support&&availableSurface(support,f.gy))f.x=clamp(f.x+(support.frameDX||0),f.minX,f.maxX);else f.propSupport=null;
    const oldFeet=f.gy-old.y,feet=f.gy-f.y;let landing=null;
    for(const p of game.props){
      if(!availableSurface(p,f.gy)||p.occupiedBy)continue;
      const top=topAt(p,f.x);if(top===null)continue;
      if(oldFeet<=top+4&&feet>=top-.5&&f.vy<=0&&(!landing||top<landing.top))landing={p,top};
    }
    if(landing){
      const speed=Math.max(0,-(old.vy||0),-f.vy);
      if(speed>180){if(f.fallDamage&&!f.fallDamage.cushioned){f.fallDamage.amount*=.65;f.fallDamage.cushioned=true;}
        f.fallPeak*=.65;impact(game,landing.p,speed,{x:f.x,y:landing.top,nx:0,ny:1});}
      f.y=Math.max(0,f.gy-landing.top);
      if(landing.p.broken){
        f.propSupport=null;f.vy=-speed*.35;f.bodyJump=false;f.dive=false;
        if(['idle','run','hop','dash','lamp_jump'].includes(f.state)||(f.state==='attack'&&f.atk?.air)){
          if(f.state==='lamp_jump')f.clearLamp();f.state='air';f.st=0;}
      }else{
        f.vy=0;f.propSupport=landing.p;
        if(f.state==='spawn'&&f.sp===1){f.sp=2;f.spT=.55;f.st=0;}
        else if(['air','hop','dash','lamp_jump'].includes(f.state)||(f.state==='attack'&&f.atk?.air)){
          if(f.state==='lamp_jump')f.clearLamp();f.state='idle';f.st=0;f.bodyJump=false;f.dive=false;f.landT=.12;f.vx*=.65;
          if(speed>250&&f.fx)f.fx.landing(f.x,landing.top,.4);}
      }
    }else{f.propSupport=null;if(support&&f.y>1&&['idle','run'].includes(f.state)){f.state='air';f.st=0;}}
    for(const p of game.props){
      if(!availableSurface(p,f.gy)||p===f.propSupport||p.occupiedBy===f||
         (p.thrownBy&&p.throwTime<2.5&&(p.thrownBy===f||Math.hypot(p.vx,p.vy)>120)))continue;
      let b=propBounds(p),currentFeet=f.gy-f.y;
      if(currentFeet<=b.top+3||currentFeet-180>=b.bottom)continue;
      const left=b.left-18,right=b.right+18;
      if(f.x<=left||f.x>=right){if(!((old.x<=left&&f.x>=right)||(old.x>=right&&f.x<=left)))continue;}
      const side=old.x<=left?-1:old.x>=right?1:(old.x<p.x?-1:1),boundary=side<0?left:right,penetration=f.x-boundary;
      if(penetration*side<0){const pushed=shiftProp(game,p,clamp(penetration*.65,-12,12));
        if(Math.abs(pushed)>.001)p.vx=lerp(p.vx,f.vx*.55,clamp(dt*9,0,.35));b=propBounds(p);}
      f.x=clamp(side<0?b.left-18:b.right+18,f.minX,f.maxX);if(f.vx*side<0)f.vx*=.3;
    }
    if(f.chair?.attached)f.updateWheelchair(0);f.buildRig(0);
  }
}
export function navigateProps(game,f,dt){
  if(game.socialMode||!game.props.length||f.skin==='hector'||f.hp<=0||!['idle','run'].includes(f.state)||!f.ctrl.mx||f.heldProp)return false;
  f.propDecisionT=Math.max(0,(f.propDecisionT||0)-dt);if(f.propDecisionT>0)return false;
  const dir=Math.sign(f.ctrl.mx),feet=f.gy-f.y;
  const candidates=game.props.filter(p=>availableSurface(p,f.gy)&&p!==f.socialGoal?.target).map(p=>{
    const b=propBounds(p);return {p,edge:(p.x-f.x)*dir-b.ex-18,height:feet-b.top};
  }).filter(o=>o.edge>=-8&&o.edge<=55&&o.height>18&&o.height<=155).sort((a,b)=>a.edge-b.edge);
  if(!candidates.length)return false;
  const first=candidates[0],column=candidates.filter(o=>Math.abs(o.p.x-first.p.x)<(o.p.w+first.p.w)*.5);
  const {p,height}=column.reduce((a,b)=>a.height>=b.height?a:b);
  f.propDecisionT=f.ambientBetween(.8,1.6);
  if(f.ambientRandom()>.85)return false;
  return f.startPropJump(p,dir,height);
}
export function planChairUse(game,brain,f,target,dt){
  if(!game.props.length||!target||target.hp<=0||f.skin==='hector'||f.hp<=0||
     !['idle','run'].includes(f.state)||Math.abs(f.gy-target.gy)>30||target.y>120||
     ['ragdoll','getup','spawn'].includes(target.state)){brain.propChairPlan=null;return false;}
  const distance=Math.abs(target.x-f.x);if(distance<145||distance>750){brain.propChairPlan=null;return false;}
  brain.propChairDecision=(brain.propChairDecision??0)-dt;let p=brain.propChairPlan;
  if(p&&(!game.props.includes(p)||p.broken||p.holder||p.occupiedBy||Math.abs(p.floor-f.gy)>30||brain.propChairPlanTime<=0))p=brain.propChairPlan=null;
  if(!p&&brain.propChairDecision<=0){
    brain.propChairDecision=f.ambientBetween(2.5,4.5);
    const chairs=game.props.filter(c=>c.kind==='chair'&&!c.broken&&!c.holder&&!c.occupiedBy&&Math.abs(c.floor-f.gy)<30&&
      Math.abs(c.x-f.x)<245&&Math.abs(c.vx)<70&&Math.abs(c.vy)<80).sort((a,b)=>Math.abs(a.x-f.x)-Math.abs(b.x-f.x));
    if(chairs.length&&f.ambientRandom()<.58){p=brain.propChairPlan=chairs[0];brain.propChairPlanTime=3;}
  }
  if(!p)return false;brain.propChairPlanTime-=dt;const delta=p.x-f.x;
  if(Math.abs(delta)>65){f.ctrl.mx=Math.sign(delta);f.ctrl.noFace=true;f.dir=Math.sign(delta);return true;}
  if(f.state==='run'){f.ctrl.mx=0;f.ctrl.run=false;return true;}
  brain.propChairPlan=null;return f.startChairThrow(p,target);
}
function localGrip(p){return {x:-p.w*.39,y:-p.h*.49};}
export function chairGrip(f){
  const p=f.heldProp;if(!p)return null;const t=f.st,u=ease((t-.25)/.48);
  // Continue from the pickup into one accelerating overhand swing. Unlike a
  // second eased keyframe, the motion still has velocity at release.
  const phase=clamp((t-.73)/(CHAIR_RELEASE-.73),0,1),swing=phase*phase*phase;
  const start=p.grabGrip,behind={x:f.x-f.dir*29,y:f.gy-f.y-207},forward={x:f.x+f.dir*32,y:f.gy-f.y-189};
  return {x:lerp(lerp(start.x,behind.x,u),forward.x,swing),y:lerp(lerp(start.y,behind.y,u),forward.y,swing)};
}
export function positionHeldChair(f){
  const p=f.heldProp;if(!p)return;const grip=chairGrip(f),u=ease((f.st-.25)/.48);
  const phase=clamp((f.st-.73)/(CHAIR_RELEASE-.73),0,1),swing=phase*phase*phase;
  const raised=f.dir>0?Math.PI:-Math.PI/2,release=f.dir>0?Math.PI*.55:-Math.PI*.15;
  p.angle=lerp(lerp(p.grabAngle,raised,u),release,swing);
  const local=localGrip(p),offset=rotate(local.x,local.y,p.angle);
  p.x=grip.x-offset.x;p.y=grip.y-offset.y;p.vx=0;p.vy=0;p.spin=0;
}
export function grabChair(f,p){
  if(p.occupiedBy)return;const local=localGrip(p),offset=rotate(local.x,local.y,p.angle);
  p.grabGrip={x:p.x+offset.x,y:p.y+offset.y};p.grabAngle=p.angle;
  p.holder=f;p.thrownBy=null;p.hitIds.clear();f.heldProp=p;
}
export function releaseChair(f,throwing){
  const p=f?.heldProp;if(!p)return null;p.holder=null;f.heldProp=null;
  if(throwing){p.thrownBy=f;p.throwTime=0;p.hitIds.clear();p.vx=f.dir*760+(f.vx||0)*.25;p.vy=-210;p.spin=f.dir*6.5;}
  else{p.thrownBy=null;p.vx=(f.vx||0)*.5;p.vy=-40;p.spin=f.dir*.8;}
  return p;
}
