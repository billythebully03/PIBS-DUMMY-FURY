// @ts-nocheck
// New objects are painted in the same crisp, limited-palette pixel style as
// the characters. They are code, not generated or remotely loaded pictures.
const px=(g,x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h);};

export function drawProceduralProp(g,p){
  const w=p.w,h=p.h;
  g.save();g.scale(w/100,h/100);g.translate(-50,-50);
  if(p.kind==='vase'){
    px(g,31,4,38,8,'#262027');px(g,35,11,30,11,'#754753');px(g,38,19,24,9,'#aa6870');
    px(g,27,26,46,9,'#35232b');px(g,22,34,56,36,'#35232b');px(g,26,30,48,43,'#a65c66');
    px(g,31,32,36,37,'#c48184');px(g,31,32,8,30,'#e4aaa2');px(g,62,34,10,34,'#7e4553');
    px(g,25,68,50,13,'#a65c66');px(g,29,79,42,12,'#76404c');px(g,34,90,32,6,'#30232a');
    px(g,28,49,44,4,'#e2a49c');px(g,35,54,4,4,'#f2c5ab');px(g,43,55,4,4,'#e8b5a9');px(g,51,54,4,4,'#f2c5ab');px(g,59,55,4,4,'#d79a91');
    px(g,32,5,36,4,'#dca0a0');px(g,39,6,20,3,'#52313a');
  }else if(p.kind==='lamp'){
    px(g,20,92,60,7,'#272329');px(g,24,86,52,7,'#5b4b3e');px(g,30,85,40,4,'#b89a69');
    px(g,46,47,8,40,'#3b302c');px(g,48,47,4,38,'#b59b72');
    px(g,40,11,20,5,'#28242a');px(g,35,15,30,5,'#3a3030');px(g,29,20,42,8,'#55453a');
    px(g,24,28,52,15,'#6c5845');px(g,19,43,62,8,'#302a2a');
    px(g,25,31,50,12,p.on?'#d5b887':'#9b8060');px(g,31,22,36,8,p.on?'#e8c995':'#b99a72');
    px(g,28,43,44,5,p.on?'#ffe3a1':'#ad946e');px(g,33,25,4,14,'#ecd1a5');
    px(g,53,76,5,5,p.on?'#f9c969':'#3b302c');
  }else if(p.kind==='pan'){
    px(g,4,39,48,17,'#201e22');px(g,8,42,44,8,'#5b5a5d');px(g,14,43,34,3,'#a3a1a0');
    px(g,47,32,9,30,'#202126');px(g,53,22,39,50,'#1d2026');px(g,58,17,28,59,'#20232a');
    px(g,59,23,26,48,'#53565c');px(g,64,26,17,37,'#6d7074');px(g,68,28,11,5,'#9d9c98');
    px(g,58,67,28,7,'#33353b');px(g,47,35,7,5,'#b0aaa2');
  }else if(p.kind==='bat'){
    px(g,3,39,24,22,'#29201e');px(g,5,42,22,15,'#5f4130');px(g,12,44,15,4,'#b4885d');
    px(g,25,35,11,29,'#36231e');px(g,33,32,18,35,'#724a30');px(g,48,27,44,44,'#281f1c');
    px(g,51,31,38,36,'#8e5c38');px(g,54,32,34,6,'#c59362');px(g,54,58,34,7,'#65422e');
    for(const x of [54,64,74,84]){px(g,x,28,3,40,'#aaa8a0');px(g,x+3,36,3,4,'#d4c9b7');}
  }else if(p.kind==='guitar'){
    px(g,3,42,45,16,'#291d1e');px(g,4,45,45,8,'#a77b50');px(g,11,47,37,3,'#e0bc81');
    for(let x=12;x<46;x+=6)px(g,x,43,2,13,'#c7c0ad');
    px(g,43,35,11,30,'#292126');px(g,52,20,26,60,'#281d23');px(g,60,14,28,72,'#2b1e24');
    px(g,53,28,32,43,'#9b3035');px(g,61,20,27,59,'#bd3e43');px(g,67,25,16,47,'#d35e58');
    px(g,61,47,23,5,'#efcaa3');px(g,65,41,5,18,'#e9dfca');px(g,77,41,5,18,'#241e22');
    px(g,68,61,9,5,'#303037');
  }else if(p.kind==='extinguisher'){
    px(g,28,20,45,72,'#281f22');px(g,33,17,35,76,'#6f2025');px(g,33,24,31,61,'#b93432');
    px(g,37,25,9,57,'#df5b49');px(g,60,25,7,55,'#8b2527');px(g,34,48,31,19,'#eee1c5');
    px(g,39,52,21,3,'#a5322f');px(g,39,58,18,3,'#777368');px(g,39,63,13,2,'#777368');
    px(g,43,10,15,9,'#403a37');px(g,31,6,35,5,'#302d2c');px(g,35,3,26,3,'#b1a690');
    px(g,61,10,18,5,'#302d2c');px(g,75,12,5,24,'#302d2c');px(g,72,31,9,4,'#b4aaa0');
  }else if(p.kind==='plant'){
    px(g,28,62,44,31,'#3d2822');px(g,33,65,34,27,'#a45c3c');px(g,36,67,7,22,'#c77d50');
    px(g,60,65,9,24,'#78402d');px(g,24,57,52,9,'#503329');px(g,28,58,44,5,'#bb7950');px(g,32,92,36,4,'#261e1d');
    px(g,46,27,6,32,'#384c2d');px(g,26,24,50,27,'#253d2b');px(g,20,30,60,14,'#2e5131');
    px(g,26,17,46,26,'#3e6a3c');px(g,34,10,30,28,'#456f42');px(g,27,25,18,16,'#5a854b');
    px(g,49,16,18,17,'#547d49');px(g,60,32,13,12,'#365a35');px(g,33,16,9,4,'#7aa760');
    if(p.flowers){for(const [x,y] of [[31,29],[49,17],[63,33],[40,41],[68,23]]){
      px(g,x-3,y,9,3,'#efc5c5');px(g,x,y-3,3,9,'#f3a5b8');px(g,x,y,3,3,'#f4d477');}}
  }else if(p.kind==='bath'){
    // Back rim and the water are behind the bather; the front is painted in a
    // later layer so legs and torso cannot show through the enamel.
    px(g,6,23,88,11,'#353335');px(g,8,20,84,10,'#d6d5ca');px(g,11,24,78,8,'#91c3cb');
    px(g,15,28,70,5,'#c0e5e2');px(g,11,31,78,52,'#3d3b3d');px(g,15,34,70,43,'#bebeb6');
    px(g,17,35,66,38,'#ebe8da');
    px(g,75,9,4,16,'#585b5c');px(g,77,7,12,4,'#aeb0a9');px(g,86,9,4,10,'#55595b');
    px(g,72,17,12,4,'#777b7b');px(g,74,15,8,2,'#d8d7c8');
  }
  g.restore();
}

