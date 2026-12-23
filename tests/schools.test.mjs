import test from 'node:test';
import assert from 'node:assert/strict';
import {schools,schoolRoster,computerPlayers} from '../schools.js';

const colors=schools.map(s=>s.color);
test('solo always gets the other three schools',()=>{
  for(const color of colors){
    const bots=computerPlayers([{color}]);
    assert.equal(bots.length,3);
    assert.ok(bots.every(b=>b.bot));
    assert.deepEqual(bots.map(b=>b.color),colors.filter(c=>c!==color));
  }
});

test('every player keeps their own pick, even if all four want the same school',()=>{
  for(let count=2;count<=4;count++){
    for(let i=0;i<colors.length**count;i++){
      const players=Array.from({length:count},(_,id)=>({id,color:colors[Math.floor(i/4**id)%4]}));
      const bots=computerPlayers(schoolRoster(players,0));
      const roster=[...players,...bots];
      for(const me of players){
        const local=schoolRoster(roster,me.id);
        assert.deepEqual(local.map(p=>p.id),roster.map(p=>p.id));
        assert.deepEqual(new Set(local.map(p=>p.color)),new Set(colors));
        assert.equal(local[me.id].color,me.color);
        for(const p of players){
          if(players.filter(q=>q.color===p.color).length===1)assert.equal(local[p.id].color,p.color);
        }
        assert.deepEqual(local.slice(count),bots);
      }
    }
  }
});
