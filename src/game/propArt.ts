// @ts-nocheck
// New objects are painted in the same crisp, limited-palette pixel style as
// the characters. They are code, not generated or remotely loaded pictures.
const px=(g,x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h);};

// The furniture sprites and the characters share small, dark-outlined pixels.
// These three items are built from the same sort of stepped silhouettes,
// layered materials and restrained highlights; no external image is needed.
function pixelLine(g,x0,y0,x1,y1,color,width=1){
  const n=Math.max(Math.abs(x1-x0),Math.abs(y1-y0))||1;
  for(let i=0;i<=n;i++)px(g,Math.round(x0+(x1-x0)*i/n),Math.round(y0+(y1-y0)*i/n),width,width,color);
}
function drawLeaf(g,x,y,dir,length,rise,tone,wind=0){
  const colors=[['#203627','#38633c','#6c9858'],['#1b3024','#31583a','#83a968'],['#243a28','#47734a','#9ab97b']][tone%3];
  for(let i=0;i<length;i++){
    const u=i/(length-1),cy=y+Math.round(rise*u);
    const radius=Math.max(0,Math.round(Math.sin(Math.PI*u)*2.7));
    // The tip moves a little more than the anchored end of each leaf.
    const xx=x+dir*i+wind*u;
    px(g,xx,cy-radius,1,radius*2+1,colors[0]);
    if(radius>0)px(g,xx,cy-radius+1,1,radius*2-1,colors[1]);
    if(radius>1&&i<length*.75)px(g,xx,cy-radius+1,1,1,colors[2]);
    if(i>1&&i<length-2)px(g,xx,cy,1,1,'#557c4a');
  }
}
function drawPlant(g,p){
  g.save();g.scale(p.w/41,p.h/56);g.translate(-20.5,-28);
  // Less than a world pixel of slow movement at the stems, slightly more at
  // the tips. The pot and physical body remain completely stationary.
  const t=p.windTime||0,wind=Math.sin(t*1.15+(p.id||0)*.61)*.5+Math.sin(t*.57)*.15;
  g.save();g.translate(wind*.35,0);
  const stem='#263b2b',shine='#5d8050';
  pixelLine(g,20,40,20,9,stem,2);pixelLine(g,20,35,9,29,stem,2);
  pixelLine(g,21,32,32,24,stem,2);pixelLine(g,20,26,8,19,stem,2);
  pixelLine(g,21,22,32,15,stem,2);pixelLine(g,20,16,14,8,stem,2);
  pixelLine(g,21,16,27,7,stem,2);pixelLine(g,21,37,21,12,shine);
  for(const [x,y,d,l,r,c] of [
    [20,14,-1,13,-6,1],[21,13,1,13,-7,2],
    [15,20,-1,13,-5,0],[25,20,1,13,-5,1],
    [15,25,-1,15,-2,2],[25,25,1,15,-1,0],
    [15,31,-1,13,1,1],[25,31,1,13,1,2],
    [20,20,-1,10,-9,0],[22,22,1,11,-9,2],
    [20,29,-1,10,-4,1],[21,29,1,11,-4,0]
  ])drawLeaf(g,x,y,d,l,r,c,wind*(.65+c*.18));
  if(p.flowers){
    for(const [x,y] of [[10,19],[30,17],[19,10],[31,28],[11,28]]){
      px(g,x-2+wind*.5,y,5,1,'#e9bbab');px(g,x-1+wind*.5,y-2,3,5,'#efb3b1');
      px(g,x-2+wind*.5,y-1,5,2,'#f5d3c5');px(g,x+wind*.5,y,1,1,'#dab45d');
    }
  }
  g.restore();
  // Thick rolled lip, soil and a tapered, warm terracotta pot.
  px(g,7,37,27,5,'#30231f');px(g,8,38,25,2,'#ac704b');px(g,10,39,21,2,'#594334');
  px(g,9,42,23,3,'#3b2723');px(g,10,43,21,8,'#80482f');px(g,11,51,19,3,'#493027');
  px(g,12,43,15,8,'#b36942');px(g,13,43,4,8,'#d38b58');px(g,27,43,3,8,'#633a2a');
  px(g,13,51,15,2,'#a65e3a');px(g,13,54,15,1,'#262125');
  px(g,11,39,3,1,'#d19a68');px(g,17,38,9,1,'#c78b5a');
  g.restore();
}
function drawTableLamp(g,p){
  g.save();g.scale(p.w/28,p.h/48);g.translate(-14,-24);
  // Solid base and a narrow, shaded brass stem with a visible switch.
  px(g,8,45,12,2,'#1e1c1f');px(g,5,43,18,2,'#302823');px(g,7,42,14,1,'#65513b');
  px(g,9,41,10,2,'#9b8059');px(g,10,41,7,1,'#d2b37a');px(g,6,45,16,1,'#766046');
  px(g,12,21,4,21,'#262126');px(g,13,22,2,19,'#a98d64');px(g,13,22,1,18,'#d4ba87');
  px(g,11,34,6,3,'#302723');px(g,12,34,3,1,'#9a7b4d');
  px(g,16,35,2,2,p.on?'#f4cb75':'#4c4032');
  // Staggered edges and vertical fabric bands give the shade real volume.
  px(g,11,2,6,2,'#211e20');px(g,12,1,4,1,'#ad9167');px(g,10,4,8,2,'#5d4b3b');
  const outline='#282326',dark=p.on?'#8b6747':'#66523f',mid=p.on?'#cba679':'#987b59',
    light=p.on?'#f0d2a0':'#c4a57d',edge=p.on?'#fff0be':'#d8b98a';
  for(let y=5;y<=21;y++){
    const inset=Math.max(3,9-Math.floor((y-5)*.42));
    px(g,inset-1,y,30-inset*2,1,outline);
    px(g,inset,y,28-inset*2,1,dark);
    px(g,inset+2,y,23-inset*2,1,mid);
    if(y<20){px(g,inset+3,y,2,1,light);px(g,11,y,2,1,light);px(g,18,y,1,1,'#796146');}
  }
  px(g,2,21,24,3,'#282326');px(g,3,21,22,1,edge);px(g,4,22,20,1,p.on?'#f9dba2':'#a68c66');
  px(g,7,5,14,1,'#b99a73');px(g,10,4,8,1,'#d3b38a');
  if(p.on){px(g,7,21,14,1,'#fff0bf');px(g,13,24,2,2,'#ffdc8a');}
  g.restore();
}
function drawBathBack(g,p){
  g.save();g.scale(p.w/116,p.h/50);g.translate(-58,-25);
  // Dark back rim, enamel lip and an inset water surface. The tap is part of
  // the back layer so the bather can sit naturally in front of it.
  px(g,7,13,102,5,'#27282b');px(g,5,14,106,3,'#44484a');
  px(g,8,13,100,2,'#949b98');px(g,10,14,96,2,'#d9ded2');
  px(g,11,16,94,3,'#566e73');
  if(p.waterLevel>.08){
    px(g,13,15,90,3,'#78aab2');px(g,17,15,80,1,'#b5d6d4');
    px(g,24,16,24,1,'#d4e8df');px(g,59,16,23,1,'#a1c9c9');
  }else px(g,14,15,88,2,'#b8c2b9');
  // Back and interior remain complete when nobody occupies the tub.
  px(g,7,18,102,13,'#777f7e');px(g,10,18,96,11,'#c5c9bd');
  px(g,13,19,90,8,'#e0e2d4');px(g,16,27,84,7,'#a9b2aa');
  // Chrome mixer, with a shaded spout pointing towards the water.
  px(g,94,11,8,3,'#282b2d');px(g,96,10,4,2,'#8f9894');
  px(g,97,4,4,7,'#353a3b');px(g,98,3,2,7,'#cbd1c7');
  px(g,99,2,9,3,'#363b3c');px(g,100,2,7,1,'#e2e5d7');
  px(g,106,4,3,5,'#353a3b');px(g,107,4,1,3,'#c7d0c7');
  px(g,90,10,6,2,'#303538');px(g,91,9,4,1,'#d6dad0');
  g.restore();
}