export function drawBathFront(g,p){
  if(p.kind!=='bath'||p.broken)return;
  g.save();g.translate(p.x,p.y);g.rotate(p.angle||0);g.scale(p.facing||1,1);
  g.scale(p.w/100,p.h/100);g.translate(-50,-50);
  px(g,7,32,86,10,'#2e3032');px(g,9,32,82,6,'#eae9db');px(g,13,38,74,5,'#c2d4ce');
  px(g,11,42,78,40,'#414044');px(g,14,42,72,36,'#d5d4c9');px(g,17,44,66,28,'#f0eee2');
  px(g,20,45,5,24,'#ffffff');px(g,74,45,8,26,'#c0c0bb');px(g,16,76,68,6,'#8c8c87');
  px(g,19,82,10,9,'#39373a');px(g,70,82,10,9,'#39373a');
  // A little surface ripple shows that the bather is inside, not in front.
  if(p.occupiedBy&&p.waterLevel>.08){
    px(g,26,34,15,2,'#f2fbec');px(g,49+Math.sin((p.waterTime||0)*2)*3,35,17,2,'#8bc5cc');
  }
  if(p.waterOn){
    px(g,86,18,3,17,'#a9e3e5');px(g,87,21,2,12,'#e7fbf2');
    px(g,84+Math.sin((p.waterTime||0)*9)*2,34,6,2,'#f1fffa');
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
