// @ts-nocheck
// Перенесённый из прототипа порт писался на нативном JS — см. engine.ts.
// Сцена из прототипа dummy_fury_prototype_v18 (initScene): тёмно-серый фон
// #202020, на нём справа стол с падающим на него радио и танцующий NPC.
// Порт почти дословный. Отличия только там, где прототип был ограничен
// встроенными ассетами:
//  * вместо трёх облегчённых скинов — все скины игры (спрайты движка,
//    MENU_SKIN_SPRITES), головы — из /faces;
//  * у Хоумлендера вместо статичной формы — настоящая физика плаща из
//    движка (верлет-цепь из 7 сегментов с проекцией на спину и полом);
//  * радио/стол — локальные PNG (public/menu), как в прототипе.
// Никакого кода из старого меню; единственная перенесённая логика —
// загрузочный экран, и он живёт в MainMenu.tsx.
import { MENU_SKIN_SPRITES } from './engine';

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const lerp=(a,b,t)=>a+(b-a)*t;
const rad=v=>v*Math.PI/180;
const ease=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};

// Портреты из public/faces (те же cut-out'ы, что у движка).
const HEAD_URL={
  jane:'/faces/patrick.png', negan:'/faces/negan.png', homelander:'/faces/homelander.png',
  walt:'/faces/walt.png', saul:'/faces/saul.png', chester:'/faces/chester.png',
  tubtrooper:'/faces/stormtrooper.png', hector:'/faces/hector.png'
};

const NOTE_COLORS=['#e7a0a0','#a8c4df','#a6d3b0','#d3b0dc','#e6c789'];
const CAPE_N=7;

