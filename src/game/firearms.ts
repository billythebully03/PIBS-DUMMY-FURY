// @ts-nocheck
// Fast, swept projectiles and small physical cartridges. Shots use the real
// articulated body, not a screen-space cursor or a randomly selected victim.
const SPEED=4200,MAX_LIFE=.42,FLASH_LIFE=.07;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const rand=(a,b)=>a+Math.random()*(b-a);
function segmentDistance(x,y,a,b){
  const dx=b.x-a.x,dy=b.y-a.y,l=dx*dx+dy*dy||1;
  const t=clamp(((x-a.x)*dx+(y-a.y)*dy)/l,0,1);
  return Math.hypot(x-a.x-dx*t,y-a.y-dy*t);
}
export function bulletZone(f,x,y){
  const r=f?.rig;if(!r||f.gorePieces)return null;
  if(!f.headDestroyed&&Math.hypot(x-r.head.x,y-(r.head.y-6))<18)return {zone:'head'};
  if(segmentDistance(x,y,r.neck,r.pel)<17)return {zone:'torso'};
  for(const side of ['N','F']){
    if(segmentDistance(x,y,r.sh,r['e'+side])<8||segmentDistance(x,y,r['e'+side],r['w'+side])<7)
      return {zone:'torso'};
  }
  for(const side of ['N','F']){
    if(segmentDistance(x,y,r.pel,r['k'+side])<10||segmentDistance(x,y,r['k'+side],r['a'+side])<9)
      return {zone:'leg',side};
  }
  return null;
}
export function resetFirearms(game){game.bullets=[];game.shells=[];game.muzzleFlashes=[];}
// The pistol artwork points along local +X; weaponFlip reflects its grip on
// left-facing fighters. The muzzle is transformed exactly like drawProp.
export function pistolMuzzle(p){
  const a=p.angle||0,ux=Math.cos(a),uy=Math.sin(a),localY=-9*(p.weaponFlip||1);
  return {x:p.x+ux*22-uy*localY,y:p.y+uy*22+ux*localY,ux,uy};
}
export function spawnPistolShot(game,owner,p){
  if(!owner?.rig||p?.kind!=='pistol'||p.holder!==owner||owner.carriedProp!==p)return false;
  const m=pistolMuzzle(p),dir=owner.dir||1;
  game.bullets ||= [];game.shells ||= [];game.muzzleFlashes ||= [];
  game.bullets.push({x:m.x,y:m.y,px:m.x,py:m.y,vx:m.ux*SPEED,vy:m.uy*SPEED,age:0,owner,floor:owner.gy});
  game.muzzleFlashes.push({x:m.x,y:m.y,angle:Math.atan2(m.uy,m.ux),age:0,life:FLASH_LIFE});
  game.shells.push({x:p.x-m.ux*3,y:p.y-5,vx:-dir*rand(85,150),vy:-rand(120,190),
    angle:rand(-1,1),spin:rand(-12,12),floor:owner.gy,age:0,life:rand(3,5),settled:false});
  if(game.bullets.length>80)game.bullets.splice(0,game.bullets.length-80);
  if(game.shells.length>80)game.shells.splice(0,game.shells.length-80);
  if(game.muzzleFlashes.length>24)game.muzzleFlashes.shift();
  return true;
}
export function updateFirearms(game,dt,bridgeY,worldTop){
  for(const b of game.bullets||[]){
    b.age+=dt;b.px=b.x;b.py=b.y;
    // Sweep at sub-body-pixel intervals, so a 4,200-unit/s bullet cannot
    // tunnel through a person even at 30 Hz or on a delayed frame.
    const dx=b.vx*dt,dy=b.vy*dt,steps=Math.max(1,Math.ceil(Math.hypot(dx,dy)/4));
    let x=b.x,y=b.y;
    for(let i=1;i<=steps;i++){
      const nx=b.px+dx*i/steps,ny=b.py+dy*i/steps;
      if((y<bridgeY&&ny>=bridgeY)||(y>bridgeY+18&&ny<=bridgeY+18)||
         ny>=game.gy+2||ny<=worldTop+8||nx<=34||nx>=game.W-34){b.dead=true;x=nx;y=ny;break;}
      let hit=null;
      for(const f of game.fighters){
        if(f===b.owner||f.hp<=0||!f.visible||f.state==='spawn'||!f.rig||game.areAllies(f,b.owner))continue;
        const zone=bulletZone(f,nx,ny);
        if(zone){hit={f,...zone};break;}
      }
      x=nx;y=ny;
      if(hit){hit.f.receiveBullet(b.owner,hit.zone,hit.side,{x,y,dir:Math.sign(b.vx)||b.owner?.dir||1});b.dead=true;break;}
    }
    b.x=x;b.y=y;
  }
  game.bullets=(game.bullets||[]).filter(b=>!b.dead&&b.age<MAX_LIFE);
  for(const flash of game.muzzleFlashes||[])flash.age+=dt;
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
  g.save();g.imageSmoothingEnabled=false;
  for(const b of game.bullets||[]){
    g.globalAlpha=.27;g.fillStyle='#e7d8aa';g.fillRect(Math.round(b.x),Math.round(b.y),3,2);
  }
  for(const s of game.shells||[]){
    g.save();g.translate(Math.round(s.x),Math.round(s.y));g.rotate(s.angle);
    g.globalAlpha=clamp((s.life-s.age)*2,0,1);g.fillStyle='#55482d';g.fillRect(-2,-1,5,3);
    g.fillStyle='#d8ba6b';g.fillRect(-1,-1,3,2);g.fillStyle='#f3dc99';g.fillRect(0,-1,2,1);g.restore();
  }
  for(const f of game.muzzleFlashes||[]){
    g.save();g.translate(Math.round(f.x),Math.round(f.y));g.rotate(f.angle);
    g.globalAlpha=clamp(1-f.age/f.life,0,1);
    // Brief, solid pixel silhouette, not a persistent glow or a CSS overlay.
    g.fillStyle='#e89e42';g.fillRect(0,-4,5,8);g.fillRect(5,-2,8,4);g.fillRect(7,-6,3,12);
    g.fillStyle='#ffe0a0';g.fillRect(0,-2,9,4);g.fillRect(4,-4,3,8);
    g.fillStyle='#fff7d2';g.fillRect(1,-1,6,2);g.restore();
  }
  g.restore();
}
