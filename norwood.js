import * as THREE from './vendor/three.module.min.js';

// Old Norwood Park. Dimensions and offsets are tuned for the overhead phone camera.
const brick='#b85a40',red='#db3034',cream='#ffe7bc',white='#fff9ee',slate='#424b5d',
  glass='#244764',sky='#82cee0',blue='#1967b4',green='#147857',gold='#ffca39',wood='#af6544';
const pi=Math.PI;
function roof(p,x,y,z,w,d,c=slate,rise=5){
  // A shallow hipped roof made from stepped eaves.
  for(let i=0;i<5;i++)p.box(w+2-i*2,rise/5+.1,d+2-i*d*.18,c,x,y+i*rise/5,z);
}
function windows(p,x,y,z,n,step=8,color=glass){
  for(let i=0;i<n;i++){
    const u=x+(i-(n-1)/2)*step;
    p.box(step*.62,6,1,cream,u,y,z);
    p.box(step*.52,5.1,1.3,color,u,y+.45,z);
    p.box(step*.52,1.1,1.4,sky,u,y+3.9,z);
  }
}
function block(p,w,d,n,col,x=0,z=0){
  const h=n*10+4;
  p.box(w,h,d,col,x,0,z);
  p.box(w+1,2,d+1,cream,x,0,z);
  p.box(w+1,1.5,d+1,cream,x,h-1,z);
  p.box(w-2,.7,d-2,'#a8b4bf',x,h+.4,z);
  for(const side of [-1,1])for(let j=0;j<n;j++)
    windows(p,x,4+j*10,z+side*d/2,Math.floor((w-2)/8));
}
function entrance(p,x,z,c=green){
  p.box(13,10,2,glass,x,0,z);
  p.box(1,10,2.2,cream,x,0,z);
  p.box(17,2.3,8,c,x,10,z+3);
  for(const i of [-1,1])p.box(1.4,10,1.4,cream,x+i*7,0,z+6);
}
// Assemble each angled wing once, in its own coordinate system. It remains
// part of the same instanced mesh and the same edible physics object.
function wing(p,x,z,yaw,build){
  const section=new p.constructor();
  build(section);
  p.add(section.build(),null,x,0,z,0,yaw);
}
function hip(p,w,d,y,rise,color){
  const a=w/2+1,b=d/2+1,r=Math.max(0,a-b*.86);
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute([
    -a,0,-b, a,0,-b, a,0,b, -a,0,b, -r,rise,0, r,rise,0
  ],3));
  g.setIndex([0,4,5,0,5,1, 1,5,2, 2,5,4,2,4,3, 3,4,0]);
  const flat=g.toNonIndexed();flat.computeVertexNormals();g.dispose();
  p.box(w+2,1.5,d+2,'#ede1c8',0,y-1.4);
  p.add(flat,color,0,y,0);
  if(r>0)p.box(r*2,.8,1.1,'#786050',0,y+rise-.35);
}
function sideLights(p,w,d,levels){
  for(const side of [-1,1])for(let floor=0;floor<levels;floor++){
    const y=4+floor*10;
    for(let i=-Math.floor((d-6)/16);i<=Math.floor((d-6)/16);i++){
      p.box(1,6.4,5.8,cream,side*w/2,y,i*8);
      p.box(1.4,5.3,4.7,glass,side*w/2,y+.5,i*8);
    }
  }
}
function norwoodSchool(p){
  // City footprint  •  three classroom wings face the three sides of the
  // triangular block. The short rear stair faces the turnaround on the north.
  const wall='#a3593e',stone='#f4ddbb',shingle='#71594e';
  function classroom(q,w,d,bays){
    q.box(w,34,d,wall);
    q.box(w+1,4,d+1,'#cfaa84');
    for(const y of [4,13.7,23.5,33])q.box(w+.8,.85,d+.8,stone,0,y);
    for(const side of [-1,1]){
      for(let i=0;i<bays;i++){
        const x=(i-(bays-1)/2)*10;
        for(let j=0;j<3;j++){
          const y=5+j*9.8,z=side*d/2;
          q.box(7.2,7,1,stone,x,y,z);
          q.box(6.1,6.2,1.3,glass,x,y+.5,z);
          q.box(.6,6.2,1.5,stone,x,y+.5,z);
          q.box(6.1,1.25,1.55,sky,x,y+5,z);
        }
      }
      for(const x of [-w/2+2,w/2-2])q.box(2.5,30,1.9,'#83402d',x,4,side*d/2);
    }
    sideLights(q,w,d,3);hip(q,w,d,34.7,10.5,shingle);
  }
  for(const s of [-1,1])wing(p,s*36,2,-s*.47,q=>{
    classroom(q,79,36,7);
    q.box(4,14,5,'#80402e',s*15,36,-6);
    q.box(5,1.4,6,stone,s*15,50,-6);
  });
  wing(p,0,16,pi/2,q=>classroom(q,57,36,5));
  wing(p,0,-20,pi/2,q=>classroom(q,38,22,3));
  for(const z of [-39,44]){
    const dir=Math.sign(z);
    p.box(16,17,3,stone,0,0,z);
    p.box(12,12,4,glass,0,1,z);
    p.box(1,12,4.2,stone,0,1,z);
    p.box(18,1.6,6,stone,0,15,z);
    for(let n=0;n<3;n++)p.box(17,3-n,2,'#c8b9aa',0,0,z+dir*(3+n*2));
  }
  p.box(33,4,1.5,stone,0,29.5,44.8);
  inscription(p,'NORWOOD PARK SCHOOL',0,31.4,45.7,29.5,2.2,'#58392e');
  p.box(22,4,22,shingle,0,40,-12);
  p.cyl(6.7,7,2,8,white,0,44,-12);
  p.cyl(5,5,7,8,glass,0,46,-12);
  for(let i=0;i<8;i++)p.cyl(.8,.8,7,6,white,5*Math.cos(i*pi/4),46,-12+5*Math.sin(i*pi/4));
  p.cyl(6,6,1.4,8,white,0,53,-12);p.cyl(.8,6,6,8,'#94aba7',0,54,-12);
  p.ball(1.15,gold,0,60,-12);
}
function edison(p){
  block(p,40,84,2,'#ab5c3e',17,0);
  wing(p,17,0,0,q=>sideLights(q,40,84,2));
  block(p,50,24,2,'#ab5c3e',-15,31);
  block(p,33,39,2,'#99503c',-22,-19);
  entrance(p,15,42,'#2c624e');
  p.box(10,9,6,brick,23,24,-26);
}
function onahan(p){
  block(p,111,39,3,'#ac5736',0,29);
  wing(p,0,29,0,q=>sideLights(q,111,39,3));
  for(const x of [-41,41])block(p,28,64,x>0?3:2,'#a55338',x,-15);
  block(p,58,27,1,'#c9946e',0,-2);
  for(let i=-4;i<=4;i++)p.box(2,30,2,'#833f2a',i*12,4,49);
  p.box(18,31,4,cream,0,2,50);windows(p,0,20,52,2,6);entrance(p,0,52,brick);
  p.box(6,18,6,brick,35,34,10);
}
function resurrectionHigh(p){
  block(p,145,29,3,'#bc8665',0,32);
  for(const s of [-1,1])block(p,33,64,3,'#b27350',s*54,-6);
  block(p,78,32,2,'#a45d40',-7,-31);
  block(p,38,37,1,'#c08763',0,0);
  p.box(17,32,5,cream,0,0,47);entrance(p,0,49,'#8e2740');
  p.box(2,12,1,'#80263c',0,17,50);p.box(9,2,1,'#80263c',0,24,50);
  for(const x of [-54,54])p.box(14,4,14,slate,x,35,7);
}
function taft(p){
  for(const x of [-48,48])block(p,29,79,3,'#975944',x,3);
  block(p,99,25,3,'#984933',-9,35);
  block(p,53,34,3,'#b57b5e',6,-21);
  block(p,39,32,2,'#c19370',40,-33);
  for(const x of [-10,5,20])p.box(7,3,12,slate,x,34,-18);
  p.box(22,35,4,cream,-21,0,47);windows(p,-21,21,49,3,6);
  entrance(p,-21,49,'#164690');
  sideLights(p,125,75,3);
}
function medicalCenter(p){
  const pale='#e1d4c2';
  for(const s of [-1,1]){
    block(p,67,59,4,pale,s*70,-29);
    block(p,46,46,3,'#d4ae99',s*59,24);
  }
  block(p,88,116,5,'#baa194',0,-4);
  block(p,142,43,7,'#dabfa6',0,-34);
  block(p,86,40,10,'#f8eee1',-10,7);
  for(let j=0;j<10;j++)p.box(87,4,41,'#5a7d91',-10,5+10*j,7);
  for(const x of [-38,10])p.box(14,9,16,'#a5adbb',x,105,6);
  block(p,52,26,2,'#d4aa91',0,57);
  entrance(p,0,70,red);
  p.box(34,1.2,34,white,4,75,-34);
  for(const w of [6,22])p.box(w,1,28-w,red,4,76,-34);
}
function taftAnnex(p){
  block(p,96,26,3,'#a2644c',0,-33);
  block(p,27,66,3,'#815147',-35,11);
  block(p,46,66,2,'#925545',23,11);
  block(p,38,32,2,'#884437',-8,27);
  for(const x of [-29,18])p.box(9,4,9,slate,x,35,-33);
  sideLights(p,96,79,2);
  entrance(p,-8,42,'#294692');
}
function outpatient(p){
  block(p,124,31,3,'#d4ae94',0,24);
  block(p,63,55,4,'#e0c4aa',24,-10);
  for(const s of [-1,1]){
    p.box(15,3,11,slate,s*16+23,45,-10);
    for(const y of [6,16,26,36])p.box(1,5,52,glass,24+s*31.5,y,-10);
  }
  entrance(p,-10,39,blue);
}
function fieldhouse(p){
  block(p,36,68,2,'#af644a',4,0);
  block(p,34,38,1,'#c27753',-24,-16);
  wing(p,28,1,0,q=>sideLights(q,25,42,2));
  block(p,25,42,2,'#a35a41',28,1);
  p.box(20,10,3,cream,4,4,34);entrance(p,4,35,'#347665');
  for(const x of [-5,7])p.box(6,2,8,slate,x,25,-15);
}
function roden(p){
  // Low red brick reading rooms with a copper-trimmed glazed entrance.
  block(p,64,40,1,'#b1583d',0,-4);
  p.box(65,1.8,41,'#b33c26',0,15,-4);
  p.box(62,1,39,'#aaa090',0,16,-4);
  block(p,31,28,2,'#c67848',-9,-9);
  p.box(25,16,14,glass,-7,0,17);
  const arch=new THREE.CircleGeometry(12.5,20,0,pi);
  p.add(arch,sky,-7,15,24.1,0,0,0,1,.51,1);
  for(let i=-2;i<=2;i++)p.box(.9,20-Math.abs(i)*1.6,1,slate,-7+5*i,0,24.5);
  for(const sign of [-1,1]){
    p.box(16,2,22,'#bb4226',-7+7*sign,18,16,0,0,-sign*.36);
    p.box(4,2,3,cream,sign*27,0,21);
    p.ball(3,green,sign*27,3,21);
  }
  p.box(25,1,1,slate,-7,11,24.5);
  p.box(20,6,1,cream,16,10,16.2);
  inscription(p,'RODEN',16,13,16.9,17,3.5,slate);
}
function postOffice(p){
  block(p,77,45,1,'#d1b490',0,-4);
  p.box(76,2,44,cream,0,14,-4);
  p.box(73,.8,41,'#99989c',0,16,-4);
  for(const x of [-18,19])p.box(12,3,9,slate,x,17,-9);
  entrance(p,10,21,blue);
  p.box(39,6,1,blue,3,12,20.5);
  inscription(p,'US POST OFFICE',3,15,21.1,35,3.6,white);
  for(const x of [-28,-12])p.box(12,11,1.5,'#939fa5',x,0,-27);
  p.box(78,2,2,blue,0,12,19);p.box(78,.9,2,red,0,14,19);
  p.cyl(.7,.7,28,8,white,-28,0,24);
  for(let i=0;i<7;i++)p.box(12,1,.6,i%2?white:red,-22,20+i,24);
  p.box(5,4,.8,blue,-25,23,24);
  for(const x of [-13,-7]){
    p.box(4,7,4,blue,x,0,24);p.box(3,.65,1,cream,x,5,26);
  }
}
function parishHall(p){
  block(p,113,30,2,'#bd724e',0,-25);
  block(p,38,62,2,'#a4573e',-38,3);
  block(p,40,42,1,'#c28562',32,11);
  entrance(p,2,-10);
}
function church(wall,shingle,length,tower,spire){
  return p=>{
    // Ridge runs along the nave with a lower, offset parish wing.
    const z=length/2;
    block(p,29,length,2,wall);
    sideLights(p,29,length,2);
    for(const s of [-1,1]){
      p.box(19,2,length+3,shingle,s*8,28,0,0,0,-s*.57);
      for(let i=-z+6;i<z-2;i+=11)p.box(3,23,2,wall,s*15,0,i);
    }
    for(let i=0;i<10;i++)p.box(29-i*2.9,1,length,wall,0,24+i);
    block(p,24,29,1,wall,-12,-z+13);
    if(length>80){
      block(p,37,29,1,wall,6,-z+12);
      for(const i of [-1,1])p.box(3,28,4,cream,i*12,0,z);
    }
    entrance(p,4,z,shingle);
    p.add(new THREE.CircleGeometry(5.3,16),cream,4,21,z+.2);
    p.add(new THREE.CircleGeometry(4.3,16),sky,4,21,z+.3);
    p.box(1,9,1,cream,4,17,z+.6);p.box(8,1,1,cream,4,21,z+.6);
    p.box(14,tower,15,wall,-13,0,z-9);
    p.box(15,2,16,cream,-13,tower-10,z-9);
    p.box(15,2,16,cream,-13,tower,z-9);
    for(let i=-1;i<=1;i++)p.box(2.3,6,16,glass,-13+i*4,tower-7,z-9);
    p.cyl(0,11,spire,4,shingle,-13,tower+2,z-9);
    p.box(1,8,1,gold,-13,tower+spire+1,z-9);p.box(5,1,1,gold,-13,tower+spire+6,z-9);
  };
}
function crossing(p){
  // Nina Avenue courtyard and the two attached wings.
  for(const i of [-1,1]){
    block(p,34,70,4,'#b97250',i*34,0);
    roof(p,i*34,45,0,34,70,'#697381');
    for(let j=0;j<4;j++)for(let k=-2;k<=2;k++)
      p.box(1,5,7,glass,i*51,4+j*10,k*12);
  }
  block(p,44,32,4,'#e7b78a',0,-18);
  block(p,26,22,5,brick,0,6);
  entrance(p,0,17,green);
  block(p,36,52,2,'#b98057',50,-31);
  block(p,47,23,3,'#edc588',-37,-43);
  for(const x of [-28,30])p.box(14,3,9,slate,x,50,-9);
  p.box(17,1,22,'#dfcbb1',0,0,28);
  for(const s of [-1,1])p.ball(6,'#78b04f',s*12,4,30);
}
function crippen(p){
  for(const [x,w,h,z] of [[-19,39,23,-4],[16,33,34,2]]){
    p.box(w,h,35,'#f8e7cc',x,0,z);
    p.box(w+2,2,37,white,x,h-2,z);
    wing(p,x,z,0,q=>{
      hip(q,w+1,36,h+1,7,'#505361');
      sideLights(q,w,35,2);
    });
    for(const side of [-1,1]){
      windows(p,x,4,z+side*17.5,3,10);
      windows(p,x,h-11,z+side*17.5,3,10);
    }
    p.box(4,10,4,'#843829',x+6,h,0);
    p.box(6,1,6,slate,x+6,h+9,0);
    const dx=x-w/2+6;
    p.box(7,12,2,'#593220',dx,0,z+18);
    for(const i of [-1,1])p.box(1.3,13,1.3,white,dx+i*4.5,0,z+22);
    p.box(12,1.5,7,white,dx,13,z+21);
    for(let j=0;j<3;j++)p.box(11,j+1,2,slate,dx,0,z+27-j*2);
  }
}
function prairie(p){
  const ash='#b0a499',cedar='#bc7856',stone='#ebd9bc',iron='#342e34';
  p.box(35,16,51,'#a9563f',0,0,-4);
  p.box(36,14,49,cedar,0,16,-4);
  for(let i=0;i<6;i++)p.box(36.2,.3,49.2,wood,0,17+i*2,-4);
  p.box(17,20,15,stone,10,0,22);
  for(let i=1;i<10;i++)p.box(17.2,.25,15.2,ash,10,i*2,22);
  p.box(5,9,1,glass,10,5,29.6);
  p.box(17,11,17,cedar,10,20,21);
  windows(p,10,22,29.6,3,5);
  windows(p,-8,21,20.7,3,5);
  for(const s of [-1,1])for(const z of [-18,-9,0,9])
    p.box(1,6,4,glass,s*18,20,z);
  p.box(20,3,10,brick,-8,0,26);
  p.box(6,11,1,'#673729',-3,3,22);
  windows(p,-12,6,22,2,5);
  for(const x of [-17,1])p.box(2,16,2,wood,x,0,30);
  for(let x=-17;x<-5;x+=1.5)p.box(.35,5,.4,iron,x,3,30);
  p.box(13,.45,.6,iron,-11,8,30);
  for(let j=0;j<3;j++)p.box(7,j+1,2,ash,-2,0,35-j*2);
  roof(p,-8,16,26,22,12,'#785a4a',3);
  roof(p,0,30,-4,39,53,'#785a4a',6);
  roof(p,10,31,22,19,18,'#896750',4);
  p.box(4,15,5,brick,-14,23,-17);
  for(let i=0;i<2;i++)for(let j=0;j<4;j++)
    p.box(5,.6,8,'#233048',9+5.4*i,36,-21+j*8.4);
}
// Narrow brick storefronts fill the strips between the diagonal highway and
// the railroad. The upper floor and awning vary independently of the house lots.
function storefront(p,v){
  const trim=['#145752','#2c4868','#983c30','#3d6577','#9d5426','#454453'][v];
  const wall=['#bc6545','#d5a275','#ab623f'][v%3];
  const tall=v%2,h=tall?29:18;
  p.box(35,h,38,wall);
  p.box(36,1,39,cream,0,h);
  p.box(34,1,37,'#959496',0,h+1);
  p.box(7,3,9,slate,6,h+2,-8);
  p.box(30,10,1,glass,0,2,19);
  for(let j=-2;j<=2;j++)p.box(.9,10,1.2,cream,7*j,2,19);
  p.box(7,11,1.5,trim,-9,0,19);
  p.box(5,8,1.7,sky,-9,2,19);
  p.box(35,4,1,trim,0,13,19);
  for(let i=-3;i<=3;i++)p.box(5,1,6,i%2?trim:white,5*i,12,21,0,.4);
  if(tall){
    windows(p,0,20,19,4);
    windows(p,0,20,-19,4);
    p.box(36,1,39,cream,0,18);
  }
  for(const side of [-1,1])for(const z of [-12,-4,4,12])
    p.box(1,7,4,glass,side*17.5,5,z);
}

