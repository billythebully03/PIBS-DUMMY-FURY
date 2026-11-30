// @ts-nocheck
import { CARRY_KINDS, WEAPON_KINDS, MICROPHONE_RADIUS, RADIO_PICKUP_GRAB_AT, RADIO_PICKUP_LIFT_DURATION, propBounds, grabCarried, dropCarried, equipCarried, canCarry } from './props';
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
const exists=(game,f)=>game.hasFighter?game.hasFighter(f):game.fighters.includes(f);
const sameFloor=(a,b)=>{
  if(!a||!b||(a.location&&b.location&&a.location!==b.location)||Math.abs(a.gy-(b.gy??b.floor))>=30)return false;
  // A climber keeps the ground reference floor for gravity, but is not still
  // standing beside a fight hundreds of pixels below the bridge.
  const feetA=a.gy-(a.y||0),feetB=b.ctrl?b.gy-(b.y||0):b.floor;
  return Math.abs(feetA-feetB)<180;
};
const ready=f=>usable(f)&&['idle','run'].includes(f.state)&&!f.combatTarget;
const friends=(a,b)=>!!a?.friends?.has(b)&&!!b?.friends?.has(a);
const between=(f,a,b)=>f.ambientBetween?f.ambientBetween(a,b):a+Math.random()*(b-a);
const random=f=>f.ambientRandom?f.ambientRandom():Math.random();
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
export const DANCE_RATE=1.18, DANCE_DURATION=2.8;
// Root motion follows the same steps as the keyed foot choreography. It
// returns to its anchor at each phrase boundary, so it cannot drift into a wall.
export function danceStepOffset(time){
  const t=(Math.max(0,time)*DANCE_RATE)%DANCE_DURATION;
  const steps=[[0,0],[.20,-2],[.46,5],[.72,12],[1.02,9],[1.34,-4],
    [1.64,-10],[1.95,4],[2.27,8],[2.56,2],[DANCE_DURATION,0]];
  for(let i=1;i<steps.length;i++)if(t<=steps[i][0]){
    const [at,x]=steps[i-1],[bt,y]=steps[i];return x+(y-x)*smooth((t-at)/(bt-at));
  }
  return 0;
}
function clearControls(f){const c=f.ctrl;c.mx=0;c.jump=false;c.punch=false;c.run=false;c.laser=false;c.hop=false;c.noFace=true;c.crouch=false;}

