// @ts-nocheck
import { propBounds } from './props';
import { setRadio } from './radio';

export type Behavior = 'good' | 'passive' | 'aggressive' | 'evil';
export const BEHAVIORS: {key:Behavior; label:string; description:string[]; icon:string}[] = [
  {key:'passive',label:'Пассивный',icon:'/icons/passive.png',description:[
    'Не жди первого удара:', 'он гуляет и отдыхает,', 'но за себя постоит']},
  {key:'good',label:'Добрый',icon:'/icons/good.png',description:[
    'С ним у тебя мирно:', 'любит музыку и беседы,', 'готов заступиться']},
  {key:'aggressive',label:'Агрессивный',icon:'/icons/aggressive.png',description:[
    'С ним будь начеку:', 'может выключить музыку', 'и затеять драку']},
  {key:'evil',label:'Злой',icon:'/icons/evil.png',description:[
    'С ним ты не соскучишься:', 'почти сразу выберет цель', 'и полезет в драку']}
];
export const isBehavior = value => BEHAVIORS.some(item=>item.key===value);
const icons=Object.create(null);
function iconFor(type){
  if(!icons[type]&&typeof Image!=='undefined'){
    const img=icons[type]=new Image();img.src=BEHAVIORS.find(b=>b.key===type)?.icon||'/icons/passive.png';
  }
  return icons[type];
}
const usable=f=>f&&f.hp>0&&f.visible&&!f.gorePieces;
const sameFloor=(a,b)=>Math.abs(a.gy-(b.gy??b.floor))<30;
const ready=f=>usable(f)&&['idle','run'].includes(f.state)&&!f.combatTarget;
function clearControls(f){const c=f.ctrl;c.mx=0;c.jump=false;c.punch=false;c.run=false;c.laser=false;c.hop=false;c.noFace=true;c.crouch=false;}
function between(f,a,b){return f.ambientBetween?f.ambientBetween(a,b):a+Math.random()*(b-a);}
function random(f){return f.ambientRandom?f.ambientRandom():Math.random();}

