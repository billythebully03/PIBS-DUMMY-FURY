// @ts-nocheck
// Fast, swept projectiles and physical cartridges. Shots use the articulated
// body rather than a screen-space cursor or a randomly selected victim.
const SPEED=4200,MAX_LIFE=.42,FLASH_LIFE=.12,TRACE_LIFE=.085;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const rand=(a,b)=>a+Math.random()*(b-a);
function segmentDistance(x,y,a,b){
  const dx=b.x-a.x,dy=b.y-a.y,l=dx*dx+dy*dy||1;
  const t=clamp(((x-a.x)*dx+(y-a.y)*dy)/l,0,1);
  return Math.hypot(x-a.x-dx*t,y-a.y-dy*t);
}
export function bulletZone(f,x,y){
  const r=f?.rig;if(!r||f.gorePieces)return null;
  if(!f.headDestroyed&&Math.hypot(x-r.head.x,y-(r.head.y-6))<18)return {zone:'head',part:'head'};
  if(segmentDistance(x,y,r.neck,r.pel)<17)return {zone:'torso',part:'torso'};
  for(const side of ['N','F']){
    if(segmentDistance(x,y,r.sh,r['e'+side])<8)return {zone:'torso',side,part:'u'+side};
    if(segmentDistance(x,y,r['e'+side],r['w'+side])<7)return {zone:'torso',side,part:'f'+side};
  }
  for(const side of ['N','F']){
    if(segmentDistance(x,y,r.pel,r['k'+side])<10)return {zone:'leg',side,part:'t'+side};
    if(segmentDistance(x,y,r['k'+side],r['a'+side])<9)return {zone:'leg',side,part:'s'+side};
  }
  return null;
}
export function resetFirearms(game){game.bullets=[];game.shells=[];game.muzzleFlashes=[];game.bulletTraces=[];}
// Transform the real barrel position with the artwork, including its size and
// the mirrored grip. The slide moves independently of this fixed barrel.
export function pistolMuzzle(p){
  const a=p.angle||0,ux=Math.cos(a),uy=Math.sin(a),localY=-(p.h||32)*9/32*(p.weaponFlip||1);
  const localX=(p.w||48)*11/24;
  return {x:p.x+ux*localX-uy*localY,y:p.y+uy*localX+ux*localY,ux,uy};
}
export function spawnPistolShot(game,owner,p){
  if(!owner?.rig||p?.kind!=='pistol'||p.holder!==owner||owner.carriedProp!==p)return false;
  const m=pistolMuzzle(p),dir=owner.dir||1;
  game.bullets ||= [];game.shells ||= [];game.muzzleFlashes ||= [];game.bulletTraces ||= [];
  game.bullets.push({x:m.x,y:m.y,px:m.x,py:m.y,vx:m.ux*SPEED,vy:m.uy*SPEED,age:0,owner,floor:owner.gy});
  game.muzzleFlashes.push({x:m.x,y:m.y,angle:Math.atan2(m.uy,m.ux),weaponId:p.id,age:0,life:FLASH_LIFE});
  p.slide=1;
  game.shells.push({x:p.x-m.ux*3,y:p.y-5,vx:-dir*rand(85,150),vy:-rand(120,190),
    angle:rand(-1,1),spin:rand(-12,12),floor:owner.gy,age:0,life:rand(3,5),settled:false});
  if(game.bullets.length>80)game.bullets.splice(0,game.bullets.length-80);
  if(game.shells.length>80)game.shells.splice(0,game.shells.length-80);
  if(game.muzzleFlashes.length>24)game.muzzleFlashes.shift();
  return true;
}
// Find the other side of this same articulated body, without hitting another
// person. It supplies a separate, body-local exit wound and exit spray.
function exitPoint(f,x,y,ux,uy,first){
  let last={x,y,zone:first.zone,side:first.side,part:first.part};
  for(let d=2;d<=150;d+=2){
    const nx=x+ux*d,ny=y+uy*d,zone=bulletZone(f,nx,ny);
    if(!zone)break;
    last={x:nx,y:ny,...zone};
  }
  return last;
}
export function updateFirearms(game,dt,bridgeY,worldTop){
  game.bulletTraces ||= [];
  for(const t of game.bulletTraces)t.age+=dt;
  game.bulletTraces=game.bulletTraces.filter(t=>t.age<t.life);
  for(const p of game.props||[])if(p.kind==='pistol'&&p.slide>0)p.slide=Math.max(0,p.slide-dt/.11);
  for(const b of game.bullets||[]){
    b.age+=dt;b.px=b.x;b.py=b.y;
    // Sweep at sub-body-pixel intervals, so a 4,200-unit/s bullet cannot
    // tunnel through a person even at 30 Hz or on a delayed frame.
    const dx=b.vx*dt,dy=b.vy*dt,steps=Math.max(1,Math.ceil(Math.hypot(dx,dy)/4));
    const speed=Math.hypot(b.vx,b.vy)||1,ux=b.vx/speed,uy=b.vy/speed;
    let x=b.x,y=b.y;
    for(let i=1;i<=steps;i++){
      const nx=b.px+dx*i/steps,ny=b.py+dy*i/steps;
      const deck=game.hasUpperSurface?.(nx)??true;
      if((deck&&((y<bridgeY&&ny>=bridgeY)||(y>bridgeY+18&&ny<=bridgeY+18)))||
         ny>=game.gy+2||ny<=worldTop+8||nx<=34||nx>=game.W-34){b.dead=true;x=nx;y=ny;break;}
      let hit=null;
      for(const f of game.fighters){
        if(f===b.owner||f.hp<=0||!f.visible||f.state==='spawn'||!f.rig||game.areAllies(f,b.owner))continue;
        const zone=bulletZone(f,nx,ny);
        if(zone){hit={f,...zone};break;}
      }
      x=nx;y=ny;
      if(hit){
        const exit=exitPoint(hit.f,nx,ny,ux,uy,hit);
        hit.f.receiveBullet(b.owner,hit.zone,hit.side,{x,y,dir:Math.sign(b.vx)||b.owner?.dir||1,
          ux,uy,part:hit.part,exit});
        b.dead=true;break;
      }
    }
    if(Math.hypot(x-b.px,y-b.py)>1)game.bulletTraces.push({x1:b.px,y1:b.py,x2:x,y2:y,age:0,life:TRACE_LIFE});
    b.x=x;b.y=y;
  }
  if(game.bulletTraces.length>100)game.bulletTraces.splice(0,game.bulletTraces.length-100);
  game.bullets=(game.bullets||[]).filter(b=>!b.dead&&b.age<MAX_LIFE);
  for(const flash of game.muzzleFlashes||[]){
    flash.age+=dt;
    const p=(game.props||[]).find(p=>p.id===flash.weaponId&&p.holder?.carriedProp===p&&!p.carriedStowed);
    if(p){const m=pistolMuzzle(p);flash.x=m.x;flash.y=m.y;flash.angle=Math.atan2(m.uy,m.ux);}
  }
  game.muzzleFlashes=(game.muzzleFlashes||[]).filter(f=>f.age<f.life);
  for(const s of game.shells||[]){
    s.age+=dt;
    if(s.settled)continue;
    s.x+=s.vx*dt;s.y+=s.vy*dt;s.vy+=1100*dt;s.angle+=s.spin*dt;
    s.vx*=Math.exp(-dt*.8);
    if(s.y>=s.floor-2){
      s.y=s.floor-2;s.vy=-Math.abs(s.vy)*.28;s.vx*=.68;s.spin*=.65;
      if(Math.abs(s.vy)<36){s.vy=0;s.vx=0;s.spin=0;s.settled=true;}
    }
  }
  game.shells=(game.shells||[]).filter(s=>s.age<s.life);
}
export function drawFirearms(g,game){
  g.save();g.imageSmoothingEnabled=false;g.lineCap='butt';
  for(const t of game.bulletTraces||[]){
    g.globalAlpha=clamp(1-t.age/t.life,0,1)*.9;
    g.strokeStyle='#ffbb23';g.lineWidth=4;g.beginPath();g.moveTo(t.x1,t.y1);g.lineTo(t.x2,t.y2);g.stroke();
    g.strokeStyle='#fff58c';g.lineWidth=1.5;g.beginPath();g.moveTo(t.x1,t.y1);g.lineTo(t.x2,t.y2);g.stroke();
  }
  for(const s of game.shells||[]){
    g.save();g.translate(Math.round(s.x),Math.round(s.y));g.rotate(s.angle);
    g.globalAlpha=clamp((s.life-s.age)*2,0,1);g.fillStyle='#55482d';g.fillRect(-2,-1,5,3);
    g.fillStyle='#d8ba6b';g.fillRect(-1,-1,3,2);g.fillStyle='#f3dc99';g.fillRect(0,-1,2,1);g.restore();
  }
  for(const f of game.muzzleFlashes||[]){
    g.save();g.translate(Math.round(f.x),Math.round(f.y));g.rotate(f.angle);
    const k=clamp(1-f.age/f.life,0,1);g.globalAlpha=k;
    // A longer, hot, stepped muzzle blast that contracts as it fades.
    const length=25+11*k;
    g.fillStyle='#ec801c';g.fillRect(0,-5,10,10);g.fillRect(8,-3,length-8,6);
    g.fillRect(11,-9,5,18);g.fillRect(20,-5,6,10);
    g.fillStyle='#ffd33e';g.fillRect(0,-3,Math.max(1,length-5),6);g.fillRect(8,-7,5,14);
    g.fillStyle='#fff5b0';g.fillRect(0,-2,Math.max(1,length-13),4);g.fillRect(5,-5,3,10);
    g.fillStyle='#ffffff';g.fillRect(0,-1,10,2);g.restore();
  }
  g.restore();
}
