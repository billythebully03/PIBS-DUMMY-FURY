// @ts-nocheck
// One source of truth for Lucille and Chester's guitar. The same artwork is
// used by the original fighters, loose props, menu previews and new holders.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
/* Lucille: a long tapered baseball bat, rounded at the barrel, with a
   narrower wrapped grip and barbed wire. Three world pixels per sprite cell. */
export const BAT_LENGTH=108,BAT_HEIGHT=33;
let batSprite=null;
export function getBatSprite(){
  if(batSprite)return batSprite;
  if(typeof document==='undefined')return null;
  const W=36,H=11,C=5,c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d');
  const O='#1a0e08',WD='#8c5a2b',WH='#b8803f',WS='#5c3a1b',TP='#25252a',TPh='#4a4a52',WR='#cfd5df',WRs='#737a88',BL='#7a0e14';
  for(let x=0;x<W;x++){
    // Rounded knob, narrow handle, gradually widening barrel and round tip.
    const h=x===0?1:x<3?2:x<12?1:x<18?2:x<33?3:x===33?3:x===34?2:1;
    const top=C-h,bot=C+h;
    g.fillStyle=O;g.fillRect(x,top,1,bot-top+1);
    for(let y=top+1;y<bot;y++){
      g.fillStyle=x<11?(y===top+1?TPh:TP):(y===top+1?WH:y===bot-1?WS:WD);
      g.fillRect(x,y,1,1);
    }
  }
  // Wire wraps follow the widened portion rather than covering the handle.
  for(const x of [19,23,27,31]){
    for(let y=C-2;y<=C+2;y++){
      g.fillStyle=(y+x)%2?WR:WRs;g.fillRect(x,y,1,1);
    }
    g.fillStyle=WR;g.fillRect(x-1,C-4,1,1);g.fillRect(x+1,C+4,1,1);
  }
  g.fillStyle=BL;for(const [x,y] of [[20,4],[22,6],[25,5],[28,3],[30,6],[33,5]])g.fillRect(x,y,1,1);
  batSprite=c;return c;
}
// The neck remains in the hands. The red body flexes at two constrained
// joints, and chips and branching cracks accumulate without breaking away.
export function drawGuitarShape(g,damage=0,flex=0){
  damage=clamp(damage,0,1);flex=clamp(flex,-.25,.32);
  const px=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h);};
  g.save();g.scale(3,3);
  px(0,-2,4,4,'#8d633e');px(0,-3,3,1,'#d1ad77');px(0,2,3,1,'#c19a6a');
  for(let x=0;x<4;x+=2){px(x,-3,1,1,'#dad6c7');px(x,2,1,1,'#dad6c7');}
  px(3,-2,18,4,'#18171b');px(3,-2,18,1,'#504747');
  for(let x=5;x<21;x+=2)px(x,-2,1,4,'#a4a2a0');
  g.translate(20,0);g.rotate(clamp(flex+damage*.06,-.24,.28));
  px(0,-2,5,4,'#560611');
  px(1,-7,4,3,'#730713');px(2,-8,3,2,'#bd1325');px(3,-6,2,2,'#e13a40');
  px(2,4,4,3,'#730713');px(3,5,3,3,'#a50c1c');
  px(5,-5,6,10,'#6a0712');px(5,-6,5,12,'#a80c1f');px(7,-7,3,14,'#c71b2d');
  px(5,-2,3,4,'#d3d0ca');px(7,-4,3,8,'#e3e1dc');px(7,-2,1,4,'#4b4c4c');
  if(damage>.2){px(3,-1,1,2,'#38020a');px(4,0,1,1,'#ef7370');}
  g.save();g.translate(9,0);g.rotate(clamp(flex*.65+damage*.13,-.2,.25));
  const chip=damage>.72?2:damage>.42?1:0;
  px(-1,-5,8,10,'#6a0712');px(-1,-6,6,12,'#a80c1f');
  px(-1,-7,5,14,'#c71b2d');px(4,-5+chip,3,10-chip*2,'#ad1021');
  px(6,-3+chip,2,6-chip*2,'#780818');
  px(-1,-4,3,8,'#e3e1dc');px(0,-3,4,7,'#f0eee9');px(3,-1,2,3,'#e3e1dc');
  px(0,-2,1,4,'#4b4c4c');px(2,-2,1,4,'#4b4c4c');
  px(4,3,2,1,'#c3c5c4');px(5,2,1,1,'#f5eee5');
  // Cracks grow visibly across the red lacquer, not just at the neck.
  if(damage>.2){px(3,-6,1,2,'#38020a');px(4,-5,1,2,'#38020a');}
  if(damage>.48){px(4,-3,1,3,'#190c0c');px(5,-1,1,2,'#190c0c');px(4,1,1,2,'#190c0c');px(5,2,1,2,'#e57b6a');}
  if(damage>.75){px(1,4,3,1,'#190c0c');px(2,5,1,2,'#190c0c');px(3,5,2,1,'#ffd8bb');px(5,-4,2,1,'#411016');}
  g.restore();g.restore();
}

