import * as THREE from './vendor/three.module.min.js';

// Local X follows Talcott. The front doors face northeast across the avenue.
const front=Math.PI-.552;
export const landmarks=[
  ['icSchool',1147,2852,front],['icChurch',1359,2995,front],
  ['icGym',1060,2798,front],['icAnnex',1223,2924,front],
  ['hospital',408,2622,front],['school',3650,3253,.33],['depot',2612,1815,-.69]
];
export const parking=[1262,2903,130,78,front],field=[1199,3035,140,120,0];
const brick='#a34d35', dark='#743d32', stone='#ffe2b2', trim='#fff3da', roof='#c7cbd0',
      navy='#093976', pane='#42749b', gold='#ffc344';
function cross(p,y,z,x=0){
  p.box(1.7,12,1.7,trim,x,y,z);
  p.box(8,1.7,1.7,trim,x,y+7,z);
}
function wing(p,w,d,h,x,z,col=brick){
  p.box(w,h,d,col,x,0,z);
  p.box(w+1,3,d+1,stone,x,0,z);
  p.box(w+1,1.6,d+1,trim,x,h-1,z);
  p.box(w-2,1,d-2,roof,x,h-.25,z);
}
function windowRow(p,x,y,z,n,spacing=8){
  for(let i=0;i<n;i++){
    const u=x+(i-(n-1)/2)*spacing;
    p.box(5.6,8,1,navy,u,y,z);
    p.box(5,5,1.1,pane,u,y+.4,z);
    p.box(.45,8,1.3,stone,u,y,z);
    p.box(6.7,.9,1.5,trim,u,y-.65,z);
  }
}
// Raised interlocking IC roundel, kept horizontal so it reads during the flyover.
function roundel(p,y){
  p.cyl(15,15,1,40,trim,0,y,4);
  p.cyl(14,14,1,40,navy,0,y+.5,4);
  p.box(3.6,.6,20,trim,0,y+1.5,4);
  for(const z of [-6,14])p.box(10,.6,2,trim,0,y+1.5,z);
  const arc=new THREE.TorusGeometry(7,1.35,6,32,Math.PI*1.56);
  arc.rotateZ(Math.PI*.22);
  p.add(arc,trim,0,y+2,4,-Math.PI/2,0,0,1,1,.45);
}
export const campus={
  icSchool(p){
    wing(p,104,37,32,0,9);
    wing(p,32,31,29,4,-18,dark);
    for(const x of [-34,34]){
      for(const y of [6,19])for(const z of [27.6,-9.6])windowRow(p,x,y,z,4);
      for(const u of [-16,16])p.box(2,30,2,stone,x+u,2,28);
      p.box(34,1.3,2,stone,x,16,28);
      p.box(9,3,7,'#a0a8af',x,33,5);
      p.box(7,1,5,'#687489',x,36,5);
    }
    wing(p,34,41,37,0,10);
    for(const x of [-10,0,10]){
      for(const [r,c,z] of [[4.6,trim,30.7],[3.5,navy,31.3]]){
        p.box(r*2,16,1,c,x,10,z);
        p.add(new THREE.CylinderGeometry(r,r,1,24),c,x,26,z,Math.PI/2);
      }
      p.box(.65,18,1,stone,x,10,32);
      p.box(7,.9,1,stone,x,18,32);
      p.box(7,9,1,dark,x,1,31);
      p.box(5,4,1,pane,x,5,31.6);
    }
    p.box(32,2,5,trim,0,9,31);
    p.box(34,1,5,stone,0,0,31);
    cross(p,37,24);
    roundel(p,38);
  },
  icGym(p){
    wing(p,54,65,27,0,0,dark);
    for(const z of [-33,33]){
      windowRow(p,0,14,z,6);
      p.box(16,12,1,navy,0,0,z);
    }
    for(const x of [-27,27])for(let z=-29;z<32;z+=10)p.box(2,27,2,stone,x,0,z);
  },
  icAnnex(p){
    wing(p,52,37,19,0,0);
    for(const z of [-19,19])windowRow(p,0,6,z,6);
    p.box(11,4,8,'#939dac',10,20,1);
  },
  icChurch(p){
    // Pale masonry nave, lower side aisles and curved wall of blue glass.
    wing(p,44,89,35,-6,-8,'#e5c190');
    wing(p,19,36,18,24,-34,'#d6ae84');
    wing(p,10,84,17,-28,-9,'#e2c698');
    for(const x of [-28,16])for(let z=-46;z<=27;z+=9){
      p.box(1.5,11,5,navy,x,20,z);
      p.box(2.5,33,1.4,trim,x,0,z+3.5);
    }
    p.cyl(16.5,16.5,34,36,navy,-6,0,34);
    const glass=['#1759a2','#53b3d3','#1b4088','#3395bd'];
    for(let i=-9;i<=9;i++){
      const a=i*Math.PI/18, x=-6+Math.sin(a)*16.6,z=34+Math.cos(a)*16.6;
      for(let j=0;j<4;j++)p.box(2.8,5.1,.9,glass[(i+9+j)%4],x,11+j*5.5,z,a);
      p.box(.8,33,1.6,trim,x+1.4*Math.cos(a),0,z-1.4*Math.sin(a),a);
    }
    p.cyl(18,18,2.4,36,trim,-6,33.5,34);
    p.box(57,2,9,stone,-2,10,40);
    for(const x of [-28,21])p.box(2,10,2,trim,x,0,43);
    p.cyl(9,9,6,16,'#758c84',-6,36,32);
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6;
      p.box(1,6,1,trim,-6+9*Math.sin(a),36,32+9*Math.cos(a));
    }
    p.ball(10,'#579788',-6,42,32,2,1,.74,1);
    p.cyl(1.3,2,3,12,gold,-6,48,32);
    cross(p,50,32,-6);
  },
  depot(p){
    wing(p,58,22,14,0,0);
    for(const z of [-11,11])windowRow(p,0,4,z,6);
    for(const sign of [-1,1])p.box(64,3,18,'#425b59',0,17,sign*8,0,sign*.4);
    p.box(25,5,1,navy,0,11,12);
  }
};
export function paintCampus(g){
  const [x,y,w,d,yaw]=parking;
  g.save();g.translate(x,y);g.rotate(-yaw);
  g.fillStyle='#858f9d';g.fillRect(-w/2,-d/2,w,d);
  g.fillStyle='#fff1cc';
  for(let i=-60;i<=60;i+=12)for(const z of [-37,16])g.fillRect(i,z,1.4,21);
  g.restore();
  g.save();g.translate(field[0],field[1]);
  g.fillStyle='#85be72';g.fillRect(-70,-60,140,120);
  g.strokeStyle='#f6f1d9';g.lineWidth=2;g.strokeRect(-59,-36,118,80);
  g.strokeRect(-59,-15,18,36);g.strokeRect(41,-15,18,36);
  g.beginPath();g.moveTo(0,-36);g.lineTo(0,44);g.stroke();
  g.beginPath();g.arc(0,4,14,0,Math.PI*2);g.stroke();
  g.restore();
}