// Small cut letters attach to the facade and fall with it. Build flat triangles
// from the runs of each glyph once so signs need no fonts or draw calls in play.
function inscription(p,text,x,y,z,width,height,color){
  const cv=document.createElement('canvas');
  cv.width=text.length*16;cv.height=20;
  const c=cv.getContext('2d');
  c.font='bold 16px sans-serif';c.fillText(text,0,15);
  const n=Math.ceil(c.measureText(text).width);
  const pixels=c.getImageData(0,0,n,16).data;
  const pos=[],dx=width/n,dy=height/12;
  for(let j=0;j<16;j++)for(let i=0;i<n;){
    if(pixels[(j*n+i)*4+3]<115){i++;continue;}
    const start=i;
    while(i<n&&pixels[(j*n+i)*4+3]>=115)i++;
    const a=x-width/2+start*dx,b=x-width/2+i*dx,top=y+(9-j)*dy,bt=top-dy;
    pos.push(a,bt,z,b,bt,z,b,top,z,a,bt,z,b,top,z,a,top,z);
  }
  if(!pos.length)return;
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geo.computeVertexNormals();
  p.add(geo,color);
}
function station(p){stationBuilding(p,'NORWOOD PARK');}
function stationBuilding(p,name){
  p.box(89,16,24,'#948e70');
  p.box(90,5,25,'#a44a38');
  for(const s of [-1,1]){
    windows(p,0,6,s*12,10);
    for(const x of [-22,22])p.box(6,12,1.7,'#273c37',x,0,s*12);
    p.box(98,2,20,slate,0,19,s*8,0,s*.53);
  }
  for(const s of [-1,1])p.box(13,2,19,slate,s*5,20,8,0,0,-s*.58);
  p.box(14,7,10,cream,0,15,10);
  windows(p,0,15,15,2,5);
  p.box(5,15,5,brick,18,15,-4);
  p.box(6,2,6,slate,18,29,-4);
  for(const s of [-1,1])for(const x of [-40,-15,15,40]){
    p.box(1.2,6,1.2,wood,x,10,s*14,0,s*.58);
    p.box(1,1,6,cream,x,15,s*14);
  }
  p.box(36,5,1,blue,0,10,15.5);
  inscription(p,name,0,12.5,16.1,33,3.3,white);
}
function train(p,v){
  const loco=v===0;
  p.box(64,4,15,slate,0,2);
  p.box(65,16,16,loco?blue:'#becad5',0,5);
  p.box(64,2,15,'#e1e7ed',0,21);
  for(const s of [-1,1]){
    p.box(65,2,16.4,loco?red:blue,0,6);
    for(const x of [-24,-18,18,24])p.cyl(3,3,4,10,'#28333b',x,0,s*5);
    if(loco){
      p.box(16,12,16.4,'#edf5fc',24,9);
      p.box(11,6,16.8,glass,25,14);
      p.box(19,1.4,16.9,red,23,9);
      for(let j=0;j<8;j++)p.box(1,7,16.4,slate,-27+j*3,12);
      p.box(8,4,.8,white,5,12,s*8.4);
      p.box(2,3,4,gold,33,9,s*5);
    }else{
      for(const y of [9,16])for(let i=-4;i<=4;i++)if(i)p.box(5,3.5,.8,glass,i*6.6,y,s*8);
      p.box(6,12,1,slate,0,7,s*8);
      p.box(3,5,1.2,sky,0,13,s*8);
    }
  }
  if(loco)for(let i=0;i<3;i++)p.cyl(5,5,1,12,slate,-22+i*12,23,0);
}
function market(c,accent,feature){
  return p=>{
    p.box(51,19,36,c);
    p.box(53,2,38,white,0,18);
    p.box(49,1,34,'#8793a0',0,20);
    p.box(9,3,8,slate,-15,21,-8);
    for(const s of [-1,1]){
      p.box(47,11,1,glass,0,2,s*18);
      for(let i=-2;i<=2;i++)p.box(1,11,1,cream,i*9,2,s*18.6);
      p.box(53,4,2,accent,0,14,s*18.5);
    }
    if(feature==='note'||feature==='hardware'){
      block(p,51,17,2,c,0,-12);
      p.box(53,2,18,accent,0,24,-12);
    }
    if(feature!=='seven'){
      const signs={food:'BRANDY’S',note:'FLATTS & SHARPE',paw:'AVONDALE',wash:'CAR WASH',hardware:'ACE HARDWARE'};
      p.box(44,6,1,accent,0,15,20);
      inscription(p,signs[feature],0,18,20.7,38,4.3,white);
    }
    if(feature==='seven'){
      for(const [i,col] of [green,red,'#ff8a25'].entries())p.box(54,1.6,40,col,0,14+i*1.6);
      for(const z of [-20,20]){
        p.box(13,15,1,white,0,10,z);
        p.box(10,3,2,'#ff8426',0,21,z);p.box(3,10,2,red,1,12,z,0,0,-.39);
        p.box(10,2,2.2,green,0,15,z);
      }
      p.box(26,.8,6,'#ff8022',0,21,10);
      p.box(6,.9,24,red,-3,21,-2,-.4);
      p.box(26,1,4,green,0,21,-3);
    }else{
      for(let i=-4;i<=4;i++)p.box(5.6,2,6,i%2?accent:white,i*5.6,13,21,0,.35);
      if(feature==='note'){
        for(const x of [-5,7]){p.ball(4,accent,x,24,3);p.box(2,15,2,accent,x+3,24,3);}
        p.box(14,4,2,accent,4,36,3);
      }else if(feature==='paw'){
        p.ball(6,accent,0,24,4);
        for(let i=-1;i<=1;i++)p.ball(2.6,accent,i*6,30+(i?0:3),4);
      }else if(feature==='food'){
        p.ball(12,'#ffbb54',0,24,0,2,1.5,.42,.7);
        p.ball(10,'#bf4124',0,27,0,2,1.8,.36,.5);
        for(let i=-2;i<=2;i++)p.box(1,1,8,gold,i*5,30,0,.5);
      }else if(feature==='hardware'){
        p.box(6,3,28,wood,-3,21,0,.65);
        p.box(22,6,8,slate,-10,22,-9,.65);
        for(const x of [-22,22])p.box(4,14,4,red,x,0,19);
      }else if(feature==='wash'){
        for(const x of [-12,12]){p.box(18,14,2,slate,x,0,19);p.ball(6,sky,x,25,0);}
        p.ball(4,white,0,30,0);
      }
    }
  };
}
function firehouse(p){engineHouse(p,119);}
function engineHouse(p,number){
  block(p,62,42,2,brick);
  for(const x of [-15,15]){
    p.box(24,17,2,cream,x,0,21);p.box(21,15,2,red,x,0,22);
    windows(p,x,7,23,3,6);
  }
  p.box(51,5,1,cream,0,18,21.7);
  inscription(p,'ENGINE '+number,0,20.5,22.3,33,3.3,red);
  p.box(15,36,14,brick,23,0,-11);
  p.box(17,3,16,cream,23,36,-11);
  p.cyl(4,4,3,12,red,23,39,-11);
}
function pool(p){
  p.box(55,2,102,cream);
  p.box(46,1,96,'#38cbe7',0,2);
  for(let x=-15;x<=15;x+=10)p.box(.9,.5,96,'#fffaf0',x,3);
  for(const end of [-1,1])for(let x=-20;x<=20;x+=10)p.box(4,1.5,3,blue,x,3,end*47);
  for(let j=0;j<4;j++)p.cyl(1,1,7,8,white,-25,1,-25+j*5);
  p.box(12,1.5,5,blue,-21,8,-17);
}
function tennis(p){
  p.box(72,1,100,'#d97d54');
  p.box(63,.5,91,'#498aa8',0,1);
  for(const x of [-26,26])p.box(1,.3,80,white,x,1.5);
  for(const z of [-40,-18,18,40])p.box(52,.3,1,white,0,1.5,z);
  p.box(55,6,1,slate,0,1.5);p.box(56,.7,1.1,white,0,7.5);
}
function fuel(p){
  for(const x of [-21,0,21]){
    p.box(4,18,4,slate,x,0);p.box(9,10,6,red,x,0);p.box(7,4,7,white,x,5);
  }
  p.box(55,15,10,cream,0,0,-16);
  p.box(57,2,11,blue,0,15,-16);
  p.box(50,10,1,glass,0,2,-11);
  for(const x of [-18,0,18])p.box(2,12,2,white,x,1,-10);
  p.box(66,4,32,blue,0,18);p.box(67,1,33,red,0,21);p.box(66,1,32,white,0,22);
}
function diner(p){
  block(p,61,38,1,'#8acbd0');
  p.box(65,4,42,red,0,14);p.box(62,1,40,white,0,18);
  for(let i=-4;i<=4;i++)p.box(6,2,6,i%2?red:white,i*6,10,21,0,.35);
  p.box(45,6,1,red,0,13,21);
  inscription(p,'THE NORWOOD',0,16,21.7,41,4.1,white);
  p.cyl(5,4,10,14,white,0,19);p.cyl(4,4,1,14,wood,0,29);
  p.ball(3,white,6,25,0);
}
// Anchors are local map coordinates. The nearest free playable lot is chosen at build time.
const avenue=-.65;
export const places=[
  ['npSchool','Norwood Park School',2078,2304,-.15,160,100,62,norwoodSchool],
  ['crossing','Norwood Crossing',2372,1939,2.23,137,116,57,crossing],
  ['crippen','Noble–Seymour–Crippen House',3041,3390,-1.59,79,55,45,crippen],
  ['depot','Norwood Park Metra',2630,1816,avenue,98,36,31,station],
  ['seven','7-Eleven',2100,1250,.7,54,40,25,market(cream,green,'seven')],
  ['engine119','Engine 119',2673,2017,2.47,64,46,42,firehouse],
  ['roden','Roden Library',2753,1754,avenue,66,56,27,roden],
  ['post','Norwood Park Post Office',1724,1072,pi+avenue,78,58,29,postOffice],
  ['gyros',"Brandy’s Gyros",1410,1175,pi/2,52,48,32,market(cream,red,'food')],
  ['wash','Norwood Park Car Wash',2119,1393,pi+avenue,52,48,34,market('#69ccde',blue,'wash')],
  ['vet','Avondale Animal Hospital',2336,1543,pi+avenue,52,48,36,market('#72c1bf',green,'paw')],
  ['music','Flatts & Sharpe Music',2414,1516,avenue,52,48,40,market('#83b2cc','#352557','note')],
  ['norwoodDiner','The Norwood Restaurant',2605,1678,avenue,65,46,31,diner],
  ['ace','Gordon’s Ace Hardware',3666,2450,avenue,52,48,29,market('#bd4139',red,'hardware')],
  ['mobil','Mobil',4175,2984,pi+avenue,67,43,23,fuel],
  ['thecla','St. Thecla',3005,846,1.71,54,104,59,church('#c9b298','#746057',88,41,8)],
  ['theclaHall','',3032,1048,.16,116,76,26,parishHall],
  ['edison','Edison Park School',401,1396,0,82,108,35,edison],
  ['resHS','Resurrection High School',280,1936,-.57,150,110,43,resurrectionHigh],
  ['onahan','Onahan School',3544,1352,0,114,116,53,onahan],
  ['presbyterian','Norwood Park Presbyterian',1954,2683,2.5,49,77,70,church('#d8c4a1','#525a68',65,38,22)],
  ['lutheran','Norwood Park Lutheran',2155,2542,-.64,49,77,56,church('#995242','#3f444e',62,36,11)],
  ['pool','Norwood Park Pool',3414,2720,.29,55,102,10,pool],
  ['taftAnnex','',3687,3116,.33,100,102,39,taftAnnex],
  ['outpatient','',338,2749,-.51,128,94,48,outpatient],
  ['fieldhouse','Norwood Park Fieldhouse',3404,2837,.29,90,86,31,fieldhouse],
  ['courts','Tennis Courts',3455,2945,.29,72,100,9,tennis],
  ['prairie','',2166,1645,pi-.65,40,74,39,prairie]
].map(([key,name,x,y,yaw,w,d,h,build])=>({key,name,x,y,yaw,w,d,h,build}));
export const models=Object.fromEntries(places.map(({key,build})=>[key,build]));
models.hoop=p=>{
  p.cyl(.8,1,13,8,slate);
  p.box(11,7,1,white,0,10,1);p.box(5,3,.4,red,0,11,1.65);
  p.add(new THREE.TorusGeometry(2,.4,6,16),red,0,11,3.6,pi/2);
};
models.storefront=storefront;
models.commuter=train;
models.hospital=medicalCenter;
models.school=taft;
export const stickers=places.filter(p=>p.name).map(({key,name})=>[key,name]);
stickers.push(['commuter','Metra Train']);

