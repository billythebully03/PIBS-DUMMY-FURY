// @ts-nocheck
import { noticeSocialHit } from './social';

const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const rand=(a,b)=>a+Math.random()*(b-a);

export function resetSandboxEffects(game){game.foamParticles=[];game.foamDust=[];game.steam=[];game.waterDrops=[];}
export function updateSandboxEffects(game,dt){
  game.foamParticles ||= [];game.foamDust ||= [];game.steam ||= [];game.waterDrops ||= [];
  for(const p of game.props){
    if(p.kind!=='bath'||p.broken)continue;
    if(p.waterOn&&p.hot&&p.warmth>.08){
      p.steamTimer=(p.steamTimer||0)-dt;
      if(p.steamTimer<=0){
        p.steamTimer=rand(.24,.43);
        game.steam.push({x:p.x+rand(-p.w*.32,p.w*.32),y:p.y-p.h*.24,vx:rand(-5,5),vy:rand(-20,-36),age:0,life:rand(1.5,2.5),alpha:Math.min(.22,p.warmth*.24)});
      }
    }
  }
  for(const f of game.fighters){
    f.foamSlow=Math.max(0,(f.foamSlow||0)-dt);
    f.foamCoat=Math.max(0,(f.foamCoat||0)-dt/9);
    f.wetTime=Math.max(0,(f.wetTime||0)-dt);
    f.foamLoad=Math.max(0,(f.foamLoad||0)-dt*.13);
    f.foamFallCooldown=Math.max(0,(f.foamFallCooldown||0)-dt);
    if(f.wetTime>0&&f.rig&&f.state!=='social_bath'){
      f.dripTimer=(f.dripTimer||0)-dt;
      if(f.dripTimer<=0){
        f.dripTimer=rand(.16,.36)+(12-f.wetTime)*.012;
        game.waterDrops.push({x:f.rig.pel.x+rand(-16,16),y:f.rig.pel.y+rand(-30,20),vx:rand(-16,16),vy:rand(40,100),floor:f.gy,age:0,life:2});
      }
    }
    if(f.state!=='spray'||f.carriedProp?.kind!=='extinguisher'||!f.rig||f.hp<=0)continue;
    f.sprayEmit=(f.sprayEmit||0)+dt*48;
    while(f.sprayEmit>=1){
      f.sprayEmit--;
      const dir=f.dir||1,hand=f.rig.wN;
      game.foamParticles.push({x:hand.x+dir*17,y:hand.y-15,vx:dir*rand(230,390),vy:rand(-80,75),
        floor:f.gy,owner:f,dir,age:0,life:rand(.55,.95),size:rand(3,8)});
    }
  }
  for(const n of game.foamParticles){
    n.age+=dt;n.x+=n.vx*dt;n.y+=n.vy*dt;n.vx*=Math.exp(-dt*1.1);n.vy+=95*dt;
    if(n.y>=n.floor-2){
      game.foamDust.push({x:n.x,y:n.floor+rand(-1,5),age:0,life:rand(6,11),size:rand(3,8)});n.dead=true;continue;
    }
    for(const f of game.fighters){
      if(f===n.owner||f.hp<=0||!f.visible||!f.rig||Math.abs(f.gy-n.floor)>30||game.areAllies(f,n.owner))continue;
      const top=Math.min(f.rig.head.y-15,f.rig.pel.y-35),bottom=Math.max(f.rig.pel.y+35,f.rig.aN.y);
      if(n.x<f.x-31||n.x>f.x+31||n.y<top||n.y>bottom)continue;
      n.dead=true;f.foamSlow=Math.max(f.foamSlow||0,2.7);f.foamCoat=Math.min(1,(f.foamCoat||0)+.08);
      f.foamLoad=(f.foamLoad||0)+.12;
      if(!f.combatTarget)noticeSocialHit(game,f,n.owner);
      if(['idle','run','hit','push_stagger'].includes(f.state))f.vx+=n.dir*24;
      if(f.foamLoad>=.7&&f.foamFallCooldown<=0&&f.state!=='ragdoll'&&f.state!=='getup'&&f.state!=='spawn'){
        f.foamFallCooldown=4;f.foamLoad=0;f.toRagdoll(n.dir*180,140);
      }
      break;
    }
  }
  game.foamParticles=game.foamParticles.filter(n=>!n.dead&&n.age<n.life).slice(-500);
  for(const n of game.foamDust)n.age+=dt;
  game.foamDust=game.foamDust.filter(n=>n.age<n.life).slice(-300);
  for(const n of game.steam){n.age+=dt;n.x+=n.vx*dt+Math.sin(n.age*3)*2*dt;n.y+=n.vy*dt;}
  game.steam=game.steam.filter(n=>n.age<n.life).slice(-120);
  for(const n of game.waterDrops){
    n.age+=dt;n.x+=n.vx*dt;n.y+=n.vy*dt;n.vy+=750*dt;
    if(n.y>=n.floor){
      n.dead=true;
      if(!n.splash)for(let i=0;i<3;i++)game.waterDrops.push({x:n.x,y:n.floor-2,vx:rand(-65,65),vy:rand(-115,-45),floor:n.floor,age:0,life:.32,splash:true});
    }
  }
  game.waterDrops=game.waterDrops.filter(n=>!n.dead&&n.age<n.life).slice(-180);
}
export function drawSandboxEffects(g,game){
  for(const n of game.foamDust||[]){g.globalAlpha=Math.min(.7,(n.life-n.age)*.22);g.fillStyle='#dae3de';g.fillRect(Math.round(n.x/3)*3,Math.round(n.y/3)*3,n.size,3);}
  for(const n of game.foamParticles||[]){
    g.globalAlpha=Math.min(.85,(n.life-n.age)*3);g.fillStyle=n.age<.15?'#f8f8ed':'#cbd8d4';
    const size=Math.max(3,Math.round((n.size+n.age*8)/3)*3);g.fillRect(Math.round(n.x/3)*3,Math.round(n.y/3)*3,size,size);
  }
  for(const f of game.fighters){
    if(!(f.foamCoat>0)||!f.rig||!f.visible)continue;
    g.globalAlpha=Math.min(.85,f.foamCoat);g.fillStyle='#e3eae3';
    const R=f.rig;
    for(const [key,dx,dy] of [['sh',-5,8],['pel',6,-14],['pel',-12,3],['eN',-3,1],['kF',2,0],['head',4,9]]){
      const v=R[key];if(v)g.fillRect(Math.round((v.x+dx)/3)*3,Math.round((v.y+dy)/3)*3,6,5);
    }
  }
  for(const n of game.steam||[]){
    const fade=Math.min(1,n.age*2,(n.life-n.age)*1.4);g.globalAlpha=n.alpha*fade;g.fillStyle='#e1e9e2';
    const x=Math.round(n.x/3)*3,y=Math.round(n.y/3)*3;
    g.fillRect(x,y,9,6);g.fillRect(x+3,y-3,6,3);g.fillRect(x-3,y+3,9,3);
  }
  for(const n of game.waterDrops||[]){g.globalAlpha=Math.min(.85,(n.life-n.age)*3);g.fillStyle='#a6dbe1';g.fillRect(Math.round(n.x/2)*2,Math.round(n.y/2)*2,n.splash?3:3,n.splash?3:6);}
  g.globalAlpha=1;
}
