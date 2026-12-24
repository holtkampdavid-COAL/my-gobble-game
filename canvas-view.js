import {schools} from './schools.js?v=38';

// Rasterize each model once per viewing angle, then draw the cached sprite as the camera moves.
const angles = 8;
const tau = 2 * Math.PI;
const srgb = Array.from({ length: 1025 }, (_, i) => {
  const linear = i / 1024;
  return Math.round(255 * (linear <= 0.00313 ? linear * 12.92 : 1.055 * linear ** (1 / 2.4) - 0.055));
});

function bakeModel(geometry, heading) {
  const positions = geometry.attributes.position;
  const colors = geometry.attributes.color;
  const yaw = heading * tau / angles;
  const sin = Math.sin(yaw), cos = Math.cos(yaw);
  const pitch = Math.PI / 4;
  const up = Math.sin(pitch), forward = Math.cos(pitch);
  const vertices = new Float32Array(positions.count * 3);
  let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
  for (let i = 0; i < positions.count; i++) {
    const localX = positions.getX(i), height = positions.getY(i), localZ = positions.getZ(i);
    const x = localX * cos + localZ * sin;
    const z = localZ * cos - localX * sin;
    const y = z * up - height * forward;
    const offset = i * 3;
    vertices[offset] = x;
    vertices[offset + 1] = y;
    vertices[offset + 2] = z * forward + height * up;
    left = Math.min(left, x); right = Math.max(right, x);
    top = Math.min(top, y); bottom = Math.max(bottom, y);
  }
  const scale = Math.min(4, 224 / Math.max(1, right - left, bottom - top));
  const width = Math.max(1, Math.ceil((right - left) * scale) + 2);
  const height = Math.max(1, Math.ceil((bottom - top) * scale) + 2);
  const sprite = document.createElement('canvas');
  sprite.width = width; sprite.height = height;
  const brush = sprite.getContext('2d');
  const pixels = brush.createImageData(width, height);
  const depth = new Float32Array(width * height).fill(-Infinity);
  for (let i = 0; i < vertices.length; i += 3) {
    vertices[i] = (vertices[i] - left) * scale + 1;
    vertices[i + 1] = (vertices[i + 1] - top) * scale + 1;
  }
  const index = geometry.index?.array;
  const count = index ? index.length : positions.count;
  for (let i = 0; i < count; i += 3) {
    const ai = index ? index[i] : i, bi = index ? index[i + 1] : i + 1, ci = index ? index[i + 2] : i + 2;
    const a = 3 * ai, b = 3 * bi, c = 3 * ci;
    const ax = vertices[a], ay = vertices[a + 1], az = vertices[a + 2];
    const bx = vertices[b], by = vertices[b + 1], bz = vertices[b + 2];
    const cx = vertices[c], cy = vertices[c + 1], cz = vertices[c + 2];
    const dx = bx - ax, dy = by - ay, ex = cx - ax, ey = cy - ay;
    const area = dx * ey - dy * ex;
    if (area >= -0.0001) continue;
    const nx = (dy * (cz - az) - (bz - az) * ey) * scale;
    const ny = ((bz - az) * ex - dx * (cz - az)) * scale;
    const length = Math.hypot(nx, ny, area);
    const sun = Math.max(0, (0.43 * nx + 0.62 * ny - 0.65 * area) / length);
    const light = 0.58 + 0.55 * sun;
    const channel = (c) => srgb[Math.round(Math.min(1, c * light) * 1024)];
    const red = channel(colors ? colors.getX(ai) : 0.65);
    const green = channel(colors ? colors.getY(ai) : 0.68);
    const blue = channel(colors ? colors.getZ(ai) : 0.7);
    const x0 = Math.max(0,Math.floor(Math.min(ax,bx,cx))), x1 = Math.min(width-1,Math.ceil(Math.max(ax,bx,cx)));
    const y0 = Math.max(0,Math.floor(Math.min(ay,by,cy))), y1 = Math.min(height-1,Math.ceil(Math.max(ay,by,cy)));
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const px = x + 0.5 - ax, py = y + 0.5 - ay;
        const u = (px*ey - py*ex) / area, v = (dx*py - dy*px) / area;
        if (u < 0 || v < 0 || u + v > 1) continue;
        const z = az + u * (bz-az) + v * (cz-az);
        const dest = y*width+x;
        if (z <= depth[dest]) continue;
        depth[dest] = z;
        const pos = dest * 4;
        pixels.data[pos] = red; pixels.data[pos+1] = green; pixels.data[pos+2] = blue; pixels.data[pos+3] = 255;
      }
    }
  }
  brush.putImageData(pixels, 0, 0);
  return { image: sprite, left: left - 1/scale, top: top - 1/scale, width: width/scale, height: height/scale };
}