let hat;
export function cowboyHat(){
  if(hat)return hat.clone();
  hat=new THREE.Group();
  function part(geo,color,y,z=0){
    const m=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color,roughness:.75}));
    m.position.set(0,y,z);hat.add(m);
  }
  function bend(geo,curve){
    const a=geo.attributes.position;
    for(let i=0;i<a.count;i++)a.setY(i,a.getY(i)+curve(a.getX(i),a.getY(i),a.getZ(i)));
    geo.computeVertexNormals();return geo;
  }
  for(const [r,y,c] of [[.98,0,'#823816'],[.96,.052,'#ffac35']])
    part(bend(new THREE.CylinderGeometry(r,r,.065,48).scale(1,1,.56),x=>.39*x*x*x*x),c,y);
  const crown=new THREE.CylinderGeometry(.46,.59,.61,36,4).scale(1,1,.72);
  part(bend(crown,(x,y,z)=>y>.25?.07-.22*Math.exp(-20*x*x):0),'#dc8026',.34);
  part(new THREE.CylinderGeometry(.578,.604,.15,40).scale(1,1,.725),navy,.19);
  const star=new THREE.Shape();
  for(let i=0;i<10;i++){
    const r=i%2?.10:.21,a=i*Math.PI/5;
    star[i?'lineTo':'moveTo'](Math.sin(a)*r,Math.cos(a)*r);
  }
  star.closePath();
  part(new THREE.ExtrudeGeometry(star,{depth:.034,bevelEnabled:false}),gold,.32,.45);
  hat.position.set(0,.82,-1.18);hat.rotation.x=-.19;
  return hat;
}
