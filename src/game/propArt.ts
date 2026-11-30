// @ts-nocheck
// New objects are painted in the same crisp, limited-palette pixel style as
// the characters. They are code, not generated or remotely loaded pictures.
const px=(g,x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h);};

// Every prop (furniture, boombox, microphone stand, vase, lantern, plant, tub)
// shares the characters' small dark-outlined pixels, stepped silhouettes,
// layered materials and restrained highlights. Nothing loads from disk, so a
// table and a fighter are always drawn on the same pixel grid in the same style.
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
// Filled pixel disc: horizontal runs keep the stepped edge of the sprites.
function disc(g,cx,cy,r,c){
  for(let dy=-r;dy<=r;dy++){
    const half=Math.floor(Math.sqrt(r*r-dy*dy));
    px(g,cx-half,cy+dy,half*2+1,1,c);
  }
}

// Wooden furniture shares one palette, so a broken table or chair still reads
// as the same material as the whole piece.
const WOOD={o:'#2a170e',dark:'#4b2a19',mid:'#7d4426',light:'#a4602f',hi:'#c98a52',top:'#dba368',grain:'#6b3a22',foot:'#3a2013'};

// Table (design space 200×100 ≈ 174×84 world units): lit plank, recessed
// apron and two legs. The pieces match the fracture cuts in props.ts.
function drawTable(g,p){
  g.save();g.scale(p.w/200,p.h/100);g.translate(-100,-50);
  const W=WOOD;
  px(g,6,0,188,14,W.o);
  px(g,7,1,186,12,W.dark);
  px(g,7,1,186,5,W.mid);
  px(g,7,1,186,1,W.top);
  px(g,7,2,186,1,W.light);
  px(g,20,8,36,1,W.grain);px(g,72,10,48,1,W.grain);px(g,140,7,32,1,W.grain);
  px(g,7,12,186,1,W.o);
  px(g,28,14,144,14,W.o);
  px(g,29,15,142,12,W.dark);
  px(g,29,15,142,2,W.mid);
  px(g,29,25,142,2,W.foot);
  for(const x of [6,174]){
    px(g,x,14,20,86,W.o);
    px(g,x+1,15,18,84,W.mid);
    px(g,x+1,15,6,84,W.light);
    px(g,x+13,15,4,84,W.dark);
    px(g,x+1,95,18,4,W.foot);
  }
  g.restore();
}

// Chair (75×100 ≈ 74×98): full-height back post facing left, seat, front leg.
function drawChair(g,p){
  g.save();g.scale(p.w/75,p.h/100);g.translate(-37.5,-50);
  const W=WOOD;
  // The far post and two rails peek out from behind the near post.
  px(g,16,4,3,48,W.dark);
  px(g,15,12,5,3,W.o);px(g,15,40,5,3,W.o);
  px(g,2,0,17,100,W.o);
  px(g,3,1,15,98,W.mid);
  px(g,3,1,5,98,W.light);
  px(g,13,1,4,98,W.dark);
  px(g,3,1,15,3,W.hi);
  px(g,3,95,15,4,W.foot);
  // Seat: lit top face, front edge and shadow underneath.
  px(g,10,52,63,19,W.o);
  px(g,11,53,61,17,W.mid);
  px(g,11,53,61,3,W.hi);
  px(g,11,56,61,4,W.light);
  px(g,11,66,61,4,W.dark);
  px(g,30,58,26,1,W.grain);
  // Front leg and the stretcher between the legs.
  px(g,56,70,17,30,W.o);
  px(g,57,71,15,28,W.mid);
  px(g,57,71,4,28,W.light);
  px(g,66,71,4,28,W.dark);
  px(g,57,96,15,3,W.foot);
  px(g,18,84,38,4,W.o);px(g,19,85,36,2,W.mid);
  g.restore();
}