// Small found weapons use the same hard-edged, restrained palette as the
// fighters and larger props. Their silhouettes follow the supplied chef's
// knife and compact semiautomatic pistol, rather than generic icons.
function drawKnife(g,p){
  const px=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h);};
  g.save();g.scale(p.w/25,p.h/10);g.translate(-12.5,-5);
  // Black, slightly curved handle with three steel rivets and a full tang.
  px(0,4,9,4,'#18191b');px(1,3,7,5,'#222426');px(1,4,7,3,'#35373a');
  px(2,4,1,1,'#b6b9b5');px(4,5,1,1,'#c5c7c1');px(6,4,1,1,'#b6b9b5');
  px(1,7,6,1,'#0c1012');px(8,3,2,5,'#292e31');px(8,3,1,4,'#a3aaa8');
  // Broad chef's blade: dark outline, satin face and a sharpened stepped edge.
  for(let x=10;x<25;x++){
    const top=x<21?2:2+Math.floor((x-20)/2);
    const bottom=x<13?8:x<18?7:x<22?6:x<24?5:4;
    if(bottom<top)continue;
    px(x,top,1,bottom-top+1,'#293036');
    if(bottom-top>1){px(x,top+1,1,bottom-top-1,'#b2b8b6');px(x,top+1,1,1,'#e2e2d6');}
    if(bottom-top>2)px(x,bottom-1,1,1,'#d4d6cf');
  }
  px(10,3,8,1,'#ebebe1');px(10,6,7,1,'#8d9696');
  g.restore();
}
function drawPistol(g,p){
  const px=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h);};
  g.save();g.scale(p.w/24,p.h/16);g.translate(-12,-8);
  // The barrel and frame stay with the hand. The separate slide cycles
  // backwards after firing, then returns under its own spring.
  px(19,4,5,2,'#22282a');
  g.save();g.translate(-2.5*clamp(p.slide||0,0,1),0);
  px(5,1,3,2,'#121519');px(20,1,2,2,'#121519');
  px(3,2,20,6,'#14171b');px(4,2,19,1,'#5d6365');
  px(4,3,18,3,'#43494c');px(4,6,18,1,'#2a3034');px(22,3,1,4,'#202428');
  px(11,3,5,2,'#272d30');px(12,3,4,1,'#6a6d6a');
  for(const x of [5,6,7,8])px(x,3,1,3,x%2?'#282d30':'#697071');
  g.restore();
  // Frame and squared trigger guard; the opening remains transparent-dark.
  px(3,7,13,2,'#181c20');px(4,7,10,1,'#51585a');
  px(10,8,5,1,'#282e31');px(14,9,1,3,'#1a1e21');
  px(10,11,5,1,'#24292c');px(10,9,1,2,'#282d30');px(12,9,1,2,'#3e4446');
  // Angled stippled grip and a flush magazine base, matching the reference.
  px(4,8,5,2,'#1a1e21');px(3,10,6,2,'#22272b');px(2,12,6,3,'#1b2023');
  px(3,10,4,4,'#3b4142');px(3,14,5,1,'#363c3d');px(2,15,6,1,'#101417');
  for(const [x,y] of [[4,10],[6,10],[3,12],[5,12],[7,12],[4,13],[6,14]])px(x,y,1,1,'#59605e');
  px(7,8,2,1,'#707673');
  g.restore();
}

// Called in a prop's local coordinates. A held prop is placed so that these
// exact handle origins coincide with the original fighters' animated grip.
export function drawWeaponProp(g,p){
  g.save();
  if(p.holder&&p.weaponFlip<0)g.scale(1,-1);
  if(p.kind==='bat'){
    const image=getBatSprite();
    if(image)g.drawImage(image,-BAT_LENGTH/2,-BAT_HEIGHT/2,BAT_LENGTH,BAT_HEIGHT);
  }else if(p.kind==='guitar'){
    g.translate(-48,0);drawGuitarShape(g,p.guitarDamage||0,p.guitarFlex||0);
  }else if(p.kind==='knife')drawKnife(g,p);
  else if(p.kind==='pistol')drawPistol(g,p);
  g.restore();
}