// These entire blocks stay free of residential lots. The small athletic-field
// polygons alone leave gaps through the school yard.
export const schoolGreen=[[1910,2146],[2017,2070],[2135,2020],[2210,2010],[2348,2033],
  [2408,2083],[2118,2460],[2020,2515],[1950,2360]];
export const circleGreen=[[1653,2163],[1908,2150],[1806,2255],[1712,2396],[1654,2504]];
const taftGrounds=[[3431,3143],[3552,3528],[4134,3523],[4130,3298],[3705,2974],[3652,3034],[3587,3083],[3523,3116]];
const norwoodPark=[[3226,2539],[3410,3114],[3503,3089],[3572,3053],[3642,2996],[3783,2813],[3779,2801],[3245,2396],[3229,2404],[3224,2431]];
const edisonGrounds=[[71,1332],[71,1477],[475,1464],[477,1317]];
const onahanGrounds=[[3452,1430],[3646,1428],[3602,1114],[3405,1116]];
const resurrectionGrounds=[[65,2032],[461,2301],[506,2079],[601,2022],[750,2018],[766,2008],[759,1682],[69,1697]];
const medicalGrounds=[[61,2921],[746,2901],[748,2533],[60,2070]];
const theclaGrounds=[[2946,1142],[3135,1092],[3082,783],[2897,814]];
const icGrounds=[[1018,2837],[1279,2998],[1334,2899],[984,2684],[949,2742],[948,2806],[1028,2804]];
const crippenGrounds=[[2993,3341],[3069,3340],[3071,3287],[3183,3286],[3184,3447],[2993,3449]];
const crossingGrounds=[[2188,1904],[2328,1789],[2470,1897],[2441,2038],[2338,2049]];
export const campusGreens=[schoolGreen,circleGreen,taftGrounds,norwoodPark,edisonGrounds,onahanGrounds,
  resurrectionGrounds,medicalGrounds,theclaGrounds,icGrounds,crippenGrounds,crossingGrounds];