// Флаговый плащ Хоумлендера: 7-сегментная верлет-цепь, почти до щиколоток.
// Алгоритм один в один с engine.ts (updateCape): инерция, проекция «назад от
// спины», жёсткое дно в пол; ускорения от толчков не считаем — NPC танцует на месте.
class MenuCape {
  constructor(){ this.pts=[]; this.seed=Math.random()*10; }
  update(R, scale, groundY, time, dt, vx) {
    const n=R.neck, pel=R.pel, sh=R.sh, dir=R.dir;
    let ux=pel.x-n.x, uy=pel.y-n.y; const L=Math.hypot(ux,uy)||1; ux/=L; uy/=L;
    const bx=-dir*uy, by=dir*ux;
    const anchor={x:sh.x-dir*5*scale, y:sh.y+1*scale};
    const seg=19*scale, N=CAPE_N;
    const bad=this.pts.some(q=>!Number.isFinite(q.x)||!Number.isFinite(q.y));
    if(this.pts.length!==N||bad) {
      this.pts=[];
      for(let i=0;i<N;i++){
        const d=(i+1)*seg, back=(3+(i+1)*2.1)*scale;
        const x=anchor.x+ux*d+bx*back;
        const y=Math.min(groundY-2, anchor.y+uy*d+by*back);
        this.pts.push({x,y,px:x,py:y});
      }
    }
    const dt2=dt*dt, T=time, spd=Math.abs(vx);
    const fastK=clamp(spd/(520*scale),0,1);
    const grav=lerp(1180,380,fastK)*scale;
    for(let i=0;i<N;i++){
      const q=this.pts[i], fk=(i+1)/N;
      const vx2=(q.x-q.px)*.945, vy2=(q.y-q.py)*.945;
      q.px=q.x; q.py=q.y;
      const wave=(Math.sin(T*5.1-i*.85+this.seed)*.7+Math.sin(T*9.6-i*1.35)*.3)*(1+fastK*1.2);
      const dragX=-vx*(1.4+fk*1.9);
      q.x+=vx2+(dragX+bx*(180+wave*190)*fk*scale)*dt2;
      q.y+=vy2+(grav+by*(140+wave*190)*fk*scale)*dt2;
    }
    for(let it=0;it<5;it++){
      for(let i=0;i<N;i++){
        const q=this.pts[i], pp=i?this.pts[i-1]:anchor;
        const dx=q.x-pp.x, dy=q.y-pp.y, d=Math.hypot(dx,dy)||1e-4, df=(d-seg)/d;
        if(i===0){q.x-=dx*df;q.y-=dy*df;}
        else{q.x-=dx*df*.5;q.y-=dy*df*.5;pp.x+=dx*df*.5;pp.y+=dy*df*.5;}
      }
      for(let i=0;i<N;i++){
        const q=this.pts[i];
        const rx=q.x-anchor.x, ry=q.y-anchor.y;
        const backProj=rx*bx+ry*by, minBack=(3+i*2.1)*scale;
        if(backProj<minBack){const push=minBack-backProj; q.x+=bx*push; q.y+=by*push;}
      }
      for(let i=0;i<N;i++){
        const q=this.pts[i];
        if(q.y>groundY-2){q.y=groundY-2; q.px+=(q.x-q.px)*.3;}
      }
    }
    this.anchor=anchor;
  }
  draw(ctx, scale) {
    const anchor=this.anchor||null; if(!anchor)return;
    const pts=[anchor, ...this.pts];
    const TEX=MenuCape.TEX;
    ctx.save(); ctx.imageSmoothingEnabled=false;
    for(let i=0;i<CAPE_N;i++){
      const a=pts[i], b=pts[i+1], dx=b.x-a.x, dy=b.y-a.y, len=Math.hypot(dx,dy), w=(20+i*2.7)*scale;
      ctx.save(); ctx.translate(a.x,a.y); ctx.rotate(Math.atan2(dy,dx)-Math.PI/2);
      ctx.drawImage(TEX,0,i*7,15,7,-w*.16,-(i===0?1:2.6)*scale,w,len+(i===6?1:2.6)*scale+(i===0?1:2.6)*scale);
      ctx.restore();
    }
    ctx.restore();
  }
}
// Пиксельная текстура плаща-флага (из прототипа).
MenuCape.TEX=(()=>{
  const c=document.createElement('canvas');c.width=15;c.height=49;const q=c.getContext('2d');
  const O='#0B1018',RD='#B81D26',RDh='#D42934',WH='#EDE9DE',WHh='#F7F4EC',BL='#1E3354',BLh='#2A456F',BLs='#14233B',GD='#D9B13B',GDh='#F5D76E';
  q.fillStyle=O;q.fillRect(0,0,15,49);
  for(let y=2;y<48;y++)for(let x=1;x<=13;x++){const s=Math.floor((x-1)/2);q.fillStyle=s%2===0?(x%2===1?RDh:RD):(x%2===1?WHh:WH);q.fillRect(x,y,1,1);}
  for(const y of [14,28,40]){q.fillStyle='rgba(8,12,20,.16)';q.fillRect(1,y,13,2);}
  q.fillStyle='#101B2E';q.fillRect(5,2,9,19);q.fillStyle=BL;q.fillRect(6,2,8,18);q.fillStyle=BLh;q.fillRect(6,2,2,18);q.fillStyle=BLs;q.fillRect(13,2,1,18);
  q.fillStyle='#F6F4EC';for(let row=0;row<8;row++){for(let col=0;col<3;col++){const x=7+col*2+(row%2),y=3+row*2;if(x<=12&&y<=18)q.fillRect(x,y,1,1);}}
  q.fillStyle=O;q.fillRect(0,0,15,1);q.fillStyle=GD;q.fillRect(1,1,13,1);q.fillStyle=GDh;q.fillRect(3,1,5,1);return c;
})();

export type PrototypeSceneHandle = { destroy: () => void };

