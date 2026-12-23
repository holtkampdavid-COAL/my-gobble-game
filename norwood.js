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
function school(wall,roofColor){
  return p=>{
    for(const side of [-1,1]){
      block(p,45,35,3,wall,side*33,-3);
      roof(p,side*33,35,-3,46,36,roofColor,8);
      p.box(3,38,4,cream,side*52,0,15);
    }
    block(p,32,48,3,wall,0,3);
    roof(p,0,35,3,33,48,roofColor,9);
    entrance(p,0,27,roofColor);
    p.cyl(5,5,5,10,cream,0,42,5);
    p.cyl(0,7,8,10,roofColor,0,47,5);
    p.box(2,5,2,gold,0,54,5);
    p.box(18,1,6,cream,0,0,36);
  };
}
function church(p){
  block(p,39,64,2,brick);
  roof(p,0,25,0,40,65,slate,12);
  block(p,17,18,4,cream,-11,28);
  p.cyl(0,13,26,4,green,-11,45,28);
  p.box(1,8,1,gold,-11,69,28);p.box(5,1,1,gold,-11,74,28);
  entrance(p,7,32,slate);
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
  p.box(17,1,22,'#dfcbb1',0,0,28);
  for(const s of [-1,1])p.ball(6,'#78b04f',s*12,4,30);
}
function crippen(p){
  for(const [x,w,h,z] of [[-19,39,23,-4],[16,33,34,2]]){
    p.box(w,h,35,'#f8e7cc',x,0,z);
    p.box(w+2,2,37,white,x,h-2,z);
    roof(p,x,h,z,w+1,36,'#505361',5);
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
function station(p){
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
  p.box(33,3,1,blue,0,12,15);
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
      }else if(feature==='books'){
        for(const [j,col] of [red,gold,blue,green].entries())p.box(5,11+j%2*4,8,col,j*6-9,21,5,0,0,j===3?-.25:0);
      }else if(feature==='wash'){
        for(const x of [-12,12]){p.box(18,14,2,slate,x,0,19);p.ball(6,sky,x,25,0);}
        p.ball(4,white,0,30,0);
      }
    }
  };
}
function firehouse(p){
  block(p,62,42,2,brick);
  for(const x of [-15,15]){
    p.box(24,17,2,cream,x,0,21);p.box(21,15,2,red,x,0,22);
    windows(p,x,7,23,3,6);
  }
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
  p.box(66,4,32,blue,0,18);p.box(67,1,33,red,0,21);p.box(66,1,32,white,0,22);
}
function diner(p){
  block(p,61,38,1,'#8acbd0');
  p.box(65,4,42,red,0,14);p.box(62,1,40,white,0,18);
  for(let i=-4;i<=4;i++)p.box(6,2,6,i%2?red:white,i*6,10,21,0,.35);
  p.cyl(5,4,10,14,white,0,19);p.cyl(4,4,1,14,wood,0,29);
  p.ball(3,white,6,25,0);
}
function civic(w,d,floors,color){
  return p=>{block(p,w,d,floors,color);entrance(p,0,d/2,blue);p.box(12,4,10,slate,12,floors*10+5,-6);};
}

// Anchors are local map coordinates. The nearest free playable lot is chosen at build time.
const avenue=-.65;
export const places=[
  ['npSchool','Norwood Park School',2076,2304,-.14,112,75,59,school('#c49b73','#755048')],
  ['crossing','Norwood Crossing',2362,1915,2.23,104,80,57,crossing],
  ['crippen','Noble–Seymour–Crippen House',3041,3390,-1.59,79,55,45,crippen],
  ['depot','Norwood Park Metra',2630,1816,avenue,98,36,31,station],
  ['seven','7-Eleven',2100,1250,.7,54,40,25,market(cream,green,'seven')],
  ['engine119','Engine 119',2673,2017,2.47,64,46,42,firehouse],
  ['roden','Roden Library',2753,1754,avenue,52,48,37,market('#e9c897',blue,'books')],
  ['post','Norwood Park Post Office',1724,1072,avenue,78,50,29,civic(77,42,2,'#eee2bd')],
  ['gyros',"Brandy’s Gyros",1410,1175,pi/2,52,48,32,market(cream,red,'food')],
  ['wash','Norwood Park Car Wash',2119,1393,avenue,52,48,34,market('#69ccde',blue,'wash')],
  ['vet','Avondale Animal Hospital',2336,1543,avenue,52,48,36,market('#72c1bf',green,'paw')],
  ['music','Flatts & Sharpe Music',2414,1516,avenue,52,48,40,market('#83b2cc','#352557','note')],
  ['norwoodDiner','The Norwood Restaurant',2605,1678,avenue,65,46,31,diner],
  ['ace','Gordon’s Ace Hardware',3666,2450,avenue,52,48,23,market('#bd4139',red)],
  ['mobil','Mobil',4175,2984,pi/2,67,33,23,fuel],
  ['thecla','St. Thecla',3005,846,0,41,77,77,church],
  ['edison','Edison Park School',274,1397,0,112,75,59,school('#b55136',slate)],
  ['resHS','Resurrection High School',415,1918,0,152,87,50,civic(151,78,4,'#c47454')],
  ['onahan','Onahan School',3526,1272,.16,112,75,59,school('#c6784d','#535969')],
  ['presbyterian','Norwood Park Presbyterian',1954,2683,2.25,41,77,77,church],
  ['lutheran','Norwood Park Lutheran',2155,2542,-.64,41,77,77,church],
  ['pool','Norwood Park Pool',3414,2720,.29,55,102,10,pool],
  ['fieldhouse','Norwood Park Fieldhouse',3404,2837,.29,90,60,29,civic(89,52,2,'#bd8663')],
  ['courts','Tennis Courts',3455,2945,.29,72,100,9,tennis],
  ['prairie','',2166,1645,pi-.65,40,74,39,prairie]
].map(([key,name,x,y,yaw,w,d,h,build])=>({key,name,x,y,yaw,w,d,h,build}));
export const models=Object.fromEntries(places.map(({key,build})=>[key,build]));
models.commuter=train;
export const stickers=places.filter(p=>p.name).map(({key,name})=>[key,name]);
stickers.push(['commuter','Metra Train']);