// Keep the school fields clear of trees and random playgrounds.
const parkingLots=[
  [2129,2264,104,22,-.59],[3040,930,126,66,.16],[219,1773,212,71,.03],
  [198,2594,83,166,-.07],[656,2708,126,135,0],[418,2865,150,54,0],
  [326,1399,34,92,0],[3645,3450,131,57,0],[2242,1909,66,37,.62]
];
export const recreation=[
  [305,2815,49,49,0],[369,1790,77,145,0],
  [2160,2133,224,114,.17],[1989,2216,52,72,.29],[2175,2242,32,38,-.55],[2055,2212,28,24,.3],
  [192,1398,172,100,0],[3507,1200,121,120,0],[515,1880,165,296,0],
  [3586,2771,177,167,-.62],[3514,2926,100,96,0],[4044,3382,156,219,0],
  [3870,3401,118,98,0],[3779,3315,84,142,.33],[3325,2643,84,66,.2]
];
export const equipment=[
  ['swings',2175,2242,-.55],['slide',2055,2212,.3],
  ['hoop',1980,2186,.29],['hoop',1993,2229,pi+.29],
  ['tree',1995,2381],['tree',2086,2422],['tree',2060,2393],
  ['tree',2160,2176],['tree',2235,2144],['tree',2263,2109],
  ['bench',2026,2362,.18],['ball',3493,1192],['ball',171,1402],
  ['ball',515,1849],['bench',458,1921,pi/2],['bench',3119,3410],['bench',3511,2790],
  ['ball',375,1834],['slide',3322,2645,.2],['bench',304,1420,pi/2],
  ['car',2112,2250,pi/2-.59],['car',2147,2273,pi/2-.59],['car',3031,910,1.73],
  ['car',191,2530,pi/2],['car',632,2654,pi/2],['car',194,1749,pi/2],['bench',2160,2216],['ball',2159,2157],
  ['ball',1988,2202],['bike',2111,2358],['ball',3536,2738],['ball',3614,2801],
  ['ball',3515,2923],['ball',4037,3380],['ball',3771,3280],['dog',3326,2636],['dog',3347,2657],
  ['bench',3312,2660],['ball',3303,2637]
];