export function createPrototypeScene(canvas: HTMLCanvasElement, { skin = 'jane' }: { skin?: string } = {}): PrototypeSceneHandle {
  const g = canvas.getContext('2d');
  const S = MENU_SKIN_SPRITES?.[skin] || MENU_SKIN_SPRITES?.jane;
  const headURL = HEAD_URL[skin as keyof typeof HEAD_URL] || HEAD_URL.jane;
  const tableImg = new Image(); tableImg.src = '/menu/table.png';
  const radioImg = new Image(); radioImg.src = '/menu/radio.png';
  const headImage = new Image(); headImage.src = headURL;

  // Original social-dance keyframes from engine.ts / social.ts.
  const TORSO_L=62,THIGH=51,SHIN=49,UA=35.5,FA=31,NECKH=20,ANK=7.5;
  const LEG_S=(THIGH+SHIN)/90;
  const HOME={H:82,tl:2,hd:1,px:0,a1:20,e1:44,a2:12,e2:42,f1x:19,f1h:0,fa1:0,f2x:-19,f2h:0,fa2:0};
  const DANCE_RATE=1.18,DANCE_DURATION=2.8;
  const FRAMES=[
    [0,HOME],
    [.20,{H:77,tl:-11,hd:-5,px:-4,a1:44,e1:52,a2:7,e2:55,f1x:17,f1h:0,f2x:-27,f2h:0}],
    [.46,{H:83,tl:6,hd:4,px:3,a1:72,e1:32,a2:31,e2:56,f1x:38,f1h:17,f2x:-24,f2h:0}],
    [.72,{H:76,tl:17,hd:8,px:7,a1:88,e1:24,a2:44,e2:42,f1x:40,f1h:0,f2x:-24,f2h:0}],
    [1.02,{H:81,tl:8,hd:2,px:3,a1:54,e1:66,a2:15,e2:64,f1x:34,f1h:0,f2x:6,f2h:14}],
    [1.34,{H:77,tl:-14,hd:-8,px:-6,a1:30,e1:65,a2:70,e2:35,f1x:6,f1h:0,f2x:-31,f2h:0}],
    [1.64,{H:83,tl:-4,hd:-3,px:0,a1:17,e1:48,a2:96,e2:25,f1x:25,f1h:14,f2x:-30,f2h:0}],
    [1.95,{H:75,tl:14,hd:7,px:6,a1:72,e1:40,a2:42,e2:50,f1x:39,f1h:0,f2x:-23,f2h:0}],
    [2.27,{H:82,tl:-7,hd:-4,px:0,a1:38,e1:55,a2:57,e2:38,f1x:18,f1h:0,f2x:4,f2h:12}],
    [2.56,{H:79,tl:4,hd:1,px:0,a1:31,e1:42,a2:20,e2:45,f1x:25,f1h:0,f2x:-21,f2h:0}],
    [DANCE_DURATION,HOME]
  ];
  function poseAt(time) {
    const u=(time*DANCE_RATE)%DANCE_DURATION;
    for(let i=1;i<FRAMES.length;i++) if(u<=FRAMES[i][0]) {
      const [ta,a]=FRAMES[i-1],[tb,b]=FRAMES[i],k=ease((u-ta)/(tb-ta)),out={};
      for(const key of Object.keys(HOME)) out[key]=lerp(a[key]??HOME[key],b[key]??HOME[key],k);
      return out;
    }
    return HOME;
  }
  function armFK(J,side,a,e) {
    a=rad(a); const b=a+rad(e);
    const elbow={x:J.sh.x+Math.sin(a)*UA,y:J.sh.y+Math.cos(a)*UA};
    J['e'+side]=elbow;
    J['w'+side]={x:elbow.x+Math.sin(b)*FA,y:elbow.y+Math.cos(b)*FA};
  }
  function legIK(J,side,fx,fh) {
    let dx=fx*LEG_S-J.pel.x,dy=-(ANK+fh*LEG_S)-J.pel.y,L=Math.hypot(dx,dy);
    const maxL=(THIGH+SHIN)*.998,minL=Math.abs(THIGH-SHIN)+3;
    if(L>maxL){dx*=maxL/L;dy*=maxL/L;L=maxL;}
    if(L<minL){if(L<.001){dx=1;dy=0;L=1;}dx*=minL/L;dy*=minL/L;L=minL;}
    const cosA=(THIGH*THIGH+L*L-SHIN*SHIN)/(2*THIGH*L);
    const A=Math.acos(clamp(cosA,-1,1)),base=Math.atan2(dy,dx),ang=base-A;
    J['k'+side]={x:J.pel.x+Math.cos(ang)*THIGH,y:J.pel.y+Math.sin(ang)*THIGH};
    J['a'+side]={x:J.pel.x+dx,y:J.pel.y+dy};
  }
  const JOINT_NAMES=['pel','neck','sh','head','eN','wN','eF','wF','kN','aN','kF','aF'];
  const JOINT_RADIUS={head:13,pel:8.5,wN:6,wF:6,kN:6.5,kF:6.5,aN:7.5,aF:7.5,eN:4.5,eF:4.5,neck:3.5};
  function computeRig(pose,anchorX,baseY,scale,dir=-1) {
    const J={};
    J.pel={x:pose.px*LEG_S,y:-pose.H*LEG_S};
    const tl=rad(pose.tl);
    J.neck={x:J.pel.x+Math.sin(tl)*TORSO_L,y:J.pel.y-Math.cos(tl)*TORSO_L};
    J.sh={x:lerp(J.pel.x,J.neck.x,.93),y:lerp(J.pel.y,J.neck.y,.93)};
    const hd=rad(pose.hd);
    J.head={x:J.neck.x+Math.sin(hd)*NECKH,y:J.neck.y-Math.cos(hd)*NECKH};
    armFK(J,'N',pose.a1,pose.e1); armFK(J,'F',pose.a2,pose.e2);
    legIK(J,'N',pose.f1x,pose.f1h); legIK(J,'F',pose.f2x,pose.f2h);
    let low=0;
    for(const key in JOINT_RADIUS) low=Math.max(low,J[key].y+JOINT_RADIUS[key]);
    const R={dir};
    for(const key of JOINT_NAMES) R[key]={x:anchorX+J[key].x*dir*scale,y:baseY+(J[key].y-low)*scale};
    R.fdN={x:Math.cos(rad(pose.fa1))*dir,y:Math.sin(rad(pose.fa1))};
    R.fdF={x:Math.cos(rad(pose.fa2))*dir,y:Math.sin(rad(pose.fa2))};
    return R;
  }
  function pointBetween(a,b,t){return{x:lerp(a.x,b.x,t),y:lerp(a.y,b.y,t)};}
  function drawSkinSegment(ctx,sprite,a,b,w,padA,padB,flip) {
    if(!sprite||!a||!b)return;
    const dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy);
    if(len<.5)return;
    ctx.save();ctx.imageSmoothingEnabled=false;ctx.translate(a.x,a.y);
    ctx.rotate(Math.atan2(dy,dx)-Math.PI/2);if(flip)ctx.scale(-1,1);
    ctx.drawImage(sprite,-w/2,-padA,w,len+padA+padB);ctx.restore();
  }
  function drawSkinBoot(ctx,sprite,ankle,footDir,dir,scale) {
    const toe={x:ankle.x+footDir.x*19*scale,y:ankle.y+footDir.y*19*scale};
    ctx.save();ctx.imageSmoothingEnabled=false;ctx.translate(ankle.x,ankle.y);
    ctx.rotate(Math.atan2(toe.y-ankle.y,toe.x-ankle.x)-Math.PI);
    if(dir===1)ctx.scale(1,-1);
    ctx.drawImage(sprite,-29*scale*.72,-18*scale*.45,29*scale,18*scale);ctx.restore();
  }
  function drawPixelArm(ctx,R,far,Sc,scale) {
    const side=far?'F':'N',elbow=R['e'+side],wrist=R['w'+side];
    drawSkinSegment(ctx,far?Sc.uArmB:Sc.uArmF,R.sh,elbow,(far?18:19)*scale,4*scale,4*scale,R.dir===1);
    drawSkinSegment(ctx,far?Sc.lArmB:Sc.lArmF,elbow,wrist,18*scale,3*scale,5*scale,R.dir===1);
  }
  function drawPixelLeg(ctx,R,far,Sc,scale) {
    const side=far?'F':'N',knee=R['k'+side],ankle=R['a'+side],foot=R[far?'fdF':'fdN'];
    drawSkinSegment(ctx,far?Sc.thighB:Sc.thighF,R.pel,knee,(far?20:21)*scale,5*scale,5*scale,R.dir===1);
    drawSkinSegment(ctx,far?Sc.shinB:Sc.shinF,knee,ankle,18*scale,4*scale,4*scale,R.dir===1);
    drawSkinBoot(ctx,far?Sc.bootB:Sc.bootF,ankle,foot,R.dir,scale);
  }
  function drawPixelBand(ctx,a,b,t,halfWidth,thickness,color,edge,scale) {
    const dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy)||1,nx=-dy/len,ny=dx/len;
    const cx=a.x+dx*t,cy=a.y+dy*t;
    ctx.save();ctx.lineCap='butt';ctx.lineJoin='miter';
    ctx.strokeStyle=edge||'rgba(0,0,0,.75)';ctx.lineWidth=(thickness+2)*scale;
    ctx.beginPath();ctx.moveTo(cx-nx*halfWidth*scale,cy-ny*halfWidth*scale);ctx.lineTo(cx+nx*halfWidth*scale,cy+ny*halfWidth*scale);ctx.stroke();
    ctx.strokeStyle=color;ctx.lineWidth=thickness*scale;
    ctx.beginPath();ctx.moveTo(cx-nx*halfWidth*scale,cy-ny*halfWidth*scale);ctx.lineTo(cx+nx*halfWidth*scale,cy+ny*halfWidth*scale);ctx.stroke();ctx.restore();
  }
  function drawPixelStitch(ctx,a,b,t0,t1,offset,color,step,scale) {
    const dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy)||1,nx=-dy/len,ny=dx/len;
    ctx.fillStyle=color;
    for(let t=t0;t<=t1;t+=step){const x=a.x+dx*t+nx*offset*scale,y=a.y+dy*t+ny*offset*scale;ctx.fillRect(Math.round(x),Math.round(y),2*scale,1*scale);}
  }
  function drawOutfitDetails(ctx,R,sk,scale,mode='all') {
    const n=R.neck,p=R.pel,dir=R.dir;
    let ux=p.x-n.x,uy=p.y-n.y;const len=Math.hypot(ux,uy)||1;ux/=len;uy/=len;
    const unitScale=len/54;
    if(mode!=='arms') {
      ctx.save();ctx.transform(dir*uy,-dir*ux,ux*unitScale,uy*unitScale,n.x,n.y);
      const px=(x,y,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(x,y,w,h);};
      const line=(x1,y1,x2,y2,c,w=1)=>{ctx.strokeStyle=c;ctx.lineWidth=w;ctx.lineCap='butt';ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();};
      if(sk==='jane'){
        px(-3,-1,6,8,'#DCE5EF');px(-1,0,2,7,'#F3F5F7');line(-5,2,-10,14,'#858B96',1.5);line(5,2,10,14,'#858B96',1.5);
        line(-10,14,-7,29,'#25282E',2);line(10,14,7,29,'#25282E',2);line(-3,8,-2,42,'#202329',2);line(3,8,2,42,'#202329',2);
        for(let y=14;y<42;y+=6)px(-.5,y,1,1,'#D4D8DE');for(const x of [-12,-8,8,12])for(let y=16;y<48;y+=7)px(x,y,1,3,'#858B96');
        px(-10,17,3,1,'#AEB5C0');px(7,17,3,1,'#AEB5C0');line(-12,31,-8,31,'#9DA4AE',1);line(8,31,12,31,'#9DA4AE',1);
      } else if(sk==='homelander') {
        line(-4,3,-4,42,'#A91B2B',1.5);line(4,3,4,42,'#A91B2B',1.5);
        for(let y=10;y<42;y+=4){line(-10,y,-6,y+1,'#49658A',.8);line(6,y+1,10,y,'#172941',.8);}
        px(-2,9,4,2,'#D7B23F');px(-1,8,2,4,'#F2D46B');line(-12,44,12,44,'#9A741E',3);line(-12,43,12,43,'#F0D36A',1);
        px(-2,41,4,5,'#D7B23F');px(-1,42,2,2,'#FFF0A0');line(-10,49,-7,52,'#D6B34C',1);line(10,49,7,52,'#D6B34C',1);
      } else if(sk==='walt') {
        px(-4,-1,8,6,'#D2D8C4');line(-4,0,-1,6,'#F0EEDC',1);line(4,0,1,6,'#F0EEDC',1);line(0,4,0,43,'#3F5630',1.5);
        for(let y=10;y<42;y+=6)px(-.5,y,1,1,'#E4E6D5');
        for(const x of [-8,4]){ctx.strokeStyle='#3E542F';ctx.lineWidth=1;ctx.strokeRect(x,13,4,7);line(x,13,x+4,13,'#9EB17F',1);px(x+2,16,1,1,'#D7DEC5');}
        line(-11,8,-8,13,'#91A878',1);line(11,8,8,13,'#455D35',1);for(let y=25;y<43;y+=5){line(-11,y,-8,y+1,'#536D3D',.7);line(8,y+1,11,y,'#40542E',.7);}
      }
      ctx.restore();
    }
    for(const side of ['F','N']) {
      const el=R['e'+side],wr=R['w'+side],sh=R.sh;
      if(sk==='jane'){
        drawPixelBand(ctx,el,wr,.84,7,3,'#DCE5EF','#202329',scale);drawPixelBand(ctx,sh,el,.16,7,2,'#737A85','#202329',scale);
        drawPixelStitch(ctx,sh,el,.22,.8,5,'#858C97',6,scale);
      } else if(sk==='homelander') {
        drawPixelBand(ctx,sh,el,.12,9,5,'#D6B13F','#101722',scale);drawPixelBand(ctx,el,wr,.18,8,4,'#B51C28','#5C1018',scale);
        drawPixelBand(ctx,el,wr,.27,8,2,'#E4B74B','#5C1018',scale);
      } else if(sk==='walt') {
        drawPixelBand(ctx,el,wr,.22,8,4,'#8DA66C','#35452B',scale);drawPixelBand(ctx,el,wr,.28,7,2,'#C0D09D','#35452B',scale);
        drawPixelStitch(ctx,sh,el,.18,.78,5,'#91A979',7,scale);
      }
    }
    if(mode!=='arms') for(const side of ['F','N']) {
      const hip=R.pel,knee=R['k'+side],ankle=R['a'+side];
      if(sk==='jane'){
        drawPixelStitch(ctx,hip,knee,.18,.85,7,'#777E89',5,scale);drawPixelStitch(ctx,knee,ankle,.18,.82,5,'#777E89',5,scale);
      } else if(sk==='walt') {
        drawPixelBand(ctx,knee,ankle,.13,7,3,'#777C83','#34383D',scale);drawPixelBand(ctx,knee,ankle,.2,6,1,'#B8BBC0','#34383D',scale);
      } else if(sk==='homelander') {
        drawPixelBand(ctx,knee,ankle,.15,7,3,'#B81D26','#4A1017',scale);drawPixelBand(ctx,knee,ankle,.22,7,1,'#E1B94D','#4A1017',scale);
      }
    }
  }

  let width=0,height=0,dpr=1;
  const state={
    time:0,
    table:{x:0,baseY:0,topY:0,w:0,h:0,scale:1},
    radio:{x:0,y:0,w:0,h:0,vy:0,angle:-.04,settled:false,noteTimer:.18,notes:[]},
    person:{x:0,baseY:0,scale:1,prevX:0,vx:0}
  };
  const cape=new MenuCape();

  function resize() {
    // Меню живёт в фиксированном 1710×1112 боксе (menu-box) и масштабируется
    // transform'ом; сцена всегда рисуется под размер холста, не окна.
    width=canvas.clientWidth||1710; height=canvas.clientHeight||1112;
    dpr=.25;
    canvas.width=Math.max(1,Math.round(width*dpr));
    canvas.height=Math.max(1,Math.round(height*dpr));
    g.setTransform(dpr,0,0,dpr,0,0);
    g.imageSmoothingEnabled=false;
    const propScale=clamp(height/710,.84,1.16);
    const t=state.table;
    t.scale=propScale;
    t.w=(tableImg.naturalWidth||276)*propScale;
    t.h=(tableImg.naturalHeight||156)*propScale;
    t.x=width*.65;
    t.baseY=height*.88;
    t.topY=t.baseY-t.h;
    const r=state.radio;
    r.w=(radioImg.naturalWidth||188)*propScale*.98;
    r.h=(radioImg.naturalHeight||116)*propScale*.98;
    // Original scene placement: table and radio at 65% width, NPC at 85% width.
    r.x=t.x+5*propScale;
    state.person.x=width*.85;
    state.person.baseY=t.baseY;
    state.person.scale=clamp(height/340,1.7,2.42);
    // Starts above the tabletop and falls onto it, rather than clipping into it.
    r.y=t.topY-r.h/2-76*propScale;
    r.vy=0; r.angle=-.04; r.settled=false; r.noteTimer=.18; r.notes=[];
  }

  function drawCharacter(now) {
    const scale=state.person.scale,pose=poseAt(now),R=computeRig(pose,state.person.x,state.person.baseY,scale,-1),sk=skin,Sc=S;
    g.imageSmoothingEnabled=false;
    // The layer order mirrors drawFighterBody / drawFighterHead / drawFighterFrontArm in engine.ts.
    drawPixelArm(g,R,true,Sc,scale);
    drawPixelLeg(g,R,true,Sc,scale);
    if(sk==='homelander'){
      cape.update(R,scale,state.person.baseY,state.time,Math.min(.033,Math.max(.001,dtGlobal)),state.person.vx);
      cape.draw(g,scale);
    }
    drawSkinSegment(g,Sc.neck,R.sh,R.head,14*scale,4*scale,8*scale,R.dir===1);
    const p1=pointBetween(R.sh,R.pel,.34),p2=pointBetween(R.sh,R.pel,.68);
    drawSkinSegment(g,Sc.chest,R.sh,p1,38*scale,6*scale,6*scale,R.dir===1);
    drawSkinSegment(g,Sc.abdomen,p1,p2,35*scale,4*scale,4*scale,R.dir===1);
    drawSkinSegment(g,Sc.pelvis,p2,R.pel,35*scale,4*scale,6*scale,R.dir===1);
    drawOutfitDetails(g,R,sk,scale);
    drawPixelLeg(g,R,false,Sc,scale);
    if(headImage&&headImage.complete&&headImage.naturalWidth) {
      const heightHead=52*scale,aspect=clamp(headImage.naturalWidth/Math.max(1,headImage.naturalHeight),.55,1.35),widthHead=heightHead*aspect;
      const angle=Math.atan2(R.head.y-R.neck.y,R.head.x-R.neck.x)+Math.PI/2;
      g.save();g.imageSmoothingEnabled=false;g.translate(R.head.x,R.head.y);g.rotate(angle);
      g.drawImage(headImage,-widthHead/2,-heightHead*.60-scale,widthHead,heightHead);g.restore();
    }
    drawPixelArm(g,R,false,Sc,scale);
    drawOutfitDetails(g,R,sk,scale,'arms');
  }

  function updateRadio(dt) {
    const r=state.radio,t=state.table;
    if(!r.settled) {
      r.vy+=980*dt;r.y+=r.vy*dt;r.angle*=Math.max(0,1-dt*1.35);
      const contactY=t.topY-r.h/2;
      if(r.y>=contactY) {
        r.y=contactY;
        if(r.vy>65)r.vy=-r.vy*.16;
        else {r.vy=0;r.settled=true;r.angle=0;}
        if(r.vy<18&&r.vy>-18){r.vy=0;r.settled=true;r.angle=0;}
      }
    }
    // Radio note timing, colors, lanes, lifetimes and rise speed follow radio.ts.
    if(r.settled) {
      r.noteTimer-=dt;
      if(r.noteTimer<=0) {
        r.noteTimer+=.22+Math.random()*.24;
        const lane=Math.floor(Math.random()*7)-3;
        r.notes.push({x:r.x+lane*8*t.scale,y:r.y-r.h*.43,age:0,life:1.4+Math.random()*.8,
          speed:31+Math.random()*17,color:NOTE_COLORS[Math.floor(Math.random()*NOTE_COLORS.length)],
          shape:Math.random()<.5?0:1,sway:Math.random()*6.28,seed:Math.floor(Math.random()*4096)});
      }
    }
    for(const n of r.notes){n.age+=dt;n.y-=n.speed*dt*t.scale;}
    r.notes=r.notes.filter(n=>n.age<n.life).slice(-120);
  }
  function drawRadioNotes(ctx,notes) {
    for(const n of notes) {
      const x=Math.round((n.x+Math.sin(n.age*2+n.sway)*4)/2)*2,y=Math.round(n.y/2)*2;
      const parts=n.shape===0?[[0,0,5,18],[-6,13,9,6],[3,0,8,5]]:[[0,0,5,18],[12,-3,5,18],[0,-3,17,5],[-6,13,9,6],[6,10,9,6]];
      const dissolve=Math.max(0,1-(n.life-n.age)/.24);ctx.fillStyle=n.color;
      for(const [px,py,w,h] of parts) {
        if(!dissolve){ctx.fillRect(x+px,y+py,w,h);continue;}
        for(let ax=0;ax<w;ax+=2)for(let by=0;by<h;by+=2) {
          const ix=Math.floor((px+ax)/2),iy=Math.floor((py+by)/2),parity=((ix+iy+(n.seed||0))&1);
          const rnd2=Math.sin(ix*37.17+iy*81.13+(n.seed||0))*43758.5453;
          const order=parity*.5+(rnd2-Math.floor(rnd2))*.5;
          if(order>=dissolve)ctx.fillRect(x+px+ax,y+py+by,Math.min(2,w-ax),Math.min(2,h-by));
        }
      }
    }
  }
  function drawScene(now) {
    g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,width,height);
    g.fillStyle='#202020';g.fillRect(0,0,width,height);g.imageSmoothingEnabled=false;
    const t=state.table,r=state.radio;
    if(tableImg.complete&&tableImg.naturalWidth)g.drawImage(tableImg,t.x-t.w/2,t.baseY-t.h,t.w,t.h);
    if(radioImg.complete&&radioImg.naturalWidth){g.save();g.translate(r.x,r.y);g.rotate(r.angle);g.drawImage(radioImg,-r.w/2,-r.h/2,r.w,r.h);g.restore();}
    drawRadioNotes(g,r.notes);
    drawCharacter(now);
  }

  let dtGlobal=.016;
  let raf=0, last=performance.now();
  function frame(ts) {
    raf=requestAnimationFrame(frame);
    const dt=Math.min(.033,Math.max(0,(ts-last)/1000));last=ts;dtGlobal=dt;state.time+=dt;
    // Танец: NPC качается на месте (амплитуда 10px), как menuScene —
    // скорость нужна плачу для задержки вбок.
    const px=width*.845+Math.sin(state.time*1.7)*10;
    state.person.prevX=state.person.x; state.person.x=px;
    state.person.vx=dt>0?(state.person.x-state.person.prevX)/dt:0;
    updateRadio(dt);drawScene(state.time);
  }

  window.addEventListener('resize',resize);
  resize();
  raf=requestAnimationFrame(frame);

  return {
    destroy() {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize',resize);
    }
  };
}