function drawMicrophone(g,p){
  g.save();g.scale(p.w/34,p.h/100);g.translate(-17,-50);
  // Heavy foot, an adjustable chrome shaft and a recognisable grille. The
  // dark outlines and 2-pixel highlights match the rest of the furniture.
  px(g,5,96,24,3,'#17191c');px(g,8,94,18,3,'#30343a');
  px(g,9,94,15,1,'#899197');px(g,5,99,24,1,'#101214');
  px(g,15,13,4,82,'#17191c');px(g,16,14,2,79,'#848b89');
  px(g,16,15,1,76,'#d2d1c1');px(g,15,51,4,5,'#303438');
  px(g,16,51,2,1,'#c3c7bd');px(g,13,11,8,4,'#24272b');
  px(g,10,3,14,1,'#1c1d21');px(g,8,4,18,8,'#191b1f');
  px(g,9,5,16,6,'#737b7b');px(g,10,5,13,1,'#c5c8bc');
  px(g,9,10,16,1,'#454d50');px(g,11,12,12,1,'#101315');
  for(let x=11;x<24;x+=3){px(g,x,6,1,4,'#333b3d');px(g,x+1,7,1,2,'#abb0a7');}
  g.restore();
}
function drawPan(g,p){
  g.save();g.scale(p.w/100,p.h/35);g.translate(-50,-17.5);
  // A long, riveted grip and the stepped oval lip, interior and thick bottom
  // of a cast-iron pan; it reads as a skillet even at the small menu scale.
  px(g,2,15,52,7,'#17181b');px(g,5,14,43,8,'#25262a');
  px(g,6,15,40,2,'#77736d');px(g,6,18,40,3,'#444441');
  px(g,7,20,39,1,'#292a2c');px(g,9,16,4,2,'#151719');
  px(g,43,15,11,6,'#8e918c');px(g,46,16,7,2,'#c2c2b5');
  px(g,51,10,42,2,'#1b1d20');px(g,48,12,48,3,'#1b1d20');
  px(g,47,15,50,9,'#1b1d20');px(g,49,24,46,3,'#1b1d20');px(g,53,27,38,2,'#1b1d20');
  px(g,51,13,42,2,'#a6aaa4');px(g,49,15,46,7,'#676e6d');
  px(g,51,16,42,5,'#3a4143');px(g,54,16,35,2,'#555c5b');
  px(g,56,17,24,1,'#858d88');px(g,50,22,44,3,'#4c5353');
  px(g,53,25,38,2,'#303638');px(g,54,26,31,1,'#737b76');
  px(g,52,19,2,2,'#c4c6b9');px(g,56,19,2,2,'#a8ada3');
  g.restore();
}
function drawDynamite(g,p){
  g.save();g.scale(p.w/48,p.h/42);g.translate(-24,-21);
  // Three individually shaded paper sticks, bound together with two bands.
  // The fuse belongs to the centre stick, not to the floating countdown.
  for(const [x,top,bottom,body,shine] of [[3,11,38,'#ac3029','#ed6250'],[17,8,39,'#c43b30','#f07859'],[31,11,38,'#9d2826','#df5547']]){
    px(g,x+2,top-2,10,2,'#302020');px(g,x,top,14,bottom-top,'#302020');
    px(g,x+1,top+1,12,bottom-top-2,body);px(g,x+2,top+2,4,bottom-top-5,shine);
    px(g,x+10,top+2,2,bottom-top-5,'#742321');px(g,x+2,bottom-3,10,2,'#60201f');
    px(g,x+3,top,8,2,'#eaa581');
  }
  px(g,3,20,42,5,'#2a2420');px(g,5,21,38,2,'#766446');
  px(g,4,31,40,4,'#292320');px(g,6,31,36,1,'#a28a64');
  px(g,22,5,3,4,'#33281e');px(g,24,3,4,3,'#80633d');px(g,27,1,3,3,'#b49a68');
  if(p.armed){
    const flicker=Math.sin((p.fuseAge||0)*32)>0?1:0;
    px(g,27,0,4,4,'#f18b32');px(g,28-flicker,-2,3,4,'#ffe28b');
  }
  g.restore();
}
export function drawProceduralProp(g,p){
  if(p.kind==='dynamite')return drawDynamite(g,p);
  if(p.kind==='lamp')return drawTableLamp(g,p);
  if(p.kind==='plant')return drawPlant(g,p);
  if(p.kind==='microphone')return drawMicrophone(g,p);
  if(p.kind==='pan')return drawPan(g,p);
  if(p.kind==='bath')return drawBathBack(g,p);
  const w=p.w,h=p.h;
  g.save();g.scale(w/100,h/100);g.translate(-50,-50);
  if(p.kind==='vase'){
    px(g,31,4,38,8,'#262027');px(g,35,11,30,11,'#754753');px(g,38,19,24,9,'#aa6870');
    px(g,27,26,46,9,'#35232b');px(g,22,34,56,36,'#35232b');px(g,26,30,48,43,'#a65c66');
    px(g,31,32,36,37,'#c48184');px(g,31,32,8,30,'#e4aaa2');px(g,62,34,10,34,'#7e4553');
    px(g,25,68,50,13,'#a65c66');px(g,29,79,42,12,'#76404c');px(g,34,90,32,6,'#30232a');
    px(g,28,49,44,4,'#e2a49c');px(g,35,54,4,4,'#f2c5ab');px(g,43,55,4,4,'#e8b5a9');px(g,51,54,4,4,'#f2c5ab');px(g,59,55,4,4,'#d79a91');
    px(g,32,5,36,4,'#dca0a0');px(g,39,6,20,3,'#52313a');
  }else if(p.kind==='extinguisher'){
    px(g,28,20,45,72,'#281f22');px(g,33,17,35,76,'#6f2025');px(g,33,24,31,61,'#b93432');
    px(g,37,25,9,57,'#df5b49');px(g,60,25,7,55,'#8b2527');px(g,34,48,31,19,'#eee1c5');
    px(g,39,52,21,3,'#a5322f');px(g,39,58,18,3,'#777368');px(g,39,63,13,2,'#777368');
    px(g,43,10,15,9,'#403a37');px(g,31,6,35,5,'#302d2c');px(g,35,3,26,3,'#b1a690');
    px(g,61,10,18,5,'#302d2c');px(g,75,12,5,24,'#302d2c');px(g,72,31,9,4,'#b4aaa0');
  }
  g.restore();
}