const walk='#e2d4b9',paving='#858893';
const campusPaths=[
  [6,walk,[[1953,2256],[1991,2358],[2035,2353],[2114,2370],[2148,2397]]],
  [6,walk,[[2072,2347],[2069,2360]]],
  [5,walk,[[2150,2329],[2197,2363]]],
  [24,paving,[[2002,2281],[2072,2258],[2108,2266],[2168,2307]]],
  [7,walk,[[303,1337],[304,1456],[461,1453]]],
  [7,walk,[[3469,1283],[3599,1281],[3615,1411],[3466,1415],[3445,1283],[3469,1283]]],
  [14,paving,[[213,1846],[337,1880],[397,1930],[410,1971],[309,2119]]],
  [12,paving,[[2941,889],[2951,965],[3108,938]]],
  [7,walk,[[2295,1834],[2261,1892],[2301,1940],[2353,1906]]],
  [5,walk,[[2990,3387],[3040,3387],[3093,3373],[3146,3373],[3146,3414],[3040,3414]]],
  [20,paving,[[130,2884],[138,2499],[273,2396],[394,2452],[492,2503],[597,2486]]],
  [16,paving,[[138,2760],[242,2740],[258,2670],[364,2516],[487,2536],[601,2632],[603,2817]]],
  [13,paving,[[242,2740],[255,2804],[438,2842],[603,2817],[731,2809]]],
  [6,walk,[[3274,2590],[3330,2633],[3355,2754],[3400,2822],[3468,2902],[3490,3027]]],
  [6,walk,[[3384,2764],[3468,2733],[3545,2639]]],
  [6,walk,[[3558,2647],[3500,2746],[3513,2792],[3635,2881],[3676,2937]]],
  [7,walk,[[3495,2740],[3384,2794],[3362,2859]]],
  [6,walk,[[3550,3165],[3650,3204],[3743,3221],[3801,3232],[3840,3373],[3742,3415],[3568,3472]]],
];
// Reserve paths after placing landmarks so a walk can connect to a doorway.
export function reserveGrounds(mark){
  for(const zone of parkingLots)mark(...zone);
  mark(2042,2159,137,15,-1.06);
  mark(2052,2232,67,20,.68);
  for(const [width,,pts] of campusPaths){
    for(let j=1;j<pts.length;j++){
      const [x,y]=pts[j-1],[u,v]=pts[j];
      mark((x+u)/2,(y+v)/2,Math.hypot(u-x,v-y),width,Math.atan2(y-v,u-x));
    }
  }
}

