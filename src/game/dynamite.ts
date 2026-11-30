// @ts-nocheck
import { breakProp, dropCarried, releaseChair, removeProp, propBounds } from './props';
import { endSocial } from './social';

// The fuse and all reactions advance in simulation time, so pause, slow motion
// and a held command menu affect the timer and the visible animation together.
export const FUSE_DURATION=3;
const CHAIN_REACH=150,BRIDGE_Y=-610;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const rnd=(a,b)=>a+Math.random()*(b-a);
const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
const sameFloor=(f,p)=>Math.abs(f.gy-p.floor)<30;
const active=(game,p)=>p?.kind==='dynamite'&&p.armed&&!p.broken&&game.props.includes(p);
export const blastRadius=count=>300*Math.pow(Math.max(1,count),.38);

export function resetDynamite(game){game.explosions=[];game.scorches=[];}
export function lightDynamite(game,p,actor){
  if(!p||p.kind!=='dynamite'||p.armed||p.broken||p.holder||!game.props.includes(p))return false;
  p.armed=true;p.fuse=FUSE_DURATION;p.fuseAge=0;p.fuseJustLit=true;p.ignitedBy=actor;
  return true;
}
// Nearby bundles sympathetically detonate together, including unlit bundles.
// Connected components make stacked and side-by-side arrangements consistent.
function clusterFor(game,origin){
  const candidates=game.props.filter(p=>p.kind==='dynamite'&&!p.broken&&!p.holder&&p.floor===origin.floor);
  const found=new Set([origin]),queue=[origin];
  for(let i=0;i<queue.length;i++)for(const p of candidates){
    if(!found.has(p)&&Math.hypot(p.x-queue[i].x,p.y-queue[i].y)<=CHAIN_REACH){found.add(p);queue.push(p);}
  }
  return [...found];
}
function canNotice(f,p){
  const dx=p.x-f.x,range=blastRadius(1)+270;
  // A visible fuse ahead, a very close fuse behind, or one's own deliberate
  // ignition can be noticed. The bridge prevents sight through the floor.
  return sameFloor(f,p)&&Math.abs(dx)<range&&
    (dx*f.dir>=-35||Math.abs(dx)<180||p.ignitedBy===f);
}
function safeFromOtherFuses(game,f,x){
  return game.props.every(p=>!active(game,p)||!sameFloor(f,p)||
    Math.abs(x-p.x)>blastRadius(clusterFor(game,p).length)+25);
}
function availableRope(game,f,p,away){
  if(f.skin==='hector'||f.y>5)return null;
  const options=[];
  for(const lamp of game.lamps){
    if(lamp.detached)continue;
    const dir=lamp.anchorX>=f.x?1:-1;
    let x;
    if(f.onBridge){
      const plan=f.bridgeRopeApproach(lamp,dir);
      if(!plan||!lamp.canDescendAt(plan.climb))continue;
      x=plan.x;
    }else{
      if(!lamp.canGrab())continue;
      x=lamp.x;
    }
    const d=x-f.x;
    // Don't route through the fuse to reach a rope. Leave time to grab it.
    if(d*away< -20||Math.abs(d)/380+.7>p.fuse)continue;
    options.push({lamp,x,dir,distance:Math.abs(d)});
  }
  return options.sort((a,b)=>a.distance-b.distance)[0]||null;
}
function planEscape(game,f,p){
  const radius=blastRadius(clusterFor(game,p).length),dx=f.x-p.x;
  let away=Math.sign(dx);
  if(!away)away=(f.maxX-f.x>f.x-f.minX)?1:-1;
  const safeDistance=radius+45;
  if(Math.abs(dx)>=safeDistance&&safeFromOtherFuses(game,f,f.x))return {bomb:p,mode:'safe',away};
  const desired=p.x+away*safeDistance,bound=away>0?f.maxX-8:f.minX+8;
  const destination=away>0?Math.min(desired,bound):Math.max(desired,bound);
  const travel=Math.abs(destination-f.x);
  const canRun=Math.abs(destination-p.x)>=radius+24&&safeFromOtherFuses(game,f,destination)&&
    travel/420+.35<p.fuse;
  const rope=availableRope(game,f,p,away);
  // A nearby escape route gives some NPCs a reason to try another floor even
  // when running horizontally is possible. The choice is stable per alert.
  if(rope&&(!canRun||(rope.distance<125&&f.id%3===0)))return {bomb:p,mode:'rope',away,...rope};
  if(canRun)return {bomb:p,mode:'run',away,destination};
  return {bomb:p,mode:'cover',away};
}
function cancelForDanger(f){
  if(f.heldProp)releaseChair(f,false);
  if(f.carriedProp)dropCarried(f);
  endSocial(f);f.breakChoke?.();f.breakAssist?.();
  f.atk=null;f.queued=false;f.dive=false;f.boxing=false;
  if(!['idle','run'].includes(f.state)){f.state='idle';f.st=0;}
}
function cover(f,alert){
  f.blastCoverArmFrom=f.state==='blast_recover'?1-smooth(f.st/.6):0;
  f.blastCoverFrom=f.blastStartPose?.()||(f.cur?{...f.cur}:null);f.blastRecoverFrom=null;
  // The actual rig includes IK arms, hover and the wheelchair pose; blending
  // briefly from it avoids a snap when those special states start to fall.
  f.blastCoverRigFrom=f.rig&&Object.fromEntries(Object.entries(f.rig).map(([k,v])=>
    [k,v&&typeof v==='object'?{...v}:v]));
  // Keep facing the way the person was moving, and ease the body a little
  // inward near a wall so neither the head nor the feet leave the arena.
  // Account for the remaining damped run momentum as well as the start point.
  const restingX=f.x+(f.vx||0)/7;
  f.blastCoverShift=clamp(restingX,f.minX+55,f.maxX-55)-restingX;
  f.state='blast_cover';f.st=0;f.y=0;f.vy=0;f.hoverY=0;
  // A trapped wheelchair user can leave the chair instead of instantly
  // appearing on the floor. Normal Hector recovery remounts it afterwards.
  if(f.skin==='hector'&&f.chair?.attached)f.detachWheelchair(f.vx||0);
}
function clearControls(f){
  const c=f.ctrl;c.mx=0;c.jump=false;c.punch=false;c.run=false;c.laser=false;c.hop=false;c.noFace=true;c.crouch=false;
}
export function updateDynamiteAI(game,f,dt){
  f.fearTime=Math.max(0,(f.fearTime||0)-dt);
  if(!f.visible||f.hp<=0||f.gorePieces){f.blastAlert=null;return false;}
  let alert=f.blastAlert;
  if(alert&&!active(game,alert.bomb)){f.blastAlert=alert=null;}
  const nearestThreat=()=>game.props.filter(p=>active(game,p)&&canNotice(f,p))
    .sort((a,b)=>Math.abs(a.x-f.x)-Math.abs(b.x-f.x))[0];
  if(f.state==='blast_cover'||f.state==='blast_recover'){
    // Another fuse may still be burning when the first one is removed, or a
    // new one may be noticed while rising. Stay low until that danger passes.
    if(!alert){
      const bomb=nearestThreat();
      if(bomb){
        alert=f.blastAlert={bomb,mode:'cover',away:Math.sign(f.x-bomb.x)||f.dir};f.fearTime=1;
        if(f.state==='blast_recover')cover(f,alert);
      }
    }
    if(alert)f.fearTime=Math.max(f.fearTime,.35);
    clearControls(f);return true;
  }
  if(!alert){
    const bomb=nearestThreat();
    if(!bomb)return false;
    // Let the hand complete the lighting gesture before its owner reacts.
    if(f.state==='dynamite_ignite'&&f.igniteTarget===bomb&&f.st<.9)return false;
    alert=f.blastAlert={bomb,mode:'pending'};f.fearTime=1;
  }
  f.fearTime=Math.max(f.fearTime,.35);
  if(['ragdoll','getup','spawn','hit','push_stagger','stagger_fall','hector_crawl','hector_remount'].includes(f.state))return false;
  if(alert.mode==='rope'&&['lamp_jump','lamp_hang'].includes(f.state)){
    clearControls(f);return true;
  }
  // Do not convert an uncontrolled mid-air fall into a standing pose.
  if(f.y>5||['air','hop','bridge_leap'].includes(f.state))return false;
  if(alert.mode==='pending'){
    cancelForDanger(f);alert=f.blastAlert=planEscape(game,f,alert.bomb);
    if(alert.mode==='cover'){cover(f,alert);clearControls(f);return true;}
  }
  clearControls(f);
  if(alert.mode==='safe')return true;
  if(alert.mode==='run'){
    const remaining=(alert.destination-f.x)*alert.away;
    // If a slow or blocked runner can no longer clear the wave in time, fall
    // into cover rather than continuing an impossible escape into the blast.
    if(alert.bomb.fuse<.75){
      const exposed=blastRadius(clusterFor(game,alert.bomb).length)+25-Math.abs(f.x-alert.bomb.x);
      const escapeTime=Math.max(0,exposed)/Math.max(100,Math.abs(f.vx));
      if(exposed>0&&escapeTime>Math.max(.05,alert.bomb.fuse-.18)){
        alert.mode='cover';cover(f,alert);clearControls(f);return true;
      }
    }
    // Never reverse on overshooting: brake and remain facing away instead.
    if(remaining>16){f.dir=alert.away;f.ctrl.mx=alert.away;f.ctrl.run=remaining>90;}
    else {f.ctrl.run=false;f.vx*=Math.exp(-dt*10);}
    if(remaining>35&&((alert.away>0&&f.x>=f.maxX-2)||(alert.away<0&&f.x<=f.minX+2))){
      alert.mode='cover';cover(f,alert);
    }
    return true;
  }
  if(alert.mode==='rope'){
    const lamp=alert.lamp;
    if(!lamp||lamp.detached||!game.lamps.includes(lamp)){
      alert.mode='cover';cover(f,alert);return true;
    }
    const dir=lamp.anchorX>=f.x?1:-1;
    const plan=f.onBridge?f.bridgeRopeApproach(lamp,dir):{x:lamp.x};
    if(!plan||(f.onBridge&&!lamp.canDescendAt(plan.climb))||(!f.onBridge&&!lamp.canGrab())){
      alert.mode='cover';cover(f,alert);return true;
    }
    const delta=plan.x-f.x,reach=f.onBridge?12:32;
    if(Math.abs(delta)>reach){
      f.dir=Math.sign(delta);f.ctrl.mx=f.dir;f.ctrl.run=Math.abs(delta)>125;return true;
    }
    f.ctrl.run=false;f.vx*=Math.exp(-dt*12);
    if(f.state==='idle'){
      f.dir=dir;
      const started=f.onBridge?f.startLampDescent(lamp):f.startLampJump(lamp);
      if(started&&!f.onBridge)f.blastEscapeClimb=true;
    }
    return true;
  }
  return true;
}
function createScorch(x,floor,scale){
  const width=clamp(54*scale,54,250),bars=[];
  for(let dx=-width;dx<=width;dx+=5){
    const taper=Math.sqrt(Math.max(0,1-(dx/width)**2));
    if(Math.random()>.12||Math.abs(dx)<width*.35){
      const top=rnd(-2,1),height=(3+Math.random()*9)*taper;
      bars.push({x:dx,y:top,w:rnd(4,8),h:Math.max(2,height)});
    }
  }
  for(let i=0;i<11;i++)bars.push({x:rnd(-width*1.3,width*1.3),y:rnd(0,10),w:rnd(2,8),h:rnd(2,4)});
  return {x,floor,bars};
}
function createBlast(x,y,floor,count){
  const scale=Math.pow(count,.38),rays=[];
  const n=22+Math.min(12,count*2);
  for(let i=0;i<n;i++)rays.push({a:(i+(Math.random()-.5)*.55)*Math.PI*2/n,
    r:rnd(.64,1.32)*(i%4===0?1.25:1),notch:rnd(.46,.72)});
  const smoke=Array.from({length:13},()=>({x:rnd(-1,1),y:rnd(.05,1.15),size:rnd(.16,.42),phase:rnd(0,6)}));
  const embers=Array.from({length:30+Math.min(50,count*8)},()=>({x:rnd(-1,1),y:rnd(-1.5,.22),size:rnd(3,8),speed:rnd(.65,1.4)}));
  return {x,y,floor,count,scale,radius:blastRadius(count),age:0,life:1.75,rays,smoke,embers};
}
function blastObjects(game,b){
  for(const p of [...game.props,...game.propDebris]){
    if(p.broken||p.holder||p.floor!==b.floor)continue;
    const dx=p.x-b.x,dy=p.y-b.y,d=Math.hypot(dx,dy),k=clamp(1-d/b.radius,0,1);
    if(k<=0)continue;
    const dir=Math.sign(dx)||((p.id%2)?1:-1),force=(210+680*k)*k/Math.pow(p.mass||.55,.35);
    p.vx=(p.vx||0)+dir*force;p.vy=(p.vy||0)-force*(.42+Math.max(0,-dy/(d||1))*.3);
    p.spin=(p.spin||0)+dir*k*5;
    if(k>.82&&['table','chair','vase'].includes(p.kind))breakProp(game,p,force,{x:p.x-dir*p.w*.3,y:p.y,nx:dir,ny:-.3});
  }
  for(const bitem of game.droppedBats||[]){
    if(bitem.gy!==b.floor)continue;
    const dx=bitem.x-b.x,d=Math.hypot(dx,bitem.y-b.y),k=clamp(1-d/b.radius,0,1);
    if(k<=0)continue;
    bitem.settled=false;bitem.vx+=(Math.sign(dx)||1)*500*k;bitem.vy-=320*k;bitem.va+=(Math.sign(dx)||1)*5*k;
  }
  for(const f of game.fighters){
    const chair=f.chair;if(!chair||chair.attached||chair.floor!==b.floor)continue;
    const dx=chair.x-b.x,d=Math.hypot(dx,chair.y-40-b.y),k=clamp(1-d/b.radius,0,1);
    if(k<=0)continue;
    chair.vx+=(Math.sign(dx)||1)*(120+480*k)*k;chair.vy-=(80+240*k)*k;
  }
  for(const duck of game.ducks||[]){
    // Ducks may be airborne, so their current position matters more than the
    // last floor on which they landed.
    if((b.floor===BRIDGE_Y)!==(duck.y<=BRIDGE_Y+9))continue;
    const dx=duck.x-b.x,d=Math.hypot(dx,duck.y-b.y),k=clamp(1-d/b.radius,0,1);
    if(k<=0)continue;
    const dir=Math.sign(dx)||1;duck.settled=false;duck.vx+=dir*480*k;duck.vy-=300*k;duck.spin+=dir*5*k;
  }
}
function detonate(game,origin){
  if(!active(game,origin))return;
  const cluster=clusterFor(game,origin),count=cluster.length;
  const x=cluster.reduce((v,p)=>v+p.x,0)/count,y=cluster.reduce((v,p)=>v+p.y,0)/count;
  const b=createBlast(x,y,origin.floor,count);
  // Remove every component before applying the wave; simultaneous fuses are
  // consumed exactly once, and cannot recursively detonate a second time.
  for(const p of cluster)removeProp(game,p);
  game.explosions.push(b);game.scorches.push(createScorch(x,b.floor,b.scale));
  if(game.scorches.length>80)game.scorches.shift();
  for(const f of game.fighters)game.blastFighter?.(f,b);
  blastObjects(game,b);game.blastSound?.(x,y,b.scale);
}
export function updateDynamite(game,dt){
  game.explosions ||= [];game.scorches ||= [];
  for(const b of game.explosions)b.age+=dt;
  game.explosions=game.explosions.filter(b=>b.age<b.life);
  const ready=[];
  for(const p of game.props){
    if(!active(game,p))continue;
    if(p.fuseJustLit){p.fuseJustLit=false;continue;}
    p.fuseAge+=dt;p.fuse=Math.max(0,p.fuse-dt);
    if(p.fuse<=1e-8)ready.push(p);
  }
  for(const p of ready)detonate(game,p);
}
export function drawScorches(g,game){
  g.save();g.globalAlpha=.8;g.fillStyle='#100f12';
  for(const mark of game.scorches||[])for(const bar of mark.bars){
    g.fillRect(Math.round((mark.x+bar.x)/3)*3,Math.round((mark.floor+bar.y)/3)*3,bar.w,bar.h);
  }
  g.restore();
}
function star(g,b,cx,cy,radius,color,phase){
  g.fillStyle=color;g.beginPath();
  const point=(a,r)=>{
    const x=cx+Math.cos(a)*r*1.08,y=Math.min(b.floor+9,cy+Math.sin(a)*r*(Math.sin(a)<0?1.22:.4));
    return [Math.round(x/3)*3,Math.round(y/3)*3];
  };
  b.rays.forEach((ray,i)=>{
    const a=ray.a+phase;
    const step=Math.PI*2/b.rays.length;
    const inner=point(a-step*.48,radius*ray.notch),tip=point(a,radius*ray.r),next=point(a+step*.48,radius*ray.notch);
    if(i===0)g.moveTo(...inner);else g.lineTo(...inner);
    g.lineTo(...tip);g.lineTo(...next);
  });
  g.closePath();g.fill();
}
function drawBlast(g,b){
  const t=b.age,expand=smooth(t/.24),fire=clamp(1-Math.max(0,t-.28)/.72,0,1);
  const rise=smooth(t/.8),r=(30+130*expand)*b.scale,cx=b.x,cy=b.y-12*b.scale-30*rise*b.scale;
  g.save();g.imageSmoothingEnabled=false;
  // Smoke blooms behind the bright flame, then remains after the fire fades.
  // Its blocky silhouettes and the asymmetrical rays are freshly generated
  // for every detonation rather than a repeated circular sprite.
  const smokeAlpha=smooth((t-.08)/.3)*clamp((b.life-t)/.65,0,1)*.72;
  if(smokeAlpha>0)for(const cloud of b.smoke){
    const x=cx+cloud.x*r*(.45+.25*rise),y=cy-cloud.y*r*(.35+.8*rise),s=cloud.size*r*(.7+.4*rise);
    if(y>b.floor)continue;
    g.globalAlpha=smokeAlpha;g.fillStyle=t<.45?'#65332b':'#464146';
    const X=Math.round(x/3)*3,Y=Math.round(y/3)*3,S=Math.max(6,Math.round(s/3)*3);
    g.fillRect(X-S,Y-S*.42,S*2,S*.85);g.fillRect(X-S*.72,Y-S*.75,S*1.48,S*1.45);
    g.fillStyle=t<.55?'#a35135':'#69605d';g.fillRect(X-S*.5,Y-S*.65,S*.75,Math.max(3,S*.24));
  }
  if(fire>0){
    g.globalAlpha=Math.min(1,fire*1.5);
    star(g,b,cx,cy,r,'#49201d',.015);
    star(g,b,cx,cy,r*.84,t<.38?'#ca3e1f':'#87382e',0);
    star(g,b,cx-5*b.scale,cy+4*b.scale,r*.64,t<.32?'#ff922a':'#df6c2d',-.015);
    star(g,b,cx+4*b.scale,cy+8*b.scale,r*.42,t<.20?'#fff0ad':'#ffc94e',.02);
  }
  g.globalAlpha=clamp(1-t/1.1,0,1);
  for(const e of b.embers){
    const x=cx+e.x*r*(.3+t*e.speed),y=Math.min(b.floor+3,cy+e.y*r*(.4+t*e.speed));
    g.fillStyle=t<.4?'#ffdb72':'#d76432';const s=Math.max(3,Math.round(e.size*b.scale/3)*3);
    g.fillRect(Math.round(x/3)*3,Math.round(y/3)*3,s,Math.max(3,s*.55));
  }
  g.restore();
}
let fearImage=null;
function fearIcon(){
  if(!fearImage&&typeof Image!=='undefined'){fearImage=new Image();fearImage.src='/icons/fear.png';}
  return fearImage;
}
export function drawDynamiteEffects(g,game){
  for(const p of game.props){
    if(!active(game,p))continue;
    const pulse=.48+.52*(.5+.5*Math.sin((p.fuseAge||0)*Math.PI*3));
    const x=Math.round(p.x/3)*3,y=Math.round((propBounds(p).top-22)/3)*3;
    g.save();g.textAlign='center';g.font="bold 20px 'Press Start 2P', monospace";
    g.globalAlpha=pulse;g.fillStyle='#361817';g.fillText(String(Math.max(1,Math.ceil(p.fuse))),x+2,y+2);
    g.fillStyle='#ffe1a1';g.fillText(String(Math.max(1,Math.ceil(p.fuse))),x,y);g.restore();
  }
  for(const b of game.explosions||[])drawBlast(g,b);
  const afraid=game.fighters.filter(f=>f.fearTime>0&&f.visible&&f.hp>0&&f.rig);
  const image=afraid.length?fearIcon():null;
  for(const f of afraid){
    const x=f.rig.head.x,y=f.rig.head.y-48;
    g.save();g.globalAlpha=clamp(f.fearTime*2,0,1);
    if(image?.complete&&image.naturalWidth)g.drawImage(image,x-14,y-14,28,28);
    else {g.fillStyle='#f2c43d';g.fillRect(x-10,y-10,20,20);g.fillStyle='#432a21';g.fillRect(x-6,y-5,4,4);g.fillRect(x+2,y-5,4,4);g.fillRect(x-3,y+3,6,5);}
    g.restore();
  }
}