// These entire blocks stay free of residential lots. The small athletic-field
// polygons alone leave gaps through the school yard.
export const schoolGreen=[[1910,2146],[2017,2070],[2135,2020],[2210,2010],[2348,2033],
  [2408,2083],[2118,2460],[2020,2515],[1950,2360]];
export const circleGreen=[[1653,2163],[1908,2150],[1806,2255],[1712,2396],[1654,2504]];
export const taftGrounds=[[3536,3208],[3800,2985],[4210,3288],[4208,3490],[3565,3495]];
export const campusGreens=[schoolGreen,circleGreen,taftGrounds];
// Keep the school fields clear of trees and random playgrounds.
export const recreation=[
  [2160,2160,157,91,.17],[2011,2200,89,80,.2],[2206,2244,74,56,-.4],
  [3586,2771,177,167,-.62],[3514,2926,100,96,0],[4044,3382,156,219,0],
  [3912,3360,94,105,0],[3325,2643,84,66,.2]
];
export const equipment=[
  ['swings',2190,2240],['slide',2224,2251],['bench',2170,2220],['ball',2159,2157],
  ['ball',1988,2202],['bike',2111,2358],['ball',3536,2738],['ball',3614,2801],
  ['ball',3515,2923],['ball',4037,3380],['dog',3326,2636],['dog',3347,2657],
  ['bench',3312,2660],['ball',3303,2637]
];

export function paintParks(g){
  function lot(x,y,angle,draw){
    g.save();g.translate(x,y);g.rotate(angle);draw();g.restore();
  }
  function pitch(x,y,w,d,a,football=false){
    lot(x,y,a,()=>{
      g.fillStyle='#459f60';g.fillRect(-w/2,-d/2,w,d);
      g.fillStyle='#65b96b';
      for(let i=0;i<10;i+=2)g.fillRect(-w/2+i*w/10,-d/2,w/10,d);
      g.lineWidth=1.8;g.strokeStyle='#f8fff2';g.strokeRect(-w/2,-d/2,w,d);
      g.fillStyle='#fff';
      if(football){
        for(let i=-4;i<=4;i++)g.fillRect(i*w/10,-d/2,1.5,d);
        for(const j of [-1,1]){
          g.fillStyle='#164690';g.fillRect(j*(w/2-11)-11,-d/2,22,d);
          lot(j*(w/2-11),0,j*Math.PI/2,()=>{
            g.fillStyle='#fff';g.font='bold 17px sans-serif';g.textAlign='center';g.fillText('TAFT',0,6);
          });
        }
      }else{
        g.fillRect(-1,-d/2,2,d);
        g.beginPath();g.arc(0,0,13,0,Math.PI*2);g.stroke();
        for(const j of [-1,1])g.strokeRect(j*(w/2-9)-9,-20,18,40);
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
  pitch(2160,2160,144,76,-.17);
  pitch(4044,3382,213,121,Math.PI/2,true);
  diamond(1987,2223,.6,58);
  diamond(3570,2704,pi,75);diamond(3650,2842,-.5,74);
  diamond(3494,2960,.3,80);diamond(3912,3406,0,74);
  lot(2206,2244,.4,()=>{g.fillStyle='#f4b759';g.fillRect(-37,-23,74,46);});
  lot(3325,2643,-.2,()=>{g.strokeStyle='#396c45';g.lineWidth=3;g.strokeRect(-42,-33,84,66);});
}

// Use the surveyed middle track. All cars share one motion curve so they stop
// together at the platform and stay coupled even after one gets gobbled.
export function railService(track){
  const [[x,y],[u,v]]=track,length=Math.hypot(u-x,v-y),dx=(u-x)/length,dy=(v-y)/length;
  const stop=(2635-x)/dx+78,total=length+360,speed=125,brake=1.8,dwell=4;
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
