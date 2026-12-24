import test from 'node:test';
import assert from 'node:assert/strict';
import {neighborhoods} from '../maps/neighborhoods.js';
import {stickers} from '../norwood.js';
import {schools} from '../schools.js';
import {landmarks} from '../ic-campus.js';

const norwoodCount=landmarks.length+stickers.length;
const keys=new Set([...landmarks,...stickers].map(([k])=>k));
const inBounds=([x,y])=>x>=0&&x<=4320&&y>=706&&y<=3614;
for(const {id} of schools.slice(1)){
  test(id+' has a full neighborhood and distinct collectible landmarks',()=>{
    const {geo,places,spawn,station}=neighborhoods[id];
    assert.ok(inBounds(spawn));
    assert.ok(Math.abs(places.length-norwoodCount)<=1);
    assert.ok(geo.streets.length>=90 && geo.sites.length>1500 && geo.parks.length>0);
    for(const [,path] of geo.streets){
      assert.ok(path.length>=2 && path.every(inBounds));
    }
    for(const {key,name,x,y,build,w,d,h} of places){
      assert.ok(!keys.has(key),key);
      keys.add(key);
      assert.ok(name && inBounds([x,y]) && w>0 && d>0 && h>0);
      assert.equal(typeof build,'function');
    }
    for(const {x,y} of places.slice(0,2)){
      assert.ok(Math.hypot(x-spawn[0],y-spawn[1])<250);
    }
    assert.equal(Boolean(station),geo.rail.length>0);
    if(station)assert.ok(places.some(p=>p.key===station));
  });
}
