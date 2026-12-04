// @ts-nocheck
import { beginAggression, commandSocial, endSocial } from './social';
import { roofEdge, streetDoorX, arenaDoorX } from './street';

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const available=f=>f&&f.hp>0&&f.visible&&['idle','run'].includes(f.state)&&!f.combatTarget&&!f.travelPlan;
const sameLevel=(a,b)=>Math.abs(a.gy-b.gy)<30;
const random=f=>f.ambientRandom?f.ambientRandom():Math.random();
const between=(f,a,b)=>f.ambientBetween?f.ambientBetween(a,b):a+Math.random()*(b-a);
function stop(f){const c=f.ctrl;c.mx=0;c.jump=false;c.punch=false;c.run=false;c.laser=false;c.hop=false;c.noFace=true;c.crouch=false;}
function say(game,f,text){
  if(!f.rig?.head)return;
  game.socialSpeech.push({x:f.rig.head.x,y:f.rig.head.y-28,age:0,life:1.8,speed:18,text});
}
function startTrip(game,people,kind,destination,upper){
  if(!game.worlds||people.some(f=>!available(f)||!game.fighters.includes(f)))return false;
  if(kind==='roof'&&!upper&&people.some(f=>f.skin==='hector'))return false;
  const trip={people,kind,destination,upper,active:true};
  // Reservations are made for both people at once; ordinary social choices
  // cannot steal the other participant half way to the door.
  for(let i=0;i<people.length;i++){
    const f=people[i];endSocial(f);f.travelPlan={trip,slot:i,remaining:55,queued:false,routeLamp:null,routeDir:0,arrived:false};
    f.tripDecision=between(f,22,35);f.roofDecision=between(f,25,42);f.weaponPlan=null;
  }
  if(kind==='roof')say(game,people[0],people.length>1?'Пойдём на крышу?':'Поднимусь на крышу.');
  else if(kind==='duel')say(game,people[0],'Пошли выскочим!');
  else if(kind==='lot')say(game,people[0],'Выйдем проветриться?');
  return true;
}
export function requestTravel(game,f){
  if(!f||f.hp<=0||f.combatTarget||!game.fighters.includes(f)||f.travelPlan)return false;
  if(!available(f)&&['social_chat','social_dance','social_broadcast','social_listen','social_sit','social_bath'].includes(f.state))endSocial(f);
  if(!available(f))return false;
  return startTrip(game,[f],'visit',game.location==='arena'?'street':'arena',!!f.onBridge);
}
export function offerOutsideFight(game,a,b){
  if(!game.worlds||game.location!=='arena'||!available(a)||!available(b)||!sameLevel(a,b)||
     a.onBridge||b.onBridge||a.friends?.has(b)||b.friends?.has(a))return false;
  return startTrip(game,[a,b],'duel','street',false);
}
export function cancelTrip(trip){
  if(!trip||!trip.active)return;
  trip.active=false;
  for(const f of trip.people)if(f.travelPlan?.trip===trip){
    f.travelPlan=null;f.tripDecision=Math.max(f.tripDecision||0,8);
  }
}
export function considerTravel(game,f,dt){
  if(!game.worlds||!game.socialMode||!f||f.hp<=0)return;
  f.doorCooldown=Math.max(0,(f.doorCooldown||0)-dt);
  if(f.travelPlan)return;
  if(game.location==='street'){
    f.returnDecision=(f.returnDecision??between(f,16,28))-dt;
    if(f.returnDecision<=0&&available(f)&&!f.socialGoal&&!f.socialPartner){
      f.returnDecision=between(f,18,32);requestTravel(game,f);return;
    }
    // People already in the lot can choose the fire escape as a local route,
    // rather than only ever reaching the roof through the arena's upper door.
    if(!f.onBridge&&f.skin!=='hector'){
      f.roofDecision=(f.roofDecision??between(f,10,18))-dt;
      if(f.roofDecision<=0&&available(f)&&!f.socialGoal&&!f.socialPartner){
        f.roofDecision=between(f,26,42);
        const candidates=game.fighters.filter(o=>o!==f&&o.skin!=='hector'&&available(o)&&!o.onBridge&&
          !o.socialGoal&&!o.socialPartner&&sameLevel(f,o)&&Math.abs(o.x-f.x)<570&&
          !f.enemies?.has(o)&&!o.enemies?.has(f));
        candidates.sort((a,b)=>Math.abs(a.x-f.x)-Math.abs(b.x-f.x));
        if(candidates.length)startTrip(game,[f,candidates[0]],'roof','street',true);
        else if(random(f)<.35)startTrip(game,[f],'roof','street',true);
      }
    }
    return;
  }
  f.tripDecision=(f.tripDecision??between(f,7,14))-dt;
  if(f.tripDecision>0||!available(f)||f.socialGoal||f.socialPartner)return;
  f.tripDecision=between(f,14,23);
  const choices=game.fighters.filter(o=>o!==f&&available(o)&&!o.socialGoal&&!o.socialPartner&&sameLevel(f,o)&&
    Math.abs(o.x-f.x)<570&&!f.enemies?.has(o)&&!o.enemies?.has(f));
  choices.sort((a,b)=>Math.abs(a.x-f.x)-Math.abs(b.x-f.x));
  const other=choices[0];if(!other)return;
  const canRoof=f.onBridge||(![f,other].some(p=>p.skin==='hector'));
  const roll=random(f);
  if(canRoof&&roll<.62)startTrip(game,[f,other],'roof','street',true);
  else if(!f.onBridge&&roll>.87&&['aggressive','evil'].includes(f.behavior))startTrip(game,[f,other],'duel','street',false);
  else if(!f.onBridge)startTrip(game,[f,other],'lot','street',false);
}
function walkTo(f,x,run=false){
  const delta=x-f.x,dist=Math.abs(delta);
  if(dist<=9){f.ctrl.mx=0;f.ctrl.run=false;return true;}
  const dir=Math.sign(delta);f.dir=dir;f.ctrl.noFace=true;
  // A genuine arrival zone: slow down before the waypoint instead of
  // oscillating around a two-pixel target at full walking speed.
  f.ctrl.mx=dir*clamp(dist/70,.18,1);f.ctrl.run=run&&dist>260;
  return false;
}
function selectLamp(game,f,plan){
  let lamp=plan.routeLamp;
  if(!lamp||lamp.detached||!game.lamps.includes(lamp)){
    lamp=game.lamps.filter(l=>!l.detached).sort((a,b)=>Math.abs(a.x-f.x)-Math.abs(b.x-f.x))[0]||null;
    plan.routeLamp=lamp;plan.routeDir=lamp?(lamp.x>=f.x?1:-1):0;
  }
  return lamp;
}
function changeLevel(game,f,plan,upper){
  if(!!f.onBridge===upper){plan.routeLamp=null;return false;}
  if(['lamp_jump','lamp_hang','air','hop','ragdoll','getup','spawn'].includes(f.state))return true;
  if(!['idle','run'].includes(f.state)||f.skin==='hector')return true;
  const lamp=selectLamp(game,f,plan);if(!lamp)return true;
  if(upper){
    if(!lamp.canGrab())return true;
    if(!walkTo(f,lamp.x))return true;
    if(f.state==='idle'&&f.y<5)f.startLampJump(lamp);
  }else{
    const dir=plan.routeDir||1,approach=f.bridgeRopeApproach(lamp,dir);
    if(!approach||!lamp.canDescendAt(approach.climb)){plan.routeLamp=null;return true;}
    if(!walkTo(f,approach.x))return true;
    if(f.state==='idle'){f.dir=dir;f.startLampDescent(lamp);}
  }
  return true;
}
function meetingPoint(game,trip,slot){
  if(trip.destination==='street'){
    if(trip.upper)return clamp(roofEdge(game.W)+85+slot*135,roofEdge(game.W)+55,game.W-78);
    return clamp(game.W*.31+slot*135,90,game.W-90);
  }
  return clamp(arenaDoorX()+105+slot*135,85,game.W-85);
}
export function updateTravel(game,f,dt){
  const plan=f.travelPlan,trip=plan?.trip;if(!plan||!trip?.active)return false;
  stop(f);plan.remaining-=dt;
  if(plan.remaining<=0||trip.people.some(p=>!game.hasFighter(p)||p.hp<=0)||f.combatTarget){cancelTrip(trip);return false;}
  // Getting knocked down or caught in a jump does not teleport anyone. A real
  // threat cancels the trip via combatTarget; ordinary recovery can finish.
  if(!['idle','run','lamp_jump','lamp_hang','air','hop','ragdoll','getup','spawn'].includes(f.state))return true;
  if(plan.queued)return true;
  if(game.location!==trip.destination){
    // To reach the rooftop door from the arena, first really climb a rope;
    // the ground-floor outing uses the lower door instead.
    if(changeLevel(game,f,plan,trip.upper))return true;
    if(!['idle','run'].includes(f.state)||f.y>5)return true;
    const door=game.location==='street'?streetDoorX(game.W):arenaDoorX();
    if(!walkTo(f,door))return true;
    if(f.state==='idle'&&Math.abs(f.vx)<40&&(f.doorCooldown||0)<=0){
      f.vx=0;plan.queued=true;game.queueDoorTransfer(f,trip.destination,trip.upper);
    }
    return true;
  }
  if(changeLevel(game,f,plan,trip.upper))return true;
  if(!['idle','run'].includes(f.state)||f.y>5)return true;
  const point=meetingPoint(game,trip,plan.slot);
  if(!walkTo(f,point)){plan.arrived=false;return true;}
  if(f.state==='run')return true;
  f.vx*=Math.exp(-dt*12);plan.arrived=Math.abs(f.vx)<35;
  if(!plan.arrived||trip.people.some(p=>p.location!==trip.destination||!p.travelPlan?.arrived))return true;
  trip.active=false;
  for(const p of trip.people){p.travelPlan=null;p.returnDecision=between(p,18,32);p.tripDecision=between(p,18,30);}
  if(trip.people.length===2){
    const [a,b]=trip.people;
    if(trip.kind==='duel'){
      say(game,a,'Ну, давай!');beginAggression(game,a,b,true);
    }else{
      // Actual conversation and relationship machinery takes over; it can
      // still turn into an argument, friendship or interruption by a fight.
      commandSocial(game,a,b,'chat');
    }
  }
  return true;
}