export function initSocial(f,behavior='passive'){
  f.behavior=isBehavior(behavior)?behavior:'passive';f.behaviorIconTime=5;
  f.socialDecision=between(f,.8,2.5);f.socialGoal=null;f.combatTarget=null;f.combatTimeout=0;
  f.socialPartner=null;f.socialTimer=0;f.seatProp=null;f.radioTarget=null;f.socialSpeechTimer=0;
}
function isSocialState(state){return ['social_chat','social_dance','sit_enter','social_sit','sit_exit','radio_use'].includes(state);}
export function endSocial(f,withPartner=true){
  if(!f)return;
  const partner=f.socialPartner;f.socialPartner=null;
  if(f.seatProp?.occupiedBy===f)f.seatProp.occupiedBy=null;
  f.seatProp=null;f.radioTarget=null;f.socialGoal=null;
  if(isSocialState(f.state)){f.state='idle';f.st=0;f.vx=0;f.vy=0;}
  if(withPartner&&partner?.socialPartner===f){partner.socialPartner=null;endSocial(partner,false);}
}
function validTarget(game,f,o){return usable(o)&&o!==f&&game.fighters.includes(o)&&!game.areAllies(f,o);}
function nearest(game,f,filter=()=>true){
  return game.fighters.filter(o=>validTarget(game,f,o)&&sameFloor(f,o)&&filter(o))
    .sort((a,b)=>Math.abs(a.x-f.x)-Math.abs(b.x-f.x))[0]||null;
}
export function beginAggression(game,attacker,target){
  if(!validTarget(game,attacker,target)||!usable(attacker))return false;
  endSocial(attacker);attacker.combatTarget=target;attacker.combatTimeout=22;
  if(attacker.autopilot){attacker.autopilot.mode='engage';attacker.autopilot.modeT=0;}
  return true;
}
export function noticeSocialHit(game,victim,attacker){
  if(!game.socialMode||!validTarget(game,victim,attacker)||!usable(victim))return;
  // Only an actual attack makes a peaceful victim retaliate; a hostile person
  // merely walking nearby does not make passive NPCs strike first.
  endSocial(victim);victim.combatTarget=attacker;victim.combatTimeout=22;
  if(validTarget(game,attacker,victim)){attacker.combatTarget=victim;attacker.combatTimeout=22;}
  for(const other of game.fighters){
    if(other===victim||other===attacker||!usable(other)||other.combatTarget||!sameFloor(other,victim)||
       ['spawn','ragdoll','getup','hit','stagger_fall','push_stagger'].includes(other.state)||Math.abs(other.x-victim.x)>440)continue;
    const chance=other.behavior==='good'?.68:other.behavior==='passive'?.19:.05;
    const decision=random(other);
    if(decision<chance){beginAggression(game,other,attacker);}
    else if(other.behavior==='good'||other.behavior==='passive'){
      endSocial(other);other.socialGoal={kind:'flee',from:attacker,remaining:between(other,1.6,3.3)};
    }
  }
}
export function socialCombatPair(a,b){return !!(a.combatTarget===b||b.combatTarget===a);}
export function socialOpponent(game,f,dt){
  if(f.behaviorIconTime>0&&f.visible)f.behaviorIconTime=Math.max(0,f.behaviorIconTime-dt);
  if(f.combatTarget){
    f.combatTimeout-=dt;
    if(!validTarget(game,f,f.combatTarget)||f.combatTimeout<=0){f.combatTarget=null;f.socialDecision=between(f,1.5,3.5);}
  }
  if(f.combatTarget)return f.combatTarget;
  if(f.behavior==='evil'&&ready(f)&&!f.socialGoal?.forced){
    // A short reaction beat lets the spawn animation finish without creating
    // a compulsory scripted opening or rewriting the existing combat brain.
    f.socialDecision-=dt;
    if(f.socialDecision<=0){const target=nearest(game,f);if(target){beginAggression(game,f,target);return target;}f.socialDecision=.6;}
  }
  return null;
}
function reserveGoal(f,kind,target,extra={}){f.socialGoal={kind,target,remaining:14,...extra};}
function radioActive(game,p){return p&&p.kind==='radio'&&game.props.includes(p)&&!p.broken&&!p.holder;}
function availableChair(game,p,f){
  return p&&p.kind==='chair'&&game.props.includes(p)&&!p.broken&&!p.holder&&!p.occupiedBy&&sameFloor(f,p)&&
    Math.abs(p.vx)<35&&Math.abs(p.vy)<45&&Math.abs(Math.sin(p.angle))<.12&&Math.abs(propBounds(p).bottom-p.floor)<8;
}
function startChat(game,f,o){
  if(!ready(f)||!ready(o)||!sameFloor(f,o)||Math.abs(f.x-o.x)>165)return false;
  endSocial(f);endSocial(o);
  const length=between(f,4.5,8);
  for(const [a,b] of [[f,o],[o,f]]){
    a.state='social_chat';a.st=0;a.vx=0;a.dir=b.x>=a.x?1:-1;a.socialPartner=b;
    a.socialTimer=length;a.socialSpeechTimer=between(a,.15,1.1);
  }
  return true;
}
function trySeat(game,f,p){
  if(!ready(f)||f.skin==='hector'||!availableChair(game,p,f))return false;
  p.occupiedBy=f;f.seatProp=p;f.seatFromX=f.x;f.socialTimer=between(f,6,13);
  f.seatRelaxed=random(f)<.5;f.dir=1;f.state='sit_enter';f.st=0;f.vx=0;f.vy=0;f.y=0;f.propSupport=null;f.socialGoal=null;return true;
}
function startDance(f,p){
  if(!ready(f)||f.skin==='hector'||!p.playing)return false;
  f.socialGoal=null;f.radioTarget=p;f.state='social_dance';f.st=0;f.vx=0;f.socialTimer=between(f,6,12);return true;
}
function startRadioUse(f,p,on){
  if(!ready(f)||!radioActive({props:[p]},p))return false;
  f.socialGoal=null;f.radioTarget=p;f.radioAction=on;f.radioUsed=false;
  f.state='radio_use';f.st=0;f.vx=0;f.dir=p.x>=f.x?1:-1;return true;
}
function spontaneous(game,f){
  const nearby=nearest(game,f,o=>ready(o));
  const radios=game.props.filter(p=>radioActive(game,p)&&sameFloor(f,p)&&Math.abs(p.x-f.x)<650)
    .sort((a,b)=>Math.abs(a.x-f.x)-Math.abs(b.x-f.x));
  const playing=radios.find(p=>p.playing);
  if(f.behavior==='aggressive'){
    if(playing&&random(f)<.68){reserveGoal(f,'radio',playing,{on:false});return;}
    if(nearby&&random(f)<.65){beginAggression(game,f,nearby);return;}
  }
  if(f.behavior==='passive'&&nearby&&random(f)<.012){beginAggression(game,f,nearby);return;}
  if(playing&&f.skin!=='hector'){
    const dancers=game.fighters.filter(o=>o.state==='social_dance'&&o.radioTarget===playing).length;
    if(random(f)<Math.min(.8,.38+dancers*.12)){reserveGoal(f,'dance',playing,{side:f.x<playing.x?-1:1});return;}
  }
  const quiet=radios.find(p=>!p.playing&&!p.pending&&!p.audioError);
  if(quiet&&(quiet.hasPlayed||(quiet.lastListeners||0)>0)&&random(f)<Math.min(.8,.16+(quiet.lastListeners||0)*.16)){
    reserveGoal(f,'radio',quiet,{on:true});return;
  }
  const chairs=game.props.filter(p=>availableChair(game,p,f)&&Math.abs(p.x-f.x)<470)
    .sort((a,b)=>Math.abs(a.x-f.x)-Math.abs(b.x-f.x));
  if(chairs.length&&f.skin!=='hector'&&random(f)<.32){reserveGoal(f,'seat',chairs[0]);return;}
  if(nearby&&Math.abs(nearby.x-f.x)<550&&random(f)<.48){reserveGoal(f,'chat',nearby);return;}
}
function emitBlah(game,f){
  const head=f.rig?.head;if(!head)return;
  game.socialSpeech ||= [];
  game.socialSpeech.push({x:head.x+(random(f)-.5)*18,y:head.y-28,age:0,life:between(f,1.05,1.65),speed:between(f,25,38)});
  if(game.socialSpeech.length>48)game.socialSpeech.shift();
}
export function updateSocialAI(game,f,dt){
  clearControls(f);
  if(!usable(f))return true;
  if(['ragdoll','getup','spawn','hit','push_stagger','stagger_fall','run_hit_stop','hector_crawl','hector_remount'].includes(f.state))return true;
  if(f.state==='lamp_hang'||f.state==='lamp_jump'||f.state==='air'||f.state==='hop'){
    f.autopilot.update(dt,f,null,[f]);return true;
  }
  if(f.state==='social_chat'){
    const o=f.socialPartner;f.socialTimer-=dt;f.socialSpeechTimer-=dt;
    if(!usable(o)||o.socialPartner!==f||o.state!=='social_chat'||!sameFloor(f,o)||Math.abs(f.x-o.x)>210||f.socialTimer<=0){endSocial(f);return true;}
    f.dir=o.x>=f.x?1:-1;if(f.socialSpeechTimer<=0){emitBlah(game,f);f.socialSpeechTimer=between(f,.8,1.6);}return true;
  }
  if(f.state==='social_dance'){
    f.socialTimer-=dt;if(!radioActive(game,f.radioTarget)||!f.radioTarget.playing||f.socialTimer<=0)endSocial(f);
    return true;
  }
  if(['sit_enter','social_sit','sit_exit'].includes(f.state)){
    const p=f.seatProp;
    if(!p||!game.props.includes(p)||p.broken||p.holder||p.occupiedBy!==f||Math.abs(Math.sin(p.angle))>.23){endSocial(f);return true;}
    if(f.state==='social_sit'){f.socialTimer-=dt;if(f.socialTimer<=0){f.state='sit_exit';f.st=0;}}
    return true;
  }
  if(f.state==='radio_use'){
    const p=f.radioTarget;if(!radioActive(game,p)){endSocial(f);return true;}
    if(!f.radioUsed&&f.st>=.45){f.radioUsed=true;
      if(!f.radioAction&&p.playing)p.lastListeners=game.fighters.filter(o=>o.state==='social_dance'&&o.radioTarget===p).length;
      setRadio(game,p,f.radioAction);
    }
    if(f.st>=.9)endSocial(f);return true;
  }
  if(!['idle','run'].includes(f.state))return true;
  let goal=f.socialGoal;
  if(goal){
    goal.remaining-=dt;
    if(goal.remaining<=0){f.socialGoal=null;goal=null;}
    else if(goal.kind==='flee'){
      if(!usable(goal.from)){f.socialGoal=null;return true;}
      const d=f.x>=goal.from.x?1:-1;f.dir=d;f.ctrl.mx=d;f.ctrl.run=true;return true;
    }else{
      const p=goal.target;
      const valid=goal.kind==='chat'?usable(p)&&game.fighters.includes(p)&&!p.combatTarget:
        goal.kind==='seat'?availableChair(game,p,f):radioActive(game,p);
      if(!valid||!sameFloor(f,p)){f.socialGoal=null;return true;}
      if(goal.kind==='dance'&&!p.playing){f.socialGoal=null;return true;}
      let desired=p.x,range=goal.kind==='chat'?130:goal.kind==='seat'?p.w/2+22:p.w/2+45;
      if(goal.kind==='dance'){
        const side=goal.side||Math.sign(f.x-p.x)||1;
        desired=clampTarget(p.x+side*(130+((f.id*37)%100)),f.minX,f.maxX);range=35;
      }
      const delta=desired-f.x;
      if(Math.abs(delta)>range){
        f.dir=delta>0?1:-1;f.ctrl.mx=f.dir;f.ctrl.run=Math.abs(delta)>420&&random(f)<.1;return true;
      }
      if(f.state==='run'){f.ctrl.mx=0;return true;}
      f.vx*=.5;
      if(goal.kind==='seat'){if(!trySeat(game,f,p))f.socialGoal=null;}
      else if(goal.kind==='chat'){if(!startChat(game,f,p))f.socialGoal=null;}
      else if(goal.kind==='dance'){if(!startDance(f,p))f.socialGoal=null;}
      else if(goal.kind==='radio'){
        if((p.playing||p.pending)!==goal.on)startRadioUse(f,p,goal.on);else f.socialGoal=null;
      }
      return true;
    }
  }
  if(f.behavior!=='evil'){
    f.socialDecision-=dt;
    if(f.socialDecision<=0){f.socialDecision=between(f,2.6,5.5);spontaneous(game,f);if(f.socialGoal||f.combatTarget)return true;}
  }
  // Reuse the existing calm locomotion, rope and body-vault decisions without
  // feeding the combat brain an unprovoked target.
  f.autopilot.update(dt,f,null,[f]);return true;
}
function clampTarget(x,min,max){return Math.max(min,Math.min(max,x));}
export function commandSocial(game,actor,target,action){
  if(!usable(actor)||!game.fighters.includes(actor)||!target||!sameFloor(actor,target))return false;
  if(action==='attack')return beginAggression(game,actor,target);
  if(action==='chat'){
    if(!validTarget(game,actor,target)||target.combatTarget)return false;
    endSocial(actor);actor.combatTarget=null;if(isSocialState(target.state))endSocial(target);
    reserveGoal(actor,'chat',target,{forced:true});return true;
  }
  if(action==='on'||action==='off'){
    if(!radioActive(game,target))return false;
    endSocial(actor);actor.combatTarget=null;reserveGoal(actor,'radio',target,{on:action==='on',forced:true});return true;
  }
  return false;
}
export function updateSocialEffects(game,dt){
  game.socialSpeech ||= [];
  for(const p of game.socialSpeech){p.age+=dt;p.y-=p.speed*dt;}
  game.socialSpeech=game.socialSpeech.filter(p=>p.age<p.life);
}
export function drawSocialEffects(g,game){
  for(const p of game.socialSpeech||[]){
    g.fillStyle='#eee6d9';g.font="bold 12px 'Press Start 2P', monospace";g.textAlign='center';
    g.fillText('Blah',Math.round(p.x),Math.round(p.y));
  }
  const link=game.socialLink;
  if(!link||!usable(link.actor)||!link.actor.rig)return;
  const from=link.actor.rig.sh,target=link.target;
  const tx=link.menuOpen&&target?(target.rig?.pel?.x??target.x):link.x;
  const ty=link.menuOpen&&target?(target.rig?.pel?.y??target.y):link.y;
  const dx=tx-from.x,dy=ty-from.y,len=Math.hypot(dx,dy)||1,nx=-dy/len,ny=dx/len;
  const time=game.time*3,green=!!link.valid;
  for(let i=0;i<220;i++){
    const u=(i/220+(time*.06)%1)%1,seed=Math.sin(i*78.233)*43758.5453,r=seed-Math.floor(seed);
    const width=(r-.5)*(15+Math.sin(u*Math.PI)*12),x=from.x+dx*u+nx*width,y=from.y+dy*u+ny*width;
    const size=3+(i%4);g.globalAlpha=.18+(i%4)*.1;g.fillStyle=green?'#a4eab2':'#dfdce4';
    g.fillRect(Math.round(x/2)*2,Math.round(y/2)*2,size,size);
  }
  g.globalAlpha=1;
}
export function drawBehaviorIcons(g,game){
  for(const f of game.fighters){
    if(!usable(f)||!f.rig||!(f.behaviorIconTime>0))continue;
    const image=iconFor(f.behavior),x=f.rig.head.x,y=f.rig.head.y-48;
    g.save();g.globalAlpha=.38+.62*(.5+.5*Math.sin((5-f.behaviorIconTime)*5));
    if(image?.complete&&image.naturalWidth)g.drawImage(image,x-11,y-11,22,22);
    else {g.fillStyle='#ddd4c8';g.fillRect(x-5,y-5,10,10);}
    g.restore();
  }
}
