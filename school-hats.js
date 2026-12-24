import * as THREE from './vendor/three.module.min.js';
import {cowboyHat} from './ic-campus.js?v=37';

const hats=new Map();
const navy='#102350',gold='#ffbb24',lemon='#fff277',steel='#d6eeff',blue='#63d9ff';
// Share geometry and materials across rounds, like the original Cowboy.
export function schoolHat(id){
  if(id==='ic')return cowboyHat();
  if(hats.has(id))return hats.get(id).clone();
  const hat=new THREE.Group(),materials=new Map();
  function part(shape,color,x=0,y=0,z=0){
    if(!materials.has(color))materials.set(color,new THREE.MeshStandardMaterial({color,roughness:.42}));
    const mesh=new THREE.Mesh(shape,materials.get(color));
    mesh.position.set(x,y,z);hat.add(mesh);
    return mesh;
  }
  function badge(path,color,depth,z=0,bevel=.018){
    return part(new THREE.ExtrudeGeometry(path,{depth,bevelThickness:bevel,bevelSize:bevel,
      bevelSegments:2,curveSegments:10}),color,0,0,z);
  }
  function plate(points,color,depth,z){
    const path=new THREE.Shape(points.map(([x,y])=>new THREE.Vector2(x,y)));
    path.closePath();return badge(path,color,depth,z);
  }
  const ball=(x,y,z,r,c)=>part(new THREE.SphereGeometry(r,12,8),c,x,y,z);
  if(id==='queens'){
    // Halo and a raised gold fleur-de-lis, with a dark border for bright roads.
    part(new THREE.TorusGeometry(.76,.067,10,52), '#e88914',0,.59,-.27).scale.y=.47;
    part(new THREE.TorusGeometry(.76,.035,10,52), lemon,0,.61,-.218).scale.y=.47;
    const lily=new THREE.Shape();
    lily.moveTo(0,.98);
    lily.bezierCurveTo(.06,.86,.29,.73,.077,.36);
    lily.bezierCurveTo(.23,.88,.79,.58,.41,.27);
    lily.bezierCurveTo(.44,.45,.24,.47,.16,.30);
    lily.quadraticCurveTo(.21,.17,.34,.14);
    lily.quadraticCurveTo(.20,.09,.10,.19);
    lily.lineTo(0,.015);lily.lineTo(-.10,.19);
    lily.quadraticCurveTo(-.20,.09,-.34,.14);
    lily.quadraticCurveTo(-.21,.17,-.16,.30);
    lily.bezierCurveTo(-.24,.47,-.44,.45,-.41,.27);
    lily.bezierCurveTo(-.79,.58,-.23,.88,-.077,.36);
    lily.bezierCurveTo(-.29,.73,-.06,.86,0,.98);
    badge(lily,navy,.10,-.075,.046);
    badge(lily,gold,.075,.035,.009);
    plate([[-.20,.275],[-.20,.32],[.20,.32],[.20,.275]],lemon,.055,.112);
    plate([[0,.43],[-.053,.71],[0,.86],[.035,.69]],lemon,.02,.12);
  }else{
    const trojan=id==='juliana',metal=trojan?gold:steel;
    const dome=new THREE.SphereGeometry(1,28,14,0,Math.PI*2,0,Math.PI/2);
    part(dome,metal,0,.085,-.10).scale.set(.665,.54,.53);
    part(new THREE.CylinderGeometry(.68,.7,.105,32).scale(1,1,.8),navy,0,.07,-.10);
    if(trojan){
      // Broad fan crest with raised ridges and brass brow guard.
      const plume=new THREE.Shape();
      plume.moveTo(-.36,.48);plume.bezierCurveTo(-.47,1.19,.66,1.18,.95,.47);
      plume.quadraticCurveTo(.61,.67,.51,.35);plume.quadraticCurveTo(.21,.65,-.36,.48);
      badge(plume,'#bb102d',.17,-.26);
      for(let i=0;i<7;i++){
        const a=.88-i*.257;
        part(new THREE.CapsuleGeometry(.048,.16,4,8),'#f3383d',.18-.54*Math.sin(a),.49+.37*Math.cos(a),-.065).rotation.z=a;
      }
      for(const side of [-1,1]){
        const wing=plate([[0,.07],[.31,.23],[.69,.19],[.70,-.16],[.57,-.25],[.55,.05],[.27,.07],[0,-.08]],'#e28318',.095,.29);
        wing.scale.x=side;
        ball(side*.61,.12,.40,.042,lemon);
      }
      plate([[0,.57],[.081,.44],[.06,.02],[0,-.19],[-.06,.02],[-.081,.44]],'#098843',.10,.35);
      ball(0,.10,.47,.059,lemon);
    }else{
      // Hinged visor and swept feather of the SMOW Knight.
      const feather=new THREE.Shape();
      feather.moveTo(-.10,.52);feather.bezierCurveTo(-.25,1.10,.43,1.2,.79,.75);
      feather.lineTo(.56,.77);feather.lineTo(.74,.59);feather.quadraticCurveTo(.3,.82,.07,.52);
      badge(feather,'#1378bf',.12,-.18);
      const tuft=new THREE.Shape();
      tuft.moveTo(-.08,.58);tuft.quadraticCurveTo(.07,1.24,.67,.8);tuft.quadraticCurveTo(.28,.91,-.08,.58);
      badge(tuft,blue,.09,-.04);
      ball(0,.56,-.03,.12,navy);
      plate([[-.69,.29],[0,.46],[.69,.29],[.58,.035],[0,-.075],[-.58,.035]],navy,.08,.34);
      plate([[-.65,.265],[0,.42],[.65,.265],[.56,.07],[0,-.025],[-.56,.07]],'#87bbdf',.07,.427);
      for(let i=-2;i<=2;i++){
        part(new THREE.CapsuleGeometry(.037,.19-.038*Math.abs(i),4,8),navy,i*.177,.19,.51).rotation.z=-i*.092;
      }
      for(const side of [-1,1])ball(side*.575,.19,.52,.076,gold);
    }
  }
  hat.position.set(0,.70,-1.11);hat.rotation.x=-.55;
  hats.set(id,hat);return hat;
}