// Boombox (160×100 ≈ 96×60): handle, antenna, cassette deck, two speakers.
function drawRadio(g,p){
  g.save();g.scale(p.w/160,p.h/100);g.translate(-80,-50);
  const O='#1b1c21',body='#3b3c44',bodyLight='#5a5b63',face='#a7a399',faceLight='#cfcabd',faceDark='#7e7a72',deck='#23262d',btn='#d8d4c8';
  px(g,50,3,60,5,O);px(g,52,4,56,3,bodyLight);
  px(g,48,6,6,16,O);px(g,50,7,2,14,bodyLight);
  px(g,106,6,6,16,O);px(g,108,7,2,14,bodyLight);
  for(let i=0;i<15;i++)px(g,134+i,19-i,3,2,O);
  for(let i=0;i<15;i++)px(g,135+i,19-i,1,1,'#9a9a9a');
  px(g,2,20,156,78,O);
  px(g,4,22,152,74,body);
  px(g,4,22,152,3,bodyLight);
  px(g,6,30,148,62,face);
  px(g,6,30,148,2,faceLight);
  px(g,6,88,148,4,faceDark);
  px(g,56,34,48,36,O);
  px(g,58,36,44,32,deck);
  px(g,60,38,40,4,'#3a3f49');
  px(g,66,44,28,14,'#5d7c8c');
  px(g,68,46,10,10,'#8fb0bd');px(g,82,46,10,10,'#8fb0bd');
  px(g,71,49,4,4,deck);px(g,85,49,4,4,deck);
  px(g,60,60,40,4,'#2d3038');
  for(let x=62;x<98;x+=5)px(g,x,61,3,2,btn);
  for(const cx of [28,132]){
    const cy=58;
    disc(g,cx,cy,22,O);disc(g,cx,cy,20,'#4a4a50');disc(g,cx,cy,17,'#6c6a64');disc(g,cx,cy,13,'#1a1b1f');
    px(g,cx-7,cy-9,5,2,'#3a3a40');px(g,cx-6,cy-7,2,2,'#3a3a40');
  }
  px(g,56,72,48,13,'#2a2b31');
  for(let x=58;x<100;x+=6)px(g,x,74,4,8,btn);
  px(g,6,96,14,4,O);px(g,140,96,14,4,O);
  g.restore();
}

// Microphone stand (34×100 ≈ 68×175): tripod foot, chrome shaft, grille head.
function drawMicrophone(g,p){
  g.save();g.scale(p.w/34,p.h/100);g.translate(-17,-50);
  const O='#17191c',metal='#848b89',light='#d2d1c1',dark='#30343a';
  px(g,13,91,8,4,O);px(g,14,91,6,2,dark);
  for(let i=0;i<6;i++){px(g,14-i,94+i,2,2,O);px(g,18+i,94+i,2,2,O);}
  px(g,3,99,8,1,O);px(g,23,99,8,1,O);
  px(g,15,13,4,79,O);px(g,16,14,2,77,metal);px(g,16,15,1,74,light);
  px(g,13,50,8,6,O);px(g,14,51,6,4,dark);px(g,14,51,6,1,light);
  px(g,13,11,8,4,'#24272b');px(g,10,1,14,11,O);
  px(g,11,2,12,9,'#737b7b');px(g,12,2,10,1,'#c5c8bc');
  for(let y=4;y<10;y+=2)for(let x=12;x<22;x+=3)px(g,x,y,1,1,'#333b3d');
  px(g,11,10,12,1,'#454d50');
  g.restore();
}

// Ceramic vase (67×100 ≈ 48×72) in the prop's continuous pastel hue.
function drawVase(g,p){
  g.save();g.scale(p.w/67,p.h/100);g.translate(-33.5,-50);
  const hue=p.vaseHue??180,sat=p.vaseSaturation??50,light=p.vaseLightness??82;
  const shade=n=>`hsl(${hue} ${sat}% ${Math.max(18,Math.min(96,light+n))}%)`;
  const o=shade(-46),d=shade(-24),m=shade(-8),l=shade(6),h=shade(16);
  // Flared lip, neck with a dotted band.
  px(g,17,0,33,3,o);px(g,18,0,31,2,shade(10));px(g,21,1,25,2,shade(-30));
  px(g,19,3,29,3,o);px(g,20,3,27,2,l);
  px(g,21,6,25,16,o);px(g,22,6,23,16,m);px(g,23,6,5,16,l);px(g,39,6,5,16,d);
  for(let x=24;x<43;x+=4)px(g,x,14,2,2,o);
  // Shoulders and belly with a soft highlight on the lit side.
  px(g,15,22,37,4,o);px(g,17,22,33,4,m);
  px(g,10,26,47,8,o);px(g,12,26,43,8,m);px(g,13,26,7,8,l);px(g,47,26,6,8,d);
  px(g,6,34,55,30,o);px(g,8,34,51,30,m);px(g,10,34,9,30,l);px(g,16,36,3,22,h);px(g,48,34,9,30,d);
  px(g,8,60,51,6,d);
  // Lower taper, dotted foot band and base.
  px(g,10,66,47,12,o);px(g,12,66,43,12,m);px(g,14,66,7,12,l);px(g,46,66,7,12,d);
  px(g,14,78,39,8,o);px(g,15,78,37,8,m);px(g,17,78,6,8,l);px(g,44,78,6,8,d);
  for(let x=19;x<48;x+=4)px(g,x,82,2,2,o);
  px(g,13,86,41,7,o);px(g,14,86,39,6,d);px(g,16,86,6,6,m);
  px(g,15,93,37,3,o);px(g,17,93,33,2,shade(-40));
  g.restore();
}

