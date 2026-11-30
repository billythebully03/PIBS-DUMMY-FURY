// @ts-nocheck
const rand=(a,b)=>a+Math.random()*(b-a);

export function resetSandboxEffects(game){game.steam=[];game.waterDrops=[];}
export function updateSandboxEffects(game,dt){
  game.steam ||= [];game.waterDrops ||= [];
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
    f.wetTime=Math.max(0,(f.wetTime||0)-dt);
    if(f.wetTime>0&&f.rig&&f.state!=='social_bath'){
      f.dripTimer=(f.dripTimer||0)-dt;
      if(f.dripTimer<=0){
        f.dripTimer=rand(.16,.36)+(12-f.wetTime)*.012;
        game.waterDrops.push({x:f.rig.pel.x+rand(-16,16),y:f.rig.pel.y+rand(-30,20),vx:rand(-16,16),vy:rand(40,100),floor:f.gy,age:0,life:2});
      }
    }
  }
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
  for(const n of game.steam||[]){
    const fade=Math.min(1,n.age*2,(n.life-n.age)*1.4);g.globalAlpha=n.alpha*fade;g.fillStyle='#e1e9e2';
    const x=Math.round(n.x/3)*3,y=Math.round(n.y/3)*3;
    g.fillRect(x,y,9,6);g.fillRect(x+3,y-3,6,3);g.fillRect(x-3,y+3,9,3);
  }
  for(const n of game.waterDrops||[]){g.globalAlpha=Math.min(.85,(n.life-n.age)*3);g.fillStyle='#a6dbe1';g.fillRect(Math.round(n.x/2)*2,Math.round(n.y/2)*2,3,n.splash?3:6);}
  g.globalAlpha=1;
}
