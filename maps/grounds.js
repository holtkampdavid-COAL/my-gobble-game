// Positions use the same local coordinates as streets and building sites.
export function reservePaths(paths,mark,width){
  for(const path of paths)for(let i=1;i<path.length;i++){
    const [x,y]=path[i-1],[u,v]=path[i];
    mark((x+u)/2,(y+v)/2,Math.hypot(u-x,v-y),width,Math.atan2(y-v,u-x));
  }
}

export function paintGrounds(g,map){
  function path(points,width,color){
    g.beginPath();
    for(const [x,y] of points)g.lineTo(x,y);
    g.lineWidth=width;g.strokeStyle=color;g.stroke();
  }
  function rectangle(x,y,w,h,c){g.fillStyle=c;g.fillRect(x,y,w,h);}
  function local(x,y,yaw,draw){g.save();g.translate(x,y);g.rotate(-yaw);draw();g.restore();}
  for(const [type,points] of map.geo.details){
    if(type==='lane'){
      path(points,17,'#c5bba9');path(points,13,'#878893');
    }else if(type!=='hole'){
      g.fillStyle=type==='green'?'#64b64a':type==='bunker'?'#ffe4a6':'#a8da73';
      g.beginPath();for(const [x,y] of points)g.lineTo(x,y);g.closePath();g.fill();
    }
  }
  for(const [x,y,w,d,yaw] of map.fairways||[])local(x,y,yaw,()=>{
    function oval(x,y,a,b,c){g.fillStyle=c;g.beginPath();g.ellipse(x,y,a,b,0,0,2*Math.PI);g.fill();}
    oval(0,0,w/2,d/2,'#a5db73');oval(w*.38,0,d*.6,d*.49,'#70bc57');
    oval(w*.31,d*.35,21,10,'#ffe4a6');oval(w*.38,0,4,4,'#355647');
  });
  for(const track of map.geo.trails){
    path(track,16,'#d2bd98');path(track,10,'#837c77');
    g.save();g.setLineDash([9,7]);path(track,1.5,'#fff1a9');g.restore();
  }
  for(const [x,y,w,d,yaw] of map.parking)local(x,y,yaw,()=>{
    rectangle(-w/2,-d/2,w,d,'#878990');
    for(let a=-w/2+3;a<w/2;a+=14)for(const z of [-d/2+2,d/2-19])rectangle(a,z,1.5,17,'#fff0cc');
  });
  for(const [sport,x,y,w,d,yaw] of map.geo.sports)local(x,y,yaw,()=>{
    rectangle(-w/2,-d/2,w,d,'#81c372');
    if(sport==='baseball'){
      const r=Math.min(w,d)*.38;
      g.beginPath();g.moveTo(-r,-r);g.arc(-r,-r,r*1.9,0,Math.PI/2);g.closePath();
      g.fillStyle='#eab97c';g.fill();
      rectangle(-r+6,-r+6,r*.75,r*.75,'#88c876');
      for(const u of [-r+2,-r*.25+4])for(const v of [-r+2,-r*.25+4])rectangle(u,v,5,5,'#fffcec');
    }else{
      g.strokeStyle='#fffcec';g.lineWidth=1.8;g.strokeRect(-w/2+3,-d/2+3,w-6,d-6);
      g.beginPath();g.arc(0,0,d/6,0,Math.PI*2);g.stroke();rectangle(-1,-d/2+3,2,d-6,'#fffcec');
    }
  });
}
