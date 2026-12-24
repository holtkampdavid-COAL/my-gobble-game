// Local landmarks are single edible meshes, including rooftop signs and details.
import * as THREE from '../vendor/three.module.min.js';
import {block, entrance, hip, sideLights, inscription, stationBuilding, engineHouse,
  church, fieldhouse, tennis, fuel, prairie} from '../norwood.js?v=42';

const cream='#ffeac7',slate='#425068',brick='#ac503a',white='#fff8e7',glass='#224f70',
  red='#d93832',gold='#ffcc30',blue='#2369ac',green='#168056',copper='#54958b';
const model=(w,d,h,icon,build)=>({w,d,h,icon,build});
function cross(p,x,y,z){
  p.box(1.5,10,1.5,gold,x,y,z);p.box(7,1.5,1.5,gold,x,y+6,z);
}
function sign(p,text,x,y,z,width,color){
  p.box(width,7,1.6,color,x,y,z);
  inscription(p,text,x,y+3.6,z+1,width-3,4,white);
}
function classroom(p,x,z,w,d,n,c){
  block(p,w,d,n,c,x,z);
  for(const side of [-1,1])for(let i=-d/2+5;i<d/2-2;i+=8)
    for(let j=0;j<n;j++)p.box(1,5,4,glass,x+side*w/2,4+j*10,z+i);
  for(let i=0;i<Math.floor(w/32);i++){
    p.box(8,2,6,slate,x-w/2+12+22*i,n*10+5,z);
    p.box(7,1,5,'#dbe3e5',x-w/2+12+22*i,n*10+7,z);
  }
}
export function school(text,color,shape){
  const wall=shape==='sj'?'#c27250':shape==='smow'?'#d6b680':shape==='qas'?'#ae7758':brick;
  return model(104,67,42,'🏫',p=>{
    if(shape==='sj'){
      // Classrooms wrap the central courtyard on Touhy.
      for(const s of [-1,1])classroom(p,0,20*s,100,17,2,wall);
      classroom(p,-40,0,20,23,2,wall);classroom(p,42,0,16,23,1,wall);
      p.box(63,1,23,'#83ba72');
    }else if(shape==='smow'){
      classroom(p,-12,-13,78,33,2,wall);classroom(p,29,2,42,53,2,wall);
      classroom(p,-5,15,26,22,1,cream);
    }else{
      classroom(p,0,-8,100,41,shape==='qas'?2:3,wall);
      for(const s of [-1,1])classroom(p,s*38,18,24,21,2,wall);
      classroom(p,0,20,28,17,2,cream);
      if(shape==='qas')cross(p,0,29,21);
    }
    entrance(p,0,28,color);sign(p,text,0,13,29,26,color);
    for(const x of [-10,10])p.box(2.5,22,2.5,cream,x,0,29);
    p.cyl(.55,.65,28,8,white,-25,0,31);p.box(11,6,.8,color,-20,21,31);
  });
}
export function parish(style){
  // The long gray basilica on Sauganash, wide wedge on Touhy and warm brick
  // church on Hiawatha have different frontages and roof profiles.
  const q=style==='qas',s=style==='sj',wall=q?'#dfcdb0':s?'#dfae7a':'#ac6546';
  const roof=q?'#617481':s?'#848596':'#65564e',length=q?96:90;
  if(!q)return model(66,105,s?57:52,'⛪',p=>{
    block(p,54,92,2,wall);
    const ridge=s?7:14;
    for(let i=0;i<10;i++)p.box(54-i*5.4,ridge/10+.15,92,wall,0,24+i*ridge/10);
    for(const side of [-1,1]){
      p.box(31,2,97,roof,side*14,23+ridge/2,0,0,0,-side*Math.atan2(ridge,28));
      for(let i=-4;i<=4;i++){
        p.box(1.5,14,5,glass,side*27,6,i*10);
        p.box(1.7,1.3,5,cream,side*27,11,i*10);
        p.box(3,23,2,cream,side*27,0,i*10-4);
      }
    }
    p.box(40,17,2,cream,0,0,46);
    for(const x of [-12,0,12]){
      p.box(9,13,2,glass,x,0,47);
      p.box(1,13,2.5,gold,x,0,47);
    }
    p.box(43,2,9,slate,0,13,48);
    if(s){
      p.box(20,14,14,wall,0,22,35);
      for(const x of [-6,0,6])p.box(3,8,14.5,glass,x,27,35);
      p.cyl(0,15,9,4,slate,0,36,35);cross(p,0,45,35);
    }else{
      p.box(17,24,2,cream,0,8,46);p.box(13,21,2,glass,0,10,47);
      cross(p,0,19,49);
      p.box(9,41,9,cream,-25,0,39);p.box(10,2,10,copper,-25,40,39);
      cross(p,-25,42,39);
    }
  });
  return model(66,105,102,'⛪',p=>{
    const z=length/2;
    block(p,42,length,3,wall);
    const top=34;
    for(let j=0;j<13;j++)p.box(42-j*3.1,1.5,length,wall,0,top+j*1.25);
    for(const side of [-1,1]){
      p.box(28,2,length+3,roof,side*11,top+7,0,0,0,-side*.65);
      p.box(9,15,length-6,wall,25*side,0);
      p.box(12,2,length-4,roof,25*side,16,0,0,0,-side*.36);
      for(let i=0;i<7;i++){
        const v=-z+7+i*(length-14)/6;
        p.box(3,top+4,2.4,cream,side*22,0,v);
        p.box(3,17,2.4,cream,side*30,0,v);
        p.box(1,10,6,glass,side*29.7,4,v+4);
        p.box(1,top-18,5,glass,side*21.2,18,v+4);
      }
    }
    p.box(34,top,2,wall,0,0,z);
    for(const x of [-9,0,9]){
      p.box(8,14,2,cream,x,0,z+1);p.box(6,11,2,'#6f3829',x,0,z+2);
      p.box(.6,11,1,gold,x,0,z+3);
    }
    for(const [r,c,d] of [[8,cream,1.5],[6.8,glass,2],[5.4,'#6ebeda',2.5]])
      p.add(new THREE.CircleGeometry(r,24),c,0,top-3,z+d);
    for(let i=0;i<6;i++)p.box(.65,13,.5,cream,0,top-9.5,z+3,0,0,i*Math.PI/6);
    for(const x of [-16,16])p.box(3,top+5,4,cream,x,0,z-1);
    cross(p,0,top+16,z);
    {
      // Square limestone belfry, pinnacles and a tall octagonal spire.
      p.box(19,62,19,wall,-21,0,-28);
      for(const h of [35,46,59])p.box(21,2,21,cream,-21,h,-28);
      for(let i=-1;i<=1;i++){
        p.box(3,10,19.6,glass,-21+i*5,48,-28);p.box(19.6,10,3,glass,-21,48,-28+i*5);
      }
      for(const x of [-29,-13])for(const v of [-36,-20])p.cyl(0,3,12,4,slate,x,61,v);
      p.cyl(0,11,30,8,slate,-21,62,-28);cross(p,-21,91,-28);
    }
  });
}
export function hall(text,c=blue){
  return model(54,64,32,'🏀',p=>{
    block(p,52,55,2,'#bf7854');sideLights(p,52,55,2);entrance(p,0,27,c);
    sign(p,text,0,13,28,35,c);p.box(45,1,48,'#d2d6db',0,25);
    for(let x=-16;x<=16;x+=8)p.box(4,1,22,'#6c8d9f',x,26);
  });
}
export function store(text,c,icon,large=false){
  const w=large?92:50,d=large?58:38;
  return model(w+2,d+9,large?36:27,icon,p=>{
    const h=large?25:18;
    p.box(w,h,d,large?'#e3cead':'#c46f4e');
    p.box(w+1,2,d+1,cream,0,h);p.box(w-3,.6,d-4,'#8a8b91',0,h+2);
    for(const side of [-1,1]){
      p.box(w-5,10,1,glass,0,2,side*d/2);
      for(let x=-w/2+4;x<w/2-2;x+=8)p.box(1.5,12,1.6,white,x,0,side*d/2);
      p.box(9,3,7,slate,side*w*.25,h+2);p.box(8,1,6,'#c8d0d6',side*w*.25,h+5);
    }
    for(let i=0;i<12;i++)p.box(w/12,1.5,7,i%2?cream:c,(i-5.5)*w/12,11,d/2+3,0,.24);
    sign(p,text,0,h-5,d/2+1,w-3,c);
    if(large)for(let i=-2;i<=2;i++)p.box(12,1.2,23,c,i*14,h+2,-12);
    p.box(8,10,2,c,0,0,d/2);p.box(6,9,2,glass,0,0,d/2+.5);
  });
}
export function offices(text,c,n=5){
  return model(78,52,n*10+9,'🏢',p=>{
    block(p,76,44,n,c);sideLights(p,76,44,n);
    for(let x=-35;x<=35;x+=14)p.box(2,n*10+5,46,cream,x);
    entrance(p,0,22,slate);sign(p,text,0,13,23,40,slate);
    p.box(27,4,18,slate,10,n*10+5);
  });
}
export const chapel=model(54,80,66,'⛪',church('#c99266',slate,65,42,15));
export const lodge=model(90,86,31,'🏡',fieldhouse);
export const court=model(72,100,9,'🎾',tennis);
export const gas=model(67,43,23,'⛽',fuel);
export const historic=model(40,74,39,'🏠',prairie);
export const trainStop=name=>model(98,36,31,'🚉',p=>stationBuilding(p,name));
export const engine=model(64,46,42,'🚒',p=>engineHouse(p,79));
export const pavilion=model(52,42,24,'🧺',p=>{
  p.box(50,1,40,cream);
  for(const side of [-1,1])for(let i=-1;i<=1;i++)p.box(2,14,2,brick,i*20,0,side*15);
  hip(p,48,38,15,8,copper);
  for(const z of [-6,6])p.box(30,4,6,'#9c6346',0,0,z);
});
export const tower=model(47,47,105,'🗼',p=>{
  const t=new p.constructor();
  t.cyl(15,15,81,32,'#e5d5b8');
  for(let j=0;j<7;j++){
    t.cyl(17,17,2,32,white,0,12*j);
    for(let i=0;i<16;i++){
      const a=i*Math.PI/8;
      t.box(3.8,7,1,slate,15*Math.sin(a),12*j+2,15*Math.cos(a),a);
      t.cyl(.85,.85,10,6,white,15.6*Math.sin(a+.196),12*j+2,15.6*Math.cos(a+.196));
    }
  }
  t.cyl(17,17,2,32,white,0,82);t.cyl(11,11,10,24,cream,0,84);
  for(let i=0;i<8;i++)t.box(3,7,22.3,slate,0,85,0,i*Math.PI/8);
  t.cyl(12,12,2,24,white,0,94);
  p.add(t.build(),null,0,1,0,0,0,.095);
});
export const memorial=model(31,31,32,'⭐',p=>{
  for(let i=0;i<3;i++)p.cyl(15-3*i,15-3*i,2,12,cream,0,2*i);
  p.box(9,13,9,slate,0,6);p.cyl(0,8,6,4,copper,0,19);
  p.ball(3,gold,0,27);
});
export const playground=model(48,40,23,'🛝',p=>{
  p.box(48,1,40,'#dda378');
  for(const x of [-7,7])for(const z of [-6,6])p.cyl(1,1,14,6,blue,x,0,z);
  p.box(16,2,15,gold,0,8);p.cyl(0,14,8,4,red,0,15);
  p.box(7,1,15,gold,0,5,12,0,.62);
  for(let i=0;i<7;i++)p.box(7,.7,1.3,green,12-i*.8,1+i,-3);
});
export const puttingGreen=model(58,42,23,'⛳',p=>{
  p.ball(22,'#70b643',0,0,0,2,1.3,.12,.91);
  p.cyl(.6,.6,20,8,white,8,2);p.box(11,6,1,red,13,16);
  p.ball(2,white,-13,3);p.cyl(2,2,1,10,slate,8,2);
});
export const fountain=model(40,40,23,'⛲',p=>{
  p.cyl(20,20,3,24,cream);p.cyl(18,18,1,24,'#58caea',0,3);
  p.cyl(2,5,10,12,cream,0,3);p.cyl(9,4,3,16,white,0,12);
  p.cyl(8,8,1,16,'#58caea',0,15);p.ball(3,'#b3f2ff',0,19);
});
export const ballpark=model(71,64,24,'⚾',p=>{
  p.box(70,.7,62,'#74b64a');p.box(35,.4,35,'#f7b77a',0,.8,0,Math.PI/4);
  for(const [x,z] of [[21,0],[-21,0],[0,21],[0,-21]])p.box(4,.8,4,white,x,1,z);
  for(const x of [-26,26])p.cyl(.8,1,23,8,gold,x,0,-28);
  for(let i=0;i<4;i++)p.box(39,2,3,blue,0,2*i,-20-3*i);
});
export const trailGate=model(31,18,22,'🚲',p=>{
  for(const x of [-12,12])p.box(2,18,2,'#73472a',x);
  p.box(29,2,5,cream,0,18);sign(p,'TRAIL',0,10,1,23,green);
  for(const x of [-4,4])p.add(new THREE.TorusGeometry(3,.65,5,10),slate,x,3,4);
  p.box(8,1,1,red,0,5,4);
});