export function drawBathFront(g,p){
  if(p.kind!=='bath'||p.broken)return;
  g.save();g.translate(p.x,p.y);g.rotate(p.angle||0);g.scale(p.facing||1,1);
  g.scale(p.w/116,p.h/50);g.translate(-58,-25);
  // Feet are separate from the enamel shell, with a little reflected light.
  px(g,15,39,13,8,'#242529');px(g,17,40,9,5,'#626864');px(g,19,41,5,2,'#aeb3a8');
  px(g,88,39,13,8,'#242529');px(g,90,40,9,5,'#626864');px(g,92,41,5,2,'#aeb3a8');
  px(g,13,46,15,3,'#232428');px(g,88,46,15,3,'#232428');
  px(g,15,46,11,1,'#808881');px(g,90,46,11,1,'#808881');
  // Stepped curved sides and base, rather than one large rectangular block.
  px(g,4,17,108,13,'#25272b');px(g,6,29,104,5,'#25272b');
  px(g,8,34,100,4,'#25272b');px(g,11,38,94,3,'#25272b');
  px(g,15,41,86,3,'#25272b');px(g,20,44,76,1,'#25272b');
  px(g,7,19,102,10,'#acb4ad');px(g,8,29,100,5,'#acb4ad');
  px(g,10,34,96,4,'#acb4ad');px(g,13,38,90,3,'#acb4ad');
  px(g,17,41,82,2,'#8c9892');px(g,22,43,72,1,'#68736f');
  px(g,10,20,96,8,'#e3e4d8');px(g,11,28,94,5,'#d5dacf');
  px(g,13,33,90,4,'#c4cdc3');px(g,16,37,84,3,'#aab8ae');
  px(g,13,20,3,11,'#f7f4e7');px(g,17,20,1,14,'#f0f1e4');
  px(g,19,21,67,1,'#f1f1e4');px(g,89,21,8,12,'#bec9bf');
  px(g,18,36,63,1,'#d8dfd3');px(g,25,40,62,1,'#c3d1c6');
  // Continuous heavy rim, visibly in front of the occupant only.
  px(g,2,16,112,3,'#25272a');px(g,4,16,108,1,'#a9b1a9');
  px(g,5,17,106,1,'#f5f3e5');px(g,7,18,102,1,'#b1c6be');
  if(p.occupiedBy&&p.waterLevel>.08){
    const ripple=Math.round(Math.sin((p.waterTime||0)*2)*2);
    px(g,25,15,12,1,'#e4f5e9');px(g,53+ripple,15,14,1,'#d1eae2');
  }
  if(p.waterOn){
    px(g,107,8,2,8,'#93d1d6');px(g,107,9,1,6,'#e1f4ed');
    px(g,104+Math.round(Math.sin((p.waterTime||0)*9)),15,5,1,'#eef9ef');
  }
  g.restore();
}
export function drawPropLight(g,p){
  if(p.kind!=='lamp'||!p.on||p.broken)return;
  const x=p.x,y=p.y-p.h*.16,r=135;
  g.save();const light=g.createRadialGradient(x,y,2,x,y,r);
  light.addColorStop(0,'rgba(255,224,159,.28)');light.addColorStop(.35,'rgba(249,198,123,.12)');light.addColorStop(1,'rgba(249,198,123,0)');
  g.fillStyle=light;g.fillRect(x-r,y-r,r*2,r*2);g.restore();
}