const forecourts=new Set(['gyros','wash','vet','music','ace','seven','norwoodDiner','mobil','post','engine119']);
export function paintFrontage(g,k,w,d){
  if(!forecourts.has(k))return;
  const bay=k==='engine119'||k==='wash';
  const depth=bay?14:10;
  g.fillStyle=bay?'#a2a5a7':'#838997';
  g.fillRect(-w/2,d/2-2,w,depth);
  g.fillStyle=bay?'#ffd053':'#ffefc8';
  for(const x of (bay?[-w/2,0,w/2]:[-21,-7,7,21]))g.fillRect(x,d/2,1.4,depth-2);
  if(k==='mobil'){
    g.fillStyle='#939aa1';g.fillRect(-w/2,-d/4,w,d*.75);
    g.fillStyle=gold;
    for(const x of [-21,0,21])g.fillRect(x-5,6,10,2);
  }
}

export function paintParks(g){
  function lot(x,y,angle,draw){
    g.save();g.translate(x,y);g.rotate(angle);draw();g.restore();
  }
  function pitch(x,y,w,d,a){
    lot(x,y,a,()=>{
      g.fillStyle='#459f60';g.fillRect(-w/2,-d/2,w,d);
      g.fillStyle='#65b96b';
      for(let i=0;i<10;i+=2)g.fillRect(-w/2+i*w/10,-d/2,w/10,d);
      g.lineWidth=1.8;g.strokeStyle='#f8fff2';g.strokeRect(-w/2,-d/2,w,d);
      g.fillStyle='#fff';
      for(let i=-4;i<=4;i++)g.fillRect(i*w/10,-d/2,1.5,d);
      for(const j of [-1,1]){
        g.fillStyle='#164690';g.fillRect(j*(w/2-11)-11,-d/2,22,d);
        lot(j*(w/2-11),0,j*Math.PI/2,()=>{
          g.fillStyle='#fff';g.font='bold 17px sans-serif';g.textAlign='center';g.fillText('TAFT',0,6);
        });
      }
    });
  }
  function diamond(x,y,a,r){
    lot(x,y,a,()=>{
      g.fillStyle='#dfb078';g.beginPath();g.moveTo(0,0);
      g.arc(0,0,r,-Math.PI*.75,-Math.PI*.25);g.closePath();g.fill();
      const q=r*.45;
      lot(0,0,-Math.PI/4,()=>{
        g.fillStyle='#87b95d';g.fillRect(5,-q+5,q-10,q-10);
        g.lineWidth=1.5;g.strokeStyle=white;g.strokeRect(0,-q,q,q);
        for(const i of [0,q])for(const j of [0,-q]){g.fillStyle=white;g.fillRect(i-2,j-2,4,4);}
      });
    });
  }
  function path(width,color,pts){
    g.lineWidth=width;g.strokeStyle=color;g.lineCap=g.lineJoin='round';g.beginPath();
    for(const [x,y] of pts)g.lineTo(x,y);
    g.stroke();
  }
  function court(x,y,a){
    lot(x,y,a,()=>{
      g.fillStyle=paving;g.fillRect(-27,-36,54,72);
      g.fillStyle='#95a8ae';g.fillRect(-24,-33,48,48);
      g.strokeStyle=white;g.lineWidth=1.5;g.strokeRect(-24,-33,48,48);
      g.beginPath();g.arc(0,-9,6,0,pi*2);g.stroke();
      for(const s of [-1,1]){
        g.strokeRect(-6,s*17-15,12,12);
        for(let i=0;i<2;i++){
          g.fillStyle=i===(s>0?1:0)?white:'#e57b57';g.fillRect(s*5-5,17+9*i,10,9);
        }
      }
    });
  }
  // The fan-shaped school's front steps face the south walk. Keep the north
  // lawn open between the turnaround and East Circle Avenue.
  g.save();
  for(const segment of campusPaths)path(...segment);
  g.beginPath();g.moveTo(2010,2099);g.bezierCurveTo(2046,2156,2113,2246,2003,2252);
  g.lineWidth=15;g.strokeStyle='#c8bba7';g.stroke();
  court(1989,2216,-.29);
  lot(2053,2215,-.3,()=>{g.fillStyle='#dfb471';g.fillRect(-19,-11,38,22);});
  lot(2175,2242,.55,()=>{
    g.fillStyle='#386e75';g.fillRect(-24,-15,48,30);
    g.lineWidth=2;g.strokeStyle=cream;g.strokeRect(-24,-15,48,30);
  });
  // Edison, Onahan and Resurrection. The latter has a running track and
  // two diamonds west of it, with school buildings nearer Talcott.
  diamond(114,1361,2.3,62);diamond(3449,1157,2.3,55);
  diamond(373,1745,2.3,51);diamond(381,1831,2.3,50);
  lot(515,1880,0,()=>{
    for(let i=0;i<=4;i++){
      const r=66-4*i;
      g.beginPath();g.arc(0,-69,r,pi,pi*2);g.arc(0,69,r,0,pi);g.closePath();
      g.fillStyle=i===4?'#78ae62':'#6c5260';g.fill();
      g.strokeStyle='#ddcdb7';g.lineWidth=.9;g.stroke();
    }
  });
  // Resurrection Medical Center landing pad.
  lot(305,2815,0,()=>{
    g.fillStyle='#c75947';g.beginPath();g.arc(0,0,22,0,pi*2);g.fill();
    g.fillStyle=white;g.fillRect(-10,-11,5,22);g.fillRect(5,-11,5,22);g.fillRect(-9,-2,18,4);
  });
  // Fieldhouse, pool deck and ball fields. Leave room for the paths
  // between the diamonds and the paved tennis area.
  pitch(4044,3408,165,90,pi/2);
  for(const [x,y,a] of [[3768,3281,.58],[3784,3355,-.28]])lot(x,y,a,()=>{
    g.fillStyle='#648298';g.fillRect(-32,-31,64,62);
    g.strokeStyle=white;g.lineWidth=1.2;
    for(const i of [-1,1]){
      g.strokeRect(i*15-12,-25,24,50);
      g.strokeRect(i*15-9,-13,18,26);
    }
    g.fillStyle=slate;g.fillRect(-32,-1,64,2);
  });
  diamond(3570,2704,pi,75);diamond(3650,2842,-.5,74);
  diamond(3494,2960,.3,80);diamond(3870,3437,0,79);
  lot(3325,2643,-.2,()=>{g.strokeStyle='#396c45';g.lineWidth=3;g.strokeRect(-42,-33,84,66);});
  for(const [x,y,w,d,a] of parkingLots)lot(x,y,-a,()=>{
    g.fillStyle=paving;g.fillRect(-w/2,-d/2,w,d);
    g.fillStyle='#f6e9cb';
    for(let z=-d/2;z<d/2-16;z+=39)for(let i=-w/2+3;i<w/2;i+=14)g.fillRect(i,z,1.4,18);
  });
  g.restore();

}

