// @ts-nocheck
import { CARRY_KINDS, WEAPON_KINDS, propBounds, grabCarried, dropCarried } from './props';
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
const sameFloor=(a,b)=>!!a&&!!b&&Math.abs(a.gy-(b.gy??b.floor))<30;
const ready=f=>usable(f)&&['idle','run'].includes(f.state)&&!f.combatTarget;
const friends=(a,b)=>!!a?.friends?.has(b)&&!!b?.friends?.has(a);
const between=(f,a,b)=>f.ambientBetween?f.ambientBetween(a,b):a+Math.random()*(b-a);
const random=f=>f.ambientRandom?f.ambientRandom():Math.random();
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function clearControls(f){const c=f.ctrl;c.mx=0;c.jump=false;c.punch=false;c.run=false;c.laser=false;c.hop=false;c.noFace=true;c.crouch=false;}

export function initSocial(f,behavior='passive'){
  f.behavior=isBehavior(behavior)?behavior:'passive';f.behaviorIconTime=5;
  f.socialDecision=between(f,.8,2.5);f.socialGoal=null;f.combatTarget=null;f.combatTimeout=0;
  f.socialPartner=null;f.socialTimer=0;f.seatProp=null;f.bathProp=null;f.radioTarget=null;f.socialSpeechTimer=0;
  f.friends=new Set();f.enemies=new Set();f.socialTruce=new Map();f.friendFlash=0;f.friendNotice=null;
  f.angerTime=0;f.highlightTime=0;f.wetTime=0;f.carriedProp=null;f.pickupProp=null;
  f.foamSlow=0;f.foamCoat=0;f.sprayCooldown=0;f.weaponDecision=0;
}
function isSocialState(state){return ['social_chat','social_dance','sit_enter','social_sit','sit_exit','radio_use','prop_pickup','bath_enter','social_bath','bath_exit'].includes(state);}
export function endSocial(f,withPartner=true){
  if(!f)return;
  const partner=f.socialPartner;f.socialPartner=null;f.chatSession=null;
  if(f.seatProp?.occupiedBy===f)f.seatProp.occupiedBy=null;
  if(f.bathProp?.occupiedBy===f){
    f.bathProp.occupiedBy=null;
    if(f.state==='social_bath'||f.state==='bath_exit'||(f.state==='bath_enter'&&f.st>.5))f.wetTime=12;
  }
  f.seatProp=null;f.bathProp=null;f.radioTarget=null;f.pickupProp=null;f.socialGoal=null;
  if(isSocialState(f.state)){f.state='idle';f.st=0;f.vx=0;f.vy=0;}
  if(withPartner&&partner?.socialPartner===f){partner.socialPartner=null;endSocial(partner,false);}
}
function canMeet(game,f,o){return usable(o)&&o!==f&&game.fighters.includes(o);}
function validTarget(game,f,o){return canMeet(game,f,o)&&!game.areAllies(f,o);}
function nearest(game,f,filter=()=>true,includeFriends=false){
  return game.fighters.filter(o=>(includeFriends?canMeet(game,f,o):validTarget(game,f,o))&&sameFloor(f,o)&&filter(o))
    .sort((a,b)=>Math.abs(a.x-f.x)-Math.abs(b.x-f.x))[0]||null;
}
export function befriend(game,a,b){
  if(!canMeet(game,a,b)||!usable(a)||a.enemies?.has(b)||b.enemies?.has(a))return false;
  a.friends ||= new Set();b.friends ||= new Set();
  if(friends(a,b))return true;
  a.friends.add(b);b.friends.add(a);
  a.friendNotice=b;b.friendNotice=a;a.friendFlash=b.friendFlash=3.2;
  return true;
}
function setFight(f,target,game){
  if(f.combatTarget!==target)f.combatStarted=game.time;
  f.combatTarget=target;f.combatTimeout=22;
}
export function beginAggression(game,attacker,target,force=false){
  if(!validTarget(game,attacker,target)||!usable(attacker))return false;
  if(!force&&(attacker.socialTruce?.get(target)||0)>game.time)return false;
  endSocial(attacker);if(attacker.carriedProp&&!WEAPON_KINDS.includes(attacker.carriedProp.kind))dropCarried(attacker);
  setFight(attacker,target,game);
  if(attacker.autopilot){attacker.autopilot.mode='engage';attacker.autopilot.modeT=0;}
  return true;
}
function finishFight(game,f,o){
  const until=game.time+between(f,9,15);
  for(const [a,b] of [[f,o],[o,f]])if(a&&b){
    a.socialTruce?.set(b,until);
    if(a.combatTarget===b){a.combatTarget=null;a.socialDecision=between(a,3,6);}
    if(a.autopilot){a.autopilot.mode='engage';a.autopilot.modeT=0;}
  }
  if(usable(f)&&['idle','run'].includes(f.state))f.socialGoal={kind:'flee',from:o,remaining:2.2};
}
export function noticeSocialHit(game,victim,attacker){
  if(!game.socialMode||!validTarget(game,victim,attacker)||!usable(victim))return;
  // An argument's preliminary shoves are a bounded exchange, not yet a
  // full-on fight. The ordinary hit path still animates the shove itself.
  if(attacker.socialGoal?.kind==='scuffle'&&attacker.socialGoal.target===victim){victim.angerTime=3;return;}
  endSocial(victim);if(victim.carriedProp&&!WEAPON_KINDS.includes(victim.carriedProp.kind))dropCarried(victim);
  victim.enemies?.add(attacker);attacker.enemies?.add(victim);
  victim.socialTruce?.delete(attacker);attacker.socialTruce?.delete(victim);
  setFight(victim,attacker,game);
  if(validTarget(game,attacker,victim))setFight(attacker,victim,game);
  for(const other of game.fighters){
    if(other===victim||other===attacker||!usable(other)||other.combatTarget||!sameFloor(other,victim)||
       ['spawn','ragdoll','getup','hit','stagger_fall','push_stagger'].includes(other.state)||Math.abs(other.x-victim.x)>440)continue;
    if(friends(other,victim)){beginAggression(game,other,attacker,true);continue;}
    if(friends(other,attacker)){
      // A friend of the aggressor may support them, but never hurts a friend.
      if(!game.areAllies(other,victim)&&random(other)<.55)beginAggression(game,other,victim,true);
      continue;
    }
    if(other.enemies?.has(attacker)&&!other.enemies?.has(victim)&&random(other)<.45){beginAggression(game,other,attacker,true);continue;}
    // Strangers mostly ignore the fight or move away; goodness alone is not
    // a reason to attack an unrelated person.
    if((other.behavior==='good'||other.behavior==='passive')&&random(other)<.43){
      endSocial(other);other.socialGoal={kind:'flee',from:attacker,remaining:between(other,1.8,3.4)};
    }
  }
}
export function socialCombatPair(a,b){return !!(a.combatTarget===b||b.combatTarget===a);}
export function socialOpponent(game,f,dt){
  if(f.behaviorIconTime>0&&f.visible)f.behaviorIconTime=Math.max(0,f.behaviorIconTime-dt);
  f.friendFlash=Math.max(0,(f.friendFlash||0)-dt);f.angerTime=Math.max(0,(f.angerTime||0)-dt);
  f.highlightTime=Math.max(0,(f.highlightTime||0)-dt);f.sprayCooldown=Math.max(0,(f.sprayCooldown||0)-dt);
  if(f.carriedProp){
    f.carryTime=(f.carryTime||0)-dt;
    if(f.carryTime<=0&&!f.combatTarget&&['idle','run'].includes(f.state))dropCarried(f);
  }
  for(const [other,until] of f.socialTruce||[])if(until<=game.time||!game.fighters.includes(other))f.socialTruce.delete(other);
  if(f.combatTarget){
    const o=f.combatTarget;f.combatTimeout-=dt;
    if(!validTarget(game,f,o)||f.combatTimeout<=0||(game.time-(f.combatStarted??game.time)>20))finishFight(game,f,o);
  }
  if(f.combatTarget)return f.combatTarget;
  if(f.behavior==='evil'&&ready(f)&&!f.socialGoal){
    f.socialDecision-=dt;
    if(f.socialDecision<=0){
      const target=nearest(game,f,o=>(f.socialTruce?.get(o)||0)<=game.time);
      if(target&&beginAggression(game,f,target))return target;
      f.socialDecision=1;
    }
  }
  return null;
}
function reserveGoal(f,kind,target,extra={}){f.socialGoal={kind,target,remaining:14,...extra};}
function radioActive(game,p){return p&&p.kind==='radio'&&game.props.includes(p)&&!p.broken&&(!p.holder||usable(p.holder));}
function availableChair(game,p,f){
  return p&&p.kind==='chair'&&game.props.includes(p)&&!p.broken&&!p.holder&&!p.occupiedBy&&sameFloor(f,p)&&
    Math.abs(p.vx)<35&&Math.abs(p.vy)<45&&Math.abs(Math.sin(p.angle))<.12&&Math.abs(propBounds(p).bottom-p.floor)<8;
}
function availableBath(game,p,f){
  return p&&p.kind==='bath'&&game.props.includes(p)&&!p.broken&&!p.holder&&!p.occupiedBy&&sameFloor(f,p)&&
    Math.abs(p.vx)<35&&Math.abs(p.vy)<45&&Math.abs(Math.sin(p.angle))<.12&&Math.abs(propBounds(p).bottom-p.floor)<10;
}
function startChat(game,f,o){
  if(!ready(f)||!ready(o)||!sameFloor(f,o)||Math.abs(f.x-o.x)>165)return false;
  endSocial(f);endSocial(o);
  const length=between(f,5.5,9),badChance=(f.behavior==='aggressive'||o.behavior==='aggressive') ? .3 : .1;
  const chat={owner:f,speaker:f,nextTurn:game.time+between(f,1.2,2.4),nextSpeech:game.time+.18,
    ends:game.time+length,argumentAt:random(f)<badChance?game.time+between(f,2.3,4):Infinity,argumentDone:false};
  for(const [a,b] of [[f,o],[o,f]]){
    a.state='social_chat';a.st=0;a.vx=0;a.dir=b.x>=a.x?1:-1;a.socialPartner=b;a.chatSession=chat;
    a.socialTimer=length;
  }
  return true;
}
function trySeat(game,f,p){
  if(!ready(f)||f.skin==='hector'||!availableChair(game,p,f))return false;
  p.occupiedBy=f;f.seatProp=p;f.seatFromX=f.x;f.socialTimer=between(f,6,13);
  f.seatRelaxed=random(f)<.5;f.dir=p.facing||1;f.state='sit_enter';f.st=0;f.vx=0;f.vy=0;f.y=0;f.propSupport=null;f.socialGoal=null;return true;
}
function tryBath(game,f,p){
  if(!ready(f)||f.skin==='hector'||f.carriedProp||!availableBath(game,p,f))return false;
  p.occupiedBy=f;f.bathProp=p;f.bathFromX=f.x;f.socialTimer=between(f,9,17);
  f.dir=p.facing||1;f.state='bath_enter';f.st=0;f.vx=f.vy=f.y=0;f.socialGoal=null;return true;
}
function startDance(f,p){
  if(!ready(f)||f.skin==='hector'||!p.playing)return false;
  f.socialGoal=null;f.radioTarget=p;f.state='social_dance';f.st=0;f.vx=0;f.socialTimer=between(f,8,15);
  f.danceStyle=Math.floor(random(f)*4);f.dancePhase=random(f)*6.28;return true;
}
function startRadioUse(f,p,on){
  if(!ready(f)||!p||p.broken)return false;
  f.socialGoal=null;f.radioTarget=p;f.radioAction=on;f.radioUsed=false;
  f.state='radio_use';f.st=0;f.vx=0;f.dir=p.x>=f.x?1:-1;return true;
}
function startPickup(f,p,combat=false){
  if(!(combat?usable(f)&&['idle','run'].includes(f.state):ready(f))||f.carriedProp||!p||p.holder||!CARRY_KINDS.includes(p.kind)||f.skin==='hector')return false;
  f.socialGoal=null;f.pickupProp=p;f.state='prop_pickup';f.st=0;f.vx=0;f.dir=p.x>=f.x?1:-1;return true;
}
function spontaneous(game,f){
  const nearby=nearest(game,f,o=>ready(o),true);
  const friend=nearest(game,f,o=>friends(f,o),true);
  const radios=game.props.filter(p=>radioActive(game,p)&&sameFloor(f,p)&&Math.abs(p.x-f.x)<650)
    .sort((a,b)=>Math.abs(a.x-f.x)-Math.abs(b.x-f.x));
  const playing=radios.find(p=>p.playing);
  if(f.behavior==='aggressive'){
    if(playing&&!playing.holder&&random(f)<.68){reserveGoal(f,'radio',playing,{on:false});return;}
    if(nearby&&!friends(f,nearby)&&random(f)<.45&&beginAggression(game,f,nearby))return;
  }
  if(friend&&friend.state==='social_dance'&&radioActive(game,friend.radioTarget)&&random(f)<.8){
    reserveGoal(f,'dance',friend.radioTarget,{side:f.x<friend.radioTarget.x?-1:1});return;
  }
  if(playing&&f.skin!=='hector'){
    const dancers=game.fighters.filter(o=>o.state==='social_dance'&&o.radioTarget===playing).length;
    if(!f.carriedProp&&!playing.holder&&random(f)<.10){reserveGoal(f,'pickup',playing);return;}
    if(random(f)<Math.min(.8,.38+dancers*.12)){reserveGoal(f,'dance',playing,{side:f.x<playing.x?-1:1});return;}
  }
  const quiet=radios.find(p=>!p.playing&&!p.pending&&!p.audioError&&!p.holder);
  if(quiet&&(quiet.hasPlayed||(quiet.lastListeners||0)>0)&&random(f)<Math.min(.8,.16+(quiet.lastListeners||0)*.16)){
    reserveGoal(f,'radio',quiet,{on:true});return;
  }
  const chairs=game.props.filter(p=>availableChair(game,p,f)&&Math.abs(p.x-f.x)<470)
    .sort((a,b)=>Math.abs(a.x-f.x)-Math.abs(b.x-f.x));
  const friendSitting=friend?.state==='social_sit'&&sameFloor(f,friend);
  if(chairs.length&&f.skin!=='hector'&&random(f)<(friendSitting ? .7 : .32)){
    if(friendSitting)chairs.sort((a,b)=>Math.abs(a.x-friend.x)-Math.abs(b.x-friend.x));
    reserveGoal(f,'seat',chairs[0]);return;
  }
  const bath=game.props.find(p=>availableBath(game,p,f)&&Math.abs(p.x-f.x)<450);
  if(bath&&f.skin!=='hector'&&!f.carriedProp&&random(f)<.08){reserveGoal(f,'bath',bath);return;}
  const pick=game.props.find(p=>CARRY_KINDS.includes(p.kind)&&!p.holder&&sameFloor(f,p)&&Math.abs(p.x-f.x)<380);
  if(pick&&!f.carriedProp&&random(f)<.07){reserveGoal(f,'pickup',pick);return;}
  if(nearby&&Math.abs(nearby.x-f.x)<550&&random(f)<(friends(f,nearby) ? .78 : .48)){reserveGoal(f,'chat',nearby);return;}
}
function emitBlah(game,f,text='Blah'){
  const head=f.rig?.head;if(!head)return;
  game.socialSpeech ||= [];
  game.socialSpeech.push({x:head.x+(random(f)-.5)*18,y:head.y-28,age:0,life:between(f,1.05,1.65),speed:between(f,25,38),text});
  if(game.socialSpeech.length>48)game.socialSpeech.shift();
}
function startScuffle(game,a,b){
  endSocial(a);endSocial(b);a.angerTime=b.angerTime=3.4;
  if(random(a)<.26){b.socialGoal={kind:'flee',from:a,remaining:between(b,2,3.5)};return;}
  reserveGoal(a,'scuffle',b,{shoves:2+Math.floor(random(a)*2),remaining:13});
  reserveGoal(b,'argument_wait',a,{remaining:13});
}
function finishScuffle(game,f,o){
  if(o.socialGoal?.kind==='argument_wait')o.socialGoal=null;
  if(random(f)<.4){
    const away=f.x>=o.x?1:-1,goal=clamp(f.x+away*190,f.minX+25,f.maxX-25);
    if(Math.abs(goal-f.x)>55){
      reserveGoal(f,'feint',o,{phase:'away',goal,remaining:5,elapsed:0});
      o.socialAlert=random(o)<.55;return;
    }
  }
  beginAggression(game,f,o,true);
}
function updateChat(game,f){
  const o=f.socialPartner,chat=f.chatSession;
  if(!usable(o)||!chat||o.socialPartner!==f||o.state!=='social_chat'||!sameFloor(f,o)||Math.abs(f.x-o.x)>210){endSocial(f);return;}
  f.dir=o.x>=f.x?1:-1;
  if(chat.owner!==f)return;
  if(game.time>=chat.ends){
    if(!chat.argumentDone&&random(f)<(friends(f,o)?0:.38))befriend(game,f,o);
    endSocial(f);return;
  }
  if(!chat.argumentDone&&game.time>=chat.argumentAt&&!friends(f,o)){
    chat.argumentDone=true;emitBlah(game,chat.speaker,'@3#$@$');
    const speaker=chat.speaker,listener=speaker===f?o:f;startScuffle(game,speaker,listener);return;
  }
  if(game.time>=chat.nextTurn){chat.speaker=chat.speaker===f?o:f;chat.nextTurn=game.time+between(f,1.5,2.6);chat.nextSpeech=game.time+.15;}
  if(game.time>=chat.nextSpeech){emitBlah(game,chat.speaker);chat.nextSpeech=game.time+between(f,.8,1.4);}
}
export function updateSocialAI(game,f,dt){
  clearControls(f);
  if(!usable(f))return true;
  if(['ragdoll','getup','spawn','hit','push_stagger','stagger_fall','run_hit_stop','hector_crawl','hector_remount'].includes(f.state))return true;
  if(f.state==='lamp_hang'||f.state==='lamp_jump'||f.state==='air'||f.state==='hop'){
    f.autopilot.update(dt,f,null,[f]);return true;
  }
  if(f.state==='social_chat'){updateChat(game,f);return true;}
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
  if(['bath_enter','social_bath','bath_exit'].includes(f.state)){
    const p=f.bathProp;
    if(!p||!game.props.includes(p)||p.broken||p.holder||p.occupiedBy!==f||Math.abs(Math.sin(p.angle))>.2){endSocial(f);return true;}
    if(f.state==='social_bath'){f.socialTimer-=dt;if(f.socialTimer<=0){f.state='bath_exit';f.st=0;}}
    return true;
  }
  if(f.state==='prop_pickup'){
    if(!f.pickupProp||!game.props.includes(f.pickupProp)||f.pickupProp.broken){endSocial(f);return true;}
    if(f.st>=.4&&!f.carriedProp){if(!grabCarried(game,f,f.pickupProp)){endSocial(f);return true;}}
    if(f.st>=.8){f.state='idle';f.st=0;f.pickupProp=null;}
    return true;
  }
  if(f.state==='radio_use'){
    const p=f.radioTarget,valid=p?.kind==='lamp'?game.props.includes(p)&&!p.broken:radioActive(game,p);
    if(!valid){endSocial(f);return true;}
    if(!f.radioUsed&&f.st>=.45){f.radioUsed=true;
      if(p.kind==='lamp')p.on=!!f.radioAction;
      else {
        if(!f.radioAction&&p.playing)p.lastListeners=game.fighters.filter(o=>o.state==='social_dance'&&o.radioTarget===p).length;
        setRadio(game,p,f.radioAction);
      }
    }
    if(f.st>=.9)endSocial(f);return true;
  }
  if(!['idle','run'].includes(f.state))return true;
  let goal=f.socialGoal;
  if(goal){
    goal.remaining-=dt;
    if(goal.remaining<=0){f.socialGoal=null;goal=null;}
    else if(goal.kind==='flee'){
      if(!usable(goal.from)||!sameFloor(f,goal.from)){f.socialGoal=null;return true;}
      if(goal.destination===undefined){
        const away=f.x>=goal.from.x?1:-1;
        goal.destination=clamp(f.x+away*330,f.minX+25,f.maxX-25);
        if(Math.abs(goal.destination-f.x)<35)goal.destination=clamp(f.x-away*125,f.minX+25,f.maxX-25);
      }
      const d=goal.destination-f.x;
      if(Math.abs(d)<25){f.socialGoal=null;f.vx*=.4;return true;}
      f.dir=Math.sign(d);f.ctrl.mx=f.dir;f.ctrl.run=true;return true;
    }else if(goal.kind==='argument_wait'){
      if(!usable(goal.target)||goal.target.socialGoal?.kind!=='scuffle')f.socialGoal=null;
      else f.dir=goal.target.x>=f.x?1:-1;
      return true;
    }else if(goal.kind==='scuffle'){
      const o=goal.target;if(!validTarget(game,f,o)||!sameFloor(f,o)){f.socialGoal=null;return true;}
      const delta=o.x-f.x,dist=Math.abs(delta);f.dir=delta>=0?1:-1;
      if(goal.shoves<=0){if(f.state==='idle')finishScuffle(game,f,o);return true;}
      if(dist>108){f.ctrl.mx=f.dir;return true;}
      if(f.state==='run')return true;
      if(o.canBeHit()&&f.shoveCD<=0&&f.startShove(o))goal.shoves--;
      return true;
    }else if(goal.kind==='feint'){
      const o=goal.target;if(!validTarget(game,f,o)||!sameFloor(f,o)){f.socialGoal=null;return true;}
      goal.elapsed+=dt;
      if(goal.phase==='away'){
        const d=goal.goal-f.x;
        if(Math.abs(d)>28&&goal.elapsed<1.5){f.dir=Math.sign(d);f.ctrl.mx=f.dir;return true;}
        goal.phase='charge';goal.elapsed=0;
        if(o.socialAlert&&o.state==='idle'){
          o.socialAlert=false;o.dir=f.x>=o.x?1:-1;
          if(random(o)<.5&&o.dashCD<=0)o.startHop();
          else {endSocial(o);o.socialGoal={kind:'flee',from:f,remaining:2.2};}
        }
      }
      const d=o.x-f.x;if(Math.abs(d)>125){f.dir=Math.sign(d);f.ctrl.mx=f.dir;f.ctrl.run=true;return true;}
      beginAggression(game,f,o,true);return true;
    }else{
      const p=goal.target;
      const valid=goal.kind==='chat'?canMeet(game,f,p)&&!p.combatTarget:
        goal.kind==='seat'?availableChair(game,p,f):goal.kind==='bath'?availableBath(game,p,f):
        goal.kind==='pickup'?p&&game.props.includes(p)&&!p.broken&&!p.holder&&!f.carriedProp:
        goal.kind==='break'?p&&p.kind==='vase'&&game.props.includes(p)&&!p.broken&&!p.holder:
        goal.kind==='water'?p&&p.kind==='bath'&&game.props.includes(p):
        goal.kind==='lamp'?p&&p.kind==='lamp'&&game.props.includes(p)&&!p.broken&&(!p.holder||usable(p.holder)):radioActive(game,p);
      if(!valid||!sameFloor(f,p)){f.socialGoal=null;return true;}
      if(goal.kind==='dance'&&!p.playing){f.socialGoal=null;return true;}
      let desired=p.x,range=goal.kind==='chat'?130:goal.kind==='seat'?p.w/2+22:goal.kind==='pickup'?70:p.w/2+45;
      if(goal.kind==='dance'){
        if(p.holder===f){startDance(f,p);return true;}
        const side=goal.side||Math.sign(f.x-p.x)||1;
        desired=clamp(p.x+side*(130+((f.id*37)%100)),f.minX+10,f.maxX-10);range=35;
      }
      const delta=desired-f.x;
      if(Math.abs(delta)>range){
        f.dir=delta>0?1:-1;f.ctrl.mx=f.dir;f.ctrl.run=Math.abs(delta)>420&&random(f)<.1;return true;
      }
      if(f.state==='run'){f.ctrl.mx=0;return true;}
      f.vx*=.5;
      if(goal.kind==='seat'){if(!trySeat(game,f,p))f.socialGoal=null;}
      else if(goal.kind==='bath'){if(!tryBath(game,f,p))f.socialGoal=null;}
      else if(goal.kind==='pickup'){if(!startPickup(f,p))f.socialGoal=null;}
      else if(goal.kind==='chat'){if(!startChat(game,f,p))f.socialGoal=null;}
      else if(goal.kind==='dance'){if(!startDance(f,p))f.socialGoal=null;}
      else if(goal.kind==='break'){
        f.dir=p.x>=f.x?1:-1;f.socialGoal=null;f.startAttack(2,true);
      }
      else if(goal.kind==='water'){p.waterOn=!p.waterOn;f.socialGoal=null;}
      else if(goal.kind==='lamp'){
        if(p.on!==goal.on)startRadioUse(f,p,goal.on);else f.socialGoal=null;
      }else if(goal.kind==='radio'){
        if((p.playing||p.pending)!==goal.on)startRadioUse(f,p,goal.on);else f.socialGoal=null;
      }
      return true;
    }
  }
  if(f.behavior!=='evil'){
    f.socialDecision-=dt;
    if(f.socialDecision<=0){f.socialDecision=between(f,2.6,5.5);spontaneous(game,f);if(f.socialGoal||f.combatTarget)return true;}
  }
  // The old wandering brain already reverses at walls. Friends can also help
  // a grounded friend using the same physical assist as the family team.
  f.autopilot.update(dt,f,null,[f]);return true;
}
// A fighter who is already in a fight can make one bounded trip to a nearby
// weapon, rather than trying again every frame or pursuing it into a wall.
export function startSpray(f,target=null){
  if(!usable(f)||f.carriedProp?.kind!=='extinguisher'||!['idle','run'].includes(f.state)||f.sprayCooldown>0)return false;
  if(target)f.dir=target.x>=f.x?1:-1;
  f.state='spray';f.st=0;f.vx=0;f.sprayEmit=0;f.sprayCooldown=between(f,4.5,7);return true;
}
export function updateCombatSocial(game,f,opponent,dt){
  if(f.state==='prop_pickup'){updateSocialAI(game,f,dt);return true;}
  if(f.state==='spray'){clearControls(f);return true;}
  if(f.carriedProp?.kind==='extinguisher'&&f.state==='idle'&&f.sprayCooldown<=0&&sameFloor(f,opponent)&&
     Math.abs(f.x-opponent.x)>85&&Math.abs(f.x-opponent.x)<370&&random(f)<dt*1.4&&startSpray(f,opponent))return true;
  if(!['idle','run'].includes(f.state)||f.carriedProp||(['negan','chester','salamanca_axe'].includes(f.skin)&&!f.batLost)||f.skin==='hector')return false;
  let plan=f.weaponPlan;
  f.weaponDecision=(f.weaponDecision||0)-dt;
  if(plan&&(!game.props.includes(plan.prop)||plan.prop.holder||plan.prop.broken||plan.until<game.time||!sameFloor(f,plan.prop))){f.weaponPlan=null;plan=null;}
  if(!plan&&f.weaponDecision<=0){
    f.weaponDecision=between(f,4,7);
    const p=game.props.filter(p=>WEAPON_KINDS.includes(p.kind)&&!p.holder&&!p.broken&&sameFloor(f,p)&&Math.abs(p.x-f.x)<350)
      .sort((a,b)=>Math.abs(a.x-f.x)-Math.abs(b.x-f.x))[0];
    if(p&&Math.abs(opponent.x-f.x)>150&&random(f)<.55)plan=f.weaponPlan={prop:p,until:game.time+3.5};
  }
  if(!plan)return false;
  clearControls(f);const delta=plan.prop.x-f.x;
  if(Math.abs(delta)>70){f.dir=Math.sign(delta);f.ctrl.mx=f.dir;f.ctrl.run=Math.abs(delta)>180;return true;}
  if(f.state==='run')return true;
  f.weaponPlan=null;return startPickup(f,plan.prop,true);
}
export function commandSocial(game,actor,target,action){
  if(!usable(actor)||!game.fighters.includes(actor)||!target||!sameFloor(actor,target))return false;
  if(action==='attack'){
    if(friends(actor,target)){actor.friends.delete(target);target.friends.delete(actor);actor.friendNotice=null;target.friendNotice=null;}
    return beginAggression(game,actor,target,true);
  }
  if(action==='chat'){
    if(!canMeet(game,actor,target)||target.combatTarget)return false;
    endSocial(actor);actor.combatTarget=null;if(isSocialState(target.state))endSocial(target);
    reserveGoal(actor,'chat',target,{forced:true});return true;
  }
  if(action==='seat'||action==='bath'||action==='pickup'||action==='water'||action==='break'){
    const ok=action==='seat'?availableChair(game,target,actor):action==='bath'?availableBath(game,target,actor):
      action==='pickup'?CARRY_KINDS.includes(target.kind)&&game.props.includes(target)&&!target.holder&&!actor.carriedProp:
      action==='break'?target.kind==='vase'&&game.props.includes(target)&&!target.broken&&!target.holder:
      target.kind==='bath'&&game.props.includes(target);
    if(!ok)return false;
    endSocial(actor);actor.combatTarget=null;reserveGoal(actor,action,target,{forced:true});return true;
  }
  if(action==='drop')return actor.carriedProp===target&&!!dropCarried(actor);
  if(action==='on'||action==='off'){
    if(target.kind==='lamp'&&game.props.includes(target)&&!target.broken){
      endSocial(actor);actor.combatTarget=null;reserveGoal(actor,'lamp',target,{on:action==='on',forced:true});return true;
    }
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
function drawMood(g,x,y,angry=false){
  // Pixel faces stay legible even when a device has no emoji font installed.
  x=Math.round(x/2)*2;y=Math.round(y/2)*2;
  g.fillStyle=angry?'#e16b66':'#efd274';g.fillRect(x-9,y-17,18,16);
  g.fillStyle=angry?'#ffb0a0':'#ffe8a0';g.fillRect(x-7,y-16,14,3);
  g.fillStyle='#453234';g.fillRect(x-5,y-12,3,3);g.fillRect(x+2,y-12,3,3);
  if(angry){g.fillRect(x-6,y-14,4,2);g.fillRect(x+2,y-14,4,2);g.fillRect(x-3,y-5,6,2);}
  else {g.fillRect(x-5,y-6,2,2);g.fillRect(x+3,y-6,2,2);g.fillRect(x-3,y-4,6,2);}
}
export function drawSocialEffects(g,game){
  for(const p of game.socialSpeech||[]){
    g.fillStyle=p.text==='@3#$@$'?'#e17775':'#eee6d9';g.font="bold 12px 'Press Start 2P', monospace";g.textAlign='center';
    g.fillText(p.text||'Blah',Math.round(p.x),Math.round(p.y));
  }
  game.friendLinks=[];
  for(const f of game.fighters){
    if(!usable(f)||!f.rig)continue;
    const x=f.rig.head.x,y=f.rig.head.y-48;
    if(f.state==='social_bath'){g.save();drawMood(g,x,y-3);g.restore();continue;}
    if(f.angerTime>0){
      g.save();g.globalAlpha=.35+.65*(.5+.5*Math.sin(f.angerTime*11));drawMood(g,x,y,true);g.restore();
    }else if(f.friendFlash>0){
      g.save();g.globalAlpha=.3+.7*(.5+.5*Math.sin(f.friendFlash*10));
      const image=iconFor('good');if(image?.complete&&image.naturalWidth)g.drawImage(image,x-11,y-19,22,22);
      else drawMood(g,x,y);g.restore();
    }else if(f.friendNotice&&friends(f,f.friendNotice)&&usable(f.friendNotice)&&game.fighters.includes(f.friendNotice)){
      const name=f.friendNotice.name.replace(/^#\d+\s*·\s*/,'');
      const prefix='Друг с ',label=`${prefix}${name}`;
      g.save();g.font="12px 'Russo One', sans-serif";g.textAlign='left';
      const width=g.measureText?.(label).width||label.length*7,prefixWidth=g.measureText?.(prefix).width||prefix.length*7;
      const left=x-width/2,top=y-14;
      g.fillStyle='rgba(18,18,23,.76)';g.fillRect(left-6,top-3,width+12,20);
      g.fillStyle='#eee9dc';g.fillText(prefix,left,y);g.fillStyle=f.friendNotice.col?.hex||'#a6d3b0';g.fillText(name,left+prefixWidth,y);
      drawMood(g,left-15,y+2);
      game.friendLinks.push({left:left+prefixWidth-3,right:left+width+5,top:top-5,bottom:top+19,friend:f.friendNotice});g.restore();
    }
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
    if(!usable(f)||!f.rig||!(f.behaviorIconTime>0)||f.state==='social_bath'||f.friendFlash>0||f.angerTime>0)continue;
    const image=iconFor(f.behavior),x=f.rig.head.x,y=f.rig.head.y-48;
    g.save();g.globalAlpha=.38+.62*(.5+.5*Math.sin((5-f.behaviorIconTime)*5));
    if(image?.complete&&image.naturalWidth)g.drawImage(image,x-11,y-11,22,22);
    else {g.fillStyle='#ddd4c8';g.fillRect(x-5,y-5,10,10);}
    g.restore();
  }
}