// Kerosene lantern (28×48), shared by the spawnable lamp and the fixed bridge
// fixture. `lit` shows the flame and warm glass; `flick` (-1..1) trims the flame.
export function drawLantern(g,lit,flick=0){
  const O='#1b191d',iron='#2f2c33',ironMid='#57525d',ironLight='#8e8890',brass='#8c7446',brassDark='#4d4231',brassLight='#c9a86a';
  // Bail handle and chimney cap.
  px(g,10,1,8,1,ironMid);px(g,8,2,2,1,ironMid);px(g,18,2,2,1,ironMid);px(g,7,3,1,4,ironMid);px(g,20,3,1,4,ironMid);
  px(g,8,6,12,2,O);px(g,9,6,10,1,ironLight);
  px(g,11,3,6,3,iron);px(g,12,4,4,1,ironMid);
  px(g,7,8,14,2,O);px(g,8,8,12,1,ironLight);
  // Glass globe: warm when lit, smoky grey when cold, behind two guard wires.
  px(g,7,10,14,6,lit?'#fff1c4':'#3d4149');
  px(g,7,16,14,8,lit?'#ffd98a':'#4a4f58');
  px(g,7,24,14,10,lit?'#f0b45c':'#363a42');
  px(g,8,11,2,22,lit?'#fff8dc':'#5b616b');
  if(!lit)px(g,9,12,1,20,'#7d848e');
  if(lit){
    const tip=Math.max(-2,Math.min(2,Math.round(flick)));
    px(g,13,18-tip,2,2,'#ff9d3c');px(g,12,20,4,9+tip,'#ff9d3c');
    px(g,13,21,2,8,'#ffe08a');px(g,13,23+Math.max(0,tip),2,4,'#fff7d6');
  }
  px(g,10,10,1,24,O);px(g,17,10,1,24,O);
  px(g,7,33,14,2,O);px(g,8,33,12,1,ironLight);
  // Fuel tank with the filler cap, then the foot.
  px(g,6,35,16,8,O);
  px(g,7,36,14,6,brassDark);px(g,8,36,4,6,brass);px(g,9,36,2,6,brassLight);
  px(g,22,37,3,3,ironMid);px(g,23,36,1,1,ironLight);
  px(g,5,43,18,3,O);px(g,6,43,16,1,ironMid);
  px(g,7,46,14,1,'#100f12');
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


export function drawProceduralProp(g,p){
  // Every object is painted from code on the shared pixel grid; no sprites load.
  if(p.kind==='lamp'){g.save();g.scale(p.w/28,p.h/48);g.translate(-14,-24);drawLantern(g,!!p.on);g.restore();return;}
  if(p.kind==='plant')return drawPlant(g,p);
  if(p.kind==='microphone')return drawMicrophone(g,p);
  if(p.kind==='table')return drawTable(g,p);
  if(p.kind==='chair')return drawChair(g,p);
  if(p.kind==='radio')return drawRadio(g,p);
  if(p.kind==='vase')return drawVase(g,p);
  if(p.kind==='bath')return drawBathBack(g,p);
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
  // Kerosene is warmer and a little redder than the old electric bulb.
  const x=p.x,y=p.y-p.h*.04,r=150;
  g.save();const light=g.createRadialGradient(x,y,2,x,y,r);
  light.addColorStop(0,'rgba(255,205,130,.30)');light.addColorStop(.35,'rgba(255,180,100,.12)');light.addColorStop(1,'rgba(255,170,90,0)');
  g.fillStyle=light;g.fillRect(x-r,y-r,r*2,r*2);g.restore();
}