// Use the surveyed middle track. All cars share one motion curve so they stop
// together at the platform and stay coupled even after one gets gobbled.
export function railService(track,station){
  const [[x,y],[u,v]]=track,length=Math.hypot(u-x,v-y),dx=(u-x)/length,dy=(v-y)/length;
  // Measure along the track so the train stops alongside a slightly offset platform.
  const platform=station?(station.x-x)*dx+(station.y-y)*dy:(2635-x)/dx;
  const stop=Math.min(length-10,platform+78),total=length+360,speed=125,brake=1.8,dwell=4;
  const approach=stop/speed-brake/2,depart=approach+brake+dwell;
  const period=total/speed+brake+dwell;
  let elapsed=0,distance=0;
  function tick(dt){
    elapsed=(elapsed+dt)%period;
    const t=elapsed-depart;
    if(elapsed<approach)distance=speed*elapsed;
    else if(t<-dwell)distance=stop-speed*(t+dwell)**2/(2*brake);
    else if(t<0)distance=stop;
    else if(t<brake)distance=stop+speed*t*t/(2*brake);
    else distance=stop+speed*(t-brake/2);
  }
  function position(o){
    const d=distance-o.carIndex*68;
    o.x=x+dx*d;o.y=y+dy*d;o.yaw=-Math.atan2(dy,dx);
  }
  return {tick,position};
}

export {block, entrance, hip, sideLights, inscription, stationBuilding, engineHouse, church, fieldhouse, tennis, fuel, prairie};