export function paintRoads(texture, geometry, worldSize) {
  if (!geometry) return;
  const ctx = texture.getContext('2d');
  const pos = geometry.attributes.position, color = geometry.attributes.color;
  ctx.save();
  const scale = texture.width/worldSize;
  ctx.setTransform(scale,0,0,scale,0,0);
  for (let i=0; i<pos.count; i+=3) {
    const rgb = [color.getX(i),color.getY(i),color.getZ(i)].map(c => srgb[Math.round(Math.min(1,c)*1024)]);
    ctx.fillStyle = 'rgb('+rgb.join(',')+')';
    ctx.beginPath();
    ctx.moveTo(pos.getX(i),pos.getZ(i));
    ctx.lineTo(pos.getX(i+1),pos.getZ(i+1));
    ctx.lineTo(pos.getX(i+2),pos.getZ(i+2));
    ctx.fill();
  }
  ctx.restore();
}

export class CanvasView {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha:false });
    this.sprites = new Map();
    this.buildings = new WeakMap();
    this.mascots = new Map(schools.map(s=>{
      const image=new Image();image.src=s.image;
      return [s.color,image];
    }));
  }
  resize(width,height) {
    this.width=width; this.height=height;
    const ratio=Math.min(window.devicePixelRatio||1,1.5,Math.max(1,Math.sqrt(1000000/(width*height))));
    this.canvas.style.width=width+'px';this.canvas.style.height=height+'px';
    this.canvas.width=Math.round(width*ratio);this.canvas.height=Math.round(height*ratio);
  }
  draw(camera, pitch, terrain, worldSize, outer, objects, holes, star, starRadius) {
    const ctx=this.ctx, h=this.height, w=h*camera.aspect;
    ctx.save();
    ctx.scale(this.canvas.width/w,this.canvas.height/h);
    const lens=h/(2*Math.tan(camera.fov*Math.PI/360));
    const sin=Math.sin(pitch), cos=Math.cos(pitch);
    const eye=camera.position;
    function project(x,y,z) {
      const dy=y-eye.y, dz=z-eye.z;
      const depth=-dy*sin-dz*cos;
      if (depth<5) return null;
      const scale=lens/depth;
      return {x:w/2+(x-eye.x)*scale, y:h/2+(dz*sin-dy*cos)*scale, scale};
    }
    ctx.fillStyle=outer;
    ctx.fillRect(0,0,w,h);
    const row=4;
    const texScale=terrain.width/worldSize;
    const groundZ=y=>eye.z+eye.y*((y-h/2)*sin/lens-cos)/((y-h/2)*cos/lens+sin);
    for (let y=0;y<h;y+=row) {
      const z=groundZ(y), end=groundZ(y+row);
      if (end<=0 || z>=worldSize || end<=z) continue;
      const scale=(lens*sin+(y+row/2-h/2)*cos)/eye.y;
      const from=Math.max(0,z), to=Math.min(worldSize,end);
      const at=y+row*(from-z)/(end-z);
      const left = Math.max(0, eye.x - w/(2*scale));
      const right = Math.min(worldSize, eye.x + w/(2*scale));
      if (right <= left || to <= from) continue;
      ctx.drawImage(terrain,left*texScale,from*texScale,(right-left)*texScale,(to-from)*texScale,
        w/2+(left-eye.x)*scale,at,(right-left)*scale,row*(to-from)/(end-z)+0.5);
    }

    const drawList=[];
    for (const o of objects) {
      if (o.gone) continue;
      const where = o.body ? o.body.translation() : o.pose;
      const x=where?.x ?? o.x, z=where?.z ?? o.y;
      const elevation=where ? where.y-o.h/2 : 0;
      const p=project(x,elevation,z);
      if (!p) continue;
      const pad=(o.w+o.d)*p.scale;
      if (p.x+pad<0 || p.x-pad>w || p.y+pad<0 || p.y-(o.h+o.d)*p.scale>h) continue;
      drawList.push({o,p,z, elevation});
    }
    for (const hole of holes) {
      const p=project(hole.x,0,hole.y);
      if (hole.alive && p) drawList.push({hole,p,z:hole.y,elevation:0});
    }
    if (star) {
      const p=project(star.x,starRadius,star.y);
      if(p) drawList.push({star:true,p,z:star.y,elevation:starRadius});
    }
    drawList.sort((a,b)=>a.z-b.z || a.elevation-b.elevation);
    const deadline=performance.now()+7;
    let bakedThisFrame=false;
    for (const item of drawList) {
      const {o,hole,p}=item;
      if (hole) {
        const radius=hole.r*p.scale;
        const image=this.mascots.get(hole.color);
        if(image?.naturalWidth)ctx.drawImage(image,p.x-radius*1.14,p.y-radius*1.67,radius*2.28,radius*2.42);
        continue;
      }
      if (item.star) {
        const r=starRadius*p.scale;
        ctx.beginPath();
        for(let i=0;i<10;i++) {
          const a=i*Math.PI/5-Math.PI/2,s=i%2?r*.47:r;
          ctx.lineTo(p.x+s*Math.cos(a),p.y+s*Math.sin(a));
        }
        ctx.closePath(); ctx.fillStyle='#ffca30'; ctx.fill(); ctx.strokeStyle='#975918';ctx.lineWidth=2;ctx.stroke();
        continue;
      }
      const matrix=o.im.instanceMatrix.array, offset=o.ii*16;
      const yaw=o.ghost ? (o.yaw||0) : Math.atan2(matrix[offset+8],matrix[offset+10]);
      const heading=(Math.round(yaw*angles/tau)+angles)%angles;
      const geo=o.im.geometry, key=geo.id+':'+heading;
      let sprite=this.sprites.get(key);
      // Pin one view per building. On a cache miss, use that view until the
      // exact angle is ready, even when zooming out reveals an entire block.
      const building=o.t.w>=25 && o.t.d>=25 && o.t.h>=15 && o.k!=='tree';
      const fallback=building && this.buildings.get(geo);
      if (!sprite && (!bakedThisFrame || performance.now()<deadline || (building && !fallback))) {
        bakedThisFrame=true;
        sprite=bakeModel(geo,heading);
        if (this.sprites.size>=600) this.sprites.delete(this.sprites.keys().next().value);
        this.sprites.set(key,sprite);
        if (building && !fallback) this.buildings.set(geo,sprite);
      }
      if (!sprite && fallback) sprite=fallback;
      let scale=p.scale*Math.min(1,Math.max(.01,o.spawnT)*2);
      if (o.fall) scale*=Math.max(0,1-o.fall.t);
      if (o.eaten && o.body) scale*=Math.max(0,1-o.eatT);
      if (scale<=0) continue;
      ctx.globalAlpha=o.ghost ? Math.max(.12,1-(o.gf||0)) : 1;
      if (item.elevation<1 && !o.eaten) {
        ctx.fillStyle='rgba(49,57,61,.15)';
        ctx.beginPath();
        ctx.ellipse(p.x+o.w*scale*.12,p.y,o.w*scale*.49,o.d*scale*.27,0,0,tau);
        ctx.fill();
      }
      if (sprite) {
        ctx.drawImage(sprite.image,p.x+sprite.left*scale,p.y+sprite.top*scale,sprite.width*scale,sprite.height*scale);
      } else {
        ctx.fillStyle=o.h>40?'#9fb5b9':'#779f8f';
        ctx.fillRect(p.x-o.w*scale*.42,p.y-o.h*scale*.64,o.w*scale*.84,o.h*scale*.7);
      }
      ctx.globalAlpha=1;
    }
    ctx.restore();
  }
}