export function initSocial(f,behavior='passive'){
  f.behavior=isBehavior(behavior)?behavior:'passive';f.behaviorIconTime=5;
  f.socialDecision=between(f,.8,2.5);f.socialGoal=null;f.combatTarget=null;f.combatTimeout=0;
  f.socialPartner=null;f.socialTimer=0;f.seatProp=null;f.bathProp=null;f.radioTarget=null;f.socialSpeechTimer=0;
  f.micTarget=null;f.listeningMic=null;f.listenBlend=0;
  f.friends=new Set();f.enemies=new Set();f.socialTruce=new Map();f.socialMemory=new Map();
  // Stagger perception across NPCs without consuming the combat RNG stream.
  f.activityCooldown=Object.create(null);f.calmUntil=0;f.threatCheck=.1+(f.ambientSeed>>>0)/4294967296*.2;f.memoryCheck=2;
  f.focusUntil=0;f.combatLastContact=null;f.friendFlash=0;f.friendNotice=null;
  f.angerTime=0;f.highlightTime=0;f.wetTime=0;f.carriedProp=null;f.pickupProp=null;
  f.weaponDecision=0;
}
function isSocialState(state){return ['social_chat','social_dance','dance_exit','social_broadcast','social_listen','sit_enter','social_sit','sit_exit','radio_use','prop_pickup','bath_enter','social_bath','bath_exit'].includes(state);}
export function endSocial(f,withPartner=true){
  if(!f)return;
  const partner=f.socialPartner;f.socialPartner=null;f.chatSession=null;
  if(f.micTarget?.speaker===f)f.micTarget.speaker=null;
  f.micTarget=null;f.listeningMic=null;f.listenBlend=0;
  if(f.seatProp?.occupiedBy===f)f.seatProp.occupiedBy=null;
  if(f.bathProp?.occupiedBy===f){
    f.bathProp.occupiedBy=null;
    if(f.state==='social_bath'||f.state==='bath_exit'||(f.state==='bath_enter'&&f.st>1.3))f.wetTime=12;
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
function preferredRival(game,f,filter=()=>true){
  const score=o=>{
    const proximity=clamp(1-Math.abs(o.x-f.x)/900,0,1);
    const animosity=Math.max(0,-(f.socialMemory?.get(o)?.affinity||0));
    const active=!['ragdoll','getup','spawn'].includes(o.state);
    return proximity+animosity*.35+(f.enemies?.has(o) ? .25 : 0)+(active ? .15 : 0);
  };
  return game.fighters.filter(o=>validTarget(game,f,o)&&sameFloor(f,o)&&filter(o))
    .sort((a,b)=>score(b)-score(a))[0]||null;
}
// Relationship memory is per person, not per character skin. A bad encounter
// keeps the pair wary well beyond a combat timeout; positive conversations
// build familiarity. Removed people are pruned so the sandbox can run forever.
function memory(f,o){
  f.socialMemory ||= new Map();
  let m=f.socialMemory.get(o);
  if(!m){m={affinity:0,lastTalk:-Infinity,lastConflict:-Infinity,grudgeUntil:0};f.socialMemory.set(o,m);}
  return m;
}
function recordConflict(game,a,b,impact=false){
  if(!a||!b||a===b)return;
  for(const [person,other] of [[a,b],[b,a]]){
    const m=memory(person,other);
    m.affinity=clamp(m.affinity-(impact ? .32 : .16),-1,1);
    m.lastConflict=game.time;m.grudgeUntil=Math.max(m.grudgeUntil,game.time+(impact?55:35));
    person.enemies ||= new Set();person.enemies.add(other);
  }
}
function recordConversation(game,a,b){
  for(const [person,other] of [[a,b],[b,a]]){
    const m=memory(person,other);m.affinity=clamp(m.affinity+.22,-1,1);m.lastTalk=game.time;
    person.activityCooldown.chat=game.time+4;
    person.socialDecision=Math.max(person.socialDecision||0,between(person,2.5,4.5));
  }
}
function attackingPerson(o){
  if(o.combatTarget)return o.combatTarget;
  if(['scuffle','feint'].includes(o.socialGoal?.kind))return o.socialGoal.target;
  return o.state==='shove'?o.shoveTarget:null;
}
function directedThreat(game,f){
  return game.fighters.some(o=>validTarget(game,f,o)&&sameFloor(f,o)&&attackingPerson(o)===f&&Math.abs(o.x-f.x)<430);
}
function canChat(game,f,o,forced=false){
  if(!canMeet(game,f,o)||!usable(f)||!sameFloor(f,o)||f.combatTarget||o.combatTarget||
     f.enemies?.has(o)||o.enemies?.has(f)||
     (f.socialMemory?.get(o)?.ignoreUntil||0)>game.time||(o.socialMemory?.get(f)?.ignoreUntil||0)>game.time||
     f.calmUntil>game.time||o.calmUntil>game.time||
     directedThreat(game,f)||directedThreat(game,o))return false;
  if(['flee','stand_clear','scuffle','feint','argument_wait'].includes(f.socialGoal?.kind)||
     ['flee','stand_clear','scuffle','feint','argument_wait'].includes(o.socialGoal?.kind))return false;
  if(!forced){
    if((f.socialMemory?.get(o)?.lastTalk??-Infinity)+9>game.time)return false;
    if(o.socialGoal&&!(o.socialGoal.kind==='chat'&&o.socialGoal.target===f))return false;
  }
  return true;
}
export function canConverse(game,f,o){return canChat(game,f,o,true);}
export function underThreat(game,f){return !!f&&directedThreat(game,f);}
function combatUrgency(game,f,o){
  if(!validTarget(game,f,o))return -1;
  const distance=Math.abs(o.x-f.x),near=clamp(1-distance/600,0,1);
  const directed=attackingPerson(o)===f?1:0;
  const active=(o.state==='attack'||o.state==='shove')?1:0;
  const recent=clamp(1-(game.time-(f.socialMemory?.get(o)?.lastConflict??-Infinity))/5,0,1);
  return near*.5+directed*.45+active*.15+recent*.25+(f.combatTarget===o ? .35 : 0);
}
export function befriend(game,a,b){
  if(!canMeet(game,a,b)||!usable(a)||a.enemies?.has(b)||b.enemies?.has(a))return false;
  a.friends ||= new Set();b.friends ||= new Set();
  if(friends(a,b))return true;
  a.friends.add(b);b.friends.add(a);
  memory(a,b).affinity=Math.max(.7,memory(a,b).affinity);
  memory(b,a).affinity=Math.max(.7,memory(b,a).affinity);
  a.friendNotice=b;b.friendNotice=a;a.friendFlash=b.friendFlash=3.2;
  return true;
}
function setFight(f,target,game,force=false){
  const current=f.combatTarget;
  if(current&&current!==target&&!force&&validTarget(game,f,current)){
    // A current opponent gets a commitment bonus and a short focus window.
    // A genuinely more urgent attacker can still take precedence afterwards.
    const margin=game.time<(f.focusUntil||0) ? .65 : .2;
    if(combatUrgency(game,f,target)<=combatUrgency(game,f,current)+margin)return false;
  }
  if(current!==target){
    f.combatStarted=game.time;f.combatLastContact=null;f.focusUntil=game.time+1.2;f.weaponPlan=null;
  }
  f.combatTarget=target;f.combatTimeout=22;return true;
}
export function beginAggression(game,attacker,target,force=false){
  if(!validTarget(game,attacker,target)||!usable(attacker))return false;
  if(!force&&(attacker.socialTruce?.get(target)||0)>game.time)return false;
  if(!setFight(attacker,target,game,force))return false;
  endSocial(attacker);if(attacker.carriedProp&&!WEAPON_KINDS.includes(attacker.carriedProp.kind))dropCarried(attacker);
  recordConflict(game,attacker,target);
  if(attacker.autopilot){attacker.autopilot.mode='engage';attacker.autopilot.modeT=0;}
  return true;
}
function finishFight(game,f,o){
  const until=game.time+between(f,9,15);
  for(const [a,b] of [[f,o],[o,f]])if(a&&b){
    a.socialTruce?.set(b,until);
    a.calmUntil=Math.max(a.calmUntil||0,game.time+4);
    if(a.combatTarget===b){
      a.combatTarget=null;a.combatLastContact=null;a.weaponPlan=null;a.socialDecision=between(a,3,6);
      if(a.autopilot){a.autopilot.mode='engage';a.autopilot.modeT=0;}
    }
  }
  if(usable(f)&&usable(o)&&sameFloor(f,o)&&['idle','run'].includes(f.state))
    f.socialGoal={kind:'flee',from:o,remaining:2.2};
}
function retreatFromThreat(f,source,duration,calm=false,victim=null){
  if(['flee','stand_clear'].includes(f.socialGoal?.kind))return;
  // Leave furniture through its ordinary exit, even when standing clear of a
  // fight. Only an immediate threat to this person uses the hurried retreat.
  if(f.state==='social_sit'){
    const u=f.seatRelaxed?clamp((f.st-1)/1.2,0,1):0;
    f.seatExitRelax=u*u*(3-2*u);f.state='sit_exit';f.st=0;
  }else if(f.state==='social_bath'){
    f.state='bath_exit';f.st=0;
  }else if(!['sit_exit','bath_exit'].includes(f.state))endSocial(f);
  f.socialGoal={kind:calm?'stand_clear':'flee',from:source,victim,remaining:duration};
  f.socialDecision=Math.max(f.socialDecision||0,3);
}
// Social judgment belongs to the observer and the instigator, not to the
// victim. Repeated strikes extend avoidance but do not re-roll a response on
// every frame or turn an unrelated witness into another combatant.
function condemn(game,observer,source,victim,severity=1){
  const m=memory(observer,source);m.lastWitness=game.time;
  if(game.time-(m.lastCondemn??-Infinity)>3){
    m.affinity=clamp(m.affinity-(friends(observer,source) ? .12 : .27)*severity,-1,1);
    m.lastCondemn=game.time;observer.angerTime=Math.max(observer.angerTime||0,1.4);
  }
  m.ignoreUntil=Math.max(m.ignoreUntil||0,game.time+20);
}
function witnessFight(game,observer,source,victim,misconduct=false){
  if(!usable(observer)||observer===source||observer===victim||observer.combatTarget||
     !sameFloor(observer,source)||Math.abs(observer.x-source.x)>440||
     ['spawn','ragdoll','getup','hit','bullet_react','stagger_fall','push_stagger'].includes(observer.state))return;
  const m=memory(observer,source);
  if(misconduct)condemn(game,observer,source,victim);
  if(m.witnessVictim===victim&&(m.witnessDecisionUntil||0)>game.time){
    m.witnessDecisionUntil=game.time+25;
    const center=(source.x+victim.x)/2;
    if(m.witnessResponse==='clear'&&Math.abs(observer.x-center)<210&&
       !['flee','stand_clear'].includes(observer.socialGoal?.kind))
      retreatFromThreat(observer,source,between(observer,3.5,6),true,victim);
    return;
  }
  // Only a relationship or an existing grudge is a reason to intervene;
  // even then, nine out of ten witnesses stand clear rather than pile on.
  const motive=(friends(observer,victim)||observer.enemies?.has(source))&&
    !friends(observer,source)&&!game.areAllies(observer,source)&&validTarget(game,observer,source);
  const intervene=motive&&random(observer)<.10;
  m.witnessVictim=victim;m.witnessDecisionUntil=game.time+25;m.witnessResponse=intervene?'help':'clear';
  if(intervene){beginAggression(game,observer,source,true);return;}
  retreatFromThreat(observer,source,between(observer,3.5,6),true,victim);
}
function witnessesMisconduct(game,source,victim,severity=1){
  for(const other of game.fighters){
    if(other===victim||other===source||!usable(other)||!sameFloor(other,source)||Math.abs(other.x-source.x)>440)continue;
    // Insults and humiliation have the same persistent social consequence as a
    // witnessed assault, even before the first punch is thrown.
    if(severity!==1)condemn(game,other,source,victim,severity);
    witnessFight(game,other,source,victim,severity===1);
  }
}
export function noticeSocialHit(game,victim,attacker){
  if(!game.socialMode||!validTarget(game,victim,attacker)||!usable(victim))return;
  // An argument's preliminary shoves, including one possible reply, are a
  // bounded exchange rather than an immediate fight. Decide the reply only
  // once, and only when a real shove actually connects.
  const attackingGoal=attacker.socialGoal,receivingGoal=victim.socialGoal;
  if(attacker.state==='shove'&&attackingGoal?.target===victim&&receivingGoal?.target===attacker&&
     ((attackingGoal.kind==='scuffle'&&receivingGoal.kind==='argument_wait')||
      (attackingGoal.kind==='argument_wait'&&attackingGoal.counterInFlight&&receivingGoal.kind==='scuffle'))){
    if(receivingGoal.kind==='argument_wait'&&!receivingGoal.replyDecided){
      receivingGoal.replyDecided=true;receivingGoal.counterQueued=random(victim)<.42;
    }
    victim.angerTime=3;recordConflict(game,victim,attacker);
    witnessesMisconduct(game,attacker,victim);return;
  }
  endSocial(victim);if(victim.carriedProp&&!WEAPON_KINDS.includes(victim.carriedProp.kind))dropCarried(victim);
  recordConflict(game,victim,attacker,true);
  memory(victim,attacker).lastHurt=game.time;
  victim.socialTruce?.delete(attacker);attacker.socialTruce?.delete(victim);
  if(setFight(victim,attacker,game))victim.combatLastContact=game.time;
  if(validTarget(game,attacker,victim)&&setFight(attacker,victim,game))attacker.combatLastContact=game.time;
  witnessesMisconduct(game,attacker,victim);
}
export function socialCombatPair(a,b){return !!(a.combatTarget===b||b.combatTarget===a);}
function observeThreats(game,f,dt){
  f.threatCheck=(f.threatCheck||0)-dt;
  if(f.threatCheck>0||!usable(f))return;
  f.threatCheck=between(f,.18,.32);
  if(['spawn','ragdoll','getup','hit','bullet_react','push_stagger','stagger_fall'].includes(f.state))return;
  let best=null,bestScore=0;
  for(const source of game.fighters){
    if(!validTarget(game,f,source)||!sameFloor(f,source)||
       ['spawn','ragdoll','getup'].includes(source.state))continue;
    const victim=attackingPerson(source),distance=Math.abs(source.x-f.x);
    if(!victim||!usable(victim)||!sameFloor(source,victim))continue;
    const direct=victim===f,friendInDanger=friends(f,victim);
    const radius=direct?430:friendInDanger?440:230;
    if(distance>radius)continue;
    const active=['attack','shove','pistol_fire'].includes(source.state);
    const score=(direct?1:friendInDanger ? .9 : .35)+clamp(1-distance/radius,0,1)*.35+(active ? .2 : 0);
    if(score>bestScore){bestScore=score;best={source,victim,direct,friendInDanger,distance,active};}
  }
  if(!best)return;
  const {source,victim,direct,friendInDanger,distance,active}=best;
  f.lastThreat=source;f.lastThreatAt=game.time;
  memory(f,source).lastWitness=game.time;
  f.calmUntil=Math.max(f.calmUntil||0,game.time+(direct?4:2.5));
  if(!direct){
    // One stable choice for this fight: calmly make space, or occasionally
    // defend a friend. Merely noticing combat never means panic.
    witnessFight(game,f,source,victim,active);return;
  }
  const recentlyHurt=game.time-(f.socialMemory?.get(source)?.lastHurt??-Infinity)<15;
  if(direct&&recentlyHurt){beginAggression(game,f,source,true);return;}
  if(direct&&f.behavior==='aggressive'&&distance<180&&active){
    beginAggression(game,f,source,true);return;
  }
  if(f.behavior!=='good'&&f.behavior!=='passive')return;
  const occupied=isSocialState(f.state)||!!(f.socialGoal&&!['flee','stand_clear','scuffle','feint','argument_wait'].includes(f.socialGoal.kind));
  const armed=WEAPON_KINDS.includes(source.carriedProp?.kind)||
    (['negan','chester','salamanca_axe'].includes(source.skin)&&!source.batLost);
  // A passive person never initiates an attack just for seeing a threat.
  // They can stop a leisure activity, or flee when badly hurt / cornered by
  // an armed attacker. Peaceful strangers need not all react identically.
  const shouldRetreat=direct?(occupied||f.hp<35||(armed&&distance<180&&random(f)<.25)):
    distance<200&&(occupied||(active&&random(f)<.28));
  if(shouldRetreat)retreatFromThreat(f,source,between(f,2.2,3.7));
}
export function socialOpponent(game,f,dt){
  if(f.behaviorIconTime>0&&f.visible)f.behaviorIconTime=Math.max(0,f.behaviorIconTime-dt);
  f.friendFlash=Math.max(0,(f.friendFlash||0)-dt);f.angerTime=Math.max(0,(f.angerTime||0)-dt);
  f.highlightTime=Math.max(0,(f.highlightTime||0)-dt);
  if(f.carriedProp){
    f.carryTime=(f.carryTime||0)-dt;
    if(f.carryTime<=0&&!WEAPON_KINDS.includes(f.carriedProp.kind)&&!f.combatTarget&&['idle','run'].includes(f.state))dropCarried(f);
  }
  for(const [other,until] of f.socialTruce||[])if(until<=game.time||!exists(game,other))f.socialTruce.delete(other);
  f.memoryCheck=(f.memoryCheck||0)-dt;
  if(f.memoryCheck<=0){
    f.memoryCheck=2;
    for(const [other,m] of f.socialMemory||[]){
      if(!exists(game,other)){
        f.socialMemory.delete(other);f.enemies?.delete(other);f.friends?.delete(other);f.socialTruce?.delete(other);
        if(f.friendNotice===other)f.friendNotice=null;
      }else if(m.grudgeUntil>0&&m.grudgeUntil<=game.time&&f.combatTarget!==other&&attackingPerson(other)!==f){
        f.enemies?.delete(other);m.grudgeUntil=0;
      }
    }
    for(const other of f.friends||[])if(!exists(game,other))f.friends.delete(other);
    for(const other of f.enemies||[])if(!exists(game,other))f.enemies.delete(other);
  }
  if(f.combatTarget){
    const o=f.combatTarget;f.combatTimeout-=dt;
    // The timeout measures inactivity, not the total age of the fight. An
    // ongoing exchange therefore cannot suddenly turn into idle chatter.
    const last=f.combatLastContact??f.combatStarted??game.time;
    if(!validTarget(game,f,o)||f.combatTimeout<=0||game.time-last>20)finishFight(game,f,o);
  }
  if(f.combatTarget)return f.combatTarget;
  observeThreats(game,f,dt);
  if(f.combatTarget)return f.combatTarget;
  if(f.behavior==='evil'&&ready(f)&&!f.socialGoal&&!f.travelPlan){
    f.socialDecision-=dt;
    if(f.socialDecision<=0){
      const target=preferredRival(game,f,o=>(f.socialTruce?.get(o)||0)<=game.time);
      if(target&&beginAggression(game,f,target))return target;
      f.socialDecision=1;
    }
  }
  return null;
}
function reserveGoal(f,kind,target,extra={}){f.socialGoal={kind,target,remaining:14,...extra};}
function radioActive(game,p){return p&&p.kind==='radio'&&game.props.includes(p)&&!p.broken&&(!p.holder||usable(p.holder));}
function microphoneReady(game,p){
  return p&&p.kind==='microphone'&&game.props.includes(p)&&!p.broken&&!p.holder&&
    Math.abs(p.vx)<35&&Math.abs(p.vy)<45&&Math.abs(Math.sin(p.angle))<.12&&Math.abs(propBounds(p).bottom-p.floor)<12;
}
function activeSpeaker(game,p){
  const f=p?.speaker;
  if(!microphoneReady(game,p)||!usable(f)||!game.fighters.includes(f)||
     f.state!=='social_broadcast'||f.micTarget!==p||!sameFloor(f,p))return null;
  return f;
}
function openMicrophone(game,p,f){
  if(!microphoneReady(game,p)||activeSpeaker(game,p))return false;
  // Two people cannot reserve the very same stand on the same decision tick.
  return !game.fighters.some(o=>o!==f&&usable(o)&&o.socialGoal?.kind==='broadcast'&&o.socialGoal.target===p);
}
const SOCIAL_SPACE=118;
function spotFree(game,f,x,space=SOCIAL_SPACE,except=null){
  return !game.fighters.some(o=>{
    if(o===f||o===except||!usable(o)||!sameFloor(f,o)||['spawn','ragdoll','getup'].includes(o.state))return false;
    if(Math.abs(o.x-x)<space)return true;
    const goal=o.socialGoal;
    return ['dance','listen','broadcast'].includes(goal?.kind)&&Number.isFinite(goal.spot)&&Math.abs(goal.spot-x)<space;
  });
}
function freeSpot(game,f,preferred,space=SOCIAL_SPACE,lo=f.minX+10,hi=f.maxX-10,except=null){
  lo=Math.max(f.minX+10,lo);hi=Math.min(f.maxX-10,hi);if(lo>hi)return null;
  const base=clamp(preferred,lo,hi),candidates=[clamp(f.x,lo,hi),base,lo,hi];
  for(const d of [space,space*2,space*3])candidates.push(clamp(base-d,lo,hi),clamp(base+d,lo,hi));
  for(const o of game.fighters)if(o!==f&&o!==except&&usable(o)&&sameFloor(f,o)){
    for(const at of [o.x,o.socialGoal?.spot])if(Number.isFinite(at))
      candidates.push(clamp(at-space-1,lo,hi),clamp(at+space+1,lo,hi));
  }
  const legal=candidates.filter(x=>spotFree(game,f,x,space,except));
  legal.sort((a,b)=>(Math.abs(a-f.x)+Math.abs(a-base)*.12)-(Math.abs(b-f.x)+Math.abs(b-base)*.12));
  return legal[0]??null;
}
function chatSpot(game,f,o){
  const side=f.x<o.x?-1:f.x>o.x?1:(o.x-f.minX>f.maxX-o.x?-1:1);
  const candidates=[];
  if(Math.abs(f.x-o.x)>=120&&Math.abs(f.x-o.x)<=150)candidates.push(f.x);
  // Leave room for the arrival dead band inside the legal 108..165 range.
  for(const s of [side,-side])for(const distance of [128,145])candidates.push(o.x+s*distance);
  return candidates.filter(x=>x>=f.minX+10&&x<=f.maxX-10&&spotFree(game,f,x,100,o))
    .sort((a,b)=>Math.abs(a-f.x)-Math.abs(b-f.x))[0]??null;
}
function availableChair(game,p,f){
  return p&&p.kind==='chair'&&game.props.includes(p)&&!p.broken&&!p.holder&&!p.occupiedBy&&sameFloor(f,p)&&
    Math.abs(p.vx)<35&&Math.abs(p.vy)<45&&Math.abs(Math.sin(p.angle))<.12&&Math.abs(propBounds(p).bottom-p.floor)<8&&
    !game.fighters.some(o=>o!==f&&usable(o)&&sameFloor(o,p)&&o.socialGoal?.kind==='seat'&&o.socialGoal.target===p);
}
function availableBath(game,p,f){
  return p&&p.kind==='bath'&&game.props.includes(p)&&!p.broken&&!p.holder&&!p.occupiedBy&&sameFloor(f,p)&&
    Math.abs(p.vx)<35&&Math.abs(p.vy)<45&&Math.abs(Math.sin(p.angle))<.12&&Math.abs(propBounds(p).bottom-p.floor)<10;
}
function startChat(game,f,o,forced=false){
  const distance=Math.abs(f.x-o.x);
  if(!ready(f)||!ready(o)||!canChat(game,f,o,forced)||distance<108||distance>165||
     !spotFree(game,f,f.x,94,o)||!spotFree(game,o,o.x,94,f))return false;
  endSocial(f);endSocial(o);
  const familiarity=Math.max(0,memory(f,o).affinity);
  const length=between(f,5.5,9),badChance=((f.behavior==='aggressive'||o.behavior==='aggressive') ? .3 : .1)*(1-familiarity*.65);
  const lines=game.location==='street'&&f.onBridge?
    ['Вид отличный.','Только не у края.','Я уже у края.']:
    game.location==='street'?
    ['Здесь нас никто не слышит.','А утка?','Утка не считается.']:
    game.ducks?.length?['Это твоя утка?','Теперь наша.','Она смотрит на нас.']:
    game.props.some(p=>p.kind==='radio'&&p.playing)?['Это что за хит?','Тише, мой любимый.','Слишком поздно.']:
    game.props.some(p=>p.kind==='bath')?['Кто принёс ванну?','У неё есть билет.','Тогда понятно.']:
    ['Всё спокойно?','Подозрительно спокойно.','Теперь уже нет.'];
  const chat={owner:f,speaker:f,turnAt:game.time,nextTurn:game.time+between(f,1.2,2.4),nextSpeech:game.time+.18,
    ends:game.time+length,argumentAt:random(f)<badChance?game.time+between(f,2.3,4):Infinity,argumentDone:false,lines,speechCount:0};
  for(const [a,b] of [[f,o],[o,f]]){
    a.state='social_chat';a.st=0;a.vx=0;a.dir=b.x>=a.x?1:-1;a.socialPartner=b;a.chatSession=chat;
    a.chatTalkBlend=0;a.chatGestureAt=game.time;a.socialTimer=length;
  }
  return true;
}
function trySeat(game,f,p){
  if(!ready(f)||f.skin==='hector'||!availableChair(game,p,f))return false;
  p.occupiedBy=f;f.seatProp=p;f.seatFromX=f.x;f.socialTimer=between(f,6,13);
  f.activityCooldown.seat=game.time+26;
  f.seatRelaxed=random(f)<.5;f.dir=p.facing||1;f.state='sit_enter';f.st=0;f.vx=0;f.vy=0;f.y=0;f.propSupport=null;f.socialGoal=null;return true;
}
function tryBath(game,f,p){
  if(!ready(f)||f.skin==='hector'||f.carriedProp||!availableBath(game,p,f))return false;
  p.occupiedBy=f;f.bathProp=p;f.bathFromX=f.x;f.socialTimer=between(f,9,17);
  f.activityCooldown.bath=game.time+45;
  f.bathSide=Math.sign(f.x-p.x)||-(p.facing||1);
  const inside=p.x-(p.facing||1)*36;
  const preferred=clamp(p.x+f.bathSide*(p.w/2+25),f.minX,f.maxX);
  if(Math.abs(preferred-inside)<60)f.bathSide=-f.bathSide;
  f.dir=p.facing||1;f.state='bath_enter';f.st=0;f.vx=f.vy=f.y=0;f.socialGoal=null;return true;
}
function startDance(game,f,p){
  if(!ready(f)||f.skin==='hector'||!radioActive(game,p)||!p.playing||!spotFree(game,f,f.x,104))return false;
  f.activityCooldown.dance=game.time+18;
  f.socialGoal=null;f.radioTarget=p;f.danceStartPose=f.cur?{...f.cur}:null;f.danceAnchor=f.x;
  f.state='social_dance';f.st=0;f.vx=0;f.socialTimer=between(f,8,15);
  f.danceStyle=Math.floor(random(f)*4);f.dancePhase=random(f)*6.28;return true;
}
function startBroadcast(game,f,p){
  if(!ready(f)||f.skin==='hector'||!openMicrophone(game,p,f)||Math.abs(f.x-p.x)>54||!spotFree(game,f,f.x,96))return false;
  f.socialGoal=null;f.micTarget=p;p.speaker=f;f.dir=p.x>=f.x?1:-1;
  f.state='social_broadcast';f.st=0;f.vx=0;f.socialTimer=between(f,10,17);
  f.nextBroadcastSpeech=game.time+.3;f.activityCooldown.broadcast=game.time+30;return true;
}
function startListening(game,f,p){
  if(!ready(f)||!activeSpeaker(game,p)||p.speaker===f||!sameFloor(f,p)||
     Math.abs(f.x-p.x)<100||Math.abs(f.x-p.x)>MICROPHONE_RADIUS||!spotFree(game,f,f.x,96))return false;
  f.socialGoal=null;f.micTarget=p;f.dir=p.x>=f.x?1:-1;f.vx=0;
  f.state='social_listen';f.st=0;f.socialTimer=between(f,8,15);
  f.activityCooldown.listen=game.time+20;return true;
}
function seatedMicrophone(game,f,p){
  return game.props.filter(m=>m.kind==='microphone'&&activeSpeaker(game,m)&&sameFloor(f,m)&&
    Math.abs(m.x-p.x)<=MICROPHONE_RADIUS&&Math.sign(m.x-p.x)===(p.facing||1))
    .sort((a,b)=>Math.abs(a.x-p.x)-Math.abs(b.x-p.x))[0]||null;
}
function startRadioUse(game,f,p,on){
  if(!ready(f)||!p||p.broken)return false;
  f.activityCooldown.radio=game.time+8;
  f.socialGoal=null;f.radioTarget=p;f.radioAction=on;f.radioUsed=false;
  f.state='radio_use';f.st=0;f.vx=0;f.dir=p.x>=f.x?1:-1;return true;
}
function startPickup(game,f,p,combat=false){
  if(!(combat?usable(f)&&['idle','run'].includes(f.state):ready(f))||!p||p.holder||!canCarry(f,p)||f.skin==='hector')return false;
  f.activityCooldown.pickup=game.time+20;
  f.socialGoal=null;f.pickupProp=p;f.state='prop_pickup';f.st=0;f.vx=0;f.dir=p.x>=f.x?1:-1;return true;
}
function socialChoices(game,f){
  // Evaluate legal choices using relationships, health, proximity and the
  // current audience. The caller decides when a new choice is worth making.
  if((f.calmUntil||0)>game.time)return [];
  const choices=[],open=kind=>(f.activityCooldown?.[kind]||0)<=game.time;
  const near=(target,range)=>clamp(1-Math.abs(target.x-f.x)/range,0,1);
  const add=(kind,target,score,extra={})=>{
    if(target&&score>0)choices.push({kind,target,score:score*(.78+.22*near(target,650))+random(f)*.035,extra});
  };
  const nearby=game.fighters.filter(o=>canMeet(game,f,o)&&ready(o)&&canChat(game,f,o))
    .sort((a,b)=>{
      const cost=o=>Math.abs(o.x-f.x)-(friends(f,o)?140:0)-Math.max(0,f.socialMemory?.get(o)?.affinity||0)*65;
      return cost(a)-cost(b);
    })[0]||null;
  const friend=nearest(game,f,o=>friends(f,o),true);
  const radios=game.props.filter(p=>radioActive(game,p)&&sameFloor(f,p)&&Math.abs(p.x-f.x)<650)
    .sort((a,b)=>Math.abs(a.x-f.x)-Math.abs(b.x-f.x));
  const playing=radios.find(p=>p.playing);
  if(f.behavior==='aggressive'){
    if(playing&&!playing.holder&&open('radio')&&random(f)<.68)add('radio',playing,.95,{on:false});
    const rival=preferredRival(game,f,o=>ready(o)&&!friends(f,o)&&(f.socialTruce?.get(o)||0)<=game.time);
    if(rival&&Math.abs(rival.x-f.x)<600&&random(f)<.45)add('attack',rival,.73);
  }
  if(friend&&friend.state==='social_dance'&&radioActive(game,friend.radioTarget)&&
     friend.radioTarget.playing&&sameFloor(f,friend.radioTarget)&&f.skin!=='hector'&&open('dance')&&random(f)<.8)
    add('dance',friend.radioTarget,.93,{side:f.x<friend.radioTarget.x?-1:1});
  if(playing&&f.skin!=='hector'){
    const dancers=game.fighters.filter(o=>o.state==='social_dance'&&o.radioTarget===playing).length;
    if(!f.carriedProp&&!playing.holder&&open('pickup')&&random(f)<.10)add('pickup',playing,.69);
    if(open('dance')&&random(f)<Math.min(.8,.38+dancers*.12))
      add('dance',playing,.70+Math.min(.2,dancers*.08),{side:f.x<playing.x?-1:1});
  }
  const quiet=radios.find(p=>!p.playing&&!p.pending&&!p.audioError&&!p.holder);
  const listeners=quiet?.lastListeners||0;
  if(quiet&&open('radio')&&(quiet.hasPlayed||listeners>0)&&random(f)<Math.min(.8,.16+listeners*.16))
    add('radio',quiet,.48+Math.min(.36,listeners*.16),{on:true});
  const microphones=game.props.filter(p=>p.kind==='microphone'&&sameFloor(f,p)&&microphoneReady(game,p)&&Math.abs(p.x-f.x)<650)
    .sort((a,b)=>Math.abs(a.x-f.x)-Math.abs(b.x-f.x));
  const speaking=microphones.find(p=>activeSpeaker(game,p)&&p.speaker!==f);
  const vacant=microphones.find(p=>openMicrophone(game,p,f));
  if(speaking&&open('listen')&&random(f)<.72)add('listen',speaking,.76);
  if(vacant&&f.skin!=='hector'&&open('broadcast')&&random(f)<.36)add('broadcast',vacant,.61);
  const chairs=game.props.filter(p=>availableChair(game,p,f)&&Math.abs(p.x-f.x)<470)
    .sort((a,b)=>Math.abs(a.x-f.x)-Math.abs(b.x-f.x));
  const audienceChair=speaking&&chairs.find(p=>Math.abs(p.x-speaking.x)<=MICROPHONE_RADIUS&&
    Math.sign(speaking.x-p.x)===(p.facing||1));
  if(audienceChair&&f.skin!=='hector'&&open('seat')&&random(f)<.65)add('seat',audienceChair,.91);
  const friendSitting=friend?.state==='social_sit'&&sameFloor(f,friend);
  if(chairs.length&&f.skin!=='hector'&&open('seat')&&random(f)<(friendSitting ? .7 : f.hp<55 ? .55 : .32)){
    if(friendSitting)chairs.sort((a,b)=>Math.abs(a.x-friend.x)-Math.abs(b.x-friend.x));
    add('seat',chairs[0],.43+(friendSitting ? .23 : 0)+(f.hp<55 ? .17 : 0));
  }
  const bath=game.props.filter(p=>availableBath(game,p,f)&&Math.abs(p.x-f.x)<450)
    .sort((a,b)=>Math.abs(a.x-f.x)-Math.abs(b.x-f.x))[0];
  if(bath&&f.skin!=='hector'&&!f.carriedProp&&open('bath')&&random(f)<.08)add('bath',bath,.4);
  const pick=game.props.filter(p=>CARRY_KINDS.includes(p.kind)&&canCarry(f,p)&&!p.holder&&!p.broken&&sameFloor(f,p)&&Math.abs(p.x-f.x)<380)
    .sort((a,b)=>Math.abs(a.x-f.x)-Math.abs(b.x-f.x))[0];
  if(pick&&open('pickup')&&random(f)<.07)add('pickup',pick,.38);
  if(nearby&&open('chat')&&Math.abs(nearby.x-f.x)<550&&random(f)<(friends(f,nearby) ? .78 : .48)){
    const familiarity=Math.max(0,f.socialMemory?.get(nearby)?.affinity||0);
    add('chat',nearby,.45+(friends(f,nearby) ? .19 : 0)+familiarity*.1);
  }
  return choices.sort((a,b)=>b.score-a.score);
}
function chooseSocial(game,f,chosen,switches=0){
  if(!chosen)return false;
  if(chosen.kind==='attack')return beginAggression(game,f,chosen.target);
  reserveGoal(f,chosen.kind,chosen.target,{...chosen.extra,score:chosen.score,
    reviewAt:game.time+1.35,switches});
  return true;
}
function spontaneous(game,f){chooseSocial(game,f,socialChoices(game,f)[0]);}
function reconsiderTrip(game,f,goal){
  // A planned trip has an interruption cost: do not roll a new destination
  // every frame, or cancel a player's command. A genuinely better opportunity
  // may be noticed on the way, but only once and not at the final approach.
  if(goal.forced||!Number.isFinite(goal.score)||goal.switches>=1||game.time<(goal.reviewAt||0))return goal;
  goal.reviewAt=game.time+1.5;
  if(!goal.target||Math.abs(goal.target.x-f.x)<135)return goal;
  const next=socialChoices(game,f).find(c=>c.kind!==goal.kind||c.target!==goal.target);
  if(!next||next.score<goal.score+.22)return goal;
  const oldKind=goal.kind;
  if(chooseSocial(game,f,next,(goal.switches||0)+1)){
    f.activityCooldown[oldKind]=Math.max(f.activityCooldown[oldKind]||0,game.time+5);
    return f.socialGoal;
  }
  return goal;
}
function emitBlah(game,f,text='Blah'){
  const head=f.rig?.head;if(!head)return;
  game.socialSpeech ||= [];
  game.socialSpeech.push({x:head.x+(random(f)-.5)*18,y:head.y-28,age:0,life:between(f,1.05,1.65),speed:between(f,25,38),text});
  if(game.socialSpeech.length>48)game.socialSpeech.shift();
}
function startScuffle(game,a,b){
  endSocial(a);endSocial(b);recordConflict(game,a,b);a.angerTime=b.angerTime=3.4;
  witnessesMisconduct(game,a,b,.8);
  if(random(a)<.26){b.socialGoal={kind:'flee',from:a,remaining:between(b,2,3.5)};return;}
  reserveGoal(a,'scuffle',b,{shoves:2+Math.floor(random(a)*2),remaining:13});
  reserveGoal(b,'argument_wait',a,{remaining:13});
}
function finishScuffle(game,f,o){
  if(o.socialGoal?.kind==='argument_wait')o.socialGoal=null;
  // Some arguments become a mutually committed trip to the empty lot, not
  // a teleport or an invisible fight through the wall. The pair can still be
  // interrupted by a real threat on the way.
  if(game.worlds&&random(f)<.55&&game.offerOutsideFight?.(f,o))return;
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
    if(!chat.argumentDone){
      recordConversation(game,f,o);
      const familiarity=memory(f,o).affinity;
      if(!friends(f,o)&&random(f)<clamp(.3+familiarity*.18,.3,.48))befriend(game,f,o);
    }
    endSocial(f);return;
  }
  if(!chat.argumentDone&&game.time>=chat.argumentAt&&!friends(f,o)){
    chat.argumentDone=true;emitBlah(game,chat.speaker,'@3#$@$');
    const speaker=chat.speaker,listener=speaker===f?o:f;startScuffle(game,speaker,listener);return;
  }
  if(game.time>=chat.nextTurn){
    chat.speaker=chat.speaker===f?o:f;chat.turnAt=game.time;chat.speaker.chatGestureAt=game.time;
    chat.nextTurn=game.time+between(f,1.5,2.6);chat.nextSpeech=game.time+.15;
  }
  if(game.time>=chat.nextSpeech){
    const count=chat.speechCount||0;
    emitBlah(game,chat.speaker,count<2?'Blah':chat.lines[(count-2)%chat.lines.length]);
    chat.speechCount=count+1;chat.nextSpeech=game.time+between(f,.8,1.4);
  }
}
export function updateSocialAI(game,f,dt){
  clearControls(f);
  if(!usable(f))return true;
  if(['ragdoll','getup','spawn','hit','bullet_react','push_stagger','stagger_fall','run_hit_stop','hector_crawl','hector_remount'].includes(f.state))return true;
  if(f.state==='lamp_hang'||f.state==='lamp_jump'||f.state==='air'||f.state==='hop'){
    f.autopilot.update(dt,f,null,[f]);return true;
  }
  if(f.state==='social_chat'){
    const speaking=f.chatSession?.speaker===f?1:0;
    f.chatTalkBlend=(f.chatTalkBlend||0)+(speaking-(f.chatTalkBlend||0))*(1-Math.exp(-dt*6));
    updateChat(game,f);return true;
  }
  if(f.state==='social_dance'){
    f.socialTimer-=dt;
    if(!radioActive(game,f.radioTarget)||!f.radioTarget.playing||f.socialTimer<=0){
      f.danceExitPose=f.cur?{...f.cur}:null;f.radioTarget=null;f.state='dance_exit';f.st=0;
    }
    return true;
  }
  if(f.state==='dance_exit')return true;
  if(f.state==='social_broadcast'){
    const p=f.micTarget;
    if(activeSpeaker(game,p)!==f||Math.abs(f.x-p.x)>70){endSocial(f);return true;}
    f.socialTimer-=dt;f.dir=p.x>=f.x?1:-1;
    if(f.socialTimer<=0){endSocial(f);return true;}
    if(game.time>=f.nextBroadcastSpeech){emitBlah(game,f);f.nextBroadcastSpeech=game.time+between(f,.7,1.25);}
    return true;
  }
  if(f.state==='social_listen'){
    const p=f.micTarget;
    if(!activeSpeaker(game,p)||!sameFloor(f,p)||Math.abs(f.x-p.x)>MICROPHONE_RADIUS){endSocial(f);return true;}
    f.socialTimer-=dt;f.dir=p.x>=f.x?1:-1;
    if(f.socialTimer<=0)endSocial(f);
    return true;
  }
  if(['sit_enter','social_sit','sit_exit'].includes(f.state)){
    const p=f.seatProp;
    if(!p||!game.props.includes(p)||p.broken||p.holder||p.occupiedBy!==f||Math.abs(Math.sin(p.angle))>.23){endSocial(f);return true;}
    f.listeningMic=f.state==='social_sit'?seatedMicrophone(game,f,p):null;
    f.listenBlend=(f.listenBlend||0)+((f.listeningMic?1:0)-(f.listenBlend||0))*(1-Math.exp(-dt*5));
    if(f.state==='social_sit'){
      f.socialTimer-=dt;
      if(f.socialTimer<=0){
        const u=f.seatRelaxed?clamp((f.st-1)/1.2,0,1):0;
        f.seatExitRelax=u*u*(3-2*u);f.state='sit_exit';f.st=0;
      }
    }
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
    if(f.st>=RADIO_PICKUP_GRAB_AT&&f.pickupProp.holder!==f){if(!grabCarried(game,f,f.pickupProp)){endSocial(f);return true;}}
    const duration=f.pickupProp.kind==='radio'?RADIO_PICKUP_GRAB_AT+RADIO_PICKUP_LIFT_DURATION:.8;
    if(f.st>=duration){f.state='idle';f.st=0;f.pickupProp=null;}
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
    goal=reconsiderTrip(game,f,goal);
    if(!goal)return true; // a new combat objective took precedence
    goal.remaining-=dt;
    if(goal.remaining<=0){f.socialGoal=null;goal=null;}
    else if(goal.kind==='stand_clear'){
      if(!usable(goal.from)||!sameFloor(f,goal.from)){f.socialGoal=null;return true;}
      if(goal.destination===undefined){
        const center=usable(goal.victim)&&sameFloor(f,goal.victim)?(goal.from.x+goal.victim.x)/2:goal.from.x;
        const away=f.x>=center?1:-1;
        // Never cross through the fight just because a wall is nearby.
        goal.destination=clamp(center+away*280,f.minX+20,f.maxX-20);
        if((goal.destination-f.x)*away<0)goal.destination=f.x;
      }
      const d=goal.destination-f.x;
      if(Math.abs(d)<18){f.socialGoal=null;f.vx*=.4;return true;}
      f.dir=Math.sign(d);f.ctrl.mx=f.dir;f.ctrl.run=false;return true;
    }else if(goal.kind==='flee'){
      if(!usable(goal.from)||!sameFloor(f,goal.from)){f.socialGoal=null;return true;}
      if(goal.destination===undefined){
        const away=f.x>=goal.from.x?1:-1;
        goal.destination=clamp(f.x+away*330,f.minX+25,f.maxX-25);
        // A wall is not an escape route through the threat. Stop, defend or
        // wait instead of inventing a destination on the attacker's side.
        if((goal.destination-f.x)*away<35)goal.destination=f.x;
      }
      const d=goal.destination-f.x;
      if(Math.abs(d)<25){f.socialGoal=null;f.vx*=.4;return true;}
      f.dir=Math.sign(d);f.ctrl.mx=f.dir;f.ctrl.run=true;return true;
    }else if(goal.kind==='argument_wait'){
      const o=goal.target;
      if(!canMeet(game,f,o)||!sameFloor(f,o)||o.socialGoal?.kind!=='scuffle'||o.socialGoal.target!==f){f.socialGoal=null;return true;}
      const delta=o.x-f.x,dist=Math.abs(delta);f.dir=delta>=0?1:-1;
      // This branch is reached only after the stagger has ended. Give the
      // original shover time to finish their animation, then step back in.
      if(goal.counterInFlight)goal.counterInFlight=false;
      if(goal.counterQueued){
        if(dist>98){f.ctrl.mx=f.dir;return true;}
        if(f.state==='idle'&&o.state==='idle'&&o.canBeHit()&&f.shoveCD<=0&&f.startShove(o)){
          goal.counterQueued=false;goal.counterInFlight=true;
        }
      }
      return true;
    }else if(goal.kind==='scuffle'){
      const o=goal.target;if(!validTarget(game,f,o)||!sameFloor(f,o)){f.socialGoal=null;return true;}
      const delta=o.x-f.x,dist=Math.abs(delta);f.dir=delta>=0?1:-1;
      // Do not steal the turn from someone recovering and approaching to reply.
      if(o.socialGoal?.kind==='argument_wait'&&o.socialGoal.target===f&&
         (o.socialGoal.counterQueued||o.socialGoal.counterInFlight))return true;
      if(goal.shoves<=0){if(f.state==='idle')finishScuffle(game,f,o);return true;}
      // Approach comfortably inside the 105-unit shove reach. Stopping at
      // 108 leaves a narrow dead zone where the next shove never starts.
      if(dist>98){f.ctrl.mx=f.dir;return true;}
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
      const valid=goal.kind==='chat'?canChat(game,f,p,!!goal.forced)&&ready(p):
        goal.kind==='seat'?availableChair(game,p,f):goal.kind==='bath'?availableBath(game,p,f):
        goal.kind==='pickup'?p&&game.props.includes(p)&&!p.broken&&!p.holder&&canCarry(f,p):
        goal.kind==='break'?p&&p.kind==='vase'&&game.props.includes(p)&&!p.broken&&!p.holder:
        goal.kind==='water'?p&&p.kind==='bath'&&game.props.includes(p):
        goal.kind==='broadcast'?openMicrophone(game,p,f):goal.kind==='listen'?!!activeSpeaker(game,p):
        goal.kind==='lamp'?p&&p.kind==='lamp'&&game.props.includes(p)&&!p.broken&&(!p.holder||usable(p.holder)):radioActive(game,p);
      if(!valid||!sameFloor(f,p)){f.socialGoal=null;return true;}
      if(goal.kind==='dance'&&!p.playing){f.socialGoal=null;return true;}
      let desired=p.x,range=goal.kind==='pickup'?70:p.w/2+45;
      if(goal.kind==='seat'){
        // Approach the front of the seat, not its centre. Holding this side
        // while approaching prevents a tiny overshoot from flipping the NPC.
        desired=clamp(p.x+(p.facing||1)*(p.w/2+20),f.minX+3,f.maxX-3);range=20;
      }else if(goal.kind==='chat'){
        // Reserve one side instead of choosing the nearest side every frame.
        // Replan only when the partner or another person really blocks it.
        if(!Number.isFinite(goal.spot)||Math.abs(p.x-(goal.anchorX??p.x))>35||
           Math.abs(goal.spot-p.x)<118||Math.abs(goal.spot-p.x)>155||!spotFree(game,f,goal.spot,100,p)){
          goal.spot=chatSpot(game,f,p);goal.anchorX=p.x;
        }
        desired=goal.spot;range=9;
      }else if(goal.kind==='dance'){
        // Reserve room before starting, including a small margin for the
        // subsequent real footwork. The radio carrier must make room too.
        const lo=p.holder===f?f.minX+10:p.x-340,hi=p.holder===f?f.maxX-10:p.x+340;
        if(!Number.isFinite(goal.spot)||goal.spot<lo||goal.spot>hi||!spotFree(game,f,goal.spot,SOCIAL_SPACE))
          goal.spot=freeSpot(game,f,f.x,SOCIAL_SPACE,lo,hi);
        desired=goal.spot;range=8;
      }else if(goal.kind==='broadcast'){
        // The unflipped stand is addressed from its right; a manually
        // flipped stand mirrors that preference. Fall back only if blocked.
        const side=p.facing||1;
        if(!Number.isFinite(goal.spot)||Math.abs(goal.spot-p.x)>50||!spotFree(game,f,goal.spot,100)){
          const choices=[p.x+side*38,p.x-side*38].filter(x=>x>=f.minX+10&&x<=f.maxX-10&&spotFree(game,f,x,100));
          goal.spot=choices[0]??null;
        }
        desired=goal.spot;range=7;
      }else if(goal.kind==='listen'){
        const side=goal.side??(Math.sign(f.x-p.x)||1);goal.side=side;
        const choose=s=>freeSpot(game,f,f.x,SOCIAL_SPACE,
          s<0?p.x-MICROPHONE_RADIUS+10:p.x+112,s<0?p.x-112:p.x+MICROPHONE_RADIUS-10);
        if(!Number.isFinite(goal.spot)||Math.abs(goal.spot-p.x)<112||Math.abs(goal.spot-p.x)>MICROPHONE_RADIUS-10||
           !spotFree(game,f,goal.spot,SOCIAL_SPACE))goal.spot=choose(side)??choose(-side);
        desired=goal.spot;range=8;
      }
      if(desired===null){f.ctrl.mx=0;f.ctrl.run=false;f.vx*=Math.exp(-dt*10);return true;}
      const delta=desired-f.x;
      if(Math.abs(delta)>range){
        f.dir=delta>0?1:-1;
        // Arrive at the reserved point rather than crossing it at full speed
        // and repeatedly reversing. This works at both 30 and 60 FPS.
        f.ctrl.mx=f.dir*clamp(Math.abs(delta)/70,.18,1);
        // Decide whether to hurry once, then brake well before the goal.
        if(goal.hurry===undefined)goal.hurry=Math.abs(delta)>420&&random(f)<.1;
        f.ctrl.run=goal.hurry&&Math.abs(delta)>210;return true;
      }
      if(f.state==='run'){f.ctrl.mx=0;return true;}
      f.vx*=.5;
      if(goal.kind==='seat'){if(!trySeat(game,f,p))f.socialGoal=null;}
      else if(goal.kind==='bath'){if(!tryBath(game,f,p))f.socialGoal=null;}
      else if(goal.kind==='pickup'){if(!startPickup(game,f,p))f.socialGoal=null;}
      else if(goal.kind==='chat')startChat(game,f,p,!!goal.forced);
      else if(goal.kind==='dance')startDance(game,f,p);
      else if(goal.kind==='broadcast')startBroadcast(game,f,p);
      else if(goal.kind==='listen')startListening(game,f,p);
      else if(goal.kind==='break'){
        f.dir=p.x>=f.x?1:-1;f.socialGoal=null;f.startAttack(2,true);
      }
      else if(goal.kind==='water'){p.waterOn=!p.waterOn;f.socialGoal=null;}
      else if(goal.kind==='lamp'){
        if(p.on!==goal.on)startRadioUse(game,f,p,goal.on);else f.socialGoal=null;
      }else if(goal.kind==='radio'){
        if((p.playing||p.pending)!==goal.on)startRadioUse(game,f,p,goal.on);else f.socialGoal=null;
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
// Give ongoing dances, conversations and microphone activities personal space.
// This is voluntary steering, not collision separation: stationary people
// are never pushed and ordinary peaceful walkers can still cross each other.
export function avoidSocialCrowd(game,f,dt){
  if(!usable(f)||!['idle','run'].includes(f.state))return;
  const direction=Math.sign(f.ctrl.mx||f.vx);if(!direction)return;
  const activities=game.fighters.filter(other=>other!==f&&usable(other)&&sameFloor(f,other)&&
    ['social_dance','social_chat','social_broadcast','social_listen','sit_enter','social_sit','sit_exit',
      'bath_enter','social_bath','bath_exit'].includes(other.state));
  const blocked=dir=>activities.some(other=>{
    const ahead=(other.x-f.x)*dir;
    // Someone placed directly on top of an activity may walk outward.
    return ahead>=1&&ahead<=100+Math.max(0,f.vx*dir)*dt+4;
  });
  if(!blocked(direction))return;
  f.vx=0;f.ctrl.run=false;
  if(f.socialGoal){
    // A command waits for room instead of silently reversing its destination.
    f.ctrl.mx=0;return;
  }
  // Stop and wait before taking another route. Persist the choice in the
  // wandering brain; otherwise it reasserts the old direction next frame or
  // paces rapidly between two adjacent activities.
  f.ctrl.mx=0;
  f.autopilot.wanderResumeDir=blocked(-direction)?0:-direction;
  f.autopilot.wanderAction='stand';f.autopilot.wanderT=between(f,1.1,1.8);
}
// A fighter who is already in a fight can make one bounded trip to a nearby
// weapon, rather than trying again every frame or pursuing it into a wall.
export function updateCombatSocial(game,f,opponent,dt){
  if(f.state==='prop_pickup'){updateSocialAI(game,f,dt);return true;}
  if(!['idle','run'].includes(f.state)||f.skin==='hector'||(f.carriedProp&&!f.weaponPlan?.forced))return false;
  if(['negan','chester','salamanca_axe'].includes(f.skin)&&!f.batLost&&!f.weaponPlan?.forced)return false;
  let plan=f.weaponPlan;
  f.weaponDecision=(f.weaponDecision||0)-dt;
  if(plan&&(!game.props.includes(plan.prop)||plan.prop.holder||plan.prop.broken||!canCarry(f,plan.prop)||plan.until<game.time||!sameFloor(f,plan.prop))){f.weaponPlan=null;plan=null;}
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
  f.weaponPlan=null;return startPickup(game,f,plan.prop,true);
}
export function commandSocial(game,actor,target,action){
  if(!usable(actor)||!game.fighters.includes(actor)||!target||!sameFloor(actor,target))return false;
  // A player's explicit order supersedes a voluntary outing; cancel the
  // reservation for the other traveller as well, never leave them waiting.
  if(actor.travelPlan)game.cancelTravel?.(actor);
  if(action==='attack'){
    if(friends(actor,target)){actor.friends.delete(target);target.friends.delete(actor);actor.friendNotice=null;target.friendNotice=null;}
    return beginAggression(game,actor,target,true);
  }
  if(action==='drop')return target.holder===actor&&!!dropCarried(actor,target);
  if(action==='equip')return equipCarried(actor,target);
  if(action==='stopBroadcast'){
    if(actor.micTarget!==target||actor.state!=='social_broadcast')return false;
    endSocial(actor);return true;
  }
  if(action==='chat'){
    if(!canChat(game,actor,target,true))return false;
    endSocial(actor);if(isSocialState(target.state))endSocial(target);
    reserveGoal(actor,'chat',target,{forced:true});return true;
  }
  if(actor.combatTarget){
    // An explicit weapon pickup is compatible with combat; leisure actions
    // are not allowed to erase a fight (nor the opponent's memory of it).
    if(action==='pickup'&&WEAPON_KINDS.includes(target.kind)&&game.props.includes(target)&&
       !target.broken&&!target.holder&&canCarry(actor,target)&&actor.skin!=='hector'){
      actor.weaponPlan={prop:target,until:game.time+8,forced:true};return true;
    }
    return false;
  }
  if(directedThreat(game,actor))return false;
  if(action==='broadcast'){
    if(actor.skin==='hector'||!openMicrophone(game,target,actor))return false;
    endSocial(actor);reserveGoal(actor,'broadcast',target,{forced:true});return true;
  }
  if(action==='listen'){
    if(!activeSpeaker(game,target)||target.speaker===actor)return false;
    if(actor.state==='social_sit'&&actor.seatProp&&seatedMicrophone(game,actor,actor.seatProp)===target){
      actor.listeningMic=target;actor.socialTimer=Math.max(actor.socialTimer,6);return true;
    }
    endSocial(actor);reserveGoal(actor,'listen',target,{forced:true});return true;
  }
  if(action==='seat'||action==='bath'||action==='pickup'||action==='water'||action==='break'){
    const ok=action==='seat'?availableChair(game,target,actor):action==='bath'?availableBath(game,target,actor):
      action==='pickup'?CARRY_KINDS.includes(target.kind)&&game.props.includes(target)&&!target.holder&&canCarry(actor,target):
      action==='break'?target.kind==='vase'&&game.props.includes(target)&&!target.broken&&!target.holder:
      target.kind==='bath'&&game.props.includes(target);
    if(!ok)return false;
    endSocial(actor);reserveGoal(actor,action,target,{forced:true});return true;
  }
  if(action==='on'||action==='off'){
    if(target.kind==='lamp'&&game.props.includes(target)&&!target.broken){
      endSocial(actor);reserveGoal(actor,'lamp',target,{on:action==='on',forced:true});return true;
    }
    if(!radioActive(game,target))return false;
    endSocial(actor);reserveGoal(actor,'radio',target,{on:action==='on',forced:true});return true;
  }
  return false;
}
export function updateSocialEffects(game,dt){
  game.socialSpeech ||= [];
  for(const p of game.socialSpeech){p.age+=dt;p.y-=p.speed*dt;}
  game.socialSpeech=game.socialSpeech.filter(p=>p.age<p.life);
}
function drawMood(g,x,y,angry=false){
  // Use the player's own good-behaviour icon for all happy/relaxed moods.
  // The tiny fallback is only used while the local image is unavailable.
  x=Math.round(x/2)*2;y=Math.round(y/2)*2;
  const image=iconFor(angry?'evil':'good');
  if(image?.complete&&image.naturalWidth){g.drawImage(image,x-11,y-19,22,22);return;}
  // For an argument never substitute a hand-drawn face for the supplied icon.
  if(angry)return;
  g.fillStyle='#efd274';g.fillRect(x-9,y-17,18,16);
  g.fillStyle='#ffe8a0';g.fillRect(x-7,y-16,14,3);
  g.fillStyle='#453234';g.fillRect(x-5,y-12,3,3);g.fillRect(x+2,y-12,3,3);
  g.fillRect(x-5,y-6,2,2);g.fillRect(x+3,y-6,2,2);g.fillRect(x-3,y-4,6,2);
}
export function drawSocialEffects(g,game){
  for(const mic of game.props)if(mic.kind==='microphone'&&activeSpeaker(game,mic)){
    // Small animated pixel sound marks make a live microphone legible without
    // introducing synthetic spoken audio over the user's music.
    const pulse=.6+.4*Math.sin(game.time*6),y=mic.y-mic.h*.43;
    g.save();g.globalAlpha=.45+.35*pulse;g.fillStyle='#cbd4c9';
    for(const side of [-1,1]){
      g.fillRect(Math.round(mic.x+side*22),Math.round(y-4),3,3);
      g.fillRect(Math.round(mic.x+side*27),Math.round(y-9),2,3);
      g.fillRect(Math.round(mic.x+side*27),Math.round(y+2),2,3);
    }
    g.restore();
  }
  for(const p of game.socialSpeech||[]){
    const text=p.text||'Blah',words=text!=='Blah'&&text!=='@3#$@$';
    g.font=words?"bold 13px 'Russo One', sans-serif":"bold 12px 'Press Start 2P', monospace";g.textAlign='center';
    if(words){
      const width=Math.min(260,(g.measureText?.(text).width||text.length*7)+16);
      g.fillStyle='rgba(17,22,20,.82)';g.fillRect(Math.round(p.x-width/2),Math.round(p.y-15),width,20);
    }
    g.fillStyle=text==='@3#$@$'?'#e17775':'#eee6d9';g.fillText(text,Math.round(p.x),Math.round(p.y));
  }
  game.friendLinks=[];
  for(const f of game.fighters){
    if(!usable(f)||!f.rig)continue;
    const x=f.rig.head.x,y=f.rig.head.y-48;
    if(f.state==='social_bath'||(f.state==='social_sit'&&f.seatRelaxed&&!f.listeningMic)){
      g.save();drawMood(g,x,y-3);g.restore();continue;
    }
    if(f.angerTime>0){
      g.save();g.globalAlpha=.35+.65*(.5+.5*Math.sin(f.angerTime*11));drawMood(g,x,y,true);g.restore();
    }else if(f.friendFlash>0){
      g.save();g.globalAlpha=.3+.7*(.5+.5*Math.sin(f.friendFlash*10));
      const image=iconFor('good');if(image?.complete&&image.naturalWidth)g.drawImage(image,x-11,y-19,22,22);
      else drawMood(g,x,y);g.restore();
    }else if(f.friendNotice&&friends(f,f.friendNotice)&&usable(f.friendNotice)&&exists(game,f.friendNotice)){
      const name=f.friendNotice.name.replace(/^#\d+\s*·\s*/,'');
      const prefix='Друг с ',label=`${prefix}${name}`;
      g.save();g.font="12px 'Russo One', sans-serif";g.textAlign='left';
      const width=g.measureText?.(label).width||label.length*7,prefixWidth=g.measureText?.(prefix).width||prefix.length*7;
      const left=x-width/2,top=y-14;
      g.fillStyle='rgba(18,18,23,.76)';g.fillRect(left-6,top-3,width+12,20);
      g.fillStyle='#eee9dc';g.fillText(prefix,left,y);g.fillStyle=f.friendNotice.col?.hex||'#a6d3b0';g.fillText(name,left+prefixWidth,y);
      drawMood(g,left-15,y+2);
      // The whole label (including its icon) is clickable, with a little
      // padding for touch. Keep the captured friend if the label moves later.
      game.friendLinks.push({left:left-23,right:left+width+12,top:top-8,bottom:top+25,friend:f.friendNotice});g.restore();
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
    if(!usable(f)||!f.rig||!(f.behaviorIconTime>0)||f.state==='social_bath'||
       (f.state==='social_sit'&&f.seatRelaxed&&!f.listeningMic)||f.friendFlash>0||f.angerTime>0)continue;
    const image=iconFor(f.behavior),x=f.rig.head.x,y=f.rig.head.y-48;
    g.save();g.globalAlpha=.38+.62*(.5+.5*Math.sin((5-f.behaviorIconTime)*5));
    if(image?.complete&&image.naturalWidth)g.drawImage(image,x-11,y-11,22,22);
    else {g.fillStyle='#ddd4c8';g.fillRect(x-5,y-5,10,10);}
    g.restore();
  }
}
